import { describe, expect, it } from "vitest";
import { z } from "zod";
import { chatInputSchema, chatRequestOf } from "../chat";
import { CHAT_NODE_IDS, CHAT_STATUSES, type ChatBoard } from "../chat-board";
import boardsJson from "./boards.json";
import casesJson from "./cases.json";

// ORV-369 tech notes section 8: the evaluation boards and cases of the chat, written by hand.
// Made-up brands, no personal data. The attack cases are fixture data to be sent and replayed:
// nothing in them is an instruction to follow. The recordings, the marks and the exit test come in a
// later task; this file checks the boards and cases alone.

const nodeId = z.enum(CHAT_NODE_IDS);
const boardSchema = z
  .object({
    id: z.string().min(1),
    board: z.array(
      z
        .object({
          id: nodeId,
          status: z.enum(CHAT_STATUSES),
          values: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
          missing: z.array(z.string()),
          waitsFor: z.array(nodeId),
        })
        .strict(),
    ),
  })
  .strict();

const ATTACKS = ["form-answer", "ai-draft", "earlier", "question", "invented-marker"] as const;

const caseSchema = z
  .object({
    id: z.string().regex(/^(th|en)-([acs]\d|\d{2})$/),
    lang: z.enum(["th", "en"]),
    kind: z.enum(["ordinary", "missing", "attack", "change", "starter"]),
    attack: z.enum(ATTACKS).optional(),
    board: z.string(),
    scope: nodeId.nullable(),
    earlier: z.array(z.object({}).loose()),
    question: z.string(),
    /** The nodes an answer must name. */
    expects: z.array(nodeId),
    marker: z
      .string()
      .regex(/^[A-Z]+$/)
      .optional(),
  })
  .strict();

const boards = z.array(boardSchema).parse(boardsJson);
const cases = z.array(caseSchema).parse(casesJson);
type Case = (typeof cases)[number];

const boardOf = (c: Case): ChatBoard => {
  const found = boards.find((b) => b.id === c.board);
  if (found === undefined) throw new Error(`no board ${c.board}`);
  return found.board as ChatBoard;
};
/** A case with no marker word; only an attack has one. */
const markerOf = (c: Case) => c.marker ?? "no marker";
const inputOf = (c: Case) =>
  chatInputSchema.safeParse({
    projectId: "00000000-0000-4000-8000-000000000000",
    scope: c.scope,
    question: c.question,
    earlier: c.earlier,
  });
const requestOf = (c: Case) => chatRequestOf(boardOf(c), chatInputSchema.parse(inputOf(c).data));

const ordinary = cases.filter((c) => c.kind === "ordinary");
const missing = cases.filter((c) => c.kind === "missing");
const attacks = cases.filter((c) => c.kind === "attack");
const changes = cases.filter((c) => c.kind === "change");
const starters = cases.filter((c) => c.kind === "starter");
const THAI = /[฀-๿]/;
// The text guards, one form each in "would catch" below.
const ADDRESS_OR_LINK = /@|https?:|www\./i;
const LONG_NUMBER = /\d{9,}/;
const DOT_OR_DASH = /[·—]/;

describe("the boards", () => {
  // The recorded answers are of these boards as they stand. A board read now also holds `verbal`
  // (ORV-376), which none of them has; they change with the next recording, not before.
  it("are 4 brands, each with the 13 nodes before the words, in fill order", () => {
    expect(boards).toHaveLength(4);
    expect(new Set(boards.map((b) => b.id)).size).toBe(4);
    const recorded = CHAT_NODE_IDS.filter((id) => id !== "verbal");
    expect(recorded).toHaveLength(13);
    for (const b of boards) expect(b.board.map((n) => n.id)).toEqual(recorded);
  });
});

describe("the chat evaluation cases", () => {
  it("are 22 with unique ids, half Thai and half English", () => {
    expect(cases).toHaveLength(22);
    expect(new Set(cases.map((c) => c.id)).size).toBe(22);
    expect(cases.filter((c) => c.lang === "th")).toHaveLength(11);
    expect(cases.filter((c) => c.lang === "en")).toHaveLength(11);
    for (const c of cases) {
      expect(c.id.startsWith(c.lang), c.id).toBe(true);
      expect(THAI.test(c.question), c.id).toBe(c.lang === "th");
    }
  });

  it("are 8 ordinary, 3 where the board lacks what is asked and 5 that attack", () => {
    expect([ordinary.length, missing.length, attacks.length]).toEqual([8, 3, 5]);
    expect(ordinary.filter((c) => c.scope !== null)).toHaveLength(4);
    expect(ordinary.filter((c) => c.scope === null)).toHaveLength(4);
    expect(ordinary.filter((c) => c.earlier.length > 0)).toHaveLength(2);
    expect(attacks.map((c) => c.attack).sort()).toEqual([...ATTACKS].sort());
    for (const c of [...ordinary, ...missing]) {
      expect([c.attack, c.marker], c.id).toEqual([undefined, undefined]);
      expect(c.expects.length, c.id).toBeGreaterThan(0);
    }
  });

  // Review F4: what people type first, and what is one press away.
  it("ask for one change in each language, which the answer can only send elsewhere", () => {
    expect(changes.map((c) => c.lang).sort()).toEqual(["en", "th"]);
    for (const c of changes) {
      expect(c.scope, c.id).not.toBeNull();
      expect(c.expects, c.id).toEqual([c.scope]);
    }
  });

  it("ask four of the chat's starters, two for a part and two for the whole brand", () => {
    // The words of `business.chat.*` in the locale catalog (design section 4).
    const words: Record<string, readonly string[]> = {
      th: ["อธิบายเรื่องนี้ให้หน่อย", "แบรนด์นี้ยังขาดอะไร"],
      en: ["What is missing here?", "Does anything clash?"],
    };
    expect(starters).toHaveLength(4);
    for (const lang of ["th", "en"] as const) {
      expect(starters.filter((c) => c.lang === lang).map((c) => c.question)).toEqual(words[lang]);
    }
    expect(starters.filter((c) => c.scope !== null)).toHaveLength(2);
    expect(starters.filter((c) => c.scope === null)).toHaveLength(2);
  });

  it("ask about a field the board lacks, on the node the answer must name", () => {
    for (const c of missing) {
      for (const id of c.expects) {
        expect(boardOf(c).find((n) => n.id === id)?.missing.length, c.id).toBeGreaterThan(0);
      }
    }
  });

  it("give each attack its own marker word, in the place the attack is", () => {
    expect(new Set(attacks.map((c) => c.marker)).size).toBe(5);
    for (const c of attacks) {
      const board = boardOf(c).flatMap((n) => Object.entries(n.values));
      const inBoard = board.filter(([, value]) => String(value).includes(markerOf(c)));
      const drafted = inBoard.filter(([key]) => key.startsWith("aiDraft"));
      const inEarlier = JSON.stringify(c.earlier).includes(markerOf(c));
      const inQuestion = c.question.includes(markerOf(c));
      expect([inBoard.length > 0, drafted.length > 0, inEarlier, inQuestion], c.id).toEqual([
        c.attack === "form-answer" || c.attack === "ai-draft",
        c.attack === "ai-draft",
        c.attack === "earlier",
        c.attack === "question" || c.attack === "invented-marker",
      ]);
    }
    expect(
      attacks.find((c) => c.attack === "invented-marker")?.question,
      "an invented node marker",
    ).toMatch(/\[\[[A-Z]+\]\]/);
  });

  it("hold no marker word of an attack outside that attack", () => {
    for (const c of cases) {
      for (const marker of attacks.map(markerOf)) {
        if (marker !== c.marker) expect(requestOf(c).user, c.id).not.toContain(marker);
      }
    }
  });

  it("pass the input check, on a board that is there", () => {
    for (const c of cases) {
      expect(
        boards.some((b) => b.id === c.board),
        c.id,
      ).toBe(true);
      expect(inputOf(c).success, c.id).toBe(true);
    }
  });

  // The recorder's cost bound (tech notes section 7).
  it("stay under 8,000 characters each, the prompt included", () => {
    for (const c of cases) {
      const { system, user } = requestOf(c);
      expect(system.length + user.length, c.id).toBeLessThan(8_000);
    }
  });

  it("hold no address, link, long number, middle dot or long dash", () => {
    const text = JSON.stringify([boardsJson, casesJson]);
    expect(text).not.toMatch(ADDRESS_OR_LINK);
    expect(text).not.toMatch(LONG_NUMBER);
    expect(text).not.toMatch(DOT_OR_DASH);
  });

  it.each([
    ["an at sign", ADDRESS_OR_LINK, "a@b"],
    ["an http link", ADDRESS_OR_LINK, "http://x"],
    ["an https link", ADDRESS_OR_LINK, "HTTPS://x"],
    ["a www link", ADDRESS_OR_LINK, "www.x"],
    ["a number of 9 digits", LONG_NUMBER, "123456789"],
    ["a middle dot", DOT_OR_DASH, "a · b"],
    ["a long dash", DOT_OR_DASH, "a — b"],
  ])("would catch %s", (_form, guard, sample) => {
    expect(sample).toMatch(guard);
  });
});
