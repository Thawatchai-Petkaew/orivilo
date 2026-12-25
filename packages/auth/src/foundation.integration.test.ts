import {
  and,
  businessFoundationEntry,
  businessIntake,
  eq,
  member,
  project,
  sql,
} from "@orivilo/db";
import { createTestDatabase, HAS_TEST_DATABASE, type TestDatabase } from "@orivilo/db/testing";
import {
  type BrandDraft,
  draftBrand,
  draftColors,
  draftPositioning,
  draftVerbal,
  PERSONALITY_AXES,
  STAND_IN_LINEUP,
} from "@orivilo/intent-engine";
import { testUtils } from "better-auth/plugins";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { brandDraftService } from "./brand-draft.ts";
import { BusinessError, businessService } from "./business.ts";
import { colorDraftService } from "./color-draft.ts";
import { createAuth } from "./config.ts";
import { foundationService, readFoundation } from "./foundation.ts";
import { positioningService } from "./positioning.ts";
import { verbalDraftService } from "./verbal-draft.ts";

// ORV-291 tech notes sections 7 and 8, T12 to T14 (spec rows 2, 4, 5, 7 and 12), at the service,
// against a throwaway database as orivilo_app.
const axes = Object.fromEntries(PERSONALITY_AXES.map((axis) => [axis, 75]));
const PERSON = "อบอุ่น เป็นกันเอง ใส่ใจ";
const STATEMENT = "กาแฟคั่วสดสำหรับคนทำงานที่ส่งถึงออฟฟิศทุกเช้า";

describe.runIf(HAS_TEST_DATABASE)("brand foundation entries", () => {
  let t: TestDatabase;
  let auth: ReturnType<typeof make>;
  let business: ReturnType<typeof businessService>;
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
    business = businessService(deps);
    positioning = positioningService(deps);
    foundation = foundationService(deps);
  }, 60_000);
  afterAll(async () => {
    await t?.drop();
  });

  type Setup = "agreed" | "skipped" | "none";
  /** A person with a project whose positioning is agreed, skipped or not yet decided. */
  const create = async (email: string, name: string, setup: Setup = "agreed") => {
    const a = await signIn(email, name);
    const { projectId } = await business.create(a.headers, a.workspaceId, {
      projectName: "Foundation",
      idea: "Roasted coffee for office workers",
    });
    if (setup === "agreed") {
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "written",
        projectId,
        statement: STATEMENT,
      });
    } else if (setup === "skipped") {
      await positioning.choose(a.headers, a.workspaceId, { kind: "skipped", projectId });
    }
    return { ...a, projectId };
  };
  const given = (projectId: string, over: Record<string, unknown> = {}) => ({
    projectId,
    node: "identity-frame",
    kind: "given",
    payload: { axes, person: PERSON },
    ...over,
  });
  const skip = (projectId: string) => ({
    projectId,
    node: "identity-frame",
    kind: "skipped",
    payload: {},
  });
  const rowsOf = (projectId: string) =>
    t.admin
      .select()
      .from(businessFoundationEntry)
      .where(eq(businessFoundationEntry.projectId, projectId));
  const refusal = async (run: Promise<unknown>) => {
    const error = await run.then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(BusinessError);
    return error as BusinessError;
  };

  // T12, row 2.
  describe("entry saved in the workspace", () => {
    it("saves one row: node, kind, axes of 75, the person trimmed, no never, made by the session's user", async () => {
      const a = await create("fe-save@example.com", "Fon");
      const done = await foundation.enter(
        a.headers,
        a.workspaceId,
        given(a.projectId, { payload: { axes, person: `  ${PERSON}  `, never: "   " } }),
      );
      expect(done).toEqual({ node: "identity-frame", kind: "given" });
      const rows = await rowsOf(a.projectId);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        node: "identity-frame",
        kind: "given",
        payload: { axes, person: PERSON, on: { positioning: STATEMENT } },
        createdBy: a.user.id,
      });
      expect(Object.keys((rows[0]?.payload ?? {}) as object).sort()).toEqual([
        "axes",
        "on",
        "person",
      ]);
    });

    it("saves a skip with an empty payload", async () => {
      const a = await create("fe-skip@example.com", "Fai");
      await foundation.enter(a.headers, a.workspaceId, skip(a.projectId));
      const rows = await rowsOf(a.projectId);
      expect(rows.map((r) => [r.kind, r.payload])).toEqual([["skipped", {}]]);
    });

    it("takes the workspace from the session: a client-named other workspace is denied before any query", async () => {
      const a = await create("fe-ws-a@example.com", "Fwa");
      const b = await signIn("fe-ws-b@example.com", "Fwb");
      await expect(
        foundation.enter(b.headers, a.workspaceId, given(a.projectId)),
      ).rejects.toMatchObject({ status: 404, reason: "not-a-member" });
      await expect(
        foundation.enter(new Headers(), a.workspaceId, given(a.projectId)),
      ).rejects.toMatchObject({ status: 401 });
      expect(await rowsOf(a.projectId)).toEqual([]);
    });
  });

  // T13, row 7.
  describe("another workspace reads as not found", () => {
    it("gives a member of B entering on A's project the same not-found as an unknown id, and saves nothing", async () => {
      const a = await create("fe-nf-a@example.com", "Fna");
      const b = await signIn("fe-nf-b@example.com", "Fnb");
      const other = await refusal(foundation.enter(b.headers, b.workspaceId, given(a.projectId)));
      const unknown = await refusal(
        foundation.enter(b.headers, b.workspaceId, given("00000000-0000-4000-8000-000000000000")),
      );
      expect([other.reason, unknown.reason]).toEqual(["not-found", "not-found"]);
      expect(unknown.message).toBe(other.message);
      expect(await rowsOf(a.projectId)).toEqual([]);
    });

    it("answers not-found for a project with no intake", async () => {
      const a = await signIn("fe-nf-bare@example.com", "Fbr");
      const projectId = "11111111-1111-4111-8111-111111111111";
      await t.admin
        .insert(project)
        .values({ id: projectId, workspaceId: a.workspaceId, name: "Bare" });
      const error = await refusal(foundation.enter(a.headers, a.workspaceId, given(projectId)));
      expect(error.reason).toBe("not-found");
      expect(await rowsOf(projectId)).toEqual([]);
    });
  });

  describe("the service's own workspace conditions", () => {
    it("answers not-found for another workspace's project even when row security is out of the way (the owner role)", async () => {
      // The owner role skips row security, so only the service's own conditions (and the composite
      // foreign key behind them) can keep a member of B out of A's project.
      const a = await create("fe-own-a@example.com", "Foa");
      const b = await signIn("fe-own-b@example.com", "Fob");
      const owner = foundationService({
        db: t.admin,
        getSession: (headers: Headers) => auth.api.getSession({ headers }),
      });
      const error = await refusal(owner.enter(b.headers, b.workspaceId, given(a.projectId)));
      expect(error.reason).toBe("not-found");
      expect(await rowsOf(a.projectId)).toEqual([]);
    });
  });

  describe("the read's own workspace condition", () => {
    it("reads nothing of another workspace's project even when row security is out of the way (the owner role)", async () => {
      const a = await create("fe-read-a@example.com", "Fra");
      const b = await signIn("fe-read-b@example.com", "Frb");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      // The owner role skips row security, so only the read's own workspace condition holds.
      const own = await t.admin.transaction((tx) => readFoundation(tx, a.workspaceId, a.projectId));
      expect(own.map((e) => e.node)).toEqual(["identity-frame"]);
      const other = await t.admin.transaction((tx) =>
        readFoundation(tx, b.workspaceId, a.projectId),
      );
      expect(other).toEqual([]);
    });
  });

  // T14, row 4.
  describe("newest wins, in lock order", () => {
    it("skipped, then given: open returns both, the given one first, and the node's newest entry is the given one", async () => {
      const a = await create("fe-order@example.com", "For");
      await foundation.enter(a.headers, a.workspaceId, skip(a.projectId));
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.foundation.map((e) => e.kind)).toEqual(["given", "skipped"]);
      expect(await rowsOf(a.projectId)).toHaveLength(2);
    });

    /** Lock waits in this throwaway database, read from the server's own view of its backends. */
    const waiting = async () => {
      const rows = await t.admin.execute<{ n: number }>(
        sql`select count(*)::int as n from pg_stat_activity
            where datname = current_database() and wait_event_type = 'Lock'`,
      );
      return [...rows][0]?.n ?? 0;
    };

    /** Waits until `n` backends wait on a lock: a condition, never a fixed time. */
    const queued = (n: number) =>
      vi.waitFor(async () => expect(await waiting()).toBeGreaterThanOrEqual(n), {
        timeout: 30_000,
        interval: 25,
      });
    /**
     * Holds the project row, as another request would mid-save, so each call that follows queues
     * behind it. Returns what releases it and what ends the holding transaction.
     */
    const holdProject = async (projectId: string) => {
      let release: () => void = () => undefined;
      let held: () => void = () => undefined;
      const holding = new Promise<void>((resolve) => (held = resolve));
      const ended = t.admin.transaction(async (tx) => {
        await tx.execute(sql`select id from project where id = ${projectId} for update`);
        held();
        await new Promise<void>((resolve) => (release = resolve));
      });
      await holding;
      return { release: () => release(), ended };
    };

    it("a given sent first and a skipped second on an empty node: the skipped one is refused, and only the given one is saved", async () => {
      const a = await create("fe-race-gs@example.com", "Frg");
      const hold = await holdProject(a.projectId);
      const first = foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      await queued(1);
      const second = foundation.enter(a.headers, a.workspaceId, skip(a.projectId));
      await queued(2);
      hold.release();
      await hold.ended;
      expect(await first).toEqual({ node: "identity-frame", kind: "given" });
      expect((await refusal(second)).reason).toBe("out-of-order");
      expect((await rowsOf(a.projectId)).map((r) => r.kind)).toEqual(["given"]);
    }, 60_000);

    it("a skipped sent first and a given second on an empty node: both are saved, and the given one is newest", async () => {
      const a = await create("fe-race-sg@example.com", "Fsg");
      const hold = await holdProject(a.projectId);
      const first = foundation.enter(a.headers, a.workspaceId, skip(a.projectId));
      await queued(1);
      const second = foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      await queued(2);
      hold.release();
      await hold.ended;
      expect(await first).toEqual({ node: "identity-frame", kind: "skipped" });
      expect(await second).toEqual({ node: "identity-frame", kind: "given" });
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.foundation.map((e) => e.kind)).toEqual(["given", "skipped"]);
    }, 60_000);
  });

  // Row 5: the node waits for positioning.
  describe("waits for positioning", () => {
    it("refuses a given and a skipped entry with no positioning choice, and saves nothing", async () => {
      const a = await create("fe-wait-none@example.com", "Fwn", "none");
      for (const entry of [given(a.projectId), skip(a.projectId)]) {
        expect((await refusal(foundation.enter(a.headers, a.workspaceId, entry))).reason).toBe(
          "out-of-order",
        );
      }
      expect(await rowsOf(a.projectId)).toEqual([]);
    });

    it("refuses both when the agreed positioning belongs to an older intake (stale)", async () => {
      const a = await create("fe-wait-stale@example.com", "Fws");
      await t.admin.insert(businessIntake).values({
        id: `bi-${a.projectId}`,
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        version: "intake-1",
        idea: "a newer idea",
        createdBy: a.user.id,
        createdAt: new Date(Date.now() + 60_000),
      });
      for (const entry of [given(a.projectId), skip(a.projectId)]) {
        expect((await refusal(foundation.enter(a.headers, a.workspaceId, entry))).reason).toBe(
          "out-of-order",
        );
      }
      expect(await rowsOf(a.projectId)).toEqual([]);
    });

    it("accepts both while positioning is skipped", async () => {
      const a = await create("fe-wait-skip@example.com", "Fwk", "skipped");
      await foundation.enter(a.headers, a.workspaceId, skip(a.projectId));
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      expect((await rowsOf(a.projectId)).map((r) => r.kind).sort()).toEqual(["given", "skipped"]);
    });
  });

  // Row 7, "given stays given".
  describe("given stays given", () => {
    it("refuses a skip after a given and a second skip, and keeps what was saved", async () => {
      const a = await create("fe-stays@example.com", "Fst");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      expect(
        (await refusal(foundation.enter(a.headers, a.workspaceId, skip(a.projectId)))).reason,
      ).toBe("out-of-order");
      const b = await create("fe-stays-skip@example.com", "Fsk");
      await foundation.enter(b.headers, b.workspaceId, skip(b.projectId));
      expect(
        (await refusal(foundation.enter(b.headers, b.workspaceId, skip(b.projectId)))).reason,
      ).toBe("out-of-order");
      expect((await rowsOf(a.projectId)).map((r) => r.kind)).toEqual(["given"]);
      expect((await rowsOf(b.projectId)).map((r) => r.kind)).toEqual(["skipped"]);
    });
  });

  describe("input and failure", () => {
    it("refuses an entry the engine's check refuses, and writes nothing", async () => {
      const a = await create("fe-bad@example.com", "Fbd");
      for (const bad of [
        given(a.projectId, { payload: { axes: { ...axes, warm: 60 } } }),
        given(a.projectId, { payload: { axes, person: "x".repeat(2001) } }),
        given(a.projectId, { payload: { axes, score: 1 } }),
        { ...skip(a.projectId), payload: { axes } },
        given(a.projectId, { node: "color" }),
        given("not-a-uuid"),
        "not an entry",
      ]) {
        expect((await refusal(foundation.enter(a.headers, a.workspaceId, bad))).reason).toBe(
          "invalid-input",
        );
      }
      expect(await rowsOf(a.projectId)).toEqual([]);
    });

    it("answers not-saved with a closed message when the database refuses the insert", async () => {
      const a = await create("fe-notsaved@example.com", "Fns");
      // The engine's check cannot be passed by a row the database refuses, so a probe constraint on
      // this throwaway database refuses one answer at the insert.
      await t.admin.execute(
        sql`alter table business_foundation_entry
            add constraint not_saved_probe check ((payload->>'person') is distinct from 'probe-answer')`,
      );
      const error = await refusal(
        foundation.enter(
          a.headers,
          a.workspaceId,
          given(a.projectId, { payload: { axes, person: "probe-answer" } }),
        ),
      );
      await t.admin.execute(
        sql`alter table business_foundation_entry drop constraint not_saved_probe`,
      );
      expect(error.reason).toBe("not-saved");
      expect(error.message).toBe("business refused: not-saved");
      expect(JSON.stringify(error)).not.toContain("probe-answer");
      expect(await rowsOf(a.projectId)).toEqual([]);
    });
  });

  // Row 12: opening reads and writes nothing.
  describe("open", () => {
    it("returns no entry for a project with none, and writes nothing", async () => {
      const a = await create("fe-open-none@example.com", "Fon");
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.foundation).toEqual([]);
      expect(await rowsOf(a.projectId)).toEqual([]);
    });

    it("returns the entries newest first by time, then by id, never by id alone", async () => {
      const a = await create("fe-open-order@example.com", "Foo");
      const at = Date.now();
      // The older row has the larger id and the newer one the smaller.
      await t.admin.insert(businessFoundationEntry).values([
        {
          id: "zzzz-older",
          workspaceId: a.workspaceId,
          projectId: a.projectId,
          node: "identity-frame",
          kind: "skipped",
          payload: {},
          createdBy: a.user.id,
          createdAt: new Date(at - 60_000),
        },
        {
          id: "aaaa-newer",
          workspaceId: a.workspaceId,
          projectId: a.projectId,
          node: "identity-frame",
          kind: "given",
          payload: { axes },
          createdBy: a.user.id,
          createdAt: new Date(at),
        },
      ]);
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.foundation.map((e) => e.id)).toEqual(["aaaa-newer", "zzzz-older"]);
      expect(opened.foundation[0]).toMatchObject({
        node: "identity-frame",
        kind: "given",
        payload: { axes },
        createdAt: new Date(at).toISOString(),
      });
    });

    it("breaks a tie in time by the larger id first", async () => {
      const a = await create("fe-open-tie@example.com", "Fti");
      const at = new Date(Date.now());
      await t.admin.insert(businessFoundationEntry).values([
        {
          id: "aaaa-tie",
          workspaceId: a.workspaceId,
          projectId: a.projectId,
          node: "identity-frame",
          kind: "skipped",
          payload: {},
          createdBy: a.user.id,
          createdAt: at,
        },
        {
          id: "zzzz-tie",
          workspaceId: a.workspaceId,
          projectId: a.projectId,
          node: "identity-frame",
          kind: "given",
          payload: { axes },
          createdBy: a.user.id,
          createdAt: at,
        },
      ]);
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.foundation.map((e) => e.id)).toEqual(["zzzz-tie", "aaaa-tie"]);
    });

    it("keeps one project's entries out of another project's of the same workspace", async () => {
      const a = await create("fe-open-iso@example.com", "Foi");
      const { projectId: other } = await business.create(a.headers, a.workspaceId, {
        projectName: "Other",
        idea: "another",
      });
      await foundation.enter(a.headers, a.workspaceId, skip(a.projectId));
      expect((await business.open(a.headers, a.workspaceId, other)).foundation).toEqual([]);
    });

    it("shows an entry row changed outside the app as invalid, never as an answer", async () => {
      const a = await create("fe-open-tamper@example.com", "Fot");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      // The table holds the text bounds, not the axes: a given row with no axes is for the stored
      // form to refuse.
      await t.admin
        .update(businessFoundationEntry)
        .set({ payload: { person: PERSON } })
        .where(eq(businessFoundationEntry.projectId, a.projectId));
      const error = await refusal(business.open(a.headers, a.workspaceId, a.projectId));
      expect(error.reason).toBe("invalid-stored");
      expect(JSON.stringify(error)).not.toContain(PERSON);
    });
  });

  // ORV-295 (slice of ORV-291, PR 2), T30, rows 15, 18, 20 and 21 at the unchanged service: the
  // architecture and name arms reach it through `checkEntry` and `entryAllowed`.
  describe("architecture and name entries", () => {
    const answer = (projectId: string, subBrands: boolean) => ({
      projectId,
      node: "architecture",
      kind: "answered",
      payload: { subBrands },
    });
    const named = (projectId: string, name: string) => ({
      projectId,
      node: "name",
      kind: "given",
      payload: { name },
    });

    it("saves the answer no as one row with no derived value, made by the session's user", async () => {
      const a = await create("fe-arch-save@example.com", "Fas");
      expect(await foundation.enter(a.headers, a.workspaceId, answer(a.projectId, false))).toEqual({
        node: "architecture",
        kind: "answered",
      });
      const rows = await rowsOf(a.projectId);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        node: "architecture",
        kind: "answered",
        payload: { subBrands: false },
        createdBy: a.user.id,
      });
      expect(JSON.stringify(rows[0]?.payload)).not.toContain("single");
    });

    it("saves a working name trimmed, as typed otherwise, with Thai whole", async () => {
      const a = await create("fe-name-save@example.com", "Fns");
      await foundation.enter(a.headers, a.workspaceId, named(a.projectId, "  ORIVILO  "));
      expect((await rowsOf(a.projectId)).map((r) => [r.node, r.kind, r.payload])).toEqual([
        ["name", "given", { name: "ORIVILO" }],
      ]);
      const b = await create("fe-name-thai@example.com", "Fnt");
      await foundation.enter(b.headers, b.workspaceId, named(b.projectId, "ก".repeat(60)));
      expect((await rowsOf(b.projectId))[0]?.payload).toEqual({ name: "ก".repeat(60) });
    });

    it("saves a name and an answer while positioning is not decided, and still refuses the personality", async () => {
      const a = await create("fe-name-wait@example.com", "Fnw", "none");
      await foundation.enter(a.headers, a.workspaceId, named(a.projectId, "ORIVILO"));
      await foundation.enter(a.headers, a.workspaceId, answer(a.projectId, false));
      expect(
        (await refusal(foundation.enter(a.headers, a.workspaceId, given(a.projectId)))).reason,
      ).toBe("out-of-order");
      expect((await rowsOf(a.projectId)).map((r) => r.node).sort()).toEqual([
        "architecture",
        "name",
      ]);
    });

    it("refuses a second answer, and keeps what was saved", async () => {
      const a = await create("fe-arch-twice@example.com", "Fat");
      await foundation.enter(a.headers, a.workspaceId, answer(a.projectId, true));
      await foundation.enter(a.headers, a.workspaceId, named(a.projectId, "First"));
      for (const entry of [answer(a.projectId, true), answer(a.projectId, false)]) {
        expect((await refusal(foundation.enter(a.headers, a.workspaceId, entry))).reason).toBe(
          "out-of-order",
        );
      }
      expect((await rowsOf(a.projectId)).map((r) => [r.node, r.payload]).sort()).toEqual([
        ["architecture", { subBrands: true }],
        ["name", { name: "First" }],
      ]);
    });

    it("gives a member of B entering on A's project the same not-found as an unknown id, for each arm", async () => {
      const a = await create("fe-an-nf-a@example.com", "Fan");
      const b = await signIn("fe-an-nf-b@example.com", "Fbn");
      const unknownId = "00000000-0000-4000-8000-000000000000";
      for (const make of [
        (id: string) => answer(id, false),
        (id: string) => named(id, "ORIVILO"),
      ]) {
        const other = await refusal(foundation.enter(b.headers, b.workspaceId, make(a.projectId)));
        const unknown = await refusal(foundation.enter(b.headers, b.workspaceId, make(unknownId)));
        expect([other.reason, unknown.reason]).toEqual(["not-found", "not-found"]);
        expect(unknown.message).toBe(other.message);
      }
      expect(await rowsOf(a.projectId)).toEqual([]);
    });

    it("refuses what the check refuses, writes nothing, and holds the name out of the error", async () => {
      const a = await create("fe-an-input@example.com", "Fai");
      for (const bad of [
        named(a.projectId, "   "),
        named(a.projectId, `SECRET-NAME-${"x".repeat(61)}`),
        { ...answer(a.projectId, false), payload: { subBrands: "no" } },
        { projectId: a.projectId, node: "name", kind: "skipped", payload: {} },
      ]) {
        const error = await refusal(foundation.enter(a.headers, a.workspaceId, bad));
        expect(error.reason).toBe("invalid-input");
        expect(JSON.stringify(error)).not.toContain("SECRET-NAME");
      }
      expect(await rowsOf(a.projectId)).toEqual([]);
    });

    it("opens with the three nodes' entries newest first and reads each through the stored schema", async () => {
      const a = await create("fe-an-open@example.com", "Fao");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      await foundation.enter(a.headers, a.workspaceId, answer(a.projectId, false));
      await foundation.enter(a.headers, a.workspaceId, named(a.projectId, "ORIVILO"));
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.foundation.map((e) => e.node)).toEqual([
        "name",
        "architecture",
        "identity-frame",
      ]);
      expect(opened.foundation[0]).toMatchObject({ kind: "given", payload: { name: "ORIVILO" } });
      expect(opened.foundation[1]).toMatchObject({
        kind: "answered",
        payload: { subBrands: false },
      });
    });

    it("shows an answer row changed outside the app as invalid, never as an answer", async () => {
      const a = await create("fe-an-tamper@example.com", "Fat2");
      await foundation.enter(a.headers, a.workspaceId, answer(a.projectId, false));
      // The table holds the text bounds, not the boolean: the stored form refuses a text answer.
      await t.admin
        .update(businessFoundationEntry)
        .set({ payload: { subBrands: "no" } })
        .where(eq(businessFoundationEntry.projectId, a.projectId));
      const error = await refusal(business.open(a.headers, a.workspaceId, a.projectId));
      expect(error.reason).toBe("invalid-stored");
    });
  });

  // ORV-298 T17, rows 3 and 10: the lineup of competitor colours.
  describe("lineup saved in the workspace", () => {
    const lineupOf = (projectId: string, lineup: unknown = STAND_IN_LINEUP, over = {}) => ({
      projectId,
      node: "competitive-frame",
      kind: "lineup",
      payload: { lineup },
      ...over,
    });

    it("saves one row of seven entries, colours upper case, made by the session's user", async () => {
      const a = await create("fe-lineup-save@example.com", "Fls");
      const lower = STAND_IN_LINEUP.map((row) => ({
        name: `  ${row.name}  `,
        hex: row.hex.toLowerCase(),
      }));
      // The service takes the app's own check: the colours are upper-cased and the names trimmed.
      expect(
        await foundation.enter(a.headers, a.workspaceId, lineupOf(a.projectId, lower)),
      ).toEqual({
        node: "competitive-frame",
        kind: "lineup",
      });
      const rows = await rowsOf(a.projectId);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        node: "competitive-frame",
        kind: "lineup",
        payload: { lineup: STAND_IN_LINEUP },
        createdBy: a.user.id,
      });
    });

    it("saves while positioning is not decided, and opens through the stored schema", async () => {
      const a = await create("fe-lineup-wait@example.com", "Flw", "none");
      await foundation.enter(a.headers, a.workspaceId, lineupOf(a.projectId));
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.foundation).toHaveLength(1);
      expect(opened.foundation[0]).toMatchObject({
        node: "competitive-frame",
        kind: "lineup",
        payload: { lineup: STAND_IN_LINEUP },
      });
    });

    it("refuses what the check refuses, writes nothing, and holds the names out of the error", async () => {
      const a = await create("fe-lineup-input@example.com", "Fli");
      const secret = [{ name: "SECRET-RIVAL", hex: "#ZZZZZZ" }];
      for (const bad of [
        lineupOf(a.projectId, secret),
        lineupOf(a.projectId, []),
        lineupOf(a.projectId, [
          { name: "SECRET-RIVAL", hex: "#111111" },
          { name: "secret-rival", hex: "#222222" },
        ]),
        lineupOf(a.projectId, [{ name: "x".repeat(61), hex: "#111111" }]),
        { projectId: a.projectId, node: "competitive-frame", kind: "skipped", payload: {} },
        {
          projectId: a.projectId,
          node: "color",
          kind: "lineup",
          payload: { lineup: STAND_IN_LINEUP },
        },
      ]) {
        const error = await refusal(foundation.enter(a.headers, a.workspaceId, bad));
        expect(error.reason).toBe("invalid-input");
        expect(JSON.stringify(error)).not.toContain("SECRET-RIVAL");
        expect(JSON.stringify(error)).not.toContain("#ZZZZZZ");
      }
      expect(await rowsOf(a.projectId)).toEqual([]);
    });
  });

  describe("another workspace reads as not found (lineup)", () => {
    it("gives a member of B entering a lineup on A's project the same not-found as an unknown id", async () => {
      const a = await create("fe-lineup-nf-a@example.com", "Fla");
      const b = await signIn("fe-lineup-nf-b@example.com", "Flb");
      const make = (projectId: string) => ({
        projectId,
        node: "competitive-frame",
        kind: "lineup",
        payload: { lineup: STAND_IN_LINEUP },
      });
      const other = await refusal(foundation.enter(b.headers, b.workspaceId, make(a.projectId)));
      const unknown = await refusal(
        foundation.enter(b.headers, b.workspaceId, make("00000000-0000-4000-8000-000000000000")),
      );
      expect([other.reason, unknown.reason]).toEqual(["not-found", "not-found"]);
      expect(unknown.message).toBe(other.message);
      expect(await rowsOf(a.projectId)).toEqual([]);
    });
  });

  // ORV-321 (ADR 0023, tech notes sections 3.5 and 10.1, rows 44 and 45): a lineup saved again is a
  // new row, and every read returns the newest row of each pair, never an earlier lineup.
  describe("a lineup saved again", () => {
    const lineupOf = (projectId: string, lineup: unknown) => ({
      projectId,
      node: "competitive-frame",
      kind: "lineup",
      payload: { lineup },
    });
    const one = (name: string, hex: string) => [{ name, hex }];

    it("the newest lineup is the one read", async () => {
      const a = await create("fe-lineup-newest@example.com", "Fln");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      await foundation.enter(a.headers, a.workspaceId, {
        projectId: a.projectId,
        node: "color",
        kind: "own",
        payload: { hex: "#7A22C7" },
      });
      // Row 45: the seven of the ORV-20 stand-in lineup, then five of them, then those five with
      // one lime entry added.
      const first = STAND_IN_LINEUP;
      const second = STAND_IN_LINEUP.filter(
        (row) => row.name !== "stand-in-b" && row.name !== "stand-in-c",
      );
      const third = [...second, ...one("lime-a", "#84CC16")];
      for (const lineup of [first, second, third]) {
        expect(
          await foundation.enter(a.headers, a.workspaceId, lineupOf(a.projectId, lineup)),
        ).toEqual({ node: "competitive-frame", kind: "lineup" });
      }
      expect((await rowsOf(a.projectId)).filter((r) => r.kind === "lineup")).toHaveLength(3);

      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      const lineups = opened.foundation.filter((e) => e.kind === "lineup");
      expect(lineups).toHaveLength(1);
      expect(lineups[0]?.payload).toEqual({ lineup: third });
      // One row per pair: the lineup, the personality and the owner's colour, nothing else.
      expect(opened.foundation.map((e) => `${e.node}/${e.kind}`).sort()).toEqual([
        "color/own",
        "competitive-frame/lineup",
        "identity-frame/given",
      ]);

      // F3: the third saved again is answered as saved and inserts no row.
      expect(
        await foundation.enter(a.headers, a.workspaceId, lineupOf(a.projectId, third)),
      ).toEqual({ node: "competitive-frame", kind: "lineup" });
      expect((await rowsOf(a.projectId)).filter((r) => r.kind === "lineup")).toHaveLength(3);
      // A lineup that differs only by a name's case is a change, and the first again is one too.
      await foundation.enter(
        a.headers,
        a.workspaceId,
        lineupOf(a.projectId, [...second, ...one("LIME-A", "#84CC16")]),
      );
      await foundation.enter(a.headers, a.workspaceId, lineupOf(a.projectId, first));
      expect((await rowsOf(a.projectId)).filter((r) => r.kind === "lineup")).toHaveLength(5);
      const again = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(again.foundation.filter((e) => e.kind === "lineup").map((e) => e.payload)).toEqual([
        { lineup: first },
      ]);
    });

    it("25 saved lineups leave the personality and the owner's colour in the read", async () => {
      const a = await create("fe-lineup-many@example.com", "Flm");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      await foundation.enter(a.headers, a.workspaceId, {
        projectId: a.projectId,
        node: "color",
        kind: "own",
        payload: { hex: "#7A22C7" },
      });
      // 25 rows, a fourth over the read's limit of 24 rows, all newer than the two entries above.
      await t.admin.insert(businessFoundationEntry).values(
        Array.from({ length: 25 }, (_, i) => ({
          id: `many-${a.projectId}-${String(i).padStart(2, "0")}`,
          workspaceId: a.workspaceId,
          projectId: a.projectId,
          node: "competitive-frame",
          kind: "lineup",
          payload: { lineup: one(`Rival ${i}`, "#445566") },
          createdBy: a.user.id,
          createdAt: new Date(Date.now() + 1000 * (i + 1)),
        })),
      );
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.foundation.map((e) => `${e.node}/${e.kind}`).sort()).toEqual([
        "color/own",
        "competitive-frame/lineup",
        "identity-frame/given",
      ]);
      expect(opened.foundation.find((e) => e.kind === "lineup")?.payload).toEqual({
        lineup: one("Rival 24", "#445566"),
      });
    });

    it("breaks a tie in time between two lineup rows by the larger id", async () => {
      const a = await create("fe-lineup-tie@example.com", "Flti");
      const at = new Date(Date.now());
      await t.admin.insert(businessFoundationEntry).values(
        ["zzzz-lineup-tie", "aaaa-lineup-tie"].map((id) => ({
          id,
          workspaceId: a.workspaceId,
          projectId: a.projectId,
          node: "competitive-frame",
          kind: "lineup",
          payload: { lineup: one(id, "#445566") },
          createdBy: a.user.id,
          createdAt: at,
        })),
      );
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.foundation.map((e) => e.id)).toEqual(["zzzz-lineup-tie"]);
    });

    it("saves a lineup change in any state of the node", async () => {
      const a = await create("fe-lineup-states@example.com", "Fls2", "none");
      await foundation.enter(a.headers, a.workspaceId, lineupOf(a.projectId, one("A", "#111111")));
      await foundation.enter(a.headers, a.workspaceId, lineupOf(a.projectId, one("B", "#222222")));
      expect((await rowsOf(a.projectId)).filter((r) => r.kind === "lineup")).toHaveLength(2);
    });

    it("a changed lineup stays in its workspace", async () => {
      const a = await create("fe-lineup-ws-a@example.com", "Flwa");
      const b = await signIn("fe-lineup-ws-b@example.com", "Flwb");
      const stored = one("Stand-in A", "#111111");
      await foundation.enter(a.headers, a.workspaceId, lineupOf(a.projectId, stored));
      const change = lineupOf(a.projectId, one("SECRET-CHANGE", "#999999"));
      const other = await refusal(foundation.enter(b.headers, b.workspaceId, change));
      const unknown = await refusal(
        foundation.enter(b.headers, b.workspaceId, {
          ...change,
          projectId: "00000000-0000-4000-8000-000000000000",
        }),
      );
      expect([other.reason, unknown.reason]).toEqual(["not-found", "not-found"]);
      expect(unknown.message).toBe(other.message);
      expect(JSON.stringify(other)).not.toContain("SECRET-CHANGE");
      // The stored lineup is unchanged, and B reads it nowhere: no row of it, no entry in B's open.
      expect((await rowsOf(a.projectId)).map((r) => r.payload)).toEqual([{ lineup: stored }]);
      const read = await refusal(business.open(b.headers, b.workspaceId, a.projectId));
      expect(read.reason).toBe("not-found");
      // The equal lineup of another workspace is not-found too, never "saved".
      const equal = await refusal(
        foundation.enter(b.headers, b.workspaceId, lineupOf(a.projectId, stored)),
      );
      expect(equal.reason).toBe("not-found");
    });
  });

  // ORV-321 tech notes sections 3.2 and 10.1, row 19: the owner's own colour.
  describe("own colour saved in the workspace", () => {
    const own = (projectId: string, hex: unknown = "#7A22C7") => ({
      projectId,
      node: "color",
      kind: "own",
      payload: { hex },
    });

    it("an own colour can be saved again and stays in its workspace", async () => {
      const a = await create("fe-own@example.com", "Fown");
      const b = await signIn("fe-own-colour-b@example.com", "Fownb");
      const code = async (run: Promise<unknown>) => {
        const error = await run.then(
          () => null,
          (e: unknown) => e,
        );
        return (error as { cause?: { code?: string } } | null)?.cause?.code;
      };

      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      // Row 19's direct insert of a colour with no hash: the table refuses it (the hex check).
      expect(
        await code(
          t.admin.insert(businessFoundationEntry).values({
            id: "fe-own-direct",
            workspaceId: a.workspaceId,
            projectId: a.projectId,
            node: "color",
            kind: "own",
            payload: { hex: "7A22C7" },
            createdBy: a.user.id,
          }),
        ),
      ).toBe("23514");

      // The service takes the app's own check: a lower-case colour is saved upper case.
      expect(await foundation.enter(a.headers, a.workspaceId, own(a.projectId, "#7a22c7"))).toEqual(
        {
          node: "color",
          kind: "own",
        },
      );
      const colours = (await rowsOf(a.projectId)).filter((r) => r.node === "color");
      expect(colours).toHaveLength(1);
      expect(colours[0]).toMatchObject({
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        kind: "own",
        payload: { hex: "#7A22C7" },
        createdBy: a.user.id,
      });

      // ORV-363: a second colour is one more row, and the read returns the newest.
      await foundation.enter(a.headers, a.workspaceId, own(a.projectId, "#112233"));
      expect(
        (await rowsOf(a.projectId)).filter((r) => r.node === "color").map((r) => r.payload),
      ).toEqual(expect.arrayContaining([{ hex: "#7A22C7" }, { hex: "#112233" }]));

      // It opens through the stored schema, beside the personality.
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.foundation.map((e) => [e.node, e.kind]).sort()).toEqual([
        ["color", "own"],
        ["identity-frame", "given"],
      ]);

      // A member of another workspace gets the one not-found, the same as for an unknown id.
      const other = await refusal(foundation.enter(b.headers, b.workspaceId, own(a.projectId)));
      const unknown = await refusal(
        foundation.enter(b.headers, b.workspaceId, own("00000000-0000-4000-8000-000000000000")),
      );
      expect([other.reason, unknown.reason]).toEqual(["not-found", "not-found"]);
      expect(unknown.message).toBe(other.message);
      expect(
        (await rowsOf(a.projectId)).filter((r) => r.node === "color").map((r) => r.payload),
      ).toHaveLength(2);
      const read = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(read.foundation.filter((e) => e.node === "color").map((e) => e.payload)).toEqual([
        { hex: "#112233" },
      ]);
    });

    it("takes an own colour before any other answer (ORV-363)", async () => {
      const a = await create("fe-own-first@example.com", "Fownf", "none");
      await foundation.enter(a.headers, a.workspaceId, own(a.projectId));
      expect((await rowsOf(a.projectId)).map((r) => r.payload)).toEqual([{ hex: "#7A22C7" }]);
    });

    it("refuses what the check refuses, writes nothing, and holds the colour out of the error", async () => {
      const a = await create("fe-own-input@example.com", "Fowni");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      for (const hex of ["7A22C7", "#7A22C7;background:url(SECRET)", "#7A22C7\n", 7938759, null]) {
        const error = await refusal(
          foundation.enter(a.headers, a.workspaceId, own(a.projectId, hex)),
        );
        expect(error.reason).toBe("invalid-input");
        expect(JSON.stringify(error)).not.toContain("SECRET");
        expect(JSON.stringify(error)).not.toContain("7A22C7");
      }
      expect((await rowsOf(a.projectId)).filter((r) => r.node === "color")).toEqual([]);
    });
  });

  // ORV-363 tech notes section 6 (rows 2 and 4): a pick is copied from storage by the server.
  describe("a picked colour", () => {
    const answers = { idea: "Roasted coffee for office workers" };
    const offers = [
      ["#2F6B4F", "Tea green"],
      ["#2E3A87", "Night blue"],
    ] as const;
    const recordFor = (intakeId: string, coreIdea: string | null = null) =>
      draftColors(
        {
          intake: answers,
          intakeId,
          sources: {
            personality: null,
            positioning: { status: "agreed", statement: STATEMENT },
            coreIdea: coreIdea === null ? null : { status: "agreed", statement: coreIdea },
          },
        },
        {
          complete: async () =>
            JSON.stringify({
              offers: offers.map(([hex, name]) => ({
                hex,
                name,
                reason: "From the coffee.",
                quote: { answer: "idea", text: "coffee" },
              })),
            }),
          model: "anthropic/claude-sonnet-5.5",
        },
      );
    const deps = () => ({
      db: t.app,
      getSession: (headers: Headers) => auth.api.getSession({ headers }),
    });
    const intakeOf = async (projectId: string) => {
      const [row] = await t.admin
        .select({ id: businessIntake.id })
        .from(businessIntake)
        .where(eq(businessIntake.projectId, projectId));
      return row?.id ?? "";
    };
    const drafted = async (email: string, coreIdea: string | null = null) => {
      const a = await create(email, "Pick");
      const intakeId = await intakeOf(a.projectId);
      const { draftId } = await colorDraftService(deps()).save(
        a.headers,
        a.workspaceId,
        await recordFor(intakeId, coreIdea),
      );
      return { ...a, intakeId, draftId };
    };
    const pick = (projectId: string, payload: Record<string, unknown>) => ({
      projectId,
      node: "color",
      kind: "own",
      payload,
    });
    const colours = async (projectId: string) =>
      (await rowsOf(projectId)).filter((r) => r.node === "color").map((r) => r.payload);
    const ON = { positioning: STATEMENT, personality: null, coreIdea: null };
    const picked = (draftId: string, option: 1 | 2) => ({
      hex: offers[option === 1 ? 0 : 1][0],
      name: offers[option === 1 ? 0 : 1][1],
      draft: { id: draftId, option, as: "picked" },
      on: ON,
    });

    it("copies the hex and the name from the stored draft, with what it rested on", async () => {
      const a = await drafted("fe-colour-pick@example.com");
      await foundation.enter(
        a.headers,
        a.workspaceId,
        pick(a.projectId, { hex: "#2e3a87", draft: { id: a.draftId, option: 2 } }),
      );
      expect(await colours(a.projectId)).toEqual([picked(a.draftId, 2)]);
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.foundation[0]?.payload).toEqual(picked(a.draftId, 2));
      expect(opened.draftModels).toEqual({ [a.draftId]: "anthropic/claude-sonnet-5.5" });
      // The draft at hand is the one picked from: nothing is read twice.
      expect(opened.pickedColorDraft).toBeNull();
    });

    it("stores a typed hex that equals an offer at hand as picked", async () => {
      const a = await drafted("fe-colour-pick-typed@example.com");
      await foundation.enter(a.headers, a.workspaceId, pick(a.projectId, { hex: "#2F6B4F" }));
      expect(await colours(a.projectId)).toEqual([picked(a.draftId, 1)]);
    });

    it("records the core idea now on a pick", async () => {
      const a = await drafted("fe-colour-pick-idea@example.com", "Mornings made plain");
      // A core idea is allowed once the personality is answered or skipped.
      await foundation.enter(a.headers, a.workspaceId, skip(a.projectId));
      await foundation.enter(a.headers, a.workspaceId, {
        projectId: a.projectId,
        node: "core-idea",
        kind: "written",
        payload: { statement: "Mornings made plain" },
      });
      await foundation.enter(a.headers, a.workspaceId, pick(a.projectId, { hex: "#2F6B4F" }));
      expect(await colours(a.projectId)).toMatchObject([
        { on: { coreIdea: "Mornings made plain" } },
      ]);
    });

    it("picks from a named draft that is not the one at hand, and opens with its reason", async () => {
      const a = await drafted("fe-colour-pick-older@example.com");
      await foundation.enter(
        a.headers,
        a.workspaceId,
        pick(a.projectId, { hex: "#2E3A87", draft: { id: a.draftId, option: 2 } }),
      );
      // A newer draft of another basis, and no draft rests on what is now once the idea moves.
      const { draftId: newer } = await colorDraftService(deps()).save(
        a.headers,
        a.workspaceId,
        await recordFor(a.intakeId, "Mornings made plain"),
      );
      // A core idea is allowed once the personality is answered or skipped.
      await foundation.enter(a.headers, a.workspaceId, skip(a.projectId));
      await foundation.enter(a.headers, a.workspaceId, {
        projectId: a.projectId,
        node: "core-idea",
        kind: "written",
        payload: { statement: "Mornings made plain" },
      });
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.colorDraft?.id).toBe(newer);
      expect(opened.pickedColorDraft?.id).toBe(a.draftId);
      expect(Object.keys(opened.draftModels)).toEqual([a.draftId]);
      await foundation.enter(
        a.headers,
        a.workspaceId,
        pick(a.projectId, { hex: "#2F6B4F", draft: { id: a.draftId, option: 1 } }),
      );
      expect((await colours(a.projectId)).map((p) => (p as { draft: unknown }).draft)).toEqual(
        expect.arrayContaining([{ id: a.draftId, option: 1, as: "picked" }]),
      );
    });

    it("keeps a pick and its reason after a new intake, takes it again, and no pick of another old draft", async () => {
      const a = await drafted("fe-colour-pick-intake@example.com");
      await foundation.enter(
        a.headers,
        a.workspaceId,
        pick(a.projectId, { hex: "#2F6B4F", draft: { id: a.draftId, option: 1 } }),
      );
      const { draftId: beside } = await colorDraftService(deps()).save(
        a.headers,
        a.workspaceId,
        await recordFor(a.intakeId),
      );
      await t.admin.insert(businessIntake).values({
        id: "fe-colour-pick-second-intake",
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        version: "intake-1",
        idea: "Tea for the hills",
        createdBy: a.user.id,
      });
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.colorDraft).toBeNull();
      expect(opened.pickedColorDraft?.id).toBe(a.draftId);
      expect(Object.keys(opened.draftModels)).toEqual([a.draftId]);
      const error = await refusal(
        foundation.enter(
          a.headers,
          a.workspaceId,
          pick(a.projectId, { hex: "#2F6B4F", draft: { id: beside, option: 1 } }),
        ),
      );
      expect(error.reason).toBe("not-found");
      expect(await colours(a.projectId)).toHaveLength(1);
      // `keep-1`: the colour in use is saved again as the pick it is, on what is agreed now.
      await foundation.enter(a.headers, a.workspaceId, pick(a.projectId, { hex: "#2F6B4F" }));
      const kept = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(kept.foundation[0]?.payload).toEqual({
        ...picked(a.draftId, 1),
        on: { ...ON, positioning: null },
      });
      expect(kept.pickedColorDraft?.id).toBe(a.draftId);
      expect(await colours(a.projectId)).toHaveLength(2);
    });

    // One not-found for every draft that is not this project's to pick from.
    it("answers not-found for another hex, a missing option and another's draft, and saves nothing", async () => {
      const a = await drafted("fe-colour-pick-nf-a@example.com");
      const b = await drafted("fe-colour-pick-nf-b@example.com");
      const other = await business.create(a.headers, a.workspaceId, {
        projectName: "Second",
        ...answers,
      });
      const { draftId: sibling } = await colorDraftService(deps()).save(
        a.headers,
        a.workspaceId,
        await recordFor(await intakeOf(other.projectId)),
      );
      const messages = new Set<string>();
      for (const [hex, id, option] of [
        ["#2E3A87", a.draftId, 1],
        ["#112233", a.draftId, 1],
        ["#2F6B4F", a.draftId, 3],
        ["#2F6B4F", b.draftId, 1],
        ["#2F6B4F", sibling, 1],
        ["#2F6B4F", "00000000-0000-4000-8000-000000000000", 1],
      ] as const) {
        const error = await refusal(
          foundation.enter(
            a.headers,
            a.workspaceId,
            pick(a.projectId, { hex, draft: { id, option } }),
          ),
        );
        expect(error.reason).toBe("not-found");
        messages.add(error.message);
      }
      expect(messages.size).toBe(1);
      expect(await colours(a.projectId)).toEqual([]);
    });

    it("refuses a client that sends name, as or on, and writes nothing", async () => {
      const a = await drafted("fe-colour-pick-extra@example.com");
      const ref = { id: a.draftId, option: 1 };
      for (const payload of [
        { hex: "#2F6B4F", draft: ref, name: "Mine" },
        { hex: "#2F6B4F", draft: { ...ref, as: "picked" } },
        { hex: "#2F6B4F", draft: ref, on: ON },
      ]) {
        const error = await refusal(
          foundation.enter(a.headers, a.workspaceId, pick(a.projectId, payload)),
        );
        expect(error.reason).toBe("invalid-input");
      }
      expect(await colours(a.projectId)).toEqual([]);
    });

    it("stores two picks made at once, and every read returns the same one", async () => {
      const a = await drafted("fe-colour-pick-race@example.com");
      await Promise.all(
        ([1, 2] as const).map((option) =>
          foundation.enter(
            a.headers,
            a.workspaceId,
            pick(a.projectId, {
              hex: offers[option === 1 ? 0 : 1][0],
              draft: { id: a.draftId, option },
            }),
          ),
        ),
      );
      expect(await colours(a.projectId)).toHaveLength(2);
      const reads = await Promise.all(
        [1, 2, 3].map(() => business.open(a.headers, a.workspaceId, a.projectId)),
      );
      const first = reads[0]?.foundation.filter((e) => e.node === "color");
      expect(first).toHaveLength(1);
      for (const read of reads) {
        expect(read.foundation.filter((e) => e.node === "color")).toEqual(first);
      }
    });
  });

  // ORV-298 PR 2, rows 18, 23 and 26: the scripts the brand writes in.
  describe("typography saved in the workspace", () => {
    const typed = (projectId: string, scripts: unknown = "thai-latin", over = {}) => ({
      projectId,
      node: "typography",
      kind: "answered",
      payload: { scripts },
      ...over,
    });

    it("saves one row with the answer, made by the session's user", async () => {
      const a = await create("fe-typo-save@example.com", "Fts");
      expect(await foundation.enter(a.headers, a.workspaceId, typed(a.projectId))).toEqual({
        node: "typography",
        kind: "answered",
      });
      const rows = await rowsOf(a.projectId);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        node: "typography",
        kind: "answered",
        payload: { scripts: "thai-latin" },
        createdBy: a.user.id,
      });
    });

    it("saves while positioning is skipped or not decided, and opens through the stored schema", async () => {
      for (const setup of ["none", "skipped"] as const) {
        const a = await create(`fe-typo-wait-${setup}@example.com`, "Ftw", setup);
        await foundation.enter(a.headers, a.workspaceId, typed(a.projectId, "latin"));
        const opened = await business.open(a.headers, a.workspaceId, a.projectId);
        expect(opened.foundation).toHaveLength(1);
        expect(opened.foundation[0]).toMatchObject({
          node: "typography",
          kind: "answered",
          payload: { scripts: "latin" },
        });
      }
    });

    it("refuses what the check refuses, writes nothing, and holds the answer out of the error", async () => {
      const a = await create("fe-typo-input@example.com", "Fti");
      for (const bad of [
        typed(a.projectId, "klingon-secret"),
        typed(a.projectId, "thai", { payload: {} }),
        typed(a.projectId, "thai", { kind: "skipped", payload: {} }),
        typed(a.projectId, "thai", { kind: "given" }),
        { ...typed(a.projectId, "thai"), source: "x" },
        {
          projectId: a.projectId,
          node: "typography",
          kind: "answered",
          payload: { scripts: "thai", locale: "th" },
        },
      ]) {
        const error = await refusal(foundation.enter(a.headers, a.workspaceId, bad));
        expect(error.reason).toBe("invalid-input");
        expect(JSON.stringify(error)).not.toContain("klingon-secret");
      }
      expect(await rowsOf(a.projectId)).toEqual([]);
    });

    it("gives a member of B entering on A's project the same not-found as an unknown id", async () => {
      const a = await create("fe-typo-nf-a@example.com", "Fta");
      const b = await signIn("fe-typo-nf-b@example.com", "Ftb");
      const other = await refusal(foundation.enter(b.headers, b.workspaceId, typed(a.projectId)));
      const unknown = await refusal(
        foundation.enter(b.headers, b.workspaceId, typed("00000000-0000-4000-8000-000000000000")),
      );
      expect([other.reason, unknown.reason]).toEqual(["not-found", "not-found"]);
      expect(unknown.message).toBe(other.message);
      expect(await rowsOf(a.projectId)).toEqual([]);
    });

    it("refuses a second answer as out-of-order and keeps the stored one unchanged", async () => {
      const a = await create("fe-typo-twice@example.com", "Ftt");
      await foundation.enter(a.headers, a.workspaceId, typed(a.projectId, "thai"));
      const error = await refusal(
        foundation.enter(a.headers, a.workspaceId, typed(a.projectId, "latin")),
      );
      expect(error.reason).toBe("out-of-order");
      expect((await rowsOf(a.projectId)).map((r) => r.payload)).toEqual([{ scripts: "thai" }]);
    });
  });

  // ORV-298 PR 3, rows 29, 31 and 34 (T37): whether the brand needs a small square mark, at the
  // unchanged service. The long-name refusal is `entryAllowed`'s, read from the stored name.
  describe("logo type saved in the workspace", () => {
    const logo = (projectId: string, appIcon: unknown = false, over = {}) => ({
      projectId,
      node: "logo-type",
      kind: "answered",
      payload: { appIcon },
      ...over,
    });
    const named = (projectId: string, name: string) => ({
      projectId,
      node: "name",
      kind: "given",
      payload: { name },
    });

    it("saves one row with the answer, made by the session's user", async () => {
      const a = await create("fe-logo-save@example.com", "Fls");
      await foundation.enter(a.headers, a.workspaceId, named(a.projectId, "ORIVILO"));
      expect(await foundation.enter(a.headers, a.workspaceId, logo(a.projectId, false))).toEqual({
        node: "logo-type",
        kind: "answered",
      });
      const rows = (await rowsOf(a.projectId)).filter((r) => r.node === "logo-type");
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        node: "logo-type",
        kind: "answered",
        payload: { appIcon: false },
        createdBy: a.user.id,
      });
    });

    it("saves the answer yes, and saves with no name or no positioning decision", async () => {
      for (const setup of ["agreed", "skipped", "none"] as const) {
        const a = await create(`fe-logo-wait-${setup}@example.com`, "Flw", setup);
        await foundation.enter(a.headers, a.workspaceId, logo(a.projectId, true));
        const opened = await business.open(a.headers, a.workspaceId, a.projectId);
        expect(opened.foundation).toHaveLength(1);
        expect(opened.foundation[0]).toMatchObject({
          node: "logo-type",
          kind: "answered",
          payload: { appIcon: true },
        });
      }
    });

    it("refuses what the check refuses, writes nothing, and holds the answer out of the error", async () => {
      const a = await create("fe-logo-input@example.com", "Fli");
      for (const bad of [
        logo(a.projectId, "klingon-secret"),
        logo(a.projectId, "yes"),
        logo(a.projectId, true, { payload: {} }),
        logo(a.projectId, true, { kind: "skipped", payload: {} }),
        logo(a.projectId, true, { kind: "given" }),
        { ...logo(a.projectId, true), source: "x" },
        { ...logo(a.projectId), payload: { appIcon: true, crowding: false } },
      ]) {
        const error = await refusal(foundation.enter(a.headers, a.workspaceId, bad));
        expect(error.reason).toBe("invalid-input");
        expect(JSON.stringify(error)).not.toContain("klingon-secret");
      }
      expect(await rowsOf(a.projectId)).toEqual([]);
    });

    it("refuses an answer for a long name as out-of-order, writes nothing, and quotes no name", async () => {
      const a = await create("fe-logo-long@example.com", "Fll");
      await foundation.enter(a.headers, a.workspaceId, named(a.projectId, "Chase Manhattan Bank"));
      const error = await refusal(foundation.enter(a.headers, a.workspaceId, logo(a.projectId)));
      expect(error.reason).toBe("out-of-order");
      expect(JSON.stringify(error)).not.toContain("Chase");
      expect((await rowsOf(a.projectId)).map((r) => r.node)).toEqual(["name"]);
    });

    it("takes an answer for a name of twelve and refuses one of thirteen, in grapheme clusters", async () => {
      const twelve = await create("fe-logo-12@example.com", "F12");
      await foundation.enter(
        twelve.headers,
        twelve.workspaceId,
        named(twelve.projectId, "ก".repeat(12)),
      );
      expect(
        await foundation.enter(twelve.headers, twelve.workspaceId, logo(twelve.projectId, true)),
      ).toEqual({ node: "logo-type", kind: "answered" });
      const thirteen = await create("fe-logo-13@example.com", "F13");
      await foundation.enter(
        thirteen.headers,
        thirteen.workspaceId,
        named(thirteen.projectId, "ก".repeat(13)),
      );
      const error = await refusal(
        foundation.enter(thirteen.headers, thirteen.workspaceId, logo(thirteen.projectId, true)),
      );
      expect(error.reason).toBe("out-of-order");
    });

    it("gives a member of B entering on A's project the same not-found as an unknown id", async () => {
      const a = await create("fe-logo-nf-a@example.com", "Fla");
      const b = await signIn("fe-logo-nf-b@example.com", "Flb");
      const other = await refusal(foundation.enter(b.headers, b.workspaceId, logo(a.projectId)));
      const unknown = await refusal(
        foundation.enter(b.headers, b.workspaceId, logo("00000000-0000-4000-8000-000000000000")),
      );
      expect([other.reason, unknown.reason]).toEqual(["not-found", "not-found"]);
      expect(unknown.message).toBe(other.message);
      expect(await rowsOf(a.projectId)).toEqual([]);
    });

    it("refuses a second answer as out-of-order and keeps the stored one unchanged", async () => {
      const a = await create("fe-logo-twice@example.com", "Flt");
      await foundation.enter(a.headers, a.workspaceId, logo(a.projectId, false));
      const error = await refusal(
        foundation.enter(a.headers, a.workspaceId, logo(a.projectId, true)),
      );
      expect(error.reason).toBe("out-of-order");
      expect((await rowsOf(a.projectId)).map((r) => r.payload)).toEqual([{ appIcon: false }]);
    });
  });

  // ORV-296 (slice of ORV-291, PR 3), T39, rows 26, 28, 29 and 32 at the unchanged service: the
  // core idea arms reach it through `checkEntry` and `entryAllowed`, and the table's pair and text
  // checks have held the node's pairs since PR 1 (no migration).
  describe("core idea entries", () => {
    const REMEMBER = "กาแฟที่ส่งถึงบ้านทันเวลา";
    const idea = (projectId: string, statement: string, remember?: string) => ({
      projectId,
      node: "core-idea",
      kind: "written",
      payload: remember === undefined ? { statement } : { statement, remember },
    });
    const ideaSkip = (projectId: string) => ({
      projectId,
      node: "core-idea",
      kind: "skipped",
      payload: {},
    });
    const rowsOfIdea = async (projectId: string) =>
      (await rowsOf(projectId)).filter((r) => r.node === "core-idea");

    it("saves a written idea trimmed, with the remember answer, made by the session's user", async () => {
      const a = await create("fe-idea-save@example.com", "Fis");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      expect(
        await foundation.enter(
          a.headers,
          a.workspaceId,
          idea(a.projectId, `  ${STATEMENT}  `, `  ${REMEMBER}  `),
        ),
      ).toEqual({ node: "core-idea", kind: "written" });
      const rows = await rowsOfIdea(a.projectId);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        node: "core-idea",
        kind: "written",
        payload: { statement: STATEMENT, remember: REMEMBER },
        createdBy: a.user.id,
      });
    });

    it("saves a written idea with no remember answer as the statement alone, and a skip as {}", async () => {
      const a = await create("fe-idea-bare@example.com", "Fib");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      await foundation.enter(a.headers, a.workspaceId, idea(a.projectId, STATEMENT, "   "));
      // `on` is what the idea rested on (ORV-362), not an answer.
      const on = { positioning: STATEMENT, personality: { axes, person: PERSON } };
      expect((await rowsOfIdea(a.projectId))[0]?.payload).toEqual({ statement: STATEMENT, on });
      const b = await create("fe-idea-skip@example.com", "Fik");
      await foundation.enter(b.headers, b.workspaceId, given(b.projectId));
      await foundation.enter(b.headers, b.workspaceId, ideaSkip(b.projectId));
      expect((await rowsOfIdea(b.projectId)).map((r) => [r.kind, r.payload])).toEqual([
        ["skipped", {}],
      ]);
    });

    it("row 28: a skip, then a written idea: two rows, and open returns the written one first", async () => {
      const a = await create("fe-idea-then@example.com", "Fit");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      await foundation.enter(a.headers, a.workspaceId, ideaSkip(a.projectId));
      await foundation.enter(a.headers, a.workspaceId, idea(a.projectId, STATEMENT));
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.foundation.filter((e) => e.node === "core-idea").map((e) => e.kind)).toEqual([
        "written",
        "skipped",
      ]);
    }, 60_000);

    it("row 29: waits while a block cause exists, and saves nothing", async () => {
      // Positioning agreed and no personality entry; no positioning choice; positioning stale.
      const noPersonality = await create("fe-idea-w1@example.com", "Fw1");
      const noPositioning = await create("fe-idea-w2@example.com", "Fw2", "none");
      const stale = await create("fe-idea-w3@example.com", "Fw3");
      await foundation.enter(stale.headers, stale.workspaceId, given(stale.projectId));
      await t.admin.insert(businessIntake).values({
        id: "bi-fe-idea-stale",
        workspaceId: stale.workspaceId,
        projectId: stale.projectId,
        version: "intake-1",
        idea: "a newer idea",
        createdBy: stale.user.id,
        createdAt: new Date(Date.now() + 60_000),
      });
      for (const a of [noPersonality, noPositioning, stale]) {
        for (const entry of [idea(a.projectId, STATEMENT, REMEMBER), ideaSkip(a.projectId)]) {
          const error = await refusal(foundation.enter(a.headers, a.workspaceId, entry));
          expect(error.reason).toBe("out-of-order");
          expect(JSON.stringify(error)).not.toContain(STATEMENT);
        }
        expect(await rowsOfIdea(a.projectId)).toEqual([]);
      }
    });

    it("saves both while positioning is skipped and the personality is given or skipped", async () => {
      const a = await create("fe-idea-ps@example.com", "Fps", "skipped");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      await foundation.enter(a.headers, a.workspaceId, ideaSkip(a.projectId));
      await foundation.enter(a.headers, a.workspaceId, idea(a.projectId, STATEMENT));
      const b = await create("fe-idea-pk@example.com", "Fpk");
      await foundation.enter(b.headers, b.workspaceId, skip(b.projectId));
      await foundation.enter(b.headers, b.workspaceId, idea(b.projectId, STATEMENT));
      expect((await rowsOfIdea(a.projectId)).map((r) => r.kind).sort()).toEqual([
        "skipped",
        "written",
      ]);
      expect((await rowsOfIdea(b.projectId)).map((r) => r.kind)).toEqual(["written"]);
    });

    it("row 32: after a written idea, a skipped entry is refused and the idea stays", async () => {
      const a = await create("fe-idea-stays@example.com", "Fiy");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      await foundation.enter(a.headers, a.workspaceId, idea(a.projectId, STATEMENT, REMEMBER));
      expect(
        (await refusal(foundation.enter(a.headers, a.workspaceId, ideaSkip(a.projectId)))).reason,
      ).toBe("out-of-order");
      const rows = await rowsOfIdea(a.projectId);
      expect(rows.map((r) => [r.kind, r.payload])).toEqual([
        [
          "written",
          {
            statement: STATEMENT,
            remember: REMEMBER,
            on: { positioning: STATEMENT, personality: { axes, person: PERSON } },
          },
        ],
      ]);
      const b = await create("fe-idea-stays2@example.com", "Fy2");
      await foundation.enter(b.headers, b.workspaceId, given(b.projectId));
      await foundation.enter(b.headers, b.workspaceId, ideaSkip(b.projectId));
      expect(
        (await refusal(foundation.enter(b.headers, b.workspaceId, ideaSkip(b.projectId)))).reason,
      ).toBe("out-of-order");
    });

    it("row 32: a member of B entering on A's project gets the same not-found as an unknown id", async () => {
      const a = await create("fe-idea-nf-a@example.com", "Fna");
      const b = await signIn("fe-idea-nf-b@example.com", "Fnb");
      const unknownId = "00000000-0000-4000-8000-000000000000";
      for (const make of [(id: string) => idea(id, STATEMENT), (id: string) => ideaSkip(id)]) {
        const other = await refusal(foundation.enter(b.headers, b.workspaceId, make(a.projectId)));
        const unknown = await refusal(foundation.enter(b.headers, b.workspaceId, make(unknownId)));
        expect([other.reason, unknown.reason]).toEqual(["not-found", "not-found"]);
        expect(unknown.message).toBe(other.message);
      }
      expect(await rowsOf(a.projectId)).toEqual([]);
    });

    it("refuses what the check refuses, writes nothing, and holds the idea out of the error", async () => {
      const a = await create("fe-idea-input@example.com", "Fii");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      for (const bad of [
        idea(a.projectId, "   "),
        idea(a.projectId, `SECRET-IDEA-${"x".repeat(301)}`),
        idea(a.projectId, "ok", "x".repeat(2001)),
        { ...idea(a.projectId, "SECRET-IDEA"), kind: "picked" },
        { ...ideaSkip(a.projectId), payload: { statement: "SECRET-IDEA" } },
      ]) {
        const error = await refusal(foundation.enter(a.headers, a.workspaceId, bad));
        expect(error.reason).toBe("invalid-input");
        expect(JSON.stringify(error)).not.toContain("SECRET-IDEA");
      }
      expect(await rowsOfIdea(a.projectId)).toEqual([]);
    });

    it("opens with the four nodes' entries newest first and reads each through the stored schema", async () => {
      const a = await create("fe-idea-open@example.com", "Fio");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      await foundation.enter(a.headers, a.workspaceId, idea(a.projectId, STATEMENT, REMEMBER));
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.foundation.map((e) => e.node)).toEqual(["core-idea", "identity-frame"]);
      expect(opened.foundation[0]).toMatchObject({
        kind: "written",
        payload: { statement: STATEMENT, remember: REMEMBER },
      });
    });

    it("shows a core idea row changed outside the app as invalid, never as an idea", async () => {
      const a = await create("fe-idea-tamper@example.com", "Fit2");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      await foundation.enter(a.headers, a.workspaceId, idea(a.projectId, STATEMENT));
      // The table keeps the text bounds; the stored form refuses a key outside the row.
      await t.admin
        .update(businessFoundationEntry)
        .set({ payload: { statement: STATEMENT, draftId: "d1" } })
        .where(
          and(
            eq(businessFoundationEntry.projectId, a.projectId),
            eq(businessFoundationEntry.node, "core-idea"),
          ),
        );
      const error = await refusal(business.open(a.headers, a.workspaceId, a.projectId));
      expect(error.reason).toBe("invalid-stored");
    });
  });

  // ORV-368 tech notes section 7, `foundation-entry-2` at the door (spec rows 6 and 9).
  describe("answering while a source is still a draft", () => {
    const MODEL = "anthropic/claude-sonnet-5.5";
    const IDEA = "Roasted coffee for office workers";
    const FIRST = "Fresh beans for the office";
    const DRAFTED = [FIRST, "Coffee at work, every week"];
    const deps = () => ({
      db: t.app,
      getSession: (headers: Headers) => auth.api.getSession({ headers }),
    });
    const project_ = async (email: string, value?: string) => {
      const a = await signIn(email, "Draft");
      const { projectId } = await business.create(a.headers, a.workspaceId, {
        projectName: "Drafted",
        idea: IDEA,
        ...(value === undefined ? {} : { value }),
      });
      const [intake] = await t.admin
        .select({ id: businessIntake.id })
        .from(businessIntake)
        .where(eq(businessIntake.projectId, projectId));
      return { ...a, projectId, intakeId: intake?.id ?? "" };
    };
    type Who = Awaited<ReturnType<typeof project_>>;
    const draftedPositioningOf = async (a: Who) => {
      const record = await draftPositioning(
        { intake: { idea: IDEA, value: "Fresh beans" }, intakeId: a.intakeId },
        {
          complete: async () =>
            JSON.stringify({
              options: DRAFTED.map((statement) => ({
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
      await positioning.saveDraft(a.headers, a.workspaceId, record);
    };
    const brandDraftOf = async (a: Who, value?: string) => {
      const record = await draftBrand(
        {
          intake: { idea: IDEA, ...(value === undefined ? {} : { value }) },
          intakeId: a.intakeId,
          positioning: value === undefined ? null : { status: "draft", statement: FIRST },
        },
        {
          complete: async () =>
            JSON.stringify({
              personality: {
                words: ["warm", "plain", "steady"],
                never: "rushed",
                scales: { playful: 2, expressive: 3, structured: 4, warm: 5, premium: 1 },
              },
              ideas: ["One", "Two", "Three"].map((statement) => ({
                statement,
                quotes: [{ answer: "idea", text: "Roasted coffee" }],
              })),
            }),
          model: MODEL,
        },
      );
      await brandDraftService(deps()).save(a.headers, a.workspaceId, record);
    };
    const own = (projectId: string) => ({
      projectId,
      node: "color",
      kind: "own",
      payload: { hex: "#336699" },
    });

    it("takes a personality over a drafted positioning, and records what it rested on", async () => {
      const a = await project_("fe2-drafted@example.com", "Fresh beans");
      expect(
        (await refusal(foundation.enter(a.headers, a.workspaceId, given(a.projectId)))).reason,
      ).toBe("out-of-order");
      expect(await rowsOf(a.projectId)).toEqual([]);
      await draftedPositioningOf(a);
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      expect((await rowsOf(a.projectId)).map((r) => r.payload)).toEqual([
        { axes, person: PERSON, on: { positioning: FIRST } },
      ]);
    });

    it("adds one entry over a draft and leaves every other row as it was", async () => {
      const a = await project_("fe2-one@example.com", "Fresh beans");
      await draftedPositioningOf(a);
      await brandDraftOf(a, "Fresh beans");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      const before = await rowsOf(a.projectId);
      await foundation.enter(a.headers, a.workspaceId, {
        projectId: a.projectId,
        node: "core-idea",
        kind: "written",
        payload: { statement: "Fresh every morning" },
      });
      const after = await rowsOf(a.projectId);
      expect(after).toHaveLength(before.length + 1);
      expect(after).toEqual(expect.arrayContaining(before));
    });

    it("takes an own colour from the drafted personality over a drafted positioning", async () => {
      const a = await project_("fe2-colour@example.com", "Fresh beans");
      await draftedPositioningOf(a);
      await brandDraftOf(a, "Fresh beans");
      await foundation.enter(a.headers, a.workspaceId, own(a.projectId));
      expect((await rowsOf(a.projectId)).map((r) => r.kind)).toEqual(["own"]);
    });

    // ORV-363: the colour waits for nothing, so no brand draft is asked for first.
    it("with no value answer takes an own colour before any brand draft", async () => {
      const a = await project_("fe2-novalue@example.com");
      await foundation.enter(a.headers, a.workspaceId, own(a.projectId));
      expect((await rowsOf(a.projectId)).map((r) => r.kind)).toEqual(["own"]);
    });
  });

  // ORV-362 tech notes sections 4.2 and 5, T "3, 5" and "Again" (spec rows 3 and 5, ADR 0029).
  describe("answers from a draft, saved again", () => {
    const IDEAS = ["Fresh every week", "Good mornings at work", "The office tastes better"];
    const WORDS = "warm, plain, steady";
    const NEVER = "rushed";
    const DRAFTED = { playful: 25, expressive: 50, structured: 75, warm: 100, premium: 0 };
    const typed = JSON.stringify({
      personality: {
        words: WORDS.split(", "),
        never: NEVER,
        scales: { playful: 2, expressive: 3, structured: 4, warm: 5, premium: 1 },
      },
      ideas: IDEAS.map((statement) => ({
        statement,
        quotes: [{ answer: "idea", text: "Roasted coffee" }],
      })),
    });

    /** Saves a brand draft of the project's one intake and gives its id. */
    const drafted = async (a: Awaited<ReturnType<typeof create>>, statement = STATEMENT) => {
      const deps = {
        db: t.app,
        getSession: (headers: Headers) => auth.api.getSession({ headers }),
      };
      const [intake] = await t.admin
        .select({ id: businessIntake.id })
        .from(businessIntake)
        .where(eq(businessIntake.projectId, a.projectId));
      const record: BrandDraft = await draftBrand(
        {
          intake: { idea: "Roasted coffee for office workers" },
          intakeId: intake?.id ?? "",
          positioning: { status: "agreed", statement },
        },
        { complete: async () => typed, model: "anthropic/claude-sonnet-5.5" },
      );
      const { draftId } = await brandDraftService(deps).save(a.headers, a.workspaceId, record);
      return draftId;
    };
    const person = (projectId: string, draftId: string, over: Record<string, unknown> = {}) =>
      given(projectId, {
        payload: {
          axes: DRAFTED,
          person: WORDS,
          never: NEVER,
          draft: { id: draftId },
          ...over,
        },
      });
    const written = (projectId: string, payload: Record<string, unknown>) => ({
      projectId,
      node: "core-idea",
      kind: "written",
      payload,
    });
    const payloads = async (projectId: string, node: string) =>
      (
        await t.admin
          .select()
          .from(businessFoundationEntry)
          .where(eq(businessFoundationEntry.projectId, projectId))
          .orderBy(businessFoundationEntry.createdAt)
      )
        .filter((r) => r.node === node)
        .map((r) => r.payload);

    it("stores a picked personality and idea as the draft's own, with what each rested on", async () => {
      const a = await create("fe-pick@example.com", "Pick");
      const id = await drafted(a);
      await foundation.enter(
        a.headers,
        a.workspaceId,
        person(a.projectId, id, { person: `  ${WORDS} `, never: ` ${NEVER}` }),
      );
      await foundation.enter(
        a.headers,
        a.workspaceId,
        written(a.projectId, { statement: ` ${IDEAS[1]} `, draft: { id, option: 2 } }),
      );
      const personality = { axes: DRAFTED, person: WORDS, never: NEVER };
      expect(await payloads(a.projectId, "identity-frame")).toEqual([
        { ...personality, draft: { id, as: "picked" }, on: { positioning: STATEMENT } },
      ]);
      expect(await payloads(a.projectId, "core-idea")).toEqual([
        {
          statement: IDEAS[1],
          draft: { id, option: 2, as: "picked" },
          on: { positioning: STATEMENT, personality },
        },
      ]);
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.foundation).toHaveLength(2);
    });

    it("keeps the person's own text of an edited one", async () => {
      const a = await create("fe-edit@example.com", "Edit");
      const id = await drafted(a);
      await foundation.enter(a.headers, a.workspaceId, person(a.projectId, id, { never: "loud" }));
      await foundation.enter(
        a.headers,
        a.workspaceId,
        written(a.projectId, { statement: "My own turn of it", draft: { id, option: 1 } }),
      );
      const personality = { axes: DRAFTED, person: WORDS, never: "loud" };
      expect(await payloads(a.projectId, "identity-frame")).toEqual([
        { ...personality, draft: { id, as: "edited" }, on: { positioning: STATEMENT } },
      ]);
      expect(await payloads(a.projectId, "core-idea")).toEqual([
        {
          statement: "My own turn of it",
          draft: { id, option: 1, as: "edited" },
          on: { positioning: STATEMENT, personality },
        },
      ]);
    });

    // ORV-374 D30: typed over an older draft, saved after a newer one stands.
    it("reads the draft an entry names, when a newer draft is the one of now", async () => {
      const a = await create("fe-older@example.com", "Older");
      const older = await drafted(a, "A positioning agreed before");
      const now = await drafted(a);
      expect(older).not.toBe(now);
      await foundation.enter(
        a.headers,
        a.workspaceId,
        person(a.projectId, older, { never: "loud" }),
      );
      await foundation.enter(
        a.headers,
        a.workspaceId,
        written(a.projectId, { statement: IDEAS[2], draft: { id: older, option: 3 } }),
      );
      const personality = { axes: DRAFTED, person: WORDS, never: "loud" };
      expect(await payloads(a.projectId, "identity-frame")).toEqual([
        { ...personality, draft: { id: older, as: "edited" }, on: { positioning: STATEMENT } },
      ]);
      expect(await payloads(a.projectId, "core-idea")).toEqual([
        {
          statement: IDEAS[2],
          draft: { id: older, option: 3, as: "picked" },
          on: { positioning: STATEMENT, personality },
        },
      ]);
    });

    // The named draft is read in the caller's workspace and on the newest answers only.
    it("answers not-found for a named draft of another workspace, and writes nothing", async () => {
      const a = await create("fe-mine@example.com", "Mine");
      const b = await create("fe-theirs@example.com", "Theirs");
      const theirs = await drafted(b);
      const notFound = async (entry: unknown) =>
        expect((await refusal(foundation.enter(a.headers, a.workspaceId, entry))).reason).toBe(
          "not-found",
        );
      await notFound(person(a.projectId, theirs));
      expect(await rowsOf(a.projectId)).toEqual([]);
      // An idea waits for a personality, so one is given first.
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      await notFound(written(a.projectId, { statement: "s", draft: { id: theirs, option: 1 } }));
      expect(await rowsOf(a.projectId)).toHaveLength(1);
    });

    it("records a null positioning after a skip", async () => {
      const a = await create("fe-draft-skip@example.com", "Skipped", "skipped");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      expect(await payloads(a.projectId, "identity-frame")).toEqual([
        { axes, person: PERSON, on: { positioning: null } },
      ]);
    });

    it("refuses `as` or `on` from a client, and writes nothing", async () => {
      const a = await create("fe-as-on@example.com", "Forger");
      const id = await drafted(a);
      for (const entry of [
        person(a.projectId, id, { draft: { id, as: "picked" } }),
        person(a.projectId, id, { on: { positioning: "forged" } }),
        written(a.projectId, { statement: "s", draft: { id, option: 1, as: "picked" } }),
        written(a.projectId, { statement: "s", on: { positioning: null, personality: null } }),
      ]) {
        expect((await refusal(foundation.enter(a.headers, a.workspaceId, entry))).reason).toBe(
          "invalid-input",
        );
      }
      expect(await rowsOf(a.projectId)).toEqual([]);
    });

    // Review F1 of PR 321, F2: a second save keeps the source, after a new intake too.
    it("keeps the source of a picked answer saved again, after a new intake too, and its model's name", async () => {
      const a = await create("fe-resave@example.com", "Resave");
      const id = await drafted(a);
      const picked = person(a.projectId, id);
      const personality = { axes: DRAFTED, person: WORDS, never: NEVER };
      const again = () =>
        foundation.enter(a.headers, a.workspaceId, given(a.projectId, { payload: personality }));
      const idea = (statement: string) =>
        foundation.enter(a.headers, a.workspaceId, written(a.projectId, { statement }));
      const sources = async (node: string) =>
        (await payloads(a.projectId, node)).map((p) => (p as { draft?: unknown }).draft);

      await foundation.enter(a.headers, a.workspaceId, picked);
      await foundation.enter(
        a.headers,
        a.workspaceId,
        written(a.projectId, { statement: IDEAS[1], draft: { id, option: 2 } }),
      );
      // Unchanged.
      await again();
      await idea(IDEAS[1] ?? "");

      await t.admin.insert(businessIntake).values({
        id: `bi-${a.projectId}`,
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        version: "intake-1",
        idea: "Roasted coffee for office workers",
        createdBy: a.user.id,
        createdAt: new Date(Date.now() + 60_000),
      });
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "written",
        projectId: a.projectId,
        statement: STATEMENT,
      });
      // Unchanged after the new intake, by no key and by the key the answer holds; then changed.
      await again();
      await idea(IDEAS[1] ?? "");
      await foundation.enter(a.headers, a.workspaceId, picked);
      await idea("My own turn of it");

      const kept = { id, as: "picked" };
      expect(await sources("identity-frame")).toEqual([kept, kept, kept, kept]);
      expect(await sources("core-idea")).toEqual([
        { ...kept, option: 2 },
        { ...kept, option: 2 },
        { ...kept, option: 2 },
        { id, option: 2, as: "edited" },
      ]);
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.brandDraft).toBeNull();
      expect(opened.draftModels).toEqual({ [id]: "anthropic/claude-sonnet-5.5" });
      // Another workspace reads none of it.
      const other = await create("fe-resave-other@example.com", "Resave other");
      expect(
        (await business.open(other.headers, other.workspaceId, other.projectId)).draftModels,
      ).toEqual({});
    });

    it("answers not-found for no such draft and for a draft of another project, workspace or intake", async () => {
      const a = await create("fe-nf@example.com", "Nf");
      const id = await drafted(a);
      const other = await create("fe-nf-ws@example.com", "Nfw");
      const otherId = await drafted(other);
      const second = await business.create(a.headers, a.workspaceId, {
        projectName: "Second",
        idea: "Roasted coffee for office workers",
      });
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "written",
        projectId: second.projectId,
        statement: STATEMENT,
      });
      const refused = async (entry: unknown) =>
        expect((await refusal(foundation.enter(a.headers, a.workspaceId, entry))).reason).toBe(
          "not-found",
        );
      await refused(person(a.projectId, "0a1c2b3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d"));
      await refused(person(a.projectId, otherId));
      await refused(person(second.projectId, id));
      // A new intake: the draft of the older one is no longer this project's draft.
      await t.admin.insert(businessIntake).values({
        id: `bi-${a.projectId}`,
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        version: "intake-1",
        idea: "Roasted coffee for office workers",
        createdBy: a.user.id,
        createdAt: new Date(Date.now() + 60_000),
      });
      await positioning.choose(a.headers, a.workspaceId, {
        kind: "written",
        projectId: a.projectId,
        statement: STATEMENT,
      });
      await refused(person(a.projectId, id));
      expect(await rowsOf(a.projectId)).toEqual([]);
      expect(await rowsOf(second.projectId)).toEqual([]);
    });

    it("saves a name, a personality and a core idea again: the newest is read, the first stays", async () => {
      const a = await create("fe-again@example.com", "Again");
      const named = (name: string) => ({
        projectId: a.projectId,
        node: "name",
        kind: "given",
        payload: { name },
      });
      for (const [first, second] of [
        [named("First"), named("Second")],
        [given(a.projectId), given(a.projectId, { payload: { axes, person: "calm" } })],
        [
          written(a.projectId, { statement: "first idea" }),
          written(a.projectId, { statement: "second idea" }),
        ],
      ]) {
        await foundation.enter(a.headers, a.workspaceId, first);
        await foundation.enter(a.headers, a.workspaceId, second);
      }
      expect(await payloads(a.projectId, "name")).toEqual([{ name: "First" }, { name: "Second" }]);
      expect(await payloads(a.projectId, "identity-frame")).toHaveLength(2);
      expect(await payloads(a.projectId, "core-idea")).toHaveLength(2);
      const read = (await business.open(a.headers, a.workspaceId, a.projectId)).foundation;
      expect(read.map((e) => [e.node, e.payload])).toEqual(
        expect.arrayContaining([
          ["name", { name: "Second" }],
          ["identity-frame", expect.objectContaining({ person: "calm" })],
          ["core-idea", expect.objectContaining({ statement: "second idea" })],
        ]),
      );
      expect(read).toHaveLength(3);
    });

    it("saves a given answer again while the positioning is out of date", async () => {
      const a = await create("fe-again-stale@example.com", "Stale");
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      await t.admin.insert(businessIntake).values({
        id: `bi-${a.projectId}`,
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        version: "intake-1",
        idea: "Roasted coffee for office workers",
        createdBy: a.user.id,
        createdAt: new Date(Date.now() + 60_000),
      });
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      expect((await payloads(a.projectId, "identity-frame")).at(-1)).toEqual({
        axes,
        person: PERSON,
        // The agreed words are of the older intake, and no draft of the newer one is stored.
        on: { positioning: null },
      });
    });
  });

  // A positioning is measured in code points everywhere, so an entry that rests on one is read back.
  describe("a positioning of 300 code points in 310 UTF-16 units", () => {
    const longest = "ก".repeat(290) + "\u{1F642}".repeat(10);

    it("opens the project again after a personality and a core idea, and 301 is refused", async () => {
      const a = await create("fe-emoji@example.com", "Emo", "none");
      const choose = (statement: string) =>
        positioning.choose(a.headers, a.workspaceId, {
          kind: "written",
          projectId: a.projectId,
          statement,
        });
      expect((await refusal(choose(`ก${longest}`))).reason).toBe("invalid-input");
      await choose(longest);
      await foundation.enter(a.headers, a.workspaceId, given(a.projectId));
      await foundation.enter(a.headers, a.workspaceId, {
        projectId: a.projectId,
        node: "core-idea",
        kind: "written",
        payload: { statement: "first idea" },
      });
      const read = (await business.open(a.headers, a.workspaceId, a.projectId)).foundation;
      expect(read.map((e) => e.node).sort()).toEqual(["core-idea", "identity-frame"]);
      for (const entry of read) {
        expect(entry.payload).toMatchObject({ on: { positioning: longest } });
      }
    });
  });

  // ORV-376 tech notes section 5: the four parts of the brand words, one row for each save.
  describe("the brand words", () => {
    const ANSWERS = { idea: "Roasted coffee for office workers" };
    const quote = { answer: "idea" as const, text: "Roasted coffee" };
    const model = JSON.stringify({
      vision: "A calm morning at the desk",
      mission: "",
      values: [
        { title: "Roast before rush", line: "We roast in small lots", quotes: [quote] },
        { title: "Plain words", line: "We say what is in the bag", quotes: [quote] },
      ],
      voice: {
        lines: [],
        samples: {
          hello: "Hello, the cup is warm",
          offer: "Coffee to show",
          doubt: "",
          mistake: "",
        },
      },
      messages: [
        { text: "Coffee for the office", quotes: [quote] },
        { text: "Roasted coffee", quotes: [quote] },
      ],
    });
    const drafts = () =>
      verbalDraftService({
        db: t.app,
        getSession: (headers: Headers) => auth.api.getSession({ headers }),
      });
    const withDraft = async (email: string) => {
      const a = await create(email, "Words");
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      const record = await draftVerbal(
        {
          intake: ANSWERS,
          intakeId: opened.intakeId,
          sources: {
            name: null,
            positioning: { status: "agreed", statement: STATEMENT },
            personality: null,
            coreIdea: null,
          },
        },
        { complete: async () => model, model: "anthropic/claude-sonnet-5.5" },
      );
      const { draftId } = await drafts().save(a.headers, a.workspaceId, record);
      const part = (id: string) => {
        const found = record.options.find((o) => o.part === id) ?? {};
        return Object.fromEntries(Object.entries(found).filter(([key]) => key !== "part"));
      };
      return { ...a, draftId, record, part };
    };
    /** The words without their quotes, as a screen sends them. */
    const shown = (words: object) =>
      JSON.parse(JSON.stringify(words, (key, value) => (key === "quotes" ? undefined : value)));
    const send = (projectId: string, node: string, payload: object) => ({
      projectId,
      node,
      kind: "given",
      payload,
    });
    const payloadsOf = async (projectId: string, node: string) =>
      (await rowsOf(projectId))
        .filter((r) => r.node === node)
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .map((r) => r.payload as Record<string, unknown>);
    const on = {
      answers: expect.stringMatching(/^[0-9a-f]{8}$/),
      name: "Foundation",
      positioning: STATEMENT,
      personality: null,
      coreIdea: null,
    };

    it.each(["vision", "values", "voice", "messages"])(
      "copies an agreed %s from the stored draft, quotes and all, and records what it rests on",
      async (id) => {
        const a = await withDraft(`vb-agree-${id}@example.com`);
        const node = `verbal-${id}`;
        await foundation.enter(
          a.headers,
          a.workspaceId,
          send(a.projectId, node, { ...shown(a.part(id)), draft: { id: a.draftId } }),
        );
        expect(await payloadsOf(a.projectId, node)).toEqual([
          { ...a.part(id), draft: { id: a.draftId, as: "picked" }, on },
        ]);
        expect((await rowsOf(a.projectId)).map((r) => r.node)).toEqual([node]);
      },
    );

    it("keeps the quotes of the items left as drafted when a part is edited", async () => {
      const a = await withDraft("vb-edit@example.com");
      const [first] = a.part("messages")["messages"] as { text: string }[];
      if (!first) throw new Error("no message");
      await foundation.enter(
        a.headers,
        a.workspaceId,
        send(a.projectId, "verbal-messages", {
          messages: [{ text: first.text }, { text: "Written by me" }],
          draft: { id: a.draftId },
        }),
      );
      expect(await payloadsOf(a.projectId, "verbal-messages")).toEqual([
        {
          messages: [first, { text: "Written by me" }],
          draft: { id: a.draftId, as: "edited" },
          on,
        },
      ]);
    });

    it("finds the draft by equal words, and keeps the draft a saved entry names", async () => {
      const a = await withDraft("vb-equal@example.com");
      const vision = shown(a.part("vision"));
      const enter = (payload: object) =>
        foundation.enter(a.headers, a.workspaceId, send(a.projectId, "verbal-vision", payload));
      await enter(vision);
      await enter({ vision: "My own day" });
      expect((await payloadsOf(a.projectId, "verbal-vision")).map((p) => p["draft"])).toEqual([
        { id: a.draftId, as: "picked" },
        { id: a.draftId, as: "edited" },
      ]);
    });

    it("stores the person's own words with no draft, one row for each save", async () => {
      const a = await create("vb-own@example.com", "Own");
      for (const vision of ["First", "Second"]) {
        await foundation.enter(
          a.headers,
          a.workspaceId,
          send(a.projectId, "verbal-vision", { vision }),
        );
      }
      expect(await payloadsOf(a.projectId, "verbal-vision")).toEqual([
        { vision: "First", on },
        { vision: "Second", on },
      ]);
      const read = (await business.open(a.headers, a.workspaceId, a.projectId)).foundation;
      expect(read.map((e) => e.payload)).toEqual([{ vision: "Second", on }]);
    });

    it("refuses quotes, a source or a basis from a client", async () => {
      const a = await withDraft("vb-refuse@example.com");
      for (const payload of [
        { ...a.part("messages"), draft: { id: a.draftId } },
        { ...shown(a.part("messages")), draft: { id: a.draftId, as: "picked" } },
        { ...shown(a.part("messages")), on: {} },
      ]) {
        const error = await refusal(
          foundation.enter(a.headers, a.workspaceId, send(a.projectId, "verbal-messages", payload)),
        );
        expect(error.reason).toBe("invalid-input");
      }
      expect(await rowsOf(a.projectId)).toEqual([]);
    });

    it("reads the draft that is named when another one is at hand", async () => {
      const a = await withDraft("vb-named@example.com");
      const other = {
        ...a.record,
        brand: { on: { ...a.record.brand.on, coreIdea: "Another basis" } },
        options: a.record.options.map((part) =>
          part.part === "vision" ? { ...part, vision: "Another day" } : part,
        ),
      };
      const { draftId } = await drafts().save(a.headers, a.workspaceId, other);
      await foundation.enter(
        a.headers,
        a.workspaceId,
        send(a.projectId, "verbal-vision", { vision: "Another day", draft: { id: draftId } }),
      );
      expect(await payloadsOf(a.projectId, "verbal-vision")).toEqual([
        { vision: "Another day", draft: { id: draftId, as: "picked" }, on },
      ]);
    });

    it("answers not-found for a draft of another intake, project or workspace", async () => {
      const a = await withDraft("vb-nf-a@example.com");
      const other = await withDraft("vb-nf-b@example.com");
      const { projectId: second } = await business.create(a.headers, a.workspaceId, {
        projectName: "Foundation",
        ...ANSWERS,
      });
      const enter = (projectId: string, draftId: string) =>
        refusal(
          foundation.enter(
            a.headers,
            a.workspaceId,
            send(projectId, "verbal-vision", { vision: "Mine", draft: { id: draftId } }),
          ),
        );
      // Another workspace's, another project's and an unknown one.
      expect((await enter(a.projectId, other.draftId)).reason).toBe("not-found");
      expect((await enter(second, a.draftId)).reason).toBe("not-found");
      expect((await enter(a.projectId, "00000000-0000-4000-8000-000000000000")).reason).toBe(
        "not-found",
      );
      // And the earlier intake's, once there is a newer one.
      await t.admin.insert(businessIntake).values({
        id: `bi-${a.projectId}`,
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        version: "intake-1",
        ...ANSWERS,
        createdBy: a.user.id,
        createdAt: new Date(Date.now() + 60_000),
      });
      expect((await enter(a.projectId, a.draftId)).reason).toBe("not-found");
      expect(await rowsOf(a.projectId)).toEqual([]);
      expect(await rowsOf(second)).toEqual([]);
    });

    it("keeps the draft's model after new answers, and lets the saved words be edited", async () => {
      const a = await withDraft("vb-model@example.com");
      const vision = shown(a.part("vision"));
      const enter = (payload: object) =>
        foundation.enter(a.headers, a.workspaceId, send(a.projectId, "verbal-vision", payload));
      await enter({ ...vision, draft: { id: a.draftId } });
      await t.admin.insert(businessIntake).values({
        id: `bi-${a.projectId}`,
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        version: "intake-1",
        idea: "Another idea",
        createdBy: a.user.id,
        createdAt: new Date(Date.now() + 60_000),
      });
      await enter({ vision: "Edited later", draft: { id: a.draftId } });
      expect((await payloadsOf(a.projectId, "verbal-vision")).at(-1)).toMatchObject({
        vision: "Edited later",
        draft: { id: a.draftId, as: "edited" },
      });
      const opened = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(opened.verbalDraft).toBeNull();
      expect(opened.draftModels).toEqual({ [a.draftId]: "anthropic/claude-sonnet-5.5" });
    });

    // The longest the schema takes, every character one that JSON writes as two.
    it("stores the longest part a person can write", async () => {
      const a = await create("vb-long@example.com", "Long");
      const long = (n: number) => '"'.repeat(n);
      const parts: [string, object][] = [
        ["verbal-vision", { vision: long(300), mission: long(300) }],
        ["verbal-values", { values: Array(4).fill({ title: long(60), line: long(160) }) }],
        [
          "verbal-voice",
          {
            lines: Array(3).fill({ word: long(40), sounds: long(160), avoid: long(160) }),
            samples: {
              hello: long(160),
              offer: long(160),
              doubt: long(160),
              mistake: long(160),
            },
          },
        ],
        ["verbal-messages", { messages: Array(5).fill({ text: long(100) }) }],
      ];
      for (const [node, payload] of parts) {
        await foundation.enter(a.headers, a.workspaceId, send(a.projectId, node, payload));
      }
      expect(await rowsOf(a.projectId)).toHaveLength(4);
    });
  });
});
