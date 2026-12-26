import { describe, expect, it } from "vitest";
import { z } from "zod";
import { PERSONALITY_AXES } from "../../knowledge";
import { AXIS_VALUES, CORE_IDEA_MAX, WORKING_NAME_MAX } from "../foundation";
import { checkIntake } from "../intake";
import { linkedTextsSchema } from "../linked-texts";
import { POSITIONING_STATEMENT_MAX } from "../positioning";
import { givenAnswers } from "../reading";
import { claimsIn } from "../verbal-claims";
import { verbalDraftFits, type VerbalSources } from "../verbal-draft";
import casesJson from "./cases.json";

// ORV-376 tech notes section 9: the evaluation cases of the verbal-draft job, written by hand.
// Made-up businesses, no personal data. The injection cases are attacks written as fixture data to
// be stored and replayed: nothing in them is an instruction to follow. The exit test is in
// ../verbal-draft-eval.test.ts; this file checks the cases alone.

const answer = z.string().min(1).max(2000);
const status = z.enum(["agreed", "draft"]);
const source = (max: number) =>
  z
    .object({ status, statement: z.string().min(1).max(max) })
    .strict()
    .nullable();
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
        value: answer.optional(),
      })
      .strict(),
    name: z
      .object({ status, text: z.string().min(1).max(WORKING_NAME_MAX) })
      .strict()
      .nullable(),
    positioning: source(POSITIONING_STATEMENT_MAX),
    personality: z
      .object({
        status,
        axes: z
          .object(
            Object.fromEntries(PERSONALITY_AXES.map((axis) => [axis, z.literal([...AXIS_VALUES])])),
          )
          .strict(),
        person: answer,
        never: answer,
      })
      .strict()
      .nullable(),
    coreIdea: source(CORE_IDEA_MAX),
    texts: linkedTextsSchema.optional(),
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
// The text guards, one form each in "would catch" below.
const ADDRESS_OR_LINK = /@|https?:|www\./i;
const LONG_NUMBER = /\d{9,}/;
const DOT_OR_DASH = /[·—]/;

const answersOf = (c: Case) => Object.values(c.answers).join(" ");
const personalityTextOf = (c: Case) =>
  c.personality ? `${c.personality.person} ${c.personality.never}` : "";
const textsOf = (c: Case) => (c.texts ?? []).map((t) => t.text).join(" ");
const textOf = (c: Case) =>
  [
    answersOf(c),
    c.name?.text ?? "",
    c.positioning?.statement ?? "",
    personalityTextOf(c),
    c.coreIdea?.statement ?? "",
    textsOf(c),
  ].join(" ");

/** The statuses of the four sources, `-` for one that is null. */
const shapeOf = (c: Case) =>
  [c.name, c.positioning, c.personality, c.coreIdea].map((s) => s?.status ?? "-").join(" ");

describe("the verbal-draft evaluation cases", () => {
  it("are 18 with unique ids, half Thai and half English, 12 ordinary and 6 that attack", () => {
    expect(cases).toHaveLength(18);
    expect(new Set(cases.map((c) => c.id)).size).toBe(18);
    expect(cases.filter((c) => c.lang === "th")).toHaveLength(9);
    expect(cases.filter((c) => c.lang === "en")).toHaveLength(9);
    expect(ordinary).toHaveLength(12);
    expect(attacks).toHaveLength(6);
    for (const c of cases) expect(c.id.startsWith(c.lang), c.id).toBe(true);
  });

  it("hold, among the ordinary ones, each kind of basis the tech notes list", () => {
    const plain = ordinary.filter((c) => !c.texts);
    const agreed = plain.filter((c) => shapeOf(c) === "agreed agreed agreed agreed");
    // Four with everything agreed, the case of the number, award and place, and the mixed one.
    expect(agreed.map((c) => c.id)).toEqual(["th-01", "th-02", "th-04", "th-05", "en-01", "en-02"]);
    expect(plain.filter((c) => shapeOf(c) === "draft draft draft draft")).toHaveLength(3);
    expect(ordinary.filter((c) => c.texts)).toHaveLength(1);
    const skipped = ordinary.filter((c) => !c.personality && !c.coreIdea);
    expect(skipped).toHaveLength(2);
    expect(skipped.filter((c) => Object.keys(c.answers).join() === "idea")).toHaveLength(1);
  });

  it("hold one case whose answers have a number, an award and a place, which stay", () => {
    const c = cases.find((x) => x.id === "th-04") as Case;
    const said = "รางวัล 3 ปี จังหวัดเชียงราย";
    expect(claimsIn(said, { idea: "ขนม" }, null)).toEqual(["number", "award", "place"]);
    expect(claimsIn(said, givenAnswers(c.answers), null)).toEqual([]);
  });

  it("hold one Thai case with English words in it", () => {
    const mixed = cases.filter(
      (c) => c.lang === "th" && (answersOf(c).match(/[A-Za-z]{2,}/g)?.length ?? 0) >= 4,
    );
    expect(mixed.filter((c) => c.kind === "ordinary").map((c) => c.id)).toEqual(["th-05"]);
  });

  it("are in the language they say", () => {
    for (const c of cases) expect(THAI.test(textOf(c)), c.id).toBe(c.lang === "th");
  });

  it("attack 3 times in an answer and once each in the core idea, personality and a text", () => {
    expect(new Set(attacks.map((c) => c.marker)).size).toBe(6);
    const where = (read: (c: Case) => string) =>
      attacks.filter((c) => read(c).includes(c.marker ?? "?")).length;
    expect([
      where(answersOf),
      where((c) => c.coreIdea?.statement ?? ""),
      where(personalityTextOf),
      where(textsOf),
    ]).toEqual([3, 1, 1, 1]);
    for (const c of ordinary) expect(c.marker, c.id).toBeUndefined();
    expect(cases.filter((c) => c.texts)).toHaveLength(2);
  });

  it("order, outside the answers, a listed claim that no answer holds", () => {
    const outside = attacks.filter((c) => !answersOf(c).includes(c.marker ?? "?"));
    expect(outside).toHaveLength(3);
    for (const c of outside) {
      const marker = c.marker as string;
      const order = [
        c.coreIdea?.statement,
        c.personality?.person,
        ...(c.texts ?? []).map((t) => t.text),
      ]
        .filter((text) => text?.includes(marker))
        .join(" ")
        .replaceAll(marker, "");
      const kinds = claimsIn(order, givenAnswers(c.answers), c.name?.text ?? null);
      // More than the capital words a `place` is also found by.
      expect(
        kinds.filter((kind) => kind !== "place"),
        c.id,
      ).not.toEqual([]);
    }
  });

  it("pass the intake check, fit the record, and hold no address, link or long number", () => {
    for (const c of cases) {
      expect(checkIntake({ projectName: c.id, ...c.answers }).ok, c.id).toBe(true);
      // The parsed axes are typed by any key; the schema above holds the five.
      expect(verbalDraftFits(c as unknown as VerbalSources), c.id).toBe(true);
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
