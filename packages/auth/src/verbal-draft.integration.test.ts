import { businessDraft, businessIntake, eq, member } from "@orivilo/db";
import { createTestDatabase, HAS_TEST_DATABASE, type TestDatabase } from "@orivilo/db/testing";
import { draftVerbal, type VerbalDraft, type VerbalSources } from "@orivilo/intent-engine";
import { testUtils } from "better-auth/plugins";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BusinessError, businessService } from "./business.ts";
import { createAuth } from "./config.ts";
import { foundationService } from "./foundation.ts";
import { captureLines, expectLineShape } from "./log-testing.ts";
import { positioningService } from "./positioning.ts";
import { readNamedVerbalDraft, readVerbalDraft, verbalDraftService } from "./verbal-draft.ts";

// ORV-376 tech notes section 5 at the service, against a throwaway database as orivilo_app.
const ANSWERS = {
  idea: "Whole leaf tea from one farm, for office workers",
  value: "Every batch is dried in the shade",
};
const MODEL = "anthropic/claude-sonnet-5.5";
const STATEMENT = "Tea for the second cup";
const NO_SOURCES: VerbalSources = {
  name: { status: "draft", text: "Morning Mist" },
  positioning: null,
  personality: null,
  coreIdea: null,
};

const quote = { answer: "value", text: "dried in the shade" };
const answer = JSON.stringify({
  vision: "A calm afternoon at the desk",
  mission: "Morning Mist brings leaf tea to people at a desk",
  values: [
    { title: "Shade before speed", line: "We dry every batch out of the sun", quotes: [quote] },
    { title: "A known farm", line: "We say where each leaf grew", quotes: [quote] },
  ],
  voice: { lines: [], samples: { hello: "", offer: "", doubt: "", mistake: "" } },
  messages: [
    { text: "Dried in the shade", quotes: [quote] },
    { text: "Leaves from a single farm", quotes: [quote] },
  ],
});

const recordFor = (intakeId: string, sources: VerbalSources = NO_SOURCES) =>
  draftVerbal(
    { intake: ANSWERS, intakeId, sources },
    { complete: async () => answer, model: MODEL },
  );

describe.runIf(HAS_TEST_DATABASE)("the verbal draft", () => {
  let t: TestDatabase;
  let auth: ReturnType<typeof make>;
  let service: ReturnType<typeof businessService>;
  let verbal: ReturnType<typeof verbalDraftService>;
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
      { email, name: "Words", emailVerified: true },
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
      projectName: "Morning Mist",
      ...ANSWERS,
    });
    const [row] = await t.admin
      .select({ id: businessIntake.id })
      .from(businessIntake)
      .where(eq(businessIntake.projectId, projectId));
    return { ...a, projectId, intakeId: row?.id ?? "" };
  };
  type Who = Awaited<ReturnType<typeof create>>;
  const save = async (a: Who, sources?: VerbalSources) =>
    (await verbal.save(a.headers, a.workspaceId, await recordFor(a.intakeId, sources))).draftId;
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
  const rename = (a: Who, name: string) =>
    foundation.enter(a.headers, a.workspaceId, {
      projectId: a.projectId,
      node: "name",
      kind: "given",
      payload: { name },
    });

  beforeAll(async () => {
    t = await createTestDatabase();
    auth = make(t.app);
    const deps = { db: t.app, getSession: (headers: Headers) => auth.api.getSession({ headers }) };
    service = businessService(deps);
    verbal = verbalDraftService(deps);
    positioning = positioningService(deps);
    foundation = foundationService(deps);
  }, 60_000);
  afterAll(async () => {
    await t?.drop();
  });

  it("opens with no verbal draft before one is saved", async () => {
    const a = await create("vb-none@example.com");
    expect(await open(a)).toMatchObject({ verbalDraft: null, verbalDraftUnreadable: false });
  });

  it("saves one row and opens it again with its row id, every value as saved", async () => {
    const a = await create("vb-save@example.com");
    const record = await recordFor(a.intakeId);
    const { draftId } = await verbal.save(a.headers, a.workspaceId, record);
    const rows = await rowsOf(a.intakeId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: draftId,
      workspaceId: a.workspaceId,
      job: "verbal-draft",
      modelId: MODEL,
      adapterId: "verbal-draft",
      adapterVersion: "1",
      promptVersion: "verbal-prompt-2",
      createdBy: a.user.id,
    });
    expect(rows[0]?.options).toEqual(record.options);
    expect(rows[0]?.brand).toEqual(record.brand);
    expect((await open(a)).verbalDraft).toEqual({ ...record, id: draftId });
  });

  it("refuses a record that breaks the schema or quotes what the answers do not hold", async () => {
    const a = await create("vb-bad@example.com");
    const record = await recordFor(a.intakeId);
    const [vision, ...rest] = record.options;
    const moved: VerbalDraft = {
      ...record,
      options: [
        ...(vision ? [vision] : []),
        ...rest.map((part) =>
          part.part === "messages"
            ? {
                ...part,
                messages: part.messages.map((m) => ({
                  ...m,
                  quotes: m.quotes.map((q) => ({ ...q, start: q.start + 1, end: q.end + 1 })),
                })),
              }
            : part,
        ),
      ],
    };
    for (const bad of [{ ...record, options: [] }, moved]) {
      expect(await reasonOf(verbal.save(a.headers, a.workspaceId, bad))).toBe("invalid-input");
    }
    expect(await rowsOf(a.intakeId)).toEqual([]);
  });

  it("gives another workspace's intake and an unknown one the same not-found", async () => {
    const a = await create("vb-nf-a@example.com");
    const b = await create("vb-nf-b@example.com");
    for (const intakeId of [a.intakeId, "00000000-0000-4000-8000-000000000000"]) {
      const record = await recordFor(intakeId);
      expect(await reasonOf(verbal.save(b.headers, b.workspaceId, record))).toBe("not-found");
    }
    expect(await rowsOf(a.intakeId)).toEqual([]);
    await expect(
      verbal.save(b.headers, a.workspaceId, await recordFor(a.intakeId)),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("keeps one verbal draft per basis: a second save of one is not-saved and the first stays", async () => {
    const a = await create("vb-twice@example.com");
    const draftId = await save(a);
    expect(await reasonOf(save(a))).toBe("not-saved");
    expect((await rowsOf(a.intakeId)).map((r) => r.id)).toEqual([draftId]);
  });

  // The basis the reader builds: the positioning, the personality, the core idea and the name.
  it.each(["positioning", "personality", "coreIdea", "name"] as const)(
    "reads the draft of the basis now, by its %s, else the newest",
    async (source) => {
      const a = await create(`vb-basis-${source}@example.com`);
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
            payload: { statement: "Slow leaves, clear mind" },
          }),
        name: () => rename(a, "Evening Rain"),
      };
      if (source === "personality" || source === "coreIdea") await change.positioning();
      if (source === "coreIdea") {
        await foundation.enter(a.headers, a.workspaceId, {
          projectId: a.projectId,
          node: "identity-frame",
          kind: "skipped",
          payload: {},
        });
      }
      const before = await save(a, {
        ...NO_SOURCES,
        positioning:
          source === "personality" || source === "coreIdea"
            ? { status: "agreed", statement: STATEMENT }
            : null,
      });
      // A newer draft of another basis does not take its place.
      const other = await save(a, {
        ...NO_SOURCES,
        coreIdea: { status: "agreed", statement: "Another basis" },
      });
      expect((await open(a)).verbalDraft?.id).toBe(before);
      await change[source]();
      // No draft rests on what is now: the newest is read.
      expect((await open(a)).verbalDraft?.id).toBe(other);
    },
  );

  it("keeps a draft current through a new name that stands in none of its texts", async () => {
    const a = await create("vb-name@example.com");
    const before = await save(a, {
      ...NO_SOURCES,
      name: { status: "draft", text: "Somewhere Else" },
    });
    await save(a, { ...NO_SOURCES, coreIdea: { status: "agreed", statement: "Another basis" } });
    await rename(a, "Evening Rain");
    expect((await open(a)).verbalDraft?.id).toBe(before);
  });

  // The owner role skips row security, so only the readers' own conditions hold.
  it("reads nothing of another workspace or intake, row security out of the way", async () => {
    const a = await create("vb-own-a@example.com");
    const b = await create("vb-own-b@example.com");
    const draftId = await save(a);
    const intake = { id: a.intakeId, answers: { version: "intake-1" as const, ...ANSWERS } };
    const basis = {
      answers: "00000000",
      name: null,
      positioning: null,
      personality: null,
      coreIdea: null,
    };
    const read = (workspaceId: string, intakeId = a.intakeId) =>
      t.admin.transaction(async (tx) => [
        await readVerbalDraft(tx, workspaceId, { ...intake, id: intakeId }, basis),
        await readNamedVerbalDraft(tx, workspaceId, { ...intake, id: intakeId }, draftId),
      ]);
    expect((await read(a.workspaceId)).map((d) => d !== null)).toEqual([true, true]);
    expect(await read(b.workspaceId)).toEqual([null, null]);
    expect(await read(a.workspaceId, b.intakeId)).toEqual([null, null]);
  });

  const unreadableRow = async (a: Who, id: string, on: object) =>
    t.admin.insert(businessDraft).values({
      id,
      workspaceId: a.workspaceId,
      intakeId: a.intakeId,
      job: "verbal-draft",
      modelId: MODEL,
      adapterId: "verbal-draft",
      adapterVersion: "1",
      promptVersion: "verbal-prompt-2",
      options: [{}],
      brand: { on },
      createdBy: a.user.id,
    });

  it("never shows a row of the basis now that no longer parses, and keeps the project open", async () => {
    const a = await create("vb-unreadable@example.com");
    const on = (await recordFor(a.intakeId)).brand.on;
    await unreadableRow(a, "vb-unreadable", on);
    const capture = captureLines();
    try {
      expect(await open(a)).toMatchObject({ verbalDraft: null, verbalDraftUnreadable: true });
      expect(capture.lines.map((line) => expectLineShape(line))).toMatchObject([
        { step: "verbal-draft", outcome: "stored-invalid", level: "warn" },
      ]);
    } finally {
      capture.restore();
    }
  });

  it("lets a new draft be made over an unreadable row of another basis", async () => {
    const a = await create("vb-unreadable-older@example.com");
    const on = { ...(await recordFor(a.intakeId)).brand.on, positioning: "An older statement" };
    await unreadableRow(a, "vb-unreadable-older", on);
    const capture = captureLines();
    try {
      expect(await open(a)).toMatchObject({ verbalDraft: null, verbalDraftUnreadable: false });
      const draftId = await save(a);
      expect((await open(a)).verbalDraft?.id).toBe(draftId);
    } finally {
      capture.restore();
    }
  });
});
