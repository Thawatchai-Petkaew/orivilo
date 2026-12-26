import { businessIntake, businessRunEvent, eq, member, sql } from "@orivilo/db";
import { createTestDatabase, HAS_TEST_DATABASE, type TestDatabase } from "@orivilo/db/testing";
import {
  type NodeStanding,
  RUN_CLAIM_LIVE_MS,
  RUN_NODES,
  RUN_STEP_IDS,
  RUN_STEPS,
  type RunEvent,
  type RunNodeId,
  type RunStepId,
  runViewOf,
} from "@orivilo/intent-engine";
import { testUtils } from "better-auth/plugins";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { BusinessError, businessService } from "./business.ts";
import { createAuth } from "./config.ts";
import { positioningService } from "./positioning.ts";
import { runService } from "./run.ts";

// ORV-368 tech notes sections 4 and 13 (rows 4, 5, 12 and 13) at the service, against a throwaway
// database as orivilo_app.
describe.runIf(HAS_TEST_DATABASE)("the run after the form", () => {
  let t: TestDatabase;
  let auth: ReturnType<typeof make>;
  let business: ReturnType<typeof businessService>;
  let run: ReturnType<typeof runService>;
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
  const deps = () => ({
    db: t.app,
    getSession: (headers: Headers) => auth.api.getSession({ headers }),
  });
  const signIn = async (email: string) => {
    const ctx = await auth.$context;
    const user = await ctx.internalAdapter.createUser(
      { email, name: "Run", emailVerified: true },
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
  const create = async (email: string, started = true) => {
    const a = await signIn(email);
    const { projectId } = await business.create(
      a.headers,
      a.workspaceId,
      { projectName: "Run", idea: "Roasted coffee", value: "Fresh every week" },
      started ? { run: true } : {},
    );
    return { ...a, projectId };
  };
  type Who = Awaited<ReturnType<typeof create>>;
  const open = (a: Who) => business.open(a.headers, a.workspaceId, a.projectId);
  const eventsOf = async (a: Who) => (await open(a)).run.events;
  const claim = (a: Who, step = "brand", by = "run") =>
    run.claim(a.headers, a.workspaceId, { projectId: a.projectId, step, by });
  const claimed = async (a: Who, step = "brand", by = "run") => {
    const done = await claim(a, step, by);
    if (done.status !== "claimed") throw new Error("not claimed");
    return done.claimId;
  };
  const end = (a: Who, claimId: string, outcome = "done", retryAt: number | null = null) =>
    run.end(a.headers, a.workspaceId, { projectId: a.projectId, claimId, outcome, retryAt });
  const set = (a: Who, to: string, add?: string[]) =>
    run.set(a.headers, a.workspaceId, {
      projectId: a.projectId,
      to,
      ...(add === undefined ? {} : { add }),
    });
  /** Every stored kind in order; an open reads only the events that decide the run. */
  const kindsOf = async (a: Who) =>
    (await rowsOf(a))
      .sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime())
      .map((r) => r.kind);
  /** A `started` with the given steps, as a consent narrower than today's list. */
  const startedWith = async (a: Who, steps: string[]) =>
    t.admin.insert(businessRunEvent).values({
      id: `narrow-${a.projectId}`,
      workspaceId: a.workspaceId,
      intakeId: (await open(a)).intakeId,
      kind: "started",
      steps,
      createdBy: a.user.id,
    });
  const rowsOf = (a: Who) =>
    t.admin.select().from(businessRunEvent).where(eq(businessRunEvent.workspaceId, a.workspaceId));
  const reasonOf = async (work: Promise<unknown>) => {
    const error = await work.then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(BusinessError);
    return (error as BusinessError).reason;
  };
  const NOT_NOW = { status: "not-now" };
  /** Moves every row of the person's workspace back in time, as the owner role. */
  const age = (a: Who, ms: number) =>
    t.admin
      .update(businessRunEvent)
      .set({ createdAt: sql`${businessRunEvent.createdAt} - ${ms} * interval '1 millisecond'` })
      .where(eq(businessRunEvent.workspaceId, a.workspaceId));

  beforeAll(async () => {
    t = await createTestDatabase();
    auth = make(t.app);
    business = businessService(deps());
    run = runService(deps());
  }, 60_000);
  afterAll(async () => {
    await t?.drop();
  });

  it("writes the started event, with every step, in the transaction that saves the project", async () => {
    const a = await create("run-start@example.com");
    const rows = await rowsOf(a);
    expect(rows.map((r) => [r.kind, r.steps, r.createdBy])).toEqual([
      ["started", [...RUN_STEP_IDS], a.user.id],
    ]);
    const opened = await open(a);
    expect(opened.run.events).toEqual([
      { kind: "started", steps: [...RUN_STEP_IDS], at: expect.any(Number) },
    ]);
    expect(Math.abs(opened.run.now - Date.now())).toBeLessThan(60_000);
  });

  it("starts nothing without `run: true`, and claims nothing for the run", async () => {
    const a = await create("run-none@example.com", false);
    expect(await eventsOf(a)).toEqual([]);
    expect(await claim(a)).toEqual(NOT_NOW);
    expect(await rowsOf(a)).toEqual([]);
  });

  it("leaves no project behind when the started event cannot be written", async () => {
    const a = await signIn("run-atomic@example.com");
    await t.admin.execute(
      sql`alter table business_run_event add constraint run_probe check (kind <> 'started') not valid`,
    );
    try {
      await expect(
        business.create(
          a.headers,
          a.workspaceId,
          { projectName: "Atomic", idea: "x" },
          { run: true },
        ),
      ).rejects.toThrow();
    } finally {
      await t.admin.execute(sql`alter table business_run_event drop constraint run_probe`);
    }
    expect(await business.list(a.headers, a.workspaceId)).toEqual([]);
  });

  it("opens with the events oldest first: claimed and ended", async () => {
    const a = await create("run-count@example.com");
    const id = await claimed(a, "positioning");
    const retryAt = Date.now() + 60_000;
    await end(a, id, "ai-rate-limited", retryAt);
    expect((await eventsOf(a)).slice(1)).toEqual([
      { kind: "claimed", id, step: "positioning", by: "run", at: expect.any(Number) },
      { kind: "ended", claimId: id, outcome: "ai-rate-limited", retryAt, at: expect.any(Number) },
    ]);
  });

  // Row 4.
  it("claims nothing after stopped, lets the live step end, and goes on after on", async () => {
    const a = await create("run-stop@example.com");
    const id = await claimed(a, "positioning");
    await set(a, "stopped");
    await end(a, id);
    expect(await claim(a, "brand")).toEqual(NOT_NOW);
    await set(a, "on");
    expect((await claim(a, "brand")).status).toBe("claimed");
    expect(await kindsOf(a)).toEqual([
      "started",
      "claimed",
      "stopped",
      "ended",
      "started",
      "claimed",
    ]);
  });

  // Review SEC-2.
  it("goes on with the steps agreed to before, and never widens the consent by itself", async () => {
    const a = await create("run-narrow@example.com", false);
    await startedWith(a, ["positioning", "brand"]);
    await set(a, "stopped");
    await set(a, "on");
    const [last] = (await eventsOf(a)).slice(-1);
    expect(last).toMatchObject({ kind: "started", steps: ["positioning", "brand"] });
    expect(await claim(a, "logo")).toEqual(NOT_NOW);
    // Only the offer adds a step, and it keeps the ones already agreed.
    await set(a, "on", ["logo"]);
    expect((await eventsOf(a)).at(-1)).toMatchObject({ steps: ["positioning", "brand", "logo"] });
    expect((await claim(a, "logo")).status).toBe("claimed");
  });

  it("writes nothing for a stop with no start, a start with no steps and a press that changes nothing", async () => {
    const a = await create("run-nothing@example.com", false);
    await set(a, "stopped");
    await set(a, "on");
    expect(await rowsOf(a)).toEqual([]);
    await set(a, "on", ["positioning"]);
    await set(a, "on");
    await set(a, "on", ["positioning"]);
    expect(await kindsOf(a)).toEqual(["started"]);
    await set(a, "stopped");
    await set(a, "stopped");
    expect(await kindsOf(a)).toEqual(["started", "stopped"]);
    await set(a, "on");
    expect(await kindsOf(a)).toEqual(["started", "stopped", "started"]);
  });

  // Review SEC-1: what one open reads does not grow with the number of events.
  it("reads the same few events of a project with 10,000 of them, and counts them all", async () => {
    const a = await create("run-many@example.com");
    const ran = await claimed(a, "positioning");
    await end(a, ran);
    const intakeId = (await open(a)).intakeId;
    const fill = async (rounds: number, from: number) => {
      await t.admin.execute(sql`
        insert into business_run_event (id, workspace_id, intake_id, kind, step, "by", created_by)
        select 'many-' || n, ${a.workspaceId}, ${intakeId}, 'claimed', 'brand', 'person', 'u'
        from generate_series(${from}::int, ${from + rounds - 1}::int) n`);
      await t.admin.execute(sql`
        insert into business_run_event (id, workspace_id, intake_id, kind, claim_id, outcome, created_by)
        select 'many-end-' || n, ${a.workspaceId}, ${intakeId}, 'ended', 'many-' || n, 'done', 'u'
        from generate_series(${from}::int, ${from + rounds - 1}::int) n`);
    };
    await fill(5, 0);
    const few = await open(a);
    await fill(4_995, 5);
    const many = await open(a);
    expect(many.run.count).toBe(10_003);
    expect(many.run.events.length).toBe(few.run.events.length);
    expect(many.run.events.length).toBeLessThanOrEqual(2 + 6 * RUN_STEP_IDS.length);
    // The start, the run's own claim and the newest two claims of each step, with their ends.
    expect(many.run.events.map((e) => e.kind).sort()).toEqual([
      "claimed",
      "claimed",
      "claimed",
      "ended",
      "ended",
      "ended",
      "started",
    ]);
    expect(await run.read(a.headers, a.workspaceId, { projectId: a.projectId })).toEqual({
      events: 10_003,
    });
  }, 60_000);

  // Review S8: a claim compares `seen` with every stored event, not with the few it reads.
  it("takes a claim whose view saw the full count, which is more than the events read", async () => {
    const a = await create("run-full-count@example.com", false);
    for (let n = 0; n < 3; n++) await end(a, await claimed(a, "brand", "person"), "ai-failed");
    const { events: seen } = await run.read(a.headers, a.workspaceId, { projectId: a.projectId });
    expect((await eventsOf(a)).length).toBeLessThan(seen);
    const taken = await run.claim(a.headers, a.workspaceId, {
      projectId: a.projectId,
      step: "brand",
      by: "person",
      seen,
    });
    expect(taken.status).toBe("claimed");
  });

  // Review S7: the claim before a person's live one is read, so the run's state is that of the
  // whole history.
  it.each(["positioning", "brand", "logo"])(
    "gives the view of every event while a person tries a failed %s again",
    async (step) => {
      const a = await create(`run-again-${step}@example.com`, false);
      await startedWith(a, [step]);
      await end(a, await claimed(a, step, "person"), "ai-failed");
      const standings = Object.fromEntries(
        RUN_NODES.map((node) => [node, node === step ? "none" : "person"]),
      ) as Record<RunNodeId, NodeStanding>;
      for (const node of RUN_STEPS[step as RunStepId].fills) standings[node] = "none";
      const viewOf = (events: readonly RunEvent[], count: number, now: number) =>
        runViewOf({ events, count, now, standings, hasValueAnswer: true });
      const same = async () => {
        const opened = await open(a);
        const every = (await rowsOf(a))
          .sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime())
          .map((row) => ({ ...row, retryAt: null, at: row.createdAt.getTime() }) as never);
        const read = viewOf(opened.run.events, opened.run.count, opened.run.now);
        expect(read).toEqual(viewOf(every, opened.run.count, opened.run.now));
        return read;
      };
      await claimed(a, step, "person");
      expect((await same()).state).toBe("ended");
    },
  );

  /** `deps` whose database runs `after` once the k-th select of a transaction has answered. */
  const torn = (k: number, after: () => Promise<unknown>): ReturnType<typeof deps> => {
    let answered = 0;
    const builder = (query: object): object =>
      new Proxy(query, {
        get(target, key) {
          const value = Reflect.get(target, key) as unknown;
          if (typeof value !== "function") return value;
          if (key === "then") {
            return (done: (rows: unknown) => unknown, failed: (e: unknown) => unknown) =>
              (target as PromiseLike<unknown>)
                .then(async (rows) => {
                  if (++answered === k) await after();
                  return rows;
                })
                .then(done, failed);
          }
          return (...args: unknown[]) => builder(value.apply(target, args) as object);
        },
      });
    const bound = (target: object, key: string | symbol) => {
      const value = Reflect.get(target, key) as unknown;
      return typeof value === "function" ? value.bind(target) : value;
    };
    const hooked = (tx: object) =>
      new Proxy(tx, {
        get: (target, key) =>
          key === "select"
            ? (...args: unknown[]) =>
                builder((bound(target, key) as (...a: unknown[]) => object).apply(target, args))
            : bound(target, key),
      });
    const db = new Proxy(t.app, {
      get: (target, key) =>
        key === "transaction"
          ? (work: (tx: unknown) => Promise<unknown>) =>
              target.transaction((tx) => work(hooked(tx)))
          : bound(target, key),
    });
    return { ...deps(), db: db as TestDatabase["app"] };
  };

  // Review S6: what a step stores and its end land while a page is read. A count that holds the end
  // is one the page never polls past, so then the page holds the end and what was stored before it.
  it("counts no event of a page read whose events or answers it does not hold", async () => {
    let tornAt = 0;
    for (let k = 1; k <= 40; k++) {
      const a = await create(`run-torn-${k}@example.com`);
      const id = await claimed(a, "positioning");
      let fired = false;
      const reader = businessService(
        torn(k, async () => {
          fired = true;
          await positioningService(deps()).choose(a.headers, a.workspaceId, {
            projectId: a.projectId,
            kind: "skipped",
          });
          await end(a, id);
        }),
      );
      const page = await reader.open(a.headers, a.workspaceId, a.projectId);
      if (!fired) break;
      tornAt = k;
      if (page.run.count < 3) continue;
      expect(page.run.events.at(-1), `after select ${k}`).toMatchObject({ kind: "ended" });
      expect(page.positioning.choice, `after select ${k}`).not.toBeNull();
    }
    expect(tornAt).toBeGreaterThan(8);
  }, 120_000);

  // Review SEC-3: a press on an offer is stored only over the events its view saw.
  it("adds nothing when an event landed between the offer's view and its press", async () => {
    const a = await create("run-offer@example.com", false);
    await startedWith(a, ["positioning"]);
    const add = (seen: number) =>
      run.set(a.headers, a.workspaceId, {
        projectId: a.projectId,
        to: "on",
        add: ["brand"],
        seen,
      });
    await set(a, "stopped");
    expect(await add(1)).toEqual(NOT_NOW);
    expect(await kindsOf(a)).toEqual(["started", "stopped"]);
    expect(await add(2)).toEqual({ status: "set" });
    expect(await kindsOf(a)).toEqual(["started", "stopped", "started"]);
  });

  // Review SEC-4: the newest switch and the newest claims are found by their own indexes.
  it("finds the newest rows by the two partial indexes among many", async () => {
    const a = await create("run-index@example.com");
    const intakeId = (await open(a)).intakeId;
    await t.admin.execute(sql`
      insert into business_run_event (id, workspace_id, intake_id, kind, step, "by", created_by)
      select 'idx-' || n, ${a.workspaceId}, ${intakeId}, 'claimed', 'logo', 'person', 'u'
      from generate_series(1, 5000) n`);
    await t.admin.execute(sql`analyze business_run_event`);
    const usedOf = async () =>
      new Map(
        [
          ...(await t.admin.execute(sql`
            select indexrelname as name, idx_scan::int as scans
            from pg_stat_user_indexes where relname = 'business_run_event'`)),
        ].map((row) => [row.name as string, row.scans as number]),
      );
    await vi.waitFor(
      async () => {
        const used = await usedOf();
        expect(used.get("business_run_event_switch_idx")).toBeGreaterThan(0);
        expect(used.get("business_run_event_claim_idx")).toBeGreaterThan(0);
      },
      { timeout: 10_000, interval: 200 },
    );
  }, 60_000);

  it("lets a person claim while the run is stopped or was never started, and starts nothing", async () => {
    const a = await create("run-person@example.com", false);
    const first = await claimed(a, "brand", "person");
    await end(a, first);
    await set(a, "stopped");
    expect((await claim(a, "brand", "person")).status).toBe("claimed");
    expect((await eventsOf(a)).some((e) => e.kind === "started")).toBe(false);
  });

  // Row 5.
  it.each([
    ["while it is live", async () => {}],
    ["after an end with a reason", async (a: Who, id: string) => void (await end(a, id, "failed"))],
    ["after 120 s with no end", async (a: Who) => void (await age(a, RUN_CLAIM_LIVE_MS + 1000))],
  ])("refuses a second claim of the run on a step %s", async (name, after) => {
    const a = await create(`run-twice-${name.length}@example.com`);
    await after(a, await claimed(a));
    expect(await claim(a)).toEqual(NOT_NOW);
    expect((await rowsOf(a)).filter((r) => r.kind === "claimed")).toHaveLength(1);
  });

  it("holds the run to one live claim of its own, and everyone to one per step", async () => {
    const a = await create("run-live@example.com");
    await claimed(a, "positioning");
    expect(await claim(a, "brand")).toEqual(NOT_NOW);
    expect(await claim(a, "positioning", "person")).toEqual(NOT_NOW);
    // A person's press on another step is their own.
    const own = await claimed(a, "logo", "person");
    expect(await claim(a, "logo", "person")).toEqual(NOT_NOW);
    await end(a, own);
    expect((await claim(a, "logo", "person")).status).toBe("claimed");
  });

  it("refuses a claim whose view saw another number of events", async () => {
    const a = await create("run-seen@example.com");
    const at = (seen: number) =>
      run.claim(a.headers, a.workspaceId, {
        projectId: a.projectId,
        step: "logo",
        by: "run",
        seen,
      });
    // Between the view (the start alone) and the claim, a person drew the logo and it ended.
    await end(a, await claimed(a, "logo", "person"));
    expect(await at(1)).toEqual(NOT_NOW);
    expect((await at(3)).status).toBe("claimed");
  });

  it("takes a claim again once the old one is past 120 s", async () => {
    const a = await create("run-old@example.com");
    await claimed(a, "positioning");
    await age(a, RUN_CLAIM_LIVE_MS + 1000);
    expect((await claim(a, "brand")).status).toBe("claimed");
    expect((await claim(a, "positioning", "person")).status).toBe("claimed");
  });

  it("claims for the run only a step the newest start holds", async () => {
    const a = await create("run-steps@example.com");
    await t.admin.insert(businessRunEvent).values({
      id: "re-narrow",
      workspaceId: a.workspaceId,
      intakeId: (await open(a)).intakeId,
      kind: "started",
      steps: ["positioning"],
      createdBy: a.user.id,
    });
    expect(await claim(a, "brand")).toEqual(NOT_NOW);
    expect((await claim(a, "brand", "person")).status).toBe("claimed");
  });

  // Row 13.
  it("gives one of two claims at once to one of them", async () => {
    for (const by of ["run", "person"]) {
      const a = await create(`run-race-${by}@example.com`);
      const results = await Promise.all([claim(a, "brand", by), claim(a, "brand", by)]);
      expect(results.map((r) => r.status).sort()).toEqual(["claimed", "not-now"]);
    }
  });

  // Row 12: new answers make a new intake, which has no started event.
  it("belongs to one set of answers: a new intake has no run", async () => {
    const a = await create("run-newer@example.com");
    const id = await claimed(a, "positioning");
    await t.admin.insert(businessIntake).values({
      id: "bi-run-newer",
      workspaceId: a.workspaceId,
      projectId: a.projectId,
      version: "intake-1",
      idea: "Tea",
      createdBy: a.user.id,
      createdAt: new Date(Date.now() + 60_000),
    });
    expect(await eventsOf(a)).toEqual([]);
    expect(await run.read(a.headers, a.workspaceId, { projectId: a.projectId })).toEqual({
      events: 0,
    });
    // A step claimed on the older answers still ends, on those answers.
    await end(a, id);
    // The older answers' run could take `brand` now; the newest answers have none.
    expect(await claim(a, "brand")).toEqual(NOT_NOW);
    const ends = (await rowsOf(a)).filter((r) => r.kind === "ended");
    expect(ends.map((r) => r.intakeId)).not.toContain("bi-run-newer");
    expect(await eventsOf(a)).toEqual([]);
  });

  it("ends a claim once, and only a claim of this project", async () => {
    const a = await create("run-end@example.com");
    const b = await create("run-end-b@example.com");
    const id = await claimed(a);
    expect(await reasonOf(end(a, "no-such-claim"))).toBe("not-found");
    expect(
      await reasonOf(
        run.end(b.headers, b.workspaceId, {
          projectId: b.projectId,
          claimId: id,
          outcome: "done",
          retryAt: null,
        }),
      ),
    ).toBe("not-found");
    await end(a, id);
    expect(await reasonOf(end(a, id, "failed"))).toBe("not-saved");
    expect((await rowsOf(a)).filter((r) => r.kind === "ended")).toHaveLength(1);
  });

  it("ends no claim through another project of the workspace, and no row that is no claim", async () => {
    const a = await create("run-end-own@example.com");
    const other = await business.create(a.headers, a.workspaceId, {
      projectName: "Other",
      idea: "Tea",
    });
    const id = await claimed(a);
    expect(await reasonOf(end({ ...a, projectId: other.projectId }, id))).toBe("not-found");
    const [start] = (await rowsOf(a)).filter((r) => r.kind === "started");
    expect(await reasonOf(end(a, start?.id ?? ""))).toBe("not-found");
    expect((await rowsOf(a)).filter((r) => r.kind === "ended")).toEqual([]);
  });

  it("takes ids of 100 characters and refuses 101", async () => {
    const a = await create("run-bounds@example.com");
    const { headers, workspaceId, projectId } = a;
    const claimOf = (id: string) =>
      run.claim(headers, workspaceId, { projectId: id, step: "brand", by: "run" });
    expect(await reasonOf(claimOf("p".repeat(100)))).toBe("not-found");
    expect(await reasonOf(claimOf("p".repeat(101)))).toBe("invalid-input");
    const endOf = (claimId: string) =>
      run.end(headers, workspaceId, { projectId, claimId, outcome: "done", retryAt: null });
    expect(await reasonOf(endOf("c".repeat(100)))).toBe("not-found");
    expect(await reasonOf(endOf("c".repeat(101)))).toBe("invalid-input");
  });

  // The table bounds the list and not its members: the read parses each row again.
  it("reads the number of events of the newest answers, and writes nothing", async () => {
    const a = await create("run-polled@example.com");
    const read = () => run.read(a.headers, a.workspaceId, { projectId: a.projectId });
    expect(await read()).toEqual({ events: 1 });
    await claimed(a);
    expect(await read()).toEqual({ events: 2 });
    expect(await rowsOf(a)).toHaveLength(2);
    const other = await create("run-polled-other@example.com");
    expect(
      await reasonOf(run.read(other.headers, other.workspaceId, { projectId: a.projectId })),
    ).toBe("not-found");
    expect(await reasonOf(run.read(a.headers, a.workspaceId, { projectId: "" }))).toBe(
      "invalid-input",
    );
    await expect(
      run.read(new Headers(), a.workspaceId, { projectId: a.projectId }),
    ).rejects.toThrow();
  });

  it("opens no project whose stored event was changed outside the app", async () => {
    const a = await create("run-stored@example.com");
    await t.admin
      .update(businessRunEvent)
      .set({ steps: [1] })
      .where(eq(businessRunEvent.workspaceId, a.workspaceId));
    expect(await reasonOf(open(a))).toBe("invalid-stored");
  });

  it("refuses input outside the closed lists, and writes nothing", async () => {
    const a = await create("run-bad@example.com");
    const { headers, workspaceId, projectId } = a;
    const base = { projectId, step: "brand", by: "run" };
    for (const bad of [
      { ...base, step: "colour" },
      { ...base, by: "cron" },
      { ...base, projectId: "" },
      { ...base, extra: true },
      null,
    ]) {
      expect(await reasonOf(run.claim(headers, workspaceId, bad))).toBe("invalid-input");
    }
    const ending = { projectId, claimId: "c", outcome: "done", retryAt: null };
    for (const bad of [
      { ...ending, outcome: "lost" },
      { ...ending, claimId: "" },
      { ...ending, retryAt: 1 },
      { ...ending, outcome: "ai-rate-limited", retryAt: 1.5 },
      { ...ending, outcome: "ai-rate-limited", retryAt: -1 },
      { ...ending, extra: true },
    ]) {
      expect(await reasonOf(run.end(headers, workspaceId, bad))).toBe("invalid-input");
    }
    for (const bad of [
      { projectId, to: "off" },
      { projectId },
      { projectId, to: "on", steps: [] },
      { projectId, to: "on", add: ["colour"] },
      { projectId, to: "stopped", add: ["brand"] },
    ]) {
      expect(await reasonOf(run.set(headers, workspaceId, bad))).toBe("invalid-input");
    }
    expect((await rowsOf(a)).map((r) => r.kind)).toEqual(["started"]);
  });

  it("answers one not-found for another workspace's project and an unknown one, and denies the rest", async () => {
    const a = await create("run-a@example.com");
    const b = await signIn("run-b@example.com");
    const input = (projectId: string) => ({ projectId, step: "brand", by: "run" });
    for (const projectId of [a.projectId, "00000000-0000-4000-8000-000000000000"]) {
      expect(await reasonOf(run.claim(b.headers, b.workspaceId, input(projectId)))).toBe(
        "not-found",
      );
      expect(await reasonOf(run.set(b.headers, b.workspaceId, { projectId, to: "on" }))).toBe(
        "not-found",
      );
    }
    await expect(run.claim(new Headers(), a.workspaceId, input(a.projectId))).rejects.toMatchObject(
      {
        status: 401,
      },
    );
    await expect(run.claim(b.headers, a.workspaceId, input(a.projectId))).rejects.toMatchObject({
      name: "Denied",
    });
    expect((await rowsOf(a)).map((r) => r.kind)).toEqual(["started"]);
  });

  it("keeps another workspace out by its own filters, with row security off", async () => {
    const a = await create("run-wall-a@example.com");
    const b = await signIn("run-wall-b@example.com");
    // The owner role skips row security, so the service's own workspace filter is the only wall.
    const unguarded = runService({ ...deps(), db: t.admin });
    expect(
      await reasonOf(
        unguarded.set(b.headers, b.workspaceId, { projectId: a.projectId, to: "stopped" }),
      ),
    ).toBe("not-found");
    expect((await rowsOf(a)).map((r) => r.kind)).toEqual(["started"]);
  });
});
