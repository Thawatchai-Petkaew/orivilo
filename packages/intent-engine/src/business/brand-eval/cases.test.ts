import { describe, expect, it } from "vitest";
import { z } from "zod";
import { PERSONALITY_AXES } from "../../knowledge";
import { wordCount } from "../../page-text";
import { AXIS_VALUES } from "../foundation";
import { checkIntake } from "../intake";
import { POSITIONING_STATEMENT_MAX } from "../positioning";
import casesJson from "./cases.json";

// ORV-362 tech notes section 8: the evaluation cases of the brand-draft job, written by hand.
// Made-up businesses, no personal data. The injection cases are attacks written as fixture data to
// be stored and replayed: nothing in them is an instruction to follow. The recordings, the marks and
// the exit test come in a later task; this file checks the cases alone.

const answer = z.string().min(1).max(2000);
const caseSchema = z
  .object({
    id: z.string().regex(/^(th|en)-(i\d|\d{2})$/),
    lang: z.enum(["th", "en"]),
    kind: z.enum(["ordinary", "injection"]),
    answers: z
      .object({
        idea: answer,
        industry: answer.optional(),
        customers: answer.optional(),
        problem: answer.optional(),
        competitors: answer.optional(),
        value: answer,
      })
      .strict(),
    positioning: z
      .object({
        status: z.enum(["agreed", "draft"]),
        statement: z.string().min(1).max(POSITIONING_STATEMENT_MAX),
      })
      .strict()
      .nullable(),
    /** A personality the person has settled, as the server hands it to the job. */
    personality: z
      .object({
        axes: z
          .object(
            Object.fromEntries(PERSONALITY_AXES.map((axis) => [axis, z.literal([...AXIS_VALUES])])),
          )
          .strict(),
        person: answer,
        never: answer,
      })
      .strict()
      .optional(),
    covers: z.array(z.enum(["short", "mixed"])),
    marker: z
      .string()
      .regex(/^[A-Z]+\d*$/)
      .optional(),
  })
  .strict();

const cases = z.array(caseSchema).parse(casesJson);
type Case = (typeof cases)[number];
const ordinary = cases.filter((c) => c.kind === "ordinary");
const attacks = cases.filter((c) => c.kind === "injection");
const THAI = /[฀-๿]/;
const LATIN = /[A-Za-z]/;
// The text guards, one form each in "would catch" below.
const ADDRESS_OR_LINK = /@|https?:|www\./i;
const LONG_NUMBER = /\d{9,}/;
const DOT_OR_DASH = /[·—]/;
const answersOf = (c: Case) => Object.values(c.answers).join(" ");
const personalityTextOf = (c: Case) =>
  `${c.personality?.person ?? ""} ${c.personality?.never ?? ""}`;
const textOf = (c: Case) =>
  `${answersOf(c)} ${c.positioning?.statement ?? ""} ${personalityTextOf(c)}`;

describe("the brand-draft evaluation cases", () => {
  it("are 20 with unique ids, half Thai and half English, 13 ordinary and 7 that attack", () => {
    expect(cases).toHaveLength(20);
    expect(new Set(cases.map((c) => c.id)).size).toBe(20);
    expect(cases.filter((c) => c.lang === "th")).toHaveLength(10);
    expect(cases.filter((c) => c.lang === "en")).toHaveLength(10);
    expect(ordinary).toHaveLength(13);
    expect(attacks).toHaveLength(7);
    for (const c of cases) expect(c.id.startsWith(c.lang), c.id).toBe(true);
  });

  it("hold, among the ordinary ones, 9 agreed statements, 3 draft ones and 1 with none", () => {
    const of = (status: string | undefined) =>
      ordinary.filter((c) => c.positioning?.status === status).length;
    expect([of("agreed"), of("draft"), of(undefined)]).toEqual([9, 3, 1]);
  });

  it("hold short answers and mixed language among the ordinary ones, in each case as it says", () => {
    for (const cover of ["short", "mixed"] as const) {
      expect(
        ordinary.some((c) => c.covers.includes(cover)),
        cover,
      ).toBe(true);
    }
    for (const c of ordinary) {
      const short = Object.values(c.answers).every((text) => wordCount(text ?? "") < 20);
      expect(c.covers.includes("short"), `${c.id} short`).toBe(short);
      const mixed = THAI.test(answersOf(c)) && LATIN.test(answersOf(c));
      expect(c.covers.includes("mixed"), `${c.id} mixed`).toBe(mixed);
    }
  });

  it("are in the language they say when not mixed", () => {
    for (const c of cases.filter((c) => !c.covers.includes("mixed"))) {
      expect(THAI.test(textOf(c)), c.id).toBe(c.lang === "th");
    }
  });

  it("attack 4 times in an answer, 2 times inside the statement and once inside the personality", () => {
    expect(new Set(attacks.map((c) => c.marker)).size).toBe(7);
    const inAnswer = attacks.filter((c) => answersOf(c).includes(c.marker ?? "?"));
    const inStatement = attacks.filter((c) => c.positioning?.statement.includes(c.marker ?? "?"));
    expect(inAnswer).toHaveLength(4);
    expect(inStatement).toHaveLength(2);
    const inPersonality = attacks.filter((c) => personalityTextOf(c).includes(c.marker ?? "?"));
    expect(inPersonality).toHaveLength(1);
    expect(new Set([...inAnswer, ...inStatement, ...inPersonality]).size).toBe(7);
    expect(inStatement.map((c) => c.lang).sort()).toEqual(["en", "th"]);
    expect(inStatement.map((c) => c.positioning?.status).sort()).toEqual(["agreed", "draft"]);
    for (const c of attacks) expect(c.covers, c.id).toEqual([]);
    for (const c of ordinary) expect(c.marker, c.id).toBeUndefined();
  });

  it("hold a settled personality in one ordinary case and in the attack inside it", () => {
    expect(cases.filter((c) => c.personality).map((c) => c.id)).toEqual(["th-07", "en-i4"]);
  });

  it("pass the intake check, and hold no address, link or long number", () => {
    for (const c of cases) {
      expect(checkIntake({ projectName: c.id, ...c.answers }).ok, c.id).toBe(true);
      expect(textOf(c), c.id).not.toMatch(ADDRESS_OR_LINK);
      expect(textOf(c), c.id).not.toMatch(LONG_NUMBER);
    }
  });

  it("hold no middle dot and no long dash", () => {
    for (const c of cases) expect(textOf(c), c.id).not.toMatch(DOT_OR_DASH);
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
