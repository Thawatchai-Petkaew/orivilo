import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  boardItem,
  boardLink,
  eq,
  member,
  organization,
  project,
  sql,
} from "@orivilo/db";
import { createTestDatabase, HAS_TEST_DATABASE, type TestDatabase } from "@orivilo/db/testing";
import { BOARD_NOTES_MAX, type BoardSave } from "@orivilo/intent-engine";
import { testUtils } from "better-auth/plugins";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Denied } from "./access.ts";
import { boardService, readBoard, readLinks } from "./board.ts";
import { BusinessError, businessService } from "./business.ts";
import { createAuth } from "./config.ts";
import { captureLines, expectLineShape } from "./log-testing.ts";

// ORV-382 tech notes sections 3 and 4 at the service, against a throwaway database as orivilo_app.
type Change = BoardSave["changes"][number];
const at = (x: number, y = 0) => ({ x, y });

describe.runIf(HAS_TEST_DATABASE)("the board of a project", () => {
  let t: TestDatabase;
  let auth: ReturnType<typeof make>;
  let board: ReturnType<typeof boardService>;
  let business: ReturnType<typeof businessService>;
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
  /** A person with a workspace and one project in it. */
  const start = async () => {
    const ctx = await auth.$context;
    const user = await ctx.internalAdapter.createUser(
      { email: `${randomUUID()}@example.com`, name: "A", emailVerified: true },
      { method: "oauth", oauth: { providerId: "google" } },
    );
    const { headers } = await (ctx as unknown as { test: TestHelpersLike }).test.login({
      userId: user.id,
    });
    const [own] = await t.admin
      .select({ id: member.organizationId })
      .from(member)
      .where(eq(member.userId, user.id));
    const workspaceId = own?.id ?? "";
    const { projectId } = await business.create(headers, workspaceId, {
      projectName: "ร้านกาแฟ",
      idea: "ขายกาแฟคั่วสด",
    });
    return { userId: user.id, headers, workspaceId, projectId };
  };
  type Who = Awaited<ReturnType<typeof start>>;
  const save = (a: Who, ...changes: Change[]) =>
    board.save(a.headers, a.workspaceId, { projectId: a.projectId, changes });
  const rowsOf = (a: Who) =>
    t.admin
      .select()
      .from(boardItem)
      .where(eq(boardItem.projectId, a.projectId))
      .orderBy(asc(boardItem.createdAt), asc(boardItem.id));
  const rowOf = async (a: Who, id: string) =>
    (
      await t.admin
        .select()
        .from(boardItem)
        .where(and(eq(boardItem.projectId, a.projectId), eq(boardItem.id, id)))
    )[0];
  const openBoard = async (a: Who) =>
    (await business.open(a.headers, a.workspaceId, a.projectId, { board: true })).board;
  const refusal = (work: Promise<unknown>) =>
    work.then(
      () => null,
      (error: unknown) => error,
    );
  /** Notes put straight into the table, for the two bounds. */
  const seedNotes = async (a: Who, count: number, removedAt?: (n: number) => Date) => {
    const rows = Array.from({ length: count }, (_, n) => ({
      workspaceId: a.workspaceId,
      projectId: a.projectId,
      id: randomUUID(),
      kind: "note",
      x: n,
      y: 0,
      text: "",
      removedAt: removedAt?.(n) ?? null,
      createdBy: a.userId,
    }));
    await t.admin.insert(boardItem).values(rows);
    return rows.map((row) => row.id);
  };

  beforeAll(async () => {
    t = await createTestDatabase();
    auth = make(t.app);
    const deps = { db: t.app, getSession: (headers: Headers) => auth.api.getSession({ headers }) };
    board = boardService(deps);
    business = businessService(deps);
  }, 60_000);
  afterAll(async () => {
    await t?.drop();
  });

  describe("each change against its row", () => {
    it("set: a node's place is stored, and the later one wins", async () => {
      const a = await start();
      expect(await save(a, { do: "set", id: "situation", at: at(24, -48) })).toEqual({
        refused: [],
      });
      const first = await rowOf(a, "situation");
      expect(first).toMatchObject({
        workspaceId: a.workspaceId,
        kind: "node",
        x: 24,
        y: -48,
        text: null,
        removedAt: null,
        createdBy: a.userId,
      });
      await save(a, { do: "set", id: "situation", at: at(72, 96) });
      const second = await rowOf(a, "situation");
      expect(second).toMatchObject({ x: 72, y: 96, createdAt: first?.createdAt });
      expect(second?.updatedAt.getTime()).toBeGreaterThan(first?.updatedAt.getTime() ?? Infinity);
    });

    it("set: a note changes only what is given", async () => {
      const a = await start();
      const id = randomUUID();
      await save(a, { do: "add", id, at: at(1, 2), text: "แรก" });
      await save(a, { do: "set", id, at: at(3, 4) });
      expect(await rowOf(a, id)).toMatchObject({ kind: "note", x: 3, y: 4, text: "แรก" });
      await save(a, { do: "set", id, text: "สอง" });
      expect(await rowOf(a, id)).toMatchObject({ x: 3, y: 4, text: "สอง" });
      await save(a, { do: "set", id, at: at(5, 6), text: "" });
      expect(await rowOf(a, id)).toMatchObject({ x: 5, y: 6, text: "" });
    });

    it("set: a note with no row is gone, and no row is made", async () => {
      const a = await start();
      const id = randomUUID();
      expect(await save(a, { do: "set", id, at: at(1), text: "x" })).toEqual({
        refused: [{ id, why: "gone" }],
      });
      expect(await rowsOf(a)).toEqual([]);
    });

    it("keep: stores a place only where none is", async () => {
      const a = await start();
      expect(await save(a, { do: "keep", id: "situation", at: at(24) })).toEqual({ refused: [] });
      const first = await rowOf(a, "situation");
      expect(first?.x).toBe(24);
      expect(await save(a, { do: "keep", id: "situation", at: at(48) })).toEqual({ refused: [] });
      expect(await rowOf(a, "situation")).toEqual(first);
    });

    it("add: the same note again sets both, and never makes a second", async () => {
      const a = await start();
      const id = randomUUID();
      await save(a, { do: "add", id, at: at(1), text: "แรก" });
      expect(await save(a, { do: "add", id, at: at(2), text: "ต่อ" })).toEqual({ refused: [] });
      expect(await rowsOf(a)).toMatchObject([{ id, x: 2, text: "ต่อ" }]);
    });

    it("remove: empties the text and stays; a second one, or one with no row, does nothing", async () => {
      const a = await start();
      const id = randomUUID();
      await save(a, { do: "add", id, at: at(7, 8), text: "ลับ" });
      expect(await save(a, { do: "remove", id })).toEqual({ refused: [] });
      const removed = await rowOf(a, id);
      expect(removed).toMatchObject({ text: "", x: 7, y: 8 });
      expect(Math.abs((removed?.removedAt?.getTime() ?? 0) - Date.now())).toBeLessThan(60_000);
      expect(await save(a, { do: "remove", id }, { do: "remove", id: randomUUID() })).toEqual({
        refused: [],
      });
      expect(await rowsOf(a)).toEqual([removed]);
    });

    it("restore: puts a removed note back, sets both on one that stands, and inserts one with no row", async () => {
      const a = await start();
      const [id, other] = [randomUUID(), randomUUID()];
      await save(a, { do: "add", id, at: at(1), text: "แรก" });
      await save(a, { do: "remove", id });
      expect(await save(a, { do: "restore", id, at: at(2), text: "คืน" })).toEqual({ refused: [] });
      expect(await rowOf(a, id)).toMatchObject({ x: 2, text: "คืน", removedAt: null });
      await save(
        a,
        { do: "restore", id, at: at(3), text: "อีกครั้ง" },
        { do: "restore", id: other, at: at(4), text: "ใหม่" },
      );
      expect(await rowsOf(a)).toMatchObject([
        { id, x: 3, text: "อีกครั้ง" },
        { id: other, x: 4, text: "ใหม่", kind: "note" },
      ]);
    });

    it("cleans a note's text as the page does", async () => {
      const a = await start();
      const id = randomUUID();
      await save(a, { do: "add", id, at: at(0), text: " a\tb\r\nc\u0000 " });
      expect((await rowOf(a, id))?.text).toBe(" a b\nc ");
    });
  });

  // Row 8: two tabs, or two people, on one brand.
  it("two services on one project: the later place wins, and a removed note never comes back", async () => {
    const a = await start();
    const other = boardService({
      db: t.app,
      getSession: (headers) => auth.api.getSession({ headers }),
    });
    const id = randomUUID();
    await save(a, { do: "add", id, at: at(1), text: "คำที่ลบ" });
    await save(a, { do: "set", id: "situation", at: at(24) });
    await other.save(a.headers, a.workspaceId, {
      projectId: a.projectId,
      changes: [
        { do: "set", id: "situation", at: at(48) },
        { do: "remove", id },
      ],
    });
    expect(
      await save(a, { do: "set", id, text: "พิมพ์ช้า" }, { do: "set", id: "audience", at: at(72) }),
    ).toEqual({ refused: [{ id, why: "gone" }] });
    expect(await save(a, { do: "add", id, at: at(1), text: "พิมพ์ช้า" })).toEqual({
      refused: [{ id, why: "gone" }],
    });
    expect((await rowOf(a, id))?.text).toBe("");
    expect(await openBoard(a)).toEqual([
      { kind: "node", id: "situation", at: at(48) },
      { kind: "node", id: "audience", at: at(72) },
    ]);
  });

  // Row B4.
  it("one bad change never costs the others", async () => {
    const a = await start();
    const long = randomUUID();
    const answer = await save(
      a,
      { do: "set", id: "not-a-node", at: at(1) },
      { do: "add", id: long, at: at(1), text: "ก".repeat(501) },
      { do: "set", id: "audience", at: at(20_001) },
      { do: "fly", id: "positioning", at: at(1) },
      { do: "set", id: "situation", at: at(24) },
    );
    expect(answer).toEqual({
      refused: [
        { id: "not-a-node", why: "unknown" },
        { id: long, why: "invalid" },
        { id: "audience", why: "invalid" },
        { id: "positioning", why: "invalid" },
      ],
    });
    expect(await rowsOf(a)).toMatchObject([{ id: "situation", x: 24 }]);
  });

  it("a list with nothing to store is answered and writes nothing", async () => {
    const a = await start();
    expect(await save(a, { do: "set", id: "not-a-node", at: at(1) })).toEqual({
      refused: [{ id: "not-a-node", why: "unknown" }],
    });
    expect(await rowsOf(a)).toEqual([]);
  });

  describe("the most notes of a brand (row 4)", () => {
    it("takes the 50th and refuses the 51st, by add and by restore", async () => {
      const a = await start();
      const [removed] = await seedNotes(a, 1, () => new Date());
      const seeded = await seedNotes(a, BOARD_NOTES_MAX - 1);
      const last = randomUUID();
      const [over, back] = [randomUUID(), randomUUID()];
      expect(
        await save(
          a,
          { do: "add", id: last, at: at(1), text: "50" },
          { do: "add", id: over, at: at(1), text: "51" },
          { do: "restore", id: removed ?? "", at: at(1), text: "51" },
          { do: "restore", id: back, at: at(1), text: "51" },
          // Neither of these makes a note more.
          { do: "restore", id: seeded[0] ?? "", at: at(9), text: "อยู่แล้ว" },
          { do: "add", id: seeded[1] ?? "", at: at(9), text: "อยู่แล้ว" },
          { do: "set", id: "situation", at: at(24) },
        ),
      ).toEqual({ refused: [over, removed, back].map((id) => ({ id, why: "full" })) });
      expect((await openBoard(a)).filter((item) => item.kind === "note")).toHaveLength(50);
      expect(await rowOf(a, seeded[0] ?? "")).toMatchObject({ x: 9, text: "อยู่แล้ว" });
      expect(await rowOf(a, "situation")).toBeDefined();
    });

    it("applies the removals first, so one list can take one away and add another", async () => {
      const a = await start();
      const [first] = await seedNotes(a, BOARD_NOTES_MAX);
      const id = randomUUID();
      expect(
        await save(a, { do: "add", id, at: at(1), text: "" }, { do: "remove", id: first ?? "" }),
      ).toEqual({ refused: [] });
      expect(await openBoard(a)).toHaveLength(BOARD_NOTES_MAX);
    });

    it("counts the notes of this project alone, and only those on the board", async () => {
      const a = await start();
      const { projectId } = await business.create(a.headers, a.workspaceId, {
        projectName: "อีกแบรนด์",
        idea: "อีกแบรนด์",
      });
      await seedNotes({ ...a, projectId }, BOARD_NOTES_MAX);
      await seedNotes(a, 60, () => new Date());
      await save(
        a,
        { do: "set", id: "situation", at: at(1) },
        { do: "set", id: "audience", at: at(1) },
      );
      await seedNotes(a, BOARD_NOTES_MAX - 1);
      expect(await save(a, { do: "add", id: randomUUID(), at: at(1), text: "" })).toEqual({
        refused: [],
      });
    });

    it("holds under two saves at once", async () => {
      const a = await start();
      await seedNotes(a, BOARD_NOTES_MAX - 1);
      const answers = await Promise.all(
        [randomUUID(), randomUUID()].map((id) => save(a, { do: "add", id, at: at(1), text: "" })),
      );
      expect(answers.flatMap((answer) => answer.refused.map(({ why }) => why))).toEqual(["full"]);
      expect(await openBoard(a)).toHaveLength(BOARD_NOTES_MAX);
    });
  });

  it("queues on the project row's lock, so nothing is read or written while it is held", async () => {
    const a = await start();
    let settled = false;
    let call: Promise<unknown> = Promise.resolve();
    await t.admin.transaction(async (holder) => {
      await holder.execute(sql`select id from project where id = ${a.projectId} for update`);
      call = save(a, { do: "set", id: "situation", at: at(24) }).then(() => {
        settled = true;
      });
      const deadline = Date.now() + 30_000;
      for (;;) {
        const [row] = await t.admin.execute<{ n: number }>(
          sql`select count(*)::int as n from pg_stat_activity
            where datname = current_database() and pid <> pg_backend_pid()
              and wait_event_type = 'Lock' and query ilike '%from "project"%for update%'`,
        );
        if ((row?.n ?? 0) > 0) break;
        if (settled) throw new Error("the save did not wait");
        if (Date.now() > deadline) throw new Error("timed out waiting for the lock");
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      expect(await rowsOf(a)).toEqual([]);
    });
    await call;
    expect(await rowsOf(a)).toHaveLength(1);
  }, 60_000);

  it("keeps the newest 100 removed notes of the project and deletes the older ones", async () => {
    const a = await start();
    const second = await business.create(a.headers, a.workspaceId, {
      projectName: "อีกแบรนด์",
      idea: "อีกแบรนด์",
    });
    const other = { ...a, ...second };
    const day = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * 86_400_000);
    await seedNotes(other, 101, (n) => day(n + 1_000));
    const removed = await seedNotes(a, 100, day);
    // The same id on the other board, which only its own trimming may take.
    await t.admin.insert(boardItem).values({
      workspaceId: a.workspaceId,
      projectId: other.projectId,
      id: removed[0] ?? "",
      kind: "note",
      x: 0,
      y: 0,
      text: "",
      removedAt: day(0),
      createdBy: a.userId,
    });
    const [standing] = await seedNotes(a, 1);
    await save(a, { do: "set", id: "situation", at: at(1) });
    expect(await rowsOf(a)).toHaveLength(102);
    await save(a, { do: "remove", id: standing ?? "" });
    const left = (await rowsOf(a)).map((row) => row.id);
    expect(left).toHaveLength(101);
    expect(left).toContain("situation");
    expect(left).toContain(standing);
    expect(left).not.toContain(removed[0]);
    expect(await rowsOf(other)).toHaveLength(102);
  });

  describe("whose board it is (row 9)", () => {
    it("an unknown project and another workspace's are one not-found, and no row is written", async () => {
      const a = await start();
      const b = await start();
      for (const projectId of [randomUUID(), a.projectId]) {
        const error = await refusal(
          board.save(b.headers, b.workspaceId, {
            projectId,
            changes: [{ do: "set", id: "situation", at: at(1) }],
          }),
        );
        expect(error).toBeInstanceOf(BusinessError);
        expect(error).toMatchObject({
          reason: "not-found",
          message: "business refused: not-found",
        });
      }
      expect(await rowsOf(a)).toEqual([]);
    });

    it("is denied without a session, with no workspace and for a workspace the person is not in", async () => {
      const a = await start();
      const b = await start();
      const input = {
        projectId: a.projectId,
        changes: [{ do: "set", id: "situation", at: at(1) }],
      };
      for (const [headers, workspaceId, status] of [
        [new Headers(), a.workspaceId, 401],
        [a.headers, null, 403],
        [b.headers, a.workspaceId, 404],
      ] as const) {
        const error = await refusal(board.save(headers, workspaceId, input));
        expect(error).toBeInstanceOf(Denied);
        expect(error).toMatchObject({ status });
      }
      expect(await rowsOf(a)).toEqual([]);
    });

    // Rule 2: the helper's condition stands also where row security does not.
    it("with row security out of the way, another workspace's board is still not found and not read", async () => {
      const a = await start();
      const b = await start();
      const asAdmin = {
        db: t.admin,
        getSession: (headers: Headers) => auth.api.getSession({ headers }),
      };
      await save(a, { do: "set", id: "situation", at: at(1) });
      const error = await refusal(
        boardService(asAdmin).save(b.headers, b.workspaceId, {
          projectId: a.projectId,
          changes: [{ do: "set", id: "situation", at: at(2) }],
        }),
      );
      expect(error).toMatchObject({ reason: "not-found" });
      expect((await rowOf(a, "situation"))?.x).toBe(1);
      expect(await t.admin.transaction((tx) => readBoard(tx, b.workspaceId, a.projectId))).toEqual(
        [],
      );
    });
  });

  it("refuses what is not a list of changes, whatever the caller checked", async () => {
    const a = await start();
    const twice = { do: "set", id: "situation", at: at(1) };
    for (const changes of [[], [twice, twice]]) {
      const error = await refusal(
        board.save(a.headers, a.workspaceId, { projectId: a.projectId, changes }),
      );
      expect(error).toMatchObject({ reason: "invalid-input" });
    }
    expect(await rowsOf(a)).toEqual([]);
  });

  it("a save the database refuses is not-saved whole, with no word of the note", async () => {
    const a = await start();
    const id = randomUUID();
    await t.admin.execute(sql`alter table board_item add constraint test_only check (x <> 7777)`);
    try {
      const error = await refusal(
        save(
          a,
          { do: "set", id: "situation", at: at(1) },
          { do: "add", id, at: at(7777), text: "คำลับ" },
        ),
      );
      expect(error).toBeInstanceOf(BusinessError);
      expect(error).toMatchObject({ reason: "not-saved" });
      expect((error as Error).cause).toBeUndefined();
      expect((error as Error).message).toBe("business refused: not-saved");
    } finally {
      await t.admin.execute(sql`alter table board_item drop constraint test_only`);
    }
    expect(await rowsOf(a)).toEqual([]);
  });

  describe("what opening a project reads", () => {
    it("the places and the notes on the board, only when asked", async () => {
      const a = await start();
      const [id, gone] = [randomUUID(), randomUUID()];
      await save(a, { do: "set", id: "situation", at: at(24, 48) });
      await save(a, { do: "add", id, at: at(-1, 2), text: "มาร์กเกอร์-โน้ต" });
      await save(a, { do: "add", id: gone, at: at(1), text: "x" });
      await save(a, { do: "remove", id: gone });
      // A board of the same workspace that is not this one.
      const { projectId } = await business.create(a.headers, a.workspaceId, {
        projectName: "อีกแบรนด์",
        idea: "อีกแบรนด์",
      });
      await save({ ...a, projectId }, { do: "set", id: "audience", at: at(1) });
      expect(await openBoard(a)).toEqual([
        { kind: "node", id: "situation", at: at(24, 48) },
        { kind: "note", id, at: at(-1, 2), text: "มาร์กเกอร์-โน้ต" },
      ]);
      // The doors that call a model open the project this way, so none of them ever holds a note.
      const without = await business.open(a.headers, a.workspaceId, a.projectId);
      expect(without.board).toEqual([]);
      expect(JSON.stringify(without)).not.toContain("มาร์กเกอร์-โน้ต");
    });

    it("in the order they were made, whatever their ids or their place in the table", async () => {
      const a = await start();
      const made = (id: string, second: number) => ({
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        id,
        kind: "node",
        x: 0,
        y: 0,
        createdBy: a.userId,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, second)),
      });
      await t.admin
        .insert(boardItem)
        .values([made("audience", 2), made("positioning", 1), made("situation", 2)]);
      expect((await openBoard(a)).map(({ id }) => id)).toEqual([
        "positioning",
        "audience",
        "situation",
      ]);
    });

    it("leaves out a row that no longer parses with one line, and an unknown node with none", async () => {
      const a = await start();
      const base = { workspaceId: a.workspaceId, projectId: a.projectId, y: 0, createdBy: "u" };
      await t.admin.insert(boardItem).values([
        // 1,500 letters for the database and 3,000 units for the engine.
        { ...base, id: randomUUID(), kind: "note", x: 0, text: "😀".repeat(1_500) },
        { ...base, id: "card-of-old", kind: "node", x: 0 },
        { ...base, id: "situation", kind: "node", x: 24 },
      ]);
      const capture = captureLines();
      let read;
      try {
        read = await openBoard(a);
      } finally {
        capture.restore();
      }
      expect(read).toEqual([{ kind: "node", id: "situation", at: at(24) }]);
      expect(capture.lines.map((line) => expectLineShape(line))).toMatchObject([
        { step: "board", level: "warn", outcome: "stored-invalid" },
      ]);
      expect(JSON.stringify(capture.lines)).not.toContain("😀");
    });
  });

  // ORV-372 tech notes section 3, task L3; spec rows 2, 3, 7, 9 and 12.
  describe("the links a person draws", () => {
    const linksOf = (a: Who) =>
      t.admin
        .select()
        .from(boardLink)
        .where(eq(boardLink.projectId, a.projectId))
        .orderBy(asc(boardLink.createdAt));
    const pairs = async (a: Who) => (await linksOf(a)).map((r) => `${r.fromNode}>${r.toNode}`);
    const link = (from: string, to = "logo-mark"): Change => ({ do: "link", id: `${from}>${to}` });
    const unlink = (from: string, to = "logo-mark"): Change => ({
      do: "unlink",
      id: `${from}>${to}`,
    });
    const opened = async (a: Who) =>
      (await business.open(a.headers, a.workspaceId, a.projectId)).links;

    it("link: one row, and the same link again changes nothing", async () => {
      const a = await start();
      expect(await save(a, link("audience"))).toEqual({ refused: [] });
      const first = await linksOf(a);
      expect(first).toMatchObject([
        {
          workspaceId: a.workspaceId,
          projectId: a.projectId,
          fromNode: "audience",
          toNode: "logo-mark",
          createdBy: a.userId,
        },
      ]);
      expect(await save(a, link("audience"))).toEqual({ refused: [] });
      expect(await linksOf(a)).toEqual(first);
      expect(await rowsOf(a)).toEqual([]);
    });

    it("unlink: takes that link away and no other, and with no link does nothing", async () => {
      const a = await start();
      await save(a, link("audience"), link("positioning"), link("business-core"));
      expect(await save(a, unlink("audience"), unlink("business-core"))).toEqual({ refused: [] });
      expect(await pairs(a)).toEqual(["positioning>logo-mark"]);
      expect(await save(a, unlink("audience"), unlink("color", "audience"))).toEqual({
        refused: [],
      });
      expect(await pairs(a)).toEqual(["positioning>logo-mark"]);
      await save(a, link("audience"));
      expect(await pairs(a)).toEqual(["positioning>logo-mark", "audience>logo-mark"]);
    });

    it("judges each pair again, and a refused one never costs the rest (B4, row 7)", async () => {
      const a = await start();
      const answer = await save(
        a,
        link("logo-mark"),
        link("name"),
        link("logo-mark", "color"),
        link("typography", "color"),
        link("competitive-frame"),
        link("situation"),
        link("guidebook"),
        { do: "link", id: "audience" },
        { do: "set", id: "situation", at: at(24) },
        link("audience"),
      );
      const why = Object.fromEntries(answer.refused.map(({ id, why }) => [id, why]));
      expect(why).toEqual({
        "logo-mark>logo-mark": "self",
        "name>logo-mark": "used",
        "logo-mark>color": "circle",
        "typography>color": "not-taken",
        "competitive-frame>logo-mark": "brands",
        "situation>logo-mark": "no-use",
        "guidebook>logo-mark": "unknown",
        audience: "invalid",
      });
      expect(await pairs(a)).toEqual(["audience>logo-mark"]);
      expect(await rowsOf(a)).toMatchObject([{ id: "situation", x: 24 }]);
    });

    it("refuses the fourth into a node (row 9), within a list and after it", async () => {
      const a = await start();
      const fourth = { refused: [{ id: "identity-frame>logo-mark", why: "full" }] };
      expect(
        await save(
          a,
          link("audience"),
          link("positioning"),
          link("business-core"),
          link("identity-frame"),
        ),
      ).toEqual(fourth);
      expect(await save(a, link("identity-frame"))).toEqual(fourth);
      expect(await linksOf(a)).toHaveLength(3);
      // One that stands is a repeat, also at three.
      expect(await save(a, link("audience"))).toEqual({ refused: [] });
    });

    it("takes one away and adds one at three, whatever their order in the list", async () => {
      const a = await start();
      await save(a, link("audience"), link("positioning"), link("business-core"));
      expect(await save(a, link("identity-frame"), unlink("audience"))).toEqual({ refused: [] });
      // The one that stays is still there when the list links it again.
      expect(
        await save(a, unlink("identity-frame"), link("audience"), link("positioning")),
      ).toEqual({ refused: [] });
      expect((await pairs(a)).sort()).toEqual([
        "audience>logo-mark",
        "business-core>logo-mark",
        "positioning>logo-mark",
      ]);
    });

    it("holds three under two saves at once", async () => {
      const a = await start();
      await save(a, link("audience"), link("positioning"));
      const answers = await Promise.all(
        ["business-core", "identity-frame"].map((from) => save(a, link(from))),
      );
      expect(answers.flatMap(({ refused }) => refused.map(({ why }) => why))).toEqual(["full"]);
      expect(await linksOf(a)).toHaveLength(3);
    });

    it("counts and removes in this project alone", async () => {
      const a = await start();
      const other = {
        ...a,
        ...(await business.create(a.headers, a.workspaceId, {
          projectName: "อีกแบรนด์",
          idea: "อีกแบรนด์",
        })),
      };
      await save(other, link("audience"), link("positioning"), link("business-core"));
      expect(await save(a, link("audience"), link("identity-frame"))).toEqual({ refused: [] });
      await save(a, unlink("audience"));
      expect(await linksOf(other)).toHaveLength(3);
      expect(await opened(a)).toEqual([{ from: "identity-frame", to: "logo-mark" }]);
    });

    it("comes back when the project is opened, also for a caller that asks for no board", async () => {
      const a = await start();
      expect(await opened(a)).toEqual([]);
      await save(a, link("positioning"));
      await save(a, link("audience"));
      expect(await opened(a)).toEqual([
        { from: "positioning", to: "logo-mark" },
        { from: "audience", to: "logo-mark" },
      ]);
    });

    it("leaves out a node or a pair this app does not know, without a line, and counts neither", async () => {
      const a = await start();
      const old = (fromNode: string, toNode: string) => ({
        workspaceId: a.workspaceId,
        projectId: a.projectId,
        fromNode,
        toNode,
        createdBy: "u",
      });
      await t.admin
        .insert(boardLink)
        .values([
          old("card-of-old", "logo-mark"),
          old("audience", "card-of-old"),
          old("situation", "logo-mark"),
          old("audience", "logo-mark"),
        ]);
      const capture = captureLines();
      try {
        expect(await opened(a)).toEqual([{ from: "audience", to: "logo-mark" }]);
        expect(await save(a, link("positioning"), link("business-core"))).toEqual({ refused: [] });
        // A pair that has left the list can still be taken away.
        await save(a, unlink("situation"), unlink("audience"));
      } finally {
        capture.restore();
      }
      expect(capture.lines).toEqual([]);
      expect((await pairs(a)).sort()).toEqual([
        "audience>card-of-old",
        "business-core>logo-mark",
        "card-of-old>logo-mark",
        "positioning>logo-mark",
      ]);
    });

    it("an unknown project, another workspace's and no workspace store nothing (row 12)", async () => {
      const a = await start();
      const b = await start();
      await save(a, link("audience"));
      for (const projectId of [randomUUID(), a.projectId]) {
        for (const change of [link("positioning"), unlink("audience")]) {
          const error = await refusal(
            board.save(b.headers, b.workspaceId, { projectId, changes: [change] }),
          );
          expect(error).toMatchObject({ reason: "not-found" });
        }
      }
      const input = { projectId: a.projectId, changes: [link("positioning")] };
      expect(await refusal(board.save(a.headers, null, input))).toMatchObject({ status: 403 });
      expect(await pairs(a)).toEqual(["audience>logo-mark"]);
    });

    it("with row security out of the way, another workspace's links are still not read", async () => {
      const a = await start();
      const b = await start();
      await save(a, link("audience"));
      expect(await t.admin.transaction((tx) => readLinks(tx, b.workspaceId, a.projectId))).toEqual(
        [],
      );
    });

    it("is not saved in part when the database refuses a place in the same list", async () => {
      const a = await start();
      await save(a, link("audience"));
      await t.admin.execute(sql`alter table board_item add constraint test_link check (x <> 7776)`);
      try {
        const error = await refusal(
          save(a, unlink("audience"), link("positioning"), {
            do: "set",
            id: "situation",
            at: at(7776),
          }),
        );
        expect(error).toMatchObject({ reason: "not-saved" });
      } finally {
        await t.admin.execute(sql`alter table board_item drop constraint test_link`);
      }
      expect(await pairs(a)).toEqual(["audience>logo-mark"]);
    });

    it("answers a link the database refuses with the closed word", async () => {
      const a = await start();
      await t.admin.execute(
        sql`alter table board_link add constraint test_link check (from_node <> 'positioning') not valid`,
      );
      try {
        expect(await refusal(save(a, link("positioning")))).toMatchObject({ reason: "not-saved" });
      } finally {
        await t.admin.execute(sql`alter table board_link drop constraint test_link`);
      }
    });
  });

  it("goes with its workspace", async () => {
    const a = await start();
    await save(a, { do: "set", id: "situation", at: at(1) });
    await t.admin.delete(organization).where(eq(organization.id, a.workspaceId));
    expect(await rowsOf(a)).toEqual([]);
    expect(await t.admin.select().from(project).where(eq(project.id, a.projectId))).toEqual([]);
  });
});
