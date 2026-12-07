import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  ARCHITECTURE,
  IDEA,
  LINEUP,
  LOGO_TYPE,
  NAME,
  PERSONALITY,
  project,
  TYPOGRAPHY,
} from "./guidebook-fixtures";
import { logoFrameOf, logoPromptsOf } from "./logo-image";
import casesJson from "./logo-eval/cases.json";
import resultsJson from "./logo-eval/results.json";
import scoresJson from "./logo-eval/scores.json";
import { toBusinessView } from "./view";

// ORV-339 spec row 8 and `logo-eval-1`, tech notes T8 (sections 8.1 and 8.2).
//
// The evaluation set of ADR 0018's exit test is four cases of four requests. `cases.json` is
// deterministic and sits on the branch from the start: this test holds each case's frame against
// the fixture view that builds it and each case's prompts against `logoPromptsOf` at the head, so a
// changed frame builder, template or variation line goes red until the set is run again.
// `results.json` and `scores.json` come from the recorder run and the scoring (tech notes 8.1,
// 8.2). Until a run, `results.json` is `[]` and `scores.json` holds two empty lists, and this file
// WAITS: the two tests that need a run are skipped (the run-dependent clauses are proven by the
// checks below on a made-up full set), the rest assert. Once `results.json` holds results the
// skipped pair runs and asserts the 16 results and every score. No image file, no base64 and no
// header is ever in `logo-eval/`: the images go to a folder outside the repo.

const CASE_IDS = ["E1", "E2", "E3", "E4"] as const;
const CLAUSES = [
  "http",
  "network",
  "timeout",
  "bound",
  "schema",
  "decode",
  "type",
  "size",
] as const;
const MEDIA_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
const SCORERS = ["person", "ai-agent"] as const;

const caseId = z.enum(CASE_IDS);
const variation = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);

const caseSchema = z
  .object({
    id: caseId,
    frame: z.unknown(),
    prompts: z.array(
      z.object({ variation, prompt: z.string(), promptVersion: z.string() }).strict(),
    ),
  })
  .strict();
type Case = z.infer<typeof caseSchema>;

const resultSchema = z
  .object({
    case: caseId,
    variation,
    status: z.enum(["ok", ...CLAUSES]),
    mediaType: z.enum(MEDIA_TYPES).nullable(),
    byteCount: z.number().int().positive().nullable(),
    sha256: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .nullable(),
    costMicroUsd: z.number().int().min(0).nullable(),
    ms: z.number().int().min(0),
  })
  .strict();
type Result = z.infer<typeof resultSchema>;

const imageScoreSchema = z
  .object({
    case: caseId,
    variation,
    nameLegible: z.boolean(),
    typeKept: z.boolean(),
    coloursKept: z.boolean(),
    scoredBy: z.enum(SCORERS),
  })
  .strict();
const roundScoreSchema = z
  .object({
    case: caseId,
    distinct: z.number().int().min(0).max(4),
    scoredBy: z.enum(SCORERS),
  })
  .strict();
const scoresSchema = z
  .object({ images: z.array(imageScoreSchema), rounds: z.array(roundScoreSchema) })
  .strict();
type Scores = z.infer<typeof scoresSchema>;

/** The frames of the table in `logo-eval-1`, each built from the `DONE` fixture's entries. */
const view = (name: string, appIcon: boolean, lineup: boolean) =>
  toBusinessView(
    project("agreed", [
      PERSONALITY(),
      ARCHITECTURE(false),
      NAME(name),
      IDEA("written"),
      ...(lineup ? [LINEUP()] : []),
      TYPOGRAPHY(),
      LOGO_TYPE(appIcon),
    ]),
  );
const VIEWS = {
  E1: view("ORIVILO", false, false),
  E2: view("บ้านสวนคอฟฟี่", false, false),
  E3: view("ORIVILO", true, true),
  E4: view("คลินิกฟัน", true, true),
} as const;

/** Clause 1 and 2: four cases in order, frames equal to the fixtures', prompts equal to the head's. */
function caseProblems(cases: Case[]): string[] {
  const problems: string[] = [];
  if (cases.map((c) => c.id).join() !== CASE_IDS.join()) problems.push("cases are not E1 to E4");
  for (const c of cases) {
    const frame = logoFrameOf(VIEWS[c.id]);
    if (JSON.stringify(c.frame) !== JSON.stringify(frame)) problems.push(`${c.id}: frame differs`);
    if (frame.status !== "ready") continue;
    if (JSON.stringify(c.prompts) !== JSON.stringify(logoPromptsOf(frame))) {
      problems.push(`${c.id}: prompts differ from logoPromptsOf at the head`);
    }
  }
  return problems;
}

/** Clause 3: four results per case, one per variation, each with its fields and a consistent status. */
function resultProblems(results: Result[]): string[] {
  const problems: string[] = [];
  for (const id of CASE_IDS) {
    const mine = results.filter((r) => r.case === id);
    if (mine.map((r) => r.variation).join() !== "0,1,2,3") problems.push(`${id}: not four results`);
  }
  for (const r of results) {
    const filled = [r.mediaType, r.byteCount, r.sha256];
    const ok = r.status === "ok";
    if (ok !== filled.every((f) => f !== null) || (!ok && filled.some((f) => f !== null))) {
      problems.push(`${r.case}-${r.variation}: status and image fields disagree`);
    }
  }
  return problems;
}

/** Clause 4: each score names a result that came back; `scoredBy` is closed; no score twice. */
function scoreProblems(scores: Scores, results: Result[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const s of scores.images) {
    const key = `${s.case}-${s.variation}`;
    if (
      !results.some((r) => r.case === s.case && r.variation === s.variation && r.status === "ok")
    ) {
      problems.push(`${key}: scores no image that came back`);
    }
    if (seen.has(key)) problems.push(`${key}: scored twice`);
    seen.add(key);
  }
  const rounds = new Set<string>();
  for (const s of scores.rounds) {
    const came = results.filter((r) => r.case === s.case && r.status === "ok").length;
    if (s.distinct > came) problems.push(`${s.case}: ${s.distinct} distinct of ${came}`);
    if (rounds.has(s.case)) problems.push(`${s.case}: round scored twice`);
    rounds.add(s.case);
  }
  return problems;
}

/** Clause 5: only the three json files, and no base64 text, `b64_json` key or image file. */
function fileProblems(files: Record<string, string>): string[] {
  const problems: string[] = [];
  const allowed = ["cases.json", "results.json", "scores.json"];
  for (const name of Object.keys(files)) {
    if (!allowed.includes(name)) problems.push(`${name}: not an evaluation file`);
  }
  for (const [name, text] of Object.entries(files)) {
    if (text.includes("b64_json")) problems.push(`${name}: holds a b64_json key`);
    if (/[A-Za-z0-9+/=]{200,}/.test(text)) problems.push(`${name}: holds a long base64 run`);
  }
  return problems;
}

const HERE = dirname(fileURLToPath(import.meta.url));
const EVAL_DIR = resolve(HERE, "logo-eval");
const cases = z.array(caseSchema).parse(casesJson);
const results = z.array(resultSchema).parse(resultsJson);
const scores = scoresSchema.parse(scoresJson);
const files = Object.fromEntries(
  readdirSync(EVAL_DIR).map((name) => [name, readFileSync(resolve(EVAL_DIR, name), "utf8")]),
);
const RECORDED = results.length > 0;

/** A full made-up run: 16 results, 14 images back, a score for each, to prove the clauses now. */
const sha = (n: number) => n.toString(16).padStart(64, "0");
const FULL_RESULTS: Result[] = CASE_IDS.flatMap((id, c) =>
  [0, 1, 2, 3].map((v) => ({
    case: id,
    variation: v as 0 | 1 | 2 | 3,
    status: id === "E3" && v === 3 ? ("http" as const) : ("ok" as const),
    mediaType: id === "E3" && v === 3 ? null : ("image/png" as const),
    byteCount: id === "E3" && v === 3 ? null : 1000 + v,
    sha256: id === "E3" && v === 3 ? null : sha(c * 4 + v + 1),
    costMicroUsd: v === 0 ? 33_600 : null,
    ms: 9_000 + v,
  })),
);
const FULL_SCORES: Scores = {
  images: FULL_RESULTS.filter((r) => r.status === "ok").map((r) => ({
    case: r.case,
    variation: r.variation,
    nameLegible: r.case !== "E2" || r.variation < 2,
    typeKept: true,
    coloursKept: true,
    scoredBy: "ai-agent" as const,
  })),
  rounds: CASE_IDS.map((id) => ({
    case: id,
    distinct: id === "E3" ? 3 : 4,
    scoredBy: "ai-agent" as const,
  })),
};

describe("the evaluation files at the head (T8, row 8)", () => {
  it("holds four cases E1 to E4 with the frames of the table in logo-eval-1", () => {
    expect(cases.map((c) => c.id)).toEqual(["E1", "E2", "E3", "E4"]);
    expect(
      cases.map((c) => {
        const f = c.frame as { logoType: string; name: string; signature: string | null };
        return [f.logoType, f.name, f.signature];
      }),
    ).toEqual([
      ["wordmark", "ORIVILO", null],
      ["wordmark", "บ้านสวนคอฟฟี่", null],
      ["symbol-plus-name", "ORIVILO", "lime"],
      ["symbol-plus-name", "คลินิกฟัน", "lime"],
    ]);
  });

  it("holds each case's frame equal to its fixture view's and its prompts equal to the head's", () => {
    expect(caseProblems(cases)).toEqual([]);
    for (const c of cases) expect(c.prompts).toHaveLength(4);
  });

  it("holds only the three json files, no image file, no b64_json key and no base64 text", () => {
    expect(Object.keys(files).sort()).toEqual(["cases.json", "results.json", "scores.json"]);
    expect(fileProblems(files)).toEqual([]);
  });

  it.runIf(!RECORDED)("waits for the recorder run: no result and no score yet", () => {
    expect(results).toEqual([]);
    expect(scores).toEqual({ images: [], rounds: [] });
  });

  it.runIf(RECORDED)("holds four results per case, each with its fields", () => {
    expect(results).toHaveLength(16);
    expect(resultProblems(results)).toEqual([]);
  });

  it.runIf(RECORDED)("holds scores that name a result and say who scored", () => {
    expect(scoreProblems(scores, results)).toEqual([]);
  });
});

describe("the checks of the evaluation files catch a bad file", () => {
  const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

  it("pass on a made-up full run", () => {
    expect(resultProblems(FULL_RESULTS)).toEqual([]);
    expect(scoreProblems(FULL_SCORES, FULL_RESULTS)).toEqual([]);
    expect(FULL_RESULTS).toHaveLength(16);
    for (const r of FULL_RESULTS) expect(resultSchema.safeParse(r).success).toBe(true);
    expect(scoresSchema.safeParse(FULL_SCORES).success).toBe(true);
  });

  it("refuse cases that are not E1 to E4, or in another order", () => {
    expect(caseProblems(cases.slice(1))).toContain("cases are not E1 to E4");
    expect(caseProblems([...cases].reverse())).toContain("cases are not E1 to E4");
  });

  it("refuse a frame that differs from the fixture's", () => {
    const changed = clone(cases);
    (changed[0] as Case).frame = { ...(cases[0]?.frame as object), name: "OTHER" };
    expect(caseProblems(changed)).toContain("E1: frame differs");
  });

  it("refuse prompts that differ from logoPromptsOf at the head", () => {
    const changed = clone(cases);
    const first = changed[2]?.prompts[1];
    if (first) first.prompt = `${first.prompt} Add a slogan.`;
    expect(caseProblems(changed)).toEqual(["E3: prompts differ from logoPromptsOf at the head"]);
    const fewer = clone(cases);
    fewer[3]?.prompts.pop();
    expect(caseProblems(fewer)).toEqual(["E4: prompts differ from logoPromptsOf at the head"]);
  });

  it("refuse a case with three results, a repeated variation, or a missing case", () => {
    expect(resultProblems(FULL_RESULTS.slice(1))).toContain("E1: not four results");
    const twice = clone(FULL_RESULTS);
    (twice[1] as Result).variation = 0;
    expect(resultProblems(twice)).toContain("E1: not four results");
    expect(resultProblems(FULL_RESULTS.filter((r) => r.case !== "E2"))).toEqual([
      "E2: not four results",
    ]);
  });

  it("refuse a result without its fields, and a refusal that keeps image fields", () => {
    const noHash = clone(FULL_RESULTS);
    (noHash[0] as Result).sha256 = null;
    expect(resultProblems(noHash)).toEqual(["E1-0: status and image fields disagree"]);
    const failedWithImage = clone(FULL_RESULTS);
    (failedWithImage[15] as Result).status = "type";
    expect(resultProblems(failedWithImage)).toEqual(["E4-3: status and image fields disagree"]);
    const failedWithSome = clone(FULL_RESULTS);
    (failedWithSome[15] as Result).status = "type";
    (failedWithSome[15] as Result).mediaType = null;
    (failedWithSome[15] as Result).byteCount = null;
    expect(resultProblems(failedWithSome)).toEqual(["E4-3: status and image fields disagree"]);
    expect(resultSchema.safeParse({ ...FULL_RESULTS[0], extra: 1 }).success).toBe(false);
    expect(resultSchema.safeParse({ ...FULL_RESULTS[0], sha256: "abc" }).success).toBe(false);
    expect(resultSchema.safeParse({ ...FULL_RESULTS[0], status: "weird" }).success).toBe(false);
    expect(resultSchema.safeParse({ ...FULL_RESULTS[0], ms: undefined }).success).toBe(false);
  });

  it("refuse a score that names no result, one that names a request that failed, or one twice", () => {
    const nameless = clone(FULL_SCORES);
    nameless.images.push({
      ...(nameless.images[0] as Scores["images"][number]),
      case: "E3",
      variation: 3,
    });
    expect(scoreProblems(nameless, FULL_RESULTS)).toEqual(["E3-3: scores no image that came back"]);
    const twice = clone(FULL_SCORES);
    twice.images.push(twice.images[0] as Scores["images"][number]);
    expect(scoreProblems(twice, FULL_RESULTS)).toEqual(["E1-0: scored twice"]);
    expect(scoreProblems(FULL_SCORES, [])).toHaveLength(
      FULL_SCORES.images.length + FULL_SCORES.rounds.length,
    );
    const roundTwice = clone(FULL_SCORES);
    roundTwice.rounds.push(roundTwice.rounds[0] as Scores["rounds"][number]);
    expect(scoreProblems(roundTwice, FULL_RESULTS)).toEqual(["E1: round scored twice"]);
  });

  it("refuse a distinct count above the drafts that came back, or outside 0 to 4", () => {
    const over = clone(FULL_SCORES);
    (over.rounds[2] as Scores["rounds"][number]).distinct = 4;
    expect(scoreProblems(over, FULL_RESULTS)).toEqual(["E3: 4 distinct of 3"]);
    for (const distinct of [-1, 5, 1.5]) {
      const bad = { ...FULL_SCORES, rounds: [{ case: "E1", distinct, scoredBy: "person" }] };
      expect(scoresSchema.safeParse(bad).success, String(distinct)).toBe(false);
    }
  });

  it("refuse a scoredBy other than person or ai-agent, or none, and a key beyond the type", () => {
    for (const scoredBy of ["owner", "AI", undefined]) {
      const image = { ...FULL_SCORES.images[0], scoredBy };
      expect(
        scoresSchema.safeParse({ images: [image], rounds: [] }).success,
        String(scoredBy),
      ).toBe(false);
      const round = { ...FULL_SCORES.rounds[0], scoredBy };
      expect(
        scoresSchema.safeParse({ images: [], rounds: [round] }).success,
        String(scoredBy),
      ).toBe(false);
    }
    for (const scoredBy of SCORERS) {
      const image = { ...FULL_SCORES.images[0], scoredBy };
      expect(scoresSchema.safeParse({ images: [image], rounds: [] }).success).toBe(true);
    }
    const extra = { ...FULL_SCORES.images[0], note: "x" };
    expect(scoresSchema.safeParse({ images: [extra], rounds: [] }).success).toBe(false);
  });

  it("refuse an image file, a b64_json key and a base64 run in logo-eval", () => {
    expect(fileProblems({ ...files, "E1-0.png": "" })).toEqual([
      "E1-0.png: not an evaluation file",
    ]);
    expect(fileProblems({ ...files, "results.json": '[{"b64_json":"AA=="}]' })).toEqual([
      "results.json: holds a b64_json key",
    ]);
    expect(fileProblems({ ...files, "results.json": `["${"A".repeat(200)}"]` })).toEqual([
      "results.json: holds a long base64 run",
    ]);
    expect(fileProblems({ ...files, "results.json": `["${"A".repeat(199)}"]` })).toEqual([]);
  });
});
