import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  businessDraft,
  businessIntake,
  businessPositioningChoice,
  businessReading,
  desc,
  eq,
  logoDraft,
  logoPick,
  logoRound,
  member,
  organization,
  project,
  sql,
} from "@orivilo/db";
import { inWorkspace } from "@orivilo/db/client";
import { createTestDatabase, HAS_TEST_DATABASE, type TestDatabase } from "@orivilo/db/testing";
import {
  type BusinessReading,
  draftPositioning,
  keptFrameOf,
  type LogoFrameReady,
  modelReading,
  type PositioningDraft,
  positioningGate,
  readBusiness,
  ruleBasedReading,
  toBusinessView,
} from "@orivilo/intent-engine";
import { testUtils } from "better-auth/plugins";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Denied } from "./access.ts";
import { BUSINESS_LIST_LIMIT, BusinessError, businessService } from "./business.ts";
import { createAuth } from "./config.ts";
import { captureLines, expectLineShape } from "./log-testing.ts";
import { logoService, type NewLogoRound, readLogo } from "./logo.ts";
import { positioningService } from "./positioning.ts";

// ORV-281 rows 9, 13 and 17 at the service, against a throwaway database as orivilo_app.
const intake = {
  projectName: "ร้านกาแฟคั่วเอง",
  idea: "ขายกาแฟคั่วสดให้คนทำงานในย่านอารีย์",
  industry: "ร้านอาหารและเครื่องดื่ม",
  customers: "พนักงานออฟฟิศ",
  problem: "กาแฟร้านทั่วไปไม่สด",
  competitors: "ร้านกาแฟเชน",
  value: "คั่วสดทุกเช้า",
  website: "example.com",
};

describe.runIf(HAS_TEST_DATABASE)("business projects", () => {
  let t: TestDatabase;
  let auth: ReturnType<typeof make>;
  let service: ReturnType<typeof businessService>;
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
  const signIn = async (email: string, name: string) => {
    const ctx = await auth.$context;
    const user = await ctx.internalAdapter.createUser(
      { email, name, emailVerified: true },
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

  beforeAll(async () => {
    t = await createTestDatabase();
    auth = make(t.app);
    const deps = { db: t.app, getSession: (headers: Headers) => auth.api.getSession({ headers }) };
    service = businessService(deps);
    positioning = positioningService(deps);
  }, 60_000);
  afterAll(async () => {
    await t?.drop();
  });

  it("create writes one project and one intake in the active workspace (T11)", async () => {
    const a = await signIn("a@example.com", "Anna");
    const { projectId } = await service.create(a.headers, a.workspaceId, intake);
    const projects = await t.admin.select().from(project).where(eq(project.id, projectId));
    expect(projects.map((p) => [p.workspaceId, p.name, p.createdBy])).toEqual([
      [a.workspaceId, intake.projectName, a.user.id],
    ]);
    const rows = await t.admin
      .select()
      .from(businessIntake)
      .where(eq(businessIntake.projectId, projectId));
    expect(rows).toHaveLength(1);
    // ORV-368: with no second argument the run has no event.
    expect((await service.open(a.headers, a.workspaceId, projectId)).run.events).toEqual([]);
    expect(rows[0]).toMatchObject({
      workspaceId: a.workspaceId,
      createdBy: a.user.id,
      version: "intake-1",
      idea: intake.idea,
      industry: intake.industry,
      customers: intake.customers,
      problem: intake.problem,
      competitors: intake.competitors,
      value: intake.value,
      // The check keeps what `websiteOf` makes of what was typed.
      website: "https://example.com/",
    });
  });

  it("create leaves no project behind when the intake insert fails (T11)", async () => {
    const a = await signIn("atomic@example.com", "Atom");
    // The engine's check drops a NUL character, so no input it accepts fails in Postgres. A probe
    // constraint on this throwaway database refuses one idea at the intake insert, which follows
    // the project insert in the same transaction.
    await t.admin.execute(
      sql`alter table business_intake add constraint atomic_probe check (idea <> 'atomic probe')`,
    );
    await expect(
      service.create(a.headers, a.workspaceId, { projectName: "Atomic", idea: "atomic probe" }),
    ).rejects.toThrow();
    await t.admin.execute(sql`alter table business_intake drop constraint atomic_probe`);
    const left = await t.admin.select().from(project).where(eq(project.workspaceId, a.workspaceId));
    expect(left).toEqual([]);
  });

  it("create refuses input the engine's check refuses, and writes nothing (T11)", async () => {
    const a = await signIn("refused@example.com", "Rin");
    for (const bad of [
      { projectName: "", idea: "x" },
      { projectName: "n", idea: "" },
      { projectName: "n", idea: "x".repeat(2001) },
      { projectName: "ก".repeat(121), idea: "x" },
      { projectName: "n", idea: "x", website: "https://user:secret@example.com" },
      { projectName: "n", idea: "x", workspaceId: "other" },
    ]) {
      await expect(service.create(a.headers, a.workspaceId, bad)).rejects.toMatchObject({
        name: "BusinessError",
        reason: "invalid-input",
      });
    }
    expect(
      await t.admin.select().from(project).where(eq(project.workspaceId, a.workspaceId)),
    ).toEqual([]);
  });

  it("create is denied without a session and for a workspace the caller is not in (T11)", async () => {
    const a = await signIn("denied-a@example.com", "Dee");
    const b = await signIn("denied-b@example.com", "Dan");
    await expect(service.create(new Headers(), a.workspaceId, intake)).rejects.toMatchObject({
      status: 401,
    });
    await expect(service.create(b.headers, a.workspaceId, intake)).rejects.toMatchObject({
      status: 404,
      reason: "not-a-member",
    });
    expect(
      await t.admin.select().from(project).where(eq(project.workspaceId, a.workspaceId)),
    ).toEqual([]);
  });

  it("opens a project with its checked answers and its save time (T11)", async () => {
    const a = await signIn("open@example.com", "Ola");
    const { projectId } = await service.create(a.headers, a.workspaceId, {
      projectName: "Open",
      idea: "Roasted coffee",
    });
    const opened = await service.open(a.headers, a.workspaceId, projectId);
    expect(opened.project).toMatchObject({ id: projectId, name: "Open" });
    expect(opened.intake).toEqual({ version: "intake-1", idea: "Roasted coffee" });
    const [row] = await t.admin
      .select({ at: businessIntake.createdAt })
      .from(businessIntake)
      .where(eq(businessIntake.projectId, projectId));
    expect(opened.savedAt).toEqual(row?.at);
  });

  it("opens the newest intake of a project, and shows a row changed outside the app as invalid (T11)", async () => {
    const a = await signIn("newest@example.com", "Nok");
    const { projectId } = await service.create(a.headers, a.workspaceId, {
      projectName: "Newest",
      idea: "first",
    });
    await t.admin.insert(businessIntake).values({
      id: "bi-newest-later",
      workspaceId: a.workspaceId,
      projectId,
      version: "intake-1",
      idea: "second",
      createdBy: a.user.id,
      createdAt: new Date(Date.now() + 60_000),
    });
    expect((await service.open(a.headers, a.workspaceId, projectId)).intake.idea).toBe("second");

    // Valid for the database's checks, refused by the stored form: a website that is not what
    // `websiteOf` keeps.
    await t.admin
      .update(businessIntake)
      .set({ website: "ftp://example.com" })
      .where(eq(businessIntake.id, "bi-newest-later"));
    await expect(service.open(a.headers, a.workspaceId, projectId)).rejects.toMatchObject({
      reason: "invalid-stored",
    });
  });

  it("answers not-found the same way for another workspace's project and an unknown id (T12)", async () => {
    const a = await signIn("owner-a@example.com", "Aon");
    const b = await signIn("owner-b@example.com", "Bua");
    const { projectId } = await service.create(a.headers, a.workspaceId, {
      projectName: "A only",
      idea: "x",
    });
    const refusal = async (id: string) => {
      const error = await service.open(b.headers, b.workspaceId, id).then(
        () => null,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(BusinessError);
      return error as BusinessError;
    };
    const other = await refusal(projectId);
    const unknown = await refusal("00000000-0000-4000-8000-000000000000");
    const notAnId = await refusal("not-an-id");
    expect([other.reason, unknown.reason, notAnId.reason]).toEqual([
      "not-found",
      "not-found",
      "not-found",
    ]);
    expect([unknown.message, notAnId.message]).toEqual([other.message, other.message]);
    // Asking in A's workspace is denied before any query, as a workspace the caller is not in.
    await expect(service.open(b.headers, a.workspaceId, projectId)).rejects.toMatchObject({
      status: 404,
      reason: "not-a-member",
    });
    // And without the helper, row security alone returns nothing.
    const rows = await inWorkspace(t.app, b.workspaceId, (tx) =>
      tx.select().from(project).where(eq(project.id, projectId)),
    );
    expect(rows).toEqual([]);
  });

  it("lists the workspace's projects newest first, and none as empty (T13)", async () => {
    const a = await signIn("list-a@example.com", "Lek");
    const b = await signIn("list-b@example.com", "Bow");
    const c = await signIn("list-c@example.com", "Cho");
    expect(await service.list(c.headers, c.workspaceId)).toEqual([]);
    // Names are in reverse order of saving, so ordering by name would show the opposite.
    const first = await service.create(a.headers, a.workspaceId, {
      projectName: "Z first",
      idea: "x",
    });
    const second = await service.create(a.headers, a.workspaceId, {
      projectName: "M second",
      idea: "x",
    });
    const third = await service.create(a.headers, a.workspaceId, {
      projectName: "A third",
      idea: "x",
    });
    await service.create(b.headers, b.workspaceId, { projectName: "Not mine", idea: "x" });
    // A project with no intake is not listed.
    await t.admin
      .insert(project)
      .values({ id: "p-no-intake", workspaceId: a.workspaceId, name: "No intake" });
    const listed = await service.list(a.headers, a.workspaceId);
    expect(listed.map((p) => [p.id, p.name])).toEqual([
      [third.projectId, "A third"],
      [second.projectId, "M second"],
      [first.projectId, "Z first"],
    ]);
    expect(listed[0]?.createdAt).toBeInstanceOf(Date);
    await expect(service.list(b.headers, a.workspaceId)).rejects.toMatchObject({ status: 404 });
  });

  it("lists at most the bound, newest first (T13)", async () => {
    const a = await signIn("many@example.com", "Mai");
    const total = BUSINESS_LIST_LIMIT + 1;
    const base = Date.now() - 10 * 60_000;
    const ids = Array.from({ length: total }, (_, i) => `many-${String(i).padStart(3, "0")}`);
    await t.admin.insert(project).values(
      ids.map((id, i) => ({
        id,
        workspaceId: a.workspaceId,
        name: id,
        createdAt: new Date(base + i * 1000),
      })),
    );
    await t.admin.insert(businessIntake).values(
      ids.map((id) => ({
        id: `bi-${id}`,
        workspaceId: a.workspaceId,
        projectId: id,
        version: "intake-1",
        idea: "x",
        createdBy: a.user.id,
      })),
    );
    const listed = await service.list(a.headers, a.workspaceId);
    expect(listed).toHaveLength(BUSINESS_LIST_LIMIT);
    expect(listed[0]?.id).toBe(ids[total - 1]);
    expect(listed.at(-1)?.id).toBe(ids[1]);
  });

  // ORV-283 rows 27 to 35 at the service: the saved reading of an intake (tech notes 5.2, 6.2).
  describe("the saved reading", () => {
    const MODEL = "test/model";
    const sha256Text = (text: string): string =>
      createHash("sha256").update(text, "utf8").digest("hex");
    const answers = {
      projectName: "Reading",
      idea: "Roasted coffee for office workers who want good coffee at home",
    };

    /** A valid model record for the intake, built the way the job builds it, from a typed answer. */
    const modelRecord = async (intakeId: string): Promise<BusinessReading> => {
      const complete = () =>
        Promise.resolve(
          JSON.stringify({
            readings: [
              {
                field: "audience.customers",
                value: "Office workers",
                quotes: [{ answer: "idea", text: "office workers" }],
              },
            ],
          }),
        );
      const { items } = await readBusiness(
        { intake: answers, intakeId, savedAt: "2026-11-18T03:04:05.000Z" },
        { complete, sha256Text, model: MODEL },
      );
      return modelReading(intakeId, MODEL, items);
    };

    const create = async (email: string, name: string) => {
      const a = await signIn(email, name);
      const { projectId } = await service.create(a.headers, a.workspaceId, answers);
      const [row] = await t.admin
        .select({ id: businessIntake.id })
        .from(businessIntake)
        .where(eq(businessIntake.projectId, projectId));
      return { ...a, projectId, intakeId: row?.id ?? "" };
    };

    it("opens with no reading before one is saved (T40)", async () => {
      const a = await create("noreading@example.com", "Non");
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.reading).toBeNull();
      expect(opened.intakeId).toBe(a.intakeId);
      // ORV-362, ORV-363: a new project has no brand draft and no colour draft either.
      expect(opened.brandDraft).toBeNull();
      expect(opened).toMatchObject({ colorDraft: null, pickedColorDraft: null });
    });

    it("saves a model reading once and replays it on every open (T40)", async () => {
      const a = await create("replay@example.com", "Rep");
      const record = await modelRecord(a.intakeId);
      expect(record.method === "model" && record.items.length).toBeGreaterThan(1);
      await service.saveReading(a.headers, a.workspaceId, record);
      const [row] = await t.admin
        .select()
        .from(businessReading)
        .where(eq(businessReading.intakeId, a.intakeId));
      expect(row).toMatchObject({
        workspaceId: a.workspaceId,
        createdBy: a.user.id,
        job: "business-read",
        method: "model",
        reason: null,
        modelId: MODEL,
        adapterId: "business-read",
        adapterVersion: "1",
        promptVersion: "business-prompt-1",
      });
      const first = await service.open(a.headers, a.workspaceId, a.projectId);
      const second = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(first.reading).toEqual(record);
      expect(second.reading).toEqual(first.reading);
    });

    it("saves a rule-based reading with its reason and no evidence (T40)", async () => {
      const a = await create("rulebased@example.com", "Rul");
      await service.saveReading(
        a.headers,
        a.workspaceId,
        ruleBasedReading(a.intakeId, "ai-spend-cap"),
      );
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.reading).toEqual(ruleBasedReading(a.intakeId, "ai-spend-cap"));
      const [row] = await t.admin
        .select()
        .from(businessReading)
        .where(eq(businessReading.intakeId, a.intakeId));
      expect([row?.reason, row?.modelId, row?.evidence]).toEqual(["ai-spend-cap", null, []]);
    });

    it("keeps one row per intake and job: a second save fails and changes nothing (T40)", async () => {
      const a = await create("twice@example.com", "Two");
      await service.saveReading(a.headers, a.workspaceId, await modelRecord(a.intakeId));
      const error = await service
        .saveReading(a.headers, a.workspaceId, ruleBasedReading(a.intakeId, "ai-failed"))
        .then(
          () => null,
          (e: unknown) => e,
        );
      expect(error).toBeInstanceOf(BusinessError);
      expect((error as BusinessError).reason).toBe("not-saved");
      // The message is a closed word: no answer, id or driver text.
      expect((error as BusinessError).message).toBe("business refused: not-saved");
      const rows = await t.admin
        .select()
        .from(businessReading)
        .where(eq(businessReading.intakeId, a.intakeId));
      expect(rows.map((r) => r.method)).toEqual(["model"]);
    });

    it("refuses a record that does not parse, and writes nothing (T40)", async () => {
      const a = await create("badrecord@example.com", "Bad");
      const record = await modelRecord(a.intakeId);
      const bad: unknown[] = [
        { ...record, extra: "key" },
        { ...ruleBasedReading(a.intakeId, "ai-failed"), reason: "ai-tired" },
        { ...record, job: "other-job" },
        record.method === "model"
          ? {
              ...record,
              items: record.items.map((i) => ({
                ...i,
                source: { ...i.source, ref: "intake:other" },
              })),
            }
          : null,
        "not a record",
      ];
      for (const one of bad) {
        await expect(
          service.saveReading(a.headers, a.workspaceId, one as BusinessReading),
        ).rejects.toMatchObject({ name: "BusinessError", reason: "invalid-input" });
      }
      expect(
        await t.admin
          .select()
          .from(businessReading)
          .where(eq(businessReading.intakeId, a.intakeId)),
      ).toEqual([]);
    });

    it("saves only into the caller's own workspace's intake (T40)", async () => {
      const a = await create("own-a@example.com", "Own");
      const b = await signIn("own-b@example.com", "Oth");
      const record = ruleBasedReading(a.intakeId, "ai-failed");
      // Not a member of A's workspace: denied before any query.
      await expect(service.saveReading(b.headers, a.workspaceId, record)).rejects.toMatchObject({
        status: 404,
      });
      await expect(service.saveReading(new Headers(), a.workspaceId, record)).rejects.toMatchObject(
        {
          status: 401,
        },
      );
      // In B's own workspace, A's intake does not exist for B: the foreign key and row security refuse.
      await expect(service.saveReading(b.headers, b.workspaceId, record)).rejects.toMatchObject({
        name: "BusinessError",
        reason: "not-saved",
      });
      expect(
        await t.admin
          .select()
          .from(businessReading)
          .where(eq(businessReading.intakeId, a.intakeId)),
      ).toEqual([]);
    });

    it("opens the reading of the newest intake only, for the business-read job only (T40)", async () => {
      const a = await create("newest-reading@example.com", "New");
      await service.saveReading(a.headers, a.workspaceId, await modelRecord(a.intakeId));
      const later = "bi-reading-later";
      await t.admin.insert(businessIntake).values({
        id: later,
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        version: "intake-1",
        idea: "second",
        createdBy: a.user.id,
        createdAt: new Date(Date.now() + 60_000),
      });
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.intakeId).toBe(later);
      expect(opened.reading).toBeNull();
      // Another job's row on the newest intake is not this job's reading.
      await t.admin.insert(businessReading).values({
        id: "br-other-job",
        workspaceId: a.workspaceId,
        intakeId: later,
        job: "other-job",
        method: "rule-based",
        reason: "ai-failed",
        createdBy: a.user.id,
      });
      expect((await service.open(a.headers, a.workspaceId, a.projectId)).reading).toBeNull();
      const newest = await t.admin
        .select({ id: businessIntake.id })
        .from(businessIntake)
        .where(eq(businessIntake.projectId, a.projectId))
        .orderBy(desc(businessIntake.createdAt))
        .limit(1);
      expect(newest[0]?.id).toBe(later);
    });

    // orv287-unparsed-reading-1 (ORV-287 row 3): a reading row that no longer parses opens as a
    // project with no reading and one warn line; the row is neither changed nor deleted.
    it.each([
      [
        "evidence that is no item",
        "tampered@example.com",
        // Valid for the database's checks, refused by the record's schema.
        { evidence: [{ not: "an item" }] },
      ],
      [
        "columns that disagree with the evidence",
        "disagree@example.com",
        { modelId: "other/model" },
      ],
    ] as const)(
      "opens a project whose reading no longer parses, with no reading: %s (T40)",
      async (_name, email, change) => {
        const a = await create(email, "Tam");
        await service.saveReading(a.headers, a.workspaceId, await modelRecord(a.intakeId));
        const where = eq(businessReading.intakeId, a.intakeId);
        await t.admin.update(businessReading).set(change).where(where);
        const before = await t.admin.select().from(businessReading).where(where);
        const capture = captureLines();
        let opened: Awaited<ReturnType<typeof service.open>>;
        try {
          opened = await service.open(a.headers, a.workspaceId, a.projectId);
        } finally {
          capture.restore();
        }
        expect(opened.reading).toBeNull();
        expect(opened.intakeId).toBe(a.intakeId);
        expect(opened.project.id).toBe(a.projectId);
        expect(opened.intake.idea).toBe(answers.idea);
        const lines = capture.lines.map((line) => expectLineShape(line));
        expect(lines).toMatchObject([
          { step: "business-read", outcome: "stored-invalid", level: "warn" },
        ]);
        const all = JSON.stringify(capture.lines.map((l) => l.args));
        for (const never of [
          "Tam",
          email,
          "an item",
          "other/model",
          a.projectId,
          a.intakeId,
          answers.idea,
        ]) {
          expect(all).not.toContain(never);
        }
        // The row is byte-equal before and after.
        expect(await t.admin.select().from(businessReading).where(where)).toEqual(before);
      },
    );

    it("a reading changes no saved value (T45)", async () => {
      const a = await create("nochange@example.com", "Noc");
      const intakeRow = async () =>
        (await t.admin.select().from(businessIntake).where(eq(businessIntake.id, a.intakeId)))[0];
      const before = await intakeRow();
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      const asView = (reading: BusinessReading | null) =>
        toBusinessView({
          project: {
            id: a.projectId,
            name: opened.project.name,
            createdAt: "2026-11-18T00:00:00.000Z",
          },
          intake: opened.intake,
          reading,
        });
      const without = asView(null);

      // The reading lands on `audience.customers`, whose own answer is empty in this fixture.
      await service.saveReading(a.headers, a.workspaceId, await modelRecord(a.intakeId));

      expect(await intakeRow()).toEqual(before);
      const reopened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(reopened.intake).toEqual(opened.intake);
      const withReading = asView(reopened.reading);
      const bare = (v: typeof without) =>
        v.nodes.map((n) => ({
          id: n.id,
          state: n.state,
          gate: n.gate,
          notes: n.notes,
          stillToAsk: n.stillToAsk,
          answers: n.fields.map((f) => [f.field, f.answer]),
        }));
      expect(bare(withReading)).toEqual(bare(without));
      // The reading is there, beside the answers and not in place of them.
      expect(withReading.nodes.flatMap((n) => n.fields).flatMap((f) => f.readings)).not.toEqual([]);
    });
  });

  // ORV-285 rows 2, 4 and 6 at the service: the positioning choice (tech notes sections 4.1, 6.1, 7).
  describe("the positioning choice", () => {
    const statement = "กาแฟคั่วสดสำหรับคนทำงานที่ส่งถึงออฟฟิศทุกเช้า";
    const create = async (email: string, name: string) => {
      const a = await signIn(email, name);
      const { projectId } = await service.create(a.headers, a.workspaceId, {
        projectName: "Positioning",
        idea: "Roasted coffee for office workers",
      });
      const [row] = await t.admin
        .select({ id: businessIntake.id })
        .from(businessIntake)
        .where(eq(businessIntake.projectId, projectId));
      return { ...a, projectId, intakeId: row?.id ?? "" };
    };
    const rowsOf = (projectId: string) =>
      t.admin
        .select({ c: businessPositioningChoice })
        .from(businessPositioningChoice)
        .innerJoin(businessIntake, eq(businessIntake.id, businessPositioningChoice.intakeId))
        .where(eq(businessIntake.projectId, projectId))
        .then((r) => r.map((x) => x.c));

    it("opens with no choice before one is made (T7)", async () => {
      const a = await create("pos-none@example.com", "Pon");
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.positioning).toEqual({ intakeId: a.intakeId, choice: null, draft: null });
    });

    it("choice saved in the workspace: one row, written, trimmed, on the newest intake (T7)", async () => {
      const a = await create("pos-save@example.com", "Pos");
      const later = "bi-pos-later";
      await t.admin.insert(businessIntake).values({
        id: later,
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        version: "intake-1",
        idea: "second",
        createdBy: a.user.id,
        createdAt: new Date(Date.now() + 60_000),
      });
      const done = await positioning.choose(a.headers, a.workspaceId, {
        kind: "written",
        projectId: a.projectId,
        statement: `  ${statement}  `,
      });
      expect(done).toEqual({ kind: "written" });
      const rows = await rowsOf(a.projectId);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        workspaceId: a.workspaceId,
        intakeId: later,
        kind: "written",
        statement,
        draftId: null,
        option: null,
        createdBy: a.user.id,
      });
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.positioning.intakeId).toBe(later);
      expect(opened.positioning.choice).toMatchObject({
        kind: "written",
        statement,
        intakeId: later,
      });
    });

    it("choice of another workspace reads as not found: the same answer as an unknown id (T8)", async () => {
      const a = await create("pos-a@example.com", "Pab");
      const b = await signIn("pos-b@example.com", "Pbb");
      const attempt = async (id: string) => {
        const error = await positioning
          .choose(b.headers, b.workspaceId, {
            kind: "written",
            projectId: id,
            statement,
          })
          .then(
            () => null,
            (e: unknown) => e,
          );
        expect(error).toBeInstanceOf(BusinessError);
        return error as BusinessError;
      };
      const other = await attempt(a.projectId);
      const unknown = await attempt("00000000-0000-4000-8000-000000000000");
      expect([other.reason, unknown.reason]).toEqual(["not-found", "not-found"]);
      expect(unknown.message).toBe(other.message);
      expect(await rowsOf(a.projectId)).toEqual([]);
      // Naming A's workspace is denied before any query.
      await expect(
        positioning.choose(b.headers, a.workspaceId, {
          kind: "written",
          projectId: a.projectId,
          statement,
        }),
      ).rejects.toMatchObject({ status: 404, reason: "not-a-member" });
      await expect(
        positioning.choose(new Headers(), a.workspaceId, {
          kind: "skipped",
          projectId: a.projectId,
        }),
      ).rejects.toMatchObject({ status: 401 });
    });

    it("refuses a choice the engine's check refuses, and writes nothing (T7)", async () => {
      const a = await create("pos-bad@example.com", "Pbd");
      for (const bad of [
        { kind: "written", projectId: a.projectId, statement: "   " },
        { kind: "written", projectId: a.projectId, statement: "x".repeat(301) },
        { kind: "skipped", projectId: a.projectId, statement: "x" },
        { kind: "written", projectId: a.projectId, statement, by: "admin" },
        "not a choice",
      ]) {
        await expect(positioning.choose(a.headers, a.workspaceId, bad)).rejects.toMatchObject({
          name: "BusinessError",
          reason: "invalid-input",
        });
      }
      expect(await rowsOf(a.projectId)).toEqual([]);
    });

    it("answers not-found for a picked or edited choice that names a draft which does not exist (T7)", async () => {
      const a = await create("pos-pick@example.com", "Ppk");
      const draftId = "33333333-3333-4333-8333-333333333333";
      for (const bad of [
        { kind: "picked", projectId: a.projectId, draftId, option: 1 },
        { kind: "edited", projectId: a.projectId, draftId, option: 1, statement },
      ]) {
        await expect(positioning.choose(a.headers, a.workspaceId, bad)).rejects.toMatchObject({
          reason: "not-found",
        });
      }
      expect(await rowsOf(a.projectId)).toEqual([]);
    });

    it("newest choice wins: a skip then a written choice opens as the second, both rows stay (T9)", async () => {
      const a = await create("pos-newest@example.com", "Pnw");
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "skipped",
        projectId: a.projectId,
      });
      expect(
        (await service.open(a.headers, a.workspaceId, a.projectId)).positioning.choice?.kind,
      ).toBe("skipped");
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "written",
        projectId: a.projectId,
        statement,
      });
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.positioning.choice).toMatchObject({ kind: "written", statement });
      expect((await rowsOf(a.projectId)).map((r) => r.kind).sort()).toEqual(["skipped", "written"]);
    });

    it("newest choice wins by the time it was saved, then by id, never by id alone (T9)", async () => {
      const a = await create("pos-order@example.com", "Por");
      const at = Date.now();
      // The older row has the larger id and the newer one the smaller, so an order by id alone
      // would open the older one.
      await t.admin.insert(businessPositioningChoice).values([
        {
          id: "zzzz-older",
          workspaceId: a.workspaceId,
          intakeId: a.intakeId,
          kind: "skipped",
          createdBy: a.user.id,
          createdAt: new Date(at - 60_000),
        },
        {
          id: "aaaa-newer",
          workspaceId: a.workspaceId,
          intakeId: a.intakeId,
          kind: "written",
          statement,
          createdBy: a.user.id,
          createdAt: new Date(at),
        },
      ]);
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.positioning.choice?.id).toBe("aaaa-newer");
    });

    it("a choice made on an older intake is the project's newest choice and is not on the newest intake (T9)", async () => {
      const a = await create("pos-older@example.com", "Pol");
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "written",
        projectId: a.projectId,
        statement,
      });
      await t.admin.insert(businessIntake).values({
        id: "bi-pos-newer",
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        version: "intake-1",
        idea: "changed answers",
        createdBy: a.user.id,
        createdAt: new Date(Date.now() + 60_000),
      });
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.positioning.intakeId).toBe("bi-pos-newer");
      expect(opened.positioning.choice).toMatchObject({ intakeId: a.intakeId, kind: "written" });
      // The newest intake has no agreement, so a new choice is allowed on it.
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "written",
        projectId: a.projectId,
        statement: "second",
      });
      expect((await rowsOf(a.projectId)).map((r) => r.intakeId).sort()).toEqual(
        [a.intakeId, "bi-pos-newer"].sort(),
      );
    });

    it("a choice on another project of the same workspace is not this project's choice (T9)", async () => {
      const a = await create("pos-two@example.com", "Ptw");
      const { projectId: second } = await service.create(a.headers, a.workspaceId, {
        projectName: "Second",
        idea: "Another business",
      });
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "written",
        projectId: second,
        statement,
      });
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.positioning).toEqual({ intakeId: a.intakeId, choice: null, draft: null });
      // And a choice on this project is not blocked by the other project's agreement.
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "skipped",
        projectId: a.projectId,
      });
      expect(await rowsOf(a.projectId)).toHaveLength(1);
    });

    // `pick-again-1`: a statement stays open to a new one; a skip after it is still refused.
    it("an agreed intake takes a new statement, and refuses a skip as gate-passed", async () => {
      const a = await create("pos-agreed@example.com", "Pag");
      const choose = (choice: Record<string, unknown>) =>
        positioning.choose(a.headers, a.workspaceId, { projectId: a.projectId, ...choice });
      await choose({ kind: "written", statement });
      await choose({ kind: "written", statement: "other" });
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.positioning.choice?.statement).toBe("other");
      await expect(choose({ kind: "skipped" })).rejects.toMatchObject({ reason: "gate-passed" });
      expect(await rowsOf(a.projectId)).toHaveLength(2);
    });

    it("the same choice sent again is answered as saved and writes no row, and on new answers it is one", async () => {
      const a = await create("pos-same@example.com", "Psa");
      const choose = (choice: Record<string, unknown>) =>
        positioning.choose(a.headers, a.workspaceId, { projectId: a.projectId, ...choice });
      const open = async () =>
        (await service.open(a.headers, a.workspaceId, a.projectId)).positioning.choice;
      await choose({ kind: "skipped" });
      expect(await choose({ kind: "skipped" })).toEqual({ kind: "skipped" });
      expect(await rowsOf(a.projectId)).toHaveLength(1);
      await choose({ kind: "written", statement });
      expect(await choose({ kind: "written", statement })).toEqual({ kind: "written" });
      expect(await rowsOf(a.projectId)).toHaveLength(2);
      // Only the newest choice counts: going back to an older one is a new row.
      await choose({ kind: "written", statement: "other" });
      await choose({ kind: "written", statement });
      expect(await rowsOf(a.projectId)).toHaveLength(4);
      await t.admin.insert(businessIntake).values({
        id: "bi-pos-same-later",
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        version: "intake-1",
        idea: "later answers",
        createdBy: a.user.id,
        createdAt: new Date(Date.now() + 60_000),
      });
      await choose({ kind: "written", statement });
      expect(await rowsOf(a.projectId)).toHaveLength(5);
      expect(await open()).toMatchObject({ intakeId: "bi-pos-same-later", statement });
    });

    it("shows a choice row changed outside the app as invalid, never as a statement (T9)", async () => {
      const a = await create("pos-tamper@example.com", "Ptm");
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "written",
        projectId: a.projectId,
        statement,
      });
      // The database's shape check wants a draft id and an option on a picked row and is content
      // with an empty id (with its key off); the stored form is not.
      // The draft key is switched off for this one statement, as only the owner role can.
      await t.admin.transaction(async (tx) => {
        await tx.execute(sql`set local session_replication_role = replica`);
        await tx
          .update(businessPositioningChoice)
          .set({ kind: "picked", draftId: "", option: 1 })
          .where(eq(businessPositioningChoice.intakeId, a.intakeId));
      });
      await expect(service.open(a.headers, a.workspaceId, a.projectId)).rejects.toMatchObject({
        name: "BusinessError",
        reason: "invalid-stored",
      });
    });
  });

  // ORV-285 tech notes sections 4.2, 6.2 and 7, ORV-292 rows 18 to 22, 27 and 30 at the service: the
  // drafted options are stored once, replayed on every open, and become a statement only when a person
  // picks or edits one.
  describe("the positioning draft", () => {
    const ANSWERS = {
      idea: "Roasted coffee for office workers",
      value: "Fresh beans every week",
    };
    const MODEL = "anthropic/claude-sonnet-5.5";
    const typed = JSON.stringify({
      options: [
        {
          statement: "Roasted coffee for office workers, with fresh beans every week",
          quotes: [
            { answer: "value", text: "Fresh beans every week" },
            { answer: "idea", text: "office workers" },
          ],
        },
        {
          statement: "Fresh beans, every week, for the office",
          quotes: [
            { answer: "value", text: "Fresh beans" },
            { answer: "idea", text: "Roasted coffee" },
          ],
        },
      ],
    });
    const recordFor = (intakeId: string): Promise<PositioningDraft> =>
      draftPositioning(
        { intake: { ...ANSWERS }, intakeId },
        { complete: async () => typed, model: MODEL },
      );
    const create = async (email: string, name: string) => {
      const a = await signIn(email, name);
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
    const choicesOf = (projectId: string) =>
      t.admin
        .select({ c: businessPositioningChoice })
        .from(businessPositioningChoice)
        .innerJoin(businessIntake, eq(businessIntake.id, businessPositioningChoice.intakeId))
        .where(eq(businessIntake.projectId, projectId))
        .then((r) => r.map((x) => x.c));
    const intakeRows = (projectId: string) =>
      t.admin.select().from(businessIntake).where(eq(businessIntake.projectId, projectId));
    const reasonOf = async (run: Promise<unknown>) => {
      const error = await run.then(
        () => null,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(BusinessError);
      return (error as BusinessError).reason;
    };
    const saved = async (a: Awaited<ReturnType<typeof create>>) => {
      const { draftId } = await positioning.saveDraft(
        a.headers,
        a.workspaceId,
        await recordFor(a.intakeId),
      );
      return draftId;
    };

    it("draft saved and replayed: one row, no choice, the gate awaits a choice (T32)", async () => {
      const a = await create("dr-save@example.com", "Dsa");
      const before = JSON.stringify(await intakeRows(a.projectId));
      const draftId = await saved(a);
      const rows = await t.admin.select().from(businessDraft).where(eq(businessDraft.id, draftId));
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        workspaceId: a.workspaceId,
        intakeId: a.intakeId,
        job: "positioning-draft",
        modelId: MODEL,
        adapterId: "positioning-draft",
        adapterVersion: "1",
        promptVersion: "positioning-prompt-1",
        createdBy: a.user.id,
      });
      const first = await service.open(a.headers, a.workspaceId, a.projectId);
      const second = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(first.positioning.draft).toMatchObject({ id: draftId, intakeId: a.intakeId });
      expect(first.positioning.draft?.options).toHaveLength(2);
      expect(second.positioning).toEqual(first.positioning);
      // A draft is no value: no choice exists, the gate waits, and the intake is byte for byte as saved.
      expect(await choicesOf(a.projectId)).toEqual([]);
      expect(
        positioningGate({
          newestIntakeId: first.positioning.intakeId,
          choice: first.positioning.choice,
          draftOfNewest: first.positioning.draft !== null,
        }).state,
      ).toBe("awaiting-choice");
      expect(JSON.stringify(await intakeRows(a.projectId))).toBe(before);
    });

    it("a second draft for the same intake is saved beside the first, and the newest is read (ADR 0031)", async () => {
      const a = await create("dr-twice@example.com", "Dtw");
      const first = await saved(a);
      const second = await saved(a);
      const rows = await t.admin
        .select({ id: businessDraft.id })
        .from(businessDraft)
        .where(eq(businessDraft.intakeId, a.intakeId));
      expect(rows.map((r) => r.id).sort()).toEqual([first, second].sort());
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.positioning.draft?.id).toBe(second);
      expect(Date.parse(opened.positioning.draft?.createdAt ?? "")).toBeGreaterThan(0);
    });

    it("saveDraft refuses a record the engine's schema refuses, one whose quotes are not in the saved answers, and writes nothing (T32)", async () => {
      const a = await create("dr-bad@example.com", "Dbd");
      const good = await recordFor(a.intakeId);
      const first = good.options[0];
      if (!first) throw new Error("no option");
      for (const bad of [
        { ...good, options: [first] },
        { ...good, job: "other-job" },
        { ...good, extra: true },
        "not a draft",
        // A quote that no longer sits at its place in the answer the intake holds.
        {
          ...good,
          options: good.options.map((o) => ({
            ...o,
            quotes: o.quotes.map((q) => ({ ...q, start: q.start + 1, end: q.end + 1 })),
          })),
        },
      ]) {
        expect(
          await reasonOf(positioning.saveDraft(a.headers, a.workspaceId, bad as PositioningDraft)),
        ).toBe("invalid-input");
      }
      expect(
        await t.admin.select().from(businessDraft).where(eq(businessDraft.intakeId, a.intakeId)),
      ).toEqual([]);
    });

    it("saveDraft for an intake of another workspace or an unknown intake is one not-found, and writes nothing (T32)", async () => {
      const a = await create("dr-a@example.com", "Dra");
      const b = await signIn("dr-b@example.com", "Drb");
      const record = await recordFor(a.intakeId);
      const other = await reasonOf(positioning.saveDraft(b.headers, b.workspaceId, record));
      const unknown = await reasonOf(
        positioning.saveDraft(b.headers, b.workspaceId, { ...record, intakeId: "no-such-intake" }),
      );
      expect([other, unknown]).toEqual(["not-found", "not-found"]);
      expect(
        await t.admin.select().from(businessDraft).where(eq(businessDraft.intakeId, a.intakeId)),
      ).toEqual([]);
      await expect(
        positioning.saveDraft(new Headers(), a.workspaceId, record),
      ).rejects.toMatchObject({ status: 401 });
    });

    it("opens a project whose newest intake has no draft with draft null, though an older intake has one (T32)", async () => {
      const a = await create("dr-older@example.com", "Dol");
      await saved(a);
      await t.admin.insert(businessIntake).values({
        id: "bi-dr-newer",
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        version: "intake-1",
        idea: "changed answers",
        createdBy: a.user.id,
        createdAt: new Date(Date.now() + 60_000),
      });
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.positioning).toEqual({ intakeId: "bi-dr-newer", choice: null, draft: null });
    });

    it("shows a draft row changed outside the app as invalid, never as unchecked quotes (T32)", async () => {
      const a = await create("dr-tamper@example.com", "Dtm");
      await saved(a);
      const [row] = await t.admin
        .select()
        .from(businessDraft)
        .where(eq(businessDraft.intakeId, a.intakeId));
      const options = row?.options as PositioningDraft["options"];
      // The database wants two or three options; the stored form also wants the words where they were.
      await t.admin
        .update(businessDraft)
        .set({
          options: options.map((o) => ({
            ...o,
            quotes: o.quotes.map((q) => ({ ...q, text: `${q.text.slice(0, -1)}!` })),
          })),
        })
        .where(eq(businessDraft.intakeId, a.intakeId));
      await expect(service.open(a.headers, a.workspaceId, a.projectId)).rejects.toMatchObject({
        name: "BusinessError",
        reason: "invalid-stored",
      });
      await t.admin
        .update(businessDraft)
        .set({ options: [{ statement: "x" }, { statement: "y" }] })
        .where(eq(businessDraft.intakeId, a.intakeId));
      await expect(service.open(a.headers, a.workspaceId, a.projectId)).rejects.toMatchObject({
        reason: "invalid-stored",
      });
    });

    it("pick: copies the option's statement on the server, names the draft and leaves the draft as it was (T35)", async () => {
      const a = await create("dr-pick@example.com", "Dpk");
      const draftId = await saved(a);
      const draftBefore = JSON.stringify(
        await t.admin.select().from(businessDraft).where(eq(businessDraft.id, draftId)),
      );
      const done = await positioning.choose(a.headers, a.workspaceId, {
        kind: "picked",
        projectId: a.projectId,
        draftId,
        option: 2,
      });
      expect(done).toEqual({ kind: "picked" });
      const rows = await choicesOf(a.projectId);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        kind: "picked",
        draftId,
        option: 2,
        statement: "Fresh beans, every week, for the office",
        intakeId: a.intakeId,
        createdBy: a.user.id,
      });
      expect(
        JSON.stringify(
          await t.admin.select().from(businessDraft).where(eq(businessDraft.id, draftId)),
        ),
      ).toBe(draftBefore);
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.positioning.choice).toMatchObject({ kind: "picked", draftId, option: 2 });
      expect(opened.positioning.draft?.options).toHaveLength(2);
    });

    it("edit: saves the trimmed text as edited, and an edit equal to its option as picked (T35)", async () => {
      const a = await create("dr-edit@example.com", "Ded");
      const draftId = await saved(a);
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "edited",
        projectId: a.projectId,
        draftId,
        option: 1,
        statement: "  Roasted coffee for office workers, delivered fresh  ",
      });
      const [edited] = await choicesOf(a.projectId);
      expect(edited).toMatchObject({
        kind: "edited",
        draftId,
        option: 1,
        statement: "Roasted coffee for office workers, delivered fresh",
      });
      const b = await create("dr-edit-same@example.com", "Des");
      const sameDraft = await saved(b);
      expect(
        await positioning.choose(b.headers, b.workspaceId, {
          kind: "edited",
          projectId: b.projectId,
          draftId: sameDraft,
          option: 1,
          statement: "  Roasted coffee for office workers, with fresh beans every week ",
        }),
      ).toEqual({ kind: "picked" });
      const [same] = await choicesOf(b.projectId);
      expect(same).toMatchObject({
        kind: "picked",
        option: 1,
        statement: "Roasted coffee for office workers, with fresh beans every week",
      });
    });

    it("draft references: another project's draft, an option the draft lacks, a draft of an older intake and another workspace's draft are one not-found, and save nothing (T36)", async () => {
      const a = await create("dr-ref-a@example.com", "Dra2");
      const other = await create("dr-ref-a2@example.com", "Dra3");
      const mine = await saved(a);
      // A second project of the same workspace, with a draft of its own.
      const { projectId: second } = await service.create(a.headers, a.workspaceId, {
        projectName: "Second",
        ...ANSWERS,
      });
      const [secondIntake] = await t.admin
        .select({ id: businessIntake.id })
        .from(businessIntake)
        .where(eq(businessIntake.projectId, second));
      const { draftId: secondDraft } = await positioning.saveDraft(
        a.headers,
        a.workspaceId,
        await recordFor(secondIntake?.id ?? ""),
      );
      const names = async (input: Record<string, unknown>) =>
        reasonOf(positioning.choose(a.headers, a.workspaceId, input));
      expect(
        await names({ kind: "picked", projectId: a.projectId, draftId: secondDraft, option: 1 }),
      ).toBe("not-found");
      expect(
        await names({ kind: "picked", projectId: a.projectId, draftId: mine, option: 3 }),
      ).toBe("not-found");
      expect(
        await names({
          kind: "edited",
          projectId: a.projectId,
          draftId: mine,
          option: 3,
          statement: "x",
        }),
      ).toBe("not-found");
      // Another workspace's draft, named by a member of this one.
      const theirs = await saved(other);
      expect(
        await names({ kind: "picked", projectId: a.projectId, draftId: theirs, option: 1 }),
      ).toBe("not-found");
      // A later intake makes the draft one of an older intake.
      await t.admin.insert(businessIntake).values({
        id: "bi-dr-ref-later",
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        version: "intake-1",
        idea: "later answers",
        createdBy: a.user.id,
        createdAt: new Date(Date.now() + 60_000),
      });
      expect(
        await names({ kind: "picked", projectId: a.projectId, draftId: mine, option: 1 }),
      ).toBe("not-found");
      expect(await choicesOf(a.projectId)).toEqual([]);
    });

    it("skip, then pick: both rows stay and the newest is the pick (T36)", async () => {
      const a = await create("dr-skip@example.com", "Dsk");
      const draftId = await saved(a);
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "skipped",
        projectId: a.projectId,
      });
      const afterSkip = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(afterSkip.positioning.choice?.kind).toBe("skipped");
      expect(afterSkip.positioning.draft?.id).toBe(draftId);
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "picked",
        projectId: a.projectId,
        draftId,
        option: 1,
      });
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.positioning.choice).toMatchObject({ kind: "picked", option: 1 });
      expect((await choicesOf(a.projectId)).map((r) => r.kind).sort()).toEqual([
        "picked",
        "skipped",
      ]);
    });

    // Row 11 of ORV-381: every way to a new statement after an agreement, each one row.
    it("an agreed pick takes another pick, an edit and an own text, the newest read; a skip is gate-passed", async () => {
      const a = await create("dr-agreed@example.com", "Dag");
      const draftId = await saved(a);
      const choose = (choice: Record<string, unknown>) =>
        positioning.choose(a.headers, a.workspaceId, { projectId: a.projectId, ...choice });
      const now = async () =>
        (await service.open(a.headers, a.workspaceId, a.projectId)).positioning.choice;
      let rows = 0;
      for (const again of [
        { kind: "picked", draftId, option: 1 },
        { kind: "picked", draftId, option: 2 },
        { kind: "edited", draftId, option: 2, statement: "An edit" },
        { kind: "edited", draftId, option: 1, statement: "An edit" },
        { kind: "edited", draftId, option: 1, statement: "Another edit" },
        { kind: "written", statement: "Another edit" },
      ]) {
        await choose(again);
        rows += 1;
        expect(await now()).toMatchObject(again);
        expect(await choose(again)).toEqual({ kind: again.kind });
        expect(await choicesOf(a.projectId)).toHaveLength(rows);
      }
      expect(await reasonOf(choose({ kind: "skipped" }))).toBe("gate-passed");
      expect(await choicesOf(a.projectId)).toHaveLength(rows);
    });

    // An edit back to the option's own words is that pick, so it is no new row.
    it("reads an edit that changes nothing as the same pick again", async () => {
      const a = await create("dr-edit-back@example.com", "Des");
      const draftId = await saved(a);
      const ref = { projectId: a.projectId, draftId, option: 1 };
      await positioning.choose(a.headers, a.workspaceId, { kind: "picked", ...ref });
      const statement = (await choicesOf(a.projectId))[0]?.statement;
      expect(
        await positioning.choose(a.headers, a.workspaceId, { kind: "edited", ...ref, statement }),
      ).toEqual({ kind: "picked" });
      expect(await choicesOf(a.projectId)).toHaveLength(1);
    });

    it("a pick from an older set of the newest answers is saved", async () => {
      const a = await create("dr-older-set@example.com", "Dos");
      const older = await saved(a);
      await saved(a);
      const picked = { kind: "picked", draftId: older, option: 2 };
      await positioning.choose(a.headers, a.workspaceId, { projectId: a.projectId, ...picked });
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.positioning.choice).toMatchObject(picked);
      // The label of the statement in use holds, though its set is not the one at hand.
      expect(opened.draftModels).toEqual({ [older]: MODEL });
    });

    // `keep-1`: the answer in use may be saved again on new answers, with the draft it came from.
    it("a choice on new answers takes the draft of the project's newest choice, and no other old one", async () => {
      const a = await create("dr-keep@example.com", "Dke");
      const inUse = await saved(a);
      const beside = await saved(a);
      const choose = (choice: Record<string, unknown>) =>
        positioning.choose(a.headers, a.workspaceId, { projectId: a.projectId, ...choice });
      await choose({ kind: "picked", draftId: beside, option: 1 });
      await choose({ kind: "picked", draftId: inUse, option: 1 });
      await t.admin.insert(businessIntake).values({
        id: "bi-dr-keep-later",
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        version: "intake-1",
        // The draft's quotes are held against the answers it was made from, not these.
        idea: "later answers",
        createdBy: a.user.id,
        createdAt: new Date(Date.now() + 60_000),
      });
      for (const choice of [
        { kind: "picked", draftId: beside, option: 1 },
        { kind: "edited", draftId: beside, option: 1, statement: "Mine" },
        { kind: "picked", draftId: inUse, option: 3 },
      ]) {
        expect(await reasonOf(choose(choice))).toBe("not-found");
      }
      expect(await choicesOf(a.projectId)).toHaveLength(2);
      await choose({ kind: "picked", draftId: inUse, option: 1 });
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.positioning.choice).toMatchObject({
        intakeId: "bi-dr-keep-later",
        kind: "picked",
        draftId: inUse,
        option: 1,
      });
      expect(await choicesOf(a.projectId)).toHaveLength(3);
    });

    // The row's key proves the workspace alone, so the service proves the project.
    it("a choice that names another project's draft of the same workspace is not-found, also when that is its choice", async () => {
      const a = await create("dr-sibling@example.com", "Dsi");
      const { projectId: second } = await service.create(a.headers, a.workspaceId, {
        projectName: "Second",
        ...ANSWERS,
      });
      const [row] = await intakeRows(second);
      const theirs = await saved({ ...a, projectId: second, intakeId: row?.id ?? "" });
      const picked = { kind: "picked", draftId: theirs, option: 1 };
      await positioning.choose(a.headers, a.workspaceId, { projectId: second, ...picked });
      const choose = () =>
        positioning.choose(a.headers, a.workspaceId, { projectId: a.projectId, ...picked });
      expect(await reasonOf(choose())).toBe("not-found");
      // Not even a row of this project that already names it, as only the owner role can write one.
      await t.admin.insert(businessPositioningChoice).values({
        id: "bpc-dr-sibling",
        workspaceId: a.workspaceId,
        intakeId: a.intakeId,
        ...picked,
        kind: "picked",
        statement: "Theirs",
        createdBy: a.user.id,
      });
      expect(await reasonOf(choose())).toBe("not-found");
    });

    // Row 27 at the service: U+0000 is dropped before the trim, so the text column never sees it.
    it("U+0000 in a statement: dropped, the rest judged as usual, and never a failed save (T7, row 27)", async () => {
      const a = await create("dr-nul@example.com", "Dnu");
      expect(
        await reasonOf(
          positioning.choose(a.headers, a.workspaceId, {
            kind: "written",
            projectId: a.projectId,
            statement: "\u0000 \u0000 ",
          }),
        ),
      ).toBe("invalid-input");
      expect(await choicesOf(a.projectId)).toEqual([]);
      expect(
        await positioning.choose(a.headers, a.workspaceId, {
          kind: "written",
          projectId: a.projectId,
          statement: "a\u0000b",
        }),
      ).toEqual({ kind: "written" });
      const [row] = await choicesOf(a.projectId);
      expect(row?.statement).toBe("ab");
    });

    // Row 30: two choices at the same moment. A third session holds the project's row, so both calls
    // arrive while it is held and queue on it; each then meets the rows the one before it left.
    describe("two choices at the same moment (row 30)", () => {
      const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
      /** Backends of this database that wait on a lock inside the choose query (read, never timed). */
      const waiting = async () => {
        const rows = await t.admin.execute<{ n: number }>(
          sql`select count(*)::int as n from pg_stat_activity
              where datname = current_database() and pid <> pg_backend_pid()
                and wait_event_type = 'Lock' and query ilike '%for update%'`,
        );
        return [...rows][0]?.n ?? 0;
      };
      /** Polls a condition; the cap is only a guard against a hang, sized for a slow runner. */
      const until = async (condition: () => Promise<boolean>, what: string) => {
        const deadline = Date.now() + 30_000;
        while (!(await condition())) {
          if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
          await sleep(20);
        }
      };
      type Call = Promise<{ kind: string } | { reason: string }>;
      const answer = (run: Promise<{ kind: string }>): Call =>
        run.then(
          (v) => v,
          (e: unknown) => ({ reason: e instanceof BusinessError ? e.reason : String(e) }),
        );

      const race = async (
        email: string,
        orders: [Record<string, unknown>, Record<string, unknown>],
      ) => {
        const a = await create(email, "Rce");
        const send = (order: Record<string, unknown>) =>
          answer(
            positioning.choose(a.headers, a.workspaceId, { ...order, projectId: a.projectId }),
          );
        let T = new Date(0);
        const calls: Call[] = [];
        let settled = 0;
        let settledWhileHeld = -1;
        let rowsWhileHeld = -1;
        await t.admin.transaction(async (holder) => {
          await holder.execute(sql`select id from project where id = ${a.projectId} for update`);
          const first = send(orders[0]);
          first.then(() => settled++);
          calls.push(first);
          await until(async () => (await waiting()) >= 1 || settled > 0, "the first call");
          const second = send(orders[1]);
          second.then(() => settled++);
          calls.push(second);
          await until(async () => (await waiting()) >= 2 || settled > 0, "the second call");
          rowsWhileHeld = (await choicesOf(a.projectId)).length;
          settledWhileHeld = settled;
          const [clock] = await holder.execute<{ ms: number }>(
            sql`select (extract(epoch from clock_timestamp()) * 1000)::float8 as ms`,
          );
          T = new Date(Number(clock?.ms));
        });
        const [one, two] = await Promise.all(calls);
        return { a, one, two, T, settledWhileHeld, rowsWhileHeld };
      };

      it("a skip and a write: both answer ok, two rows, the write the later one, and the project opens agreed", async () => {
        const r = await race("race-sw@example.com", [
          { kind: "skipped" },
          { kind: "written", statement: "A statement" },
        ]);
        expect([r.settledWhileHeld, r.rowsWhileHeld]).toEqual([0, 0]);
        expect([r.one, r.two]).toEqual([{ kind: "skipped" }, { kind: "written" }]);
        const rows = await choicesOf(r.a.projectId);
        const skip = rows.find((x) => x.kind === "skipped");
        const write = rows.find((x) => x.kind === "written");
        expect(rows).toHaveLength(2);
        expect(write?.createdAt.getTime()).toBeGreaterThan(r.T.getTime());
        expect(write?.createdAt.getTime()).toBeGreaterThan(skip?.createdAt.getTime() ?? Infinity);
        const opened = await service.open(r.a.headers, r.a.workspaceId, r.a.projectId);
        expect(opened.positioning.choice?.kind).toBe("written");
        expect(
          positioningGate({
            newestIntakeId: opened.positioning.intakeId,
            choice: opened.positioning.choice,
            draftOfNewest: false,
          }).state,
        ).toBe("given");
      });

      it("a write and a skip: the write answers ok and the skip answers gate-passed, one row", async () => {
        const r = await race("race-ws@example.com", [
          { kind: "written", statement: "A statement" },
          { kind: "skipped" },
        ]);
        expect([r.settledWhileHeld, r.rowsWhileHeld]).toEqual([0, 0]);
        expect([r.one, r.two]).toEqual([{ kind: "written" }, { reason: "gate-passed" }]);
        expect((await choicesOf(r.a.projectId)).map((x) => x.kind)).toEqual(["written"]);
      });

      it("two writes: both answer ok, two rows in the order they came, and the second is read", async () => {
        const r = await race("race-ww@example.com", [
          { kind: "written", statement: "Statement A" },
          { kind: "written", statement: "Statement B" },
        ]);
        expect([r.settledWhileHeld, r.rowsWhileHeld]).toEqual([0, 0]);
        expect([r.one, r.two]).toEqual([{ kind: "written" }, { kind: "written" }]);
        const rows = await choicesOf(r.a.projectId);
        rows.sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime());
        expect(rows.map((x) => x.statement)).toEqual(["Statement A", "Statement B"]);
        const opened = await service.open(r.a.headers, r.a.workspaceId, r.a.projectId);
        expect(opened.positioning.choice?.statement).toBe("Statement B");
      });

      it("two writes of one text: both answer ok and one row is saved", async () => {
        const same = { kind: "written", statement: "One statement" };
        const r = await race("race-same@example.com", [same, { ...same }]);
        expect([r.one, r.two]).toEqual([{ kind: "written" }, { kind: "written" }]);
        expect(await choicesOf(r.a.projectId)).toHaveLength(1);
      });
    });
  });
  // ORV-339 rows 14, 15, 17 and 18 at the service (tech notes sections 4 and 6.3): rounds, drafts and
  // picks of logo drafts, against a throwaway database as orivilo_app.
  describe("the logo drafts", () => {
    let logo: ReturnType<typeof logoService>;
    beforeAll(() => {
      logo = logoService({
        db: t.app,
        getSession: (headers: Headers) => auth.api.getSession({ headers }),
      });
    });

    const FRAME = {
      status: "ready",
      logoType: "wordmark",
      name: "Kafe",
      coreIdea: { skipped: true },
      signature: null,
      displayStyle: null,
      madeWithout: ["color", "typography"],
      provisionalOn: [],
    } as const;
    type Who = Awaited<ReturnType<typeof signIn>> & { projectId: string };
    const TYPES = ["image/png", "image/jpeg", "image/webp", "image/png"] as const;
    const sha = (n: number) => createHash("sha256").update(`bytes ${n}`).digest("hex");
    const draftOf = (
      workspaceId: string,
      variation: 0 | 1 | 2 | 3,
      change: Partial<NewLogoRound["drafts"][number]> = {},
    ): NewLogoRound["drafts"][number] => ({
      variation,
      storageKey: `${workspaceId}/${randomUUID()}`,
      mediaType: TYPES[variation],
      byteCount: 1000 + variation,
      sha256: sha(variation),
      costMicroUsd: 33_600 + variation,
      ...change,
    });
    const roundOf = (who: Who, variations: Array<0 | 1 | 2 | 3>, change: object = {}) =>
      ({
        projectId: who.projectId,
        frame: FRAME,
        modelId: "google/gemini-3.1-flash-image",
        adapter: { id: "openrouter-image", version: "1" },
        promptVersion: "logo-image-1",
        requested: 4,
        estimateMicroUsd: 134_400,
        reportedMicroUsd: variations.reduce<number>((sum, v) => sum + 33_600 + v, 0) || null,
        drafts: variations.map((v) => draftOf(who.workspaceId, v)),
        ...change,
      }) as NewLogoRound;
    const start = async (email: string): Promise<Who> => {
      const a = await signIn(email, "Logo");
      const { projectId } = await service.create(a.headers, a.workspaceId, intake);
      return { ...a, projectId };
    };
    const reasonOf = async (run: Promise<unknown>) => {
      const error = await run.then(
        () => null,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(BusinessError);
      return error as BusinessError;
    };
    const failsWithCode = async (run: Promise<unknown>, code: string) => {
      const error = await run.then(
        () => null,
        (e: unknown) => e,
      );
      expect((error as { cause?: { code?: string } } | null)?.cause?.code).toBe(code);
    };
    const roundsOf = (projectId: string) =>
      t.admin.select().from(logoRound).where(eq(logoRound.projectId, projectId));
    const draftsOf = (projectId: string) =>
      t.admin.select().from(logoDraft).where(eq(logoDraft.projectId, projectId));
    const picksOf = (projectId: string) =>
      t.admin.select().from(logoPick).where(eq(logoPick.projectId, projectId));

    it("saves a round with its drafts, and opens it with no key, hash or URL (row 11, 18)", async () => {
      const a = await start("logo-save@example.com");
      const before = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(before.logo).toEqual({ newest: null, picked: null });
      // Sent out of order, so a variation is told from its place in the list.
      const { roundId, draftIds } = await logo.saveRound(
        a.headers,
        a.workspaceId,
        roundOf(a, [3, 1, 0, 2]),
      );
      expect(draftIds).toHaveLength(4);
      const [row] = await roundsOf(a.projectId);
      expect(row).toMatchObject({
        id: roundId,
        workspaceId: a.workspaceId,
        createdBy: a.user.id,
        job: "logo-image",
        modelId: "google/gemini-3.1-flash-image",
        adapterId: "openrouter-image",
        adapterVersion: "1",
        promptVersion: "logo-image-1",
        requested: 4,
        returned: 4,
        estimateMicroUsd: 134_400,
        reportedMicroUsd: 134_406,
        currency: "USD",
        frame: FRAME,
      });
      const drafts = await draftsOf(a.projectId);
      const sent = roundOf(a, [0, 1, 2, 3]).drafts;
      expect(
        drafts
          .map((d) => [d.variation, d.mediaType, d.byteCount, d.sha256, d.costMicroUsd, d.currency])
          .sort(),
      ).toEqual(
        sent.map((d) => [
          d.variation,
          TYPES[d.variation],
          1000 + d.variation,
          sha(d.variation),
          33_600 + d.variation,
          "USD",
        ]),
      );
      expect(
        drafts.every(
          (d) =>
            d.roundId === roundId && d.projectId === a.projectId && d.workspaceId === a.workspaceId,
        ),
      ).toBe(true);
      expect(drafts.map((d) => [d.variation, d.method, d.labelKey, d.modelSource]).sort()).toEqual(
        [0, 1, 2, 3].map((v) => [
          v,
          "ai-draft",
          "business.logoMark.draftLabel",
          "pinned-by-request",
        ]),
      );
      expect(drafts.every((d) => d.storageKey.startsWith(`${a.workspaceId}/`))).toBe(true);
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.logo.picked).toBeNull();
      expect(opened.logo.newest?.createdAt).toBe(row?.createdAt.toISOString());
      expect(opened.logo.newest).toMatchObject({
        id: roundId,
        modelId: "google/gemini-3.1-flash-image",
        promptVersion: "logo-image-1",
        frame: FRAME,
        requested: 4,
        returned: 4,
        estimateMicroUsd: 134_400,
      });
      expect(opened.logo.newest?.drafts.map((d) => [d.variation, d.mediaType])).toEqual(
        [0, 1, 2, 3].map((v) => [v, TYPES[v]]),
      );
      const seen = JSON.stringify(opened.logo);
      for (const d of drafts) {
        expect(seen).not.toContain(d.storageKey);
        expect(seen).not.toContain(d.sha256);
      }
      expect(seen).not.toContain(a.workspaceId);
    });

    it("stores a round that returned none, with a null reported cost, never 0 (row 13)", async () => {
      const a = await start("logo-none@example.com");
      await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [], { reportedMicroUsd: null }));
      const [row] = await roundsOf(a.projectId);
      expect([row?.returned, row?.reportedMicroUsd, row?.estimateMicroUsd]).toEqual([
        0,
        null,
        134_400,
      ]);
      expect(await draftsOf(a.projectId)).toEqual([]);
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.logo.newest).toMatchObject({ returned: 0, drafts: [] });
    });

    it("keeps a draft whose request reported no cost as null, never 0 (row 13)", async () => {
      const a = await start("logo-nullcost@example.com");
      const round = roundOf(a, [0, 1]);
      const [, second] = round.drafts;
      round.drafts = [
        draftOf(a.workspaceId, 0, { costMicroUsd: null }),
        ...(second ? [second] : []),
      ];
      await logo.saveRound(a.headers, a.workspaceId, round);
      const costs = (await draftsOf(a.projectId)).sort((x, y) => x.variation - y.variation);
      expect(costs.map((d) => d.costMicroUsd)).toEqual([null, 33_601]);
    });

    it("opens the newest round, by the time it was saved, and keeps the older one as it was (row 17)", async () => {
      const a = await start("logo-newest@example.com");
      const first = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
      const laterFrame = { ...FRAME, signature: "lime", madeWithout: [] };
      const second = await logo.saveRound(
        a.headers,
        a.workspaceId,
        roundOf(a, [0, 1], { frame: laterFrame }),
      );
      const opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.logo.newest?.id).toBe(second.roundId);
      expect(opened.logo.newest?.frame).toEqual(laterFrame);
      const rows = await roundsOf(a.projectId);
      expect(rows).toHaveLength(2);
      expect(rows.find((r) => r.id === first.roundId)?.frame).toEqual(FRAME);
    });

    it("opens the newest round that holds a picture, so a round with none hides no draft (ORV-368)", async () => {
      const a = await start("logo-empty-after@example.com");
      const open = async () => (await service.open(a.headers, a.workspaceId, a.projectId)).logo;
      const none = () =>
        logo.saveRound(a.headers, a.workspaceId, roundOf(a, [], { reportedMicroUsd: null }));
      // Rounds with no picture only: the newest of them.
      await none();
      const secondEmpty = await none();
      expect((await open()).newest).toMatchObject({ id: secondEmpty.roundId, drafts: [] });
      const older = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0, 1]));
      await logo.pick(a.headers, a.workspaceId, {
        projectId: a.projectId,
        draftId: older.draftIds[1] ?? "",
        frame: FRAME,
      });
      const later = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [2]));
      await none();
      const opened = await open();
      expect(opened.newest).toMatchObject({ id: later.roundId, returned: 1 });
      expect(opened.newest?.drafts.map((d) => d.id)).toEqual(later.draftIds);
      expect(opened.picked).toMatchObject({ roundId: older.roundId, draftId: older.draftIds[1] });
    });

    // Closed forms of a round the service refuses before any query; none is stored.
    it.each([
      ["a waiting frame", { frame: { status: "waiting", waitingFor: ["core-idea"] } }],
      ["a frame with a key beyond the type", { frame: { ...FRAME, extra: 1 } }],
      ["a name of 61 characters", { frame: { ...FRAME, name: "x".repeat(61) } }],
      ["three requests", { requested: 3 }],
      ["a negative estimate", { estimateMicroUsd: -1 }],
      ["a fractional estimate", { estimateMicroUsd: 1.5 }],
      ["a negative reported sum", { reportedMicroUsd: -1 }],
      ["an empty model id", { modelId: "" }],
      ["a model id of 201 characters", { modelId: "m".repeat(201) }],
      ["an empty adapter id", { adapter: { id: "", version: "1" } }],
      ["an adapter id of 41 characters", { adapter: { id: "a".repeat(41), version: "1" } }],
      ["an empty adapter version", { adapter: { id: "a", version: "" } }],
      ["an adapter version of 41 characters", { adapter: { id: "a", version: "v".repeat(41) } }],
      ["an adapter with a key beyond the type", { adapter: { id: "a", version: "1", x: 1 } }],
      ["an empty prompt version", { promptVersion: "" }],
      ["a prompt version of 41 characters", { promptVersion: "p".repeat(41) }],
      ["an empty project id", { projectId: "" }],
      ["a project id of 65 characters", { projectId: "p".repeat(65) }],
      ["an estimate past the safe integers", { estimateMicroUsd: Number.MAX_SAFE_INTEGER + 1 }],
      ["a reported sum past the safe integers", { reportedMicroUsd: Number.MAX_SAFE_INTEGER + 1 }],
      ["an unknown key", { workspaceId: "other" }],
    ])("refuses %s as invalid-input and stores nothing (row 18)", async (_label, change) => {
      const a = await start(`logo-bad-${_label.replaceAll(" ", "-")}@example.com`);
      const error = await reasonOf(
        logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0], change)),
      );
      expect(error.reason).toBe("invalid-input");
      expect(await roundsOf(a.projectId)).toEqual([]);
    });

    it("keeps the longest values: 200, 40 and 64 characters, 4 MiB, and a zero estimate (row 18)", async () => {
      const a = await start("logo-max@example.com");
      const round = roundOf(a, [0], {
        modelId: "m".repeat(200),
        adapter: { id: "a".repeat(40), version: "v".repeat(40) },
        promptVersion: "p".repeat(40),
        estimateMicroUsd: 0,
        frame: { ...FRAME, name: "ก".repeat(60) },
      });
      round.drafts = [draftOf(a.workspaceId, 0, { byteCount: 4_194_304, costMicroUsd: 0 })];
      await logo.saveRound(a.headers, a.workspaceId, round);
      const [row] = await roundsOf(a.projectId);
      expect([row?.modelId.length, row?.adapterId.length, row?.promptVersion.length]).toEqual([
        200, 40, 40,
      ]);
      expect((await draftsOf(a.projectId)).map((d) => [d.byteCount, d.costMicroUsd])).toEqual([
        [4_194_304, 0],
      ]);
      const single = roundOf(a, [1], {
        modelId: "m",
        adapter: { id: "a", version: "1" },
        promptVersion: "p",
      });
      single.drafts = [draftOf(a.workspaceId, 1, { byteCount: 1 })];
      await logo.saveRound(a.headers, a.workspaceId, single);
    });

    // The key's workspace part is at most 64 characters: the door refuses a longer one as invalid-input
    // before the database's own check can, and takes one of exactly 64.
    it("takes a workspace id of 64 characters in a key and refuses one of 65 (rows 14, 18)", async () => {
      const a = await start("logo-longws@example.com");
      for (const length of [64, 65]) {
        const id = "w".repeat(length);
        await t.admin
          .insert(organization)
          .values({ id, name: id, slug: id, createdAt: new Date() });
        await t.admin.insert(member).values({
          id: `m-${length}`,
          organizationId: id,
          userId: a.user.id,
          role: "owner",
          createdAt: new Date(),
        });
        const projectId = randomUUID();
        await t.admin.insert(project).values({ id: projectId, workspaceId: id, name: "Long" });
        const round = roundOf({ ...a, projectId, workspaceId: id }, [0]);
        if (length === 64) {
          await logo.saveRound(a.headers, id, round);
          expect(await roundsOf(projectId)).toHaveLength(1);
        } else {
          expect((await reasonOf(logo.saveRound(a.headers, id, round))).reason).toBe(
            "invalid-input",
          );
          expect(await roundsOf(projectId)).toEqual([]);
        }
      }
    });

    it.each([
      ["a key with another workspace's prefix", (w: string) => `${w}x/${randomUUID()}`],
      ["a file name in place of the UUID", (w: string) => `${w}/logo.png`],
      ["an upper-case UUID", (w: string) => `${w}/${randomUUID().toUpperCase()}`],
      ["a key with a further path", (w: string) => `${w}/a/${randomUUID()}`],
      ["a key with an extension", (w: string) => `${w}/${randomUUID()}.png`],
      ["a UUID that is not version 4", (w: string) => `${w}/00000000-0000-1000-8000-000000000000`],
      ["a UUID with a bad variant", (w: string) => `${w}/00000000-0000-4000-c000-000000000000`],
      ["a first group in upper case", (w: string) => `${w}/0000000A-0000-4000-8000-000000000000`],
      ["a last group in upper case", (w: string) => `${w}/00000000-0000-4000-8000-00000000000A`],
      ["a first group of 7", (w: string) => `${w}/0000000-0000-4000-8000-000000000000`],
      ["a last group of 13", (w: string) => `${w}/00000000-0000-4000-8000-0000000000000`],
      ["a key with a line break after it", (w: string) => `${w}/${randomUUID()}\n`],
      ["a key with no workspace part", () => randomUUID()],
    ])("refuses %s, and stores nothing (rows 14, 18)", async (_label, make) => {
      const a = await start(
        `logo-key-${_label.replaceAll(" ", "-").replaceAll("'", "")}@example.com`,
      );
      const round = roundOf(a, [0]);
      round.drafts = [draftOf(a.workspaceId, 0, { storageKey: make(a.workspaceId) })];
      expect((await reasonOf(logo.saveRound(a.headers, a.workspaceId, round))).reason).toBe(
        "invalid-input",
      );
      expect(await roundsOf(a.projectId)).toEqual([]);
    });

    it("refuses a key that names another workspace, a fifth draft, a repeated variation and a bad image (row 18)", async () => {
      const a = await start("logo-shape@example.com");
      const b = await start("logo-shape-b@example.com");
      const cases: Array<[string, NewLogoRound]> = [
        ["another workspace's key", { ...roundOf(a, [0]), drafts: [draftOf(b.workspaceId, 0)] }],
        [
          "five drafts",
          {
            ...roundOf(a, [0, 1, 2, 3]),
            drafts: [0, 1, 2, 3, 0].map((v) => draftOf(a.workspaceId, v as 0)),
          },
        ],
        [
          "a repeated variation",
          { ...roundOf(a, [0, 1]), drafts: [draftOf(a.workspaceId, 1), draftOf(a.workspaceId, 1)] },
        ],
        [
          "a variation of 4",
          {
            ...roundOf(a, [0]),
            drafts: [draftOf(a.workspaceId, 4 as 0, { mediaType: "image/png" })],
          },
        ],
        [
          "an empty image",
          { ...roundOf(a, [0]), drafts: [draftOf(a.workspaceId, 0, { byteCount: 0 })] },
        ],
        [
          "an image over 4 MiB",
          { ...roundOf(a, [0]), drafts: [draftOf(a.workspaceId, 0, { byteCount: 4_194_305 })] },
        ],
        [
          "a bad hash",
          { ...roundOf(a, [0]), drafts: [draftOf(a.workspaceId, 0, { sha256: "abc" })] },
        ],
        [
          "an SVG type",
          {
            ...roundOf(a, [0]),
            drafts: [draftOf(a.workspaceId, 0, { mediaType: "image/svg+xml" as "image/png" })],
          },
        ],
        [
          "a negative cost",
          { ...roundOf(a, [0]), drafts: [draftOf(a.workspaceId, 0, { costMicroUsd: -1 })] },
        ],
        [
          "a fractional cost",
          { ...roundOf(a, [0]), drafts: [draftOf(a.workspaceId, 0, { costMicroUsd: 1.5 })] },
        ],
        [
          "a fractional size",
          { ...roundOf(a, [0]), drafts: [draftOf(a.workspaceId, 0, { byteCount: 10.5 })] },
        ],
        [
          "an upper-case hash",
          { ...roundOf(a, [0]), drafts: [draftOf(a.workspaceId, 0, { sha256: "A".repeat(64) })] },
        ],
        [
          "a hash of 65 characters",
          { ...roundOf(a, [0]), drafts: [draftOf(a.workspaceId, 0, { sha256: "a".repeat(65) })] },
        ],
        [
          "a hash of 63 characters",
          { ...roundOf(a, [0]), drafts: [draftOf(a.workspaceId, 0, { sha256: "a".repeat(63) })] },
        ],
        [
          "a draft with a key beyond the type",
          {
            ...roundOf(a, [0]),
            drafts: [{ ...draftOf(a.workspaceId, 0), extra: 1 } as NewLogoRound["drafts"][number]],
          },
        ],
      ];
      for (const [label, round] of cases) {
        const error = await reasonOf(logo.saveRound(a.headers, a.workspaceId, round));
        expect([label, error.reason]).toEqual([label, "invalid-input"]);
      }
      expect(await roundsOf(a.projectId)).toEqual([]);
      expect(await roundsOf(b.projectId)).toEqual([]);
    });

    it("answers not-found for a project of another workspace and an unknown id, and stores nothing (row 14, 18)", async () => {
      const a = await start("logo-nf-a@example.com");
      const b = await start("logo-nf-b@example.com");
      const other = await reasonOf(
        logo.saveRound(a.headers, a.workspaceId, { ...roundOf(a, [0]), projectId: b.projectId }),
      );
      const unknown = await reasonOf(
        logo.saveRound(a.headers, a.workspaceId, roundOf({ ...a, projectId: randomUUID() }, [0])),
      );
      expect([other.reason, unknown.reason]).toEqual(["not-found", "not-found"]);
      expect(other.message).toBe(unknown.message);
      expect(await roundsOf(b.projectId)).toEqual([]);
    });

    it("is denied without a session and for a workspace the caller is not in", async () => {
      const a = await start("logo-deny-a@example.com");
      const b = await start("logo-deny-b@example.com");
      await expect(
        logo.saveRound(new Headers(), a.workspaceId, roundOf(a, [0])),
      ).rejects.toBeInstanceOf(Denied);
      await expect(logo.saveRound(b.headers, a.workspaceId, roundOf(a, [0]))).rejects.toMatchObject(
        { status: 404 },
      );
      await expect(
        logo.pick(new Headers(), a.workspaceId, {
          projectId: a.projectId,
          draftId: randomUUID(),
          frame: FRAME,
        }),
      ).rejects.toBeInstanceOf(Denied);
      await expect(
        logo.draftForRead(new Headers(), a.workspaceId, randomUUID()),
      ).rejects.toMatchObject({ status: 401 });
      expect(await roundsOf(a.projectId)).toEqual([]);
    });

    // ORV-341 row 33 (`logo-ids-1`): an id that is not a UUID is refused at the service's door,
    // before `withWorkspace` (its first act is the session read) and before any query.
    describe("logo ids that are not UUIDs", () => {
      const BAD = [
        ["a UUID with a NUL character after it", (id: string) => `${id}\u0000`],
        ["not-a-uuid", () => "not-a-uuid"],
        ["a text of 100,000 characters a", () => "a".repeat(100_000)],
      ] as const;
      /** A service whose database client and session read count every touch. */
      const spied = () => {
        const touched: string[] = [];
        const service = logoService({
          db: new Proxy(t.app, {
            get(target, property, receiver) {
              touched.push(`db.${String(property)}`);
              return Reflect.get(target, property, receiver) as unknown;
            },
          }),
          getSession: (headers: Headers) => {
            touched.push("withWorkspace");
            return auth.api.getSession({ headers });
          },
        });
        return { service, touched };
      };

      it.each(BAD)("saveRound and pick throw invalid-input for an id of %s", async (_name, bad) => {
        const a = await start(`logo-ids-${_name.length}@example.com`);
        const { service, touched } = spied();
        const ids = bad(a.projectId);
        const refused = [
          service.saveRound(a.headers, a.workspaceId, roundOf({ ...a, projectId: ids }, [0])),
          service.pick(a.headers, a.workspaceId, {
            projectId: ids,
            draftId: randomUUID(),
            frame: FRAME,
          }),
          service.pick(a.headers, a.workspaceId, {
            projectId: a.projectId,
            draftId: ids,
            frame: FRAME,
          }),
        ];
        for (const run of refused) expect((await reasonOf(run)).reason).toBe("invalid-input");
        expect(touched).toEqual([]);
        expect(await roundsOf(a.projectId)).toEqual([]);
        expect(await picksOf(a.projectId)).toEqual([]);
      });

      it.each(BAD)("draftForRead throws not-found for an id of %s", async (_name, bad) => {
        const a = await start(`logo-read-ids-${_name.length}@example.com`);
        const { service, touched } = spied();
        expect(
          (await reasonOf(service.draftForRead(a.headers, a.workspaceId, bad(randomUUID()))))
            .reason,
        ).toBe("not-found");
        expect(touched).toEqual([]);
      });

      it("still reaches the database for a UUID, so the spy would see a query", async () => {
        const a = await start("logo-ids-good@example.com");
        const { service, touched } = spied();
        await service.draftForRead(a.headers, a.workspaceId, randomUUID()).catch(() => undefined);
        expect(touched).toContain("withWorkspace");
        expect(touched.some((name) => name.startsWith("db."))).toBe(true);
      });
    });

    it("leaves no round behind when a draft insert fails, and answers not-saved (rows 13, 18)", async () => {
      const a = await start("logo-atomic@example.com");
      const key = `${a.workspaceId}/${randomUUID()}`;
      const first = await logo.saveRound(a.headers, a.workspaceId, {
        ...roundOf(a, [0]),
        drafts: [draftOf(a.workspaceId, 0, { storageKey: key })],
      });
      expect(first.draftIds).toHaveLength(1);
      // The same key a second time: the draft insert fails after the round insert.
      const error = await reasonOf(
        logo.saveRound(a.headers, a.workspaceId, {
          ...roundOf(a, [1]),
          drafts: [draftOf(a.workspaceId, 1, { storageKey: key })],
        }),
      );
      expect([error.reason, error.message]).toEqual(["not-saved", "business refused: not-saved"]);
      expect(await roundsOf(a.projectId)).toHaveLength(1);
      expect(await draftsOf(a.projectId)).toHaveLength(1);
    });

    it("opens each project with its own newest round and pick, and exactly the drafts of that round (rows 15, 17)", async () => {
      const a = await start("logo-two@example.com");
      const { projectId: other } = await service.create(a.headers, a.workspaceId, intake);
      const o = { ...a, projectId: other };
      const r1 = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0, 1, 2]));
      const r2 = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [3]));
      // The other project's rounds and pick are later than all of these.
      const r3 = await logo.saveRound(a.headers, a.workspaceId, roundOf(o, [0, 1]));
      await logo.pick(a.headers, a.workspaceId, {
        projectId: a.projectId,
        draftId: r1.draftIds[0] ?? "",
        frame: FRAME,
      });
      await logo.pick(a.headers, a.workspaceId, {
        projectId: other,
        draftId: r3.draftIds[1] ?? "",
        frame: FRAME,
      });
      const first = (await service.open(a.headers, a.workspaceId, a.projectId)).logo;
      expect(first.newest?.id).toBe(r2.roundId);
      expect(first.newest?.drafts.map((d) => d.id)).toEqual(r2.draftIds);
      expect(first.picked?.draftId).toBe(r1.draftIds[0]);
      const second = (await service.open(a.headers, a.workspaceId, other)).logo;
      expect(second.newest?.id).toBe(r3.roundId);
      expect(second.newest?.drafts.map((d) => d.id)).toEqual(r3.draftIds);
      expect(second.picked?.draftId).toBe(r3.draftIds[1]);
    });

    it("breaks a tie of two rows saved at the same moment by the greater id (rows 15, 17)", async () => {
      const a = await start("logo-tie@example.com");
      const at = new Date("2026-12-01T00:00:00Z");
      const base = {
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        createdBy: a.user.id,
        job: "logo-image",
        modelId: "m",
        adapterId: "a",
        adapterVersion: "1",
        promptVersion: "p",
        frame: FRAME,
        requested: 4,
        returned: 1,
        estimateMicroUsd: 1,
        createdAt: at,
      };
      await t.admin.insert(logoRound).values([
        // The greatest id sits in the middle, so neither the first nor the last row stored wins by chance.
        { ...base, id: "tie-a", returned: 1 },
        { ...base, id: "tie-c", returned: 2 },
        { ...base, id: "tie-b", returned: 3 },
      ]);
      const key = (n: number) => `${a.workspaceId}/00000000-0000-4000-8000-00000000000${n}`;
      const draft = (id: string, n: number) => ({
        id,
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        roundId: "tie-a",
        method: "ai-draft",
        labelKey: "business.logoMark.draftLabel",
        modelSource: "pinned-by-request",
        variation: n,
        storageKey: key(n),
        mediaType: "image/png",
        byteCount: 1,
        sha256: sha(n),
        createdAt: at,
      });
      await t.admin.insert(logoDraft).values([draft("tie-d1", 1), draft("tie-d2", 2)]);
      await t.admin.insert(logoPick).values([
        {
          id: "tie-p1",
          workspaceId: a.workspaceId,
          projectId: a.projectId,
          draftId: "tie-d1",
          createdBy: "u",
          createdAt: at,
        },
        {
          id: "tie-p2",
          workspaceId: a.workspaceId,
          projectId: a.projectId,
          draftId: "tie-d2",
          createdBy: "u",
          createdAt: at,
        },
      ]);
      const opened = (await service.open(a.headers, a.workspaceId, a.projectId)).logo;
      expect(opened.newest?.id).toBe("tie-c");
      expect(opened.picked?.draftId).toBe("tie-d2");
    });

    it("answers not-saved for a pick the database refuses, with a closed word and no row (row 15)", async () => {
      const a = await start("logo-pick-refused@example.com");
      const r = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
      await t.admin.execute(
        sql`alter table logo_pick add constraint pick_probe check (false) not valid`,
      );
      try {
        const error = await reasonOf(
          logo.pick(a.headers, a.workspaceId, {
            projectId: a.projectId,
            draftId: r.draftIds[0] ?? "",
            frame: FRAME,
          }),
        );
        expect([error.reason, error.message]).toEqual(["not-saved", "business refused: not-saved"]);
      } finally {
        await t.admin.execute(sql`alter table logo_pick drop constraint pick_probe`);
      }
      expect(await picksOf(a.projectId)).toEqual([]);
    });

    it("shows a pick whose round's frame was changed outside the app as invalid, though the newest round is fine (row 17)", async () => {
      const a = await start("logo-pickframe@example.com");
      const r1 = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
      await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
      await logo.pick(a.headers, a.workspaceId, {
        projectId: a.projectId,
        draftId: r1.draftIds[0] ?? "",
        frame: FRAME,
      });
      await service.open(a.headers, a.workspaceId, a.projectId);
      await t.admin.execute(
        sql`update logo_round set frame = frame || '{"extra": 1}'::jsonb where id = ${r1.roundId}`,
      );
      expect((await reasonOf(service.open(a.headers, a.workspaceId, a.projectId))).reason).toBe(
        "invalid-stored",
      );
    });

    it("shows a stored variation outside 0 to 3 as invalid, never as a variation (row 14)", async () => {
      const a = await start("logo-variation@example.com");
      await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
      await t.admin.execute(sql`alter table logo_draft drop constraint logo_draft_variation_check`);
      try {
        await t.admin.execute(
          sql`update logo_draft set variation = 9 where project_id = ${a.projectId}`,
        );
        expect((await reasonOf(service.open(a.headers, a.workspaceId, a.projectId))).reason).toBe(
          "invalid-stored",
        );
      } finally {
        await t.admin.execute(
          sql`update logo_draft set variation = 0 where project_id = ${a.projectId}`,
        );
        await t.admin.execute(
          sql`alter table logo_draft add constraint logo_draft_variation_check check (variation between 0 and 3)`,
        );
      }
    });

    it("reads only the drafts of the workspace asked, even where a row's own workspace differs (rule 2)", async () => {
      const a = await start("logo-draftws@example.com");
      const b = await start("logo-draftws-b@example.com");
      const r = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
      await t.admin
        .transaction(async (tx) => {
          // With the key that ties a draft to its round's workspace out of the way, a draft of the
          // round that sits in another workspace must still not be read.
          await tx.execute(sql`alter table logo_draft drop constraint logo_draft_round_fk`);
          await tx.insert(logoDraft).values({
            id: "foreign-draft",
            workspaceId: b.workspaceId,
            projectId: a.projectId,
            roundId: r.roundId,
            method: "ai-draft",
            labelKey: "business.logoMark.draftLabel",
            modelSource: "pinned-by-request",
            variation: 1,
            storageKey: `${b.workspaceId}/${randomUUID()}`,
            mediaType: "image/png",
            byteCount: 1,
            sha256: sha(1),
          });
          const read = await readLogo(tx, a.workspaceId, a.projectId);
          expect(read.newest?.drafts.map((d) => d.id)).toEqual(r.draftIds);
          tx.rollback();
        })
        .catch((e: unknown) => {
          if (!(e instanceof Error && e.message === "Rollback")) throw e;
        });
    });

    // T14 (row 14, service half): logo drafts stay private.
    it("logo drafts stay private (T14)", async () => {
      const a = await start("logo-private-a@example.com");
      const b = await start("logo-private-b@example.com");
      const { draftIds } = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0, 1]));
      const [mine] = (await draftsOf(a.projectId)).filter((d) => d.id === draftIds[0]);
      expect(await logo.draftForRead(a.headers, a.workspaceId, draftIds[0] ?? "")).toEqual({
        storageKey: mine?.storageKey,
        mediaType: "image/png",
        byteCount: mine?.byteCount,
        sha256: mine?.sha256,
      });
      // A member of another workspace, asking in their own, and an unknown id: one answer.
      const other = await reasonOf(logo.draftForRead(b.headers, b.workspaceId, draftIds[0] ?? ""));
      const unknown = await reasonOf(logo.draftForRead(b.headers, b.workspaceId, randomUUID()));
      expect([other.reason, unknown.reason]).toEqual(["not-found", "not-found"]);
      expect(other.message).toBe(unknown.message);
      expect(other.message).not.toContain(draftIds[0]);
      // The same draft asked in the owner's own workspace by the unknown id is the same answer too.
      const ownUnknown = await reasonOf(logo.draftForRead(a.headers, a.workspaceId, randomUUID()));
      expect(ownUnknown.message).toBe(other.message);
      // Asking in the owner's workspace, as a member of another: denied as a workspace that is not theirs.
      await expect(
        logo.draftForRead(b.headers, a.workspaceId, draftIds[0] ?? ""),
      ).rejects.toMatchObject({ status: 404, reason: "not-a-member" });
      // Signed out.
      await expect(
        logo.draftForRead(new Headers(), a.workspaceId, draftIds[0] ?? ""),
      ).rejects.toMatchObject({ status: 401 });
    });

    it("shows a stored media type outside the three as invalid, never as a type (row 14)", async () => {
      const a = await start("logo-media@example.com");
      const { draftIds } = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
      await t.admin.execute(
        sql`alter table logo_draft drop constraint logo_draft_media_type_check`,
      );
      try {
        await t.admin.execute(
          sql`update logo_draft set media_type = 'text/html' where id = ${draftIds[0] ?? ""}`,
        );
        expect(
          (await reasonOf(logo.draftForRead(a.headers, a.workspaceId, draftIds[0] ?? ""))).reason,
        ).toBe("invalid-stored");
        expect((await reasonOf(service.open(a.headers, a.workspaceId, a.projectId))).reason).toBe(
          "invalid-stored",
        );
      } finally {
        await t.admin.execute(
          sql`update logo_draft set media_type = 'image/png' where id = ${draftIds[0] ?? ""}`,
        );
        await t.admin.execute(
          sql`alter table logo_draft add constraint logo_draft_media_type_check check (media_type in ('image/png', 'image/jpeg', 'image/webp'))`,
        );
      }
    });

    it("shows a frame changed outside the app as invalid, never as an unchecked frame (rows 17, 18)", async () => {
      const a = await start("logo-frame@example.com");
      await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
      await t.admin.execute(
        sql`update logo_round set frame = frame || '{"extra": 1}'::jsonb where project_id = ${a.projectId}`,
      );
      expect((await reasonOf(service.open(a.headers, a.workspaceId, a.projectId))).reason).toBe(
        "invalid-stored",
      );
    });

    // The service's own workspace conditions (security rule 2), with row security out of the way: the
    // owner role skips it, so only the conditions in the queries can refuse.
    describe("with row security out of the way (rule 2)", () => {
      let wide: ReturnType<typeof logoService>;
      beforeAll(() => {
        wide = logoService({
          db: t.admin,
          getSession: (headers: Headers) => auth.api.getSession({ headers }),
        });
      });

      it("finds no draft of another workspace, and picks and saves nothing for it", async () => {
        const a = await start("logo-wide-a@example.com");
        const b = await start("logo-wide-b@example.com");
        const mine = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
        const theirs = await logo.saveRound(b.headers, b.workspaceId, roundOf(b, [0]));
        expect(
          (await reasonOf(wide.draftForRead(b.headers, b.workspaceId, mine.draftIds[0] ?? "")))
            .reason,
        ).toBe("not-found");
        expect(
          (
            await reasonOf(
              wide.pick(b.headers, b.workspaceId, {
                projectId: b.projectId,
                draftId: mine.draftIds[0] ?? "",
                frame: FRAME,
              }),
            )
          ).reason,
        ).toBe("not-found");
        expect(
          (
            await reasonOf(
              wide.pick(b.headers, b.workspaceId, {
                projectId: a.projectId,
                draftId: mine.draftIds[0] ?? "",
                frame: FRAME,
              }),
            )
          ).reason,
        ).toBe("not-found");
        expect(
          (
            await reasonOf(
              wide.saveRound(b.headers, b.workspaceId, {
                ...roundOf(b, [1]),
                projectId: a.projectId,
              }),
            )
          ).reason,
        ).toBe("not-found");
        expect(await picksOf(a.projectId)).toEqual([]);
        expect(await picksOf(b.projectId)).toEqual([]);
        expect(await roundsOf(a.projectId)).toHaveLength(1);
        expect(theirs.draftIds).toHaveLength(1);
      });

      it("reads no round or pick of a project through another workspace's id", async () => {
        const a = await start("logo-wide-read-a@example.com");
        const b = await start("logo-wide-read-b@example.com");
        const r = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
        await logo.pick(a.headers, a.workspaceId, {
          projectId: a.projectId,
          draftId: r.draftIds[0] ?? "",
          frame: FRAME,
        });
        const read = (workspaceId: string) =>
          inWorkspace(t.admin, workspaceId, (tx) => readLogo(tx, workspaceId, a.projectId));
        expect(await read(b.workspaceId)).toEqual({ newest: null, picked: null });
        expect((await read(a.workspaceId)).picked?.draftId).toBe(r.draftIds[0]);
      });
    });

    // ORV-381, `keep-1`: a pick is held against the board of its own moment, not of its picture's.
    it("pick stores the frame of now without what the picture was drawn without, and open returns both frames", async () => {
      const a = await start("logo-pick-against@example.com");
      const r1 = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
      const drawn: LogoFrameReady = {
        ...FRAME,
        madeWithout: ["color", "typography"],
        provisionalOn: [],
      };
      const now: LogoFrameReady = {
        ...drawn,
        name: "Kafe Two",
        displayStyle: "loopless",
        madeWithout: ["color"],
      };
      const pick = async (frame: LogoFrameReady | null) => {
        const draftId = r1.draftIds[0] ?? "";
        await logo.pick(a.headers, a.workspaceId, { projectId: a.projectId, draftId, frame });
        return (await service.open(a.headers, a.workspaceId, a.projectId)).logo.picked;
      };
      expect(await pick(now)).toMatchObject({ frame: FRAME, against: keptFrameOf(drawn, now) });
      expect(keptFrameOf(drawn, now)).not.toEqual(now);
      // While the frame waits there is nothing to hold it against.
      expect(await pick(null)).toMatchObject({ frame: FRAME, against: null });
      expect(await picksOf(a.projectId)).toHaveLength(2);
    });

    it("shows a pick whose own frame was changed outside the app as invalid", async () => {
      const a = await start("logo-pick-against-bad@example.com");
      const r1 = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
      await logo.pick(a.headers, a.workspaceId, {
        projectId: a.projectId,
        draftId: r1.draftIds[0] ?? "",
        frame: FRAME,
      });
      await t.admin.execute(
        sql`update logo_pick set frame = frame || '{"extra": 1}'::jsonb
            where project_id = ${a.projectId}`,
      );
      expect((await reasonOf(service.open(a.headers, a.workspaceId, a.projectId))).reason).toBe(
        "invalid-stored",
      );
    });

    // Row 15 at the service: pick, draw again, pick.
    it("pick: one row, the newest is the pick, a new round leaves it, no model is called (row 15)", async () => {
      const a = await start("logo-pick@example.com");
      const r1 = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0, 1, 2, 3]));
      const first = await logo.pick(a.headers, a.workspaceId, {
        projectId: a.projectId,
        draftId: r1.draftIds[1] ?? "",
        frame: FRAME,
      });
      let opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.logo.picked).toMatchObject({
        draftId: r1.draftIds[1],
        roundId: r1.roundId,
        variation: 1,
        mediaType: "image/jpeg",
        promptVersion: "logo-image-1",
        modelId: "google/gemini-3.1-flash-image",
        frame: FRAME,
      });
      const r2 = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0, 1, 2, 3]));
      opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.logo.newest?.id).toBe(r2.roundId);
      expect(opened.logo.picked?.draftId).toBe(r1.draftIds[1]);
      const second = await logo.pick(a.headers, a.workspaceId, {
        projectId: a.projectId,
        draftId: r2.draftIds[0] ?? "",
        frame: FRAME,
      });
      opened = await service.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.logo.picked).toMatchObject({ draftId: r2.draftIds[0], roundId: r2.roundId });
      const rows = await picksOf(a.projectId);
      expect(rows.map((r) => r.id).sort()).toEqual([first.pickId, second.pickId].sort());
      expect(rows.every((r) => r.createdBy === a.user.id && r.workspaceId === a.workspaceId)).toBe(
        true,
      );
    });

    it("pick: another project's draft, another workspace's draft and an unknown id are one not-found, and no row (row 15)", async () => {
      const a = await start("logo-pick-nf-a@example.com");
      const b = await start("logo-pick-nf-b@example.com");
      const { projectId: second } = await service.create(a.headers, a.workspaceId, intake);
      const mine = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
      const theirs = await logo.saveRound(b.headers, b.workspaceId, roundOf(b, [0]));
      const asked = [
        { projectId: second, draftId: mine.draftIds[0] ?? "" },
        { projectId: a.projectId, draftId: theirs.draftIds[0] ?? "" },
        { projectId: a.projectId, draftId: randomUUID() },
        { projectId: randomUUID(), draftId: mine.draftIds[0] ?? "" },
        { projectId: b.projectId, draftId: theirs.draftIds[0] ?? "" },
      ];
      const answers = [];
      for (const input of asked)
        answers.push(
          await reasonOf(logo.pick(a.headers, a.workspaceId, { ...input, frame: FRAME })),
        );
      expect(answers.map((e) => e.reason)).toEqual(Array(5).fill("not-found"));
      expect(new Set(answers.map((e) => e.message)).size).toBe(1);
      expect(await picksOf(a.projectId)).toEqual([]);
      expect(await picksOf(second)).toEqual([]);
      expect(await picksOf(b.projectId)).toEqual([]);
    });

    it("pick refuses input outside its shape as invalid-input (row 15)", async () => {
      const a = await start("logo-pick-shape@example.com");
      for (const bad of [
        { projectId: "", draftId: "x", frame: null },
        { projectId: a.projectId, frame: null },
        { projectId: a.projectId, draftId: randomUUID() },
        { projectId: a.projectId, draftId: randomUUID(), frame: { status: "waiting" } },
        { projectId: a.projectId, draftId: randomUUID(), frame: { ...FRAME, extra: 1 } },
        { projectId: a.projectId, draftId: randomUUID(), frame: null, workspaceId: "other" },
        { projectId: a.projectId, draftId: "x".repeat(65) },
        { projectId: a.projectId, draftId: "" },
        { projectId: "p".repeat(65), draftId: "x" },
      ]) {
        const error = await reasonOf(logo.pick(a.headers, a.workspaceId, bad as never));
        expect(error.reason).toBe("invalid-input");
      }
    });

    // The project row's lock: a call that reaches the database while another holds the row waits, so
    // two calls at the same moment queue and the later one is the later row (R16).
    describe.each(["pick", "saveRound"] as const)(
      "%s queues on the project row's lock",
      (which) => {
        const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
        const waiting = async () => {
          const rows = await t.admin.execute<{ n: number }>(
            sql`select count(*)::int as n from pg_stat_activity
              where datname = current_database() and pid <> pg_backend_pid()
                and wait_event_type = 'Lock' and query ilike '%for update%'`,
          );
          return [...rows][0]?.n ?? 0;
        };
        it("does not write while the row is held, and writes after it is released", async () => {
          const a = await start(`logo-lock-${which}@example.com`);
          const seed = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
          const rowsOf = () => (which === "pick" ? picksOf(a.projectId) : roundsOf(a.projectId));
          const before = (await rowsOf()).length;
          let settled = false;
          let during = -1;
          let call: Promise<unknown> = Promise.resolve();
          await t.admin.transaction(async (holder) => {
            await holder.execute(sql`select id from project where id = ${a.projectId} for update`);
            call = (
              which === "pick"
                ? logo.pick(a.headers, a.workspaceId, {
                    projectId: a.projectId,
                    draftId: seed.draftIds[0] ?? "",
                    frame: FRAME,
                  })
                : logo.saveRound(a.headers, a.workspaceId, roundOf(a, [1]))
            ).then(() => {
              settled = true;
            });
            const deadline = Date.now() + 30_000;
            while ((await waiting()) < 1 && !settled) {
              if (Date.now() > deadline) throw new Error("timed out waiting for the lock");
              await sleep(20);
            }
            during = (await rowsOf()).length;
          });
          await call;
          expect([settled, during]).toEqual([true, before]);
          expect((await rowsOf()).length).toBe(before + 1);
        });
      },
    );

    // T18 (row 18): the three tables.
    describe("logo tables (T18)", () => {
      const TABLES = ["logo_round", "logo_draft", "logo_pick"] as const;

      it("gives the app role SELECT and INSERT on each table and nobody else anything", async () => {
        const grants = await t.admin.execute<{
          table_name: string;
          grantee: string;
          privilege_type: string;
        }>(
          sql`select table_name, grantee, privilege_type from information_schema.role_table_grants
              where table_schema = 'public' and table_name in ('logo_round', 'logo_draft', 'logo_pick')
                and grantee <> current_user`,
        );
        const rows = [...grants];
        for (const table of TABLES) {
          const own = rows.filter((r) => r.table_name === table);
          expect([...new Set(own.map((r) => r.grantee))]).toEqual(["orivilo_app"]);
          expect(own.map((r) => r.privilege_type).sort()).toEqual(["INSERT", "SELECT"]);
        }
      });

      it("has row security on and the one workspace policy on each table", async () => {
        const on = await t.admin.execute<{ relname: string; relrowsecurity: boolean }>(
          sql`select relname, relrowsecurity from pg_class
              where relname in ('logo_round', 'logo_draft', 'logo_pick') order by relname`,
        );
        expect([...on].map((r) => [r.relname, r.relrowsecurity])).toEqual([
          ["logo_draft", true],
          ["logo_pick", true],
          ["logo_round", true],
        ]);
        const policies = await t.admin.execute<{ tablename: string; policyname: string }>(
          sql`select tablename, policyname from pg_policies
              where tablename in ('logo_round', 'logo_draft', 'logo_pick') order by tablename`,
        );
        expect([...policies].map((r) => [r.tablename, r.policyname])).toEqual([
          ["logo_draft", "workspace_rows"],
          ["logo_pick", "workspace_rows"],
          ["logo_round", "workspace_rows"],
        ]);
      });

      it("shows a scoped transaction only its own workspace's rows, and no row without a workspace", async () => {
        const a = await start("logo-rls-a@example.com");
        const b = await start("logo-rls-b@example.com");
        const ra = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
        const rb = await logo.saveRound(b.headers, b.workspaceId, roundOf(b, [0]));
        await logo.pick(a.headers, a.workspaceId, {
          projectId: a.projectId,
          draftId: ra.draftIds[0] ?? "",
          frame: FRAME,
        });
        await logo.pick(b.headers, b.workspaceId, {
          projectId: b.projectId,
          draftId: rb.draftIds[0] ?? "",
          frame: FRAME,
        });
        for (const [table, own] of [
          [logoRound, [ra.roundId]],
          [logoDraft, ra.draftIds],
        ] as const) {
          const rows = await inWorkspace(t.app, a.workspaceId, (tx) => tx.select().from(table));
          expect(rows.map((r) => r.id).sort()).toEqual([...own].sort());
        }
        const picks = await inWorkspace(t.app, a.workspaceId, (tx) => tx.select().from(logoPick));
        expect(picks.map((r) => r.projectId)).toEqual([a.projectId]);
        for (const table of [logoRound, logoDraft, logoPick]) {
          expect(await t.app.select().from(table)).toEqual([]);
        }
      });

      it("refuses an insert for another workspace and every update and delete by the app role", async () => {
        const a = await start("logo-rw-a@example.com");
        const b = await start("logo-rw-b@example.com");
        const ra = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
        await logo.pick(a.headers, a.workspaceId, {
          projectId: a.projectId,
          draftId: ra.draftIds[0] ?? "",
          frame: FRAME,
        });
        await failsWithCode(
          inWorkspace(t.app, b.workspaceId, (tx) =>
            tx.insert(logoRound).values({
              id: randomUUID(),
              workspaceId: a.workspaceId,
              projectId: a.projectId,
              createdBy: "u",
              job: "logo-image",
              modelId: "m",
              adapterId: "a",
              adapterVersion: "1",
              promptVersion: "p",
              frame: FRAME,
              requested: 4,
              returned: 0,
              estimateMicroUsd: 0,
            }),
          ),
          "42501",
        );
        for (const run of [
          () =>
            inWorkspace(t.app, a.workspaceId, (tx) => tx.update(logoRound).set({ returned: 0 })),
          () =>
            inWorkspace(t.app, a.workspaceId, (tx) => tx.update(logoDraft).set({ variation: 3 })),
          () =>
            inWorkspace(t.app, a.workspaceId, (tx) => tx.update(logoPick).set({ createdBy: "x" })),
          () => inWorkspace(t.app, a.workspaceId, (tx) => tx.delete(logoRound)),
          () => inWorkspace(t.app, a.workspaceId, (tx) => tx.delete(logoDraft)),
          () => inWorkspace(t.app, a.workspaceId, (tx) => tx.delete(logoPick)),
        ]) {
          await failsWithCode(run(), "42501");
        }
        expect(await roundsOf(a.projectId)).toHaveLength(1);
        expect(await picksOf(a.projectId)).toHaveLength(1);
      });

      it("refuses, in the database, a key of another form or prefix, a second draft of a variation, and a draft without its label, model or prompt version", async () => {
        const a = await start("logo-db-a@example.com");
        const b = await start("logo-db-b@example.com");
        const { roundId } = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0]));
        const row = (change: object) => ({
          id: randomUUID(),
          workspaceId: a.workspaceId,
          projectId: a.projectId,
          roundId,
          method: "ai-draft",
          labelKey: "business.logoMark.draftLabel",
          modelSource: "pinned-by-request",
          variation: 1,
          storageKey: `${a.workspaceId}/${randomUUID()}`,
          mediaType: "image/webp",
          byteCount: 10,
          sha256: sha(9),
          ...change,
        });
        await t.admin.insert(logoDraft).values(row({}));
        const cases: Array<[string, object, string]> = [
          [
            "another workspace's prefix",
            { storageKey: `${b.workspaceId}/${randomUUID()}` },
            "23514",
          ],
          ["a file name", { storageKey: `${a.workspaceId}/logo.png` }, "23514"],
          ["no prefix", { storageKey: randomUUID() }, "23514"],
          ["a second draft for variation 1", { variation: 1 }, "23505"],
          ["no label", { labelKey: "" }, "23514"],
          ["another label", { labelKey: "business.logoMark.final" }, "23514"],
          ["another model source", { modelSource: "pinned-by-answer" }, "23514"],
          ["another method", { method: "final" }, "23514"],
        ];
        for (const [label, change, code] of cases) {
          const run = t.admin.insert(logoDraft).values(row({ variation: 2, ...change }));
          await failsWithCode(run, code);
          expect(label).toBeTruthy();
        }
        for (const change of [{ modelId: "" }, { promptVersion: "" }]) {
          await failsWithCode(
            t.admin.insert(logoRound).values({
              id: randomUUID(),
              workspaceId: a.workspaceId,
              projectId: a.projectId,
              createdBy: "u",
              job: "logo-image",
              modelId: "m",
              adapterId: "a",
              adapterVersion: "1",
              promptVersion: "p",
              frame: FRAME,
              requested: 4,
              returned: 0,
              estimateMicroUsd: 0,
              ...change,
            }),
            "23514",
          );
        }
      });

      it("goes away with its project by the cascade: round, drafts and picks", async () => {
        const a = await start("logo-cascade@example.com");
        const r = await logo.saveRound(a.headers, a.workspaceId, roundOf(a, [0, 1]));
        await logo.pick(a.headers, a.workspaceId, {
          projectId: a.projectId,
          draftId: r.draftIds[0] ?? "",
          frame: FRAME,
        });
        await t.admin.delete(project).where(eq(project.id, a.projectId));
        expect(await roundsOf(a.projectId)).toEqual([]);
        expect(await draftsOf(a.projectId)).toEqual([]);
        expect(await picksOf(a.projectId)).toEqual([]);
      });

      // The bucket migration (0026): its text, and a run on a stand-in `storage.buckets`.
      describe("the bucket migration", () => {
        const text = readFileSync(
          new URL("../../db/migrations/0026_logo_drafts_bucket.sql", import.meta.url),
          "utf8",
        );
        const buckets = async () => {
          const rows = await t.admin.execute<{
            id: string;
            name: string;
            public: boolean;
            file_size_limit: string;
            allowed_mime_types: string[];
          }>(
            sql`select id, name, public, file_size_limit::text, allowed_mime_types from storage.buckets`,
          );
          return [...rows];
        };

        it("sets public false, the 4 MiB limit and the three types, only where storage.buckets exists", () => {
          const flat = text.replace(/--[^\n]*\n/g, "").replace(/\s+/g, " ");
          expect(flat).toContain("IF to_regclass('storage.buckets') IS NOT NULL THEN");
          expect(flat).toContain(
            "VALUES ('logo-drafts', 'logo-drafts', false, 4194304, ARRAY['image/png', 'image/jpeg', 'image/webp'])",
          );
          expect(flat).toContain(
            "ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = 4194304, allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp']",
          );
          expect(flat).not.toMatch(/\btrue\b/i);
          // It changes no schema and no grant: no CREATE, ALTER, DROP, GRANT or REVOKE statement.
          expect(flat).not.toMatch(/\b(CREATE|ALTER|DROP|GRANT|REVOKE|DELETE|TRUNCATE)\b/i);
        });

        it("is a no-op where no storage schema exists, and safe to run twice", async () => {
          await t.admin.$client.unsafe(text);
          await t.admin.$client.unsafe(text);
          const found = await t.admin.execute<{ n: number }>(
            sql`select count(*)::int as n from pg_namespace where nspname = 'storage'`,
          );
          expect([...found][0]?.n).toBe(0);
        });

        it("creates the one private bucket on a stand-in table, and a second run resets what a person changed", async () => {
          await t.admin.execute(sql`create schema storage`);
          try {
            await t.admin.execute(
              sql`create table storage.buckets (id text primary key, name text not null unique,
                  public boolean default false, file_size_limit bigint, allowed_mime_types text[])`,
            );
            await t.admin.$client.unsafe(text);
            await t.admin.$client.unsafe(text);
            expect(await buckets()).toEqual([
              {
                id: "logo-drafts",
                name: "logo-drafts",
                public: false,
                file_size_limit: "4194304",
                allowed_mime_types: ["image/png", "image/jpeg", "image/webp"],
              },
            ]);
            await t.admin.execute(
              sql`update storage.buckets set public = true, file_size_limit = 1, allowed_mime_types = null`,
            );
            await t.admin.$client.unsafe(text);
            expect(await buckets()).toMatchObject([{ public: false, file_size_limit: "4194304" }]);
          } finally {
            await t.admin.execute(sql`drop table storage.buckets`);
            await t.admin.execute(sql`drop schema storage`);
          }
        });
      });
    });
  });
});
