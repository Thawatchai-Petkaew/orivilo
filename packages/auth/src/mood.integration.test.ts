import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { eq, member, moodPick, moodPicture, sql } from "@orivilo/db";
import { inWorkspace } from "@orivilo/db/client";
import { createTestDatabase, HAS_TEST_DATABASE, type TestDatabase } from "@orivilo/db/testing";
import {
  moodFactsOf,
  moodFrameOf,
  type MoodFrameReady,
  moodStandsOf,
  newestByNode,
} from "@orivilo/intent-engine";
import { testUtils } from "better-auth/plugins";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BusinessError, businessService } from "./business.ts";
import { createAuth } from "./config.ts";
import { foundationService } from "./foundation.ts";
import { captureLines, expectLineShape } from "./log-testing.ts";
import { moodService, type NewMoodPictures, readMood } from "./mood.ts";

// ORV-370 tech notes sections 5 and 15 ("Storage"): the mood pictures at the service, against a
// throwaway database as orivilo_app.
const intake = {
  projectName: "ร้านชา",
  idea: "ชาอู่หลงจากไร่บนดอย",
  industry: "ร้านอาหารและเครื่องดื่ม",
  customers: "คนทำงาน",
  problem: "ไม่มีเวลาพัก",
  competitors: "ร้านกาแฟเชน",
  value: "ชงสดทุกแก้ว",
  website: "example.com",
};
const FRAME: MoodFrameReady = {
  status: "ready",
  offer: "ชาอู่หลง",
  coreIdea: null,
  words: ["warm-light"],
  own: [],
};
const OTHER: MoodFrameReady = { ...FRAME, offer: "กาแฟ" };

describe.runIf(HAS_TEST_DATABASE)("mood pictures", () => {
  let t: TestDatabase;
  let auth: ReturnType<typeof make>;
  let service: ReturnType<typeof businessService>;
  let mood: ReturnType<typeof moodService>;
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
  const start = async (email: string) => {
    const ctx = await auth.$context;
    const user = await ctx.internalAdapter.createUser(
      { email, name: "Mood", emailVerified: true },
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
    const { projectId } = await service.create(headers, workspaceId, intake);
    return { user, headers, workspaceId, projectId };
  };
  type Who = Awaited<ReturnType<typeof start>>;

  beforeAll(async () => {
    t = await createTestDatabase();
    auth = make(t.app);
    const deps = { db: t.app, getSession: (headers: Headers) => auth.api.getSession({ headers }) };
    service = businessService(deps);
    mood = moodService(deps);
    foundation = foundationService(deps);
  }, 60_000);
  afterAll(async () => {
    await t?.drop();
  });

  const picture = (
    who: Who,
    shot: "place" | "making" | "light",
    change: Partial<NewMoodPictures["pictures"][number]> = {},
  ): NewMoodPictures["pictures"][number] => ({
    shot,
    storageKey: `${who.workspaceId}/${randomUUID()}`,
    mediaType: "image/png",
    byteCount: 1000,
    sha256: createHash("sha256").update(shot).digest("hex"),
    costMicroUsd: 46_000,
    ...change,
  });
  const record = (who: Who, change: Partial<NewMoodPictures> = {}): NewMoodPictures => ({
    projectId: who.projectId,
    frame: FRAME,
    alone: false,
    modelId: "google/gemini-nano-banana-2.1",
    adapter: { id: "openrouter-image", version: "1" },
    promptVersion: "mood-image-1",
    estimateMicroUsd: 52_320,
    pictures: [picture(who, "place")],
    ...change,
  });
  const save = async (who: Who, change: Partial<NewMoodPictures> = {}) =>
    (await mood.savePictures(who.headers, who.workspaceId, record(who, change))).pictureIds;
  const read = (who: Who, frame: MoodFrameReady = FRAME) =>
    inWorkspace(t.app, who.workspaceId, (tx) =>
      readMood(tx, who.workspaceId, who.projectId, frame),
    );
  const reasonOf = async (run: Promise<unknown>) => {
    const error = await run.then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(BusinessError);
    return (error as BusinessError).reason;
  };

  it("saves each picture as its own row and opens the project with no key or cost", async () => {
    const who = await start("mood-save@example.com");
    expect((await service.open(who.headers, who.workspaceId, who.projectId)).mood).toEqual({
      pictures: [],
      picks: [],
    });
    const ids = await save(who, {
      pictures: [picture(who, "place"), picture(who, "making", { costMicroUsd: null })],
    });
    expect(ids).toHaveLength(2);
    const rows = await t.admin
      .select()
      .from(moodPicture)
      .where(eq(moodPicture.projectId, who.projectId));
    expect(rows.map((r) => [r.shot, r.costMicroUsd, r.estimateMicroUsd, r.createdBy])).toEqual(
      expect.arrayContaining([
        ["place", 46_000, 52_320, who.user.id],
        ["making", null, 52_320, who.user.id],
      ]),
    );
    const opened = await service.open(who.headers, who.workspaceId, who.projectId);
    expect(opened.mood.pictures.map((p) => p.id).sort()).toEqual([...ids].sort());
    expect(Object.keys(opened.mood.pictures[0] ?? {}).sort()).toEqual(
      ["alone", "createdAt", "frame", "id", "mediaType", "modelId", "promptVersion", "shot"].sort(),
    );
  });

  it("refuses a key of another workspace, a shot twice, no picture and an unknown project", async () => {
    const a = await start("mood-refuse-a@example.com");
    const b = await start("mood-refuse-b@example.com");
    const tryWith = (change: Partial<NewMoodPictures>) =>
      reasonOf(mood.savePictures(a.headers, a.workspaceId, record(a, change)));
    expect(await tryWith({ pictures: [picture(b, "place")] })).toBe("invalid-input");
    expect(await tryWith({ pictures: [picture(a, "place"), picture(a, "place")] })).toBe(
      "invalid-input",
    );
    expect(await tryWith({ pictures: [] })).toBe("invalid-input");
    expect(await tryWith({ projectId: b.projectId })).toBe("not-found");
  });

  it("puts a picture back; another project's, another workspace's and an unknown id are one not-found", async () => {
    const a = await start("mood-pick-a@example.com");
    const b = await start("mood-pick-b@example.com");
    const [mine] = await save(a);
    const [theirs] = await save(b);
    const second = await service.create(a.headers, a.workspaceId, intake);
    const putBack = (projectId: string, pictureId: string) =>
      mood.putBack(a.headers, a.workspaceId, { projectId, pictureId });
    await putBack(a.projectId, mine ?? "");
    expect((await read(a)).picks.map((p) => p.pictureId)).toEqual([mine]);
    expect(await reasonOf(putBack(second.projectId, mine ?? ""))).toBe("not-found");
    expect(await reasonOf(putBack(a.projectId, theirs ?? ""))).toBe("not-found");
    expect(await reasonOf(putBack(a.projectId, randomUUID()))).toBe("not-found");
    expect(await t.admin.select().from(moodPick)).toHaveLength(1);
  });

  it("gives the route its key only in the picture's own workspace", async () => {
    const a = await start("mood-read-a@example.com");
    const b = await start("mood-read-b@example.com");
    const [id = ""] = await save(a);
    expect(await mood.pictureForRead(a.headers, a.workspaceId, id)).toMatchObject({
      mediaType: "image/png",
      byteCount: 1000,
      storageKey: expect.stringContaining(`${a.workspaceId}/`),
    });
    expect(await reasonOf(mood.pictureForRead(b.headers, b.workspaceId, id))).toBe("not-found");
    expect(await reasonOf(mood.pictureForRead(a.headers, a.workspaceId, "not-a-uuid"))).toBe(
      "not-found",
    );
    await expect(mood.pictureForRead(b.headers, a.workspaceId, id)).rejects.toMatchObject({
      status: 404,
    });
  });

  it("finds the pictures of an earlier value again, whatever the drafts were", async () => {
    const who = await start("mood-earlier@example.com");
    const [old = ""] = await save(who, { frame: { ...FRAME, drafts: ["core-idea"] } });
    for (let n = 0; n < 7; n++) await save(who, { frame: OTHER });
    const found = await read(who);
    expect(found.pictures.map((p) => p.id)).toContain(old);
    expect(moodStandsOf(found.pictures, found.picks, FRAME).place?.id).toBe(old);
  });

  it("ends a put back once that shot is drawn again by itself, and keeps the picture", async () => {
    const who = await start("mood-superseded@example.com");
    const [first = ""] = await save(who);
    await mood.putBack(who.headers, who.workspaceId, {
      projectId: who.projectId,
      pictureId: first,
    });
    // A later round, and another shot drawn again by itself, leave it put back.
    await save(who, { frame: OTHER });
    await save(who, { alone: true, pictures: [picture(who, "light")] });
    expect((await read(who, OTHER)).picks.map((p) => p.pictureId)).toEqual([first]);
    await save(who, { alone: true, frame: OTHER });
    for (let n = 0; n < 6; n++) await save(who, { frame: OTHER });
    const found = await read(who, OTHER);
    expect(found.picks).toEqual([]);
    // Older than the newest five and of another frame: it is read because it was put back last.
    expect(found.pictures.map((p) => p.id)).toContain(first);
    expect(moodStandsOf(found.pictures, found.picks, OTHER).place?.id).not.toBe(first);
    // Put back after that drawing, it stands again.
    await mood.putBack(who.headers, who.workspaceId, {
      projectId: who.projectId,
      pictureId: first,
    });
    const again = await read(who, OTHER);
    expect(moodStandsOf(again.pictures, again.picks, OTHER).place?.id).toBe(first);
  });

  it("reads at most 27 rows with more than 200 stored", async () => {
    const who = await start("mood-many@example.com");
    const kept: string[] = [];
    let n = 0;
    for (const shot of ["place", "making", "light"] as const) {
      const rows = Array.from({ length: 70 }, (_, i) => ({
        id: randomUUID(),
        workspaceId: who.workspaceId,
        projectId: who.projectId,
        createdBy: who.user.id,
        createdAt: new Date(1_700_000_000_000 + n++ * 1000),
        shot,
        alone: false,
        frame: i === 0 || i === 2 || i === 3 ? FRAME : OTHER,
        job: "mood-image",
        modelId: "google/gemini-nano-banana-2.1",
        adapterId: "openrouter-image",
        adapterVersion: "1",
        promptVersion: "mood-image-1",
        method: "ai-draft",
        modelSource: "pinned-by-request",
        labelKey: "business.mood.pictureLabel",
        storageKey: `${who.workspaceId}/${randomUUID()}`,
        mediaType: "image/png",
        byteCount: 10,
        sha256: "a".repeat(64),
        estimateMicroUsd: 52_320,
      }));
      await t.admin.insert(moodPicture).values(rows);
      // Three old ones hold the frame now, of which the two newest are read, and two are put back:
      // rows 4, 1 and then 5, so the last two put backs are of rows 1 and 5.
      kept.push(rows[1]?.id ?? "", rows[2]?.id ?? "", rows[3]?.id ?? "", rows[5]?.id ?? "");
      for (const at of [4, 1, 5]) {
        await mood.putBack(who.headers, who.workspaceId, {
          projectId: who.projectId,
          pictureId: rows[at]?.id ?? "",
        });
      }
    }
    const found = await read(who);
    expect(found.pictures).toHaveLength(27);
    expect(found.pictures.map((p) => p.id)).toEqual(expect.arrayContaining(kept));
    expect(found.picks).toHaveLength(3);
  });

  it("keeps the picture that stood when a put back takes the place of an earlier one", async () => {
    const who = await start("mood-two-puts@example.com");
    const [first = ""] = await save(who, { frame: OTHER });
    const [second = ""] = await save(who, { frame: OTHER });
    const newer: string[] = [];
    for (let n = 0; n < 5; n++) newer.push((await save(who, { frame: OTHER }))[0] ?? "");
    const putBack = (pictureId: string) =>
      mood.putBack(who.headers, who.workspaceId, { projectId: who.projectId, pictureId });
    await putBack(first);
    await putBack(second);
    const found = await read(who);
    expect(found.picks.map((p) => p.pictureId)).toEqual([second]);
    expect(found.pictures.map((p) => p.id).sort()).toEqual([first, second, ...newer].sort());

    // Pressed twice, the second put back is still one picture: the one before it is read.
    await putBack(second);
    const again = await read(who);
    expect(again.picks.map((p) => p.pictureId)).toEqual([second]);
    expect(again.pictures.map((p) => p.id).sort()).toEqual([first, second, ...newer].sort());
  });

  it("keeps the picture that stood by an equal frame, after it is drawn again", async () => {
    const who = await start("mood-standing@example.com");
    const [first = ""] = await save(who);
    for (let n = 0; n < 5; n++) await save(who, { frame: OTHER });
    const before = await read(who);
    expect(moodStandsOf(before.pictures, before.picks, FRAME).place?.id).toBe(first);
    await save(who, { alone: true });
    const after = await read(who);
    expect(after.pictures.map((p) => p.id)).toContain(first);
    expect(after.pictures).toHaveLength(6);
  });

  it("dates a picture drawn again from its press, so a later put back stays", async () => {
    const who = await start("mood-press@example.com");
    const [first = ""] = await save(who);
    await save(who, { frame: OTHER });
    const { run } = await service.open(who.headers, who.workspaceId, who.projectId);
    await t.admin.execute(sql`select pg_sleep(0.01)`);
    await mood.putBack(who.headers, who.workspaceId, {
      projectId: who.projectId,
      pictureId: first,
    });
    const [redrawn = ""] = await save(who, { alone: true, pressedAt: run.now });
    const found = await read(who);
    expect(found.picks.map((p) => p.pictureId)).toEqual([first]);
    expect(moodStandsOf(found.pictures, found.picks, FRAME).place?.id).toBe(first);
    expect(found.pictures.find((p) => p.id === redrawn)?.createdAt).toBe(
      new Date(run.now).toISOString(),
    );
  });

  it("leaves out a stored picture that no longer parses, with one line, and still opens", async () => {
    const who = await start("mood-stored@example.com");
    const [good = ""] = await save(who);
    const [bad = ""] = await save(who);
    await mood.putBack(who.headers, who.workspaceId, { projectId: who.projectId, pictureId: bad });
    await t.admin.execute(
      sql`update mood_picture set frame = frame || '{"name":"x"}'::jsonb where id = ${bad}`,
    );
    const capture = captureLines();
    let opened: Awaited<ReturnType<typeof service.open>>;
    try {
      opened = await service.open(who.headers, who.workspaceId, who.projectId);
    } finally {
      capture.restore();
    }
    expect(opened.mood.pictures.map((p) => p.id)).toEqual([good]);
    expect(opened.mood.picks).toEqual([]);
    const lines = capture.lines
      .map((line) => expectLineShape(line))
      .filter((line) => line["step"] === "mood-round");
    expect(lines).toMatchObject([{ level: "warn", outcome: "stored-invalid" }]);
  });

  it("starts its nine queries together, six while the frame waits", async () => {
    const counted = async (frame: Parameters<typeof readMood>[3]) => {
      let started = 0;
      const settle: Array<() => void> = [];
      // A query that stays open until every other has had its chance to start.
      const query = () => {
        const chain: Record<string, unknown> = {
          then: (done: (rows: unknown[]) => void) => {
            started++;
            settle.push(() => done([]));
          },
        };
        for (const name of ["from", "innerJoin", "where", "orderBy", "limit"]) {
          chain[name] = () => chain;
        }
        return chain;
      };
      const tx = { select: query } as unknown as Parameters<typeof readMood>[0];
      const done = readMood(tx, "w", "p", frame);
      await new Promise((tick) => setImmediate(tick));
      const atOnce = started;
      for (const end of settle) end();
      await done;
      return atOnce;
    };
    expect(await counted(FRAME)).toBe(9);
    expect(await counted({ status: "waiting", waitingFor: ["core-idea"] })).toBe(6);
  });

  it("names, on the way back, the row of 0031 in drizzle's own table", () => {
    const migrations = new URL("../../db/migrations/", import.meta.url);
    const sqlText = readFileSync(new URL("0031_mood_board.sql", migrations), "utf8");
    const journal = JSON.parse(readFileSync(new URL("meta/_journal.json", migrations), "utf8")) as {
      entries: { tag: string; when: number }[];
    };
    const when = journal.entries.find((e) => e.tag === "0031_mood_board")?.when;
    const header = sqlText
      .slice(0, sqlText.indexOf("CREATE TABLE"))
      .replace(/^-- ?/gm, "")
      .replace(/\s+/g, " ");
    expect(header).toContain(`delete from drizzle.__drizzle_migrations where created_at = ${when}`);
  });

  it("saves the person's look words again and again, and the frame takes the newest", async () => {
    const who = await start("mood-look@example.com");
    const enter = (words: unknown) =>
      foundation.enter(who.headers, who.workspaceId, {
        projectId: who.projectId,
        node: "look-feel",
        kind: "given",
        payload: { words },
      });
    await enter([{ id: "still" }]);
    await enter([{ text: "แสงอุ่น" }, { text: "ของเรา" }]);
    const opened = await service.open(who.headers, who.workspaceId, who.projectId);
    const newest = newestByNode(opened.foundation);
    expect(newest["look-feel"]?.payload.words).toEqual([{ id: "warm-light" }, { text: "ของเรา" }]);
    expect(moodFrameOf(moodFactsOf(opened.intake, newest, opened.brandDraft)).status).toBe(
      "waiting",
    );
    expect(moodFactsOf(opened.intake, newest, null).look).toHaveLength(2);
  });
});
