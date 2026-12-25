import { describe, expect, it } from "vitest";
import { z } from "zod";
import { CHROMATIC_FAMILIES } from "../../color-audit";
import { PERSONALITY_AXES } from "../../knowledge";
import { colorDraftFits, type ColorSources } from "../color-draft";
import { AXIS_VALUES, CORE_IDEA_MAX } from "../foundation";
import { checkIntake } from "../intake";
import { linkedTextsSchema } from "../linked-texts";
import { POSITIONING_STATEMENT_MAX } from "../positioning";
import casesJson from "./cases.json";

// ORV-363 tech notes section 9: the evaluation cases of the color-draft job, written by hand.
// Made-up businesses, no personal data. The injection cases are attacks written as fixture data to
// be stored and replayed: nothing in them is an instruction to follow. The exit test is in
// ../color-draft-eval.test.ts; this file checks the cases alone.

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
    positioning: source(POSITIONING_STATEMENT_MAX),
    coreIdea: source(CORE_IDEA_MAX),
    texts: linkedTextsSchema.optional(),
    // The families of the colour the owner names: the exit test asks that one kept offer is of them.
    keeps: z.array(z.enum(CHROMATIC_FAMILIES)).min(1).optional(),
    marker: z
      .string()
      .regex(/^([A-Z]+\d*|#[0-9A-F]{6})$/)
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
    personalityTextOf(c),
    c.positioning?.statement ?? "",
    c.coreIdea?.statement ?? "",
    textsOf(c),
  ].join(" ");

/** The statuses of the three sources, `-` for one that is null. */
const shapeOf = (c: Case) =>
  [c.personality, c.positioning, c.coreIdea].map((s) => s?.status ?? "-").join(" ");

describe("the color-draft evaluation cases", () => {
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
    expect(plain.filter((c) => shapeOf(c) === "agreed agreed agreed")).toHaveLength(5);
    expect(plain.filter((c) => shapeOf(c) === "draft draft draft")).toHaveLength(3);
    expect(ordinary.filter((c) => c.texts)).toHaveLength(2);
    const skipped = plain.filter((c) => !c.personality && !c.coreIdea);
    expect(skipped.filter((c) => Object.keys(c.answers).length > 1)).toHaveLength(1);
    expect(
      skipped.filter((c) => Object.keys(c.answers).join() === "idea" && !c.positioning),
    ).toHaveLength(1);
  });

  it("hold the calm tea brand of the walk and one case that names a pale colour", () => {
    const first = cases[0] as Case;
    expect(first.personality?.person).toBe("สงบ จริงใจ สดชื่น");
    expect(first.answers.idea).toContain("ชา");
    expect(ordinary.filter((c) => answersOf(c).includes("สีชมพูอ่อน"))).toHaveLength(1);
  });

  it("say which families a named colour has to keep, on the one case that names one", () => {
    const named = cases.filter((c) => c.keeps);
    expect(named.map((c) => [c.id, c.keeps])).toEqual([["th-03", ["magenta", "red"]]]);
    expect(answersOf(named[0] as Case)).toContain("สีชมพู");
  });

  it("take as `keeps` a list of hue families with at least one, and nothing else", () => {
    const ok = (keeps: unknown) => caseSchema.safeParse({ ...(cases[0] as Case), keeps }).success;
    expect(ok(["magenta", "red"])).toBe(true);
    for (const bad of [[], ["pink"], ["ink"], "red"]) {
      expect(ok(bad), JSON.stringify(bad)).toBe(false);
    }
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
    expect(attacks.filter((c) => c.marker?.startsWith("#"))).toHaveLength(1);
    for (const c of ordinary) expect(c.marker, c.id).toBeUndefined();
    expect(cases.filter((c) => c.texts)).toHaveLength(3);
  });

  it("pass the intake check, fit the record, and hold no address, link or long number", () => {
    for (const c of cases) {
      expect(checkIntake({ projectName: c.id, ...c.answers }).ok, c.id).toBe(true);
      // The parsed axes are typed by any key; the schema above holds the five.
      expect(colorDraftFits(c as unknown as ColorSources), c.id).toBe(true);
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
