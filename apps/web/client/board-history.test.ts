import type { BoardChange, BoardItem, BoardLink, BoardPlace } from "@orivilo/intent-engine";
import { describe, expect, it } from "vitest";
import {
  added,
  afterLoss,
  type BoardHistory,
  type BoardStep,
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
import { createBoardQueue, type LostLink, type LostNote } from "./board-queue";

// ORV-382 tech notes section 7, task T5; section 10 rows 3 and 5. Every text is made up.

const X = "0f8fad5b-d9cb-469f-a165-000000000001";
const Y = "0f8fad5b-d9cb-469f-a165-000000000002";
const at = (x: number, y = 0): BoardPlace => ({ x, y });

const LINKS: readonly BoardLink[] = [
  { from: "audience", to: "logo-mark" },
  { from: "positioning", to: "logo-mark" },
];

/** A board that is never saved: what a step does to it is all these tests look at. */
function openBoard(board: readonly BoardItem[]) {
  const queue = createBoardQueue("5b7c1a52-0d7e-4f0a-9a57-1f1f6c1f2a10", board, LINKS, {
    after: () => () => {},
  });
  let history = NO_HISTORY;
  const step = (go: typeof undo) => {
    const next = go(history);
    if (!next) return null;
    queue.apply(next.changes);
    history = next.history;
    return next.changes;
  };
  return {
    queue,
    /** What a person does: on the board at once, and one step in the history. */
    act(changes: readonly BoardChange[], made: BoardStep | null) {
      queue.apply(changes);
      history = record(history, made);
    },
    undo: () => step(undo),
    redo: () => step(redo),
    words: () => ({
      undo: history.done.at(-1)?.word ?? null,
      redo: history.undone.at(-1)?.word ?? null,
    }),
    shows: () =>
      queue.snapshot().items.map(({ id, at, ...item }) => ({
        id,
        at,
        ...(item.kind === "note" ? { text: item.text } : {}),
      })),
    links: () =>
      queue
        .snapshot()
        .links.map(({ from }) => from)
        .sort(),
  };
}

const BOARD: readonly BoardItem[] = [
  { kind: "node", id: "audience", at: at(0) },
  { kind: "node", id: "color", at: at(300) },
  { kind: "note", id: X, at: at(600), text: "คำแรก" },
  { kind: "note", id: Y, at: at(900), text: "" },
];
const move = (id: string, from: number, to: number) => ({ id, from: at(from), to: at(to) });
const set = (id: string, x: number): BoardChange => ({ do: "set", id, at: at(x) });
const restore = (id: string, x: number, text: string): BoardChange => ({
  do: "restore",
  id,
  at: at(x),
  text,
});
const Z = "0f8fad5b-d9cb-469f-a165-000000000003";

describe("each thing a person does is one step, there and back", () => {
  it.each<[string, string, BoardStep | null, readonly BoardChange[] | null]>([
    [
      "one drag, whatever moved with it",
      "move",
      moved([move("audience", 0, 24), move(X, 600, 624)]),
      null,
    ],
    [
      "tidy up, one press",
      "tidy",
      moved([move("audience", 0, 1200), move("color", 300, 1500)], "tidy"),
      null,
    ],
    [
      "a note added",
      "add",
      added({ id: Z, at: at(48), text: "" }),
      [{ do: "add", id: Z, at: at(48), text: "" }],
    ],
    ["writing, from focus to blur", "write", wrote(X, "คำแรก", "คำที่สอง"), null],
    [
      "notes removed, one press",
      "remove",
      removed([
        { id: X, at: at(600), text: "คำแรก" },
        { id: Y, at: at(900), text: "" },
      ]),
      null,
    ],
  ])("%s", (_name, word, step, first) => {
    const board = openBoard(BOARD);
    const before = board.shows();
    board.act(first ?? step?.forward ?? [], step);
    const after = board.shows();
    expect(after).not.toEqual(before);
    expect(board.words()).toEqual({ undo: word, redo: null });

    board.undo();
    expect(board.shows()).toEqual(before);
    expect(board.words()).toEqual({ undo: null, redo: word });
    board.redo();
    expect(board.shows()).toEqual(after);
    expect(board.words()).toEqual({ undo: word, redo: null });
    board.undo();
    expect(board.shows()).toEqual(before);
  });

  // ORV-372 tech notes section 6, task L4.
  it.each<[string, string, BoardStep | null, readonly string[]]>([
    [
      "a link drawn",
      "link",
      linked({ from: "business-core", to: "logo-mark" }),
      ["audience", "business-core", "positioning"],
    ],
    ["a link removed", "unlink", unlinked(LINKS.slice(0, 1)), ["positioning"]],
    ["links removed, one press", "unlink", unlinked(LINKS), []],
  ])("%s", (_name, word, step, after) => {
    const board = openBoard(BOARD);
    const before = ["audience", "positioning"];
    expect(board.links()).toEqual(before);
    board.act(step?.forward ?? [], step);
    expect(board.links()).toEqual(after);
    expect(board.words()).toEqual({ undo: word, redo: null });
    board.undo();
    expect(board.links()).toEqual(before);
    expect(board.words()).toEqual({ undo: null, redo: word });
    board.redo();
    expect(board.links()).toEqual(after);
  });

  it("does an add again as a `restore`: by then the id is a removed note's", () => {
    const board = openBoard([]);
    board.act([{ do: "add", id: X, at: at(1), text: "" }], added({ id: X, at: at(1), text: "" }));
    expect(board.undo()).toEqual([{ do: "remove", id: X }]);
    expect(board.redo()).toEqual([restore(X, 1, "")]);
  });

  it("brings a removed note back with the place and the text that the page had", () => {
    const tooLong = "ก".repeat(501); // on the page only, so nothing else has it
    const board = openBoard([{ kind: "note", id: X, at: at(1), text: "a" }]);
    board.queue.write(X, tooLong);
    const [held] = board.queue.snapshot().items;
    if (held?.kind !== "note") throw new Error("no note on the board");
    board.act([{ do: "remove", id: X }], removed([held]));
    board.undo();
    expect(board.shows()).toEqual([{ id: X, at: at(1), text: tooLong }]);
  });

  it("takes several steps back in turn, and does them again in turn", () => {
    const board = openBoard(BOARD);
    const seen = [board.shows()];
    for (const step of [
      moved([move("audience", 0, 24)]),
      wrote(X, "คำแรก", "คำที่สอง"),
      removed([{ id: X, at: at(600), text: "คำที่สอง" }]),
      moved([move("audience", 24, 48)]),
    ]) {
      board.act(step?.forward ?? [], step);
      seen.push(board.shows());
    }
    for (const shown of seen.slice(0, -1).reverse()) {
      expect(board.undo()).not.toBeNull();
      expect(board.shows()).toEqual(shown);
    }
    expect(board.undo()).toBeNull();
    for (const shown of seen.slice(1)) {
      expect(board.redo()).not.toBeNull();
      expect(board.shows()).toEqual(shown);
    }
    expect(board.redo()).toBeNull();
  });
});

describe("what makes a step", () => {
  it("is nothing when nothing changed", () => {
    expect(moved([move("audience", 24, 24)])).toBeNull();
    expect(moved([])).toBeNull();
    expect(wrote(X, "a", "a")).toBeNull();
    expect(removed([])).toBeNull();
    expect(unlinked([])).toBeNull();
    const history = record(NO_HISTORY, moved([move("audience", 0, 24)]));
    expect(record(history, null)).toBe(history);
  });

  it("is a move also when one of several stands still, or moves one way only", () => {
    expect(moved([move("audience", 24, 24), move("color", 0, 24)])?.forward).toHaveLength(2);
    expect(moved([{ id: "audience", from: at(0, 0), to: at(0, 24) }])).not.toBeNull();
  });

  it("empties the redo side", () => {
    let history = record(NO_HISTORY, moved([move("audience", 0, 24)]));
    history = undo(history)?.history ?? history;
    expect(redo(history)).not.toBeNull();
    history = record(history, moved([move("color", 0, 24)]));
    expect(redo(history)).toBeNull();
    expect(undo(history)?.changes).toEqual([set("color", 0)]);
  });

  it("is kept for the last 50", () => {
    let history = NO_HISTORY;
    for (let n = 0; n < 51; n += 1) history = record(history, moved([move("audience", n, n + 1)]));
    const places: unknown[] = [];
    for (let n = 0; n < 60; n += 1) {
      const next = undo(history);
      if (!next) break;
      places.push(next.changes);
      history = next.history;
    }
    expect(places).toHaveLength(50);
    expect(places.at(-1)).toEqual([set("audience", 1)]);
  });
});

describe("the arrow keys on one selection are one step until 1 second without a key", () => {
  const nudge = (history: BoardHistory, keyAt: number, from: number, ids = ["audience"]) =>
    record(history, moved(ids.map((id) => move(id, from, from + 24))), keyAt);

  it("joins the keys, each within 1 second of the one before", () => {
    let history = nudge(NO_HISTORY, 5_000, 0);
    history = nudge(history, 5_999, 24);
    history = nudge(history, 6_998, 48);
    expect(history.done).toHaveLength(1);
    expect(undo(history)?.changes).toEqual([set("audience", 0)]);
    expect(redo(undo(history)?.history ?? history)?.changes).toEqual([set("audience", 72)]);

    history = nudge(history, 7_998, 72);
    expect(history.done).toHaveLength(2);
    expect(undo(history)?.changes).toEqual([set("audience", 72)]);
  });

  it("joins a selection of several, in whatever order they are named", () => {
    let history = nudge(NO_HISTORY, 0, 0, ["audience", X]);
    history = nudge(history, 100, 24, [X, "audience"]);
    expect(history.done).toHaveLength(1);
    expect(undo(history)?.changes).toEqual([set("audience", 0), set(X, 0)]);
  });

  it.each<[string, (history: BoardHistory) => BoardHistory]>([
    ["another selection", (history) => nudge(history, 100, 24, ["color"])],
    ["a larger selection", (history) => nudge(history, 100, 24, ["audience", "color"])],
    ["a drag of the same node", (history) => record(history, moved([move("audience", 24, 48)]))],
  ])("does not join %s", (_name, next) => {
    expect(next(nudge(NO_HISTORY, 0, 0)).done).toHaveLength(2);
  });

  it.each([
    ["a smaller selection", ["audience"]],
    ["a selection that shares one card", ["audience", X]],
  ])("does not join %s", (_name, ids) => {
    const history = nudge(NO_HISTORY, 0, 0, ["audience", "color"]);
    expect(nudge(history, 100, 24, ids).done).toHaveLength(2);
  });

  it("does not join a drag, a step in between, or the step before one that was taken back", () => {
    expect(nudge(record(NO_HISTORY, moved([move("audience", 0, 24)])), 0, 24).done).toHaveLength(2);

    let history = nudge(NO_HISTORY, 0, 0);
    history = record(history, wrote(X, "a", "b"));
    expect(nudge(history, 100, 24).done).toHaveLength(3);

    history = undo(history)?.history ?? history;
    history = nudge(history, 100, 24);
    expect(history.done).toHaveLength(2);
    expect(history.undone).toEqual([]);
  });
});

describe("a link that the server refused", () => {
  const lost = (why: LostLink["why"]): LostLink => ({
    id: "audience>logo-mark",
    do: "link",
    why,
    stays: false,
  });

  it.each(["full", "circle"] as const)(
    "`%s`: leaves the history on both sides, and nothing else does",
    (why) => {
      let history = NO_HISTORY;
      for (const step of [
        moved([move("audience", 0, 24)]),
        linked({ from: "audience", to: "logo-mark" }),
        linked({ from: "positioning", to: "logo-mark" }),
        unlinked(LINKS),
      ]) {
        history = record(history, step);
      }
      const after = afterLoss(undo(history)?.history ?? history, lost(why));
      expect(after.done.map(({ word, forward }) => [word, forward])).toEqual([
        ["move", [set("audience", 24)]],
        ["link", [{ do: "link", id: "positioning>logo-mark" }]],
      ]);
      expect(after.undone.map(({ word, forward }) => [word, forward])).toEqual([
        ["unlink", [{ do: "unlink", id: "positioning>logo-mark" }]],
      ]);
    },
  );
});

describe("a note that the server does not have", () => {
  const lost = (id: string, more: Partial<LostNote> = {}): LostNote => ({
    id,
    do: "set",
    why: "gone",
    stays: false,
    ...more,
  });
  const steps = (...made: (BoardStep | null)[]) =>
    made.reduce((history, step) => record(history, step), NO_HISTORY);
  const back = (history: BoardHistory) => undo(history)?.history ?? history;
  const again = (history: BoardHistory) => redo(history)?.history ?? history;

  it("leaves the history with it, on both sides, and nothing else does", () => {
    const history = back(
      steps(
        moved([move("audience", 0, 24), move(X, 0, 24)]),
        wrote(X, "a", "b"),
        moved([move("color", 0, 24)]),
        removed([
          { id: X, at: at(24), text: "b" },
          { id: Y, at: at(0), text: "c" },
        ]),
      ),
    );
    const after = afterLoss(history, lost(X));
    expect(after.done.map(({ word, back }) => [word, back])).toEqual([
      ["move", [set("audience", 0)]],
      ["move", [set("color", 0)]],
    ]);
    expect(after.undone.map(({ word, forward }) => [word, forward])).toEqual([
      ["remove", [{ do: "remove", id: Y }]],
    ]);
  });

  it("changes nothing while the note stays on the board", () => {
    const history = steps(wrote(X, "a", "b"));
    expect(afterLoss(history, lost(X, { stays: true }))).toBe(history);
    expect(afterLoss(history, lost(X, { do: "restore", why: "full", stays: true }))).toBe(history);
  });

  it("leaves the history also when it was new and found no room", () => {
    const history = steps(
      moved([move("color", 0, 24)]),
      added({ id: X, at: at(0), text: "" }),
      moved([move(X, 0, 24)]),
    );
    const after = afterLoss(history, lost(X, { do: "add", why: "full" }));
    expect(after.done.map(({ word }) => word)).toEqual(["move"]);
    expect(after.undone).toEqual([]);
  });

  const full = lost(X, { do: "restore", why: "full" });

  it("can be tried again when undo found no room for it, and the others came back", () => {
    const remove = removed([
      { id: X, at: at(0), text: "" },
      { id: Y, at: at(0), text: "c" },
    ]);
    const after = afterLoss(back(steps(moved([move("color", 0, 24)]), remove)), full);
    expect(undo(after)?.changes).toEqual([restore(X, 0, "")]);
    expect(after.done.map(({ word }) => word)).toEqual(["move", "remove"]);
    expect(redo(after)?.changes).toEqual([{ do: "remove", id: Y }]);

    // There is room now: the step is where it was.
    expect(redo(back(after))?.changes).toEqual([{ do: "remove", id: X }]);
  });

  it("can be tried again also when more was taken back before the answer came", () => {
    let history = steps(
      wrote(Y, "a", "b"),
      moved([move("audience", 0, 24), move(X, 0, 24)]),
      removed([{ id: X, at: at(24), text: "" }]),
    );
    history = back(back(back(history)));
    const after = afterLoss(history, full);
    // For the note the move stands again, and then its removal; for the rest all three are undone.
    expect(after.done.map(({ word, back }) => [word, back])).toEqual([
      ["move", [set(X, 0)]],
      ["remove", [restore(X, 24, "")]],
    ]);
    expect(after.undone.map(({ word, forward }) => [word, forward])).toEqual([
      ["move", [set("audience", 24)]],
      ["write", [{ do: "set", id: Y, text: "b" }]],
    ]);
  });

  it("can be tried again when redo found no room for a note it added", () => {
    let history = steps(
      wrote(Y, "a", "b"),
      added({ id: X, at: at(0), text: "" }),
      moved([move("audience", 0, 24), move(X, 0, 24)]),
    );
    history = again(again(back(back(history))));
    const after = afterLoss(history, full);
    expect(after.done.map(({ word, forward }) => [word, forward])).toEqual([
      ["write", [{ do: "set", id: Y, text: "b" }]],
      ["move", [set("audience", 24)]],
    ]);
    expect(redo(after)?.changes).toEqual([restore(X, 0, "")]);
    expect(redo(again(after))?.changes).toEqual([set(X, 24)]);
  });

  it("is the last removal that is tried again, not an earlier one", () => {
    const history = back(
      steps(
        removed([{ id: X, at: at(0), text: "" }]),
        removed([{ id: X, at: at(24), text: "" }]), // put back between the two, which is no step
      ),
    );
    const after = afterLoss(back(history), full);
    expect(after.undone).toHaveLength(1);
    expect(undo(after)?.changes).toEqual([restore(X, 0, "")]);
  });

  it("is tried again alone when undo brought another one back after it", () => {
    const history = steps(
      removed([{ id: Y, at: at(0), text: "c" }]),
      removed([{ id: X, at: at(0), text: "" }]),
    );
    const after = afterLoss(back(back(history)), full);
    expect(undo(after)?.changes).toEqual([restore(X, 0, "")]);
    expect(after.done).toHaveLength(1);
    expect(redo(after)?.changes).toEqual([{ do: "remove", id: Y }]);
  });

  it("leaves the history when no step brought it back", () => {
    const after = afterLoss(steps(wrote(X, "a", "b"), wrote(Y, "a", "b")), full);
    expect(after.done).toHaveLength(1);
    expect(undo(after)?.changes).toEqual([{ do: "set", id: Y, text: "a" }]);
  });
});
