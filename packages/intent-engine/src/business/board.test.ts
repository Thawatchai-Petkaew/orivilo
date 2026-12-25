import { describe, expect, it } from "vitest";
import {
  BOARD_CHANGES_MAX,
  BOARD_NODES,
  BOARD_NOTES_MAX,
  BOARD_PICTURE_MAX_SIDE,
  BOARD_PICTURES_MAX,
  BOARD_PICTURES_MAX_BYTES,
  BOARD_PLACE_MAX,
  boardAnswerSchema,
  boardChangeSchema,
  boardItemSchema,
  boardPlaceSchema,
  boardSaveSchema,
  checkBoardChange,
  isBoardNode,
  isPictureId,
  NOTE_MAX_CHARS,
  NOTE_MAX_LETTERS,
  noteFits,
  noteText,
} from "./board";
import { FOUNDATION_NODES } from "./foundation-marks";
import { BUSINESS_NODES } from "./place";

// ORV-382 tech notes sections 2 to 4, task T1; spec rows 1, 4 and 8, decisions B3, B4 and B7.

const PROJECT = "5b7c1a52-0d7e-4f0a-9a57-1f1f6c1f2a10";
const NOTE = "0f8fad5b-d9cb-469f-a165-70867728950e";
const at = { x: 24, y: -48 };

/** One cluster of three UTF-16 units: 500 of them are at both bounds at once. */
const THAI_LETTER = "น้ำ";
/** One cluster of eleven units: 137 of them are far under 500 letters and over 1,500 units. */
const FAMILY = "👨‍👩‍👧‍👦";

const takes = (change: unknown) => boardChangeSchema.safeParse(change).success;

describe("the numbers", () => {
  it("are the ones of B7, section 2 and section 3", () => {
    expect({
      NOTE_MAX_LETTERS,
      NOTE_MAX_CHARS,
      BOARD_NOTES_MAX,
      BOARD_PLACE_MAX,
      BOARD_CHANGES_MAX,
    }).toEqual({
      NOTE_MAX_LETTERS: 500,
      NOTE_MAX_CHARS: 1_500,
      BOARD_NOTES_MAX: 50,
      BOARD_PLACE_MAX: 20_000,
      BOARD_CHANGES_MAX: 40,
    });
  });
});

describe("a reference picture (ORV-383)", () => {
  const picture = {
    kind: "picture",
    id: NOTE,
    at,
    width: 2_048,
    height: 1,
    bytes: 4_194_304,
    addedAt: "2026-12-25T06:17:08.123Z",
  };
  const reads = (more: object) => boardItemSchema.safeParse({ ...picture, ...more }).success;

  it("has the numbers of P5 and of section 2", () => {
    expect([BOARD_PICTURES_MAX, BOARD_PICTURES_MAX_BYTES, BOARD_PICTURE_MAX_SIDE]).toEqual([
      20, 40_000_000, 2_048,
    ]);
  });

  it("is read back with its size and the time it came", () => {
    expect(boardItemSchema.parse(picture)).toEqual(picture);
  });

  it.each([
    ["a node's id", { id: "audience" }],
    ["a place outside the range", { at: { x: 0, y: 20_001 } }],
    ["no width", { width: 0 }],
    ["a width over the most", { width: 2_049 }],
    ["half a pixel", { width: 1.5 }],
    ["no height", { height: 0 }],
    ["a height over the most", { height: 2_049 }],
    ["no byte", { bytes: 0 }],
    ["a byte over the store's cap", { bytes: 4_194_305 }],
    ["half a byte", { bytes: 1.5 }],
    ["a time that is none", { addedAt: "yesterday" }],
    ["a text", { text: "" }],
    ["its key", { storageKey: "w/k" }],
  ])("is not read with %s", (_name, more) => {
    expect(reads(more)).toBe(false);
  });

  it("is restored with a place and no text, and only as a picture", () => {
    const restore = { do: "restore", id: NOTE, at, picture: true };
    expect(boardChangeSchema.parse(restore)).toEqual(restore);
    for (const more of [{ text: "" }, { picture: false }, { at: undefined }, { id: "audience" }]) {
      expect(takes({ ...restore, ...more }), JSON.stringify(more)).toBe(false);
    }
    expect(takes({ do: "restore", id: NOTE, at })).toBe(false);
    expect(takes({ do: "add", id: NOTE, at, picture: true })).toBe(false);
  });

  it("comes in with a place in the board's range and an id of its own form", () => {
    expect(boardPlaceSchema.safeParse({ x: 20_000, y: -20_000 }).success).toBe(true);
    expect(boardPlaceSchema.safeParse({ x: 20_001, y: 0 }).success).toBe(false);
    expect(isPictureId(NOTE)).toBe(true);
    expect([NOTE.toUpperCase(), "audience", `${NOTE}\n`].some((id) => isPictureId(id))).toBe(false);
  });
});

describe("BOARD_NODES", () => {
  it("is the business nodes and the foundation nodes, each once", () => {
    expect(BOARD_NODES).toEqual([...BUSINESS_NODES, ...FOUNDATION_NODES]);
    expect(new Set(BOARD_NODES).size).toBe(BOARD_NODES.length);
  });

  it("holds no id that a save would not take for a node's", () => {
    for (const id of BOARD_NODES) {
      const save = { projectId: PROJECT, changes: [{ do: "keep", id, at }] };
      expect(boardSaveSchema.safeParse(save).success, id).toBe(true);
      expect(takes({ do: "keep", id, at }), id).toBe(true);
    }
  });

  it("knows its own nodes and no other id", () => {
    expect(BOARD_NODES.every((id) => isBoardNode(id))).toBe(true);
    expect(["guidebook", "toString", "", NOTE].some((id) => isBoardNode(id))).toBe(false);
  });
});

describe("noteText", () => {
  it("turns a tab into a space and drops every other control character but a line break", () => {
    expect(noteText("ชื่อ\tราคา")).toBe("ชื่อ ราคา");
    expect(noteText("a\u0000b\u0007c\u001bd\u007fe\u0085f\u000bg\u000ch")).toBe("abcdefgh");
    expect(noteText("one\ntwo")).toBe("one\ntwo");
  });

  it("writes every line break one way, so no two words run together", () => {
    expect(noteText("one\r\ntwo\rthree\n\nfour")).toBe("one\ntwo\nthree\n\nfour");
  });

  it("trims nothing, and leaves joined letters whole", () => {
    expect(noteText("  a \n")).toBe("  a \n");
    expect(noteText(`${FAMILY} ${THAI_LETTER}`)).toBe(`${FAMILY} ${THAI_LETTER}`);
  });

  it("cleans a text once: again changes nothing", () => {
    const once = noteText("\r\u0000\n\ta\r\r\nb");
    expect(noteText(once)).toBe(once);
  });
});

describe("noteFits", () => {
  it("counts letters as a reader does, up to 500", () => {
    expect(noteFits("")).toBe(true);
    expect(noteFits(THAI_LETTER.repeat(500))).toBe(true);
    expect(noteFits("a".repeat(500))).toBe(true);
    expect(noteFits("a".repeat(501))).toBe(false);
  });

  it("stops at 1,500 units, though the letters are few", () => {
    expect(THAI_LETTER.repeat(500)).toHaveLength(1_500);
    expect(noteFits(`${FAMILY.repeat(136)}abcd`)).toBe(true);
    expect(`${FAMILY.repeat(136)}abcd`).toHaveLength(1_500);
    expect(noteFits(`${FAMILY.repeat(136)}abcde`)).toBe(false);
  });
});

describe("boardSaveSchema, step 1: the list", () => {
  const save = (changes: unknown, more: object = {}) =>
    boardSaveSchema.safeParse({ projectId: PROJECT, changes, ...more }).success;
  const note = (n: number) => `0f8fad5b-d9cb-469f-a165-${String(n).padStart(12, "0")}`;
  const many = (count: number) =>
    Array.from({ length: count }, (_, n) => ({ do: "remove", id: note(n) }));

  it("takes 1 to 40 changes", () => {
    expect([0, 1, 40, 41].map((count) => save(many(count)))).toEqual([false, true, true, false]);
  });

  it("takes a project and a list, and nothing else", () => {
    expect(save(many(1), { workspaceId: "w" })).toBe(false);
    expect(save(undefined)).toBe(false);
    expect(save({ 0: many(1)[0] })).toBe(false);
    for (const projectId of [undefined, "", "5b7c1a52", `x${PROJECT}`, `${PROJECT}\n`, 7]) {
      expect(save(many(1), { projectId }), String(projectId)).toBe(false);
    }
    // In either case, as every other project id that the app takes from a page.
    expect(save(many(1), { projectId: PROJECT.toUpperCase() })).toBe(true);
  });

  it("asks each change for a `do` and an `id`", () => {
    expect(save([{ id: NOTE }])).toBe(false);
    expect(save([{ do: 1, id: NOTE }])).toBe(false);
    expect(save([{ do: "remove" }])).toBe(false);
    expect(save(["remove"])).toBe(false);
  });

  it.each([
    ["a node", "logo-mark", true],
    ["a node this app does not know", "guidebook", true],
    ["a node of 40 letters", "a".repeat(40), true],
    ["41 letters", "a".repeat(41), false],
    ["an empty id", "", false],
    ["a capital", "Audience", false],
    ["a digit", "book2", false],
    ["a hyphen first", "-book", false],
    ["a line break after a node", "audience\n", false],
    ["a note", NOTE, true],
    ["a note in capitals", NOTE.toUpperCase(), false],
    ["a UUID of another version", "0f8fad5b-d9cb-169f-a165-70867728950e", false],
    ["a UUID of another variant", "0f8fad5b-d9cb-469f-c165-70867728950e", false],
    ["a line break after a note", `${NOTE}\n`, false],
    ["something before a note", `x${NOTE}`, false],
    ["two ids in one", `audience>${NOTE}`, false],
  ])("an id in one of two forms: %s", (_name, id, expected) => {
    expect(save([{ do: "remove", id }])).toBe(expected);
  });

  it("takes each id once", () => {
    expect(
      save([
        { do: "remove", id: NOTE },
        { do: "restore", id: NOTE, at, text: "" },
      ]),
    ).toBe(false);
  });

  it("does not look into a change, and hands it on as it came (B4)", () => {
    const changes = [
      { do: "set", id: "audience", at: { x: 1e9, y: 0 } },
      { do: "fly", id: NOTE, text: "a".repeat(9_000), more: true },
    ];
    expect(boardSaveSchema.parse({ projectId: PROJECT, changes }).changes).toEqual(changes);
  });
});

describe("boardChangeSchema, step 2: one change against its row of the table", () => {
  it.each([
    ["set a node", { do: "set", id: "audience", at }],
    ["set a note's place", { do: "set", id: NOTE, at }],
    ["set a note's text", { do: "set", id: NOTE, text: "a" }],
    ["set both", { do: "set", id: NOTE, at, text: "" }],
    ["keep", { do: "keep", id: "audience", at }],
    ["add", { do: "add", id: NOTE, at, text: "" }],
    ["remove", { do: "remove", id: NOTE }],
    ["restore", { do: "restore", id: NOTE, at, text: "a" }],
  ])("takes %s, and no other field with it", (_name, change) => {
    expect(boardChangeSchema.parse(change)).toEqual(change);
    expect(takes({ ...change, more: 1 })).toBe(false);
  });

  it.each([
    ["a node set with no place", { do: "set", id: "audience" }],
    ["a node set with a text", { do: "set", id: "audience", at, text: "a" }],
    ["a note set with nothing", { do: "set", id: NOTE }],
    ["keep with no place", { do: "keep", id: "audience" }],
    ["keep with a text", { do: "keep", id: "audience", at, text: "a" }],
    ["keep of a note", { do: "keep", id: NOTE, at }],
    ["add with no place", { do: "add", id: NOTE, text: "" }],
    ["add with no text", { do: "add", id: NOTE, at }],
    ["add of a node", { do: "add", id: "audience", at, text: "" }],
    ["remove with a place", { do: "remove", id: NOTE, at }],
    ["remove of a node", { do: "remove", id: "audience" }],
    ["restore with no place", { do: "restore", id: NOTE, text: "" }],
    ["restore with no text", { do: "restore", id: NOTE, at }],
    ["restore of a node", { do: "restore", id: "audience", at, text: "" }],
    ["a `do` that is not in the table", { do: "move", id: NOTE, at }],
    ["a node this app does not know, set", { do: "set", id: "guidebook", at }],
    ["a node this app does not know, kept", { do: "keep", id: "guidebook", at }],
    ["an id in neither form", { do: "remove", id: "A" }],
  ])("refuses %s", (_name, change) => {
    expect(takes(change)).toBe(false);
  });

  it("holds a place inside the range, in whole pixels", () => {
    const moved = (x: unknown, y: unknown, more: object = {}) =>
      takes({ do: "set", id: "audience", at: { x, y, ...more } });
    expect(moved(20_000, -20_000)).toBe(true);
    expect(moved(-20_000, 20_000)).toBe(true);
    for (const n of [20_001, -20_001, 0.5, "1", null, undefined]) {
      expect(moved(n, 0), `x ${String(n)}`).toBe(false);
      expect(moved(0, n), `y ${String(n)}`).toBe(false);
    }
    expect(moved(0, 0, { z: 0 })).toBe(false);
  });

  it("cleans the text first and counts it after", () => {
    const padded = `a\tb${"\u0000".repeat(600)}`;
    for (const change of [
      { do: "set", id: NOTE },
      { do: "add", id: NOTE, at },
      { do: "restore", id: NOTE, at },
    ]) {
      expect(boardChangeSchema.parse({ ...change, text: padded })).toEqual({
        ...change,
        text: "a b",
      });
      expect(takes({ ...change, text: "a".repeat(500) })).toBe(true);
      expect(takes({ ...change, text: "a".repeat(501) })).toBe(false);
      expect(takes({ ...change, text: FAMILY.repeat(137) })).toBe(false);
      expect(takes({ ...change, text: null })).toBe(false);
    }
  });
});

describe("checkBoardChange: why a change is refused alone", () => {
  const why = (change: { do: string; id: string; [key: string]: unknown }) => {
    const checked = checkBoardChange(change);
    return checked.ok ? null : checked.why;
  };

  it("gives the checked change", () => {
    expect(checkBoardChange({ do: "add", id: NOTE, at, text: "a\tb" })).toEqual({
      ok: true,
      change: { do: "add", id: NOTE, at, text: "a b" },
    });
  });

  it("calls a node this app does not know `unknown`, whatever else is wrong with it", () => {
    expect(why({ do: "set", id: "guidebook", at })).toBe("unknown");
    expect(why({ do: "keep", id: "guidebook", at: { x: 1e9, y: 0 } })).toBe("unknown");
    expect(why({ do: "remove", id: "guidebook" })).toBe("unknown");
  });

  it("calls everything else `invalid`", () => {
    expect(why({ do: "set", id: "audience", at: { x: 1e9, y: 0 } })).toBe("invalid");
    expect(why({ do: "remove", id: "audience" })).toBe("invalid");
    expect(why({ do: "set", id: NOTE, text: "a".repeat(501) })).toBe("invalid");
    expect(why({ do: "fly", id: NOTE })).toBe("invalid");
  });
});

describe("boardItemSchema: a row read back", () => {
  const reads = (item: unknown) => boardItemSchema.safeParse(item).success;

  it("reads the place of a node, and a note", () => {
    expect(reads({ kind: "node", id: "audience", at })).toBe(true);
    expect(reads({ kind: "note", id: NOTE, at, text: "" })).toBe(true);
  });

  it.each([
    ["a node with a text", { kind: "node", id: "audience", at, text: "a" }],
    ["a node this app does not know", { kind: "node", id: "guidebook", at }],
    ["a node outside the range", { kind: "node", id: "audience", at: { x: 20_001, y: 0 } }],
    ["a node with a note's id", { kind: "node", id: NOTE, at }],
    ["a note with no text", { kind: "note", id: NOTE, at }],
    ["a note outside the range", { kind: "note", id: NOTE, at: { x: 0, y: -20_001 }, text: "" }],
    ["a note with a node's id", { kind: "note", id: "audience", at, text: "" }],
    ["a note with one key more", { kind: "note", id: NOTE, at, text: "", removedAt: null }],
    ["another kind", { kind: "link", id: NOTE, at }],
  ])("refuses %s", (_name, item) => {
    expect(reads(item)).toBe(false);
  });

  it("holds a stored text to its units alone: a newer Unicode never makes a note vanish", () => {
    const note = (text: string) => ({ kind: "note", id: NOTE, at, text });
    expect(reads(note("a".repeat(1_500)))).toBe(true);
    expect(reads(note("a".repeat(1_501)))).toBe(false);
  });
});

describe("boardAnswerSchema: what the page reads back", () => {
  it("takes the four reasons as they are, and reads one it does not know as `invalid`", () => {
    const read = (why: string) =>
      boardAnswerSchema.parse({ refused: [{ id: NOTE, why }] }).refused[0]?.why;
    const known = ["gone", "full", "unknown", "invalid"];
    expect(known.map(read)).toEqual(known);
    expect(read("late")).toBe("invalid");
    expect(boardAnswerSchema.safeParse({}).success).toBe(false);
    expect(boardAnswerSchema.safeParse({ refused: [{ why: "gone" }] }).success).toBe(false);
  });

  it("reads the answer of a later release, which may hold more", () => {
    expect(boardAnswerSchema.parse({ refused: [], links: [] })).toEqual({ refused: [] });
  });
});
