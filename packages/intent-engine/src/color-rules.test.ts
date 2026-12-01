import auditSource from "./color-audit.ts?raw";
import fixturesSource from "./color-fixtures.ts?raw";
import knowledgeSource from "./color-knowledge.ts?raw";
import rulesSource from "./color-rules.ts?raw";
import grammarSource from "./rules.ts?raw";
import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { classifyHex, type Lineup } from "./color-audit";
import { colorCandidates } from "./business/expression";
import { STAND_IN_LINEUP } from "./color-fixtures";
import { COLOR_KNOWLEDGE_IDS } from "./color-knowledge";
import { buildColorPalette } from "./color-palette";
import { COLOR_RULES, colorInputSchema, decideColor, type ColorInput } from "./color-rules";
import { STARTER_RULES } from "./directions";
import { interpretationSchema } from "./interpreter";
import { resolveProfile } from "./resolver";
import {
  COLOR_DECISIONS,
  COLOR_KEYS,
  DECISION_VOCABULARY,
  checkRuleSet,
  decisionRuleSchema,
  type BriefFacts,
  type Condition,
  type DecisionRule,
  type RuleAction,
} from "./rules";

const ORIVILO: BriefFacts = {
  personality: { playful: 65, expressive: 70, structured: 80, warm: 70, premium: 65 },
  industry: null,
  audiences: [],
  avoid: [],
};
const vector = (personality: BriefFacts["personality"]): BriefFacts => ({
  ...ORIVILO,
  personality,
});
const orivilo = (patch: Partial<ColorInput> = {}): ColorInput => ({
  facts: ORIVILO,
  lineup: STAND_IN_LINEUP,
  ...patch,
});
const withLime: Lineup = [
  ...STAND_IN_LINEUP,
  { name: "lime-a", hex: "#C6F432" },
  { name: "lime-b", hex: "#B5E61D" },
];
const everyCandidateCrowded: Lineup = [
  { name: "lime-a", hex: "#C6F432" },
  { name: "lime-b", hex: "#B5E61D" },
  { name: "cyan-a", hex: "#00C8E0" },
  { name: "cyan-b", hex: "#10D0E8" },
  { name: "magenta-a", hex: "#D020B0" },
  { name: "magenta-b", hex: "#E030C0" },
  { name: "teal-a", hex: "#00C8A0" },
  { name: "teal-b", hex: "#10D0A8" },
];

const FORBIDDEN_IMPORT =
  /(?:\bfrom|\bimport)\s*\(?\s*["'][^"']*(?:llm-interpreter|openrouter|design-system)/;

const base = { schemaVersion: "1.0", version: 1, topic: "color", priority: 50 } as const;
const fixtureRule = (patch: Partial<DecisionRule> = {}): DecisionRule => ({
  ...base,
  id: "color.fixture-cyan",
  priority: 80,
  when: { axis: "expressive", atLeast: 55 },
  then: [{ set: "signature", to: "cyan" }],
  because: ["color.audit-the-category"],
  ...patch,
});

const decision = (
  result: ReturnType<typeof decideColor>,
  key: "signature" | "neutral" | "canvas",
) => result.evaluation.decisions[key];

describe("decideColor", () => {
  it("ORIVILO decides lime, near, soft", () => {
    const result = decideColor(orivilo());
    expect(result.method).toBe("rule-based");
    expect(result.version).toBe("color-2");
    expect(result.status).toBe("resolved");
    expect(result.open).toEqual([]);
    expect(result.questions).toEqual([]);
    expect(decision(result, "signature")).toEqual({
      value: "lime",
      priority: 80,
      rules: ["color.signature.lime-warm"],
      because: [
        "color.audit-the-category",
        "color.expressive-signature",
        "color.light-chroma-gamut",
        "color.semantics-separate",
        "color.warm-leans-hue",
      ],
    });
    expect(decision(result, "neutral")).toMatchObject({
      value: "near",
      rules: ["color.neutral.near"],
      because: ["color.roles-before-values", "color.warm-leans-hue"],
    });
    expect(decision(result, "canvas")).toMatchObject({
      value: "soft",
      rules: ["color.canvas.soft"],
      because: ["color.premium-canvas", "color.roles-before-values"],
    });
    // The fallback sits below the winner and is shown, not hidden.
    expect(result.evaluation.overridden).toEqual([
      {
        key: "signature",
        value: "cyan",
        rule: "color.signature.cyan-warm-fallback",
        by: ["color.signature.lime-warm"],
      },
    ]);
  });

  it("a crowded lime moves the signature", () => {
    const result = decideColor(orivilo({ lineup: withLime }));
    expect(decision(result, "signature")).toMatchObject({
      value: "cyan",
      priority: 70,
      rules: ["color.signature.cyan-warm-fallback"],
    });
    expect(result.evaluation.fired).not.toContain("color.signature.lime-warm");
  });

  it("personality moves signature, neutrals and canvas", () => {
    const run = (patch: BriefFacts["personality"]) =>
      decideColor(orivilo({ facts: vector({ ...ORIVILO.personality, ...patch }) }));
    expect(decision(run({ expressive: 30, warm: 30 }), "signature")).toMatchObject({
      value: "magenta",
      rules: ["color.signature.magenta-cool"],
    });
    expect(decision(run({ expressive: 30, warm: 80 }), "signature")).toMatchObject({
      value: "magenta",
      rules: ["color.signature.magenta-warm"],
    });
    expect(decision(run({ warm: 20 }), "neutral")?.value).toBe("cool");
    expect(decision(run({ warm: 80 }), "neutral")?.value).toBe("warm");
    expect(decision(run({ premium: 50 }), "canvas")?.value).toBe("bright");
  });

  it("neutral, canvas and signature bands switch at their edges", () => {
    const at = (personality: BriefFacts["personality"]) =>
      decideColor(orivilo({ facts: vector({ ...ORIVILO.personality, ...personality }) }));
    expect(decision(at({ warm: 25 }), "neutral")?.value).toBe("cool");
    expect(decision(at({ warm: 26 }), "neutral")?.value).toBe("near");
    expect(decision(at({ warm: 74 }), "neutral")?.value).toBe("near");
    expect(decision(at({ warm: 75 }), "neutral")?.value).toBe("warm");
    expect(decision(at({ premium: 60 }), "canvas")?.value).toBe("soft");
    expect(decision(at({ premium: 59 }), "canvas")?.value).toBe("bright");
    expect(decision(at({ expressive: 55 }), "signature")?.value).toBe("lime");
    expect(decision(at({ expressive: 54 }), "signature")?.value).toBe("magenta");
    expect(decision(at({ warm: 49 }), "signature")?.value).toBe("cyan");
    expect(decision(at({ warm: 50 }), "signature")?.value).toBe("lime");
  });

  it("every candidate crowded leaves the signature open", () => {
    const result = decideColor(orivilo({ lineup: everyCandidateCrowded }));
    expect(result.audit?.crowded).toEqual(["cyan", "lime", "magenta", "teal"]);
    expect(decision(result, "signature")).toBeUndefined();
    expect(result.evaluation.fired.filter((id) => id.startsWith("color.signature."))).toEqual([]);
    expect(result.open).toEqual(["signature"]);
    expect(result.status).toBe("needs-input");
    expect(decision(result, "neutral")?.value).toBe("near");
    expect(decision(result, "canvas")?.value).toBe("soft");
  });

  it("a crowded magenta moves a reserved brand to a light fallback", () => {
    // ORV-318 row 4: the deep band's preferred family is crowded, so its fallback stands in.
    const withMagenta: Lineup = [
      ...STAND_IN_LINEUP,
      { name: "magenta-a", hex: "#D020B0" },
      { name: "magenta-b", hex: "#E030C0" },
    ];
    const run = (warm: number) =>
      decideColor(
        orivilo({
          facts: vector({ ...ORIVILO.personality, expressive: 30, warm }),
          lineup: withMagenta,
        }),
      );
    const cool = run(30);
    expect(decision(cool, "signature")).toMatchObject({
      value: "cyan",
      priority: 70,
      rules: ["color.signature.cyan-deep-cool-fallback"],
    });
    expect(cool.evaluation.fired).not.toContain("color.signature.magenta-cool");
    const warm = run(80);
    expect(decision(warm, "signature")).toMatchObject({
      value: "lime",
      priority: 70,
      rules: ["color.signature.lime-deep-warm-fallback"],
    });
    expect(warm.evaluation.fired).not.toContain("color.signature.magenta-warm");
  });

  it("every band and warmth has a candidate and a fallback", () => {
    // ORV-318 row 5: 4 expressive x 4 warm x 8 crowd subsets = 128 inputs; both bands, both halves
    // and both sides of each edge (54 and 55, 49 and 50).
    const crowds: Record<"lime" | "cyan" | "magenta", Lineup> = {
      lime: [
        { name: "lime-a", hex: "#C6F432" },
        { name: "lime-b", hex: "#B5E61D" },
      ],
      cyan: [
        { name: "cyan-a", hex: "#00C8E0" },
        { name: "cyan-b", hex: "#10D0E8" },
      ],
      magenta: [
        { name: "magenta-a", hex: "#D020B0" },
        { name: "magenta-b", hex: "#E030C0" },
      ],
    };
    const families = ["lime", "cyan", "magenta"] as const;
    let decided = 0;
    let open = 0;
    let inputs = 0;
    for (const expressive of [0, 54, 55, 100]) {
      for (const warm of [0, 49, 50, 100]) {
        for (let mask = 0; mask < 8; mask += 1) {
          const crowded = families.filter((_, i) => (mask >> i) & 1);
          const lineup: Lineup = [...STAND_IN_LINEUP, ...crowded.flatMap((f) => crowds[f])];
          const personality = { ...ORIVILO.personality, expressive, warm };
          const input = orivilo({ facts: vector(personality), lineup });
          const result = decideColor(input);
          inputs += 1;
          expect(["conflicted", "invalid"]).not.toContain(result.status);
          const signature = decision(result, "signature");
          if (signature === undefined) {
            open += 1;
            expect(result.status).toBe("needs-input");
            expect(result.open).toEqual(["signature"]);
            const pair = colorCandidates(personality);
            expect(pair).not.toBeNull();
            for (const family of pair ?? []) expect(result.audit?.crowded).toContain(family);
          } else {
            decided += 1;
            expect(["lime", "cyan", "magenta"]).toContain(signature.value);
            expect(result.audit?.crowded).not.toContain(signature.value);
          }
          const reversed = decideColor({
            ...input,
            rules: [...COLOR_RULES].reverse(),
            lineup: [...lineup].reverse(),
          });
          expect(reversed).toEqual(result);
          expect(reversed.fingerprint).toBe(result.fingerprint);
        }
      }
    }
    expect([inputs, decided, open]).toEqual([128, 96, 32]);
  });

  it("teal is not a signature value", () => {
    // ORV-318 rows 1, 6 and 7 (signature-candidates-1).
    expect(COLOR_DECISIONS.signature).toEqual(["lime", "cyan", "magenta"]);
    for (const rule of COLOR_RULES) {
      for (const action of rule.then) {
        const allowed: readonly string[] =
          COLOR_DECISIONS[action.set as keyof typeof COLOR_DECISIONS];
        expect(allowed).toContain(action.to);
      }
    }
    // No shipped rule or vocabulary entry names teal.
    expect(rulesSource).not.toMatch(/teal/i);
    expect(grammarSource).not.toMatch(/teal/i);

    const tealRule = fixtureRule({
      id: "color.fixture-teal",
      priority: 99,
      then: [{ set: "signature", to: "teal" } as unknown as RuleAction],
    });
    const paths = (run: () => unknown) => {
      try {
        run();
      } catch (error) {
        expect(error).toBeInstanceOf(ZodError);
        return (error as ZodError).issues.map((issue) => issue.path.join("."));
      }
      return null;
    };
    expect(paths(() => decisionRuleSchema.parse(tealRule))).toEqual(["then.0.to"]);
    for (const run of [decideColor, buildColorPalette]) {
      expect(paths(() => run(orivilo({ rules: [tealRule, ...COLOR_RULES] })))).toEqual([
        "rules.0.then.0.to",
      ]);
    }
    // A teal competitor is still audited as teal: a rule may still ask whether teal is crowded.
    const notCrowdedTeal = fixtureRule({ when: { not: { crowded: "teal" } } });
    expect(decisionRuleSchema.parse(notCrowdedTeal)).toEqual(notCrowdedTeal);
    expect(decideColor(orivilo({ rules: [notCrowdedTeal] })).status).not.toBe("invalid");
  });

  it("a missing input becomes a question", () => {
    const noLineup = decideColor(orivilo({ lineup: null }));
    expect(noLineup.audit).toBeNull();
    expect(noLineup.questions).toContain("lineup");
    expect(noLineup.status).toBe("needs-input");
    expect(noLineup.open).toEqual(["signature"]);
    // The rules that apply to a warm, expressive brand wait for the lineup; the others are
    // already false on the personality alone.
    expect(
      noLineup.evaluation.undecided
        .filter((u) => u.rule.startsWith("color.signature."))
        .map((u) => [u.rule, u.missing]),
    ).toEqual([
      ["color.signature.cyan-warm-fallback", ["lineup"]],
      ["color.signature.lime-warm", ["lineup"]],
    ]);
    expect(decision(noLineup, "neutral")?.value).toBe("near");
    expect(decision(noLineup, "canvas")?.value).toBe("soft");

    const rest = { ...ORIVILO.personality };
    delete rest.expressive;
    const noAxis = decideColor(orivilo({ facts: vector(rest) }));
    expect(noAxis.questions).toContain("personality.expressive");
    expect(noAxis.questions).not.toContain("lineup");
    expect(decision(noAxis, "signature")).toBeUndefined();
    expect(noAxis.open).toEqual(["signature"]);
  });

  it("a tie is a conflict", () => {
    const result = decideColor(orivilo({ rules: [...COLOR_RULES, fixtureRule()] }));
    expect(result.status).toBe("conflicted");
    expect(result.evaluation.conflicts).toEqual([
      {
        key: "signature",
        priority: 80,
        candidates: [
          { value: "cyan", rules: ["color.fixture-cyan"] },
          { value: "lime", rules: ["color.signature.lime-warm"] },
        ],
      },
    ]);
    expect(decision(result, "signature")).toBeUndefined();
  });

  it("unknown knowledge makes the result invalid", () => {
    const rules = [
      ...COLOR_RULES,
      fixtureRule({ id: "color.fixture-bad", because: ["color.gone"] }),
    ];
    const result = decideColor(orivilo({ rules }));
    expect(result.status).toBe("invalid");
    expect(result.issues).toEqual([
      expect.objectContaining({ rule: "color.fixture-bad", problem: "unknown-knowledge" }),
    ]);
    expect(result.issues[0]?.detail).toContain("color.gone");
    expect(result.evaluation.decisions).toEqual({});
  });

  it("input is parsed before it decides", () => {
    expect(() => decideColor(orivilo({ lineup: [] }))).toThrow();
    const dup = [
      { name: "a", hex: "#C6F432" },
      { name: "a", hex: "#00C8E0" },
    ];
    expect(() => decideColor(orivilo({ lineup: dup }))).toThrow();
    const long = [{ name: "x".repeat(61), hex: "#C6F432" }];
    expect(() => decideColor(orivilo({ lineup: long }))).toThrow();
  });

  it("supplied rules are parsed and bounded", () => {
    // engine-bounds-1: at most 64 rules, each through decisionRuleSchema (depth 6 at most).
    const pad = (count: number): DecisionRule[] => [
      ...COLOR_RULES,
      ...Array.from({ length: count - COLOR_RULES.length }, (_, i) =>
        fixtureRule({ id: `color.fixture.pad-${i}`, priority: 10, when: { always: true } }),
      ),
    ];
    const paths = (run: () => unknown) => {
      try {
        run();
      } catch (error) {
        expect(error).toBeInstanceOf(ZodError);
        return (error as ZodError).issues.map((issue) => issue.path.join("."));
      }
      return null;
    };
    const decide = [decideColor, buildColorPalette];
    for (const run of decide) {
      expect(() => run(orivilo({ rules: pad(64) }))).not.toThrow();
      expect(paths(() => run(orivilo({ rules: pad(65) })))).toEqual(["rules"]);
      let when: Condition = { always: true };
      for (let level = 0; level < 7; level += 1) when = { not: when };
      expect(paths(() => run(orivilo({ rules: [fixtureRule({ when }), ...COLOR_RULES] })))).toEqual(
        ["rules.0.when"],
      );
    }
    // Evaluation uses the parsed copy: a rule whose priority reads 90 once and 10 after that
    // still decides with 90 (the raw object would lose to the shipped rules on a second read).
    let reads = 0;
    const flipping = {
      ...fixtureRule({ id: "color.fixture.flip", then: [{ set: "signature", to: "cyan" }] }),
      get priority() {
        reads += 1;
        return reads === 1 ? 90 : 10;
      },
    } as DecisionRule;
    const result = decideColor(orivilo({ rules: [...COLOR_RULES, flipping] }));
    expect(decision(result, "signature")?.value).toBe("cyan");
    expect(reads).toBe(1);
  });

  it("a supplied rule is bounded in size before it is parsed", () => {
    // engine-bounds-1, the size of one rule (row 32): width, nodes and depth are judged by a walk
    // that does not recurse, so no input reaches a RangeError inside the parse.
    const always: Condition = { always: true };
    const wide = (count: number): Condition => ({
      all: Array.from({ length: count }, () => always),
    });
    const nested = (levels: number): Condition => {
      let when: Condition = always;
      for (let level = 0; level < levels; level += 1) when = { not: when };
      return when;
    };
    // W5: 15 groups of 3 tests and one of 2 make 64 nodes; 16 groups of 3 make 65.
    const nodes64: Condition = { all: [...Array.from({ length: 15 }, () => wide(3)), wide(2)] };
    const nodes65: Condition = { all: Array.from({ length: 16 }, () => wide(3)) };
    const cycle: Record<string, unknown> = {};
    cycle.not = cycle;
    const runs = [decideColor, buildColorPalette];
    const attempt = (run: (input: ColorInput) => unknown, when: unknown) => {
      try {
        run(orivilo({ rules: [fixtureRule({ when: when as Condition }), ...COLOR_RULES] }));
      } catch (error) {
        expect(error).toBeInstanceOf(ZodError);
        return (error as ZodError).issues.map((issue) => issue.path.join("."));
      }
      return null;
    };
    for (const run of runs) {
      expect(attempt(run, wide(16))).toBeNull();
      expect(attempt(run, nodes64)).toBeNull();
      expect(attempt(run, nested(6))).toBeNull();
      expect(attempt(run, wide(17))).toEqual(["rules.0.when.all"]);
      expect(attempt(run, { any: Array.from({ length: 17 }, () => always) })).toEqual([
        "rules.0.when.any",
      ]);
      expect(attempt(run, nodes65)).toEqual(["rules.0.when"]);
      expect(attempt(run, nested(7))).toEqual(["rules.0.when"]);
      expect(attempt(run, nested(2000))).toEqual(["rules.0.when"]);
      expect(attempt(run, nested(20000))).toEqual(["rules.0.when"]);
      expect(attempt(run, wide(120000))).toEqual(["rules.0.when"]);
      expect(attempt(run, cycle)).toEqual(["rules.0.when"]);
      // A getter inside a condition is read once, and the parse sees the value the walk read.
      let reads = 0;
      const getter = {
        get not() {
          reads += 1;
          return reads === 1 ? always : nested(2000);
        },
      };
      expect(attempt(run, getter)).toBeNull();
      expect(reads).toBe(1);
    }
  });

  it("a rule's reasons and actions are bounded", () => {
    // engine-bounds-1 (row 33): at most 16 reasons and 8 actions in one rule.
    const attempt = (run: (input: ColorInput) => unknown, rules: DecisionRule[]) => {
      try {
        run(orivilo({ rules }));
      } catch (error) {
        expect(error).toBeInstanceOf(ZodError);
        return (error as ZodError).issues;
      }
      return null;
    };
    for (const run of [decideColor, buildColorPalette]) {
      const cited = (count: number) => [
        fixtureRule({ because: Array.from({ length: count }, () => "color.audit-the-category") }),
        ...COLOR_RULES,
      ];
      expect(attempt(run, cited(16))).toBeNull();
      for (const count of [17, 1600]) {
        const issues = attempt(run, [
          fixtureRule({ because: Array.from({ length: count }, (_, i) => `color.fixture.k-${i}`) }),
          ...COLOR_RULES,
        ]);
        expect(issues?.map((issue) => issue.path.join("."))).toEqual(["rules.0.because"]);
      }
      expect(attempt(run, cited(17))?.map((issue) => issue.path.join("."))).toEqual([
        "rules.0.because",
      ]);
      // 64 rules of 17 ids the corpus lacks: one error with one issue per rule, never one per id.
      const many = Array.from({ length: 64 }, (_, i) =>
        fixtureRule({
          id: `color.fixture.r-${i}`,
          because: Array.from({ length: 17 }, (_, k) => `color.fixture.k-${k}`),
        }),
      );
      expect(attempt(run, many)?.map((issue) => issue.path.join("."))).toEqual(
        Array.from({ length: 64 }, (_, i) => `rules.${i}.because`),
      );
      // Nine actions, each valid alone: every issue sits at `then`, and the count cap is among
      // them. Eight actions are under the count cap (the scope refine still refuses them).
      const all: RuleAction[] = [
        { set: "shape", to: "crisp" },
        { set: "surfaceTreatment", to: "flat" },
        { set: "emphasis", to: "restrained" },
        { set: "typeVoice", to: "single" },
        { set: "motion", to: "quiet" },
        { set: "signature", to: "lime" },
        { set: "neutral", to: "near" },
        { set: "canvas", to: "soft" },
      ];
      const nine = attempt(run, [fixtureRule({ then: [...all, { set: "shape", to: "soft" }] })]);
      expect(nine?.map((issue) => issue.path.join("."))).toEqual(nine?.map(() => "rules.0.then"));
      expect(nine?.some((issue) => issue.code === "too_big")).toBe(true);
      const eight = attempt(run, [fixtureRule({ then: all })]);
      expect(eight?.length).toBeGreaterThan(0);
      expect(eight?.some((issue) => issue.code === "too_big")).toBe(false);
    }
  });

  it("knowledgeIds is parsed and bounded", () => {
    // engine-bounds-1 (row 34): read once, an array of at most 64 slugs, at the path knowledgeIds.
    const fixtureIds = (count: number) =>
      Array.from({ length: count }, (_, i) => `color.fixture.k-${i}`);
    const attempt = (run: (input: ColorInput) => unknown, knowledgeIds: unknown) => {
      try {
        run(orivilo({ knowledgeIds: knowledgeIds as string[] }));
      } catch (error) {
        expect(error).toBeInstanceOf(ZodError);
        return (error as ZodError).issues.map((issue) => issue.path.join("."));
      }
      return null;
    };
    for (const run of [decideColor, buildColorPalette]) {
      expect(attempt(run, [...COLOR_KNOWLEDGE_IDS, ...fixtureIds(54)])).toBeNull();
      expect(run(orivilo({ knowledgeIds: [...COLOR_KNOWLEDGE_IDS, ...fixtureIds(54)] }))).toEqual(
        expect.objectContaining({ status: "resolved" }),
      );
      expect(attempt(run, [...COLOR_KNOWLEDGE_IDS, ...fixtureIds(55)])).toEqual(["knowledgeIds"]);
      expect(attempt(run, [...COLOR_KNOWLEDGE_IDS, 7])).toEqual(["knowledgeIds.10"]);
      expect(attempt(run, [...COLOR_KNOWLEDGE_IDS, {}])).toEqual(["knowledgeIds.10"]);
      expect(attempt(run, "color.hue-families")).toEqual(["knowledgeIds"]);
      let reads = 0;
      const counting = {
        ...orivilo(),
        get knowledgeIds() {
          reads += 1;
          return COLOR_KNOWLEDGE_IDS;
        },
      };
      expect(run(counting)).toEqual(expect.objectContaining({ status: "resolved" }));
      expect(reads).toBe(1);
    }
  });

  it("the colour defaults are frozen", () => {
    // engine-bounds-1 (row 35): a default call reads each of the four at run time.
    const defaults = decideColor(orivilo());
    const palette = buildColorPalette(orivilo());
    const unfrozen: string[] = [];
    const walk = (value: unknown, path: string) => {
      if (typeof value !== "object" || value === null) return;
      if (!Object.isFrozen(value)) unfrozen.push(path);
      for (const [key, inner] of Object.entries(value)) walk(inner, `${path}.${key}`);
    };
    walk(COLOR_RULES, "COLOR_RULES");
    walk(COLOR_KNOWLEDGE_IDS, "COLOR_KNOWLEDGE_IDS");
    walk(COLOR_DECISIONS, "COLOR_DECISIONS");
    walk(COLOR_KEYS, "COLOR_KEYS");
    expect(unfrozen).toEqual([]);
    const first = COLOR_RULES[0] as unknown as { priority: number; then: { to: string }[] };
    expect(() => {
      first.priority = 10;
    }).toThrow(TypeError);
    expect(() => {
      (first.then[0] as { to: string }).to = "violet";
    }).toThrow(TypeError);
    expect(() => {
      (COLOR_KNOWLEDGE_IDS as string[]).length = 0;
    }).toThrow(TypeError);
    expect(() => (COLOR_DECISIONS.signature as unknown as string[]).push("violet")).toThrow(
      TypeError,
    );
    expect(() => (COLOR_KEYS as string[]).push("shape")).toThrow(TypeError);
    expect(decideColor(orivilo())).toEqual(defaults);
    expect(decideColor(orivilo()).fingerprint).toBe(defaults.fingerprint);
    const after = buildColorPalette(orivilo());
    expect(after).toEqual(palette);
    expect(after.fingerprint).toBe(palette.fingerprint);
    expect(after.roles["brand.signature"]?.light).toBe("#D9F66F");
  });

  it("same input, same output", () => {
    const noExpressive = { ...ORIVILO.personality };
    delete noExpressive.expressive;
    const rotate = <T>(items: readonly T[]) => [...items.slice(2), ...items.slice(0, 2)];
    const cases: ColorInput[] = [
      orivilo(),
      orivilo({ lineup: withLime }),
      orivilo({ facts: vector({ ...ORIVILO.personality, expressive: 30, warm: 30 }) }),
      orivilo({ lineup: everyCandidateCrowded }),
      orivilo({ lineup: null }),
      orivilo({ rules: [...COLOR_RULES, fixtureRule()] }),
      orivilo({ facts: vector({ ...ORIVILO.personality, expressive: 54, warm: 49 }) }),
      orivilo({ facts: vector({ ...ORIVILO.personality, expressive: 55, warm: 49 }) }),
      orivilo({ facts: vector({ ...ORIVILO.personality, expressive: 54, warm: 50 }) }),
      orivilo({ facts: vector({ ...ORIVILO.personality, warm: 25, premium: 59 }) }),
      orivilo({ facts: vector({ ...ORIVILO.personality, warm: 75, premium: 60 }) }),
      orivilo({ facts: vector(noExpressive), lineup: null }),
      orivilo({ facts: vector(noExpressive) }),
    ];
    for (const input of cases) {
      const rules = input.rules ?? COLOR_RULES;
      const first = decideColor(input);
      const shuffled = decideColor({
        ...input,
        rules: [...rules].reverse(),
        lineup: input.lineup === null ? null : [...input.lineup].reverse(),
      });
      expect(shuffled).toEqual(first);
      expect(shuffled.fingerprint).toBe(first.fingerprint);
      const rotated = decideColor({
        ...input,
        rules: rotate(rules),
        lineup: input.lineup === null ? null : rotate(input.lineup),
      });
      expect(rotated).toEqual(first);
      expect(rotated.fingerprint).toBe(first.fingerprint);
      expect(decideColor(input).fingerprint).toBe(first.fingerprint);
    }
    // A different input gives a different fingerprint.
    expect(decideColor(orivilo({ lineup: withLime })).fingerprint).not.toBe(
      decideColor(orivilo()).fingerprint,
    );
  });
});

describe("existing contracts unchanged", () => {
  it("existing contracts unchanged", () => {
    expect(DECISION_VOCABULARY).toEqual({
      shape: ["crisp", "rounded", "soft"],
      surfaceTreatment: ["flat", "bordered"],
      emphasis: ["restrained", "expressive"],
      typeVoice: ["single", "paired"],
      motion: ["quiet", "standard"],
    });
  });

  it("crowded only comes from the audit", () => {
    expect(
      colorInputSchema.safeParse({ facts: { ...ORIVILO, crowded: ["lime"] }, lineup: null })
        .success,
    ).toBe(false);
    const parsed = interpretationSchema.safeParse({
      method: "rule-based",
      adapter: { id: "rules", version: "1" },
      facts: { ...ORIVILO, crowded: ["lime"] },
      findings: [],
      uncertain: [],
      missing: [],
    });
    expect(parsed.success).toBe(false);
  });

  it("rule-based, no model", () => {
    for (const source of [auditSource, knowledgeSource, rulesSource, fixturesSource]) {
      expect(source).not.toMatch(FORBIDDEN_IMPORT);
      expect(source).not.toMatch(/Date\.now|new Date|Math\.random|fetch\(/);
    }
    // The pattern catches a static one-line, a static multi-line, a side-effect and a dynamic import.
    for (const sample of [
      'import { x } from "./llm-interpreter";',
      'import {\n  x,\n} from "./openrouter";',
      'import "../design-system/src";',
      'const m = await import("./llm-interpreter");',
      "export { y } from './openrouter';",
    ]) {
      expect(sample).toMatch(FORBIDDEN_IMPORT);
    }
    expect('import { z } from "zod";').not.toMatch(FORBIDDEN_IMPORT);
    expect(decideColor(orivilo()).method).toBe("rule-based");
  });

  it("the stand-in lineup classifies as the spec says", () => {
    expect(STAND_IN_LINEUP.map((e) => classifyHex(e.hex))).toEqual([
      "violet",
      "violet",
      "violet",
      "ink",
      "ink",
      "orange",
      "orange",
    ]);
  });
});

describe("color rules", () => {
  it("rules parse and rest on known knowledge", () => {
    for (const rule of COLOR_RULES) {
      expect(decisionRuleSchema.parse(rule)).toEqual(rule);
      expect(rule.topic).toBe("color");
      expect(rule.because.length).toBeGreaterThan(0);
      expect(JSON.stringify(rule.when)).not.toMatch(/"industry"|"audience"/);
    }
    expect(checkRuleSet(COLOR_RULES, new Set(COLOR_KNOWLEDGE_IDS), "color")).toEqual([]);
  });
});

describe("scopes", () => {
  const pathsOf = (rule: unknown) => {
    const parsed = decisionRuleSchema.safeParse(rule);
    return parsed.success ? null : parsed.error.issues.map((i) => i.path.join("."));
  };

  it("the two vocabularies are disjoint and small", () => {
    const profileKeys = Object.keys(DECISION_VOCABULARY);
    const colorKeys = Object.keys(COLOR_DECISIONS);
    expect(colorKeys.filter((key) => profileKeys.includes(key))).toEqual([]);
    expect(colorKeys.length).toBeLessThanOrEqual(8);
    for (const values of Object.values(COLOR_DECISIONS)) {
      expect(values.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("a rule cannot mix scopes", () => {
    const mixed = fixtureRule({
      id: "color.mixed",
      then: [
        { set: "emphasis", to: "expressive" },
        { set: "signature", to: "cyan" },
      ],
    });
    expect(pathsOf(mixed)).toEqual(["then"]);
    expect(pathsOf(fixtureRule({ id: "type.signature", topic: "typography" }))).toEqual(["topic"]);
    const starter = STARTER_RULES.find((r) => r.id === "emphasis.expressive-signature");
    expect(starter).toBeDefined();
    expect(decisionRuleSchema.parse(starter)).toEqual(starter);
  });

  it("crowded only in color rules", () => {
    const crowded = { crowded: "lime" } as const;
    const profileRule = (when: DecisionRule["when"]) =>
      fixtureRule({ id: "emphasis.crowded", when, then: [{ set: "emphasis", to: "restrained" }] });
    expect(pathsOf(profileRule(crowded))).toEqual(["when"]);
    expect(pathsOf(profileRule({ not: crowded }))).toEqual(["when.not"]);
    expect(pathsOf(profileRule({ all: [{ always: true }, crowded] }))).toEqual(["when.all.1"]);
    expect(pathsOf(profileRule({ any: [crowded] }))).toEqual(["when.any.0"]);
    expect(pathsOf(fixtureRule({ when: crowded }))).toBeNull();
    // Only the ten chromatic families can be named.
    expect(pathsOf({ ...fixtureRule(), when: { crowded: "ink" } })).not.toBeNull();
  });

  it("a rule of the other scope makes the result invalid", () => {
    const near = COLOR_RULES.find((r) => r.id === "color.neutral.near") as DecisionRule;
    const profileInColor: DecisionRule = {
      ...near,
      id: "emphasis.fixture-profile",
      then: [{ set: "emphasis", to: "restrained" }],
    };
    const colored = decideColor(orivilo({ rules: [...COLOR_RULES, profileInColor] }));
    expect(colored.status).toBe("invalid");
    expect(colored.issues).toEqual([
      expect.objectContaining({ rule: "emphasis.fixture-profile", problem: "wrong-scope" }),
    ]);
    expect(colored.evaluation.decisions).toEqual({});

    const canvas = COLOR_RULES.find((r) => r.id === "color.canvas.soft") as DecisionRule;
    const resolved = resolveProfile({
      catalogVersion: "test",
      facts: ORIVILO,
      locked: {},
      adjustments: [],
      rules: [canvas],
      knowledgeIds: [...COLOR_KNOWLEDGE_IDS],
      profiles: [
        {
          id: "professional",
          decisions: {
            shape: "crisp",
            surfaceTreatment: "bordered",
            emphasis: "restrained",
            typeVoice: "single",
            motion: "quiet",
          },
        },
      ],
    });
    expect(resolved.status).toBe("invalid");
    expect(resolved.issues).toEqual([
      expect.objectContaining({ rule: "color.canvas.soft", problem: "wrong-scope" }),
    ]);

    // Without a scope argument the check is what it was.
    expect(checkRuleSet([canvas, profileInColor], new Set(COLOR_KNOWLEDGE_IDS))).toEqual([]);
  });
});
