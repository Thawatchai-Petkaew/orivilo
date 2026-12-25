import { businessDraft, businessIntake, eq, member } from "@orivilo/db";
import { createTestDatabase, HAS_TEST_DATABASE, type TestDatabase } from "@orivilo/db/testing";
import {
  type BrandDraft,
  brandDraftFits,
  draftBrand,
  draftPositioning,
  type PersonalityOn,
} from "@orivilo/intent-engine";
import { testUtils } from "better-auth/plugins";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { brandDraftService } from "./brand-draft.ts";
import { DRAFTS_READ } from "./draft-rows.ts";
import { BusinessError, businessService } from "./business.ts";
import { createAuth } from "./config.ts";
import { foundationService } from "./foundation.ts";
import { captureLines, expectLineShape } from "./log-testing.ts";
import { positioningService } from "./positioning.ts";

// ORV-362 tech notes section 4.1 at the service, against a throwaway database as orivilo_app.
const ANSWERS = { idea: "Roasted coffee for office workers", value: "Fresh beans every week" };
const MODEL = "anthropic/claude-sonnet-5.5";
const STATEMENT = "Fresh beans for the office, every week";

const typed = JSON.stringify({
  personality: {
    words: ["warm", "plain", "steady"],
    never: "rushed",
    scales: { playful: 2, expressive: 3, structured: 4, warm: 5, premium: 1 },
  },
  ideas: ["Coffee that is fresh", "A week of good mornings", "The office tastes better"].map(
    (statement) => ({ statement, quotes: [{ answer: "value", text: "Fresh beans" }] }),
  ),
});

const recordFor = (
  intakeId: string,
  personality: PersonalityOn | null = null,
  statement = STATEMENT,
) =>
  draftBrand(
    {
      intake: ANSWERS,
      intakeId,
      positioning: { status: "agreed", statement },
      personality,
    },
    { complete: async () => typed, model: MODEL },
  );

describe.runIf(HAS_TEST_DATABASE)("the brand draft", () => {
  let t: TestDatabase;
  let auth: ReturnType<typeof make>;
  let service: ReturnType<typeof businessService>;
  let brand: ReturnType<typeof brandDraftService>;
  let positioning: ReturnType<typeof positioningService>;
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
      { email, name: "Brand", emailVerified: true },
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
      projectName: "Drafted",
      ...ANSWERS,
    });
    const [row] = await t.admin
      .select({ id: businessIntake.id })
      .from(businessIntake)
      .where(eq(businessIntake.projectId, projectId));
    return { ...a, projectId, intakeId: row?.id ?? "" };
  };
  type Who = Awaited<ReturnType<typeof create>>;
  const save = async (a: Who) => brand.save(a.headers, a.workspaceId, await recordFor(a.intakeId));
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
    brand = brandDraftService(deps);
    positioning = positioningService(deps);
  }, 60_000);
  afterAll(async () => {
    await t?.drop();
  });

  it("opens with no brand draft before one is saved", async () => {
    const a = await create("br-none@example.com");
    expect(await open(a)).toMatchObject({
      brandDraft: null,
      draftModels: {},
    });
  });

  it("saves one row and opens it again with its row id, every value as saved", async () => {
    const a = await create("br-save@example.com");
    const record = await recordFor(a.intakeId);
    const { draftId } = await brand.save(a.headers, a.workspaceId, record);
    const rows = await rowsOf(a.intakeId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: draftId,
      workspaceId: a.workspaceId,
      job: "brand-draft",
      modelId: MODEL,
      adapterId: "brand-draft",
      adapterVersion: "1",
      promptVersion: "brand-prompt-2",
      createdBy: a.user.id,
    });
    expect(rows[0]?.options).toEqual(record.options);
    expect(rows[0]?.brand).toEqual(record.brand);
    const opened = await open(a);
    expect(opened.brandDraft).toEqual({ ...record, id: draftId, createdAt: expect.any(String) });
    // A brand draft is not a positioning draft.
    expect(opened.positioning.draft).toBeNull();
  });

  it("stands beside the positioning draft of the same intake", async () => {
    const a = await create("br-both@example.com");
    const positioningRecord = await draftPositioning(
      { intake: ANSWERS, intakeId: a.intakeId },
      {
        complete: async () =>
          JSON.stringify({
            options: ["One statement", "Another statement"].map((statement) => ({
              statement,
              quotes: [
                { answer: "value", text: "Fresh beans" },
                { answer: "idea", text: "office workers" },
              ],
            })),
          }),
        model: MODEL,
      },
    );
    const first = await positioning.saveDraft(a.headers, a.workspaceId, positioningRecord);
    const second = await save(a);
    const opened = await open(a);
    expect(opened.positioning.draft?.id).toBe(first.draftId);
    expect(opened.brandDraft?.id).toBe(second.draftId);
  });

  it("keeps the longest settled personality a draft can rest on", async () => {
    const a = await create("br-long@example.com");
    const personality: PersonalityOn = {
      axes: { playful: 0, expressive: 25, structured: 50, warm: 75, premium: 100 },
      person: "ก".repeat(2000),
      never: "ข".repeat(2000),
    };
    const record = await recordFor(a.intakeId, personality);
    await brand.save(a.headers, a.workspaceId, record);
    expect((await open(a)).brandDraft?.brand.on.personality).toEqual(personality);
  });

  // Security SEC-1 of PR 321: what `brandDraftFits` allows, the database takes.
  it("stores the largest brand the size check allows", async () => {
    const a = await create("br-worst@example.com");
    const control = (code: number, length: number) => String.fromCharCode(code).repeat(length);
    const axes = {
      playful: 100,
      expressive: 100,
      structured: 100,
      warm: 100,
      premium: 100,
    } as const;
    let length = 0;
    while (brandDraftFits(null, { axes, person: control(1, length + 1) })) length += 1;
    const record = await recordFor(a.intakeId, { axes, person: control(1, length) });
    record.brand.personality.words = [1, 2, 3].map((code) => control(code, 40));
    record.brand.personality.never = control(1, 80);
    record.brand.on.positioning = null;
    await brand.save(a.headers, a.workspaceId, record);
    expect((await open(a)).brandDraft?.brand).toEqual(record.brand);
  });

  // A positioning is measured in code points everywhere, so no draft is paid for and then refused.
  it("saves and opens a draft that rests on a positioning of 300 code points in 310 UTF-16 units, not 301", async () => {
    const a = await create("br-emoji@example.com");
    const statement = "ก".repeat(290) + "\u{1F642}".repeat(10);
    const choose = (text: string) =>
      positioning.choose(a.headers, a.workspaceId, {
        kind: "written",
        projectId: a.projectId,
        statement: text,
      });
    expect(await reasonOf(choose(`ก${statement}`))).toBe("invalid-input");
    await choose(statement);
    expect(brandDraftFits({ status: "agreed", statement }, null)).toBe(true);
    const record = await recordFor(a.intakeId, null, statement);
    const tooLong = structuredClone(record);
    tooLong.brand.on.positioning = `ก${statement}`;
    expect(await reasonOf(brand.save(a.headers, a.workspaceId, tooLong))).toBe("invalid-input");
    const { draftId } = await brand.save(a.headers, a.workspaceId, record);
    const opened = await open(a);
    expect(opened.brandDraft).toEqual({ ...record, id: draftId, createdAt: expect.any(String) });
    expect(opened.brandDraft?.brand.on.positioning).toBe(statement);
  });

  // ORV-368 tech notes section 4: the newest draft of the basis now is read.
  describe("made more than once", () => {
    const P1: PersonalityOn = {
      axes: { playful: 0, expressive: 25, structured: 50, warm: 75, premium: 100 },
      person: "calm, plain, kind",
    };
    const P2: PersonalityOn = { ...P1, person: "bold, loud, quick" };
    const agreed = async (email: string) => {
      const a = await create(email);
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "written",
        projectId: a.projectId,
        statement: STATEMENT,
      });
      return a;
    };
    const saveOn = async (a: Who, on: PersonalityOn | null) =>
      (await brand.save(a.headers, a.workspaceId, await recordFor(a.intakeId, on))).draftId;
    const give = (a: Who, { axes, person, never }: PersonalityOn) =>
      foundationService({
        db: t.app,
        getSession: (headers: Headers) => auth.api.getSession({ headers }),
      }).enter(a.headers, a.workspaceId, {
        projectId: a.projectId,
        node: "identity-frame",
        kind: "given",
        payload: { axes, person, ...(never === undefined ? {} : { never }) },
      });
    const shown = async (a: Who) => (await open(a)).brandDraft?.id;

    it("reads the draft of the basis now, the earlier one again on going back, else the newest", async () => {
      const a = await agreed("br-basis@example.com");
      const first = await saveOn(a, null);
      expect(await shown(a)).toBe(first);
      await give(a, P1);
      expect(await shown(a)).toBe(first);
      const onP1 = await saveOn(a, P1);
      expect(await shown(a)).toBe(onP1);
      await give(a, P2);
      // No draft rests on this one: the newest is read.
      expect(await shown(a)).toBe(onP1);
      const onP2 = await saveOn(a, P2);
      expect(await shown(a)).toBe(onP2);
      await give(a, P1);
      expect(await shown(a)).toBe(onP1);
      expect(await rowsOf(a.intakeId)).toHaveLength(3);
    });

    it("reads the draft that rested on the positioning now, over a newer one that did not", async () => {
      const a = await create("br-basis-positioning@example.com");
      const other = "Coffee that reaches the desk";
      const { draftId: older } = await brand.save(
        a.headers,
        a.workspaceId,
        await recordFor(a.intakeId, null, other),
      );
      const newer = await saveOn(a, null);
      expect(await shown(a)).toBe(newer);
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "written",
        projectId: a.projectId,
        statement: other,
      });
      expect(await shown(a)).toBe(older);
    });

    // ADR 0031: a person may draft again on the same answers, so a basis may hold more than one row.
    it("reads the newest draft of the basis now, and passes over a row that no longer parses", async () => {
      const a = await agreed("br-again@example.com");
      const first = await saveOn(a, null);
      const second = await saveOn(a, null);
      await saveOn(a, P1);
      expect(await rowsOf(a.intakeId)).toHaveLength(3);
      expect(await shown(a)).toBe(second);
      const spoil = (id: string) =>
        t.admin
          .update(businessDraft)
          .set({ options: [{}, {}] })
          .where(eq(businessDraft.id, id));
      await spoil(second);
      expect(await shown(a)).toBe(first);
    });

    it("looks at the twenty newest rows and no further, whichever basis they rest on", async () => {
      const a = await agreed("br-many@example.com");
      const first = await saveOn(a, null);
      const record = await recordFor(a.intakeId, P1);
      let last = "";
      for (let i = 0; i < DRAFTS_READ - 1; i += 1) {
        last = (await brand.save(a.headers, a.workspaceId, record)).draftId;
      }
      expect(await shown(a)).toBe(first);
      last = (await brand.save(a.headers, a.workspaceId, record)).draftId;
      expect(await shown(a)).toBe(last);
    });

    // Review R5: a draft made with no personality rests on its own.
    it("finds the first draft again on going back to the drafted personality, word for word", async () => {
      const a = await agreed("br-own@example.com");
      const first = await saveOn(a, null);
      const own: PersonalityOn = {
        axes: { playful: 25, expressive: 50, structured: 75, warm: 100, premium: 0 },
        person: "warm, plain, steady",
        never: "rushed",
      };
      await give(a, P2);
      const onP2 = await saveOn(a, P2);
      expect(await shown(a)).toBe(onP2);
      await give(a, own);
      expect(await shown(a)).toBe(first);
    });

    it("reads the newest draft that parses, or none, when the bad row rests on another basis", async () => {
      const a = await agreed("br-other-bad@example.com");
      const first = await saveOn(a, null);
      const onP1 = await saveOn(a, P1);
      await give(a, P2);
      const spoil = (id: string) =>
        t.admin
          .update(businessDraft)
          .set({ options: [{}, {}] })
          .where(eq(businessDraft.id, id));
      await spoil(onP1);
      expect(await open(a)).toMatchObject({
        brandDraft: { id: first },
      });
      await spoil(first);
      expect(await open(a)).toMatchObject({ brandDraft: null });
    });
  });

  it("refuses a record the schema refuses or whose quotes are not in the saved answers, and writes nothing", async () => {
    const a = await create("br-bad@example.com");
    const good = await recordFor(a.intakeId);
    for (const bad of [
      { ...good, options: good.options.slice(1) },
      { ...good, job: "positioning-draft" },
      { ...good, extra: true },
      "not a draft",
      {
        ...good,
        options: good.options.map((o) => ({
          ...o,
          quotes: o.quotes.map((q) => ({ ...q, start: q.start + 1, end: q.end + 1 })),
        })),
      },
    ]) {
      expect(await reasonOf(brand.save(a.headers, a.workspaceId, bad as BrandDraft))).toBe(
        "invalid-input",
      );
    }
    expect(await rowsOf(a.intakeId)).toEqual([]);
  });

  it("answers one not-found for another workspace's intake and an unknown one, and 401 with no session", async () => {
    const a = await create("br-a@example.com");
    const b = await signIn("br-b@example.com");
    const record = await recordFor(a.intakeId);
    const other = await reasonOf(brand.save(b.headers, b.workspaceId, record));
    const unknown = await reasonOf(
      brand.save(b.headers, b.workspaceId, { ...record, intakeId: "no-such-intake" }),
    );
    expect([other, unknown]).toEqual(["not-found", "not-found"]);
    await expect(brand.save(new Headers(), a.workspaceId, record)).rejects.toMatchObject({
      status: 401,
    });
    await expect(brand.save(b.headers, a.workspaceId, record)).rejects.toMatchObject({
      name: "Denied",
    });
    expect(await rowsOf(a.intakeId)).toEqual([]);
  });

  it("answers not-found for another workspace's intake by its own filter, with row security off", async () => {
    const a = await create("br-wall-a@example.com");
    const b = await signIn("br-wall-b@example.com");
    // The owner role skips row security, so the service's own workspace filter is the only wall.
    const unguarded = brandDraftService({
      db: t.admin,
      getSession: (headers: Headers) => auth.api.getSession({ headers }),
    });
    const record = await recordFor(a.intakeId);
    expect(await reasonOf(unguarded.save(b.headers, b.workspaceId, record))).toBe("not-found");
    expect(await rowsOf(a.intakeId)).toEqual([]);
  });

  it("does not read the draft of an older intake", async () => {
    const a = await create("br-older@example.com");
    await save(a);
    await t.admin.insert(businessIntake).values({
      id: "bi-br-newer",
      workspaceId: a.workspaceId,
      projectId: a.projectId,
      version: "intake-1",
      // The same words, so only the intake, and no quote check, keeps the old draft out.
      ...ANSWERS,
      createdBy: a.user.id,
      createdAt: new Date(Date.now() + 60_000),
    });
    expect((await open(a)).brandDraft).toBeNull();
  });

  // A proposal must not close the project: unlike a positioning draft, it reads as none.
  it.each([
    [
      "a brand column that no longer parses",
      "br-t1@example.com",
      // What it rested on still reads, so it is still the draft of the basis now.
      () => ({ brand: { on: { positioning: STATEMENT, personality: null } } }),
    ],
    [
      "options that no longer parse",
      "br-t2@example.com",
      () => ({ options: [{ statement: "x" }, { statement: "y" }] }),
    ],
    [
      "quotes that are no longer in the saved answers",
      "br-t3@example.com",
      (options: BrandDraft["options"]) => ({
        options: options.map((o) => ({
          ...o,
          quotes: o.quotes.map((q) => ({ ...q, text: `${q.text.slice(0, -1)}!` })),
        })),
      }),
    ],
  ] as const)(
    "opens a project with %s, with no brand draft and one warn line",
    async (_name, email, change) => {
      const a = await create(email);
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "written",
        projectId: a.projectId,
        statement: STATEMENT,
      });
      await save(a);
      const where = eq(businessDraft.intakeId, a.intakeId);
      const [row] = await rowsOf(a.intakeId);
      await t.admin
        .update(businessDraft)
        .set(change(row?.options as BrandDraft["options"]))
        .where(where);
      const before = await rowsOf(a.intakeId);
      const capture = captureLines();
      let opened: Awaited<ReturnType<typeof service.open>>;
      try {
        opened = await open(a);
      } finally {
        capture.restore();
      }
      expect(opened.brandDraft).toBeNull();
      expect(opened.intake.idea).toBe(ANSWERS.idea);
      expect(capture.lines.map((line) => expectLineShape(line))).toMatchObject([
        { step: "brand-draft", outcome: "stored-invalid", level: "warn" },
      ]);
      const all = JSON.stringify(capture.lines.map((l) => l.args));
      for (const never of [email, a.projectId, a.intakeId, "Fresh beans", STATEMENT]) {
        expect(all).not.toContain(never);
      }
      expect(await rowsOf(a.intakeId)).toEqual(before);
    },
  );
});
