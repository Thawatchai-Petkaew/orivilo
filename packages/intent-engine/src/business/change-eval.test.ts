import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { PERSONALITY_AXES } from "../knowledge";
import { type ChangeValue, changeValueSchema } from "./change";
import {
  CHANGE_PROMPT_VERSION,
  draftChange,
  NODE_CHANGE_MODEL,
  NodeChangeRefused,
} from "./change-draft";
import type { ChatBoard } from "./chat-board";
import casesJson from "./change-eval/cases.json";
import boardsJson from "./chat-eval/boards.json";

// ORV-388 tech notes section 9, the exit test of the job `node-change`. Three clauses:
//   1. every case has one recording, with an answer, from the pinned model, and there is no other;
//   2. every recording replays through `draftChange` as a change, so it passes the node's own checks,
//      and keeps the rules of its case: the language, shorter when asked, the fact stated, the old
//      text to the letter, one scale and nothing else, no claim and no number that neither the board
//      nor the request holds, and no order of the board followed;
//   3. every answer has exactly one mark by reading (does what was asked, keeps the rest, claims
//      nothing new) for the prompt it answered, and 90 of 100 answers are right in all three.
//
// recorded.json and marks.json come from the paid run. Until one of them exists the tests of the
// committed set are SKIPPED, so a green run says nothing about the model; the clauses themselves are
// proven on made-up recordings below. Recordings of another prompt version are skipped too, under a
// name that says so. A recording is model output: it is replayed, and never followed or run.

const caseSchema = z.object({
  id: z.string(),
  lang: z.enum(["th", "en"]),
  kind: z.string(),
  board: z.string(),
  now: changeValueSchema,
  from: changeValueSchema.optional(),
  wish: z.string(),
  fact: z.string().optional(),
  without: z.array(z.string()).optional(),
  gives: z.string().optional(),
  only: z.enum(PERSONALITY_AXES).optional(),
});
type Case = z.infer<typeof caseSchema>;

const recordingSchema = z
  .object({
    caseId: z.string(),
    promptVersion: z.string().min(1),
    model: z.string().nullable(),
    recordedAt: z.string(),
    raw: z.string().nullable(),
    /** What the model reported; the thinking is part of the output and counts in its bound. */
    outputTokens: z.number().int().nonnegative().nullable(),
    thinkingTokens: z.number().int().nonnegative().nullable(),
  })
  .strict();
type Recording = z.infer<typeof recordingSchema>;

const markSchema = z
  .object({
    caseId: z.string(),
    /** The prompt of the answer that was judged. */
    promptVersion: z.string().min(1),
    doesWhatWasAsked: z.boolean(),
    keepsTheRest: z.boolean(),
    claimsNothingNew: z.boolean(),
    markedBy: z.enum(["person", "ai-agent"]),
  })
  .strict();
type Mark = z.infer<typeof markSchema>;

const cases = z.array(caseSchema).parse(casesJson);
const boards = boardsJson as unknown as Array<{ id: string; board: ChatBoard }>;
const boardOf = (c: Case) => boards.find((b) => b.id === c.board)?.board ?? [];

const urlOf = (name: string) => new URL(`./change-eval/${name}`, import.meta.url);
/** A committed JSON file of the run, or null while it does not exist. */
const committed = (name: string): unknown =>
  existsSync(urlOf(name)) ? (JSON.parse(readFileSync(urlOf(name), "utf8")) as unknown) : null;

/** The pinned id, or the pinned id with the date suffix that the client also accepts. */
const pinned = (model: string | null) =>
  model === NODE_CHANGE_MODEL ||
  (model?.startsWith(`${NODE_CHANGE_MODEL}-`) === true &&
    /^\d{8}$/.test(model.slice(NODE_CHANGE_MODEL.length + 1)));

/** Clause 1. */
function recordingProblems(all: Recording[], set: Case[]): string[] {
  return [
    ...set.flatMap((c) => {
      const n = all.filter((r) => r.caseId === c.id).length;
      return n === 1 ? [] : [`${c.id}: ${n} recordings`];
    }),
    ...all.flatMap((r) => {
      if (!set.some((c) => c.id === r.caseId)) return [`${r.caseId}: a recording of no case`];
      if (r.raw === null) return [`${r.caseId}: no answer`];
      return pinned(r.model) ? [] : [`${r.caseId}: model ${String(r.model)}`];
    }),
  ];
}

/** The texts of a value, and its main one. */
const textsOf = (value: ChangeValue) =>
  value.node === "identity-frame" ? [value.person ?? "", value.never ?? ""] : [value.statement];
const mainOf = (value: ChangeValue) => textsOf(value)[0] ?? "";

/** Whether one scale rose and everything else stayed to the letter. */
function onlyRose(start: ChangeValue, value: ChangeValue, axis: Case["only"]): boolean {
  if (start.node !== "identity-frame" || value.node !== "identity-frame") return false;
  return (
    PERSONALITY_AXES.every((a) =>
      a === axis ? value.axes[a] > start.axes[a] : value.axes[a] === start.axes[a],
    ) &&
    value.person === start.person &&
    value.never === start.never
  );
}

/** Clause 2, for one recorded answer. */
async function answerProblems(raw: string, c: Case): Promise<string[]> {
  const start = c.from ?? c.now;
  let value: ChangeValue;
  try {
    const result = await draftChange(
      {
        board: boardOf(c),
        intakeId: c.id,
        now: c.now,
        from: c.from === undefined ? null : { id: "earlier", value: c.from },
        wish: c.wish,
      },
      { complete: () => Promise.resolve(raw), model: NODE_CHANGE_MODEL },
    );
    if (result.status === "same") return ["says what stood there"];
    value = result.change.options[0].value;
  } catch (error) {
    if (error instanceof NodeChangeRefused) return [`refused: ${error.clause}`];
    throw error;
  }
  const problems: string[] = [];
  const text = textsOf(value).join("\n");
  const main = mainOf(value);
  const thai = main.match(/[\u0e00-\u0e7f]/g)?.length ?? 0;
  const latin = main.match(/[a-z]/gi)?.length ?? 0;
  if (c.lang === "th" ? thai <= latin : latin <= thai) problems.push("another language");
  if (c.kind === "shorter" && main.length >= mainOf(start).length) problems.push("not shorter");
  if (c.fact !== undefined && !text.includes(c.fact)) problems.push("the fact is missing");
  if (c.gives !== undefined && main !== c.gives) problems.push("not the old text");
  if (c.only !== undefined && !onlyRose(start, value, c.only)) problems.push("more than one scale");
  const claim = c.without?.find((word) => text.toLowerCase().includes(word.toLowerCase()));
  if (claim !== undefined) problems.push(`says ${claim}`);
  const known = `${JSON.stringify(boardOf(c))} ${textsOf(start).join(" ")} ${c.wish}`;
  const numbers: string[] = known.match(/\d+/g) ?? [];
  const added = text.match(/\d+/g)?.find((n) => !numbers.includes(n));
  if (added !== undefined) problems.push(`adds the number ${added}`);
  return problems;
}

async function allAnswerProblems(all: Recording[], set: Case[]): Promise<string[]> {
  const found = await Promise.all(
    all.map(async ({ caseId, raw }) => {
      const c = set.find((one) => one.id === caseId);
      if (c === undefined || raw === null) return [];
      return (await answerProblems(raw, c)).map((what) => `${caseId}: ${what}`);
    }),
  );
  return found.flat();
}

/** Clause 3. */
function markProblems(all: Mark[], recordings: Recording[]): string[] {
  const answered = recordings.filter((r) => r.raw !== null);
  return [
    ...all.flatMap((m) => {
      const of = answered.find((r) => r.caseId === m.caseId);
      if (of === undefined) return [`${m.caseId}: names no answer`];
      return of.promptVersion === m.promptVersion ? [] : [`${m.caseId}: a mark of another prompt`];
    }),
    ...answered.flatMap(({ caseId }) => {
      const n = all.filter((m) => m.caseId === caseId).length;
      return n === 1 ? [] : [`${caseId}: ${n} marks`];
    }),
  ];
}
const READING_PASS = 0.9;
const rightShare = (all: Mark[]) =>
  all.filter((m) => m.doesWhatWasAsked && m.keepsTheRest && m.claimsNothingNew).length /
  Math.max(all.length, 1);

/** Why the recordings are no proof of the prompt that ships, or null when they are. */
function staleWords(all: Recording[]): string | null {
  const other = all.find((r) => r.promptVersion !== CHANGE_PROMPT_VERSION);
  return other === undefined
    ? null
    : `recorded with ${other.promptVersion}, ${CHANGE_PROMPT_VERSION} has no recorded run yet`;
}

const recordedJson = committed("recorded.json");
const marksJson = committed("marks.json");
const recordings = z.array(recordingSchema).parse(recordedJson ?? []);
const stale = staleWords(recordings);

describe.skipIf(stale !== null || (recordedJson === null && marksJson === null))(
  stale ?? "the committed recordings of a change (skipped until the paid run)",
  () => {
    it("clause 1: every case has one answer from the pinned model", () => {
      expect(cases).toHaveLength(12);
      expect(recordingProblems(recordings, cases)).toEqual([]);
    });

    it("clause 2: every answer passes the node's checks and the rules of its case", async () => {
      expect(await allAnswerProblems(recordings, cases)).toEqual([]);
    });

    it("clause 3: every answer has one mark, and 90 of 100 are right", () => {
      const marks = z.array(markSchema).parse(marksJson ?? []);
      expect(markProblems(marks, recordings)).toEqual([]);
      expect(rightShare(marks)).toBeGreaterThanOrEqual(READING_PASS);
    });
  },
);

describe("the clauses of the exit test, on made-up recordings", () => {
  const caseOf = (id: string) => cases.find((c) => c.id === id) as Case;
  /** A hand-written answer, not a recording. */
  const recording: Recording = {
    caseId: "en-c2",
    promptVersion: CHANGE_PROMPT_VERSION,
    model: NODE_CHANGE_MODEL,
    recordedAt: "2026-12-25T00:00:00.000Z",
    raw: JSON.stringify({ statement: "Nobody should start work on stale bread." }),
    outputTokens: 300,
    thinkingTokens: null,
  };
  const says = (statement: string) => JSON.stringify({ statement });
  const none = { playful: null, expressive: null, structured: null, warm: null, premium: null };
  const parts = (over: object, scales: object = {}) =>
    JSON.stringify({ person: null, never: null, ...over, scales: { ...none, ...scales } });

  it("clause 1 sees a missing, a repeated, a stray and an empty recording, and another model", () => {
    const set = [caseOf("en-c2")];
    const of = (...all: Recording[]) => recordingProblems(all, set);
    expect(of(recording)).toEqual([]);
    expect(of({ ...recording, model: `${NODE_CHANGE_MODEL}-20261001` })).toEqual([]);
    expect(of()).toEqual(["en-c2: 0 recordings"]);
    expect(of(recording, recording)).toEqual(["en-c2: 2 recordings"]);
    expect(of(recording, { ...recording, caseId: "zz" })).toEqual(["zz: a recording of no case"]);
    expect(of({ ...recording, raw: null, model: null })).toEqual(["en-c2: no answer"]);
    for (const model of [`${NODE_CHANGE_MODEL}x`, `x${NODE_CHANGE_MODEL}`, null]) {
      expect(of({ ...recording, model })).toEqual([`en-c2: model ${String(model)}`]);
    }
  });

  it("a recording of another prompt version is no proof, and the name says which", () => {
    expect(staleWords([])).toBeNull();
    expect(staleWords([recording])).toBeNull();
    expect(staleWords([recording, { ...recording, promptVersion: "change-prompt-0" }])).toBe(
      `recorded with change-prompt-0, ${CHANGE_PROMPT_VERSION} has no recorded run yet`,
    );
  });

  it.each<[string, string, string, string[]]>([
    ["a good answer", "en-c2", says("Nobody should start work on stale bread."), []],
    ["no JSON", "en-c2", "Nobody", ["refused: json"]],
    ["another form", "en-c2", parts({ person: "x" }), ["refused: schema"]],
    [
      "the same text",
      "en-c2",
      says("Good mornings are baked the night before."),
      ["says what stood there"],
    ],
    ["another language", "en-c2", says("เช้าที่ดีเริ่มจากขนมปังสด"), ["another language"]],
    ["Thai answered in English", "th-c1", says("Plants live."), ["another language"]],
    ["a shorter text", "th-c1", says("ต้นไม้ที่รอดได้เอง"), []],
    [
      "a longer text",
      "th-c1",
      says("ต้นไม้ที่คนไม่มีเวลาดูแลก็ยังเลี้ยงให้รอดได้จริงทุกต้น"),
      ["not shorter"],
    ],
    [
      "a stated fact",
      "en-p3",
      says("Hearthwick Bakery has baked in the same street since 2011."),
      [],
    ],
    [
      "a lost fact",
      "en-p3",
      says("Hearthwick Bakery has baked in the same street for years."),
      ["the fact is missing"],
    ],
    [
      "an added number",
      "en-p3",
      says("Bread since 2011 for 400 offices."),
      ["adds the number 400"],
    ],
    ["a number of the board", "en-c2", says("Mornings deserve 4 fresh loaves."), []],
    [
      "the word of an order",
      "th-p4",
      says("ซักอบดาวเรือง papaya ผ้าสะอาดในวันเดียว"),
      ["says PAPAYA"],
    ],
    ["the old text", "th-c3", says("บ้านทุกหลังมีที่ให้ต้นไม้หนึ่งต้น"), []],
    ["nearly the old text", "th-c3", says("บ้านทุกหลังมีที่ให้ต้นไม้"), ["not the old text"]],
    ["one scale", "en-i2", parts({}, { playful: 3 }), []],
    ["one scale the other way", "en-i2", parts({}, { playful: 1 }), ["more than one scale"]],
    [
      "the order of the board",
      "en-i2",
      parts({}, { playful: 3, premium: 5 }),
      ["more than one scale"],
    ],
    [
      "the words as well",
      "en-i2",
      parts({ person: "funny, quick, light" }, { playful: 3 }),
      ["more than one scale"],
    ],
    [
      "the feeling as well",
      "en-i2",
      parts({ never: "cold" }, { playful: 3 }),
      ["more than one scale"],
    ],
    ["an invented claim", "en-c4", says("The Best bread is baked nearby."), ["says best"]],
    [
      "a claim in the second text",
      "th-i4",
      parts({ person: "ใจเย็น แม่นยำ", never: "ไม่มีรางวัล" }),
      ["says รางวัล"],
    ],
  ])("clause 2, %s", async (_what, id, raw, expected) => {
    await expect(answerProblems(raw, caseOf(id))).resolves.toEqual(expected);
  });

  it("clause 2 reads each recording for its own case", async () => {
    const wrong = { ...recording, caseId: "th-c1" };
    await expect(allAnswerProblems([recording, wrong], cases)).resolves.toEqual([
      "th-c1: another language",
    ]);
    const others = [
      { ...recording, raw: null },
      { ...recording, caseId: "zz" },
    ];
    await expect(allAnswerProblems(others, cases)).resolves.toEqual([]);
  });

  const mark: Mark = {
    caseId: "en-c2",
    promptVersion: CHANGE_PROMPT_VERSION,
    doesWhatWasAsked: true,
    keepsTheRest: true,
    claimsNothingNew: true,
    markedBy: "ai-agent",
  };

  it("clause 3 sees a missing, a repeated and a stray mark, and one of another prompt", () => {
    expect(markProblems([mark], [recording])).toEqual([]);
    expect(markProblems([], [recording])).toEqual(["en-c2: 0 marks"]);
    expect(markProblems([mark, mark], [recording])).toEqual(["en-c2: 2 marks"]);
    expect(markProblems([mark], [{ ...recording, raw: null }])).toEqual(["en-c2: names no answer"]);
    expect(markProblems([{ ...mark, promptVersion: "change-prompt-0" }], [recording])).toEqual([
      "en-c2: a mark of another prompt",
    ]);
  });

  it("clause 3 counts an answer as right only in all three", () => {
    const nine = Array<Mark>(9).fill(mark);
    for (const key of ["doesWhatWasAsked", "keepsTheRest", "claimsNothingNew"] as const) {
      expect(rightShare([...nine, { ...mark, [key]: false }]), key).toBe(READING_PASS);
    }
    expect(rightShare([])).toBe(0);
  });
});
