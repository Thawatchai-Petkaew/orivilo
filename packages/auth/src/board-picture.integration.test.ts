import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { and, boardItem, boardPicture, eq, member, sql } from "@orivilo/db";
import { createTestDatabase, HAS_TEST_DATABASE, type TestDatabase } from "@orivilo/db/testing";
import {
  BOARD_PICTURES_MAX,
  BOARD_PICTURES_MAX_BYTES,
  type BoardSave,
} from "@orivilo/intent-engine";
import { testUtils } from "better-auth/plugins";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Denied } from "./access.ts";
import { boardPictureService, sweepPictures } from "./board-picture.ts";
import { boardService, readBoard } from "./board.ts";
import { businessService } from "./business.ts";
import { createAuth } from "./config.ts";
import { captureLines, expectLineShape } from "./log-testing.ts";

// ORV-383 tech notes sections 3 to 6 at the services, against a throwaway database as orivilo_app.
// Storage is a set of keys: what is in it after each step is what the tests are about.
type Change = BoardSave["changes"][number];
const at = (x: number, y = 0) => ({ x, y });
const SHA = "a".repeat(64);
const OTHER_SHA = "b".repeat(64);

describe.runIf(HAS_TEST_DATABASE)("the reference pictures of a board", () => {
  let t: TestDatabase;
  let auth: ReturnType<typeof make>;
  let pictures: ReturnType<typeof boardPictureService>;
  let board: ReturnType<typeof boardService>;
  let business: ReturnType<typeof businessService>;
  const files = new Set<string>();
  const named = vi.fn<(workspaceId: string) => void>();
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
    return {
      userId: user.id,
      headers,
      workspaceId,
      projectId: await another(headers, workspaceId),
    };
  };
  const another = async (headers: Headers, workspaceId: string) =>
    (await business.create(headers, workspaceId, { projectName: "ร้าน", idea: "ขายกาแฟ" }))
      .projectId;
  type Who = Awaited<ReturnType<typeof start>>;

  const reserve = (a: Who, id: string, bytes = 1_000, sha256 = SHA) =>
    pictures.reserve(a.headers, a.workspaceId, {
      projectId: a.projectId,
      id,
      storageKey: `${a.workspaceId}/${randomUUID()}`,
      bytes,
      sha256,
      width: 640,
      height: 480,
    });
  const confirm = (a: Who, id: string, place = at(1, 2), sha256 = SHA) =>
    pictures.confirm(a.headers, a.workspaceId, { projectId: a.projectId, id, at: place, sha256 });
  const look = (a: Who, id: string) =>
    pictures.look(a.headers, a.workspaceId, { projectId: a.projectId, id });
  const read = (a: Who, id: string) =>
    pictures.forRead(a.headers, a.workspaceId, { projectId: a.projectId, id });
  /** The three steps of the route: the row, the file, the board. */
  const upload = async (a: Who, id = randomUUID(), bytes = 1_000) => {
    const row = await reserve(a, id, bytes);
    if (row.state !== "coming") throw new Error(row.state);
    files.add(row.storageKey);
    await confirm(a, id);
    return { id, storageKey: row.storageKey };
  };
  const save = (a: Who, ...changes: Change[]) =>
    board.save(a.headers, a.workspaceId, { projectId: a.projectId, changes });
  const openBoard = async (a: Who) =>
    (await business.open(a.headers, a.workspaceId, a.projectId, { board: true })).board;
  const pictureRow = async (a: Who, id: string) =>
    (
      await t.admin
        .select()
        .from(boardPicture)
        .where(and(eq(boardPicture.projectId, a.projectId), eq(boardPicture.id, id)))
    )[0];
  const itemRow = async (a: Who, id: string) =>
    (
      await t.admin
        .select()
        .from(boardItem)
        .where(and(eq(boardItem.projectId, a.projectId), eq(boardItem.id, id)))
    )[0];
  /** Turns the clock back for one row, as Postgres writes an interval. */
  const stateAge = (id: string, age: string) =>
    t.admin.execute(
      sql`update board_picture set state_at = clock_timestamp() - ${age}::interval where id = ${id}`,
    );
  const removedAge = (id: string, age: string) =>
    t.admin.execute(
      sql`update board_item set removed_at = clock_timestamp() - ${age}::interval where id = ${id}`,
    );
  const remove = vi.fn(async (key: string) => void files.delete(key));
  const sweep = (a: Who, more: { remove?: typeof remove } = {}) =>
    sweepPictures({ db: t.app, remove, ...more }, a.workspaceId);
  const reason = (work: Promise<unknown>) =>
    work.then(
      () => "nothing",
      (error: unknown) => (error as { reason?: unknown }).reason ?? error,
    );
  /** Holds the project's lock while `calls` start one after the other, so they queue in that order. */
  const inOrder = async (a: Who, ...calls: (() => Promise<unknown>)[]) => {
    const started: Promise<unknown>[] = [];
    let settling: Promise<PromiseSettledResult<unknown>[]> = Promise.resolve([]);
    await t.admin.transaction(async (holder) => {
      await holder.execute(sql`select id from project where id = ${a.projectId} for update`);
      for (const [n, call] of calls.entries()) {
        started.push(call());
        settling = Promise.allSettled(started);
        const deadline = Date.now() + 30_000;
        for (;;) {
          const [row] = await t.admin.execute<{ n: number }>(
            sql`select count(*)::int as n from pg_stat_activity where datname = current_database()
                and wait_event_type = 'Lock' and query ilike '%from "project"%for update%'`,
          );
          if ((row?.n ?? 0) > n) break;
          if (Date.now() > deadline) throw new Error(`call ${n} did not wait for the lock`);
          await new Promise((resolve) => setTimeout(resolve, 10));
        }
      }
    });
    return settling;
  };

  beforeAll(async () => {
    t = await createTestDatabase();
    auth = make(t.app);
    const deps = { db: t.app, getSession: (headers: Headers) => auth.api.getSession({ headers }) };
    pictures = boardPictureService(deps);
    board = boardService(deps, { picture: named });
    business = businessService(deps);
  }, 60_000);
  beforeEach(() => {
    files.clear();
    remove.mockClear();
    named.mockClear();
  });
  afterAll(async () => {
    await t?.drop();
  });

  describe("sending one (rows 3 and 7)", () => {
    it("the row comes before the file, and it is a picture only once it is confirmed", async () => {
      const a = await start();
      const id = randomUUID();
      expect(await look(a, id)).toEqual({ state: "open" });
      const row = await reserve(a, id);
      expect(row).toMatchObject({ state: "coming" });
      expect(await pictureRow(a, id)).toMatchObject({
        workspaceId: a.workspaceId,
        storageKey: "storageKey" in row ? row.storageKey : "",
        byteCount: 1_000,
        sha256: SHA,
        width: 640,
        height: 480,
        state: "coming",
        createdBy: a.userId,
      });
      expect(await openBoard(a)).toEqual([]);
      expect(await reason(read(a, id))).toBe("not-found");
      await confirm(a, id, at(24, -48));
      expect((await pictureRow(a, id))?.state).toBe("stored");
      const item = await itemRow(a, id);
      expect(item).toMatchObject({ kind: "picture", text: null, createdBy: a.userId });
      expect(await openBoard(a)).toEqual([
        {
          kind: "picture",
          id,
          at: at(24, -48),
          width: 640,
          height: 480,
          bytes: 1_000,
          addedAt: item?.createdAt.toISOString(),
        },
      ]);
    });

    it("sent again while it is coming, it keeps its key and takes the new measures and time", async () => {
      const a = await start();
      const id = randomUUID();
      const first = await reserve(a, id);
      await stateAge(id, "50 minutes");
      const second = await pictures.reserve(a.headers, a.workspaceId, {
        projectId: a.projectId,
        id,
        storageKey: `${a.workspaceId}/${randomUUID()}`,
        bytes: 2_000,
        sha256: "b".repeat(64),
        width: 10,
        height: 20,
      });
      expect(second).toEqual(first);
      const row = await pictureRow(a, id);
      expect(row).toMatchObject({
        byteCount: 2_000,
        sha256: "b".repeat(64),
        width: 10,
        height: 20,
        state: "coming",
      });
      expect(Date.now() - (row?.stateAt.getTime() ?? 0)).toBeLessThan(60_000);
    });

    it("sent again once it is stored, it is answered as stored and nothing is written", async () => {
      const a = await start();
      const { id } = await upload(a);
      const [row, item] = [await pictureRow(a, id), await itemRow(a, id)];
      const stored = { state: "stored", width: 640, height: 480, bytes: 1_000 };
      expect(await look(a, id)).toEqual(stored);
      expect(await reserve(a, id, 5)).toEqual(stored);
      await confirm(a, id, at(500));
      expect([await pictureRow(a, id), await itemRow(a, id)]).toEqual([row, item]);
    });

    it("sent again while its file is being deleted, it is not found", async () => {
      const a = await start();
      const { id } = await upload(a);
      await t.admin.execute(sql`update board_picture set state = 'leaving' where id = ${id}`);
      for (const step of [look, reserve, confirm]) {
        expect(await reason(step(a, id)), step.name).toBe("not-found");
      }
      // The same for one that never stood on the board.
      const broken = randomUUID();
      await reserve(a, broken);
      await t.admin.execute(sql`update board_picture set state = 'leaving' where id = ${broken}`);
      for (const step of [look, reserve, confirm]) {
        expect(await reason(step(a, broken)), step.name).toBe("not-found");
      }
    });

    // One id has one key, so two files under it would be written over each other outside the lock.
    it("another file under an id that is on its way is refused, and the first one is kept", async () => {
      const a = await start();
      const id = randomUUID();
      const first = await reserve(a, id);
      expect(await reason(reserve(a, id, 2_000, OTHER_SHA))).toBe("not-found");
      expect(await reserve(a, id)).toEqual(first);
      await confirm(a, id);
      expect(await pictureRow(a, id)).toMatchObject({ state: "stored", sha256: SHA });
    });

    it("an upload whose row has since taken another file's fingerprint keeps nothing", async () => {
      const a = await start();
      const id = randomUUID();
      await reserve(a, id);
      await stateAge(id, "3 minutes");
      await reserve(a, id, 2_000, OTHER_SHA);
      expect(await reason(confirm(a, id))).toBe("not-found");
      expect((await pictureRow(a, id))?.state).toBe("coming");
      expect(await itemRow(a, id)).toBeUndefined();
      await confirm(a, id, at(1), OTHER_SHA);
      expect(await pictureRow(a, id)).toMatchObject({ state: "stored", sha256: OTHER_SHA });
      // Nor is the earlier one told that its file is the picture.
      expect(await reason(confirm(a, id))).toBe("not-found");
    });

    it("confirming waits for whoever holds the project", async () => {
      const a = await start();
      const id = randomUUID();
      await reserve(a, id);
      expect(await inOrder(a, () => confirm(a, id))).toMatchObject([{ status: "fulfilled" }]);
    });

    it("the same id in two projects is two pictures, at every step", async () => {
      const a = await start();
      const b = { ...a, projectId: await another(a.headers, a.workspaceId) };
      const id = randomUUID();
      const inA = await upload(a, id);
      expect(await look(b, id)).toEqual({ state: "open" });
      const row = await reserve(b, id, 2_000);
      const c = { ...a, projectId: await another(a.headers, a.workspaceId) };
      const other = randomUUID();
      await reserve(c, id);
      await reserve(b, other);
      await confirm(b, id);
      expect((await pictureRow(c, id))?.state).toBe("coming");
      expect((await pictureRow(b, other))?.state).toBe("coming");
      expect(await openBoard(a)).toMatchObject([{ id, bytes: 1_000 }]);
      expect(await openBoard(b)).toMatchObject([{ id, bytes: 2_000 }]);
      await save(a, { do: "remove", id });
      expect(await reason(read(a, id))).toBe("not-found");
      await t.admin
        .update(boardItem)
        .set({ removedAt: new Date(Date.now() - 25 * 3_600_000) })
        .where(and(eq(boardItem.projectId, a.projectId), eq(boardItem.id, id)));
      await sweep(a);
      expect(remove.mock.calls).toEqual([[inA.storageKey]]);
      expect([await pictureRow(a, id), await itemRow(a, id)]).toEqual([undefined, undefined]);
      expect(await read(b, id)).toMatchObject({
        storageKey: "storageKey" in row && row.storageKey,
      });
    });

    it("a note's id is not found, and the note stays", async () => {
      const a = await start();
      const id = randomUUID();
      await save(a, { do: "add", id, at: at(1), text: "โน้ต" });
      expect(await reason(look(a, id))).toBe("not-found");
      expect(await reason(reserve(a, id))).toBe("not-found");
      expect(await itemRow(a, id)).toMatchObject({ kind: "note", text: "โน้ต" });
    });

    it("a picture with no row cannot be confirmed", async () => {
      const a = await start();
      const id = randomUUID();
      expect(await reason(confirm(a, id))).toBe("not-found");
      expect(await itemRow(a, id)).toBeUndefined();
    });

    it("what the database refuses is not-saved whole, with no word of the driver", async () => {
      const a = await start();
      const [bad, id] = [randomUUID(), randomUUID()];
      const error = await reserve(a, bad, 0).catch((e: unknown) => e);
      expect(error).toMatchObject({ reason: "not-saved", message: "business refused: not-saved" });
      expect((error as Error).cause).toBeUndefined();
      await reserve(a, id);
      expect(await reason(confirm(a, id, at(20_001)))).toBe("not-saved");
      expect((await pictureRow(a, id))?.state).toBe("coming");
    });
  });

  describe("the two limits of a brand (row 6)", () => {
    /** Pictures straight into the tables. */
    const seed = async (a: Who, count: number, bytes: number) => {
      const ids = Array.from({ length: count }, () => randomUUID());
      const base = { workspaceId: a.workspaceId, projectId: a.projectId, createdBy: a.userId };
      await t.admin.insert(boardPicture).values(
        ids.map((id) => ({
          ...base,
          id,
          storageKey: `${a.workspaceId}/${id}`,
          byteCount: bytes,
          sha256: SHA,
          width: 1,
          height: 1,
          state: "stored",
        })),
      );
      await t.admin
        .insert(boardItem)
        .values(ids.map((id) => ({ ...base, id, kind: "picture", x: 0, y: 0 })));
      return ids;
    };

    it("takes the 20th picture and refuses the 21st, before and after its body is read", async () => {
      const a = await start();
      const [first = ""] = await seed(a, BOARD_PICTURES_MAX - 1, 1);
      await upload(a);
      const id = randomUUID();
      expect(await look(a, id)).toEqual({ state: "full" });
      expect(await reserve(a, id)).toEqual({ state: "full" });
      expect(await pictureRow(a, id)).toBeUndefined();
      // One whose answer was lost is stored, however full the board is.
      expect(await look(a, first)).toMatchObject({ state: "stored" });
    });

    it("takes the last byte and refuses one more", async () => {
      const a = await start();
      await seed(a, 10, 3_999_999);
      const id = randomUUID();
      expect(BOARD_PICTURES_MAX_BYTES - 39_999_990).toBe(10);
      expect(await look(a, id)).toEqual({ state: "open" });
      expect(await reserve(a, id, 11)).toEqual({ state: "full" });
      expect(await reserve(a, id, 10)).toMatchObject({ state: "coming" });
      expect(await look(a, randomUUID())).toEqual({ state: "full" });
      // The one on its way is not counted against itself.
      expect(await reserve(a, id, 10)).toMatchObject({ state: "coming" });
    });

    it("two at once for the last place: one comes in", async () => {
      const a = await start();
      await seed(a, BOARD_PICTURES_MAX - 1, 1);
      const answers = await Promise.all([reserve(a, randomUUID()), reserve(a, randomUUID())]);
      expect(answers.map((answer) => answer.state).sort()).toEqual(["coming", "full"]);
    });

    it("after 20 that failed there is room again 2 minutes later", async () => {
      const a = await start();
      const ids = Array.from({ length: BOARD_PICTURES_MAX }, () => randomUUID());
      for (const id of ids) await reserve(a, id);
      const id = randomUUID();
      const age = (span: string) =>
        t.admin.execute(
          sql`update board_picture set state_at = clock_timestamp() - ${span}::interval
              where project_id = ${a.projectId}`,
        );
      await age("110 seconds");
      expect(await look(a, id)).toEqual({ state: "full" });
      await age("121 seconds");
      expect(await reserve(a, id)).toMatchObject({ state: "coming" });
    });

    it("one that was removed, one on its way out and another brand's hold no place", async () => {
      const a = await start();
      await seed({ ...a, projectId: await another(a.headers, a.workspaceId) }, 20, 1);
      const [removed = "", leaving = ""] = await seed(a, BOARD_PICTURES_MAX, 1);
      expect(await look(a, randomUUID())).toEqual({ state: "full" });
      await save(a, { do: "remove", id: removed });
      await t.admin.execute(sql`update board_picture set state = 'leaving' where id = ${leaving}`);
      expect(await reserve(a, randomUUID())).toMatchObject({ state: "coming" });
      expect(await reserve(a, randomUUID())).toMatchObject({ state: "coming" });
      expect(await reserve(a, randomUUID())).toEqual({ state: "full" });
    });

    it("undo brings a picture back only where it fits", async () => {
      const a = await start();
      const [first = "", second = ""] = await seed(a, BOARD_PICTURES_MAX, 1);
      const back = (id: string): Change => ({ do: "restore", id, at: at(9), picture: true });
      await save(a, { do: "remove", id: first });
      await upload(a);
      expect(await save(a, back(first))).toEqual({ refused: [{ id: first, why: "full" }] });
      expect((await itemRow(a, first))?.removedAt).not.toBeNull();
      // One that stands takes no more room, and a removal in the same list makes some.
      expect(await save(a, back(second))).toEqual({ refused: [] });
      expect(await save(a, back(first), { do: "remove", id: second })).toEqual({ refused: [] });
      expect(await itemRow(a, first)).toMatchObject({ removedAt: null, x: 9 });
    });

    it("undo counts bytes too, and what the same list brought back before", async () => {
      const a = await start();
      const ids = await seed(a, 11, 3_999_999);
      const [first = "", second = ""] = ids;
      await save(a, { do: "remove", id: first }, { do: "remove", id: second });
      const back = (id: string): Change => ({ do: "restore", id, at: at(0), picture: true });
      expect(await save(a, back(first), back(second))).toEqual({
        refused: [{ id: second, why: "full" }],
      });
    });
  });

  describe("at the board's door (section 6)", () => {
    it("moves, is removed and is restored, with no text at any time", async () => {
      const a = await start();
      const { id } = await upload(a);
      expect(await save(a, { do: "set", id, at: at(7, 8) })).toEqual({ refused: [] });
      expect(await itemRow(a, id)).toMatchObject({ x: 7, y: 8, text: null });
      expect(await save(a, { do: "remove", id })).toEqual({ refused: [] });
      expect(await itemRow(a, id)).toMatchObject({ x: 7, text: null });
      expect((await itemRow(a, id))?.removedAt).not.toBeNull();
      expect(await openBoard(a)).toEqual([]);
      expect(await save(a, { do: "set", id, at: at(1) })).toEqual({
        refused: [{ id, why: "gone" }],
      });
      expect(await save(a, { do: "restore", id, at: at(3, 4), picture: true })).toEqual({
        refused: [],
      });
      expect(await openBoard(a)).toMatchObject([{ kind: "picture", id, at: at(3, 4) }]);
    });

    it("takes nothing of a note, and costs the rest of the list nothing", async () => {
      const a = await start();
      const { id } = await upload(a);
      const other = (await upload(a)).id;
      const note = randomUUID();
      await save(a, { do: "add", id: note, at: at(1), text: "โน้ต" });
      const before = await itemRow(a, id);
      for (const change of [
        { do: "set", id, text: "x" },
        { do: "set", id, at: at(9), text: "" },
        { do: "add", id, at: at(9), text: "" },
        { do: "restore", id, at: at(9), text: "" },
      ]) {
        expect(await save(a, change, { do: "set", id: other, at: at(5) })).toEqual({
          refused: [{ id, why: "invalid" }],
        });
      }
      expect(await itemRow(a, id)).toEqual(before);
      expect((await itemRow(a, other))?.x).toBe(5);
      expect(await save(a, { do: "restore", id: note, at: at(9), picture: true })).toEqual({
        refused: [{ id: note, why: "invalid" }],
      });
      expect(await itemRow(a, note)).toMatchObject({ kind: "note", x: 1, text: "โน้ต" });
    });

    it("restoring one with no row is gone and puts nothing on the board", async () => {
      const a = await start();
      const [id, coming] = [randomUUID(), randomUUID()];
      await reserve(a, coming);
      for (const one of [id, coming]) {
        expect(await save(a, { do: "restore", id: one, at: at(1), picture: true })).toEqual({
          refused: [{ id: one, why: "gone" }],
        });
        expect(await itemRow(a, one)).toBeUndefined();
      }
    });

    it("notes and pictures are counted apart, and trimming takes notes alone", async () => {
      const a = await start();
      const { id } = await upload(a);
      await save(a, { do: "remove", id });
      await removedAge(id, "2 hours");
      const base = { workspaceId: a.workspaceId, projectId: a.projectId, createdBy: a.userId };
      const removed = Array.from({ length: 100 }, () => randomUUID());
      await t.admin.insert(boardItem).values(
        removed.map((one) => ({
          ...base,
          id: one,
          kind: "note",
          x: 0,
          y: 0,
          text: "",
          removedAt: new Date(),
        })),
      );
      await save(a, { do: "set", id: "situation", at: at(1) });
      expect(await itemRow(a, id)).toBeDefined();
      const rows = await t.admin
        .select()
        .from(boardItem)
        .where(and(eq(boardItem.projectId, a.projectId), eq(boardItem.kind, "note")));
      expect(rows).toHaveLength(100);
    });

    it("tells the caller when a save names a picture, with the workspace it checked", async () => {
      const a = await start();
      const { id } = await upload(a);
      const note = randomUUID();
      await save(a, { do: "add", id: note, at: at(1), text: "" });
      await save(a, { do: "remove", id: note }, { do: "set", id: "situation", at: at(1) });
      expect(named).not.toHaveBeenCalled();
      await save(a, { do: "remove", id });
      await save(a, { do: "restore", id: randomUUID(), at: at(1), picture: true });
      expect(named.mock.calls).toEqual([[a.workspaceId], [a.workspaceId]]);
    });

    it("a picture whose row says nothing readable is left out of the board with one line", async () => {
      const a = await start();
      const { id } = await upload(a);
      await t.admin.execute(sql`update board_picture set state = 'leaving' where id = ${id}`);
      const capture = captureLines();
      try {
        expect(await openBoard(a)).toEqual([]);
      } finally {
        capture.restore();
      }
      expect(capture.lines).toHaveLength(1);
      expect(capture.lines.map((line) => expectLineShape(line))).toMatchObject([
        { outcome: "stored-invalid" },
      ]);
      expect(JSON.stringify(capture.lines)).not.toContain(id);
    });
  });

  describe("reading one (rows 4 and 8)", () => {
    it("gives what its file is held against", async () => {
      const a = await start();
      const { id, storageKey } = await upload(a);
      expect(await read(a, id)).toEqual({ storageKey, byteCount: 1_000, sha256: SHA });
    });

    it("off the board it is not found from that moment, and undo makes it readable again", async () => {
      const a = await start();
      const { id } = await upload(a);
      await upload(a);
      await save(a, { do: "remove", id });
      expect(await reason(read(a, id))).toBe("not-found");
      await save(a, { do: "restore", id, at: at(1), picture: true });
      expect(await read(a, id)).toMatchObject({ byteCount: 1_000 });
      await t.admin.execute(sql`update board_picture set state = 'leaving' where id = ${id}`);
      expect(await reason(read(a, id))).toBe("not-found");
    });

    it("an unknown id, another project's and another workspace's are one not-found", async () => {
      const a = await start();
      const b = await start();
      const { id } = await upload(a);
      const elsewhere = { ...a, projectId: await another(a.headers, a.workspaceId) };
      for (const work of [
        () => read(a, randomUUID()),
        () => read(a, "color"),
        () => read(elsewhere, id),
        () => read({ ...b, projectId: a.projectId }, id),
        () => look({ ...b, projectId: a.projectId }, randomUUID()),
        () => reserve({ ...b, projectId: a.projectId }, randomUUID()),
        () => confirm({ ...b, projectId: a.projectId }, id),
        () => look({ ...a, projectId: randomUUID() }, randomUUID()),
      ]) {
        expect(await reason(work())).toBe("not-found");
      }
    });

    it("every step is denied without a session, with no workspace and for one the person is not in", async () => {
      const a = await start();
      const b = await start();
      const { id } = await upload(a);
      const cases = [
        [{ ...a, headers: new Headers() }, 401],
        [{ ...a, workspaceId: "" }, 403],
        [{ ...a, headers: b.headers }, 404],
      ] as const;
      for (const [who, status] of cases) {
        for (const step of [read, look, reserve, confirm]) {
          const error = await step(who, id).catch((e: unknown) => e);
          expect(error).toBeInstanceOf(Denied);
          expect(error).toMatchObject({ status });
        }
      }
    });

    // Rule 2: the workspace condition stands also where row security does not.
    it("with row security out of the way, another workspace's picture is still not found", async () => {
      const a = await start();
      const b = await start();
      const { id, storageKey } = await upload(a);
      const asAdmin = boardPictureService({
        db: t.admin,
        getSession: (headers) => auth.api.getSession({ headers }),
      });
      const where = { projectId: a.projectId, id };
      expect(await reason(asAdmin.forRead(b.headers, b.workspaceId, where))).toBe("not-found");
      expect(await reason(asAdmin.look(b.headers, b.workspaceId, where))).toBe("not-found");
      expect(await t.admin.transaction((tx) => readBoard(tx, b.workspaceId, a.projectId))).toEqual(
        [],
      );
      await t.admin.execute(sql`update board_picture set state = 'leaving' where id = ${id}`);
      const capture = captureLines();
      await sweepPictures({ db: t.admin, remove }, b.workspaceId);
      capture.restore();
      expect(capture.lines).toEqual([]);
      expect(files.has(storageKey)).toBe(true);
    });
  });

  describe("gone for good (row 5)", () => {
    it("remove, undo, remove, 24 hours, sweep: the file and both rows are gone, and undo says so", async () => {
      const a = await start();
      const { id, storageKey } = await upload(a);
      const back: Change = { do: "restore", id, at: at(1), picture: true };
      await save(a, { do: "remove", id });
      await removedAge(id, "25 hours");
      await save(a, back);
      await sweep(a);
      expect(files.has(storageKey)).toBe(true);
      await save(a, { do: "remove", id });
      await removedAge(id, "23 hours 59 minutes");
      await sweep(a);
      expect(remove).not.toHaveBeenCalled();
      await removedAge(id, "24 hours 1 second");
      const capture = captureLines();
      await sweep(a);
      capture.restore();
      expect(capture.lines).toHaveLength(1);
      expect(capture.lines.map((line) => expectLineShape(line))).toMatchObject([
        { step: "board-picture", outcome: "swept", level: "info" },
      ]);
      for (const never of [id, storageKey, a.workspaceId]) {
        expect(JSON.stringify(capture.lines)).not.toContain(never);
      }
      expect([...files]).toEqual([]);
      expect([await pictureRow(a, id), await itemRow(a, id)]).toEqual([undefined, undefined]);
      expect(await save(a, back)).toEqual({ refused: [{ id, why: "gone" }] });
    });

    it("an undo and a sweep at the same moment: whoever comes first wins", async () => {
      const a = await start();
      for (const first of ["undo", "sweep"]) {
        const { id, storageKey } = await upload(a);
        await save(a, { do: "remove", id });
        await removedAge(id, "25 hours");
        const undo = () => save(a, { do: "restore", id, at: at(1), picture: true });
        const run = () => sweep(a);
        const [one, two] = await inOrder(a, ...(first === "undo" ? [undo, run] : [run, undo]));
        const answer = first === "undo" ? one : two;
        const refused = first === "undo" ? [] : [{ id, why: "gone" }];
        expect(answer).toEqual({ status: "fulfilled", value: { refused } });
        expect(files.has(storageKey), first).toBe(first === "undo");
        expect((await pictureRow(a, id))?.state, first).toBe(
          first === "undo" ? "stored" : undefined,
        );
        expect(
          (await openBoard(a)).some((item) => item.id === id),
          first,
        ).toBe(first === "undo");
        await save(a, { do: "remove", id });
      }
    });

    it("a sweep that fails at each of its steps is finished by the next", async () => {
      const a = await start();
      const { id, storageKey } = await upload(a);
      await save(a, { do: "remove", id });
      await removedAge(id, "25 hours");
      const lines = async (work: () => Promise<void>) => {
        const capture = captureLines();
        await work().finally(() => capture.restore());
        return capture.lines.map((line) => expectLineShape(line)["outcome"]);
      };
      const down = vi.fn(() => Promise.reject(new Error(storageKey)));
      expect(await lines(() => sweep(a, { remove: down }))).toEqual(["sweep-failed"]);
      expect((await pictureRow(a, id))?.state).toBe("leaving");
      expect(await itemRow(a, id)).toBeDefined();
      expect(await save(a, { do: "restore", id, at: at(1), picture: true })).toEqual({
        refused: [{ id, why: "gone" }],
      });
      // The file goes, and then the database does not let the rows go.
      await t.admin.execute(sql`revoke delete on board_item from orivilo_app`);
      try {
        expect(await lines(() => sweep(a))).toEqual(["sweep-failed"]);
      } finally {
        await t.admin.execute(sql`grant delete on board_item to orivilo_app`);
      }
      expect(files.has(storageKey)).toBe(false);
      expect((await pictureRow(a, id))?.state).toBe("leaving");
      expect(await lines(() => sweep(a))).toEqual(["swept"]);
      expect([await pictureRow(a, id), await itemRow(a, id)]).toEqual([undefined, undefined]);
      expect(await lines(() => sweep(a))).toEqual([]);
    });

    it("one file that cannot be deleted holds up no other", async () => {
      const a = await start();
      const [bad, good] = [await upload(a), await upload(a)];
      await save(a, { do: "remove", id: bad.id }, { do: "remove", id: good.id });
      await removedAge(bad.id, "25 hours");
      await removedAge(good.id, "25 hours");
      await sweep(a, {
        remove: vi.fn(async (key: string) => {
          if (key === bad.storageKey) throw new Error("no");
          files.delete(key);
        }),
      });
      expect([...files]).toEqual([bad.storageKey]);
      expect((await pictureRow(a, bad.id))?.state).toBe("leaving");
      expect(await pictureRow(a, good.id)).toBeUndefined();
    });

    it("takes at most 10 at a time, from every project of its workspace and no other", async () => {
      const a = await start();
      const b = await start();
      const second = { ...a, projectId: await another(a.headers, a.workspaceId) };
      const ids: string[] = [];
      for (const who of [...Array.from({ length: 6 }, () => a), ...Array<Who>(6).fill(second), b]) {
        const { id } = await upload(who);
        await save(who, { do: "remove", id });
        await removedAge(id, "25 hours");
        ids.push(id);
      }
      await sweep(a);
      expect(remove).toHaveBeenCalledTimes(10);
      await sweep(a);
      expect(remove).toHaveBeenCalledTimes(12);
      expect(files.size).toBe(1);
      expect(await pictureRow(b, ids.at(-1) ?? "")).toBeDefined();
    });

    it("a slower sweep does not take the row of a file sent since under the same id", async () => {
      const a = await start();
      const { id, storageKey } = await upload(a);
      await save(a, { do: "remove", id });
      await removedAge(id, "25 hours");
      let sent = "";
      await sweep(a, {
        // While this one is deleting, another one finished and the page sent a file again.
        remove: vi.fn(async (key: string) => {
          files.delete(key);
          await sweep(a);
          sent = (await upload(a, id)).storageKey;
        }),
      });
      expect(sent).not.toBe(storageKey);
      expect((await pictureRow(a, id))?.storageKey).toBe(sent);
      expect(await openBoard(a)).toMatchObject([{ id }]);
    });
  });

  describe("a server that stops on the way (row 7)", () => {
    it.each([
      ["before the file is written", false],
      ["after it", true],
    ])("%s: nothing shows, the same id can be sent again, no file is left", async (_name, put) => {
      const a = await start();
      const id = randomUUID();
      const row = await reserve(a, id);
      if (put && row.state === "coming") files.add(row.storageKey);
      expect(await openBoard(a)).toEqual([]);
      expect(await look(a, id)).toEqual({ state: "open" });
      await stateAge(id, "59 minutes");
      await sweep(a);
      expect(await pictureRow(a, id)).toBeDefined();
      await stateAge(id, "61 minutes");
      await sweep(a);
      expect([...files]).toEqual([]);
      expect(await pictureRow(a, id)).toBeUndefined();
      await upload(a, id);
      expect(await openBoard(a)).toMatchObject([{ id }]);
    });

    it("a stored row with no place on the board is swept as well", async () => {
      const a = await start();
      const { id } = await upload(a);
      await t.admin.delete(boardItem).where(eq(boardItem.id, id));
      await sweep(a);
      expect([...files]).toEqual([]);
      expect(await pictureRow(a, id)).toBeUndefined();
    });

    it("a try after 61 minutes while a sweep runs: a picture answered as stored is there", async () => {
      const a = await start();
      for (const first of ["try", "sweep"]) {
        const id = randomUUID();
        const row = await reserve(a, id);
        if (row.state === "coming") files.add(row.storageKey);
        await stateAge(id, "61 minutes");
        const again = () => upload(a, id);
        const run = () => sweep(a);
        const answers = await inOrder(a, ...(first === "try" ? [again, run] : [run, again]));
        const answer = answers[first === "try" ? 0 : 1];
        const stands = (await openBoard(a)).some((item) => item.id === id);
        const kept = (await pictureRow(a, id))?.storageKey;
        // Either way it is one or the other: stored, with its file, or refused and gone.
        expect(stands, first).toBe(answer?.status === "fulfilled");
        expect(kept !== undefined && files.has(kept), first).toBe(stands);
        if (first === "try") expect(stands).toBe(true);
      }
    });
  });

  // The bucket migration (0031): its text, and a run on a stand-in `storage.buckets`.
  describe("the bucket migration", () => {
    const text = readFileSync(
      new URL("../../db/migrations/0031_board_pictures_bucket.sql", import.meta.url),
      "utf8",
    );

    it("does nothing where no storage schema exists", async () => {
      await t.admin.$client.unsafe(text);
      const found = await t.admin.execute(
        sql`select 1 from pg_namespace where nspname = 'storage'`,
      );
      expect([...found]).toEqual([]);
    });

    it("makes the private bucket for WebP alone, sets it right again, and turns no old versions on", async () => {
      await t.admin.execute(sql`create schema storage`);
      try {
        await t.admin.execute(
          sql`create table storage.buckets (id text primary key, name text not null unique,
              public boolean default false, file_size_limit bigint, allowed_mime_types text[])`,
        );
        const bucket = async () => [...(await t.admin.execute(sql`select * from storage.buckets`))];
        await t.admin.$client.unsafe(text);
        const made = await bucket();
        expect(made).toEqual([
          {
            id: "board-pictures",
            name: "board-pictures",
            public: false,
            file_size_limit: "4194304",
            allowed_mime_types: ["image/webp"],
          },
        ]);
        await t.admin.execute(
          sql`update storage.buckets set public = true, file_size_limit = 1, allowed_mime_types = null`,
        );
        await t.admin.$client.unsafe(text);
        expect(await bucket()).toEqual(made);
        expect(text.replace(/--[^\n]*\n/g, "")).not.toMatch(/version/i);
      } finally {
        await t.admin.execute(sql`drop schema storage cascade`);
      }
    });
  });

  it("deleting a workspace by hand is closed: 404, and its rows stay (section 11)", async () => {
    const a = await start();
    const { id } = await upload(a);
    const headers = new Headers(a.headers);
    headers.set("content-type", "application/json");
    headers.set("origin", "http://localhost:3000");
    const response = await auth.handler(
      new Request("http://localhost:3000/api/auth/organization/delete", {
        method: "POST",
        headers,
        body: JSON.stringify({ organizationId: a.workspaceId }),
      }),
    );
    expect(response.status).toBe(404);
    expect(await pictureRow(a, id)).toBeDefined();
  });
});
