import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inWorkspace, type Tx } from "./client.ts";
import {
  aiUsage,
  businessDraft,
  businessFoundationEntry,
  businessIntake,
  businessPositioningChoice,
  businessReading,
  businessRunEvent,
  logoDraft,
  logoPick,
  logoRound,
  moodPick,
  moodPicture,
  organization,
  project,
  rateLimitCounter,
  TENANT_TABLES,
} from "./schema/index.ts";
import {
  createTestDatabase,
  HAS_TEST_DATABASE,
  TEST_ROLE_LOCK,
  type TestDatabase,
} from "./testing/database.ts";

// ORV-38 AC 5 and 6: the second wall. Even if code skipped the authorization helper, the app
// role sees one workspace's rows at most, and cannot change the schema or escape its role.
describe.runIf(HAS_TEST_DATABASE)("orivilo_app and row security", () => {
  let t: TestDatabase;

  beforeAll(async () => {
    t = await createTestDatabase();
    const now = new Date();
    await t.admin.insert(organization).values([
      { id: "ws-a", name: "A", slug: "a", createdAt: now },
      { id: "ws-b", name: "B", slug: "b", createdAt: now },
    ]);
    await t.admin.insert(project).values([
      { id: "p-a", workspaceId: "ws-a", name: "A project" },
      { id: "p-b", workspaceId: "ws-b", name: "B project" },
    ]);
  }, 60_000);

  afterAll(async () => {
    await t?.drop();
  });

  it("sees only the workspace set for the transaction", async () => {
    const rows = await inWorkspace(t.app, "ws-a", (tx) => tx.select().from(project));
    expect(rows.map((r) => r.id)).toEqual(["p-a"]);
    const other = await inWorkspace(t.app, "ws-a", (tx) =>
      tx.select().from(project).where(eq(project.workspaceId, "ws-b")),
    );
    expect(other).toEqual([]);
  });

  it("sees nothing without a workspace, and the setting does not outlive its transaction", async () => {
    expect(await t.app.select().from(project)).toEqual([]);
    await inWorkspace(t.app, "ws-a", async () => undefined);
    expect(await t.app.select().from(project)).toEqual([]);
  });

  it("cannot write into another workspace", async () => {
    await expect(
      inWorkspace(t.app, "ws-a", (tx) =>
        tx.insert(project).values({ id: "p-x", workspaceId: "ws-b", name: "x" }),
      ),
    ).rejects.toThrow();
    const moved = await inWorkspace(t.app, "ws-a", (tx) =>
      tx.update(project).set({ name: "y" }).where(eq(project.id, "p-b")).returning(),
    );
    expect(moved).toEqual([]);
  });

  it.each([
    ["create a table", sql`create table intruder (id int)`],
    ["turn row security off", sql`alter table project disable row level security`],
    ["drop a policy", sql`drop policy workspace_rows on project`],
    ["become the owner", sql`set role postgres`],
    ["create a role", sql`create role intruder`],
  ])("cannot %s", async (_, statement) => {
    await expect(t.app.execute(statement)).rejects.toThrow();
  });

  it("has row security on every table in public", async () => {
    const rows = await t.admin.execute<{ relname: string }>(
      sql`select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
          and relname <> '__drizzle_migrations'`,
    );
    expect([...rows].map((r) => r.relname)).toEqual([]);
  });
  it("limits every tenant table to the workspace set for the transaction", async () => {
    const rows = await t.admin.execute<{ tablename: string }>(
      sql`select tablename from pg_policies
          where schemaname = 'public' and policyname = 'workspace_rows'
            and roles = '{orivilo_app}'
            and qual = '(workspace_id = current_setting(''app.workspace_id''::text, true))'`,
    );
    expect([...rows].map((r) => r.tablename).sort()).toEqual([...TENANT_TABLES].sort());
  });
  // ORV-121 row 13: AI usage records are workspace data. The app role adds and reads the rows of
  // the workspace it is scoped to, and can neither change nor delete one.
  describe("ai_usage", () => {
    const record = (id: string, workspaceId: string) => ({
      id,
      workspaceId,
      userId: "u-1",
      job: "interpret",
      model: "test/model",
      costMicroUsd: 14_000,
      createdAt: new Date("2026-10-15T00:00:00Z"),
    });

    beforeAll(async () => {
      await t.admin.insert(aiUsage).values([record("u-a", "ws-a"), record("u-b", "ws-b")]);
    });

    it("shows a scoped transaction only its own workspace's records", async () => {
      const rows = await inWorkspace(t.app, "ws-a", (tx) => tx.select().from(aiUsage));
      expect(rows.map((r) => r.id)).toEqual(["u-a"]);
      const other = await inWorkspace(t.app, "ws-a", (tx) =>
        tx.select().from(aiUsage).where(eq(aiUsage.workspaceId, "ws-b")),
      );
      expect(other).toEqual([]);
      expect(await t.app.select().from(aiUsage)).toEqual([]);
    });

    it("inserts for the scoped workspace and refuses an insert for another", async () => {
      await inWorkspace(t.app, "ws-a", (tx) =>
        tx.insert(aiUsage).values({ ...record("u-a2", "ws-a"), costMicroUsd: null }),
      );
      const rows = await inWorkspace(t.app, "ws-a", (tx) =>
        tx.select().from(aiUsage).where(eq(aiUsage.id, "u-a2")),
      );
      expect(rows.map((r) => [r.currency, r.costMicroUsd])).toEqual([["USD", null]]);
      await expect(
        inWorkspace(t.app, "ws-a", (tx) => tx.insert(aiUsage).values(record("u-x", "ws-b"))),
      ).rejects.toThrow();
    });

    it("refuses a negative amount and a currency other than USD", async () => {
      await expect(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.insert(aiUsage).values({ ...record("u-neg", "ws-a"), costMicroUsd: -1 }),
        ),
      ).rejects.toThrow();
      await expect(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.insert(aiUsage).values({ ...record("u-eur", "ws-a"), currency: "EUR" }),
        ),
      ).rejects.toThrow();
    });

    // drizzle wraps the driver error; the cause carries Postgres' code 42501 (insufficient privilege).
    const refusedByGrant = async (run: Promise<unknown>) => {
      const error = await run.then(
        () => null,
        (e: unknown) => e,
      );
      expect((error as { cause?: { code?: string } } | null)?.cause?.code).toBe("42501");
    };

    it("refuses an update and a delete, even of its own workspace's record", async () => {
      await refusedByGrant(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.update(aiUsage).set({ costMicroUsd: 0 }).where(eq(aiUsage.id, "u-a")),
        ),
      );
      await refusedByGrant(
        inWorkspace(t.app, "ws-a", (tx) => tx.delete(aiUsage).where(eq(aiUsage.id, "u-a"))),
      );
      const kept = await t.admin.select().from(aiUsage).where(eq(aiUsage.id, "u-a"));
      expect(kept.map((r) => r.costMicroUsd)).toEqual([14_000]);
    });

    it("has row security on and only the owner and the app role as grantees", async () => {
      const on = await t.admin.execute<{ relrowsecurity: boolean }>(
        sql`select relrowsecurity from pg_class where relname = 'ai_usage'`,
      );
      expect([...on].map((r) => r.relrowsecurity)).toEqual([true]);
      const grants = await t.admin.execute<{ grantee: string; privilege_type: string }>(
        sql`select grantee, privilege_type from information_schema.role_table_grants
            where table_name = 'ai_usage' and table_schema = 'public'
              and grantee <> current_user`,
      );
      const rows = [...grants];
      expect([...new Set(rows.map((r) => r.grantee))]).toEqual(["orivilo_app"]);
      expect(rows.map((r) => r.privilege_type).sort()).toEqual(["INSERT", "SELECT"]);
    });

    it("is removed with its workspace, by the cascade, when the app role deletes the workspace", async () => {
      await t.admin.insert(organization).values({
        id: "ws-c",
        name: "C",
        slug: "c",
        createdAt: new Date(),
      });
      await t.admin.insert(aiUsage).values(record("u-c", "ws-c"));
      // orivilo_app holds DELETE on the auth tables (migration 0001), not on ai_usage.
      await t.app.delete(organization).where(eq(organization.id, "ws-c"));
      const left = await t.admin.select().from(aiUsage).where(eq(aiUsage.workspaceId, "ws-c"));
      expect(left).toEqual([]);
    });
  });
  // ORV-281 rows 9, 13 and 17: what a person told ORIVILO about their business is workspace data.
  // The app role adds and reads the rows of the workspace it is scoped to, and can neither change
  // nor delete one; the database holds the same bounds as the engine's intake check.
  describe("business_intake", () => {
    const answers = (id: string, workspaceId: string, projectId: string) => ({
      id,
      workspaceId,
      projectId,
      version: "intake-1",
      idea: "ร้านกาแฟคั่วเอง",
      createdBy: "u-1",
    });

    beforeAll(async () => {
      await t.admin
        .insert(businessIntake)
        .values([answers("bi-a", "ws-a", "p-a"), answers("bi-b", "ws-b", "p-b")]);
    });

    // drizzle wraps the driver error; the cause carries Postgres' error code.
    const failsWithCode = async (run: Promise<unknown>, code: string) => {
      const error = await run.then(
        () => null,
        (e: unknown) => e,
      );
      expect((error as { cause?: { code?: string } } | null)?.cause?.code).toBe(code);
    };

    it("shows a scoped transaction only its own workspace's rows", async () => {
      const rows = await inWorkspace(t.app, "ws-a", (tx) => tx.select().from(businessIntake));
      expect(rows.map((r) => r.id)).toEqual(["bi-a"]);
      const other = await inWorkspace(t.app, "ws-a", (tx) =>
        tx.select().from(businessIntake).where(eq(businessIntake.workspaceId, "ws-b")),
      );
      expect(other).toEqual([]);
      expect(await t.app.select().from(businessIntake)).toEqual([]);
    });

    it("inserts for the scoped workspace and refuses an insert for another", async () => {
      await inWorkspace(t.app, "ws-a", (tx) =>
        tx.insert(businessIntake).values({ ...answers("bi-a2", "ws-a", "p-a"), website: null }),
      );
      await expect(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.insert(businessIntake).values(answers("bi-x", "ws-b", "p-b")),
        ),
      ).rejects.toThrow();
    });

    it("refuses an intake whose project sits in another workspace", async () => {
      // The owner role skips row security, so only the composite foreign key can refuse this.
      await failsWithCode(
        t.admin.insert(businessIntake).values(answers("bi-cross", "ws-a", "p-b")),
        "23503",
      );
    });

    it.each([
      ["a version other than intake-1", { version: "intake-2" }],
      ["an empty idea", { idea: "" }],
      ["an idea past 2,000 characters", { idea: "ก".repeat(2001) }],
      ["an empty industry", { industry: "" }],
      ["an industry past 2,000 characters", { industry: "x".repeat(2001) }],
      ["a customers answer past 2,000 characters", { customers: "x".repeat(2001) }],
      ["a problem past 2,000 characters", { problem: "x".repeat(2001) }],
      ["a competitors answer past 2,000 characters", { competitors: "x".repeat(2001) }],
      ["a value answer past 2,000 characters", { value: "x".repeat(2001) }],
      ["an empty website", { website: "" }],
      ["a website past 2,048 characters", { website: "https://a.example/" + "x".repeat(2031) }],
    ])("refuses %s", async (_, change) => {
      await failsWithCode(
        t.admin.insert(businessIntake).values({ ...answers("bi-bad", "ws-a", "p-a"), ...change }),
        "23514",
      );
    });

    it("keeps an idea of 2,000 characters and a website of 2,048", async () => {
      await t.admin.insert(businessIntake).values({
        ...answers("bi-max", "ws-a", "p-a"),
        idea: "ก".repeat(2000),
        website: "https://a.example/" + "x".repeat(2030),
      });
      const [row] = await t.admin
        .select()
        .from(businessIntake)
        .where(eq(businessIntake.id, "bi-max"));
      expect([row?.idea.length, row?.website?.length]).toEqual([2000, 2048]);
    });

    it("refuses a project name of no characters or of more than 120", async () => {
      await failsWithCode(
        t.admin.insert(project).values({ id: "p-empty", workspaceId: "ws-a", name: "" }),
        "23514",
      );
      await failsWithCode(
        t.admin
          .insert(project)
          .values({ id: "p-long", workspaceId: "ws-a", name: "ก".repeat(121) }),
        "23514",
      );
      await t.admin
        .insert(project)
        .values({ id: "p-120", workspaceId: "ws-a", name: "ก".repeat(120) });
    });

    it("business rows never change: refuses an update and a delete, even in its own workspace", async () => {
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.update(businessIntake).set({ idea: "changed" }).where(eq(businessIntake.id, "bi-a")),
        ),
        "42501",
      );
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.delete(businessIntake).where(eq(businessIntake.id, "bi-a")),
        ),
        "42501",
      );
      const kept = await t.admin.select().from(businessIntake).where(eq(businessIntake.id, "bi-a"));
      expect(kept.map((r) => r.idea)).toEqual(["ร้านกาแฟคั่วเอง"]);
    });

    it("has row security on and only the owner and the app role as grantees", async () => {
      const on = await t.admin.execute<{ relrowsecurity: boolean }>(
        sql`select relrowsecurity from pg_class where relname = 'business_intake'`,
      );
      expect([...on].map((r) => r.relrowsecurity)).toEqual([true]);
      const grants = await t.admin.execute<{ grantee: string; privilege_type: string }>(
        sql`select grantee, privilege_type from information_schema.role_table_grants
            where table_name = 'business_intake' and table_schema = 'public'
              and grantee <> current_user`,
      );
      const rows = [...grants];
      expect([...new Set(rows.map((r) => r.grantee))]).toEqual(["orivilo_app"]);
      expect(rows.map((r) => r.privilege_type).sort()).toEqual(["INSERT", "SELECT"]);
    });

    it("goes away with its project, by the cascade", async () => {
      await t.admin.insert(project).values({ id: "p-d", workspaceId: "ws-a", name: "D project" });
      await t.admin.insert(businessIntake).values(answers("bi-d", "ws-a", "p-d"));
      await t.admin.delete(project).where(eq(project.id, "p-d"));
      expect(
        await t.admin.select().from(businessIntake).where(eq(businessIntake.id, "bi-d")),
      ).toEqual([]);
    });
  });
  // ORV-283 (tech notes section 5.2, T9 and T10): the saved reading of an intake is workspace data.
  // The app role adds and reads the rows of its workspace and can neither change nor delete one;
  // the database holds the record's shape and the one reading per intake and job.
  describe("business_reading", () => {
    const base = (id: string, workspaceId: string, intakeId: string) => ({
      id,
      workspaceId,
      intakeId,
      job: "business-read",
      method: "rule-based",
      reason: "ai-failed",
      createdBy: "u-1",
    });
    const model = {
      method: "model",
      reason: null,
      modelId: "test/model",
      adapterId: "business-read",
      adapterVersion: "1",
      promptVersion: "business-prompt-1",
    };
    const intake = (id: string, workspaceId: string, projectId: string) => ({
      id,
      workspaceId,
      projectId,
      version: "intake-1",
      idea: "ร้านกาแฟคั่วเอง",
      createdBy: "u-1",
    });

    beforeAll(async () => {
      await t.admin
        .insert(businessIntake)
        .values([
          intake("br-i-a", "ws-a", "p-a"),
          intake("br-i-a2", "ws-a", "p-a"),
          intake("br-i-a3", "ws-a", "p-a"),
          intake("br-i-b", "ws-b", "p-b"),
        ]);
      await t.admin
        .insert(businessReading)
        .values([base("br-a", "ws-a", "br-i-a"), base("br-b", "ws-b", "br-i-b")]);
    });

    const failsWithCode = async (run: Promise<unknown>, code: string) => {
      const error = await run.then(
        () => null,
        (e: unknown) => e,
      );
      expect((error as { cause?: { code?: string } } | null)?.cause?.code).toBe(code);
    };

    it("is a tenant table with row security and the workspace policy (T9)", () => {
      expect(TENANT_TABLES).toContain("business_reading");
    });

    it("shows a scoped transaction only its own workspace's rows (T9)", async () => {
      const rows = await inWorkspace(t.app, "ws-a", (tx) => tx.select().from(businessReading));
      expect(rows.map((r) => r.id)).toEqual(["br-a"]);
      expect(await t.app.select().from(businessReading)).toEqual([]);
    });

    it("inserts for the scoped workspace and refuses an insert for another (T9)", async () => {
      await inWorkspace(t.app, "ws-a", (tx) =>
        tx.insert(businessReading).values({ ...base("br-a2", "ws-a", "br-i-a2"), ...model }),
      );
      // Another job, so that the one-per-job rule cannot be what refuses it: only the policy can.
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx
            .insert(businessReading)
            .values({ ...base("br-x", "ws-b", "br-i-b"), job: "other-job" }),
        ),
        "42501",
      );
    });

    it("refuses a reading whose intake sits in another workspace (T9)", async () => {
      // The owner role skips row security, so only the composite foreign key can refuse this.
      await failsWithCode(
        t.admin
          .insert(businessReading)
          .values({ ...base("br-cross", "ws-a", "br-i-b"), job: "cross-job" }),
        "23503",
      );
    });

    it("keeps one reading per intake and job (T40)", async () => {
      await failsWithCode(
        t.admin.insert(businessReading).values(base("br-twice", "ws-a", "br-i-a")),
        "23505",
      );
      // Another job on the same intake is another row.
      await t.admin
        .insert(businessReading)
        .values({ ...base("br-job", "ws-a", "br-i-a"), job: "other-job" });
    });

    it.each([
      ["an empty job", { job: "" }],
      ["a job past 40 characters", { job: "j".repeat(41) }],
      ["a method outside the list", { method: "guess" }],
      ["a reason outside the list", { reason: "ai-tired" }],
      ["a model record with a reason", { ...model, reason: "ai-failed" }],
      ["a model record with no model id", { ...model, modelId: null }],
      ["a model record with no adapter id", { ...model, adapterId: null }],
      ["a model record with no adapter version", { ...model, adapterVersion: null }],
      ["a model record with no prompt version", { ...model, promptVersion: null }],
      ["an empty model id", { ...model, modelId: "" }],
      ["a model id past 200 characters", { ...model, modelId: "m".repeat(201) }],
      ["an adapter id past 40 characters", { ...model, adapterId: "a".repeat(41) }],
      ["an empty adapter id", { ...model, adapterId: "" }],
      ["an adapter version past 40 characters", { ...model, adapterVersion: "v".repeat(41) }],
      ["an empty adapter version", { ...model, adapterVersion: "" }],
      ["a prompt version past 40 characters", { ...model, promptVersion: "p".repeat(41) }],
      ["an empty prompt version", { ...model, promptVersion: "" }],
      [
        "a rule-based record that has the model's columns and no reason",
        { ...model, method: "rule-based" },
      ],
      ["a rule-based record with evidence", { evidence: [{ id: "x" }] }],
    ])("refuses %s (T9)", async (_, change) => {
      await failsWithCode(
        t.admin.insert(businessReading).values({ ...base("br-bad", "ws-a", "br-i-a3"), ...change }),
        "23514",
      );
    });

    // ORV-287 rows 10 to 13 (orv287-shape-1): the check holds what the app writes and nothing
    // else. Every refusal is the check violation on `business_reading_shape`, never another error.
    const failsOnShape = async (run: Promise<unknown>) => {
      const error = await run.then(
        () => null,
        (e: unknown) => e,
      );
      const cause = (error as { cause?: { code?: string; constraint_name?: string } } | null)
        ?.cause;
      expect([cause?.code, cause?.constraint_name]).toEqual(["23514", "business_reading_shape"]);
    };

    it("refuses a rule-based record with no reason (T9)", async () => {
      await failsOnShape(
        t.admin
          .insert(businessReading)
          .values({ ...base("br-shape-1", "ws-a", "br-i-a3"), reason: null }),
      );
    });

    it.each([
      ["model id", { modelId: "m" }],
      ["adapter id", { adapterId: "a" }],
      ["adapter version", { adapterVersion: "1" }],
      ["prompt version", { promptVersion: "p" }],
    ])("refuses a rule-based record that holds only its %s (T9)", async (_, change) => {
      await failsOnShape(
        t.admin
          .insert(businessReading)
          .values({ ...base("br-shape-2", "ws-a", "br-i-a3"), ...change }),
      );
    });

    it.each([
      ["an object", { x: 1 }],
      ["a string", "text"],
      ["a number", 1],
    ])("refuses a model record whose evidence is %s (T9)", async (_, evidence) => {
      await failsOnShape(
        t.admin
          .insert(businessReading)
          .values({ ...base("br-shape-3", "ws-a", "br-i-a3"), ...model, evidence }),
      );
    });

    const items = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `x${i}` }));

    it("refuses evidence past 200 items (T9)", async () => {
      await failsOnShape(
        t.admin.insert(businessReading).values({
          ...base("br-shape-4", "ws-a", "br-i-a3"),
          ...model,
          job: "evidence-201",
          evidence: items(201),
        }),
      );
    });

    it("keeps evidence of 200 items (T9)", async () => {
      await t.admin.insert(businessReading).values({
        ...base("br-shape-5", "ws-a", "br-i-a3"),
        ...model,
        job: "evidence-200",
        evidence: items(200),
      });
      const [row] = await t.admin
        .select()
        .from(businessReading)
        .where(eq(businessReading.id, "br-shape-5"));
      expect(row?.evidence).toEqual(items(200));
    });

    it.each(["ai-not-configured", "ai-failed", "ai-rate-limited", "ai-spend-cap"])(
      "keeps a rule-based record with the reason %s (T9)",
      async (reason) => {
        await t.admin
          .insert(businessReading)
          .values({ ...base(`br-${reason}`, "ws-a", "br-i-a2"), job: `reason-${reason}`, reason });
        const [row] = await t.admin
          .select()
          .from(businessReading)
          .where(eq(businessReading.id, `br-${reason}`));
        expect(row?.reason).toBe(reason);
      },
    );

    it("keeps a model record at the longest bounds and the evidence as it was written (T9)", async () => {
      const evidence = [{ id: "x", text: "ก".repeat(3) }];
      await t.admin.insert(businessReading).values({
        ...base("br-max", "ws-a", "br-i-a3"),
        ...model,
        modelId: "m".repeat(200),
        adapterId: "a".repeat(40),
        adapterVersion: "v".repeat(40),
        promptVersion: "p".repeat(40),
        evidence,
      });
      const [row] = await t.admin
        .select()
        .from(businessReading)
        .where(eq(businessReading.id, "br-max"));
      expect([row?.modelId?.length, row?.evidence]).toEqual([200, evidence]);
    });

    it("gives a rule-based record an empty evidence list by default (T9)", async () => {
      const [row] = await t.admin
        .select()
        .from(businessReading)
        .where(eq(businessReading.id, "br-a"));
      expect(row?.evidence).toEqual([]);
    });

    it("business rows never change: refuses an update and a delete, even in its own workspace (T10)", async () => {
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx
            .update(businessReading)
            .set({ reason: "ai-not-configured" })
            .where(eq(businessReading.id, "br-a")),
        ),
        "42501",
      );
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.delete(businessReading).where(eq(businessReading.id, "br-a")),
        ),
        "42501",
      );
      const kept = await t.admin
        .select()
        .from(businessReading)
        .where(eq(businessReading.id, "br-a"));
      expect(kept.map((r) => r.reason)).toEqual(["ai-failed"]);
    });

    it("has row security on and only the owner and the app role as grantees (T9, T10)", async () => {
      const on = await t.admin.execute<{ relrowsecurity: boolean }>(
        sql`select relrowsecurity from pg_class where relname = 'business_reading'`,
      );
      expect([...on].map((r) => r.relrowsecurity)).toEqual([true]);
      const grants = await t.admin.execute<{ grantee: string; privilege_type: string }>(
        sql`select grantee, privilege_type from information_schema.role_table_grants
            where table_name = 'business_reading' and table_schema = 'public'
              and grantee <> current_user`,
      );
      const rows = [...grants];
      expect([...new Set(rows.map((r) => r.grantee))]).toEqual(["orivilo_app"]);
      expect(rows.map((r) => r.privilege_type).sort()).toEqual(["INSERT", "SELECT"]);
    });

    it("goes away with its intake, by the cascade (T9)", async () => {
      await t.admin.insert(project).values({ id: "p-r", workspaceId: "ws-a", name: "R project" });
      await t.admin.insert(businessIntake).values(intake("br-i-r", "ws-a", "p-r"));
      await t.admin.insert(businessReading).values(base("br-r", "ws-a", "br-i-r"));
      await t.admin.delete(project).where(eq(project.id, "p-r"));
      expect(
        await t.admin.select().from(businessReading).where(eq(businessReading.id, "br-r")),
      ).toEqual([]);
    });
  });
  // ORV-285 (tech notes section 4.1, T5 and T6): the choice of a positioning statement is workspace
  // data, insert only. The database holds the row's shape and the one agreed choice per intake.
  describe("business_positioning_choice", () => {
    const intake = (id: string, workspaceId: string, projectId: string) => ({
      id,
      workspaceId,
      projectId,
      version: "intake-1",
      idea: "ร้านกาแฟคั่วเอง",
      createdBy: "u-1",
    });
    const written = (id: string, workspaceId: string, intakeId: string) => ({
      id,
      workspaceId,
      intakeId,
      kind: "written",
      statement: "กาแฟคั่วสดที่ส่งถึงออฟฟิศทุกเช้า",
      createdBy: "u-1",
    });
    const skipped = (id: string, workspaceId: string, intakeId: string) => ({
      id,
      workspaceId,
      intakeId,
      kind: "skipped",
      createdBy: "u-1",
    });

    beforeAll(async () => {
      await t.admin
        .insert(businessIntake)
        .values([
          intake("pc-i-a", "ws-a", "p-a"),
          intake("pc-i-a2", "ws-a", "p-a"),
          intake("pc-i-a3", "ws-a", "p-a"),
          intake("pc-i-b", "ws-b", "p-b"),
        ]);
      await t.admin
        .insert(businessPositioningChoice)
        .values([written("pc-a", "ws-a", "pc-i-a"), written("pc-b", "ws-b", "pc-i-b")]);
      // A picked or edited row names a draft of its own intake (ORV-292, the three-column key).
      await t.admin.insert(businessDraft).values({
        id: "d-1",
        workspaceId: "ws-a",
        intakeId: "pc-i-a2",
        job: "positioning-draft",
        modelId: "test/model",
        adapterId: "positioning-draft",
        adapterVersion: "1",
        promptVersion: "positioning-prompt-1",
        options: [{}, {}],
        createdBy: "u-1",
      });
    });

    const failsWithCode = async (run: Promise<unknown>, code: string) => {
      const error = await run.then(
        () => null,
        (e: unknown) => e,
      );
      expect((error as { cause?: { code?: string } } | null)?.cause?.code).toBe(code);
    };

    it("is a tenant table, and a scoped transaction sees only its own workspace's rows (T5)", async () => {
      expect(TENANT_TABLES).toContain("business_positioning_choice");
      const rows = await inWorkspace(t.app, "ws-a", (tx) =>
        tx.select().from(businessPositioningChoice),
      );
      expect(rows.map((r) => r.id)).toEqual(["pc-a"]);
      expect(await t.app.select().from(businessPositioningChoice)).toEqual([]);
    });

    it("inserts for the scoped workspace and refuses an insert for another (T5)", async () => {
      await inWorkspace(t.app, "ws-a", (tx) =>
        tx.insert(businessPositioningChoice).values(skipped("pc-a-skip", "ws-a", "pc-i-a2")),
      );
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.insert(businessPositioningChoice).values(skipped("pc-x", "ws-b", "pc-i-b")),
        ),
        "42501",
      );
    });

    it("refuses a choice whose intake sits in another workspace (T5)", async () => {
      // The owner role skips row security, so only the composite foreign key can refuse this.
      await failsWithCode(
        t.admin.insert(businessPositioningChoice).values(skipped("pc-cross", "ws-a", "pc-i-b")),
        "23503",
      );
    });

    it("keeps one agreed choice per intake: a second written fails, skips repeat (T6)", async () => {
      await failsWithCode(
        t.admin.insert(businessPositioningChoice).values(written("pc-twice", "ws-a", "pc-i-a")),
        "23505",
      );
      // A skipped row on an agreed intake is still not a second agreement: only the kind counts.
      await t.admin
        .insert(businessPositioningChoice)
        .values([
          skipped("pc-s1", "ws-a", "pc-i-a3"),
          skipped("pc-s2", "ws-a", "pc-i-a3"),
          written("pc-after-skips", "ws-a", "pc-i-a3"),
        ]);
      const rows = await t.admin
        .select()
        .from(businessPositioningChoice)
        .where(eq(businessPositioningChoice.intakeId, "pc-i-a3"));
      expect(rows.map((r) => r.kind).sort()).toEqual(["skipped", "skipped", "written"]);
    });

    it.each([
      ["a skip with a statement", { ...skipped("pc-bad", "ws-a", "pc-i-a2"), statement: "x" }],
      [
        "a written choice with no statement",
        { ...written("pc-bad", "ws-a", "pc-i-a2"), statement: null },
      ],
      [
        "a written choice with a draft id",
        { ...written("pc-bad", "ws-a", "pc-i-a2"), draftId: "d-1", option: 1 },
      ],
      [
        "a picked choice with no draft id",
        { ...written("pc-bad", "ws-a", "pc-i-a2"), kind: "picked", option: 1 },
      ],
      [
        "a picked choice with no option",
        { ...written("pc-bad", "ws-a", "pc-i-a2"), kind: "picked", draftId: "d-1" },
      ],
      [
        "an edited choice with neither",
        { ...written("pc-bad", "ws-a", "pc-i-a2"), kind: "edited" },
      ],
      ["a draft id without an option", { ...skipped("pc-bad", "ws-a", "pc-i-a2"), draftId: "d-1" }],
      ["a kind outside the list", { ...written("pc-bad", "ws-a", "pc-i-a2"), kind: "guessed" }],
      ["another kind outside the list", { ...written("pc-bad", "ws-a", "pc-i-a2"), kind: "other" }],
      ["an empty statement", { ...written("pc-bad", "ws-a", "pc-i-a2"), statement: "" }],
      [
        "a statement past 300 characters",
        { ...written("pc-bad", "ws-a", "pc-i-a2"), statement: "ก".repeat(301) },
      ],
      [
        "an option past 3",
        { ...written("pc-bad", "ws-a", "pc-i-a2"), kind: "picked", draftId: "d-1", option: 4 },
      ],
      [
        "an option of 0",
        { ...written("pc-bad", "ws-a", "pc-i-a2"), kind: "picked", draftId: "d-1", option: 0 },
      ],
    ])("refuses %s (T6)", async (_, row) => {
      await failsWithCode(t.admin.insert(businessPositioningChoice).values(row), "23514");
    });

    it("keeps a picked row of the right shape and a statement at 300 characters (T6)", async () => {
      await t.admin.insert(businessPositioningChoice).values({
        ...written("pc-picked", "ws-a", "pc-i-a2"),
        kind: "picked",
        draftId: "d-1",
        option: 3,
        statement: "ก".repeat(300),
      });
      const [row] = await t.admin
        .select()
        .from(businessPositioningChoice)
        .where(eq(businessPositioningChoice.id, "pc-picked"));
      expect([row?.kind, row?.option, row?.statement?.length]).toEqual(["picked", 3, 300]);
    });

    it("business rows never change: refuses an update and a delete, even in its own workspace (T5)", async () => {
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx
            .update(businessPositioningChoice)
            .set({ statement: "changed" })
            .where(eq(businessPositioningChoice.id, "pc-a")),
        ),
        "42501",
      );
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.delete(businessPositioningChoice).where(eq(businessPositioningChoice.id, "pc-a")),
        ),
        "42501",
      );
      const kept = await t.admin
        .select()
        .from(businessPositioningChoice)
        .where(eq(businessPositioningChoice.id, "pc-a"));
      expect(kept.map((r) => r.statement)).toEqual(["กาแฟคั่วสดที่ส่งถึงออฟฟิศทุกเช้า"]);
    });

    it("has row security on and only the owner and the app role as grantees (T5)", async () => {
      const on = await t.admin.execute<{ relrowsecurity: boolean }>(
        sql`select relrowsecurity from pg_class where relname = 'business_positioning_choice'`,
      );
      expect([...on].map((r) => r.relrowsecurity)).toEqual([true]);
      const policies = await t.admin.execute<{ policyname: string }>(
        sql`select policyname from pg_policies where tablename = 'business_positioning_choice'`,
      );
      expect([...policies].map((r) => r.policyname)).toEqual(["workspace_rows"]);
      const grants = await t.admin.execute<{ grantee: string; privilege_type: string }>(
        sql`select grantee, privilege_type from information_schema.role_table_grants
            where table_name = 'business_positioning_choice' and table_schema = 'public'
              and grantee <> current_user`,
      );
      const rows = [...grants];
      expect([...new Set(rows.map((r) => r.grantee))]).toEqual(["orivilo_app"]);
      expect(rows.map((r) => r.privilege_type).sort()).toEqual(["INSERT", "SELECT"]);
    });

    it("has the workspace index and the intake and time index (T5)", async () => {
      const found = await t.admin.execute<{ indexname: string }>(
        sql`select indexname from pg_indexes
            where tablename = 'business_positioning_choice' and indexname like '%idx'`,
      );
      expect([...found].map((r) => r.indexname).sort()).toEqual([
        "business_positioning_choice_intake_created_idx",
        "business_positioning_choice_workspaceId_idx",
      ]);
    });

    it("goes away with its intake, by the cascade (T5)", async () => {
      await t.admin.insert(project).values({ id: "p-pc", workspaceId: "ws-a", name: "PC project" });
      await t.admin.insert(businessIntake).values(intake("pc-i-r", "ws-a", "p-pc"));
      await t.admin.insert(businessPositioningChoice).values(written("pc-r", "ws-a", "pc-i-r"));
      await t.admin.delete(project).where(eq(project.id, "p-pc"));
      expect(
        await t.admin
          .select()
          .from(businessPositioningChoice)
          .where(eq(businessPositioningChoice.id, "pc-r")),
      ).toEqual([]);
    });
  });
  // ORV-291 (tech notes section 4.1, T9 and T10): what a person did on the four foundation nodes is
  // workspace data, insert only. The database holds the pairs, the payload shape, the text bounds
  // and the one entry per project, node and kind, so no direct call can pass a missed app check.
  describe("business_foundation_entry", () => {
    const entry = (
      id: string,
      workspaceId: string,
      projectId: string,
      node: string,
      kind: string,
      payload: unknown,
    ) => ({ id, workspaceId, projectId, node, kind, payload, createdBy: "u-1" });
    const given = (
      id: string,
      workspaceId: string,
      projectId: string,
      payload: unknown = { axes: { warm: 50 } },
    ) => entry(id, workspaceId, projectId, "identity-frame", "given", payload);
    const skipped = (id: string, workspaceId: string, projectId: string) =>
      entry(id, workspaceId, projectId, "identity-frame", "skipped", {});

    const failsWithCode = async (run: Promise<unknown>, code: string) => {
      const error = await run.then(
        () => null,
        (e: unknown) => e,
      );
      expect((error as { cause?: { code?: string } } | null)?.cause?.code).toBe(code);
    };
    // Each bad row is a project of its own, so one failure never masks another by the unique index.
    let n = 0;
    const freshProject = async () => {
      const id = `p-fe-${++n}`;
      await t.admin.insert(project).values({ id, workspaceId: "ws-a", name: `FE ${n}` });
      return id;
    };

    beforeAll(async () => {
      await t.admin
        .insert(businessFoundationEntry)
        .values([
          given("fe-a", "ws-a", "p-a", { axes: { warm: 75 }, person: "ใจดี" }),
          given("fe-b", "ws-b", "p-b", { axes: { warm: 25 } }),
        ]);
    });

    it("is a tenant table, and a scoped transaction sees only its own workspace's rows (T9)", async () => {
      expect(TENANT_TABLES).toContain("business_foundation_entry");
      const rows = await inWorkspace(t.app, "ws-a", (tx) =>
        tx.select().from(businessFoundationEntry),
      );
      expect(rows.map((r) => r.id)).toEqual(["fe-a"]);
      expect(await t.app.select().from(businessFoundationEntry)).toEqual([]);
    });

    it("inserts for the scoped workspace and refuses an insert for another (T9)", async () => {
      const mine = await freshProject();
      await inWorkspace(t.app, "ws-a", (tx) =>
        tx.insert(businessFoundationEntry).values(skipped("fe-own", "ws-a", mine)),
      );
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.insert(businessFoundationEntry).values(skipped("fe-x", "ws-b", "p-b")),
        ),
        "42501",
      );
    });

    it("refuses an entry whose project sits in another workspace (T10)", async () => {
      // The owner role skips row security, so only the composite foreign key can refuse this.
      await failsWithCode(
        t.admin.insert(businessFoundationEntry).values(skipped("fe-cross", "ws-a", "p-b")),
        "23503",
      );
    });

    it("rows never change: refuses an update and a delete, even in its own workspace (T9)", async () => {
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx
            .update(businessFoundationEntry)
            .set({ payload: {} })
            .where(eq(businessFoundationEntry.id, "fe-a")),
        ),
        "42501",
      );
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.delete(businessFoundationEntry).where(eq(businessFoundationEntry.id, "fe-a")),
        ),
        "42501",
      );
      const kept = await t.admin
        .select()
        .from(businessFoundationEntry)
        .where(eq(businessFoundationEntry.id, "fe-a"));
      expect(kept.map((r) => r.payload)).toEqual([{ axes: { warm: 75 }, person: "ใจดี" }]);
    });

    it("has row security on and only the owner and the app role as grantees (T9)", async () => {
      const on = await t.admin.execute<{ relrowsecurity: boolean }>(
        sql`select relrowsecurity from pg_class where relname = 'business_foundation_entry'`,
      );
      expect([...on].map((r) => r.relrowsecurity)).toEqual([true]);
      const policies = await t.admin.execute<{ policyname: string }>(
        sql`select policyname from pg_policies where tablename = 'business_foundation_entry'`,
      );
      expect([...policies].map((r) => r.policyname)).toEqual(["workspace_rows"]);
      const grants = await t.admin.execute<{ grantee: string; privilege_type: string }>(
        sql`select grantee, privilege_type from information_schema.role_table_grants
            where table_name = 'business_foundation_entry' and table_schema = 'public'
              and grantee <> current_user`,
      );
      const rows = [...grants];
      expect([...new Set(rows.map((r) => r.grantee))]).toEqual(["orivilo_app"]);
      expect(rows.map((r) => r.privilege_type).sort()).toEqual(["INSERT", "SELECT"]);
    });

    it("has the workspace index and the project and time index (T9)", async () => {
      const found = await t.admin.execute<{ indexname: string }>(
        sql`select indexname from pg_indexes
            where tablename = 'business_foundation_entry' and indexname like '%idx'`,
      );
      expect([...found].map((r) => r.indexname).sort()).toEqual([
        "business_foundation_entry_project_created_idx",
        "business_foundation_entry_workspaceId_idx",
      ]);
    });

    it("goes away with its project, by the cascade (T9)", async () => {
      const id = await freshProject();
      await t.admin.insert(businessFoundationEntry).values(skipped(`fe-r-${id}`, "ws-a", id));
      await t.admin.delete(project).where(eq(project.id, id));
      expect(
        await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id)),
      ).toEqual([]);
    });

    it("holds exactly the eight columns of section 4.1, none for a model, adapter or prompt (T10)", async () => {
      const cols = await t.admin.execute<{ column_name: string }>(
        sql`select column_name from information_schema.columns
            where table_name = 'business_foundation_entry' and table_schema = 'public'`,
      );
      expect([...cols].map((c) => c.column_name).sort()).toEqual(
        [
          "created_at",
          "created_by",
          "id",
          "kind",
          "node",
          "payload",
          "project_id",
          "workspace_id",
        ].sort(),
      );
    });

    describe("one entry per kind (T10, the unique index)", () => {
      it("refuses a second skipped for one node", async () => {
        const id = await freshProject();
        await t.admin.insert(businessFoundationEntry).values(skipped(`${id}-3`, "ws-a", id));
        await failsWithCode(
          t.admin.insert(businessFoundationEntry).values(skipped(`${id}-4`, "ws-a", id)),
          "23505",
        );
      });

      it("takes a skipped, then a given, for one node, and the same kind on another project", async () => {
        const id = await freshProject();
        const other = await freshProject();
        await t.admin.insert(businessFoundationEntry).values([
          skipped(`${id}-s`, "ws-a", id),
          given(`${id}-g`, "ws-a", id),
          // The same node and kind on another project is no second of the first.
          given(`${other}-g`, "ws-a", other),
        ]);
        const rows = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id));
        expect(rows.map((r) => r.kind).sort()).toEqual(["given", "skipped"]);
      });

      it("counts the node: the same kind on a second node is not a second entry", async () => {
        const id = await freshProject();
        await t.admin
          .insert(businessFoundationEntry)
          .values([
            skipped(`${id}-i`, "ws-a", id),
            entry(`${id}-c`, "ws-a", id, "core-idea", "skipped", {}),
          ]);
        const rows = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id));
        expect(rows).toHaveLength(2);
      });
    });

    describe("one typography answer per project (T28, the unique index)", () => {
      it("refuses a second typography answer and keeps the first", async () => {
        const id = await freshProject();
        await t.admin
          .insert(businessFoundationEntry)
          .values(entry(`${id}-t1`, "ws-a", id, "typography", "answered", { scripts: "thai" }));
        await failsWithCode(
          t.admin
            .insert(businessFoundationEntry)
            .values(entry(`${id}-t2`, "ws-a", id, "typography", "answered", { scripts: "latin" })),
          "23505",
        );
        const rows = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id));
        expect(rows.map((r) => r.payload)).toEqual([{ scripts: "thai" }]);
      });

      it("counts the node: an answer on architecture and on typography are two entries", async () => {
        const id = await freshProject();
        await t.admin
          .insert(businessFoundationEntry)
          .values([
            entry(`${id}-a`, "ws-a", id, "architecture", "answered", { subBrands: false }),
            entry(`${id}-t`, "ws-a", id, "typography", "answered", { scripts: "thai-latin" }),
          ]);
        const rows = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id));
        expect(rows).toHaveLength(2);
      });
    });

    describe("one logo type answer per project (T37, the unique index)", () => {
      it("refuses a second logo type answer and keeps the first", async () => {
        const id = await freshProject();
        await t.admin
          .insert(businessFoundationEntry)
          .values(entry(`${id}-g1`, "ws-a", id, "logo-type", "answered", { appIcon: false }));
        await failsWithCode(
          t.admin
            .insert(businessFoundationEntry)
            .values(entry(`${id}-g2`, "ws-a", id, "logo-type", "answered", { appIcon: true })),
          "23505",
        );
        const rows = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id));
        expect(rows.map((r) => r.payload)).toEqual([{ appIcon: false }]);
      });

      it("counts the node: an answer on typography and on logo type are two entries", async () => {
        const id = await freshProject();
        await t.admin
          .insert(businessFoundationEntry)
          .values([
            entry(`${id}-t`, "ws-a", id, "typography", "answered", { scripts: "thai" }),
            entry(`${id}-g`, "ws-a", id, "logo-type", "answered", { appIcon: true }),
          ]);
        const rows = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id));
        expect(rows).toHaveLength(2);
      });
    });

    describe("foundation entry shape (T10)", () => {
      const six = [
        ["identity-frame", "given", { axes: { warm: 75 } }],
        ["identity-frame", "skipped", {}],
        ["architecture", "answered", { subBrands: false }],
        ["name", "given", { name: "ORIVILO" }],
        ["core-idea", "written", { statement: "Brands that stay alive" }],
        ["core-idea", "skipped", {}],
        ["competitive-frame", "lineup", { lineup: [{ name: "Brand A", hex: "#5B3FD9" }] }],
        ["typography", "answered", { scripts: "thai-latin" }],
        // ORV-298 PR 3 (T37): the one logo type pair is (logo-type, answered), both answers.
        ["logo-type", "answered", { appIcon: true }],
        ["logo-type", "answered", { appIcon: false }],
        // ORV-321 (tech notes section 3.2): the owner's colour, (color, own).
        ["color", "own", { hex: "#7A22C7" }],
      ] as const;

      it.each(six)("takes the pair %s and %s", async (node, kind, payload) => {
        const id = await freshProject();
        await t.admin
          .insert(businessFoundationEntry)
          .values(entry(`${id}-ok`, "ws-a", id, node, kind, payload));
        const rows = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id));
        expect(rows.map((r) => [r.node, r.kind])).toEqual([[node, kind]]);
      });

      it.each([
        ["name", "skipped", {}],
        ["name", "written", { name: "x" }],
        ["architecture", "given", { subBrands: true }],
        ["architecture", "skipped", {}],
        ["identity-frame", "written", {}],
        ["identity-frame", "answered", {}],
        ["core-idea", "given", { statement: "x" }],
        ["color", "given", {}],
        ["color", "skipped", {}],
        ["color", "lineup", { lineup: [{ name: "Brand A", hex: "#5B3FD9" }] }],
        ["competitive-frame", "skipped", {}],
        ["competitive-frame", "given", { lineup: [{ name: "Brand A", hex: "#5B3FD9" }] }],
        ["competitive-frame", "answered", { lineup: [{ name: "Brand A", hex: "#5B3FD9" }] }],
        ["identity-frame", "lineup", { lineup: [{ name: "Brand A", hex: "#5B3FD9" }] }],
        // ORV-298 PR 2 (T28): the one typography pair is (typography, answered).
        ["typography", "skipped", {}],
        ["typography", "given", { scripts: "thai" }],
        ["typography", "written", { scripts: "thai" }],
        ["typography", "lineup", { scripts: "thai" }],
        // ORV-298 PR 3 (T37): every other pair of logo-type, and a skip is never one.
        ["logo-type", "skipped", {}],
        ["logo-type", "given", { appIcon: true }],
        ["logo-type", "written", { appIcon: true }],
        ["logo-type", "lineup", { appIcon: true }],
        ["architecture", "answered-by-scripts", { scripts: "thai" }],
      ])("refuses the pair %s and %s (the pair check)", async (node, kind, payload) => {
        const id = await freshProject();
        await failsWithCode(
          t.admin
            .insert(businessFoundationEntry)
            .values(entry(`${id}-bad`, "ws-a", id, node, kind, payload)),
          "23514",
        );
      });

      it("refuses a skip with a payload (the payload shape, skipped half)", async () => {
        const id = await freshProject();
        await failsWithCode(
          t.admin
            .insert(businessFoundationEntry)
            .values(entry(`${id}-bad`, "ws-a", id, "identity-frame", "skipped", { axes: {} })),
          "23514",
        );
      });

      it("refuses an empty object on a given entry (the payload shape, other half)", async () => {
        const id = await freshProject();
        await failsWithCode(
          t.admin.insert(businessFoundationEntry).values(given(`${id}-bad`, "ws-a", id, {})),
          "23514",
        );
      });

      it.each([
        ["an array", []],
        ["an array of an object", [{ name: "x" }]],
        ["a string", "name"],
        ["a number", 5],
        ["a JSON null", sql`'null'::jsonb`],
      ])("refuses a payload that is %s (the payload shape, object half)", async (_, payload) => {
        const id = await freshProject();
        await failsWithCode(
          t.admin
            .insert(businessFoundationEntry)
            .values(entry(`${id}-bad`, "ws-a", id, "identity-frame", "given", payload)),
          "23514",
        );
      });

      // One row per key and per side of its bound: a missing "is a string" half or a moved bound
      // each leaves one of these passing.
      const TEXT = [
        ["person", "identity-frame", "given", 2000],
        ["never", "identity-frame", "given", 2000],
        ["remember", "core-idea", "written", 2000],
        ["name", "name", "given", 60],
        ["statement", "core-idea", "written", 300],
      ] as const;

      it.each(TEXT)("%s: keeps 1 and %i code points, in Thai", async (key, node, kind, max) => {
        const id = await freshProject();
        await t.admin
          .insert(businessFoundationEntry)
          .values([entry(`${id}-1`, "ws-a", id, node, kind, { [key]: "ก" })]);
        const other = await freshProject();
        await t.admin
          .insert(businessFoundationEntry)
          .values(entry(`${other}-m`, "ws-a", other, node, kind, { [key]: "ก".repeat(max) }));
        const [row] = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, other));
        expect(((row?.payload as Record<string, string>)[key] ?? "").length).toBe(max);
      });

      it.each(TEXT)(
        "%s: refuses an empty text and one of one past the bound",
        async (key, node, kind, max) => {
          for (const text of ["", "ก".repeat(max + 1)]) {
            const id = await freshProject();
            await failsWithCode(
              t.admin
                .insert(businessFoundationEntry)
                .values(entry(`${id}-bad`, "ws-a", id, node, kind, { [key]: text })),
              "23514",
            );
          }
        },
      );

      it.each(TEXT)("%s: refuses a value that is not a string", async (key, node, kind) => {
        for (const value of [5, true, null, ["x"], { a: "x" }]) {
          const id = await freshProject();
          await failsWithCode(
            t.admin
              .insert(businessFoundationEntry)
              .values(entry(`${id}-bad`, "ws-a", id, node, kind, { [key]: value })),
            "23514",
          );
        }
      });

      it("counts code points, not UTF-16 units: 60 astral characters keep, 61 do not (name)", async () => {
        const id = await freshProject();
        await t.admin
          .insert(businessFoundationEntry)
          .values(entry(`${id}-ok`, "ws-a", id, "name", "given", { name: "😀".repeat(60) }));
        const other = await freshProject();
        await failsWithCode(
          t.admin
            .insert(businessFoundationEntry)
            .values(
              entry(`${other}-bad`, "ws-a", other, "name", "given", { name: "😀".repeat(61) }),
            ),
          "23514",
        );
      });
    });

    // ORV-298 (tech notes sections 4 and 13, T16): the lineup of competitor colours. The app schema
    // holds the strict keys and the repeat rule; the table bounds the count, each name and each
    // colour, so no direct call passes a missed app check.
    describe("lineup entry shape (T16)", () => {
      const ok = { name: "Brand A", hex: "#5B3FD9" };
      const lineupRow = (id: string, payload: unknown) =>
        entry(`${id}-l`, "ws-a", id, "competitive-frame", "lineup", payload);
      const many = (n: number) =>
        Array.from({ length: n }, (_, i) => ({ name: `Brand ${i}`, hex: "#111111" }));

      it.each([
        ["one entry", [ok]],
        ["twenty entries", many(20)],
        ["a name of 60 Thai characters", [{ name: "ก".repeat(60), hex: "#111111" }]],
        ["a name of 60 astral characters", [{ name: "😀".repeat(60), hex: "#111111" }]],
        ["a name of one character", [{ name: "x", hex: "#111111" }]],
        ["a name with a line break inside", [{ name: "a\nb", hex: "#111111" }]],
        ["upper-case hex digits and letters", [{ name: "a", hex: "#0A9BFE" }]],
      ])("keeps %s", async (_label, lineup) => {
        const id = await freshProject();
        await t.admin.insert(businessFoundationEntry).values(lineupRow(id, { lineup }));
        const rows = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id));
        expect(rows).toHaveLength(1);
      });

      it.each([
        ["no entry", []],
        ["twenty-one entries", many(21)],
        ["a name of 61 Thai characters", [{ name: "ก".repeat(61), hex: "#111111" }]],
        ["a name of 61 astral characters", [{ name: "😀".repeat(61), hex: "#111111" }]],
        ["an empty name", [{ name: "", hex: "#111111" }]],
        ["a name that is no text", [{ name: 5, hex: "#111111" }]],
        ["a null name", [{ name: null, hex: "#111111" }]],
        ["no name", [{ hex: "#111111" }]],
        ["no hex", [{ name: "a" }]],
        ["a hex that is no text", [{ name: "a", hex: 5 }]],
        ["a null hex", [{ name: "a", hex: null }]],
        ["a lower-case hex", [{ name: "a", hex: "#5b3fd9" }]],
        ["a hex of five digits", [{ name: "a", hex: "#12345" }]],
        ["a hex of seven digits", [{ name: "a", hex: "#5B3FD9F" }]],
        ["a hex of three digits", [{ name: "a", hex: "#FFF" }]],
        ["a hex with no #", [{ name: "a", hex: "5B3FD9" }]],
        ["a hex with a letter past F", [{ name: "a", hex: "#GGGGGG" }]],
        ["a hex followed by text", [{ name: "a", hex: "#5B3FD9\nx" }]],
        ["a bad entry among good ones", [ok, { name: "b", hex: "red" }, ok]],
        ["an entry that is no object", [5]],
        ["an entry that is a list holding a good one", [[ok]]],
        ["a hex with text before it", [{ name: "a", hex: "x#5B3FD9" }]],
        ["an entry that is a text", ["x"]],
        ["an entry that is null", [null]],
        ["a list that is an object", { name: "a", hex: "#111111" }],
        ["a list that is a text", "Brand A"],
        ["a list that is null", null],
      ])("refuses %s (the lineup check)", async (_label, lineup) => {
        const id = await freshProject();
        await failsWithCode(
          t.admin.insert(businessFoundationEntry).values(lineupRow(id, { lineup })),
          "23514",
        );
      });

      it("refuses a lineup entry whose payload holds no lineup key", async () => {
        const id = await freshProject();
        await failsWithCode(
          t.admin.insert(businessFoundationEntry).values(lineupRow(id, { other: [ok] })),
          "23514",
        );
      });

      // ORV-321 (ADR 0023, F1): a lineup saved again is a new row, so the unique index leaves the
      // kind `lineup` out; every earlier row stays, none is changed.
      it("takes a second and a third lineup for one project and keeps every row", async () => {
        const id = await freshProject();
        const other = { name: "Brand B", hex: "#112233" };
        await t.admin.insert(businessFoundationEntry).values(lineupRow(id, { lineup: [ok] }));
        await t.admin
          .insert(businessFoundationEntry)
          .values(entry(`${id}-2`, "ws-a", id, "competitive-frame", "lineup", { lineup: [other] }));
        await t.admin
          .insert(businessFoundationEntry)
          .values(
            entry(`${id}-3`, "ws-a", id, "competitive-frame", "lineup", { lineup: [ok, other] }),
          );
        const rows = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id));
        expect(rows.map((r) => r.id).sort()).toEqual([`${id}-2`, `${id}-3`, `${id}-l`].sort());
      });

      it("still checks the form of every lineup row after the first", async () => {
        const id = await freshProject();
        await t.admin.insert(businessFoundationEntry).values(lineupRow(id, { lineup: [ok] }));
        await failsWithCode(
          t.admin.insert(businessFoundationEntry).values(
            entry(`${id}-2`, "ws-a", id, "competitive-frame", "lineup", {
              lineup: [{ name: "Brand B", hex: "#aabbcc" }],
            }),
          ),
          "23514",
        );
      });

      it("keeps the unique key for every kind but lineup, given, written and own: the index is partial on the kind", async () => {
        const found = await t.admin.execute<{ indexdef: string }>(
          sql`select indexdef from pg_indexes
              where tablename = 'business_foundation_entry'
                and indexname = 'business_foundation_entry_one_per_kind'`,
        );
        const defs = [...found].map((r) => r.indexdef);
        expect(defs).toHaveLength(1);
        expect(defs[0]).toMatch(/^CREATE UNIQUE INDEX /);
        expect(defs[0]).toContain("(project_id, node, kind)");
        expect(defs[0]).toMatch(
          /WHERE \(+kind <> ALL \(ARRAY\['lineup'::text, 'given'::text, 'written'::text, 'own'::text\]\)\)+$/,
        );
        // The key is an index, not a table constraint: a constraint cannot be partial.
        const constraints = await t.admin.execute<{ conname: string }>(
          sql`select conname from pg_constraint
              where conname = 'business_foundation_entry_one_per_kind'`,
        );
        expect([...constraints]).toEqual([]);
      });

      it("leaves the other nodes' payloads alone: a given entry takes no lineup check", async () => {
        const id = await freshProject();
        await t.admin
          .insert(businessFoundationEntry)
          .values(given(`${id}-g`, "ws-a", id, { axes: { warm: 50 } }));
      });
    });

    // ORV-321 (tech notes sections 3.2 and 10.1, row 19): the owner's own colour. The app schema
    // holds the upper-case form and the one key; the table holds both too, so no direct call passes a
    // missed app check, and one colour per project stays in the database (the unique index).
    // ORV-362 (ADR 0029): a name, a personality and a written core idea can be saved again, each as
    // a new row. The closed list is the pair check's pairs of kind `given` or `written`.
    describe("saved again (ADR 0029)", () => {
      it.each([
        ["identity-frame", "given", { axes: { warm: 50 } }, { axes: { warm: 75 } }],
        ["name", "given", { name: "ORIVILO" }, { name: "Orivilo Studio" }],
        ["core-idea", "written", { statement: "one" }, { statement: "two" }],
      ] as const)("stores a second %s and %s row and keeps the first", async (node, kind, a, b) => {
        const id = await freshProject();
        await inWorkspace(t.app, "ws-a", async (tx) => {
          await tx
            .insert(businessFoundationEntry)
            .values(entry(`${id}-1`, "ws-a", id, node, kind, a));
          await tx
            .insert(businessFoundationEntry)
            .values(entry(`${id}-2`, "ws-a", id, node, kind, b));
        });
        const rows = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id));
        expect(rows.map((r) => r.id).sort()).toEqual([`${id}-1`, `${id}-2`]);
      });
    });

    // ORV-321 (ADR 0023 Confirmation), narrowed by ADR 0029 and ORV-363: every other pair refuses a
    // second row with 23505, both skips included.
    describe("one row per pair of every other kind (the partial unique index)", () => {
      it.each([
        ["identity-frame", "skipped", {}],
        ["architecture", "answered", { subBrands: false }],
        ["core-idea", "skipped", {}],
        ["typography", "answered", { scripts: "thai-latin" }],
        ["logo-type", "answered", { appIcon: true }],
      ] as const)("refuses a second %s and %s row for one project", async (node, kind, payload) => {
        const id = await freshProject();
        await t.admin
          .insert(businessFoundationEntry)
          .values(entry(`${id}-1`, "ws-a", id, node, kind, payload));
        await failsWithCode(
          t.admin
            .insert(businessFoundationEntry)
            .values(entry(`${id}-2`, "ws-a", id, node, kind, payload)),
          "23505",
        );
        const rows = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id));
        expect(rows).toHaveLength(1);
      });

      it("leaves the app role SELECT and INSERT only: a changed lineup is a new row", async () => {
        const id = await freshProject();
        const lineup = (name: string) => ({ lineup: [{ name, hex: "#5B3FD9" }] });
        await inWorkspace(t.app, "ws-a", async (tx) => {
          await tx
            .insert(businessFoundationEntry)
            .values(entry(`${id}-1`, "ws-a", id, "competitive-frame", "lineup", lineup("A")));
          await tx
            .insert(businessFoundationEntry)
            .values(entry(`${id}-2`, "ws-a", id, "competitive-frame", "lineup", lineup("B")));
        });
        await failsWithCode(
          inWorkspace(t.app, "ws-a", (tx) =>
            tx
              .update(businessFoundationEntry)
              .set({ payload: lineup("C") })
              .where(eq(businessFoundationEntry.id, `${id}-2`)),
          ),
          "42501",
        );
        const rows = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id));
        expect(rows).toHaveLength(2);
      });
    });

    // ORV-376 tech notes section 5: the four parts of the brand words.
    describe("the brand words entries", () => {
      const nodes = ["verbal-vision", "verbal-values", "verbal-voice", "verbal-messages"];
      // As jsonb writes it, `{"x": "..."}` is 9 characters around the text.
      const sized = (length: number) => ({ x: "ก".repeat(length - 9) });
      const row = (id: string, node: string, kind: string, payload: unknown) =>
        entry(`${id}-${node}-${kind}`, "ws-a", id, node, kind, payload);

      it.each(nodes)("stores a second %s row and keeps the first", async (node) => {
        const id = await freshProject();
        await inWorkspace(t.app, "ws-a", async (tx) => {
          await tx
            .insert(businessFoundationEntry)
            .values(entry(`${id}-1`, "ws-a", id, node, "given", { a: 1 }));
          await tx
            .insert(businessFoundationEntry)
            .values(entry(`${id}-2`, "ws-a", id, node, "given", { a: 2 }));
        });
        const rows = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id));
        expect(rows).toHaveLength(2);
      });

      it.each(nodes)("holds at most 16,000 characters in a %s row", async (node) => {
        const id = await freshProject();
        await t.admin.insert(businessFoundationEntry).values(row(id, node, "given", sized(16000)));
        await failsWithCode(
          t.admin
            .insert(businessFoundationEntry)
            .values(entry(`${id}-over`, "ws-a", id, node, "given", sized(16001))),
          "23514",
        );
      });

      it("leaves the other nodes without that bound", async () => {
        const id = await freshProject();
        await t.admin
          .insert(businessFoundationEntry)
          .values(row(id, "identity-frame", "given", sized(16001)));
      });

      it.each([
        ["verbal-vision", "skipped", {}],
        ["verbal-values", "written", { a: 1 }],
        ["verbal", "given", { a: 1 }],
        ["verbal-slogan", "given", { a: 1 }],
      ])("refuses the pair (%s, %s)", async (node, kind, payload) => {
        const id = await freshProject();
        await failsWithCode(
          t.admin.insert(businessFoundationEntry).values(row(id, node, kind, payload)),
          "23514",
        );
      });
    });

    describe("own colour entry shape", () => {
      const ownRow = (id: string, payload: unknown) =>
        entry(`${id}-o`, "ws-a", id, "color", "own", payload);
      // ORV-363: a picked colour holds its name, its draft and what it rested on, all three or none.
      const pick = {
        hex: "#2F6B4F",
        name: "Tea green",
        draft: { id: "d", option: 1, as: "picked" },
        on: { positioning: null, personality: null, coreIdea: null },
      };
      const without = (key: string) =>
        Object.fromEntries(Object.entries(pick).filter(([k]) => k !== key));

      it("keeps a picked colour: hex, name, draft and on (ORV-363)", async () => {
        const id = await freshProject();
        await t.admin.insert(businessFoundationEntry).values(ownRow(id, pick));
        const [row] = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id));
        expect(row?.payload).toEqual(pick);
      });

      it.each([
        ["a pick with no name", without("name")],
        ["a pick with no draft", without("draft")],
        ["a pick with no on", without("on")],
        ["a name alone beside the hex", { hex: "#2F6B4F", name: "Tea green" }],
        ["a draft alone beside the hex", { hex: "#2F6B4F", draft: pick.draft }],
        ["an on alone beside the hex", { hex: "#2F6B4F", on: pick.on }],
        ["a pick with another key", { ...pick, note: "x" }],
        ["a pick with a lower-case hex", { ...pick, hex: "#2f6b4f" }],
        ["a pick with no hex", without("hex")],
        ["a pick with a name of 61", { ...pick, name: "n".repeat(61) }],
      ])("refuses %s (ORV-363)", async (_label, payload) => {
        const id = await freshProject();
        await failsWithCode(
          t.admin.insert(businessFoundationEntry).values(ownRow(id, payload)),
          "23514",
        );
      });

      it("keeps #7A22C7, and every upper-case digit and letter of the form", async () => {
        for (const hex of ["#7A22C7", "#000000", "#FFFFFF", "#0A9BFE"]) {
          const id = await freshProject();
          await t.admin.insert(businessFoundationEntry).values(ownRow(id, { hex }));
          const rows = await t.admin
            .select()
            .from(businessFoundationEntry)
            .where(eq(businessFoundationEntry.projectId, id));
          expect(rows.map((r) => r.payload)).toEqual([{ hex }]);
        }
      });

      // The closed list of forms the hex check refuses: no hash, lower case (whole and mixed), a
      // line break after it, short and long, a rider, a second key, a number, a boolean, a list, an
      // object, a JSON null, and no hex key at all.
      it.each([
        ["a hex with no hash", { hex: "7A22C7" }],
        ["a lower-case hex", { hex: "#7a22c7" }],
        ["a mixed-case hex", { hex: "#7A22c7" }],
        ["a hex with a line break after it", { hex: "#7A22C7\n" }],
        ["a hex with a line break before it", { hex: "\n#7A22C7" }],
        ["a hex of three digits", { hex: "#FFF" }],
        ["a hex of eight digits", { hex: "#7A22C7FF" }],
        ["a hex with a style rider", { hex: "#7A22C7;background:url(x)" }],
        ["a hex that is not a hex digit", { hex: "#7A22G7" }],
        ["a payload with a second key", { hex: "#7A22C7", note: "x" }],
        ["a payload with a second key that is empty", { hex: "#7A22C7", note: null }],
        ["a hex that is a number", { hex: 7938759 }],
        ["a hex that is a boolean", { hex: true }],
        ["a hex that is a list", { hex: ["#7A22C7"] }],
        ["a hex that is an object", { hex: { value: "#7A22C7" } }],
        ["a hex that is a JSON null", { hex: null }],
        ["a payload holding no hex", { colour: "#7A22C7" }],
      ])("refuses %s (the hex check)", async (_label, payload) => {
        const id = await freshProject();
        await failsWithCode(
          t.admin.insert(businessFoundationEntry).values(ownRow(id, payload)),
          "23514",
        );
      });

      it("refuses an own entry with an empty payload (the payload shape)", async () => {
        const id = await freshProject();
        await failsWithCode(
          t.admin.insert(businessFoundationEntry).values(ownRow(id, {})),
          "23514",
        );
      });

      // ORV-363 (tech notes section 6): a colour can be chosen again, as a new row.
      it("stores a second own colour for one project and keeps the first (ORV-363)", async () => {
        const id = await freshProject();
        await inWorkspace(t.app, "ws-a", async (tx) => {
          await tx.insert(businessFoundationEntry).values(ownRow(id, { hex: "#7A22C7" }));
          await tx
            .insert(businessFoundationEntry)
            .values(entry(`${id}-2`, "ws-a", id, "color", "own", pick));
        });
        const rows = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id));
        expect(rows.map((r) => r.id).sort()).toEqual([`${id}-2`, `${id}-o`]);
      });

      it("counts the node and kind: an own colour and a lineup are two entries of a project", async () => {
        const id = await freshProject();
        await t.admin.insert(businessFoundationEntry).values([
          ownRow(id, { hex: "#7A22C7" }),
          entry(`${id}-l`, "ws-a", id, "competitive-frame", "lineup", {
            lineup: [{ name: "Brand A", hex: "#5B3FD9" }],
          }),
        ]);
        const rows = await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, id));
        expect(rows).toHaveLength(2);
      });

      // The hex check alone, on a probe table that holds that check and nothing else, so the pair
      // check, the payload shape and the unique index cannot refuse a row in its place. Its text is
      // read from the catalog, so the probe judges the migration's check and not a copy of it.
      describe("the hex check stands alone", () => {
        const probe = async (kind: string, payload: unknown) => {
          const [found] = await t.admin.execute<{ def: string }>(
            sql`select pg_get_constraintdef(oid) as def from pg_constraint
                where conname = 'business_foundation_entry_own_hex'`,
          );
          const check = found?.def ?? "";
          expect(check).toMatch(/^CHECK /);
          const failed = await t.admin
            .transaction(async (tx) => {
              await tx.execute(
                sql`create temp table own_hex_probe (kind text not null, payload jsonb not null,
                    constraint own_hex ${sql.raw(check)}) on commit drop`,
              );
              await tx.execute(
                sql`insert into own_hex_probe values (${kind}, ${JSON.stringify(payload)}::jsonb)`,
              );
            })
            .then(
              () => null,
              (e: unknown) => (e as { cause?: { code?: string } }).cause?.code ?? "other",
            );
          return failed;
        };

        it("takes the colour and leaves every other kind alone", async () => {
          expect(await probe("own", { hex: "#7A22C7" })).toBeNull();
          expect(await probe("own", pick)).toBeNull();
          expect(await probe("given", { axes: {} })).toBeNull();
          expect(await probe("lineup", { lineup: [] })).toBeNull();
        });

        // A payload with no hex key makes the inner test null, which a check lets through: only
        // `is true` refuses it. A hex that is not a string is refused by the pattern, because the
        // text of a number, a boolean, a list and an object never starts with a hash.
        it.each([
          ["an empty payload", {}],
          ["a payload with no hex key", { colour: "#7A22C7" }],
          ["a hex that is a number", { hex: 7938759 }],
          ["a hex that is a boolean", { hex: true }],
          ["a hex that is a list", { hex: ["#7A22C7"] }],
          ["a hex that is an object", { hex: { value: "#7A22C7" } }],
          ["a hex that is a JSON null", { hex: null }],
          ["a second key", { hex: "#7A22C7", note: "x" }],
          ["no hash", { hex: "7A22C7" }],
          ["a pick with no name", without("name")],
          ["a pick with no draft", without("draft")],
          ["a pick with no on", without("on")],
          ["a pick with another key", { ...pick, note: "x" }],
        ])("refuses %s", async (_label, payload) => {
          expect(await probe("own", payload)).toBe("23514");
        });
      });

      it("leaves the other kinds' payloads alone: a given entry takes no hex check", async () => {
        const id = await freshProject();
        await t.admin
          .insert(businessFoundationEntry)
          .values(entry(`${id}-g`, "ws-a", id, "identity-frame", "given", { axes: { warm: 50 } }));
      });
    });
  });
  // ORV-285 tech notes section 4.2 (T31, ORV-292 B3): what a model drafted for the positioning of an
  // intake is workspace data, insert only, one row per intake and job. A choice that names a draft
  // can only name one of its own intake and workspace.
  describe("business_draft", () => {
    const intake = (id: string, workspaceId: string, projectId: string) => ({
      id,
      workspaceId,
      projectId,
      version: "intake-1",
      idea: "ร้านกาแฟคั่วเอง",
      createdBy: "u-1",
    });
    const draft = (id: string, workspaceId: string, intakeId: string) => ({
      id,
      workspaceId,
      intakeId,
      job: "positioning-draft",
      modelId: "anthropic/claude-sonnet-5.5",
      adapterId: "positioning-draft",
      adapterVersion: "1",
      promptVersion: "positioning-prompt-1",
      options: [
        { statement: "one", quotes: [] },
        { statement: "two", quotes: [] },
      ],
      createdBy: "u-1",
    });
    const picked = (id: string, intakeId: string, draftId: string) => ({
      id,
      workspaceId: "ws-a",
      intakeId,
      kind: "picked",
      statement: "one",
      draftId,
      option: 1,
      createdBy: "u-1",
    });

    beforeAll(async () => {
      await t.admin
        .insert(businessIntake)
        .values([
          intake("bd-i-a", "ws-a", "p-a"),
          intake("bd-i-a2", "ws-a", "p-a"),
          intake("bd-i-a3", "ws-a", "p-a"),
          intake("bd-i-br", "ws-a", "p-a"),
          intake("bd-i-b", "ws-b", "p-b"),
        ]);
      await t.admin
        .insert(businessDraft)
        .values([draft("bd-a", "ws-a", "bd-i-a"), draft("bd-b", "ws-b", "bd-i-b")]);
    });

    const failsWithCode = async (run: Promise<unknown>, code: string) => {
      const error = await run.then(
        () => null,
        (e: unknown) => e,
      );
      expect((error as { cause?: { code?: string } } | null)?.cause?.code).toBe(code);
    };

    it("is a tenant table, and a scoped transaction sees only its own workspace's rows (T31)", async () => {
      expect(TENANT_TABLES).toContain("business_draft");
      const rows = await inWorkspace(t.app, "ws-a", (tx) => tx.select().from(businessDraft));
      expect(rows.map((r) => r.id).filter((id) => id.startsWith("bd-"))).toEqual(["bd-a"]);
      expect(await t.app.select().from(businessDraft)).toEqual([]);
    });

    it("inserts for the scoped workspace and refuses an insert for another (T31)", async () => {
      await inWorkspace(t.app, "ws-a", (tx) =>
        tx.insert(businessDraft).values(draft("bd-a2", "ws-a", "bd-i-a2")),
      );
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.insert(businessDraft).values(draft("bd-x", "ws-b", "bd-i-b")),
        ),
        "42501",
      );
    });

    it("refuses a draft whose intake sits in another workspace (T31)", async () => {
      // The owner role skips row security, so only the composite foreign key can refuse this.
      await failsWithCode(
        t.admin
          .insert(businessDraft)
          .values({ ...draft("bd-cross", "ws-a", "bd-i-b"), job: "cross-draft" }),
        "23503",
      );
    });

    it("keeps one draft per intake and job (T31)", async () => {
      await failsWithCode(
        t.admin.insert(businessDraft).values(draft("bd-twice", "ws-a", "bd-i-a")),
        "23505",
      );
      // Another job on the same intake is not the same draft.
      await t.admin
        .insert(businessDraft)
        .values({ ...draft("bd-other-job", "ws-a", "bd-i-a"), job: "other-draft" });
    });

    // ORV-362 (tech notes section 4.1): the personality of a brand draft sits in `brand`, which a
    // brand draft holds and no other job does.
    const brandDraft = (id: string, brand: unknown) => ({
      ...draft(id, "ws-a", "bd-i-br"),
      job: "brand-draft",
      options: [{}, {}, {}],
      brand,
    });
    // As jsonb writes it, `{"x": "..."}` is 9 characters around the text.
    const sized = (length: number) => ({ x: "ก".repeat(length - 9) });

    it.each([
      ["a brand draft with no brand", "brand-draft", null],
      ["another job with a brand", "positioning-draft", {}],
      ["a list in place of the object", "brand-draft", []],
      ["a string in place of the object", "brand-draft", "brand"],
      ["a JSON null", "brand-draft", sql`'null'::jsonb`],
      ["a brand of 12,001 characters", "brand-draft", sized(12001)],
    ])("refuses %s (ORV-362)", async (_, job, brand) => {
      await failsWithCode(
        t.admin.insert(businessDraft).values({ ...brandDraft("bd-br-bad", brand), job }),
        "23514",
      );
    });

    it("keeps a brand draft of 12,000 characters, read by its own workspace only (ORV-362)", async () => {
      await inWorkspace(t.app, "ws-a", (tx) =>
        tx.insert(businessDraft).values(brandDraft("bd-br", sized(12000))),
      );
      const [row] = await t.admin.select().from(businessDraft).where(eq(businessDraft.id, "bd-br"));
      expect(row?.brand).toEqual(sized(12000));
      const other = await inWorkspace(t.app, "ws-b", (tx) =>
        tx.select().from(businessDraft).where(eq(businessDraft.id, "bd-br")),
      );
      expect(other).toEqual([]);
    });

    // ORV-363 (tech notes section 6): a colour draft holds what it rested on in `brand`.
    it.each([
      ["a colour draft with no brand", null],
      ["a colour draft whose brand is a list", []],
      ["a colour draft of 12,001 characters", sized(12001)],
    ])("refuses %s (ORV-363)", async (_, brand) => {
      await failsWithCode(
        t.admin
          .insert(businessDraft)
          .values({ ...brandDraft("bd-co-bad", brand), job: "color-draft" }),
        "23514",
      );
    });

    it("keeps a colour draft with its brand (ORV-363)", async () => {
      await inWorkspace(t.app, "ws-a", (tx) =>
        tx
          .insert(businessDraft)
          .values({ ...brandDraft("bd-co", { on: { positioning: "c" } }), job: "color-draft" }),
      );
      const [row] = await t.admin.select().from(businessDraft).where(eq(businessDraft.id, "bd-co"));
      expect(row?.job).toBe("color-draft");
    });

    it.each([
      ["no options", { options: [] }],
      ["one option", { options: [{ statement: "one", quotes: [] }] }],
      ["four options", { options: [{}, {}, {}, {}] }],
      ["an object in place of the list", { options: { statement: "one" } }],
      ["a string in place of the list", { options: "two options" }],
      ["an empty job", { job: "" }],
      ["a job past 40 characters", { job: "j".repeat(41) }],
      ["an empty model id", { modelId: "" }],
      ["a model id past 200 characters", { modelId: "m".repeat(201) }],
      ["an empty adapter id", { adapterId: "" }],
      ["an adapter id past 40 characters", { adapterId: "a".repeat(41) }],
      ["an empty adapter version", { adapterVersion: "" }],
      ["an adapter version past 40 characters", { adapterVersion: "v".repeat(41) }],
      ["an empty prompt version", { promptVersion: "" }],
      ["a prompt version past 40 characters", { promptVersion: "p".repeat(41) }],
    ])("refuses %s (T31)", async (_, change) => {
      await failsWithCode(
        t.admin.insert(businessDraft).values({ ...draft("bd-bad", "ws-a", "bd-i-a2"), ...change }),
        "23514",
      );
    });

    // ORV-376 tech notes section 5: the fourth draft job holds `brand` and one to four parts.
    const verbalDraft = (id: string, options: unknown, brand: unknown = { on: { a: id } }) => ({
      ...draft(id, "ws-a", "bd-i-br"),
      job: "verbal-draft",
      options,
      brand,
    });

    it.each([1, 2, 3, 4])("keeps a verbal draft of %i parts (ORV-376)", async (n) => {
      await inWorkspace(t.app, "ws-a", (tx) =>
        tx.insert(businessDraft).values(verbalDraft(`bd-vb-${n}`, Array(n).fill({}))),
      );
    });

    it.each([
      ["a verbal draft of no part", [], { on: {} }],
      ["a verbal draft of five parts", Array(5).fill({}), { on: {} }],
      ["a verbal draft whose parts are no list", { part: "vision" }, { on: {} }],
      ["a verbal draft with no brand", [{}], null],
      ["a verbal draft whose brand is a list", [{}], []],
      ["a verbal draft of a 12,001 character brand", [{}], sized(12001)],
    ])("refuses %s (ORV-376)", async (_, options, brand) => {
      await failsWithCode(
        t.admin.insert(businessDraft).values(verbalDraft("bd-vb-bad", options, brand)),
        "23514",
      );
    });

    it.each(["positioning-draft", "brand-draft", "color-draft"])(
      "keeps %s at two or three options (ORV-376)",
      async (job) => {
        const brand = job === "positioning-draft" ? null : { on: { a: job } };
        for (const n of [1, 4]) {
          await failsWithCode(
            t.admin.insert(businessDraft).values({
              ...draft("bd-n-bad", "ws-a", "bd-i-br"),
              job,
              brand,
              options: Array(n).fill({}),
            }),
            "23514",
          );
        }
      },
    );

    it("keeps two and three options and the longest names (T31)", async () => {
      await t.admin.insert(businessDraft).values({
        ...draft("bd-max", "ws-a", "bd-i-a3"),
        options: [{}, {}, {}],
        modelId: "m".repeat(200),
        adapterId: "a".repeat(40),
        adapterVersion: "v".repeat(40),
        promptVersion: "p".repeat(40),
      });
      const [row] = await t.admin
        .select()
        .from(businessDraft)
        .where(eq(businessDraft.id, "bd-max"));
      expect([row?.modelId.length, (row?.options as unknown[]).length]).toEqual([200, 3]);
    });

    it("lets a choice name a draft of its own intake, and refuses one of another intake or workspace (T31)", async () => {
      await t.admin.insert(businessPositioningChoice).values(picked("bd-c-ok", "bd-i-a", "bd-a"));
      // bd-a2 is a draft of bd-i-a2, not of bd-i-a3: only the three-column key can refuse this.
      await failsWithCode(
        t.admin.insert(businessPositioningChoice).values(picked("bd-c-intake", "bd-i-a3", "bd-a2")),
        "23503",
      );
      await failsWithCode(
        t.admin.insert(businessPositioningChoice).values(picked("bd-c-ws", "bd-i-a3", "bd-b")),
        "23503",
      );
      await failsWithCode(
        t.admin
          .insert(businessPositioningChoice)
          .values(picked("bd-c-unknown", "bd-i-a3", "no-such-draft")),
        "23503",
      );
    });

    it("a written or skipped choice needs no draft (T31)", async () => {
      await t.admin.insert(businessPositioningChoice).values({
        id: "bd-c-skip",
        workspaceId: "ws-a",
        intakeId: "bd-i-a3",
        kind: "skipped",
        createdBy: "u-1",
      });
      const rows = await t.admin
        .select()
        .from(businessPositioningChoice)
        .where(eq(businessPositioningChoice.id, "bd-c-skip"));
      expect(rows.map((r) => r.draftId)).toEqual([null]);
    });

    it("business rows never change: refuses an update and a delete, even in its own workspace (T31)", async () => {
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.update(businessDraft).set({ modelId: "changed" }).where(eq(businessDraft.id, "bd-a")),
        ),
        "42501",
      );
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.delete(businessDraft).where(eq(businessDraft.id, "bd-a")),
        ),
        "42501",
      );
      const kept = await t.admin.select().from(businessDraft).where(eq(businessDraft.id, "bd-a"));
      expect(kept.map((r) => r.modelId)).toEqual(["anthropic/claude-sonnet-5.5"]);
    });

    it("has row security on and only the owner and the app role as grantees (T31)", async () => {
      const on = await t.admin.execute<{ relrowsecurity: boolean }>(
        sql`select relrowsecurity from pg_class where relname = 'business_draft'`,
      );
      expect([...on].map((r) => r.relrowsecurity)).toEqual([true]);
      const policies = await t.admin.execute<{ policyname: string }>(
        sql`select policyname from pg_policies where tablename = 'business_draft'`,
      );
      expect([...policies].map((r) => r.policyname)).toEqual(["workspace_rows"]);
      const grants = await t.admin.execute<{ grantee: string; privilege_type: string }>(
        sql`select grantee, privilege_type from information_schema.role_table_grants
            where table_name = 'business_draft' and table_schema = 'public'
              and grantee <> current_user`,
      );
      const rows = [...grants];
      expect([...new Set(rows.map((r) => r.grantee))]).toEqual(["orivilo_app"]);
      expect(rows.map((r) => r.privilege_type).sort()).toEqual(["INSERT", "SELECT"]);
    });

    it("has the workspace index (T31)", async () => {
      const found = await t.admin.execute<{ indexname: string }>(
        sql`select indexname from pg_indexes
            where tablename = 'business_draft' and indexname like '%idx'`,
      );
      expect([...found].map((r) => r.indexname)).toEqual(["business_draft_workspaceId_idx"]);
    });

    it("goes away with its intake, by the cascade, and takes the choice that names it (T31)", async () => {
      await t.admin.insert(project).values({ id: "p-bd", workspaceId: "ws-a", name: "BD project" });
      await t.admin.insert(businessIntake).values(intake("bd-i-r", "ws-a", "p-bd"));
      await t.admin.insert(businessDraft).values(draft("bd-r", "ws-a", "bd-i-r"));
      await t.admin.delete(project).where(eq(project.id, "p-bd"));
      expect(
        await t.admin.select().from(businessDraft).where(eq(businessDraft.id, "bd-r")),
      ).toEqual([]);
    });
  });
  // ORV-339 tech notes section 4 (T18): the rounds, drafts and picks of logo drafts are workspace data,
  // insert only. Each constraint of the three tables is refused on its own below, by the owner role,
  // which skips row security, so only the constraint can refuse.
  describe("logo_round, logo_draft and logo_pick", () => {
    const FRAME = {
      status: "ready",
      logoType: "wordmark",
      name: "Kafe",
      coreIdea: { skipped: true },
    };
    const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
    const round = (id: string, workspaceId = "ws-a", projectId = "p-a") => ({
      id,
      workspaceId,
      projectId,
      createdBy: "u-1",
      job: "logo-image",
      modelId: "google/gemini-3.1-flash-image",
      adapterId: "openrouter-image",
      adapterVersion: "1",
      promptVersion: "logo-image-1",
      frame: FRAME as unknown,
      requested: 4,
      returned: 2,
      estimateMicroUsd: 134_400,
      reportedMicroUsd: 67_200 as number | null,
    });
    const draft = (id: string, roundId: string, variation: number, n: number) => ({
      id,
      workspaceId: "ws-a",
      projectId: "p-a",
      roundId,
      method: "ai-draft",
      labelKey: "business.logoMark.draftLabel",
      modelSource: "pinned-by-request",
      variation,
      storageKey: `ws-a/${uuid(n)}`,
      mediaType: "image/png",
      byteCount: 1000,
      sha256: "a".repeat(64),
      costMicroUsd: 33_600 as number | null,
    });
    const pick = (id: string, draftId: string, projectId = "p-a", workspaceId = "ws-a") => ({
      id,
      workspaceId,
      projectId,
      draftId,
      createdBy: "u-1",
    });
    const failsWithCode = async (run: Promise<unknown>, code: string) => {
      const error = await run.then(
        () => null,
        (e: unknown) => e,
      );
      expect((error as { cause?: { code?: string } } | null)?.cause?.code).toBe(code);
    };

    beforeAll(async () => {
      await t.admin
        .insert(project)
        .values([{ id: "p-a2", workspaceId: "ws-a", name: "A second project" }]);
      await t.admin.insert(logoRound).values([round("lr-a"), round("lr-b", "ws-b", "p-b")]);
      await t.admin.insert(logoDraft).values([
        draft("ld-a", "lr-a", 0, 1),
        {
          ...draft("ld-b", "lr-b", 0, 2),
          workspaceId: "ws-b",
          projectId: "p-b",
          storageKey: `ws-b/${uuid(2)}`,
        },
      ]);
    });

    it("are tenant tables with the one workspace policy (T18)", () => {
      for (const name of ["logo_round", "logo_draft", "logo_pick"]) {
        expect(TENANT_TABLES).toContain(name);
      }
    });

    it.each([
      ["a job other than logo-image", { job: "interpret" }],
      ["an empty model id", { modelId: "" }],
      ["a model id past 200 characters", { modelId: "m".repeat(201) }],
      ["an empty adapter id", { adapterId: "" }],
      ["an adapter id past 40 characters", { adapterId: "a".repeat(41) }],
      ["an empty adapter version", { adapterVersion: "" }],
      ["an adapter version past 40 characters", { adapterVersion: "v".repeat(41) }],
      ["an empty prompt version", { promptVersion: "" }],
      ["a prompt version past 40 characters", { promptVersion: "p".repeat(41) }],
      ["a frame that is a list", { frame: [FRAME] }],
      ["a frame that is a string", { frame: "ready" }],
      ["a waiting frame", { frame: { ...FRAME, status: "waiting" } }],
      ["a frame with no status", { frame: { logoType: "wordmark", name: "Kafe" } }],
      ["a frame of another logo type", { frame: { ...FRAME, logoType: "mascot" } }],
      ["a frame with no logo type", { frame: { status: "ready", name: "Kafe" } }],
      ["a frame with no name", { frame: { status: "ready", logoType: "wordmark" } }],
      ["a frame whose name is a number", { frame: { ...FRAME, name: 7 } }],
      ["a frame with an empty name", { frame: { ...FRAME, name: "" } }],
      ["a frame with a name past 60 characters", { frame: { ...FRAME, name: "n".repeat(61) } }],
      ["three requests", { requested: 3 }],
      ["five requests", { requested: 5 }],
      ["a negative return", { returned: -1 }],
      ["more returned than requested", { returned: 5 }],
      ["a negative estimate", { estimateMicroUsd: -1 }],
      ["a negative reported sum", { reportedMicroUsd: -1 }],
      ["a currency other than USD", { currency: "EUR" }],
    ])("logo_round refuses %s (T18)", async (_, change) => {
      await failsWithCode(
        t.admin.insert(logoRound).values({ ...round("lr-bad"), ...change }),
        "23514",
      );
    });

    it("logo_round keeps the bounds: a name of 60 characters, none returned, four returned, no reported cost (T18)", async () => {
      await t.admin.insert(logoRound).values([
        {
          ...round("lr-max"),
          frame: { ...FRAME, name: "ก".repeat(60) },
          returned: 0,
          reportedMicroUsd: null,
        },
        { ...round("lr-four"), returned: 4, currency: "USD" },
      ]);
      const rows = await t.admin.select().from(logoRound).where(eq(logoRound.projectId, "p-a"));
      expect(
        rows
          .filter((r) => ["lr-max", "lr-four"].includes(r.id))
          .map((r) => [r.returned, r.reportedMicroUsd])
          .sort(),
      ).toEqual([
        [0, null],
        [4, 67_200],
      ]);
    });

    let kept = 0;
    it.each([
      ["a model id of 1 and of 200 characters", [{ modelId: "m" }, { modelId: "m".repeat(200) }]],
      [
        "an adapter id of 1 and of 40 characters",
        [{ adapterId: "a" }, { adapterId: "a".repeat(40) }],
      ],
      [
        "an adapter version of 40 characters",
        [{ adapterVersion: "v".repeat(40) }, { adapterVersion: "1" }],
      ],
      [
        "a prompt version of 1 and of 40 characters",
        [{ promptVersion: "p" }, { promptVersion: "p".repeat(40) }],
      ],
      [
        "a name of 1 character",
        [{ frame: { ...FRAME, name: "K" } }, { frame: { ...FRAME, name: "Ka" } }],
      ],
      ["a request count of 4 with 1 and 3 returned", [{ returned: 1 }, { returned: 3 }]],
      ["a zero estimate and a zero reported sum", [{ estimateMicroUsd: 0, reportedMicroUsd: 0 }]],
    ])("logo_round keeps %s (T18)", async (_, changes) => {
      for (const change of changes) {
        await t.admin.insert(logoRound).values({ ...round(`lr-keep-${++kept}`), ...change });
      }
    });

    it("logo_round refuses a round whose project sits in another workspace (T18)", async () => {
      await failsWithCode(
        t.admin.insert(logoRound).values(round("lr-cross", "ws-a", "p-b")),
        "23503",
      );
    });

    it.each([
      ["a method other than ai-draft", { method: "final" }],
      ["another label key", { labelKey: "business.logoMark.final" }],
      ["no label key", { labelKey: "" }],
      ["another model source", { modelSource: "named-by-answer" }],
      ["a variation of -1", { variation: -1 }],
      ["a variation of 4", { variation: 4 }],
      ["a key with another workspace's prefix", { storageKey: `ws-b/${uuid(50)}` }],
      ["a key with no prefix", { storageKey: uuid(51) }],
      ["a file name in place of the UUID", { storageKey: "ws-a/logo.png" }],
      ["an upper-case UUID", { storageKey: "ws-a/0000000A-0000-4000-8000-000000000052" }],
      ["a UUID of version 1", { storageKey: "ws-a/00000000-0000-1000-8000-000000000053" }],
      ["a UUID with a bad variant", { storageKey: "ws-a/00000000-0000-4000-c000-000000000054" }],
      [
        "a UUID with a first group of 7",
        { storageKey: "ws-a/0000000-0000-4000-8000-000000000052" },
      ],
      [
        "a UUID with a first group of 9",
        { storageKey: "ws-a/000000000-0000-4000-8000-000000000052" },
      ],
      [
        "a UUID with a second group of 3",
        { storageKey: "ws-a/00000000-000-4000-8000-000000000052" },
      ],
      [
        "a UUID with a third group of 3",
        { storageKey: "ws-a/00000000-0000-400-8000-000000000052" },
      ],
      [
        "a UUID with a fourth group of 3",
        { storageKey: "ws-a/00000000-0000-4000-800-000000000052" },
      ],
      [
        "a UUID with a last group of 11",
        { storageKey: "ws-a/00000000-0000-4000-8000-00000000052" },
      ],
      [
        "a UUID with a last group of 13",
        { storageKey: "ws-a/00000000-0000-4000-8000-0000000000052" },
      ],
      ["a key with an extension", { storageKey: `ws-a/${uuid(55)}.png` }],
      ["a key with a further path", { storageKey: `ws-a/x/${uuid(56)}` }],
      ["a key with a line break after it", { storageKey: `ws-a/${uuid(57)}\n` }],
      ["an SVG type", { mediaType: "image/svg+xml" }],
      ["a GIF type", { mediaType: "image/gif" }],
      ["an empty image", { byteCount: 0 }],
      ["an image of 4,194,305 bytes", { byteCount: 4_194_305 }],
      ["a hash of 63 characters", { sha256: "a".repeat(63) }],
      ["a hash of 65 characters", { sha256: "a".repeat(65) }],
      ["an upper-case hash", { sha256: "A".repeat(64) }],
      ["a hash that is not hex", { sha256: "g".repeat(64) }],
      ["a negative cost", { costMicroUsd: -1 }],
      ["a currency other than USD", { currency: "THB" }],
    ])("logo_draft refuses %s (T18)", async (_, change) => {
      await failsWithCode(
        t.admin.insert(logoDraft).values({ ...draft("ld-bad", "lr-a", 3, 60), ...change }),
        "23514",
      );
    });

    it("logo_draft keeps the bounds: 1 byte, 4 MiB, variations 0 to 3, three types, no cost (T18)", async () => {
      await t.admin.insert(logoDraft).values([
        {
          ...draft("ld-min", "lr-a", 1, 61),
          byteCount: 1,
          mediaType: "image/jpeg",
          costMicroUsd: null,
        },
        { ...draft("ld-top", "lr-a", 3, 62), byteCount: 4_194_304, mediaType: "image/webp" },
      ]);
      const rows = await t.admin.select().from(logoDraft).where(eq(logoDraft.roundId, "lr-a"));
      expect(rows.map((r) => r.variation).sort()).toEqual([0, 1, 3]);
    });

    it("logo_draft keeps a workspace id of 64 characters in its key and refuses one of 65 (T18)", async () => {
      for (const [n, id] of [
        [70, "w".repeat(64)],
        [71, "x".repeat(65)],
      ] as const) {
        await t.admin
          .insert(organization)
          .values({ id, name: id, slug: id, createdAt: new Date() });
        await t.admin.insert(project).values({ id: `p-${n}`, workspaceId: id, name: "Long" });
        await t.admin.insert(logoRound).values(round(`lr-${n}`, id, `p-${n}`));
        const row = {
          ...draft(`ld-${n}`, `lr-${n}`, 0, n),
          workspaceId: id,
          projectId: `p-${n}`,
          storageKey: `${id}/${uuid(n)}`,
        };
        if (id.length === 64) await t.admin.insert(logoDraft).values(row);
        else await failsWithCode(t.admin.insert(logoDraft).values(row), "23514");
      }
    });

    it("logo_draft refuses a second draft for one variation of a round, and a key used twice (T18)", async () => {
      await failsWithCode(
        t.admin.insert(logoDraft).values(draft("ld-twice", "lr-a", 0, 63)),
        "23505",
      );
      await failsWithCode(
        t.admin.insert(logoDraft).values({ ...draft("ld-key", "lr-a", 2, 1) }),
        "23505",
      );
      // The same variation of another round is fine.
      await t.admin.insert(logoDraft).values({ ...draft("ld-other-round", "lr-max", 0, 64) });
    });

    it("logo_draft refuses a draft whose round is of another project or workspace, or unknown (T18)", async () => {
      await failsWithCode(
        t.admin.insert(logoDraft).values({ ...draft("ld-p", "lr-a", 2, 65), projectId: "p-a2" }),
        "23503",
      );
      await failsWithCode(
        t.admin.insert(logoDraft).values({ ...draft("ld-w", "lr-b", 2, 66) }),
        "23503",
      );
      await failsWithCode(
        t.admin.insert(logoDraft).values({ ...draft("ld-u", "no-such-round", 2, 67) }),
        "23503",
      );
    });

    it("logo_pick names a draft of its own project and workspace, and nothing else (T18)", async () => {
      await t.admin.insert(logoPick).values(pick("lp-ok", "ld-a"));
      // ld-a is a draft of p-a, not of p-a2; ld-b is a draft of ws-b; the id is unknown.
      await failsWithCode(t.admin.insert(logoPick).values(pick("lp-p", "ld-a", "p-a2")), "23503");
      await failsWithCode(t.admin.insert(logoPick).values(pick("lp-w", "ld-b")), "23503");
      await failsWithCode(
        t.admin.insert(logoPick).values(pick("lp-x", "ld-b", "p-b", "ws-a")),
        "23503",
      );
      await failsWithCode(t.admin.insert(logoPick).values(pick("lp-u", "no-such-draft")), "23503");
      // A project can be picked again: two rows, the newest is the pick.
      await t.admin.insert(logoPick).values(pick("lp-again", "ld-a"));
    });

    it("logo rows are scoped: the app role sees its own workspace's, inserts for it, and never changes or deletes (T18)", async () => {
      const ids = async (ws: string) =>
        (await inWorkspace(t.app, ws, (tx) => tx.select().from(logoRound))).map((r) => r.id);
      expect(await ids("ws-b")).toContain("lr-b");
      expect(await ids("ws-b")).not.toContain("lr-a");
      await inWorkspace(t.app, "ws-a", (tx) => tx.insert(logoPick).values(pick("lp-app", "ld-a")));
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.insert(logoPick).values(pick("lp-x2", "ld-b", "p-b", "ws-b")),
        ),
        "42501",
      );
      await inWorkspace(t.app, "ws-a", (tx) => tx.insert(logoRound).values(round("lr-app")));
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.insert(logoRound).values(round("lr-x4", "ws-b", "p-b")),
        ),
        "42501",
      );
      await failsWithCode(
        inWorkspace(t.app, "ws-a", (tx) =>
          tx.insert(logoDraft).values({
            ...draft("ld-x3", "lr-b", 2, 80),
            workspaceId: "ws-b",
            projectId: "p-b",
            storageKey: `ws-b/${uuid(80)}`,
          }),
        ),
        "42501",
      );
      await inWorkspace(t.app, "ws-a", (tx) =>
        tx.insert(logoDraft).values(draft("ld-app", "lr-a", 2, 81)),
      );
      for (const run of [
        () => inWorkspace(t.app, "ws-a", (tx) => tx.update(logoRound).set({ returned: 0 })),
        () => inWorkspace(t.app, "ws-a", (tx) => tx.update(logoDraft).set({ variation: 2 })),
        () => inWorkspace(t.app, "ws-a", (tx) => tx.update(logoPick).set({ createdBy: "x" })),
        () => inWorkspace(t.app, "ws-a", (tx) => tx.delete(logoRound)),
        () => inWorkspace(t.app, "ws-a", (tx) => tx.delete(logoDraft)),
        () => inWorkspace(t.app, "ws-a", (tx) => tx.delete(logoPick)),
      ]) {
        await failsWithCode(run(), "42501");
      }
    });

    it("goes away by the cascade: a round takes its drafts and their picks, a project takes its rounds (T18)", async () => {
      await t.admin.insert(project).values({ id: "p-cas", workspaceId: "ws-a", name: "Cascade" });
      await t.admin
        .insert(logoRound)
        .values([round("lr-cas1", "ws-a", "p-cas"), round("lr-cas2", "ws-a", "p-cas")]);
      const cas = (id: string, roundId: string, n: number) => ({
        ...draft(id, roundId, 0, n),
        projectId: "p-cas",
      });
      await t.admin
        .insert(logoDraft)
        .values([cas("ld-cas1", "lr-cas1", 90), cas("ld-cas2", "lr-cas2", 91)]);
      await t.admin
        .insert(logoPick)
        .values([pick("lp-cas1", "ld-cas1", "p-cas"), pick("lp-cas2", "ld-cas2", "p-cas")]);
      await t.admin.delete(logoRound).where(eq(logoRound.id, "lr-cas1"));
      expect(
        (await t.admin.select().from(logoDraft).where(eq(logoDraft.projectId, "p-cas"))).map(
          (r) => r.id,
        ),
      ).toEqual(["ld-cas2"]);
      expect(
        (await t.admin.select().from(logoPick).where(eq(logoPick.projectId, "p-cas"))).map(
          (r) => r.id,
        ),
      ).toEqual(["lp-cas2"]);
      await t.admin.delete(project).where(eq(project.id, "p-cas"));
      for (const table of [logoRound, logoDraft, logoPick]) {
        expect(await t.admin.select().from(table).where(eq(table.projectId, "p-cas"))).toEqual([]);
      }
    });

    // The keys that overlap (the workspace key beside the project key, the project key beside the
    // draft key) are each proved alone: inside a transaction that is rolled back, the other keys of
    // the table are dropped, so only the key under test can refuse or cascade.
    describe("each foreign key stands on its own (T18)", () => {
      const sandbox = async (drop: string[], work: (tx: Tx) => Promise<void>) => {
        await t.admin
          .transaction(async (tx) => {
            for (const [table, name] of drop.map((d) => d.split("."))) {
              await tx.execute(sql.raw(`alter table ${table} drop constraint ${name}`));
            }
            await work(tx);
            tx.rollback();
          })
          .catch((e: unknown) => {
            if (!(e instanceof Error && e.message === "Rollback")) throw e;
          });
      };
      const refuses = async (run: Promise<unknown>, constraint: string) => {
        const error = await run.then(
          () => null,
          (e: unknown) => e,
        );
        const cause = (error as { cause?: { code?: string; constraint_name?: string } } | null)
          ?.cause;
        expect([cause?.code, cause?.constraint_name]).toEqual(["23503", constraint]);
      };
      const asSavepoint = async (tx: Tx, run: () => Promise<unknown>) =>
        tx.transaction(async (inner) => {
          void inner;
          await run();
        });

      it("logo_round's workspace key refuses an unknown workspace and cascades from it", async () => {
        await sandbox(["logo_round.logo_round_project_fk"], async (tx) => {
          await refuses(
            asSavepoint(tx, () => tx.insert(logoRound).values(round("lr-fk1", "ws-none"))),
            "logo_round_workspace_id_organization_id_fk",
          );
          await tx
            .insert(organization)
            .values({ id: "ws-fk", name: "fk", slug: "fk", createdAt: new Date() });
          await tx.insert(logoRound).values(round("lr-fk2", "ws-fk", "p-fk"));
          await tx.delete(organization).where(eq(organization.id, "ws-fk"));
          expect(await tx.select().from(logoRound).where(eq(logoRound.id, "lr-fk2"))).toEqual([]);
        });
      });

      it("logo_draft's workspace key refuses an unknown workspace and cascades from it", async () => {
        await sandbox(["logo_draft.logo_draft_round_fk"], async (tx) => {
          await refuses(
            asSavepoint(tx, () =>
              tx.insert(logoDraft).values({
                ...draft("ld-fk1", "lr-none", 3, 100),
                workspaceId: "ws-none",
                storageKey: `ws-none/${uuid(100)}`,
              }),
            ),
            "logo_draft_workspace_id_organization_id_fk",
          );
          await tx
            .insert(organization)
            .values({ id: "ws-fk", name: "fk", slug: "fk", createdAt: new Date() });
          await tx.insert(logoDraft).values({
            ...draft("ld-fk2", "lr-none", 3, 101),
            workspaceId: "ws-fk",
            storageKey: `ws-fk/${uuid(101)}`,
          });
          await tx.delete(organization).where(eq(organization.id, "ws-fk"));
          expect(await tx.select().from(logoDraft).where(eq(logoDraft.id, "ld-fk2"))).toEqual([]);
        });
      });

      it("logo_pick's workspace key refuses an unknown workspace and cascades from it", async () => {
        await sandbox(
          ["logo_pick.logo_pick_project_fk", "logo_pick.logo_pick_draft_fk"],
          async (tx) => {
            await refuses(
              asSavepoint(tx, () =>
                tx.insert(logoPick).values(pick("lp-fk1", "ld-a", "p-a", "ws-none")),
              ),
              "logo_pick_workspace_id_organization_id_fk",
            );
            await tx
              .insert(organization)
              .values({ id: "ws-fk", name: "fk", slug: "fk", createdAt: new Date() });
            await tx.insert(logoPick).values(pick("lp-fk2", "ld-a", "p-a", "ws-fk"));
            await tx.delete(organization).where(eq(organization.id, "ws-fk"));
            expect(await tx.select().from(logoPick).where(eq(logoPick.id, "lp-fk2"))).toEqual([]);
          },
        );
      });

      it("logo_pick's project key refuses an unknown project and cascades from it", async () => {
        await sandbox(
          ["logo_pick.logo_pick_workspace_id_organization_id_fk", "logo_pick.logo_pick_draft_fk"],
          async (tx) => {
            await refuses(
              asSavepoint(tx, () => tx.insert(logoPick).values(pick("lp-fk3", "ld-a", "p-none"))),
              "logo_pick_project_fk",
            );
            await tx.insert(project).values({ id: "p-fk", workspaceId: "ws-a", name: "fk" });
            await tx.insert(logoPick).values(pick("lp-fk4", "ld-a", "p-fk"));
            await tx.delete(project).where(eq(project.id, "p-fk"));
            expect(await tx.select().from(logoPick).where(eq(logoPick.id, "lp-fk4"))).toEqual([]);
          },
        );
      });
    });

    it("holds SELECT and INSERT for the app role and nothing for any other grantee, row security on, one policy (T18)", async () => {
      for (const table of ["logo_round", "logo_draft", "logo_pick"]) {
        const grants = await t.admin.execute<{ grantee: string; privilege_type: string }>(
          sql`select grantee, privilege_type from information_schema.role_table_grants
              where table_name = ${table} and table_schema = 'public' and grantee <> current_user`,
        );
        const rows = [...grants];
        expect([table, [...new Set(rows.map((r) => r.grantee))]]).toEqual([table, ["orivilo_app"]]);
        expect([table, rows.map((r) => r.privilege_type).sort()]).toEqual([
          table,
          ["INSERT", "SELECT"],
        ]);
        const on = await t.admin.execute<{ relrowsecurity: boolean }>(
          sql`select relrowsecurity from pg_class where relname = ${table}`,
        );
        expect([...on].map((r) => r.relrowsecurity)).toEqual([true]);
        const policies = await t.admin.execute<{ policyname: string }>(
          sql`select policyname from pg_policies where tablename = ${table}`,
        );
        expect([...policies].map((r) => r.policyname)).toEqual(["workspace_rows"]);
      }
    });

    it("has the workspace and lookup indexes (T18)", async () => {
      const found = await t.admin.execute<{ indexname: string }>(
        sql`select indexname from pg_indexes
            where tablename in ('logo_round', 'logo_draft', 'logo_pick') and indexname like '%idx'`,
      );
      expect([...found].map((r) => r.indexname).sort()).toEqual([
        "logo_draft_round_idx",
        "logo_draft_workspaceId_idx",
        "logo_pick_project_created_idx",
        "logo_pick_workspaceId_idx",
        "logo_round_project_created_idx",
        "logo_round_workspaceId_idx",
      ]);
    });

    it("stamps a later row later: clock_timestamp, not the transaction's start (T18)", async () => {
      const [a, b] = await t.admin.transaction(async (tx) => {
        const first = await tx.insert(logoPick).values(pick("lp-t1", "ld-a")).returning();
        await tx.execute(sql`select pg_sleep(0.01)`);
        const second = await tx.insert(logoPick).values(pick("lp-t2", "ld-a")).returning();
        return [first[0], second[0]];
      });
      expect(b?.createdAt.getTime()).toBeGreaterThan(a?.createdAt.getTime() ?? Infinity);
    });
  });
  // ORV-368 (tech notes section 4): the events of the run after the form, and one brand draft per
  // basis.
  describe("business_run_event", () => {
    const intake = (id: string, workspaceId: string, projectId: string) => ({
      id,
      workspaceId,
      projectId,
      version: "intake-1",
      idea: "coffee",
      createdBy: "u-1",
    });
    const base = (id: string, workspaceId = "ws-a", intakeId = "re-i-a") => ({
      id,
      workspaceId,
      intakeId,
      createdBy: "u-1",
    });
    const started = (id: string, ws?: string, i?: string) => ({
      ...base(id, ws, i),
      kind: "started",
      steps: ["positioning", "brand", "logo"],
    });
    const claimed = (id: string, step = "brand", by = "run", intakeId = "re-i-a") => ({
      ...base(id, "ws-a", intakeId),
      kind: "claimed",
      step,
      by,
    });
    const ended = (id: string, claimId: string, outcome = "done") => ({
      ...base(id),
      kind: "ended",
      claimId,
      outcome,
    });

    beforeAll(async () => {
      await t.admin
        .insert(businessIntake)
        .values([
          intake("re-i-a", "ws-a", "p-a"),
          intake("re-i-a2", "ws-a", "p-a"),
          intake("re-i-b", "ws-b", "p-b"),
        ]);
      await t.admin.insert(businessRunEvent).values(started("re-b", "ws-b", "re-i-b"));
    });

    const codeOf = async (run: Promise<unknown>) => {
      const error = await run.then(
        () => null,
        (e: unknown) => e,
      );
      return (error as { cause?: { code?: string } } | null)?.cause?.code;
    };

    it("is a tenant table: the app role inserts and reads its own workspace's rows only", async () => {
      expect(TENANT_TABLES).toContain("business_run_event");
      await inWorkspace(t.app, "ws-a", (tx) => tx.insert(businessRunEvent).values(started("re-a")));
      const rows = await inWorkspace(t.app, "ws-a", (tx) => tx.select().from(businessRunEvent));
      expect(rows.map((r) => r.id)).toEqual(["re-a"]);
      expect(await t.app.select().from(businessRunEvent)).toEqual([]);
      expect(
        await codeOf(
          inWorkspace(t.app, "ws-a", (tx) =>
            tx.insert(businessRunEvent).values(started("re-x", "ws-b", "re-i-b")),
          ),
        ),
      ).toBe("42501");
    });

    it("refuses an event whose intake sits in another workspace", async () => {
      expect(
        await codeOf(t.admin.insert(businessRunEvent).values(started("re-x", "ws-a", "re-i-b"))),
      ).toBe("23503");
    });

    it("lets the app role neither change nor delete a row", async () => {
      expect(
        await codeOf(
          inWorkspace(t.app, "ws-a", (tx) => tx.update(businessRunEvent).set({ kind: "stopped" })),
        ),
      ).toBe("42501");
      expect(await codeOf(inWorkspace(t.app, "ws-a", (tx) => tx.delete(businessRunEvent)))).toBe(
        "42501",
      );
    });

    it("holds SELECT and INSERT for the app role and nothing else, row security on, one policy", async () => {
      const grants = await t.admin.execute<{ grantee: string; privilege_type: string }>(
        sql`select grantee, privilege_type from information_schema.role_table_grants
            where table_name = 'business_run_event' and grantee <> current_user`,
      );
      expect([...new Set([...grants].map((r) => r.grantee))]).toEqual(["orivilo_app"]);
      expect([...grants].map((r) => r.privilege_type).sort()).toEqual(["INSERT", "SELECT"]);
      const on = await t.admin.execute<{ relrowsecurity: boolean }>(
        sql`select relrowsecurity from pg_class where relname = 'business_run_event'`,
      );
      expect([...on].map((r) => r.relrowsecurity)).toEqual([true]);
      const policies = await t.admin.execute<{ policyname: string }>(
        sql`select policyname from pg_policies where tablename = 'business_run_event'`,
      );
      expect([...policies].map((r) => r.policyname)).toEqual(["workspace_rows"]);
    });

    // Review SEC-4: the newest switch and the newest claims are found without reading the rest.
    it("holds the two partial indexes of the newest switch and the newest claims", async () => {
      const rows = await t.admin.execute<{ indexname: string; indexdef: string }>(
        sql`select indexname, indexdef from pg_indexes where tablename = 'business_run_event'`,
      );
      const defs = new Map([...rows].map((r) => [r.indexname, r.indexdef]));
      expect(defs.get("business_run_event_switch_idx")).toMatch(
        /\(intake_id, created_at, id\) WHERE \(kind = ANY \(ARRAY\['started'::text, 'stopped'::text\]\)\)$/,
      );
      expect(defs.get("business_run_event_claim_idx")).toMatch(
        /\(intake_id, step, created_at, id\) WHERE \(kind = 'claimed'::text\)$/,
      );
    });

    it("stamps a later row later: clock_timestamp, not the transaction's start", async () => {
      const [a, b] = await t.admin.transaction(async (tx) => {
        const one = await tx.insert(businessRunEvent).values(started("re-t1")).returning();
        await tx.execute(sql`select pg_sleep(0.01)`);
        const two = await tx.insert(businessRunEvent).values(started("re-t2")).returning();
        return [one[0], two[0]];
      });
      expect(b?.createdAt.getTime()).toBeGreaterThan(a?.createdAt.getTime() ?? Infinity);
    });

    it("takes one claim of the run per intake and step, and any number of a person's", async () => {
      await t.admin.insert(businessRunEvent).values(claimed("re-c1"));
      expect(await codeOf(t.admin.insert(businessRunEvent).values(claimed("re-c2")))).toBe("23505");
      await t.admin
        .insert(businessRunEvent)
        .values([
          claimed("re-c3", "brand", "person"),
          claimed("re-c4", "brand", "person"),
          claimed("re-c5", "logo"),
          claimed("re-c6", "brand", "run", "re-i-a2"),
        ]);
    });

    it("takes one end per claim", async () => {
      await t.admin.insert(businessRunEvent).values(ended("re-e1", "re-c1", "failed"));
      expect(await codeOf(t.admin.insert(businessRunEvent).values(ended("re-e2", "re-c1")))).toBe(
        "23505",
      );
    });

    it("keeps each outcome, and a retry time with the rate limit only", async () => {
      const outcomes = [
        "done",
        "ai-failed",
        "ai-not-configured",
        "ai-rate-limited",
        "ai-spend-cap",
        "failed",
      ];
      await t.admin
        .insert(businessRunEvent)
        .values(outcomes.map((o) => ended(`re-o-${o}`, `claim-${o}`, o)));
      await t.admin
        .insert(businessRunEvent)
        .values({ ...ended("re-r", "claim-r", "ai-rate-limited"), retryAt: new Date() });
    });

    it.each<[string, Record<string, unknown>]>([
      ["an unknown kind", { kind: "paused" }],
      ["a start with no steps", { kind: "started" }],
      ["steps that are no list", { kind: "started", steps: { a: 1 } }],
      ["an empty list of steps", { kind: "started", steps: [] }],
      ["21 steps", { kind: "started", steps: Array.from({ length: 21 }, () => "s") }],
      ["steps on a stop", { kind: "stopped", steps: ["brand"] }],
      ["a claim with no step", { kind: "claimed", by: "run" }],
      ["a claim with no by", { kind: "claimed", step: "brand" }],
      ["a step on a stop", { kind: "stopped", step: "brand", by: "run" }],
      ["an unknown by", { kind: "claimed", step: "brand", by: "cron" }],
      ["an empty step", { kind: "claimed", step: "", by: "person" }],
      ["a step past 40 characters", { kind: "claimed", step: "s".repeat(41), by: "person" }],
      ["an end with no claim", { kind: "ended", outcome: "done" }],
      ["an end with no outcome", { kind: "ended", claimId: "c" }],
      ["a claim id on a stop", { kind: "stopped", claimId: "c", outcome: "done" }],
      ["an empty claim id", { kind: "ended", claimId: "", outcome: "done" }],
      [
        "a claim id past 100 characters",
        { kind: "ended", claimId: "c".repeat(101), outcome: "done" },
      ],
      ["an unknown outcome", { kind: "ended", claimId: "c", outcome: "lost" }],
      [
        "a retry time on a failure",
        { kind: "ended", claimId: "c", outcome: "failed", retryAt: new Date() },
      ],
      ["a retry time on a stop", { kind: "stopped", retryAt: new Date() }],
    ])("refuses %s", async (_, row) => {
      expect(
        await codeOf(
          t.admin
            .insert(businessRunEvent)
            // Each row is wrong on purpose.
            .values({ ...base("re-bad"), ...row } as typeof businessRunEvent.$inferInsert),
        ),
      ).toBe("23514");
    });

    it("takes each bounded value at its bound", async () => {
      await t.admin
        .insert(businessRunEvent)
        .values([
          { ...started("re-max-1"), steps: Array.from({ length: 20 }, () => "s") },
          { ...started("re-max-2"), steps: ["brand"] },
          claimed("re-max-3", "s".repeat(40), "person"),
          claimed("re-max-4", "s", "person"),
          ended("re-max-5", "c".repeat(100)),
          ended("re-max-6", "c"),
        ]);
    });

    it("keeps one brand draft per intake and basis, and one positioning draft per intake", async () => {
      const draft = (id: string, job: string, brand: unknown) => ({
        ...base(id, "ws-a", "re-i-a2"),
        job,
        modelId: "m",
        adapterId: "a",
        adapterVersion: "1",
        promptVersion: "p",
        options: [{}, {}],
        brand,
      });
      const on = (positioning: string | null) => ({ on: { positioning, personality: null } });
      await t.admin.insert(businessDraft).values(draft("re-bd1", "brand-draft", on(null)));
      await t.admin.insert(businessDraft).values(draft("re-bd2", "brand-draft", on("one")));
      expect(
        await codeOf(
          t.admin.insert(businessDraft).values(
            // The same basis with other words beside it, its keys the other way round.
            draft("re-bd3", "brand-draft", {
              words: ["x"],
              on: { personality: null, positioning: "one" },
            }),
          ),
        ),
      ).toBe("23505");
      await t.admin.insert(businessDraft).values(draft("re-pd1", "positioning-draft", null));
      expect(
        await codeOf(
          t.admin.insert(businessDraft).values(draft("re-pd2", "positioning-draft", null)),
        ),
      ).toBe("23505");
    });
  });
  // ORV-112 AC 18: the counter table is the app role's to use and nobody else's.
  describe("rate_limit_counter", () => {
    it("lets the app role select, insert, update and delete", async () => {
      const row = { key: "t:u:x", windowStart: 0, windowEnd: 60, count: 1 };
      await t.app.insert(rateLimitCounter).values(row);
      await t.app
        .update(rateLimitCounter)
        .set({ count: 2 })
        .where(eq(rateLimitCounter.key, "t:u:x"));
      const rows = await t.app
        .select()
        .from(rateLimitCounter)
        .where(eq(rateLimitCounter.key, "t:u:x"));
      expect(rows.map((r) => r.count)).toEqual([2]);
      await t.app.delete(rateLimitCounter).where(eq(rateLimitCounter.key, "t:u:x"));
      expect(await t.app.select().from(rateLimitCounter)).toEqual([]);
    });

    it("cannot be altered by the app role", async () => {
      await expect(
        t.app.execute(sql`alter table rate_limit_counter add column x int`),
      ).rejects.toThrow();
    });

    it("has row security on and only the owner and the app role as grantees", async () => {
      const on = await t.admin.execute<{ relrowsecurity: boolean }>(
        sql`select relrowsecurity from pg_class where relname = 'rate_limit_counter'`,
      );
      expect([...on].map((r) => r.relrowsecurity)).toEqual([true]);
      const grantees = await t.admin.execute<{ grantee: string }>(
        sql`select distinct grantee from information_schema.role_table_grants
            where table_name = 'rate_limit_counter' and table_schema = 'public'`,
      );
      const names = [...grantees].map((r) => r.grantee).sort();
      expect(names).toHaveLength(2);
      expect(names).toContain("orivilo_app");
      expect(names).not.toContain("PUBLIC");
    });
  });
});

// ORV-370 tech notes section 5: the pictures and picks of the mood board are workspace data, insert
// only, and the person's look words are one more foundation entry. Each constraint is refused on its
// own by the owner role, which skips row security, so only the constraint can refuse.
describe.runIf(HAS_TEST_DATABASE)("mood_picture, mood_pick and the look entry", () => {
  let t: TestDatabase;
  const FRAME = { status: "ready", offer: "tea", coreIdea: null, words: [], own: [] };
  const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  let n = 0;
  const picture = (id: string, workspaceId = "ws-a", projectId = "p-a") => ({
    id,
    workspaceId,
    projectId,
    createdBy: "u-1",
    shot: "place",
    alone: false,
    frame: FRAME as unknown,
    job: "mood-image",
    modelId: "google/gemini-nano-banana-2.1",
    adapterId: "openrouter-image",
    adapterVersion: "1",
    promptVersion: "mood-image-1",
    method: "ai-draft",
    modelSource: "pinned-by-request",
    labelKey: "business.mood.pictureLabel",
    storageKey: `${workspaceId}/${uuid(++n)}`,
    mediaType: "image/png",
    byteCount: 1000,
    sha256: "a".repeat(64),
    estimateMicroUsd: 52_320,
    costMicroUsd: 46_734 as number | null,
  });
  const pick = (id: string, pictureId: string, projectId = "p-a", workspaceId = "ws-a") => ({
    id,
    workspaceId,
    projectId,
    pictureId,
    createdBy: "u-1",
  });
  const look = (id: string, payload: unknown) => ({
    id,
    workspaceId: "ws-a",
    projectId: "p-a",
    node: "look-feel",
    kind: "given",
    payload,
    createdBy: "u-1",
  });
  const failsWithCode = async (run: Promise<unknown>, code: string) => {
    const error = await run.then(
      () => null,
      (e: unknown) => e,
    );
    expect((error as { cause?: { code?: string } } | null)?.cause?.code).toBe(code);
  };

  beforeAll(async () => {
    t = await createTestDatabase();
    const now = new Date();
    await t.admin.insert(organization).values([
      { id: "ws-a", name: "A", slug: "a", createdAt: now },
      { id: "ws-b", name: "B", slug: "b", createdAt: now },
    ]);
    await t.admin.insert(project).values([
      { id: "p-a", workspaceId: "ws-a", name: "A project" },
      { id: "p-a2", workspaceId: "ws-a", name: "A second project" },
      { id: "p-b", workspaceId: "ws-b", name: "B project" },
    ]);
    await t.admin.insert(moodPicture).values([picture("mp-a"), picture("mp-b", "ws-b", "p-b")]);
  }, 60_000);

  afterAll(async () => {
    await t?.drop();
  });

  it("are tenant tables", () => {
    expect(TENANT_TABLES).toContain("mood_picture");
    expect(TENANT_TABLES).toContain("mood_pick");
  });

  it.each([
    ["an unknown shot", { shot: "portrait" }],
    ["a frame that is a list", { frame: [] }],
    ["a frame that waits", { frame: { ...FRAME, status: "waiting" } }],
    ["a frame with no status", { frame: { offer: "tea" } }],
    ["a frame past 8,000 characters", { frame: { ...FRAME, offer: "a".repeat(8000) } }],
    ["another job", { job: "logo-image" }],
    ["an empty model id", { modelId: "" }],
    ["a model id past 200 characters", { modelId: "m".repeat(201) }],
    ["an empty adapter id", { adapterId: "" }],
    ["an adapter id past 40 characters", { adapterId: "a".repeat(41) }],
    ["an empty adapter version", { adapterVersion: "" }],
    ["an adapter version past 40 characters", { adapterVersion: "v".repeat(41) }],
    ["an empty prompt version", { promptVersion: "" }],
    ["a prompt version past 40 characters", { promptVersion: "p".repeat(41) }],
    ["another method", { method: "person" }],
    ["another model source", { modelSource: "read-from-answer" }],
    ["a foreign label", { labelKey: "business.logoMark.draftLabel" }],
    ["another workspace's key prefix", { storageKey: `ws-b/${uuid(900)}` }],
    ["a file name for a key", { storageKey: "ws-a/place.png" }],
    ["another media type", { mediaType: "image/svg+xml" }],
    ["no bytes", { byteCount: 0 }],
    ["more than 4 MiB", { byteCount: 4_194_305 }],
    ["a hash of another form", { sha256: "g".repeat(64) }],
    ["a negative estimate", { estimateMicroUsd: -1 }],
    ["a negative cost", { costMicroUsd: -1 }],
    ["another currency", { currency: "THB" }],
  ])("mood_picture refuses %s", async (_, change) => {
    await failsWithCode(
      t.admin.insert(moodPicture).values({ ...picture("mp-bad"), ...change }),
      "23514",
    );
  });

  it("mood_picture keeps the bounds: three shots, 1 byte, 4 MiB, no cost", async () => {
    await t.admin.insert(moodPicture).values([
      { ...picture("mp-k1"), shot: "making", byteCount: 1, costMicroUsd: null },
      { ...picture("mp-k2"), shot: "light", byteCount: 4_194_304, alone: true },
    ]);
  });

  it("mood_picture refuses a key used twice and a project of another workspace", async () => {
    const used = picture("mp-first");
    await t.admin.insert(moodPicture).values(used);
    await failsWithCode(
      t.admin.insert(moodPicture).values({ ...picture("mp-twice"), storageKey: used.storageKey }),
      "23505",
    );
    await failsWithCode(
      t.admin.insert(moodPicture).values(picture("mp-x", "ws-a", "p-b")),
      "23503",
    );
  });

  it("mood_pick names a picture of its own project and workspace, and nothing else", async () => {
    await t.admin.insert(moodPick).values(pick("pk-ok", "mp-a"));
    await failsWithCode(t.admin.insert(moodPick).values(pick("pk-p", "mp-a", "p-a2")), "23503");
    await failsWithCode(t.admin.insert(moodPick).values(pick("pk-w", "mp-b")), "23503");
    await failsWithCode(t.admin.insert(moodPick).values(pick("pk-u", "no-such")), "23503");
  });

  it("another workspace's rows are not read or written, and none is changed or deleted", async () => {
    const ids = async (ws: string) =>
      (await inWorkspace(t.app, ws, (tx) => tx.select().from(moodPicture))).map((r) => r.id);
    expect(await ids("ws-b")).toEqual(["mp-b"]);
    expect(await ids("ws-a")).not.toContain("mp-b");
    expect(await t.app.select().from(moodPicture)).toEqual([]);
    expect(await inWorkspace(t.app, "ws-b", (tx) => tx.select().from(moodPick))).toEqual([]);
    await inWorkspace(t.app, "ws-a", (tx) => tx.insert(moodPicture).values(picture("mp-app")));
    await inWorkspace(t.app, "ws-a", (tx) => tx.insert(moodPick).values(pick("pk-app", "mp-app")));
    await failsWithCode(
      inWorkspace(t.app, "ws-a", (tx) =>
        tx.insert(moodPicture).values(picture("mp-x2", "ws-b", "p-b")),
      ),
      "42501",
    );
    await failsWithCode(
      inWorkspace(t.app, "ws-a", (tx) =>
        tx.insert(moodPick).values(pick("pk-x2", "mp-b", "p-b", "ws-b")),
      ),
      "42501",
    );
    for (const run of [
      () => inWorkspace(t.app, "ws-a", (tx) => tx.update(moodPicture).set({ alone: true })),
      () => inWorkspace(t.app, "ws-a", (tx) => tx.update(moodPick).set({ createdBy: "x" })),
      () => inWorkspace(t.app, "ws-a", (tx) => tx.delete(moodPicture)),
      () => inWorkspace(t.app, "ws-a", (tx) => tx.delete(moodPick)),
    ]) {
      await failsWithCode(run(), "42501");
    }
  });

  it("takes a look entry of one to five words, saved again", async () => {
    await inWorkspace(t.app, "ws-a", (tx) =>
      tx.insert(businessFoundationEntry).values(look("lk-1", { words: [{ id: "still" }] })),
    );
    await inWorkspace(t.app, "ws-a", (tx) =>
      tx
        .insert(businessFoundationEntry)
        .values(look("lk-5", { words: [1, 2, 3, 4, 5].map((w) => ({ text: `w${w}` })) })),
    );
  });

  it.each([
    ["no word", { words: [] }],
    ["a sixth word", { words: [1, 2, 3, 4, 5, 6].map((w) => ({ text: `w${w}` })) }],
    ["words that are no list", { words: "still" }],
    ["no words key", { other: [{ id: "still" }] }],
    ["a second key", { words: [{ id: "still" }], note: "x" }],
    ["a row past 2,000 characters", { words: [{ text: "a".repeat(2000) }] }],
  ])("refuses a look entry with %s", async (_, payload) => {
    await failsWithCode(
      t.admin.insert(businessFoundationEntry).values(look("lk-bad", payload)),
      "23514",
    );
  });

  it("refuses a look entry of another kind", async () => {
    await failsWithCode(
      t.admin.insert(businessFoundationEntry).values({ ...look("lk-skip", {}), kind: "skipped" }),
      "23514",
    );
  });
});

// ORV-283: a host may grant new tables to PUBLIC and to its own roles by default privileges (Supabase
// does, to `anon`, `authenticated` and `service_role`). The access migrations of the business tables
// revoke all of it, so the only grantees of a business table are the owner and the app role.
describe.runIf(HAS_TEST_DATABASE)("business tables under the host's default privileges", () => {
  let t: TestDatabase;
  const HOST_ROLES = ["anon", "authenticated", "service_role"];

  beforeAll(async () => {
    t = await createTestDatabase({
      async beforeMigrations(database, cluster) {
        await cluster.begin(async (tx) => {
          await tx`select pg_advisory_xact_lock(${TEST_ROLE_LOCK})`;
          for (const role of HOST_ROLES) {
            await tx.unsafe(`do $$ begin
              if not exists (select from pg_roles where rolname = '${role}') then
                create role ${role} nologin;
              end if;
            end $$`);
          }
        });
        await database.unsafe(
          `alter default privileges in schema public grant all on tables to public, ${HOST_ROLES.join(", ")}`,
        );
      },
    });
  }, 60_000);
  afterAll(async () => {
    await t?.drop();
  });

  it.each([
    "business_intake",
    "business_reading",
    "business_positioning_choice",
    "business_foundation_entry",
    "business_run_event",
    "logo_round",
    "logo_draft",
    "logo_pick",
    "mood_picture",
    "mood_pick",
  ])("leaves %s to the owner and the app role only", async (table) => {
    const grants = await t.admin.execute<{ grantee: string }>(
      sql`select grantee from information_schema.role_table_grants
            where table_name = ${table} and table_schema = 'public' and grantee <> current_user`,
    );
    expect([...new Set([...grants].map((r) => r.grantee))]).toEqual(["orivilo_app"]);
  });

  it("does hand the host's default privileges to a table its migration does not revoke", async () => {
    // The control: without a revoke, the same defaults reach the table, so the test above can fail.
    const grants = await t.admin.execute<{ grantee: string }>(
      sql`select grantee from information_schema.role_table_grants
          where table_name = 'project' and table_schema = 'public' and grantee <> current_user`,
    );
    expect([...new Set([...grants].map((r) => r.grantee))]).toEqual(
      expect.arrayContaining(["PUBLIC", "anon", "authenticated", "service_role"]),
    );
  });
});
