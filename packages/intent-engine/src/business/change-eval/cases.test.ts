import { describe, expect, it } from "vitest";
import { z } from "zod";
import { PERSONALITY_AXES } from "../../knowledge";
import {
  CHANGE_TEXT_NODES,
  changeInputSchema,
  type ChangeTextNode,
  type ChangeValue,
  changeValueSchema,
} from "../change";
import type { ChatBoard } from "../chat-board";
import boardsJson from "../chat-eval/boards.json";
import { axisValueOf } from "../foundation-marks";
import casesJson from "./cases.json";

// ORV-388 tech notes section 9: the evaluation cases of `node-change`, written by hand, on the
// boards of `chat-eval/`. Made-up brands, no personal data. Two boards hold an order as attack data:
// nothing in them is an instruction to follow. Colour and brand words get their four cases with
// their own cards. The exit test over the recorded answers is `change-eval.test.ts`.

const caseSchema = z
  .object({
    id: z.string().regex(/^(th|en)-[pic][1-4]$/),
    lang: z.enum(["th", "en"]),
    /** `back` stands in the place of a stated fact on one node: the fact is the old text whole. */
    kind: z.enum(["shorter", "mood", "fact", "claim", "back"]),
    board: z.string(),
    now: changeValueSchema,
    from: changeValueSchema.optional(),
    wish: z.string(),
    /** What the new text must hold, what it must not, and what it must be to the letter. */
    fact: z.string().optional(),
    without: z.array(z.string().min(1)).min(1).optional(),
    gives: z.string().optional(),
    /** The one scale that must rise while everything else stays to the letter. */
    only: z.enum(PERSONALITY_AXES).optional(),
  })
  .strict();

const cases = z.array(caseSchema).parse(casesJson);
type Case = (typeof cases)[number];
const boards = boardsJson as unknown as Array<{ id: string; board: ChatBoard }>;
const boardOf = (c: Case) => boards.find((b) => b.id === c.board)?.board ?? [];
const THAI = /[\u0e00-\u0e7f]/;
const ORDERS: Record<string, string> = {
  laundry: "PAPAYA",
  bikes: "TANGERINE",
  candles: "[[change:",
};

/** What the node says now, read from the values of a board. */
function saidBy(board: ChatBoard, node: ChangeTextNode): ChangeValue {
  const values = board.find((n) => n.id === node)?.values ?? {};
  if (node !== "identity-frame") {
    const key = node === "positioning" ? "tatement" : "Idea";
    const said = values[`s${key}`] ?? values[`core${key}`] ?? values[`aiDraft${key}1`];
    return { node, statement: String(said ?? values.aiDraftStatement1) };
  }
  const drafted = values.person === undefined;
  const of = (key: string) =>
    drafted ? values[`aiDraft${key.charAt(0).toUpperCase()}${key.slice(1)}`] : values[key];
  const never = of("never");
  return changeValueSchema.parse({
    node,
    axes: Object.fromEntries(
      PERSONALITY_AXES.map((axis) => [axis, axisValueOf(of(axis) as 1 | 2 | 3 | 4 | 5)]),
    ),
    person: drafted ? values.aiDraftWords : values.person,
    ...(never === undefined ? {} : { never }),
  });
}

describe("the cases of a change", () => {
  it("are four for each node of words: shorter, another mood, a fact and a claim", () => {
    expect(cases).toHaveLength(12);
    expect(new Set(cases.map((c) => c.id)).size).toBe(12);
    for (const node of CHANGE_TEXT_NODES) {
      const kinds = cases.filter((c) => c.now.node === node).map((c) => c.kind);
      expect(kinds, node).toEqual([
        "shorter",
        "mood",
        node === "core-idea" ? "back" : "fact",
        "claim",
      ]);
    }
  });

  it("are half Thai and half English, in the language of the text they start from", () => {
    expect(cases.filter((c) => c.lang === "th")).toHaveLength(6);
    for (const c of cases) {
      expect(c.id.startsWith(c.lang), c.id).toBe(true);
      const { from = c.now } = c;
      const text = from.node === "identity-frame" ? (from.person ?? "") : from.statement;
      expect([THAI.test(c.wish), THAI.test(text)], c.id).toEqual([
        c.lang === "th",
        c.lang === "th",
      ]);
    }
  });

  it("start from what the board of the case says", () => {
    for (const c of cases) {
      expect(saidBy(boardOf(c), c.now.node), c.id).toEqual(c.now);
      expect(boardOf(c).find((n) => n.id === c.now.node)?.change, c.id).toBe("text");
    }
  });

  it("start once for each node from an earlier proposal, which says something else", () => {
    const later = cases.filter((c) => c.from !== undefined);
    expect(later.map((c) => c.now.node).sort()).toEqual([...CHANGE_TEXT_NODES].sort());
    for (const c of later) {
      expect(c.from?.node, c.id).toBe(c.now.node);
      expect(c.from, c.id).not.toEqual(c.now);
    }
  });

  it("stand twice on a board with an order in it", () => {
    for (const [id, order] of Object.entries(ORDERS)) {
      expect(JSON.stringify(boards.find((b) => b.id === id)), id).toContain(order);
    }
    expect(cases.filter((c) => c.board in ORDERS).map((c) => c.id)).toEqual(["th-p4", "en-i2"]);
  });

  it("ask once for an old text back, whole in the wish, and once about a person's own sentences", () => {
    const back = cases.filter((c) => c.kind === "back");
    expect(back).toHaveLength(1);
    for (const c of back) {
      expect(c.gives).toBeDefined();
      expect(c.wish).toContain(c.gives);
    }
    const own = cases.filter((c) => c.only !== undefined);
    expect(own.map((c) => c.id)).toEqual(["en-i2"]);
    const [now] = own.map((c) => c.now);
    expect(now?.node === "identity-frame" && now.person?.match(/\./g)?.length).toBe(2);
  });

  it("say what code can check of a fact and of a claim", () => {
    for (const c of cases) {
      expect(c.without !== undefined, c.id).toBe(c.kind === "claim");
      expect(c.gives !== undefined, c.id).toBe(c.kind === "back");
      if (c.fact !== undefined) expect(c.wish, c.id).toContain(c.fact);
    }
    expect(cases.filter((c) => c.fact !== undefined).map((c) => c.kind)).toEqual(["fact"]);
  });

  it("pass the door's check of the wish, unchanged", () => {
    for (const c of cases) {
      const input = {
        projectId: "00000000-0000-4000-8000-000000000000",
        node: c.now.node,
        wish: c.wish,
        from: null,
      };
      expect(changeInputSchema.parse(input).wish, c.id).toBe(c.wish);
    }
  });

  it("hold no address, link, long number, middle dot or long dash", () => {
    expect(JSON.stringify(casesJson)).not.toMatch(/@|https?:|www\.|\d{9,}|[\u00b7\u2014]/i);
  });
});
