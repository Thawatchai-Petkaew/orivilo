import {
  BOARD_CHANGES_MAX,
  BOARD_NOTES_MAX,
  boardSaveSchema,
  checkBoardChange,
  isBoardNode,
  linkEnds,
  linkId,
  linkProblem,
  type BoardChange,
  type BoardItem,
  type BoardLink,
  type BoardPlace,
  type BoardRefusal,
} from "@orivilo/intent-engine";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  added,
  linked,
  moved,
  NO_HISTORY,
  record,
  redo,
  removed,
  undo,
  unlinked,
  wrote,
} from "./board-history";
import {
  boardQueueOf,
  createBoardQueue,
  type HeldBoard,
  LIST_MAX_BYTES,
  type LostLink,
  type LostNote,
} from "./board-queue";

// ORV-382 tech notes section 6, task T5; section 10 rows 1, 2, 4 and 8. The queue is the first keyed
// call of the app, so its retry confirms the open point of ADR 0015 decision 7. Every text is made up.

const PROJECT = "5b7c1a52-0d7e-4f0a-9a57-1f1f6c1f2a10";
const noteId = (n: number) => `0f8fad5b-d9cb-469f-a165-${String(n).padStart(12, "0")}`;
const X = noteId(1);
const Y = noteId(2);
const at = (x: number, y = 0): BoardPlace => ({ x, y });
const node = (id: "audience" | "color", place: BoardPlace): BoardItem => ({
  kind: "node",
  id,
  at: place,
});
const note = (id: string, text: string, place = at(0)): BoardItem => ({
  kind: "note",
  id,
  at: place,
  text,
});
/** One letter to a reader, three UTF-16 units and nine bytes. */
const THAI = "น้ำ";

/** A clock that only moves when a test says so; every promise that can settle does so in between. */
function handClock() {
  let time = 0;
  const timers = new Set<{ at: number; run: () => void }>();
  const after = (ms: number, run: () => void) => {
    // As `setTimeout`: what is no number of ms it can hold runs at once.
    const timer = { at: ms < 2 ** 31 ? time + ms : time, run };
    timers.add(timer);
    return () => void timers.delete(timer);
  };
  const settle = async () => {
    for (let turn = 0; turn < 3; turn += 1) await new Promise((done) => setImmediate(done));
  };
  return {
    now: () => time,
    after,
    sleep: (ms: number) => new Promise<void>((done) => void after(ms, done)),
    async pass(ms: number) {
      const end = time + ms;
      for (;;) {
        await settle();
        const [next] = [...timers].filter((t) => t.at <= end).sort((a, b) => a.at - b.at);
        if (!next) break;
        timers.delete(next);
        time = next.at;
        next.run();
      }
      time = end;
    },
  };
}

type Row = { at: BoardPlace; text?: string; removed: boolean };

/** The door and the table of section 3, in memory: what a list does to the rows. */
function fakeServer(board: readonly BoardItem[] = [], drawn: readonly BoardLink[] = []) {
  const links = new Set(drawn.map(linkId));
  const rows = new Map<string, Row>();
  for (const { kind, id, at, ...rest } of board) {
    rows.set(id, { at, ...(kind === "note" ? rest : {}), removed: false });
  }
  const notes = () =>
    [...rows.values()].filter((row) => row.text !== undefined && !row.removed).length;

  function one(change: BoardChange): BoardRefusal | null {
    if (change.do === "unlink") {
      links.delete(change.id);
      return null;
    }
    if (change.do === "link") {
      const { from, to } = linkEnds(change.id);
      const why = linkProblem([...links].map(linkEnds), from, to);
      if (why === null) links.add(change.id);
      return why === "exists" ? null : why;
    }
    const row = rows.get(change.id);
    switch (change.do) {
      case "remove":
        if (row) rows.set(change.id, { at: row.at, text: "", removed: true });
        return null;
      case "keep":
        if (!row) rows.set(change.id, { at: change.at, removed: false });
        return null;
      case "set": {
        if (row?.removed || (!row && !isBoardNode(change.id))) return "gone";
        const text = "text" in change ? (change.text ?? row?.text) : row?.text;
        rows.set(change.id, {
          at: change.at ?? row?.at ?? at(0),
          ...(text === undefined ? {} : { text }),
          removed: false,
        });
        return null;
      }
      default:
        if (change.do === "add" && row?.removed) return "gone";
        if ((!row || row.removed) && notes() >= BOARD_NOTES_MAX) return "full";
        rows.set(change.id, { at: change.at, text: change.text, removed: false });
        return null;
    }
  }

  return {
    rows,
    links,
    /** What a reload would show. */
    shown: () => Object.fromEntries([...rows].filter(([, row]) => !row.removed)),
    save(body: string): Response {
      const list = boardSaveSchema.safeParse(JSON.parse(body));
      if (!list.success) return new Response(null, { status: 422 });
      const refused: { id: string; why: BoardRefusal }[] = [];
      const takesAway = (change: { do: string }) => ["remove", "unlink"].includes(change.do);
      const removals = list.data.changes.filter(takesAway);
      const others = list.data.changes.filter((change) => !takesAway(change));
      for (const change of [...removals, ...others]) {
        const checked = checkBoardChange(change);
        const why = checked.ok ? one(checked.change) : checked.why;
        if (why) refused.push({ id: change.id, why });
      }
      return Response.json({ refused });
    },
  };
}

type Meets = (save: () => Response) => Response | Promise<Response>;
const lostRequest: Meets = () => Promise.reject(new TypeError("Failed to fetch"));
const lostAnswer: Meets = (save) => {
  save();
  return Promise.reject(new TypeError("Failed to fetch"));
};
const noAnswer: Meets = () => new Promise(() => {});
const status =
  (code: number, headers: Record<string, string> = {}): Meets =>
  () =>
    new Response(null, { status: code, headers });
const refuses =
  (...refused: { id: string; why: BoardRefusal }[]): Meets =>
  () =>
    Response.json({ refused });
/** The first call and the three times `fetchWithRetry` sends it again. */
const everyTry = (meets: Meets) => [meets, meets, meets, meets];

/** One tab with the board open. `meets` is what the next requests run into, in place of the server. */
function openTab({
  board = [] as readonly BoardItem[],
  links = [] as readonly BoardLink[],
  server = fakeServer(board, links),
  clock = handClock(),
  places = {} as Record<string, BoardPlace>,
  meets = [] as Meets[],
} = {}) {
  type Sent = { at: number; changes: BoardChange[]; key: string | null; keepalive: boolean };
  const sent: Sent[] = [];
  const bodies: string[] = [];
  const lost: (LostNote | LostLink)[] = [];
  /** The board as the page finds it when it is told of a lost note. */
  const toldOn: HeldBoard[] = [];
  const page = { places };
  let keys = 0;

  const fetch = vi.fn((_input: string | URL, init: RequestInit = {}) => {
    const { signal } = init;
    // As the browser: a request that was stopped before it began is never sent.
    if (signal?.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
    const body = String(init.body);
    bodies.push(body);
    sent.push({
      at: clock.now(),
      changes: JSON.parse(body).changes,
      key: new Headers(init.headers).get("idempotency-key"),
      keepalive: init.keepalive === true,
    });
    const answer = (meets.shift() ?? ((save) => save()))(() => server.save(body));
    return new Promise<Response>((resolve, reject) => {
      signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      Promise.resolve(answer).then(resolve, reject);
    });
  });
  const queue = createBoardQueue(PROJECT, board, links, {
    fetch,
    sleep: clock.sleep,
    random: () => 0.5,
    now: clock.now,
    after: clock.after,
    key: () => `key-${(keys += 1)}`,
  });
  const leave = queue.attach({
    places: () => page.places,
    lost: (notes) => {
      lost.push(...notes);
      toldOn.push(queue.snapshot());
    },
  });

  return {
    queue,
    server,
    clock,
    meets,
    page,
    fetch,
    sent,
    bodies,
    lost,
    toldOn,
    leave,
    changes: () => sent.map((call) => call.changes),
    held: (id: string) => queue.snapshot().items.find((item) => item.id === id),
    status: () => queue.snapshot().status,
  };
}

/** An answer that waits until the test lets it go. */
function onHold() {
  let release!: (meets?: Meets) => void;
  const released = new Promise<Meets | undefined>((done) => (release = done));
  const meets: Meets = async (save) => {
    const then = await released;
    return then ? then(save) : save();
  };
  return { meets, release };
}

describe("when a save goes out", () => {
  it("sends a drop at once, as one keyed POST that holds the one change", async () => {
    const tab = openTab({ board: [node("audience", at(0))] });
    tab.queue.apply([{ do: "set", id: "audience", at: at(24, 48) }]);
    expect(tab.status()).toBe("saving");
    await tab.clock.pass(0);

    expect(tab.sent).toEqual([
      {
        at: 0,
        changes: [{ do: "set", id: "audience", at: at(24, 48) }],
        key: "key-1",
        keepalive: false,
      },
    ]);
    const [url, init] = tab.fetch.mock.calls[0] ?? [];
    expect(url).toBe("/api/board");
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("content-type")).toBe("application/json");
    expect(JSON.parse(tab.bodies[0] ?? "").projectId).toBe(PROJECT);
    expect(tab.server.shown()).toEqual({ audience: { at: at(24, 48), removed: false } });
    expect(tab.status()).toBe("saved");
    expect(tab.toldOn).toEqual([]); // nothing was lost
  });

  it("waits with writing until 1 second without a key", async () => {
    const tab = openTab({ board: [note(X, "a")] });
    tab.queue.send(); // a field that was only looked into
    tab.queue.write(X, "ab");
    await tab.clock.pass(900);
    tab.queue.write(X, "abc");
    await tab.clock.pass(999);
    expect(tab.sent).toEqual([]);
    await tab.clock.pass(1);
    expect(tab.changes()).toEqual([[{ do: "set", id: X, text: "abc" }]]);
  });

  it("sends writing at once when the field loses focus, and a key that changes nothing never", async () => {
    const tab = openTab({ board: [note(X, "a")] });
    tab.queue.write(X, "ab");
    tab.queue.send();
    await tab.clock.pass(0);
    expect(tab.changes()).toEqual([[{ do: "set", id: X, text: "ab" }]]);

    tab.queue.write(X, "ab\u0007");
    tab.queue.send();
    tab.queue.hide();
    await tab.clock.pass(5_000);
    expect(tab.sent).toHaveLength(1);
  });

  it("sends a drop at once although a text is still being written", async () => {
    const tab = openTab({ board: [node("audience", at(0)), note(X, "a")] });
    tab.queue.write(X, "ab");
    tab.queue.apply([{ do: "set", id: "audience", at: at(24) }]);
    tab.queue.write(X, "abc");
    await tab.clock.pass(0);
    expect(tab.sent.map((call) => call.at)).toEqual([0]);
    expect(tab.server.shown()).toMatchObject({ audience: { at: at(24) }, [X]: { text: "abc" } });
  });

  it("has one request at a time, and starts two at least 2 seconds apart", async () => {
    const slow = onHold();
    const tab = openTab({ board: [node("audience", at(0))], meets: [slow.meets] });
    tab.queue.apply([{ do: "set", id: "audience", at: at(1) }]);
    await tab.clock.pass(3_000);
    expect(tab.status()).toBe("saving");
    tab.queue.apply([{ do: "set", id: "audience", at: at(2) }]);
    await tab.clock.pass(2_000);
    expect(tab.sent).toHaveLength(1);
    slow.release();
    await tab.clock.pass(1);
    expect(tab.sent.map((call) => call.at)).toEqual([0, 5_000]);

    tab.queue.apply([{ do: "set", id: "audience", at: at(3) }]);
    await tab.clock.pass(10_000);
    expect(tab.sent.map((call) => call.at)).toEqual([0, 5_000, 7_000]);
  });
});

describe("one waiting change for each id", () => {
  /** What the second list holds, when all of `changes` came within the 2 seconds after the first. */
  async function merged(board: readonly BoardItem[], changes: readonly BoardChange[]) {
    const tab = openTab({ board: [node("color", at(0)), ...board] });
    tab.queue.apply([{ do: "set", id: "color", at: at(1) }]);
    await tab.clock.pass(0);
    for (const change of changes) tab.queue.apply([change]);
    await tab.clock.pass(5_000);
    return tab.changes()[1];
  }
  const X_IS_THERE = [note(X, "a")];

  it.each<[string, readonly BoardItem[], BoardChange[], BoardChange[] | undefined]>([
    [
      "a node moved twice stands at the last place",
      [node("audience", at(0))],
      [
        { do: "set", id: "audience", at: at(1) },
        { do: "set", id: "audience", at: at(2) },
      ],
      [{ do: "set", id: "audience", at: at(2) }],
    ],
    [
      "a note moved and written in: both, in one change",
      X_IS_THERE,
      [
        { do: "set", id: X, at: at(1) },
        { do: "set", id: X, text: "b" },
        { do: "set", id: X, at: at(2) },
      ],
      [{ do: "set", id: X, at: at(2), text: "b" }],
    ],
    [
      "a note that was only moved says nothing of its text",
      X_IS_THERE,
      [{ do: "set", id: X, at: at(1) }],
      [{ do: "set", id: X, at: at(1) }],
    ],
    [
      "a note whose text was taken out is saved without one",
      X_IS_THERE,
      [{ do: "set", id: X, text: "" }],
      [{ do: "set", id: X, text: "" }],
    ],
    [
      "what is set on a new note goes into its `add`",
      [],
      [
        { do: "add", id: X, at: at(1), text: "" },
        { do: "set", id: X, text: "b" },
        { do: "set", id: X, at: at(2) },
      ],
      [{ do: "add", id: X, at: at(2), text: "b" }],
    ],
    [
      "a new note removed before it was sent: nothing, however often",
      [],
      [
        { do: "add", id: X, at: at(1), text: "b" },
        { do: "remove", id: X },
        { do: "remove", id: X },
      ],
      undefined,
    ],
    [
      "a removal replaces what waits, and nothing is set on the note after it",
      X_IS_THERE,
      [
        { do: "set", id: X, at: at(1), text: "b" },
        { do: "remove", id: X },
        { do: "set", id: X, at: at(2) },
      ],
      [{ do: "remove", id: X }],
    ],
    [
      "a removal taken back is a `restore`, and what is set after it goes into that",
      X_IS_THERE,
      [
        { do: "remove", id: X },
        { do: "restore", id: X, at: at(0), text: "a" },
        { do: "set", id: X, text: "b" },
      ],
      [{ do: "restore", id: X, at: at(0), text: "b" }],
    ],
  ])("%s", async (_name, board, changes, expected) => {
    expect(await merged(board, changes)).toEqual(expected);
  });

  it("sends the removal of a new note whose `add` is still on its way", async () => {
    const slow = onHold();
    const tab = openTab({ meets: [slow.meets] });
    tab.queue.apply([{ do: "add", id: X, at: at(1), text: "b" }]);
    await tab.clock.pass(100);
    tab.queue.apply([{ do: "remove", id: X }]);
    slow.release();
    await tab.clock.pass(5_000);
    expect(tab.changes()[1]).toEqual([{ do: "remove", id: X }]);
    expect(tab.server.shown()).toEqual({});
  });

  it("sends the removal of a new note whose `add` has gone out, as its answer may be lost", async () => {
    const tab = openTab({ meets: everyTry(lostAnswer) });
    tab.queue.apply([{ do: "add", id: X, at: at(1), text: "b" }]);
    await tab.clock.pass(10_000);
    expect(tab.status()).toBe("failed");
    expect(tab.server.shown()).toHaveProperty(X);

    tab.queue.apply([{ do: "remove", id: X }]);
    await tab.clock.pass(0);
    expect(tab.changes().at(-1)).toEqual([{ do: "remove", id: X }]);
    expect(tab.server.shown()).toEqual({});
  });
});

describe("the places of the cards that have no row yet (B6)", () => {
  it("go out as `keep` with the first save, after its changes, and with no later one", async () => {
    const places = { audience: at(0), color: at(300) };
    const tab = openTab({ places });
    tab.queue.apply([{ do: "set", id: "audience", at: at(24) }]);
    await tab.clock.pass(0);
    tab.queue.apply([{ do: "set", id: "audience", at: at(48) }]);
    await tab.clock.pass(5_000);
    expect(tab.changes()).toEqual([
      [
        { do: "set", id: "audience", at: at(24) },
        { do: "keep", id: "color", at: at(300) },
      ],
      [{ do: "set", id: "audience", at: at(48) }],
    ]);
  });

  it("are held from the change on: the layout moves no card after it", async () => {
    const tab = openTab({ places: { color: at(300) }, meets: [status(500)] });
    tab.queue.apply([{ do: "add", id: X, at: at(0), text: "" }]);
    tab.page.places = { color: at(600) };
    expect(tab.held("color")).toMatchObject({ kind: "node", at: at(300) });
    await tab.clock.pass(0);
    tab.queue.send();
    await tab.clock.pass(5_000);
    expect(tab.changes().at(-1)).toContainEqual({ do: "keep", id: "color", at: at(300) });
  });

  it("wait until every card was measured, and start no save themselves", async () => {
    const tab = openTab({ board: [node("audience", at(0))] });
    tab.queue.apply([{ do: "set", id: "audience", at: at(1) }]);
    tab.page.places = { audience: at(1), color: at(300) }; // measured before the list went out
    await tab.clock.pass(0);
    expect(tab.changes()).toEqual([
      [
        { do: "set", id: "audience", at: at(1) },
        { do: "keep", id: "color", at: at(300) },
      ],
    ]);

    tab.page.places = { ...tab.page.places, typography: at(600) }; // joins later
    await tab.clock.pass(10_000);
    tab.queue.send();
    tab.queue.hide();
    await tab.clock.pass(10_000);
    expect(tab.sent).toHaveLength(1);
    expect(tab.held("typography")).toBeUndefined();
    tab.queue.apply([{ do: "set", id: "audience", at: at(2) }]);
    await tab.clock.pass(0);
    expect(tab.changes()[1]).toContainEqual({ do: "keep", id: "typography", at: at(600) });
  });

  it("never write over a place another tab saved, and give way to a move", async () => {
    const tab = openTab({ places: { audience: at(0), color: at(300) } });
    tab.server.rows.set("color", { at: at(900), removed: false });
    tab.meets.push(...everyTry(lostRequest));
    tab.queue.apply([{ do: "add", id: X, at: at(0), text: "" }]);
    await tab.clock.pass(10_000);
    tab.queue.apply([{ do: "set", id: "audience", at: at(24) }]);
    await tab.clock.pass(0);
    expect(tab.changes().at(-1)).toEqual([
      { do: "add", id: X, at: at(0), text: "" },
      { do: "set", id: "audience", at: at(24) },
      { do: "keep", id: "color", at: at(300) },
    ]);
    expect(tab.server.shown()).toMatchObject({
      audience: { at: at(24) },
      color: { at: at(900) },
    });
  });
});

describe("the bounds, before anything is drawn or sent", () => {
  it("holds a place inside the range, in whole pixels: a held Shift with an arrow stops there", async () => {
    const tab = openTab({
      board: [node("audience", at(19_900, -19_900))],
      places: { color: at(0.4, 25_000) },
    });
    let place = at(19_900, -19_900);
    for (let repeat = 0; repeat < 3; repeat += 1) {
      place = at(place.x + 240, place.y - 240);
      tab.queue.apply([{ do: "set", id: "audience", at: place }]);
      place = tab.held("audience")?.at ?? at(0);
    }
    tab.queue.apply([{ do: "add", id: X, at: at(-90_000, 1.6), text: "" }]);
    expect(tab.held("audience")?.at).toEqual(at(20_000, -20_000));
    expect(tab.held("color")?.at).toEqual(at(0, 20_000));
    expect(tab.held(X)?.at).toEqual(at(-20_000, 2));
    await tab.clock.pass(0);
    expect(tab.server.shown()).toMatchObject({
      audience: { at: at(20_000, -20_000) },
      color: { at: at(0, 20_000) },
      [X]: { at: at(-20_000, 2) },
    });
  });

  it.each([
    ["the 501st letter", "a".repeat(500), "a".repeat(501)],
    ["the 1,501st unit", "👨‍👩‍👧‍👦".repeat(136), "👨‍👩‍👧‍👦".repeat(137)],
  ])("%s stays on the note and is not sent until it fits", async (_name, fits, tooLong) => {
    const tab = openTab({ board: [note(X, "a")] });
    tab.queue.write(X, fits);
    tab.queue.write(X, tooLong);
    expect(tab.held(X)).toMatchObject({ text: tooLong, unsaved: "too-long" });
    tab.queue.apply([{ do: "set", id: X, at: at(24) }]);
    await tab.clock.pass(5_000);
    // The place is saved meanwhile, and the last text that fitted.
    expect(tab.changes()).toEqual([[{ do: "set", id: X, at: at(24), text: fits }]]);
    expect(tab.held(X)).toMatchObject({ text: tooLong, unsaved: "too-long" });

    tab.queue.write(X, `${tooLong}a`);
    tab.queue.send();
    await tab.clock.pass(5_000);
    expect(tab.sent).toHaveLength(1);

    tab.queue.write(X, "short");
    await tab.clock.pass(5_000);
    expect(tab.changes()[1]).toEqual([{ do: "set", id: X, text: "short" }]);
    expect(tab.held(X)).toMatchObject({ text: "short", unsaved: null });
  });

  it("cleans a text as it enters: a pasted tab loses nothing", async () => {
    const tab = openTab({ board: [note(X, "")] });
    tab.queue.write(X, "ชื่อ\tราคา\r\nน้ำ\u0000");
    tab.queue.apply([{ do: "add", id: Y, at: at(0), text: "a\tb" }]);
    expect(tab.held(X)).toMatchObject({ text: "ชื่อ ราคา\nน้ำ", unsaved: null });
    expect(tab.held(Y)).toMatchObject({ text: "a b", unsaved: null });
    await tab.clock.pass(1_000);
    expect(tab.server.shown()).toMatchObject({
      [X]: { text: "ชื่อ ราคา\nน้ำ" },
      [Y]: { text: "a b" },
    });
  });

  it("brings a note with a text that is too long back whole, and saves what last fitted", async () => {
    const tab = openTab({ board: [note(X, "a")] });
    const tooLong = "b".repeat(501);
    tab.queue.write(X, tooLong);
    tab.queue.apply([{ do: "remove", id: X }]);
    await tab.clock.pass(0);
    tab.queue.apply([{ do: "restore", id: X, at: at(0), text: tooLong }]);
    await tab.clock.pass(5_000);
    expect(tab.held(X)).toMatchObject({ text: tooLong, unsaved: "too-long" });
    expect(tab.server.shown()[X]).toMatchObject({ text: "a" });
  });
});

describe("the size of a list", () => {
  it("holds 40 changes, the removals first and the `keep`s last; the rest follows by itself", async () => {
    const board = Array.from({ length: 41 }, (_, n) => note(noteId(n + 10), "a"));
    const tab = openTab({ board, places: { color: at(0) } });
    tab.queue.apply([{ do: "set", id: "audience", at: at(24) }]);
    tab.queue.apply([
      ...board.map(({ id }): BoardChange => ({ do: "remove", id })),
      { do: "add", id: X, at: at(48), text: "" },
    ]);
    await tab.clock.pass(10_000);
    expect(tab.changes().map((list) => list.length)).toEqual([BOARD_CHANGES_MAX, 4]);
    expect(tab.changes()[1]).toEqual([
      { do: "remove", id: noteId(50) },
      { do: "set", id: "audience", at: at(24) },
      { do: "add", id: X, at: at(48), text: "" },
      { do: "keep", id: "color", at: at(0) },
    ]);
    expect(tab.status()).toBe("saved");
  });

  it("holds 48 KB of the body as it is sent, to the byte", async () => {
    const sizeOf = (body: string) => new TextEncoder().encode(body).length;
    const restored = (texts: string[]) =>
      texts.map((text, n): BoardChange => ({ do: "restore", id: noteId(n + 10), at: at(0), text }));
    const full = Array.from({ length: 10 }, () => THAI.repeat(500));
    const room =
      48 * 1024 - sizeOf(JSON.stringify({ projectId: PROJECT, changes: restored([...full, ""]) }));
    const last = THAI.repeat(Math.floor(room / 9)) + "a".repeat(room % 9);

    const fits = openTab();
    fits.queue.apply(restored([...full, last]));
    await fits.clock.pass(20_000);
    expect(fits.bodies.map(sizeOf)).toEqual([48 * 1024]);
    expect(LIST_MAX_BYTES).toBe(48 * 1024);

    const over = openTab();
    over.queue.apply(restored([...full, `${last}a`]));
    await over.clock.pass(20_000);
    expect(over.changes().map((list) => list.length)).toEqual([10, 1]);
    expect(Object.keys(over.server.shown())).toHaveLength(11);
  });

  it("does not try the rest by itself after a failure", async () => {
    const board = Array.from({ length: 41 }, (_, n) => note(noteId(n + 10), "a"));
    const tab = openTab({ board, meets: [status(500)] });
    tab.queue.apply(board.map(({ id }): BoardChange => ({ do: "remove", id })));
    await tab.clock.pass(60_000);
    expect(tab.sent).toHaveLength(1);
    expect(tab.status()).toBe("failed");
  });
});

describe("when a save fails", () => {
  it("sends the same list again under the same key, and a new list under a new one", async () => {
    const tab = openTab({ board: [node("audience", at(0))], meets: [status(503), lostRequest] });
    tab.queue.apply([{ do: "set", id: "audience", at: at(1) }]);
    await tab.clock.pass(10_000);
    tab.queue.apply([{ do: "set", id: "audience", at: at(2) }]);
    await tab.clock.pass(10_000);
    expect(tab.sent.map((call) => call.key)).toEqual(["key-1", "key-1", "key-1", "key-2"]);
    expect(new Set(tab.bodies.slice(0, 3)).size).toBe(1);
    expect(tab.status()).toBe("saved");
  });

  it.each<[string, Meets[]]>([
    ["no answer at all", everyTry(lostRequest)],
    ["an error of the server", [status(500)]],
    ["one that names a time", everyTry(status(503, { "retry-after": "30" }))],
    ["one that reads as an answer", [() => Response.json({ refused: [] }, { status: 500 })]],
    ["too many, for a time it cannot read", everyTry(status(429, { "retry-after": "30, 60" }))],
    ["a session that ended", [status(401)]],
    ["a project it cannot open", [status(404)]],
    ["a page in place of the answer", [() => new Response("<!doctype html>")]],
    ["an answer in another form", [() => Response.json({ saved: true })]],
  ])("keeps everything on the board and in the queue: %s", async (_name, meets) => {
    const tab = openTab({ board: [node("audience", at(0)), note(X, "a")], meets });
    tab.queue.apply([
      { do: "set", id: "audience", at: at(24) },
      { do: "set", id: X, text: "b" },
    ]);
    await tab.clock.pass(60_000);
    const tries = tab.sent.length;
    expect(tab.status()).toBe("failed");
    expect(tab.held("audience")?.at).toEqual(at(24));
    expect(tab.held(X)).toMatchObject({ text: "b", unsaved: null });

    // The next change tries again, with everything.
    tab.queue.apply([{ do: "set", id: "audience", at: at(48) }]);
    await tab.clock.pass(0);
    expect(tab.sent).toHaveLength(tries + 1);
    expect(tab.status()).toBe("saved");
    expect(tab.server.shown()).toMatchObject({
      audience: { at: at(48) },
      [X]: { text: "b" },
    });
  });

  it("tries again at the button and when the browser is online, and says so meanwhile", async () => {
    const slow = onHold();
    const tab = openTab({ board: [note(X, "a")], meets: [status(500), slow.meets] });
    tab.queue.apply([{ do: "set", id: X, at: at(1) }]);
    await tab.clock.pass(10_000);
    expect(tab.status()).toBe("failed");
    tab.queue.send();
    await tab.clock.pass(0);
    expect(tab.status()).toBe("retrying");
    slow.release();
    await tab.clock.pass(0);
    expect(tab.status()).toBe("saved");
    expect(tab.server.shown()).toMatchObject({ [X]: { at: at(1) } });
  });

  it("stops a list that has no answer in 20 seconds, its repeats included", async () => {
    const clock = handClock();
    const late: Meets = async () => {
      await clock.sleep(12_000);
      return new Response(null, { status: 503 });
    };
    const tab = openTab({ board: [note(X, "a")], clock, meets: [late, noAnswer] });
    tab.queue.apply([{ do: "set", id: X, at: at(1) }]);
    await clock.pass(19_999);
    expect(tab.sent.map((call) => call.at)).toEqual([0, 12_500]);
    expect(tab.status()).toBe("saving");
    await clock.pass(1);
    expect(tab.status()).toBe("failed");
    await clock.pass(60_000);
    expect(tab.sent).toHaveLength(2);

    tab.queue.apply([{ do: "set", id: X, text: "b" }]);
    await clock.pass(0);
    expect(tab.changes()[2]).toEqual([{ do: "set", id: X, at: at(1), text: "b" }]);
    expect(tab.status()).toBe("saved");
  });

  it("lays what changed during the failed try over it", async () => {
    const slow = onHold();
    const tab = openTab({ board: [note(X, "a"), note(Y, "a")], meets: [slow.meets] });
    tab.queue.apply([
      { do: "set", id: X, at: at(1), text: "b" },
      { do: "set", id: Y, at: at(1) },
    ]);
    await tab.clock.pass(100);
    tab.queue.apply([
      { do: "set", id: X, text: "c" },
      { do: "remove", id: Y },
    ]);
    slow.release(status(500));
    await tab.clock.pass(5_000);
    expect(tab.changes()[1]).toEqual([
      { do: "remove", id: Y },
      { do: "set", id: X, at: at(1), text: "c" },
    ]);
  });

  it("saves the words written after an `add` that was stored while its answer was lost", async () => {
    const tab = openTab({ meets: [...everyTry(lostAnswer), ...everyTry(lostAnswer)] });
    tab.queue.apply([{ do: "add", id: X, at: at(1), text: "" }]);
    await tab.clock.pass(100);
    tab.queue.write(X, "จดไว้"); // while the first list is tried
    await tab.clock.pass(20_000);
    expect(tab.status()).toBe("failed");
    tab.queue.write(X, "จดไว้ให้ทีม"); // and after the second has failed too
    await tab.clock.pass(5_000);
    expect(tab.changes().at(-1)).toEqual([{ do: "add", id: X, at: at(1), text: "จดไว้ให้ทีม" }]);
    expect(tab.server.shown()).toEqual({
      [X]: { at: at(1), text: "จดไว้ให้ทีม", removed: false },
    });
    expect(tab.status()).toBe("saved");
  });

  it("waits for `Retry-After` when there were too many, and then tries by itself", async () => {
    const tooMany = status(429, { "retry-after": "60" });
    const tab = openTab({ board: [node("audience", at(0))], meets: [tooMany, tooMany] });
    tab.queue.apply([{ do: "set", id: "audience", at: at(1) }]);
    await tab.clock.pass(60_000);
    expect(tab.status()).toBe("failed");
    // A change waits with the rest.
    tab.queue.apply([{ do: "set", id: "audience", at: at(2) }]);
    await tab.clock.pass(60_000);
    expect(tab.sent.map((call) => call.at)).toEqual([0, 60_000, 120_000]);
    expect(tab.server.shown()).toMatchObject({ audience: { at: at(2) } });
  });

  it("does not make a person wait who presses the button before that", async () => {
    const tab = openTab({
      board: [node("audience", at(0))],
      meets: [status(429, { "retry-after": "60" }), status(429)],
    });
    tab.queue.apply([{ do: "set", id: "audience", at: at(1) }]);
    await tab.clock.pass(10_000);
    tab.queue.send();
    await tab.clock.pass(0);
    expect(tab.sent.at(-1)?.at).toBe(10_000);
  });

  it("drops a list that the server calls malformed, and asks for a reload", async () => {
    const tab = openTab({
      board: [node("audience", at(0)), node("color", at(0))],
      meets: [status(422)],
    });
    tab.queue.apply([{ do: "set", id: "audience", at: at(1) }]);
    await tab.clock.pass(60_000);
    expect(tab.sent).toHaveLength(1);
    expect(tab.status()).toBe("reload");
    // What comes after it is still saved, and the board goes on asking.
    tab.queue.apply([{ do: "set", id: "color", at: at(1) }]);
    await tab.clock.pass(0);
    expect(tab.changes()[1]).toEqual([{ do: "set", id: "color", at: at(1) }]);
    expect(tab.status()).toBe("reload");
  });
});

describe("when the page is hidden", () => {
  it("sends what waits at once, in a request that outlives the page", async () => {
    const tab = openTab({ board: [node("audience", at(0)), note(X, "a")] });
    tab.queue.apply([{ do: "set", id: "audience", at: at(1) }]);
    await tab.clock.pass(100);
    tab.queue.write(X, "ab");
    tab.queue.hide();
    await tab.clock.pass(0);
    expect(tab.sent[1]).toMatchObject({
      at: 100,
      changes: [{ do: "set", id: X, text: "ab" }],
      keepalive: true,
    });
    await tab.clock.pass(60_000);
    expect(tab.sent).toHaveLength(2);
    expect(tab.status()).toBe("saved");
  });

  it("stops a list that pauses between two tries, so the older text never comes after the newer", async () => {
    const tab = openTab({ board: [note(X, "a"), note(Y, "a")], meets: [status(503)] });
    tab.queue.apply([
      { do: "set", id: X, text: "older" },
      { do: "set", id: Y, at: at(1) },
    ]);
    await tab.clock.pass(100); // the first try has failed, the next would come at 500
    tab.queue.write(X, "newer");
    tab.queue.hide();
    await tab.clock.pass(60_000);
    expect(tab.sent.map((call) => [call.at, call.changes, call.keepalive])).toEqual([
      [
        0,
        [
          { do: "set", id: X, text: "older" },
          { do: "set", id: Y, at: at(1) },
        ],
        false,
      ],
      [
        100,
        [
          { do: "set", id: X, text: "newer" },
          { do: "set", id: Y, at: at(1) },
        ],
        true,
      ],
    ]);
    expect(tab.server.shown()).toMatchObject({ [X]: { text: "newer" }, [Y]: { at: at(1) } });
  });

  it("sends a list under way again, and hears no more of the first", async () => {
    const slow = onHold();
    const tab = openTab({ board: [note(X, "a")], meets: [slow.meets] });
    tab.queue.apply([{ do: "set", id: X, at: at(1) }]);
    await tab.clock.pass(100);
    tab.queue.hide();
    slow.release(status(422));
    await tab.clock.pass(60_000);
    expect(tab.changes()).toEqual([
      [{ do: "set", id: X, at: at(1) }],
      [{ do: "set", id: X, at: at(1) }],
    ]);
    expect(tab.status()).toBe("saved");
  });

  it("still has one request at a time when more waits than a list holds", async () => {
    const board = Array.from({ length: 41 }, (_, n) => note(noteId(n + 10), "a"));
    const slow = onHold();
    const tab = openTab({ board });
    tab.queue.apply([{ do: "set", id: "audience", at: at(1) }]);
    await tab.clock.pass(100);
    tab.queue.apply(board.map(({ id }): BoardChange => ({ do: "remove", id }))); // due at 2,000
    tab.meets.push(slow.meets);
    tab.queue.hide();
    await tab.clock.pass(5_000);
    expect(tab.sent.map((call) => call.at)).toEqual([0, 100]);
    slow.release();
    await tab.clock.pass(0);
    expect(tab.sent.map((call) => call.at)).toEqual([0, 100, 5_100]);
    expect(tab.server.shown()).toEqual({ audience: { at: at(1), removed: false } });
  });

  it("does not wait for `Retry-After` either: the page may not live that long", async () => {
    const tab = openTab({
      board: [note(X, "a")],
      meets: [status(429, { "retry-after": "60" })],
    });
    tab.queue.apply([{ do: "set", id: X, at: at(1) }]);
    await tab.clock.pass(10_000);
    tab.queue.hide();
    await tab.clock.pass(0);
    expect(tab.sent.at(-1)).toMatchObject({ at: 10_000, keepalive: true });
    expect(tab.server.shown()).toMatchObject({ [X]: { at: at(1) } });
  });

  it("goes on as before when the person comes back", async () => {
    const tab = openTab({ board: [note(X, "a")], meets: everyTry(lostRequest) });
    tab.queue.apply([{ do: "set", id: X, at: at(1) }]);
    tab.queue.hide();
    await tab.clock.pass(60_000);
    expect(tab.status()).toBe("failed");
    tab.queue.apply([{ do: "set", id: X, at: at(2) }]);
    await tab.clock.pass(0);
    expect(tab.sent.at(-1)).toMatchObject({ keepalive: false });
    expect(tab.server.shown()).toMatchObject({ [X]: { at: at(2) } });
  });
});

describe("a change that the server refuses alone", () => {
  /** Another tab removed the note: its words are gone from the row. */
  const removeElsewhere = (tab: ReturnType<typeof openTab>, id: string) =>
    tab.server.rows.set(id, { at: at(0), text: "", removed: true });

  it("`gone`: takes a note off whose words were saved, and keeps the rest of the list", async () => {
    const tab = openTab({ board: [note(X, "a"), note(Y, "a")] });
    removeElsewhere(tab, X);
    const slow = onHold();
    tab.meets.push(slow.meets);
    tab.queue.apply([
      { do: "set", id: X, at: at(1) },
      { do: "set", id: Y, at: at(1) },
    ]);
    await tab.clock.pass(100);
    tab.queue.apply([{ do: "set", id: X, at: at(2) }]); // would only be refused again
    expect(tab.held(X)).toMatchObject({ at: at(2) });
    slow.release();
    await tab.clock.pass(10_000);
    expect(tab.held(X)).toBeUndefined();
    expect(tab.lost).toEqual([{ id: X, do: "set", why: "gone", stays: false }]);
    expect(tab.toldOn.map((board) => board.items.map((item) => item.id))).toEqual([[Y]]);
    expect(tab.sent).toHaveLength(1);
    expect(tab.server.shown()).toEqual({ [Y]: { at: at(1), text: "a", removed: false } });
    expect(tab.status()).toBe("saved");

    // A late step of the page for it does nothing.
    tab.queue.apply([
      { do: "set", id: X, at: at(3) },
      { do: "remove", id: X },
    ]);
    tab.queue.write(X, "b");
    await tab.clock.pass(10_000);
    expect(tab.held(X)).toBeUndefined();
    expect(tab.sent).toHaveLength(1);
  });

  it("`gone`: leaves a note that holds words which are not saved, until they are put back", async () => {
    const tab = openTab({ board: [note(X, "a")] });
    removeElsewhere(tab, X);
    tab.queue.write(X, "คำที่ยังไม่บันทึก");
    await tab.clock.pass(1_000);
    expect(tab.lost).toEqual([{ id: X, do: "set", why: "gone", stays: true }]);
    expect(tab.held(X)).toMatchObject({ text: "คำที่ยังไม่บันทึก", unsaved: "gone" });

    // Meanwhile the page alone follows, and nothing is sent.
    tab.queue.write(X, "คำที่ยังไม่บันทึกเลย");
    tab.queue.apply([{ do: "set", id: X, at: at(48) }]);
    await tab.clock.pass(10_000);
    expect(tab.sent).toHaveLength(1);
    expect(tab.held(X)).toMatchObject({ at: at(48), unsaved: "gone" });

    tab.queue.apply([{ do: "restore", id: X, at: at(48), text: "คำที่ยังไม่บันทึกเลย" }]);
    expect(tab.held(X)).toMatchObject({ unsaved: null });
    await tab.clock.pass(0);
    expect(tab.server.shown()).toEqual({
      [X]: { at: at(48), text: "คำที่ยังไม่บันทึกเลย", removed: false },
    });

    // It is an ordinary note again: its words are known to be saved, also after it was moved.
    tab.queue.apply([{ do: "set", id: X, at: at(1) }]);
    await tab.clock.pass(10_000);
    removeElsewhere(tab, X);
    tab.queue.apply([{ do: "set", id: X, at: at(2) }]);
    await tab.clock.pass(10_000);
    expect(tab.lost.at(-1)).toEqual({ id: X, do: "set", why: "gone", stays: false });
  });

  it("`gone`: removing such a note sends nothing, so it stays with whoever put it back", async () => {
    const tab = openTab({ board: [note(X, "a")] });
    removeElsewhere(tab, X);
    tab.queue.write(X, "b");
    await tab.clock.pass(1_000);
    tab.server.rows.set(X, { at: at(0), text: "c", removed: false }); // the other tab's undo
    tab.queue.apply([{ do: "remove", id: X }]);
    await tab.clock.pass(10_000);
    expect(tab.held(X)).toBeUndefined();
    expect(tab.sent).toHaveLength(1);
    expect(tab.server.shown()).toHaveProperty(X);
  });

  it("`gone`: says that before it says that the text is too long", async () => {
    const tab = openTab({ board: [note(X, "a")] });
    removeElsewhere(tab, X);
    const tooLong = "b".repeat(501);
    tab.queue.write(X, "b");
    tab.queue.write(X, tooLong);
    await tab.clock.pass(1_000);
    expect(tab.held(X)).toMatchObject({ text: tooLong, unsaved: "gone" });
    tab.queue.apply([{ do: "restore", id: X, at: at(0), text: tooLong }]);
    expect(tab.held(X)).toMatchObject({ text: tooLong, unsaved: "too-long" });
    await tab.clock.pass(5_000);
    expect(tab.server.shown()[X]).toMatchObject({ text: "b" });
  });

  it("`gone`: a note without a word leaves, though that is not what was saved", async () => {
    const tab = openTab({ board: [note(X, "a")] });
    removeElsewhere(tab, X);
    tab.queue.write(X, " \n");
    await tab.clock.pass(1_000);
    expect(tab.held(X)).toBeUndefined();
  });

  it("says nothing of a note that the person removed or put back meanwhile", async () => {
    const tab = openTab({ board: [note(X, "a"), note(Y, "b")] });
    removeElsewhere(tab, X);
    removeElsewhere(tab, Y);
    const slow = onHold();
    tab.meets.push(slow.meets);
    tab.queue.apply([
      { do: "set", id: X, at: at(1) },
      { do: "set", id: Y, at: at(1) },
    ]);
    await tab.clock.pass(100);
    tab.queue.apply([
      { do: "remove", id: X },
      { do: "remove", id: Y },
    ]);
    tab.queue.apply([{ do: "restore", id: Y, at: at(1), text: "b" }]);
    slow.release();
    await tab.clock.pass(10_000);
    expect(tab.lost).toEqual([]);
    expect(tab.held(Y)).toMatchObject({ text: "b", unsaved: null });
    expect(tab.server.shown()).toEqual({ [Y]: { at: at(1), text: "b", removed: false } });
  });

  const fullBoard = Array.from({ length: BOARD_NOTES_MAX }, (_, n) => note(noteId(n + 100), "a"));

  it("`full`: takes a new note without words off again, and leaves one with words", async () => {
    const tab = openTab({ board: fullBoard });
    tab.queue.apply([
      { do: "add", id: X, at: at(0), text: "" },
      { do: "add", id: Y, at: at(0), text: "b" },
    ]);
    await tab.clock.pass(0);
    expect(tab.lost).toEqual([
      { id: X, do: "add", why: "full", stays: false },
      { id: Y, do: "add", why: "full", stays: true },
    ]);
    expect(tab.held(X)).toBeUndefined();
    expect(tab.held(Y)).toMatchObject({ text: "b", unsaved: "full" });
  });

  it("`full`: a removed note that undo brings back holds the only copy of its words", async () => {
    const tab = openTab({ board: [...fullBoard.slice(1), note(X, "a")] });
    tab.queue.apply([{ do: "remove", id: X }]);
    await tab.clock.pass(0);
    tab.server.rows.set(Y, { at: at(0), text: "", removed: false }); // another tab took the room
    tab.queue.apply([{ do: "restore", id: X, at: at(0), text: "a" }]);
    await tab.clock.pass(5_000);
    expect(tab.lost).toEqual([{ id: X, do: "restore", why: "full", stays: true }]);
    expect(tab.held(X)).toMatchObject({ text: "a", unsaved: "full" });

    tab.server.rows.set(Y, { at: at(0), text: "", removed: true });
    tab.queue.apply([{ do: "restore", id: X, at: at(0), text: "a" }]);
    await tab.clock.pass(5_000);
    expect(tab.held(X)).toMatchObject({ unsaved: null });
    expect(tab.server.shown()[X]).toMatchObject({ text: "a" });
  });

  it("`full`: so does one that was removed and brought back before either was sent", async () => {
    const tab = openTab({ board: [...fullBoard.slice(1), note(X, "a")] });
    removeElsewhere(tab, X);
    tab.server.rows.set(Y, { at: at(0), text: "", removed: false });
    tab.queue.apply([{ do: "remove", id: X }]);
    tab.queue.apply([{ do: "restore", id: X, at: at(0), text: "a" }]);
    await tab.clock.pass(0);
    expect(tab.changes()).toEqual([[{ do: "restore", id: X, at: at(0), text: "a" }]]);
    expect(tab.held(X)).toMatchObject({ text: "a", unsaved: "full" });
  });

  it("`full`: also when the other tab removed it before this one did, and put it back", async () => {
    const tab = openTab({ board: [...fullBoard.slice(1), note(X, "a")] });
    removeElsewhere(tab, X);
    tab.server.rows.set(Y, { at: at(0), text: "", removed: false });
    const slow = onHold();
    tab.meets.push(slow.meets);
    tab.queue.apply([{ do: "set", id: X, at: at(1) }]);
    await tab.clock.pass(100);
    tab.queue.apply([{ do: "remove", id: X }]);
    tab.queue.apply([{ do: "restore", id: X, at: at(1), text: "a" }]);
    slow.release(); // `gone`, which the waiting `restore` answers, and that finds the board full
    await tab.clock.pass(5_000);
    expect(tab.lost).toEqual([{ id: X, do: "restore", why: "full", stays: true }]);
    expect(tab.held(X)).toMatchObject({ text: "a", unsaved: "full" });
  });

  it("`unknown`: leaves the card where it is, and never sends a `keep` for it again", async () => {
    const tab = openTab({ places: { "a-later-node": at(300) } });
    tab.queue.apply([{ do: "set", id: "audience", at: at(1) }]);
    await tab.clock.pass(0);
    expect(tab.changes()[0]).toContainEqual({ do: "keep", id: "a-later-node", at: at(300) });
    expect(tab.held("a-later-node")).toMatchObject({ at: at(300), unsaved: null });
    expect(tab.lost).toEqual([]);
    expect(tab.server.shown()).toHaveProperty("audience");

    tab.queue.apply([{ do: "set", id: "audience", at: at(2) }]);
    await tab.clock.pass(5_000);
    expect(tab.changes()[1]).toEqual([{ do: "set", id: "audience", at: at(2) }]);
  });

  it("`invalid`: leaves the thing marked, and the next change of it carries everything again", async () => {
    const tab = openTab({
      board: [note(X, "a")],
      meets: [
        refuses(
          { id: X, why: "invalid" },
          { id: Y, why: "invalid" },
          { id: "color", why: "invalid" },
        ),
      ],
    });
    tab.queue.apply([
      { do: "set", id: X, text: "b" },
      { do: "add", id: Y, at: at(0), text: "c" },
      { do: "set", id: "color", at: at(1) },
    ]);
    await tab.clock.pass(0);
    expect(tab.held(X)).toMatchObject({ text: "b", unsaved: "invalid" });
    expect(tab.held(Y)).toMatchObject({ text: "c", unsaved: "invalid" });
    expect(tab.held("color")).toMatchObject({ at: at(1), unsaved: "invalid" });
    expect(tab.lost).toEqual([]);
    expect(tab.status()).toBe("saved");
    tab.queue.send();
    tab.queue.hide();
    await tab.clock.pass(10_000);
    expect(tab.sent).toHaveLength(1);

    tab.queue.apply([
      { do: "set", id: X, at: at(24) },
      { do: "set", id: Y, at: at(24) },
    ]);
    await tab.clock.pass(0);
    expect(tab.changes()[1]).toEqual([
      { do: "set", id: X, at: at(24), text: "b" },
      { do: "add", id: Y, at: at(24), text: "c" },
    ]);
    expect(tab.held(X)).toMatchObject({ unsaved: null });
    expect(tab.held(Y)).toMatchObject({ unsaved: null });
  });

  it("`invalid`: is laid under what changed while the answer was on its way", async () => {
    const slow = onHold();
    const tab = openTab({ board: [note(X, "a")], meets: [slow.meets] });
    tab.queue.apply([{ do: "set", id: X, text: "b" }]);
    await tab.clock.pass(100);
    tab.queue.apply([{ do: "set", id: X, at: at(24) }]);
    slow.release(refuses({ id: X, why: "invalid" }));
    await tab.clock.pass(5_000);
    expect(tab.changes()[1]).toEqual([{ do: "set", id: X, at: at(24), text: "b" }]);
    expect(tab.held(X)).toMatchObject({ unsaved: null });
  });
});

// ORV-372 tech notes section 3, task L4; spec rows 2, 3 and 9.
describe("the links a person draws", () => {
  const LOGO = "logo-mark";
  const from = (source: BoardLink["from"]): BoardLink => ({ from: source, to: LOGO });
  const id = (source: BoardLink["from"]) => linkId(from(source));
  const link = (source: BoardLink["from"]): BoardChange => ({ do: "link", id: id(source) });
  const unlink = (source: BoardLink["from"]): BoardChange => ({ do: "unlink", id: id(source) });
  const linksOf = (tab: ReturnType<typeof openTab>) => tab.queue.snapshot().links;

  it("shows the links it opened with, and saves a new one at once (rows 2 and 3)", async () => {
    const tab = openTab({ links: [from("audience")] });
    expect(linksOf(tab)).toEqual([from("audience")]);
    tab.queue.apply([link("positioning")]);
    expect(linksOf(tab)).toEqual([from("audience"), from("positioning")]);
    expect(tab.queue.snapshot().items).toEqual([]);
    expect(tab.status()).toBe("saving");
    await tab.clock.pass(0);
    expect(tab.changes()).toEqual([[{ do: "link", id: "positioning>logo-mark" }]]);
    expect([...tab.server.links]).toEqual([id("audience"), id("positioning")]);
    expect(tab.status()).toBe("saved");
    expect(tab.lost).toEqual([]);
  });

  it("takes a link away, here and on the server", async () => {
    const tab = openTab({ links: [from("audience"), from("positioning")] });
    tab.queue.apply([unlink("audience")]);
    expect(linksOf(tab)).toEqual([from("positioning")]);
    await tab.clock.pass(0);
    expect(tab.changes()).toEqual([[{ do: "unlink", id: "audience>logo-mark" }]]);
    expect([...tab.server.links]).toEqual([id("positioning")]);
  });

  it("sends nothing for a link that stands already, or one that is not there", async () => {
    const tab = openTab({ links: [from("audience")] });
    tab.queue.apply([link("audience"), unlink("positioning")]);
    await tab.clock.pass(5_000);
    expect(tab.sent).toEqual([]);
    expect(linksOf(tab)).toEqual([from("audience")]);
  });

  it.each<[string, BoardLink[], BoardChange[], BoardChange]>([
    ["drawn and removed", [], [link("audience"), unlink("audience")], unlink("audience")],
    [
      "removed and drawn again",
      [from("audience")],
      [unlink("audience"), link("audience")],
      link("audience"),
    ],
    [
      "drawn, removed and drawn",
      [],
      [link("audience"), unlink("audience"), link("audience")],
      link("audience"),
    ],
  ])("the later one takes the place of the one that waits: %s", async (_n, links, all, last) => {
    const tab = openTab({ board: [node("color", at(0))], links });
    tab.queue.apply([{ do: "set", id: "color", at: at(1) }]);
    await tab.clock.pass(0);
    for (const change of all) tab.queue.apply([change]);
    await tab.clock.pass(5_000);
    expect(tab.changes()[1]).toEqual([last]);
    expect([...tab.server.links]).toEqual(linksOf(tab).map(linkId));
  });

  it("lays the later one over a list that did not arrive", async () => {
    const tab = openTab({ meets: everyTry(lostAnswer) });
    tab.queue.apply([link("audience")]);
    await tab.clock.pass(100); // on its way, and stored though its answer is lost
    tab.queue.apply([unlink("audience")]);
    await tab.clock.pass(20_000);
    expect(tab.changes()).toEqual([
      ...everyTry(noAnswer).map(() => [link("audience")]),
      [unlink("audience")],
    ]);
    expect(tab.server.links.size).toBe(0);
    expect(tab.lost).toEqual([]);
  });

  it("puts what is taken away first, also between two lists", async () => {
    const three = [from("audience"), from("positioning"), from("business-core")];
    const board = Array.from({ length: 40 }, (_, n) => note(noteId(n + 10), "a"));
    const tab = openTab({ board, links: three });
    tab.queue.apply([
      link("identity-frame"),
      ...board.map(({ id }): BoardChange => ({ do: "set", id, at: at(1) })),
      unlink("audience"),
    ]);
    await tab.clock.pass(10_000);
    expect(tab.changes().map((list) => list.length)).toEqual([BOARD_CHANGES_MAX, 2]);
    expect(tab.changes()[0]?.slice(0, 2)).toEqual([unlink("audience"), link("identity-frame")]);
    expect(tab.lost).toEqual([]);
    expect([...tab.server.links].sort()).toEqual(linksOf(tab).map(linkId).sort());
  });

  it("carries the `keep`s of the first save as any other change does (B6)", async () => {
    const tab = openTab({ places: { color: at(300) } });
    tab.queue.apply([link("audience")]);
    await tab.clock.pass(0);
    expect(tab.changes()).toEqual([[link("audience"), { do: "keep", id: "color", at: at(300) }]]);
  });

  it("takes a refused link off the board and says why, and the rest is saved (row 9)", async () => {
    const tab = openTab({ links: [from("audience"), from("positioning")] });
    tab.server.links.add(id("business-core")); // another tab took the third place
    tab.queue.apply([link("identity-frame"), { do: "set", id: "audience", at: at(1) }]);
    expect(linksOf(tab)).toHaveLength(3);
    await tab.clock.pass(0);
    expect(tab.lost).toEqual([
      { id: "identity-frame>logo-mark", do: "link", why: "full", stays: false },
    ]);
    expect(tab.toldOn[0]?.links).toEqual([from("audience"), from("positioning")]);
    expect(tab.server.shown()).toHaveProperty("audience");
    expect(tab.status()).toBe("saved");
    // It can be drawn again once there is room.
    tab.server.links.delete(id("business-core"));
    tab.queue.apply([link("identity-frame")]);
    await tab.clock.pass(5_000);
    expect(tab.server.links.has(id("identity-frame"))).toBe(true);
    expect(linksOf(tab)).toHaveLength(3);
  });

  it.each<BoardRefusal>(["unknown", "invalid", "circle", "no-use"])(
    "a link refused as `%s` leaves too, and is not sent again",
    async (why) => {
      const tab = openTab({ meets: [refuses({ id: id("audience"), why })] });
      tab.queue.apply([link("audience")]);
      await tab.clock.pass(0);
      expect(linksOf(tab)).toEqual([]);
      expect(tab.lost).toEqual([{ id: id("audience"), do: "link", why, stays: false }]);
      tab.queue.apply([{ do: "set", id: "color", at: at(1) }]);
      await tab.clock.pass(5_000);
      expect(tab.changes()[1]).toEqual([{ do: "set", id: "color", at: at(1) }]);
    },
  );

  it("says nothing of a link that the person removed while the answer was on its way", async () => {
    const slow = onHold();
    const tab = openTab({ meets: [slow.meets] });
    tab.queue.apply([link("audience")]);
    await tab.clock.pass(100);
    tab.queue.apply([unlink("audience")]);
    slow.release(refuses({ id: id("audience"), why: "full" }));
    await tab.clock.pass(5_000);
    expect(tab.lost).toEqual([]);
    expect(linksOf(tab)).toEqual([]);
  });

  it("waits for the answer to the newer one when it was drawn again meanwhile", async () => {
    const slow = onHold();
    const tab = openTab({ meets: [slow.meets] });
    tab.queue.apply([link("audience")]);
    await tab.clock.pass(100);
    tab.queue.apply([unlink("audience")]);
    tab.queue.apply([link("audience")]);
    slow.release(refuses({ id: id("audience"), why: "full" }));
    await tab.clock.pass(5_000);
    expect(tab.lost).toEqual([]);
    expect(linksOf(tab)).toEqual([from("audience")]);
    expect(tab.server.links.has(id("audience"))).toBe(true);
  });

  it("leaves a link off the board whose removal was refused, and says nothing", async () => {
    const tab = openTab({
      links: [from("audience")],
      meets: [refuses({ id: id("audience"), why: "unknown" })],
    });
    tab.queue.apply([unlink("audience")]);
    await tab.clock.pass(0);
    expect(linksOf(tab)).toEqual([]);
    expect(tab.lost).toEqual([]);
  });
});

describe("two tabs on one board (row 8)", () => {
  it("leaves the last place, and no tab brings a removed note back by itself", async () => {
    const board = [node("audience", at(0)), note(X, "a"), note(Y, "a")];
    const server = fakeServer(board);
    const clock = handClock();
    const [one, two] = [
      openTab({ board, server, clock }),
      openTab({ board, server, clock }),
    ] as const;
    one.queue.apply([{ do: "set", id: "audience", at: at(1) }]);
    await clock.pass(100);
    two.queue.apply([
      { do: "set", id: "audience", at: at(2) },
      { do: "remove", id: X },
    ]);
    await clock.pass(100);
    one.queue.apply([
      { do: "set", id: X, at: at(1) },
      { do: "set", id: Y, at: at(1) },
    ]);
    await clock.pass(5_000);
    expect(server.shown()).toEqual({
      audience: { at: at(2), removed: false },
      [Y]: { at: at(1), text: "a", removed: false },
    });
    expect(one.held(X)).toBeUndefined();
  });
});

describe("whatever the network does", () => {
  /** mulberry32: the same seed gives the same run again. */
  function dice(seed: number) {
    let state = seed;
    return (sides: number) => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return Math.floor((((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * sides);
    };
  }

  const board = [node("audience", at(0)), note(X, "a", at(100)), note(Y, "b", at(200))];
  const places = { audience: at(0), color: at(300), typography: at(400) };
  const sources = ["audience", "positioning", "business-core", "identity-frame"] as const;
  const links: BoardLink[] = [{ from: "audience", to: "logo-mark" }];

  async function run(seed: number) {
    const roll = dice(seed);
    const pick = <T>(list: readonly T[]) => list[roll(list.length)] as T;
    const tab = openTab({ board, links, places });
    const { queue, clock, meets } = tab;
    let history = NO_HISTORY;
    let made = 0;

    /** Slow, but the row is written at once: a list that lands after the next is a known limit. */
    const slow: Meets = async (save) => {
      const answer = save();
      await clock.sleep(700);
      return answer;
    };
    const faults = [
      lostRequest,
      lostAnswer,
      noAnswer,
      slow,
      status(500),
      status(503),
      status(429, { "retry-after": "1" }),
      status(429, { "retry-after": "20" }),
    ];
    const shown = () =>
      Object.fromEntries(
        queue
          .snapshot()
          .items.map(({ id, at, ...item }) => [
            id,
            { at, ...(item.kind === "note" ? { text: item.text } : {}), removed: false },
          ]),
      );
    const shownLinks = () => queue.snapshot().links.map(linkId).sort();
    const settled = async () => {
      meets.length = 0;
      for (let tries = 0; tries < 5 && tab.status() !== "saved"; tries += 1) {
        queue.send();
        await clock.pass(5_000);
      }
      expect(tab.status(), `seed ${seed}`).toBe("saved");
      expect(tab.server.shown(), `seed ${seed}`).toEqual(shown());
      expect([...tab.server.links].sort(), `seed ${seed}`).toEqual(shownLinks());
    };

    for (let step = 0; step < 30; step += 1) {
      if (roll(3) === 0) meets.push(pick(faults));
      const notes = queue.snapshot().items.filter((item) => item.kind === "note");
      const one = pick(notes);
      switch (roll(10)) {
        case 0: {
          const from = queue.snapshot().items.filter(() => roll(2) === 0);
          const step = moved(
            from.map(({ id, at }) => ({ id, from: at, to: { x: roll(900), y: 5 } })),
          );
          if (step) queue.apply(step.forward);
          history = record(history, step);
          break;
        }
        case 1:
          if (!one) break;
          for (let key = 0; key < 3; key += 1) {
            queue.write(one.id, `${one.text}${key}`.slice(-20));
            await clock.pass(roll(1_500));
          }
          queue.send();
          history = record(history, wrote(one.id, one.text, `${one.text}2`.slice(-20)));
          break;
        case 2: {
          const fresh = { id: noteId(1_000 + (made += 1)), at: at(roll(900)), text: "" };
          queue.apply([{ do: "add", ...fresh }]);
          history = record(history, added(fresh));
          break;
        }
        case 3: {
          const step = removed(notes.filter(() => roll(3) === 0));
          if (step) queue.apply(step.forward);
          history = record(history, step);
          break;
        }
        case 4:
        case 5: {
          const turn = roll(2) === 0 ? undo(history) : redo(history);
          if (turn) queue.apply(turn.changes);
          history = turn?.history ?? history;
          break;
        }
        case 6:
        case 7: {
          const { links: drawn } = queue.snapshot();
          const link: BoardLink = { from: pick(sources), to: "logo-mark" };
          const why = linkProblem(drawn, link.from, link.to);
          const step = why === null ? linked(link) : unlinked([pick(drawn)]);
          if (step) queue.apply(step.forward);
          history = record(history, step);
          break;
        }
        case 8:
          queue.hide();
          break;
        default:
          queue.send();
      }
      await clock.pass(roll(3_000));
    }
    await settled();

    const toTheEnd = async (go: typeof undo) => {
      // Of 30 steps at most.
      for (let step = 0; step < 30; step += 1) {
        const turn = go(history);
        if (!turn) break;
        queue.apply(turn.changes);
        history = turn.history;
      }
      await settled();
    };
    await toTheEnd(redo);
    const last = shown();
    const lastLinks = shownLinks();
    // Undo to the end gives the board that the page opened with, and redo to the end this one again.
    await toTheEnd(undo);
    expect(shown(), `seed ${seed}`).toMatchObject({
      audience: { at: at(0) },
      [X]: { at: at(100), text: "a" },
      [Y]: { at: at(200), text: "b" },
    });
    expect(Object.keys(shown()).filter((id) => /\d/.test(id))).toEqual([X, Y]);
    expect(shownLinks(), `seed ${seed}`).toEqual(links.map(linkId));
    await toTheEnd(redo);
    expect(shown(), `seed ${seed}`).toEqual(last);
    expect(shownLinks(), `seed ${seed}`).toEqual(lastLinks);
    expect(tab.lost).toEqual([]);
    return tab.sent.length;
  }

  it("ends with the server holding what the page shows, there, back and there again", async () => {
    let sent = 0;
    for (let seed = 1; seed <= 25; seed += 1) sent += await run(seed);
    expect(sent).toBeGreaterThan(250);
  });
});

describe("the page holds the board (B10)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("shows what it opened with, and one object until something changes", async () => {
    const tab = openTab({ board: [node("audience", at(5)), note(X, "a", at(6))] });
    const opened = tab.queue.snapshot();
    expect(opened).toEqual({
      items: [
        { kind: "node", id: "audience", at: at(5), unsaved: null },
        { kind: "note", id: X, at: at(6), text: "a", unsaved: null },
      ],
      links: [],
      status: "saved",
    });
    expect(tab.queue.snapshot()).toBe(opened);

    const heard: string[] = [];
    const stop = tab.queue.subscribe(() => heard.push(tab.status()));
    tab.queue.apply([{ do: "set", id: X, at: at(7) }]);
    expect(tab.queue.snapshot()).not.toBe(opened);
    await tab.clock.pass(0);
    expect(new Set(heard)).toEqual(new Set(["saving", "saved"]));
    stop();
    heard.length = 0;
    tab.queue.write(X, "ab");
    expect(heard).toEqual([]);
  });

  it("puts a note that comes back where it lay among the others", () => {
    const tab = openTab({ board: [note(X, "a"), note(Y, "b")] });
    tab.queue.apply([{ do: "remove", id: X }]);
    tab.queue.apply([{ do: "restore", id: X, at: at(0), text: "a" }]);
    expect(tab.queue.snapshot().items.map((item) => item.id)).toEqual([X, Y]);
  });

  it("is one for each project in a tab: a later board never comes in", () => {
    vi.stubGlobal("window", {});
    vi.useFakeTimers(); // nothing is sent
    const other = "00000000-0000-4000-8000-000000000000";
    const links: BoardLink[] = [{ from: "audience", to: "logo-mark" }];
    const first = boardQueueOf(PROJECT, [note(X, "a")], links);
    first.apply([{ do: "set", id: X, at: at(9) }]);
    const again = boardQueueOf(PROJECT, [note(X, "older")], []);
    expect(again).toBe(first);
    expect(again.snapshot().items).toMatchObject([{ id: X, at: at(9), text: "a" }]);
    expect(again.snapshot().links).toEqual(links);
    expect(boardQueueOf(other, [], [])).not.toBe(first);
  });

  it("is never kept on the server, where many people share one process", () => {
    const links: BoardLink[] = [{ from: "audience", to: "logo-mark" }];
    const first = boardQueueOf(PROJECT, [note(X, "a")], links);
    expect(first.snapshot().links).toEqual(links);
    expect(boardQueueOf(PROJECT, [note(X, "a")], links)).not.toBe(first);
  });

  it("no longer asks a page that left, and goes on saving", async () => {
    const tab = openTab({ board: [note(X, "a")], places: { color: at(300) } });
    const places = vi.fn(() => ({ color: at(600) }));
    const leave = tab.queue.attach({ places, lost: () => {} });
    tab.leave(); // the one before it, which may be late
    tab.queue.apply([{ do: "set", id: X, at: at(1) }]);
    leave();
    places.mockClear();
    await tab.clock.pass(0);
    expect(places).not.toHaveBeenCalled();
    expect(tab.server.shown()).toMatchObject({ [X]: { at: at(1) }, color: { at: at(600) } });
  });
});

describe("with nothing passed in", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("runs on the browser's own clock and `fetch`, with a UUID for each list", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json({ refused: [] }));
    vi.stubGlobal("fetch", fetch);
    const queue = createBoardQueue(PROJECT, [note(X, "a")], []);
    queue.write(X, "ab");
    await vi.advanceTimersByTimeAsync(500);
    queue.write(X, "abc");
    await vi.advanceTimersByTimeAsync(999);
    expect(fetch).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(1);
    const key = new Headers(fetch.mock.calls[0]?.[1]?.headers).get("idempotency-key");
    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    await vi.waitFor(() => expect(queue.snapshot().status).toBe("saved"));

    await vi.advanceTimersByTimeAsync(500);
    queue.apply([{ do: "set", id: X, at: at(1) }]);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(500);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
