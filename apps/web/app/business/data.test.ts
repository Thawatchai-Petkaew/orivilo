import { captureLines, expectLineShape } from "@orivilo/auth/log-testing";
import { modelReading, readBusiness, ruleBasedReading } from "@orivilo/intent-engine";
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ORV-283 C4: the page loader passes the saved reading of the newest intake into the view, and
// opening never calls a model. A stored reading that no longer parses opens with no reading; an
// intake row that no longer parses reads as the page's one 404 (ORV-287).
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("../../server/auth", () => ({
  accessDeps: () => ({}),
  auth: () => ({
    api: {
      getSession: async () => ({
        user: { id: "u1", email: "reader@example.com" },
        session: { activeOrganizationId: "ws-a" },
      }),
    },
  }),
}));
const state = vi.hoisted(() => ({
  reading: null as unknown,
  throws: null as unknown,
  choice: null as unknown,
  /** The stored draft of the newest intake, with the intake's answers it quotes. */
  draft: null as unknown,
  value: undefined as string | undefined,
  /** The stored brand draft of the newest intake (ORV-362). */
  brandDraft: null as unknown,
  draftModels: {} as Record<string, string>,
  /** The stored colour draft at hand and the one a pick names (ORV-363). */
  colorDraft: null as unknown,
  pickedColorDraft: null as unknown,
  verbalDraft: null as unknown,
  /** Every call that reads or writes beside `open`: a limit, the cap, a save of a choice or a draft. */
  beside: [] as string[],
  foundation: [] as unknown[],
  /** The stored logo round and pick `open` answers with (ORV-339). */
  logo: { newest: null, picked: null } as unknown,
  /** What `list` answers, the workspaces it was asked for, and what it throws (ORV-379). */
  projects: [] as Array<{ id: string; name: string; createdAt: Date }>,
  listed: [] as string[],
  listThrows: null as unknown,
  /** Every write a service was asked for; opening a project asks for none. */
  writes: [] as string[],
  limitsConsumed: 0,
}));
// Opening a project counts no limit (ORV-291 rows 12 and 36).
vi.mock("../../server/rate-limit", () => ({
  subjectFromHeaders: () => "ip-1",
  limiter: () => ({
    async consume() {
      state.beside.push("limit");
      state.limitsConsumed += 1;
      return { ok: true };
    },
  }),
}));
const fetchSpy = vi.fn();
vi.stubGlobal("fetch", fetchSpy);
vi.mock("../../server/spend-cap", () => ({
  spendCap: () => ({
    async check() {
      state.beside.push("spend-cap");
      return { ok: false, reason: "unavailable" };
    },
    async record() {
      state.beside.push("usage");
    },
  }),
}));

const PROJECT = "11111111-1111-4111-8111-111111111111";
const INTAKE = "22222222-2222-4222-8222-222222222222";
const SAVED = new Date("2026-11-18T03:15:00Z");
vi.mock("@orivilo/auth", async (importOriginal) => {
  const real = await importOriginal<typeof import("@orivilo/auth")>();
  return {
    ...real,
    foundationService: () => ({
      async enter() {
        state.writes.push("foundation.enter");
      },
    }),
    businessService: () => ({
      async list(_h: Headers, workspaceId: string) {
        state.listed.push(workspaceId);
        if (state.listThrows !== null) throw state.listThrows;
        return state.projects;
      },
      async create() {
        state.writes.push("business.create");
      },
      async saveReading() {
        state.writes.push("business.saveReading");
      },
      async open() {
        if (state.throws !== null) throw state.throws;
        return {
          project: { id: PROJECT, name: "Shop", createdAt: SAVED },
          intakeId: INTAKE,
          intake: {
            version: "intake-1",
            idea: "Roasted coffee for office workers",
            ...(state.value === undefined ? {} : { value: state.value }),
          },
          savedAt: SAVED,
          reading: state.reading,
          positioning: { intakeId: INTAKE, choice: state.choice, draft: state.draft },
          brandDraft: state.brandDraft,
          draftModels: state.draftModels,
          colorDraft: state.colorDraft,
          pickedColorDraft: state.pickedColorDraft,
          verbalDraft: state.verbalDraft,
          foundation: state.foundation,
          logo: state.logo,
        };
      },
    }),
    positioningService: () => ({
      async choose() {
        state.writes.push("positioning.choose");
        state.beside.push("choose");
        return { kind: "skipped" };
      },
      async saveDraft() {
        state.writes.push("positioning.saveDraft");
        state.beside.push("save-draft");
        return { draftId: "x" };
      },
    }),
  };
});

const { loadOtherBrands, loadProject, logoDraftSrc, logoImagesOf } = await import("./data");

const record = async () => {
  const { items } = await readBusiness(
    {
      intake: { idea: "Roasted coffee for office workers" },
      intakeId: INTAKE,
      savedAt: SAVED.toISOString(),
    },
    {
      complete: async () =>
        JSON.stringify({
          readings: [
            {
              field: "audience.customers",
              value: "Office workers",
              quotes: [{ answer: "idea", text: "office workers" }],
            },
          ],
        }),
      sha256Text: (text) => createHash("sha256").update(text, "utf8").digest("hex"),
      model: "test/model",
    },
  );
  return modelReading(INTAKE, "test/model", items);
};

let capture: ReturnType<typeof captureLines>;
beforeEach(() => {
  capture = captureLines();
  vi.stubEnv("READ_ALLOWED_EMAILS", "reader@example.com");
  state.reading = null;
  state.throws = null;
  state.choice = null;
  state.draft = null;
  state.value = undefined;
  state.beside = [];
  state.foundation = [];
  state.logo = { newest: null, picked: null };
  state.projects = [];
  state.listed = [];
  state.listThrows = null;
  state.writes = [];
  state.limitsConsumed = 0;
  fetchSpy.mockClear();
});
afterEach(() => {
  capture.restore();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("loadProject and the saved reading", () => {
  it("gives a view with no reading when none was saved", async () => {
    const loaded = await loadProject(PROJECT);
    expect(loaded).toMatchObject({ access: "ready", view: { reading: { status: "none" } } });
  });

  it("passes a saved model reading into the view, with its readings under their field", async () => {
    state.reading = await record();
    const loaded = await loadProject(PROJECT);
    if (loaded.access !== "ready") throw new Error("not ready");
    expect(loaded.view.reading).toEqual({ status: "model", modelId: "test/model" });
    const field = loaded.view.nodes
      .flatMap((n) => n.fields)
      .find((f) => f.field === "audience.customers");
    expect(field?.readings.map((r) => r.value)).toEqual(["Office workers"]);
    // Opening reads a row and calls no model.
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("passes a saved rule-based record into the view with its reason", async () => {
    state.reading = ruleBasedReading(INTAKE, "ai-rate-limited");
    const loaded = await loadProject(PROJECT);
    expect(loaded).toMatchObject({
      access: "ready",
      view: { reading: { status: "rule-based", reason: "ai-rate-limited" } },
    });
  });

  // `orv287-unparsed-reading-1`: `open` answers a reading that no longer parses with `reading: null`
  // (proved at the service, `business.integration.test.ts`); the loader shows what it shows for a
  // project that has no reading, and its boundary line is `ok`.
  it("a stored reading that no longer parses opens with no reading", async () => {
    state.reading = null;
    const loaded = await loadProject(PROJECT);
    if (loaded.access !== "ready") throw new Error("not ready");
    expect(loaded.view.reading).toEqual({ status: "none" });
    // The person's own words are in the view, and no field carries a reading.
    expect(loaded.view.nodes.flatMap((n) => n.fields).flatMap((f) => f.readings)).toEqual([]);
    expect(JSON.stringify(loaded.view.nodes)).toContain("Roasted coffee for office workers");
    expect(fetchSpy).not.toHaveBeenCalled();
    const lines = capture.lines.map((line) => expectLineShape(line));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ level: "info", outcome: "ok" });
  });

  it("answers the page's one 404 for an intake row that no longer parses, with an error line", async () => {
    const { BusinessError } = await import("@orivilo/auth");
    state.throws = new BusinessError("invalid-stored");
    expect(await loadProject(PROJECT)).toEqual({ access: "not-found" });
    const lines = capture.lines.map((line) => expectLineShape(line));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ level: "error", outcome: "failed", reason: "failed" });
  });

  it("answers not-found with a refusal line for a project the service does not find", async () => {
    const { BusinessError } = await import("@orivilo/auth");
    state.throws = new BusinessError("not-found");
    expect(await loadProject(PROJECT)).toEqual({ access: "not-found" });
    const lines = capture.lines.map((line) => expectLineShape(line));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ level: "info", outcome: "refused", reason: "not-found" });
  });
});

// ORV-285: the loader passes the newest intake's id and the project's newest choice into the view.
describe("loadProject and the positioning choice", () => {
  const choice = (over: Record<string, unknown>) => ({
    id: "c-1",
    intakeId: INTAKE,
    kind: "written",
    statement: "Fresh roasted coffee for office workers",
    draftId: null,
    option: null,
    createdAt: "2026-11-18T04:00:00.000Z",
    ...over,
  });

  it("gives an open gate with the own controls when no choice was made", async () => {
    const loaded = await loadProject(PROJECT);
    if (loaded.access !== "ready") throw new Error("not ready");
    expect(loaded.view.positioning).toMatchObject({
      gate: "open",
      skipped: false,
      stale: false,
      statement: null,
      controls: ["writeOwn", "skip"],
    });
  });

  it("gives a given gate and the statement for a written choice on the newest intake", async () => {
    state.choice = choice({});
    const loaded = await loadProject(PROJECT);
    if (loaded.access !== "ready") throw new Error("not ready");
    expect(loaded.view.positioning).toMatchObject({
      gate: "given",
      stale: false,
      statement: {
        text: "Fresh roasted coffee for office workers",
        label: "business.positioning.by.own",
      },
      controls: ["edit"],
    });
    expect(loaded.view.nodes.find((n) => n.id === "positioning")).toMatchObject({
      state: "agreed",
      gatePassed: true,
    });
  });

  it("gives an open gate with the stale note for a choice made on an older intake", async () => {
    state.choice = choice({ intakeId: "44444444-4444-4444-8444-444444444444" });
    const loaded = await loadProject(PROJECT);
    if (loaded.access !== "ready") throw new Error("not ready");
    expect(loaded.view.positioning).toMatchObject({
      gate: "open",
      stale: true,
      statement: { label: "business.positioning.stale" },
    });
  });

  it("gives a skipped open gate for a skip on the newest intake, and calls no model", async () => {
    state.choice = choice({ kind: "skipped", statement: null });
    const loaded = await loadProject(PROJECT);
    if (loaded.access !== "ready") throw new Error("not ready");
    expect(loaded.view.positioning).toMatchObject({
      gate: "open",
      skipped: true,
      controls: ["writeOwn"],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

// T37, row 22 (ORV-292): opening a project with a stored draft and a choice replays them. The loader
// calls no model, counts no limit, checks no cap and writes nothing, whatever the time.
describe("replay, never re-draft", () => {
  const VALUE = "Fresh beans every week";
  const draft = {
    id: "55555555-5555-4555-8555-555555555555",
    job: "positioning-draft",
    intakeId: INTAKE,
    modelId: "anthropic/claude-sonnet-5.5",
    adapter: { id: "positioning-draft", version: "1" },
    promptVersion: "positioning-prompt-1",
    options: [
      {
        statement: "Roasted coffee for office workers, fresh every week",
        quotes: [
          { answer: "value", start: 0, end: VALUE.length, text: VALUE },
          { answer: "idea", start: 20, end: 34, text: "office workers" },
        ],
      },
      {
        statement: "Fresh beans, every week",
        quotes: [
          { answer: "value", start: 0, end: 11, text: "Fresh beans" },
          { answer: "idea", start: 0, end: 14, text: "Roasted coffee" },
        ],
      },
    ],
  };
  const picked = {
    id: "c-2",
    intakeId: INTAKE,
    kind: "picked",
    statement: "Fresh beans, every week",
    draftId: draft.id,
    option: 2,
    createdAt: "2026-11-18T04:00:00.000Z",
  };
  const twice = async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-19T09:00:00Z"));
    const first = await loadProject(PROJECT);
    vi.setSystemTime(new Date("2026-11-20T09:00:00Z"));
    const second = await loadProject(PROJECT);
    return { first, second };
  };

  it("gives the same draft and the same choice a day apart, and does nothing beside reading", async () => {
    state.value = VALUE;
    state.draft = draft;
    const { first, second } = await twice();
    if (first.access !== "ready" || second.access !== "ready") throw new Error("not ready");
    expect(second).toEqual(first);
    expect(first.view.positioning).toMatchObject({
      gate: "awaiting-choice",
      options: {
        draftId: draft.id,
        modelId: "anthropic/claude-sonnet-5.5",
        items: [{ n: 1 }, { n: 2 }],
      },
      controls: expect.arrayContaining(["pick", "edit"]),
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(state.beside).toEqual([]);
  });

  it("gives the same picked statement a day apart, labelled with the saved model, and does nothing beside reading", async () => {
    state.value = VALUE;
    state.draft = draft;
    state.choice = picked;
    const { first, second } = await twice();
    if (first.access !== "ready" || second.access !== "ready") throw new Error("not ready");
    expect(second).toEqual(first);
    expect(first.view.positioning).toMatchObject({
      gate: "confirmed",
      statement: {
        text: "Fresh beans, every week",
        label: "business.positioning.by.picked",
        modelId: "anthropic/claude-sonnet-5.5",
      },
      // The set stays open to another pick (`pick-again-1`), the one in use marked.
      options: { draftId: draft.id },
      inUse: 2,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(state.beside).toEqual([]);
  });

  it("a project with no draft is not drafted on open: the draft control is offered and nothing runs", async () => {
    state.value = VALUE;
    const { first } = await twice();
    if (first.access !== "ready") throw new Error("not ready");
    expect(first.view.positioning.controls).toContain("draft");
    expect(first.view.positioning.options).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(state.beside).toEqual([]);
  });
});

// ORV-291 T19, row 12: the loader passes the project's foundation entries into the view, and
// opening writes nothing, counts no limit and calls no model.
describe("foundation replay", () => {
  const AXES = { playful: 75, expressive: 75, structured: 75, warm: 75, premium: 75 };
  const agreed = {
    id: "c-1",
    intakeId: INTAKE,
    kind: "written",
    statement: "Fresh roasted coffee for office workers",
    draftId: null,
    option: null,
    createdAt: "2026-11-18T04:00:00.000Z",
  };
  const given = {
    id: "e-1",
    node: "identity-frame",
    kind: "given",
    payload: { axes: AXES, person: "warm, plain, caring" },
    createdAt: "2026-11-18T05:00:00.000Z",
  };

  it("loaded twice a day apart gives the same view, and writes nothing, counts no limit, calls no model", async () => {
    state.choice = agreed;
    state.foundation = [given];
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-19T03:00:00Z"));
    const first = await loadProject(PROJECT);
    vi.setSystemTime(new Date("2026-11-20T03:00:00Z"));
    const second = await loadProject(PROJECT);
    if (first.access !== "ready" || second.access !== "ready") throw new Error("not ready");
    expect(second).toEqual(first);
    // The entry reached the view: Brand personality is given, with the axes as 4 of 5.
    expect(first.view.foundation[0]).toMatchObject({
      id: "identity-frame",
      state: "given",
      person: "warm, plain, caring",
      axes: expect.arrayContaining([{ axis: "warm", value: 75, point: 4 }]),
      controls: ["edit"],
    });
    expect(state.writes).toEqual([]);
    expect(state.limitsConsumed).toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("gives Brand personality as waiting, with both controls hidden, while positioning is open", async () => {
    const loaded = await loadProject(PROJECT);
    if (loaded.access !== "ready") throw new Error("not ready");
    expect(loaded.view.foundation[0]).toMatchObject({
      id: "identity-frame",
      state: "waiting",
      waitingFor: ["positioning"],
      controls: [],
    });
  });

  // ORV-362 F2 of PR 321: an answer from an older intake's draft keeps its model's name.
  it("gives the model of a draft an answer holds to the page", async () => {
    state.choice = agreed;
    state.foundation = [
      {
        id: "e-1",
        createdAt: "2026-11-18T05:00:00.000Z",
        node: "identity-frame",
        kind: "given",
        payload: { axes: AXES, draft: { id: "old", as: "picked" } },
      },
    ];
    state.draftModels = { old: "old/model" };
    const loaded = await loadProject(PROJECT);
    state.foundation = [];
    state.draftModels = {};
    if (loaded.access !== "ready") throw new Error("not ready");
    expect(loaded.view.foundation[0]).toMatchObject({ by: { modelId: "old/model" } });
  });

  // ORV-362 row 1: the stored brand draft reaches the page as a proposal.
  it("gives the stored brand draft to Brand personality and Core idea", async () => {
    state.choice = agreed;
    state.brandDraft = {
      id: "b-1",
      intakeId: INTAKE,
      modelId: "test/model",
      options: ["one", "two", "three"].map((statement) => ({ statement, quotes: [] })),
      brand: { personality: { words: ["warm", "plain", "steady"], never: "rushed", axes: AXES } },
    };
    const loaded = await loadProject(PROJECT);
    state.brandDraft = null;
    if (loaded.access !== "ready") throw new Error("not ready");
    expect(loaded.view.foundation[0]).toMatchObject({
      draft: { id: "b-1", words: ["warm", "plain", "steady"], never: "rushed" },
      controls: ["describe", "skip", "pick", "edit", "draftAgain"],
    });
    expect(loaded.view.foundation.find((n) => n.id === "core-idea")).toMatchObject({
      options: { id: "b-1" },
    });
  });

  // ORV-363 row 1: the stored colour draft reaches the page, and the draft a pick names gives its
  // reason once another one is at hand.
  it("gives the stored colour draft and the picked one's reason to the Colour node", async () => {
    const offer = (hex: string, name: string, reason: string) => ({
      hex,
      name,
      reason,
      quote: { answer: "idea", start: 0, end: 7, text: "Roasted" },
    });
    const draftOf = (id: string, first: ReturnType<typeof offer>) => ({
      id,
      intakeId: INTAKE,
      modelId: `${id}/model`,
      options: [first, offer("#A65A3A", "Clay orange", "Second.")],
      brand: { on: { positioning: agreed.statement, personality: null, coreIdea: null } },
    });
    state.choice = agreed;
    state.colorDraft = draftOf("co-new", offer("#2E3A87", "Night blue", "At hand."));
    state.pickedColorDraft = draftOf("co-old", offer("#2F6B4F", "Tea green", "Picked earlier."));
    state.foundation = [
      {
        id: "e-1",
        createdAt: "2026-11-18T05:00:00.000Z",
        node: "color",
        kind: "own",
        payload: {
          hex: "#2F6B4F",
          name: "Tea green",
          draft: { id: "co-old", option: 1, as: "picked" },
          on: { positioning: agreed.statement, personality: null, coreIdea: null },
        },
      },
    ];
    const loaded = await loadProject(PROJECT);
    state.colorDraft = null;
    state.pickedColorDraft = null;
    state.foundation = [];
    if (loaded.access !== "ready") throw new Error("not ready");
    expect(loaded.view.foundation.find((n) => n.id === "color")).toMatchObject({
      offers: { draftId: "co-new", items: [{ hex: "#2E3A87" }, { hex: "#A65A3A" }] },
      carried: { from: "picked", reason: "Picked earlier.", modelId: "co-old/model" },
    });
  });

  it("shows the brand words' draft that was opened on its node (ORV-376)", async () => {
    state.choice = agreed;
    state.verbalDraft = {
      id: "vd-1",
      intakeId: INTAKE,
      modelId: "vd/model",
      options: [{ part: "vision", vision: "A quiet desk" }],
      brand: {
        on: {
          answers: "00000000",
          name: null,
          positioning: agreed.statement,
          personality: null,
          coreIdea: null,
        },
      },
    };
    const loaded = await loadProject(PROJECT);
    state.verbalDraft = null;
    if (loaded.access !== "ready") throw new Error("not ready");
    const node = loaded.view.foundation.find((n) => n.id === "verbal");
    expect(node).toMatchObject({
      draft: { id: "vd-1", modelId: "vd/model" },
      parts: [{ id: "vision", words: { vision: "A quiet desk" }, by: "ai" }, {}, {}, {}],
    });
  });

  it("gives Brand personality both controls once positioning is agreed and no entry exists", async () => {
    state.choice = agreed;
    const loaded = await loadProject(PROJECT);
    if (loaded.access !== "ready") throw new Error("not ready");
    expect(loaded.view.foundation[0]).toMatchObject({
      id: "identity-frame",
      state: "empty",
      controls: ["draft", "describe", "skip"],
    });
  });
});

// ORV-296 T40, row 36: the replay with an entry on every one of the four nodes.
describe("foundation replay, all four", () => {
  const AXES = { playful: 75, expressive: 75, structured: 75, warm: 75, premium: 75 };
  const agreed = {
    id: "c-1",
    intakeId: INTAKE,
    kind: "written",
    statement: "Fresh roasted coffee for office workers",
    draftId: null,
    option: null,
    createdAt: "2026-11-18T04:00:00.000Z",
  };
  const entries = () => [
    {
      id: "e-1",
      node: "identity-frame",
      kind: "given",
      payload: { axes: AXES, person: "warm, plain, caring" },
      createdAt: "2026-11-18T05:00:00.000Z",
    },
    {
      id: "e-2",
      node: "architecture",
      kind: "answered",
      payload: { subBrands: false },
      createdAt: "2026-11-18T05:10:00.000Z",
    },
    {
      id: "e-3",
      node: "name",
      kind: "given",
      payload: { name: "ORIVILO" },
      createdAt: "2026-11-18T05:20:00.000Z",
    },
    {
      id: "e-4",
      node: "core-idea",
      kind: "written",
      payload: { statement: "ทำให้ทุกเช้าง่ายขึ้น", remember: "กาแฟที่ส่งถึงบ้านทันเวลา" },
      createdAt: "2026-11-18T05:30:00.000Z",
    },
  ];

  it("loaded twice a day apart gives the same view and marks, and writes nothing, counts no limit, calls no model", async () => {
    state.choice = agreed;
    state.foundation = entries();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-19T03:00:00Z"));
    const first = await loadProject(PROJECT);
    vi.setSystemTime(new Date("2026-11-20T03:00:00Z"));
    const second = await loadProject(PROJECT);
    if (first.access !== "ready" || second.access !== "ready") throw new Error("not ready");
    expect(second).toEqual(first);
    expect(first.view.foundation.map((n) => [n.id, n.state])).toEqual([
      ["identity-frame", "given"],
      ["architecture", "derived"],
      ["name", "given"],
      ["core-idea", "agreed"],
      ["verbal", "empty"],
      ["logo-type", "needsAnswer"],
      // The frame waits for the logo type, so the logo mark node does (`logo-node-1`).
      ["logo-mark", "waiting"],
      ["color", "partly"],
      ["typography", "needsAnswer"],
    ]);
    expect(first.view.foundation[3]).toMatchObject({
      id: "core-idea",
      gate: "given",
      gatePassed: true,
      statement: { text: "ทำให้ทุกเช้าง่ายขึ้น", label: "business.positioning.by.own" },
      remember: "กาแฟที่ส่งถึงบ้านทันเวลา",
      unchecked: [],
      controls: ["edit", "draftAgain"],
    });
    expect(state.writes).toEqual([]);
    expect(state.limitsConsumed).toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("derives the architecture value on each load and stores none: the saved rows are untouched", async () => {
    state.choice = agreed;
    state.foundation = entries();
    const before = JSON.stringify(state.foundation);
    const loaded = await loadProject(PROJECT);
    if (loaded.access !== "ready") throw new Error("not ready");
    expect(loaded.view.foundation[1]).toMatchObject({
      id: "architecture",
      value: { key: "business.architecture.single", rule: "architecture-derive-1" },
    });
    expect(JSON.stringify(state.foundation)).toBe(before);
    expect(JSON.stringify(state.foundation)).not.toContain("business.architecture.single");
    expect(state.writes).toEqual([]);
  });

  it("with positioning gone stale the marks follow the same rule and nothing is written", async () => {
    state.choice = { ...agreed, intakeId: "33333333-3333-4333-8333-333333333333" };
    state.foundation = entries();
    const loaded = await loadProject(PROJECT);
    if (loaded.access !== "ready") throw new Error("not ready");
    expect(loaded.view.foundation[3]).toMatchObject({
      state: "agreed",
      unchecked: ["positioning"],
      controls: ["edit"],
    });
    expect(loaded.view.foundation[1]).toMatchObject({ state: "waiting" });
    expect(state.writes).toEqual([]);
    expect(state.limitsConsumed).toBe(0);
  });
});

// ORV-298 T19, row 15: the colour is computed from the stored entries each time the project opens.
// Opening stores no decision, writes nothing, counts no limit and calls no model.
describe("expression replay", () => {
  const agreed = {
    id: "c-1",
    intakeId: INTAKE,
    kind: "written",
    statement: "Fresh roasted coffee for office workers",
    draftId: null,
    option: null,
    createdAt: "2026-11-18T04:00:00.000Z",
  };
  const personality = {
    id: "e-1",
    node: "identity-frame",
    kind: "given",
    payload: {
      axes: { playful: 75, expressive: 75, structured: 75, warm: 75, premium: 75 },
      person: "warm, plain, caring",
    },
    createdAt: "2026-11-18T05:00:00.000Z",
  };
  const lineup = [
    { name: "Rival A", hex: "#5B3FD9" },
    { name: "Rival B", hex: "#111111" },
  ];
  const lineupEntry = {
    id: "e-2",
    node: "competitive-frame",
    kind: "lineup",
    payload: { lineup },
    createdAt: "2026-11-18T05:30:00.000Z",
  };

  it("colour loaded twice gives the same view and writes nothing", async () => {
    state.choice = agreed;
    state.foundation = [lineupEntry, personality];
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-19T03:00:00Z"));
    const first = await loadProject(PROJECT);
    vi.setSystemTime(new Date("2026-11-20T03:00:00Z"));
    const second = await loadProject(PROJECT);
    if (first.access !== "ready" || second.access !== "ready") throw new Error("not ready");
    expect(second).toEqual(first);
    const colour = first.view.foundation.find((node) => node.id === "color");
    // The stored lineup and personality reached the view, and the decisions came from the rules.
    expect(colour).toMatchObject({
      id: "color",
      lineup,
      // A stored lineup can be changed (`lineup-change-1`), and the owner's colour can be given.
      controls: ["change", "giveOwn", "draft", "own"],
      needsPersonality: false,
      decisions: { neutral: expect.anything(), canvas: expect.anything() },
    });
    expect(state.writes).toEqual([]);
    expect(state.limitsConsumed).toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  // ORV-321 row 45 (ADR 0023): the lineup was saved three times; every read builds the view from the
  // newest and nothing else, and reading writes nothing, counts no limit and calls no model.
  it("a changed lineup loaded twice gives the same view", async () => {
    const seven = [
      { name: "stand-in-a", hex: "#5B3FD9" },
      { name: "stand-in-b", hex: "#6E4AE8" },
      { name: "stand-in-c", hex: "#7B5CF0" },
      { name: "stand-in-d", hex: "#111111" },
      { name: "stand-in-e", hex: "#0A0A0A" },
      { name: "stand-in-f", hex: "#D2691E" },
      { name: "stand-in-g", hex: "#C8743F" },
    ];
    const five = seven.filter((row) => row.name !== "stand-in-b" && row.name !== "stand-in-c");
    const six = [...five, { name: "lime-a", hex: "#84CC16" }];
    const saved = (id: string, lineup: unknown, createdAt: string) => ({
      id,
      node: "competitive-frame",
      kind: "lineup",
      payload: { lineup },
      createdAt,
    });
    state.choice = agreed;
    // The rows in no order: the third save is neither first nor last in the list.
    state.foundation = [
      saved("e-l2", five, "2026-11-18T06:00:00.000Z"),
      personality,
      saved("e-l3", six, "2026-11-18T07:00:00.000Z"),
      saved("e-l1", seven, "2026-11-18T05:30:00.000Z"),
    ];
    const rowsBefore = JSON.stringify(state.foundation);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-19T03:00:00Z"));
    const first = await loadProject(PROJECT);
    vi.setSystemTime(new Date("2026-11-20T03:00:00Z"));
    const second = await loadProject(PROJECT);
    if (first.access !== "ready" || second.access !== "ready") throw new Error("not ready");
    expect(second).toEqual(first);
    const colour = first.view.foundation.find((node) => node.id === "color");
    // The view, its audit and its controls come from the six entries of the third save alone.
    expect(colour).toMatchObject({
      id: "color",
      lineup: six,
      lineupThin: null,
      controls: ["change", "giveOwn", "draft", "own"],
    });
    const text = JSON.stringify(colour);
    for (const gone of ["stand-in-b", "stand-in-c", "#6E4AE8", "#7B5CF0"]) {
      expect(text, gone).not.toContain(gone);
    }
    // Violet and lime each hold one entry of the six, so only ink and orange are crowded.
    if (colour?.id !== "color") throw new Error("the node color");
    expect(colour.crowded).toEqual(["ink", "orange"]);
    expect(state.writes).toEqual([]);
    expect(state.limitsConsumed).toBe(0);
    expect(state.beside).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(JSON.stringify(state.foundation)).toBe(rowsBefore);
  });

  // ORV-298 PR 2, T30, row 25.
  it("typography loaded twice gives the same view and writes nothing", async () => {
    const typed = {
      id: "e-3",
      node: "typography",
      kind: "answered",
      payload: { scripts: "thai-latin" },
      createdAt: "2026-11-18T06:00:00.000Z",
    };
    state.choice = agreed;
    state.foundation = [typed, personality];
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-19T03:00:00Z"));
    const first = await loadProject(PROJECT);
    vi.setSystemTime(new Date("2026-11-20T03:00:00Z"));
    const second = await loadProject(PROJECT);
    if (first.access !== "ready" || second.access !== "ready") throw new Error("not ready");
    expect(second).toEqual(first);
    const typography = first.view.foundation.find((node) => node.id === "typography");
    // The stored answer reached the view, and the families came from the rule, not from a row.
    expect(typography).toMatchObject({
      id: "typography",
      state: "derived",
      scripts: "thai-latin",
      controls: [],
      faces: { pairing: true },
    });
    if (typography?.id !== "typography") throw new Error("typography");
    expect(typography.faces?.reading.map((f) => f.id)).toEqual(["sarabun", "inter"]);
    expect(state.writes).toEqual([]);
    expect(state.limitsConsumed).toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("gives the typography node the answer control while no answer is stored", async () => {
    state.choice = agreed;
    state.foundation = [personality];
    const loaded = await loadProject(PROJECT);
    if (loaded.access !== "ready") throw new Error("not ready");
    expect(loaded.view.foundation.find((node) => node.id === "typography")).toMatchObject({
      scripts: null,
      faces: null,
      state: "needsAnswer",
      controls: ["answer"],
    });
  });

  // ORV-298 PR 3, T38, row 38: all three expression nodes, from a lineup, a personality, a
  // typography answer and a logo type answer; the working name and the architecture answer are the
  // two entries the logo type rests on.
  describe("expression replay, all three", () => {
    const rows = [
      personality,
      lineupEntry,
      {
        id: "e-3",
        node: "typography",
        kind: "answered",
        payload: { scripts: "thai-latin" },
        createdAt: "2026-11-18T06:00:00.000Z",
      },
      {
        id: "e-4",
        node: "architecture",
        kind: "answered",
        payload: { subBrands: false },
        createdAt: "2026-11-18T06:10:00.000Z",
      },
      {
        id: "e-5",
        node: "name",
        kind: "given",
        payload: { name: "ORIVILO" },
        createdAt: "2026-11-18T06:20:00.000Z",
      },
      {
        id: "e-6",
        node: "logo-type",
        kind: "answered",
        payload: { appIcon: false },
        createdAt: "2026-11-18T06:30:00.000Z",
      },
    ];

    it("loaded twice a day apart gives the same view, decisions and marks, and writes nothing", async () => {
      state.choice = agreed;
      state.foundation = rows;
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-11-19T03:00:00Z"));
      const first = await loadProject(PROJECT);
      vi.setSystemTime(new Date("2026-11-20T03:00:00Z"));
      const second = await loadProject(PROJECT);
      if (first.access !== "ready" || second.access !== "ready") throw new Error("not ready");
      expect(second).toEqual(first);
      const byId = (id: string) => first.view.foundation.find((node) => node.id === id);
      expect(byId("logo-type")).toMatchObject({
        id: "logo-type",
        state: "derived",
        appIcon: false,
        controls: [],
        decision: { type: "wordmark", reasons: ["wordmark"], name: "ORIVILO", length: 7 },
      });
      expect(byId("color")).toMatchObject({ id: "color", state: "derived" });
      expect(byId("typography")).toMatchObject({ id: "typography", state: "derived" });
      // No decision is stored: opening writes nothing and counts no limit.
      expect(state.writes).toEqual([]);
      expect(state.limitsConsumed).toBe(0);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("gives the logo type node the answer control while no answer is stored and the name is short", async () => {
      state.choice = agreed;
      state.foundation = rows.filter((r) => r.node !== "logo-type");
      const loaded = await loadProject(PROJECT);
      if (loaded.access !== "ready") throw new Error("not ready");
      expect(loaded.view.foundation.find((node) => node.id === "logo-type")).toMatchObject({
        appIcon: null,
        decision: null,
        state: "needsAnswer",
        controls: ["answer"],
      });
    });

    it("gives a long name its decision and no answer control", async () => {
      state.choice = agreed;
      state.foundation = rows
        .filter((r) => r.node !== "logo-type")
        .map((r) => (r.node === "name" ? { ...r, payload: { name: "Chase Manhattan Bank" } } : r));
      const loaded = await loadProject(PROJECT);
      if (loaded.access !== "ready") throw new Error("not ready");
      expect(loaded.view.foundation.find((node) => node.id === "logo-type")).toMatchObject({
        state: "derived",
        controls: [],
        decision: { type: "symbol-plus-name", reasons: ["longName"], length: 18, max: 12 },
      });
    });

    it("loads the logo type with a stored answer in the view JSON as keys and the name as typed", async () => {
      state.choice = agreed;
      state.foundation = rows;
      const loaded = await loadProject(PROJECT);
      if (loaded.access !== "ready") throw new Error("not ready");
      const node = loaded.view.foundation.find((n) => n.id === "logo-type");
      expect(JSON.stringify(node)).not.toMatch(/Wordmark|Waits for|characters/);
    });
  });

  it("gives the colour node the give control while no lineup is stored and the personality is", async () => {
    state.choice = agreed;
    state.foundation = [personality];
    const loaded = await loadProject(PROJECT);
    if (loaded.access !== "ready") throw new Error("not ready");
    expect(loaded.view.foundation.find((node) => node.id === "color")).toMatchObject({
      lineup: null,
      controls: ["give", "giveOwn", "draft", "own"],
    });
  });
});

// ORV-339 tech notes 7.1: the page loader holds what the screens need of the stored logo: the view
// from `opened.logo`, and the same-origin path of each draft. Opening reads rows and nothing else.
describe("the logo images", () => {
  const FRAME = {
    status: "ready",
    logoType: "wordmark",
    name: "ORIVILO",
    coreIdea: { skipped: false, statement: "ทำให้ทุกเช้าง่ายขึ้น" },
    signature: null,
    displayStyle: null,
    madeWithout: ["color", "typography"],
    provisionalOn: [],
  } as const;
  const draft = (round: string, variation: 0 | 1 | 2 | 3) => ({
    id: `${round}-draft-${variation}`,
    variation,
    mediaType: "image/png",
  });
  const round = (id: string, variations: Array<0 | 1 | 2 | 3> = [0, 1, 2, 3]) => ({
    id,
    createdAt: "2026-11-18T06:00:00.000Z",
    modelId: "google/gemini-nano-banana-2.1",
    promptVersion: "logo-image-1",
    frame: FRAME,
    requested: 4,
    returned: variations.length,
    estimateMicroUsd: 134_400,
    drafts: variations.map((v) => draft(id, v)),
  });
  const pick = (id: string, variation: 0 | 1 | 2 | 3) => ({
    draftId: `${id}-draft-${variation}`,
    roundId: id,
    createdAt: "2026-11-18T07:00:00.000Z",
    variation,
    mediaType: "image/png",
    modelId: "google/gemini-nano-banana-2.1",
    promptVersion: "logo-image-1",
    frame: FRAME,
  });
  const logoOf = (newest: unknown, picked: unknown) =>
    ({ newest, picked }) as Parameters<typeof logoImagesOf>[0];

  it("opens a stored logo-image-1 round with its family and no key added", async () => {
    const old = { ...round("r-old"), frame: { ...FRAME, signature: "lime", madeWithout: [] } };
    state.logo = { newest: old, picked: null };
    const loaded = await loadProject(PROJECT);
    if (loaded.access !== "ready") throw new Error("not ready");
    const node = loaded.view.foundation.find((n) => n.id === "logo-mark");
    expect(node).toMatchObject({ round: { promptVersion: "logo-image-1", frame: old.frame } });
  });

  it("builds the path of a draft from its id, encoded, in the one function", () => {
    expect(logoDraftSrc("round-1-draft-0")).toBe("/api/logo-drafts/round-1-draft-0");
    expect(logoDraftSrc("a/b c?d")).toBe("/api/logo-drafts/a%2Fb%20c%3Fd");
  });

  it("gives no path and no pick for a project with no round", () => {
    expect(logoImagesOf(undefined)).toEqual({ sources: {}, picked: null });
    expect(logoImagesOf(logoOf(null, null))).toEqual({ sources: {}, picked: null });
  });

  it("holds exactly the newest round's drafts, each at its path, and no pick with none", () => {
    const images = logoImagesOf(logoOf(round("r-2"), null));
    expect(images.sources).toEqual({
      "r-2-draft-0": "/api/logo-drafts/r-2-draft-0",
      "r-2-draft-1": "/api/logo-drafts/r-2-draft-1",
      "r-2-draft-2": "/api/logo-drafts/r-2-draft-2",
      "r-2-draft-3": "/api/logo-drafts/r-2-draft-3",
    });
    expect(images.picked).toBeNull();
  });

  it("numbers a pick by its place among the newest round's drafts when that round holds it", () => {
    const full = logoImagesOf(logoOf(round("r-2"), pick("r-2", 1)));
    expect(full.picked).toEqual({ src: "/api/logo-drafts/r-2-draft-1", draftNumber: 2 });
    // A round that returned variations 0 and 2: variation 2 is Draft 2, not Draft 3.
    const partial = logoImagesOf(logoOf(round("r-2", [0, 2]), pick("r-2", 2)));
    expect(partial.picked).toEqual({ src: "/api/logo-drafts/r-2-draft-2", draftNumber: 2 });
  });

  it("numbers a pick of an older round by its variation plus 1, and holds its path beside the newest round's", () => {
    const images = logoImagesOf(logoOf(round("r-2"), pick("r-1", 2)));
    expect(images.picked).toEqual({ src: "/api/logo-drafts/r-1-draft-2", draftNumber: 3 });
    expect(Object.keys(images.sources).sort()).toEqual([
      "r-1-draft-2",
      "r-2-draft-0",
      "r-2-draft-1",
      "r-2-draft-2",
      "r-2-draft-3",
    ]);
  });

  it("loads the view from opened.logo and the images from it", async () => {
    state.logo = { newest: round("r-2"), picked: pick("r-1", 0) };
    const loaded = await loadProject(PROJECT);
    if (loaded.access !== "ready") throw new Error("not ready");
    const node = loaded.view.foundation.find((n) => n.id === "logo-mark");
    expect(node).toMatchObject({
      id: "logo-mark",
      round: { id: "r-2", returned: 4 },
      pick: { draftId: "r-1-draft-0", roundId: "r-1" },
    });
    expect(loaded.logo).toEqual(logoImagesOf(state.logo as Parameters<typeof logoImagesOf>[0]));
    expect(loaded.logo.picked).toEqual({ src: "/api/logo-drafts/r-1-draft-0", draftNumber: 1 });
    // No key, hash, byte count or Storage URL: a path and a number, nothing else.
    expect(JSON.stringify(loaded.logo)).not.toMatch(/https?:|storage|sha256|bytes/i);
  });

  it("loaded twice a day apart gives the same view and images, writes nothing, counts no limit, calls no model", async () => {
    state.logo = { newest: round("r-2"), picked: pick("r-2", 3) };
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-19T03:00:00Z"));
    const first = await loadProject(PROJECT);
    vi.setSystemTime(new Date("2026-11-20T03:00:00Z"));
    const second = await loadProject(PROJECT);
    expect(second).toEqual(first);
    if (first.access !== "ready") throw new Error("not ready");
    expect(first.logo.picked?.draftNumber).toBe(4);
    expect(state.writes).toEqual([]);
    expect(state.beside).toEqual([]);
    expect(state.limitsConsumed).toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

// ORV-379 design section 20, T4 (spec row 9): the brand's menu gets the person's other brands through
// the list page's own service call and access check.
describe("loadOtherBrands", () => {
  const brand = (id: string, name: string) => ({ id, name, createdAt: SAVED });
  const others = Array.from({ length: 7 }, (_, i) =>
    brand(`0000000${i}-0000-4000-8000-00000000000a`, `Brand ${i}`),
  );

  it("asks the session's workspace and gives ids and names, newest first, five at most", async () => {
    state.projects = others;
    expect(await loadOtherBrands(PROJECT)).toEqual(
      others.slice(0, 5).map(({ id, name }) => ({ id, name })),
    );
    expect(state.listed).toEqual(["ws-a"]);
  });

  it("leaves this brand out before it counts to five, also with the address in capitals", async () => {
    const here = "abcdef00-0000-4000-8000-000000000000";
    state.projects = [brand(here, "Here"), ...others];
    const found = await loadOtherBrands(here.toUpperCase());
    expect(found.map((b) => b.name)).toEqual(others.slice(0, 5).map((b) => b.name));
  });

  it("reads nothing for a person who is not on the approved list", async () => {
    vi.stubEnv("READ_ALLOWED_EMAILS", "someone@example.com");
    state.projects = others;
    expect(await loadOtherBrands(PROJECT)).toEqual([]);
    expect(state.listed).toEqual([]);
  });

  it("gives none when the read fails, with one error line that holds no name", async () => {
    state.projects = others;
    state.listThrows = new Error("connection lost");
    expect(await loadOtherBrands(PROJECT)).toEqual([]);
    const lines = capture.lines.map((line) => expectLineShape(line));
    expect(lines).toMatchObject([
      { route: "business/listProjects", level: "error", outcome: "failed" },
    ]);
    expect(JSON.stringify(capture.lines.map((l) => l.args))).not.toContain("Brand 0");
  });
});
