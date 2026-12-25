import { businessDraft, businessIntake, eq, member } from "@orivilo/db";
import { createTestDatabase, HAS_TEST_DATABASE, type TestDatabase } from "@orivilo/db/testing";
import {
  COLOR_PROMPT_VERSION,
  type ColorDraft,
  type ColorSources,
  draftBrand,
  draftColors,
  type StoredEntry,
} from "@orivilo/intent-engine";
import { testUtils } from "better-auth/plugins";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { brandDraftService } from "./brand-draft.ts";
import {
  colorDraftService,
  readColorDraft,
  readNamedColorDraft,
  readPickedColorDraft,
} from "./color-draft.ts";
import { BusinessError, businessService } from "./business.ts";
import { createAuth } from "./config.ts";
import { foundationService } from "./foundation.ts";
import { captureLines, expectLineShape } from "./log-testing.ts";
import { positioningService } from "./positioning.ts";

// ORV-363 tech notes section 6 at the service, against a throwaway database as orivilo_app.
const ANSWERS = { idea: "Roasted coffee for office workers", value: "Fresh beans every week" };
const MODEL = "anthropic/claude-sonnet-5.5";
const STATEMENT = "Fresh beans for the office, every week";
const NO_SOURCES: ColorSources = { personality: null, positioning: null, coreIdea: null };

const answer = JSON.stringify({
  offers: [
    ["#2F6B4F", "Tea green"],
    ["#2E3A87", "Night blue"],
    ["#A65A3A", "Clay orange"],
  ].map(([hex, name]) => ({
    hex,
    name,
    reason: "From the fresh beans.",
    quote: { answer: "value", text: "Fresh beans" },
  })),
});

const recordFor = (intakeId: string, sources: ColorSources = NO_SOURCES) =>
  draftColors(
    { intake: ANSWERS, intakeId, sources },
    { complete: async () => answer, model: MODEL },
  );

const statementSource = (statement: string) => ({ status: "agreed" as const, statement });

describe.runIf(HAS_TEST_DATABASE)("the colour draft", () => {
  let t: TestDatabase;
  let auth: ReturnType<typeof make>;
  let service: ReturnType<typeof businessService>;
  let color: ReturnType<typeof colorDraftService>;
  let positioning: ReturnType<typeof positioningService>;
  let foundation: ReturnType<typeof foundationService>;
  const make = (db: TestDatabase["app"]) =>
    createAuth({
      db,
      secret: "test-secret-that-is-long-enough-0123456789",
      baseURL: "http://localhost:3000",
      google: { clientId: "test", clientSecret: "test" },
      plugins: [testUtils()],
    });
  interface TestHelpersLike {
    login(input: { userId: string }): Promise<{ headers: Headers }>;
  }
  const signIn = async (email: string) => {
    const ctx = await auth.$context;
    const user = await ctx.internalAdapter.createUser(
      { email, name: "Colour", emailVerified: true },
      { method: "oauth", oauth: { providerId: "google" } },
    );
    const { headers } = await (ctx as unknown as { test: TestHelpersLike }).test.login({
      userId: user.id,
    });
    const [own] = await t.admin
      .select({ id: member.organizationId })
      .from(member)
      .where(eq(member.userId, user.id));
    return { user, headers, workspaceId: own?.id ?? "" };
  };
  const create = async (email: string) => {
    const a = await signIn(email);
    const { projectId } = await service.create(a.headers, a.workspaceId, {
      projectName: "Coloured",
      ...ANSWERS,
    });
    const [row] = await t.admin
      .select({ id: businessIntake.id })
      .from(businessIntake)
      .where(eq(businessIntake.projectId, projectId));
    return { ...a, projectId, intakeId: row?.id ?? "" };
  };
  type Who = Awaited<ReturnType<typeof create>>;
  const save = async (a: Who, sources?: ColorSources) =>
    (await color.save(a.headers, a.workspaceId, await recordFor(a.intakeId, sources))).draftId;
  const open = (a: Who) => service.open(a.headers, a.workspaceId, a.projectId);
  const rowsOf = (intakeId: string) =>
    t.admin.select().from(businessDraft).where(eq(businessDraft.intakeId, intakeId));
  const reasonOf = async (run: Promise<unknown>) => {
    const error = await run.then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(BusinessError);
    return (error as BusinessError).reason;
  };

  beforeAll(async () => {
    t = await createTestDatabase();
    auth = make(t.app);
    const deps = { db: t.app, getSession: (headers: Headers) => auth.api.getSession({ headers }) };
    service = businessService(deps);
    color = colorDraftService(deps);
    positioning = positioningService(deps);
    foundation = foundationService(deps);
  }, 60_000);
  afterAll(async () => {
    await t?.drop();
  });

  it("opens with no colour draft before one is saved", async () => {
    const a = await create("co-none@example.com");
    expect(await open(a)).toMatchObject({
      colorDraft: null,
      colorDraftUnreadable: false,
      pickedColorDraft: null,
    });
  });

  it("saves one row and opens it again with its row id, every value as saved", async () => {
    const a = await create("co-save@example.com");
    const record = await recordFor(a.intakeId);
    const { draftId } = await color.save(a.headers, a.workspaceId, record);
    const rows = await rowsOf(a.intakeId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: draftId,
      workspaceId: a.workspaceId,
      job: "color-draft",
      modelId: MODEL,
      adapterId: "color-draft",
      adapterVersion: "1",
      promptVersion: COLOR_PROMPT_VERSION,
      createdBy: a.user.id,
    });
    expect(rows[0]?.options).toEqual(record.options);
    expect(rows[0]?.brand).toEqual(record.brand);
    const opened = await open(a);
    expect(opened.colorDraft).toEqual({ ...record, id: draftId });
    expect(opened.brandDraft).toBeNull();
    expect(opened.positioning.draft).toBeNull();
  });

  it("refuses a record that breaks the schema or quotes what the answers do not hold", async () => {
    const a = await create("co-bad@example.com");
    const record = await recordFor(a.intakeId);
    const [first, ...rest] = record.options;
    if (first === undefined) throw new Error("no offer");
    const moved: ColorDraft = {
      ...record,
      options: [{ ...first, quote: { ...first.quote, start: 1, end: 12 } }, ...rest],
    };
    for (const bad of [{ ...record, options: [first] }, moved]) {
      expect(await reasonOf(color.save(a.headers, a.workspaceId, bad))).toBe("invalid-input");
    }
    expect(await rowsOf(a.intakeId)).toEqual([]);
  });

  it("gives another workspace's intake and an unknown one the same not-found", async () => {
    const a = await create("co-nf-a@example.com");
    const b = await create("co-nf-b@example.com");
    for (const intakeId of [a.intakeId, "00000000-0000-4000-8000-000000000000"]) {
      const record = await recordFor(intakeId);
      expect(await reasonOf(color.save(b.headers, b.workspaceId, record))).toBe("not-found");
    }
    expect(await rowsOf(a.intakeId)).toEqual([]);
    await expect(
      color.save(b.headers, a.workspaceId, await recordFor(a.intakeId)),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("keeps one colour draft per basis: a second save of one is not-saved and the first stays", async () => {
    const a = await create("co-twice@example.com");
    const draftId = await save(a);
    expect(await reasonOf(save(a))).toBe("not-saved");
    expect((await rowsOf(a.intakeId)).map((r) => r.id)).toEqual([draftId]);
  });

  // The basis the reader builds: the positioning, the personality and the core idea now.
  it.each(["positioning", "personality", "coreIdea"] as const)(
    "reads the draft of the basis now, by its %s, else the newest",
    async (source) => {
      const a = await create(`co-basis-${source}@example.com`);
      const first = await save(a);
      const change = {
        positioning: () =>
          positioning.choose(a.headers, a.workspaceId, {
            kind: "written",
            projectId: a.projectId,
            statement: STATEMENT,
          }),
        personality: () =>
          foundation.enter(a.headers, a.workspaceId, {
            projectId: a.projectId,
            node: "identity-frame",
            kind: "given",
            payload: {
              axes: { playful: 0, expressive: 25, structured: 50, warm: 75, premium: 100 },
            },
          }),
        coreIdea: () =>
          foundation.enter(a.headers, a.workspaceId, {
            projectId: a.projectId,
            node: "core-idea",
            kind: "written",
            payload: { statement: "Mornings made plain" },
          }),
      };
      // A core idea is allowed once the positioning is agreed: both readings start from there.
      if (source !== "positioning") await change.positioning();
      if (source === "coreIdea") {
        await foundation.enter(a.headers, a.workspaceId, {
          projectId: a.projectId,
          node: "identity-frame",
          kind: "skipped",
          payload: {},
        });
      }
      const base = source === "positioning" ? NO_SOURCES : null;
      const onStatement: ColorSources = {
        ...NO_SOURCES,
        positioning: statementSource(STATEMENT),
      };
      const before = base === null ? await save(a, onStatement) : first;
      expect((await open(a)).colorDraft?.id).toBe(before);
      // A newer draft of another basis does not take its place.
      const other = await save(a, { ...NO_SOURCES, coreIdea: statementSource("Another basis") });
      expect((await open(a)).colorDraft?.id).toBe(before);
      await change[source]();
      // No draft rests on what is now: the newest is read.
      expect((await open(a)).colorDraft?.id).toBe(other);
    },
  );

  // The basis holds what AI drafted too: the brand draft's personality and first idea. A brand
  // draft row beside them is no colour draft, however new it is.
  it("reads the draft made on the drafted personality and idea", async () => {
    const a = await create("co-drafted@example.com");
    const brand = await draftBrand(
      { intake: ANSWERS, intakeId: a.intakeId, positioning: null, personality: null },
      {
        complete: async () =>
          JSON.stringify({
            personality: {
              words: ["warm", "plain", "steady"],
              never: "rushed",
              scales: { playful: 2, expressive: 3, structured: 4, warm: 5, premium: 1 },
            },
            ideas: ["Fresh coffee", "Good mornings", "Office taste"].map((statement) => ({
              statement,
              quotes: [{ answer: "value", text: "Fresh beans" }],
            })),
          }),
        model: MODEL,
      },
    );
    const drafted = await save(a, {
      ...NO_SOURCES,
      personality: {
        status: "draft",
        axes: brand.brand.personality.axes,
        person: brand.brand.personality.words.join(", "),
        never: brand.brand.personality.never,
      },
      coreIdea: statementSource("Fresh coffee"),
    });
    const other = await save(a, {
      ...NO_SOURCES,
      coreIdea: statementSource("Another basis"),
    });
    await brandDraftService({
      db: t.app,
      getSession: (headers: Headers) => auth.api.getSession({ headers }),
    }).save(a.headers, a.workspaceId, brand);
    expect((await open(a)).colorDraft?.id).toBe(drafted);
    // With the personality skipped no colour draft rests on what is now: the newest colour draft is
    // read, not the newer brand draft.
    await foundation.enter(a.headers, a.workspaceId, {
      projectId: a.projectId,
      node: "identity-frame",
      kind: "skipped",
      payload: {},
    });
    expect(await open(a)).toMatchObject({
      colorDraft: { id: other },
      colorDraftUnreadable: false,
    });
  });

  // The owner role skips row security, so only the readers' own conditions hold.
  it("reads nothing of another workspace or project, row security out of the way", async () => {
    const a = await create("co-own-a@example.com");
    const b = await create("co-own-b@example.com");
    const draftId = await save(a);
    const intake = { id: a.intakeId, answers: { version: "intake-1" as const, ...ANSWERS } };
    const basis = { positioning: null, personality: null, coreIdea: null };
    const colour: StoredEntry = {
      id: "e",
      createdAt: "2026-12-24T00:00:00.000Z",
      node: "color",
      kind: "own",
      payload: {
        hex: "#2F6B4F",
        name: "Tea green",
        draft: { id: draftId, option: 1, as: "picked" },
        on: basis,
      },
    };
    const read = (workspaceId: string, projectId: string) =>
      t.admin.transaction(async (tx) => [
        await readColorDraft(tx, workspaceId, intake, basis),
        await readNamedColorDraft(tx, workspaceId, intake, draftId),
        await readPickedColorDraft(tx, workspaceId, projectId, [colour], null),
      ]);
    expect((await read(a.workspaceId, a.projectId)).map((d) => d && d !== "unreadable")).toEqual([
      true,
      true,
      true,
    ]);
    expect(await read(b.workspaceId, a.projectId)).toEqual([null, null, null]);
    expect((await read(a.workspaceId, b.projectId))[2]).toBeNull();
  });

  it("never shows a row that no longer parses, and keeps the project open", async () => {
    const a = await create("co-unreadable@example.com");
    await t.admin.insert(businessDraft).values({
      id: "co-unreadable",
      workspaceId: a.workspaceId,
      intakeId: a.intakeId,
      job: "color-draft",
      modelId: MODEL,
      adapterId: "color-draft",
      adapterVersion: "1",
      promptVersion: "color-prompt-1",
      options: [{}, {}],
      brand: { on: { positioning: null, personality: null, coreIdea: null } },
      createdBy: a.user.id,
    });
    const capture = captureLines();
    try {
      expect(await open(a)).toMatchObject({ colorDraft: null, colorDraftUnreadable: true });
      expect(capture.lines.map((line) => expectLineShape(line))).toMatchObject([
        { step: "color-draft", outcome: "stored-invalid", level: "warn" },
      ]);
    } finally {
      capture.restore();
    }
  });

  // ORV-363 early review STORE-5: an unreadable row of an older basis holds no key of this one.
  it("lets a new draft be made over an unreadable row of another basis", async () => {
    const a = await create("co-unreadable-older@example.com");
    await t.admin.insert(businessDraft).values({
      id: "co-unreadable-older",
      workspaceId: a.workspaceId,
      intakeId: a.intakeId,
      job: "color-draft",
      modelId: MODEL,
      adapterId: "color-draft",
      adapterVersion: "1",
      promptVersion: "color-prompt-1",
      options: [{}, {}],
      brand: { on: { positioning: "An older statement", personality: null, coreIdea: null } },
      createdBy: a.user.id,
    });
    const capture = captureLines();
    try {
      expect(await open(a)).toMatchObject({ colorDraft: null, colorDraftUnreadable: false });
      const draftId = await save(a);
      expect((await open(a)).colorDraft?.id).toBe(draftId);
    } finally {
      capture.restore();
    }
  });
});
