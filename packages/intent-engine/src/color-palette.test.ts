import auditSource from "./color-audit.ts?raw";
import knowledgeSource from "./color-knowledge.ts?raw";
import paletteSource from "./color-palette.ts?raw";
import rulesSource from "./color-rules.ts?raw";
import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { classifyHex, type Lineup } from "./color-audit";
import { COLOR_PALETTE_INPUTS, STAND_IN_LINEUP } from "./color-fixtures";
import { COLOR_KNOWLEDGE_IDS } from "./color-knowledge";
import {
  COLOR_SWATCHES,
  FEEDBACK_FAMILIES,
  PALETTE_PAIRS,
  PALETTE_ROLES,
  buildColorPalette,
  surfaceCanvasOf,
  type ColorPaletteInput,
  type Swatches,
} from "./color-palette";
import { COLOR_RULES, decideColor } from "./color-rules";
import { contrastRatio } from "./measures/page";
import { fingerprintOf } from "./resolver";
import { COLOR_DECISIONS, type BriefFacts, type DecisionRule } from "./rules";

// F2: the tests of one clause make the contrast measure return a value; every other test gets the
// real one through the wrapper.
vi.mock("./measures/page", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./measures/page")>();
  return { ...actual, contrastRatio: vi.fn(actual.contrastRatio) };
});

// R3: the one test of E3's failure path makes the decision step return a signature with no
// reason; every other test gets the real one through the wrapper.
vi.mock("./color-rules", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./color-rules")>();
  return { ...actual, decideColor: vi.fn(actual.decideColor) };
});

const ORIVILO: BriefFacts = {
  personality: { playful: 65, expressive: 70, structured: 80, warm: 70, premium: 65 },
  industry: null,
  audiences: [],
  avoid: [],
};
const orivilo = (patch: Partial<ColorPaletteInput> = {}): ColorPaletteInput => ({
  facts: ORIVILO,
  lineup: STAND_IN_LINEUP,
  ...patch,
});
const withPersonality = (patch: BriefFacts["personality"]): BriefFacts => ({
  ...ORIVILO,
  personality: { ...ORIVILO.personality, ...patch },
});

const need = <T>(value: T | undefined): T => {
  if (value === undefined) throw new Error("expected a value");
  return value;
};

const CHECK_IDS = ["E1", "E2", "E3", "E4", "E5", "E7", "E8"];

// ORIVILO's palette under the lime set, the near set and the soft canvas: tech.md section 2.
const ORIVILO_LIGHT: Record<string, string> = {
  "brand.signature": "#D9F66F",
  "brand.ink": "#16151D",
  "brand.dot-small": "#5E7A0C",
  "text.brand": "#4A6108",
  "text.link": "#6B22B0",
  "text.link-hover": "#3F1366",
  "action.primary": "#7A22C7",
  "action.primary-hover": "#6B22B0",
  "action.primary-press": "#3F1366",
  "action.primary-disabled": "#C6C5CC",
  "text.on-action": "#FFFFFF",
  "selection.bg": "#F4EEFD",
  "selection.fg": "#6B22B0",
  "surface.selected": "#F4EEFD",
  "focus.ring": "#7A22C7",
  "surface.canvas": "#F4F4F0",
  "surface.card": "#FFFFFF",
  "surface.raised": "#FCFCFA",
  "surface.sunken": "#F2F1EC",
  "surface.hover": "#F2F1EC",
  "surface.disabled": "#E3E2DC",
  "surface.inverse": "#16151D",
  "text.primary": "#16151D",
  "text.secondary": "#5B5A66",
  "text.tertiary": "#5B5A66",
  "text.placeholder": "#5B5A66",
  "text.disabled": "#85838F",
  "text.on-inverse": "#F2F1EC",
  "text.on-inverse-secondary": "#A9A7B3",
  "border.control": "#85838F",
  "border.control-hover": "#5B5A66",
  "border.subtle": "#E3E2DC",
  "border.strong": "#16151D",
  "border.card": "transparent",
  "border.disabled": "#E3E2DC",
};
const ORIVILO_DARK: Record<string, string> = {
  "brand.signature": "#D9F66F",
  "brand.ink": "#16151D",
  "brand.dot-small": "#D9F66F",
  "text.brand": "#D9F66F",
  "text.link": "#C49AF2",
  "text.link-hover": "#D3B6F7",
  "action.primary": "#B07FEE",
  "action.primary-hover": "#C49AF2",
  "action.primary-press": "#9A63E0",
  "action.primary-disabled": "#2B2A36",
  "text.on-action": "#16151D",
  "selection.bg": "#2A2140",
  "selection.fg": "#B07FEE",
  "surface.selected": "#2A2140",
  "focus.ring": "#B07FEE",
  "surface.canvas": "#16151D",
  "surface.card": "#1E1D26",
  "surface.raised": "#1E1D26",
  "surface.sunken": "#060509",
  "surface.hover": "#2B2A36",
  "surface.disabled": "#2B2A36",
  "surface.inverse": "#F4F4F0",
  "text.primary": "#F2F1EC",
  "text.secondary": "#A9A7B3",
  "text.tertiary": "#A9A7B3",
  "text.placeholder": "#A9A7B3",
  "text.disabled": "#85838F",
  "text.on-inverse": "#16151D",
  "text.on-inverse-secondary": "#5B5A66",
  "border.control": "#85838F",
  "border.control-hover": "#A9A7B3",
  "border.subtle": "#2B2A36",
  "border.strong": "#F2F1EC",
  "border.card": "#2B2A36",
  "border.disabled": "#2B2A36",
};

const lightOf = (roles: Record<string, { light: string; dark: string }>) =>
  Object.fromEntries(Object.entries(roles).map(([path, role]) => [path, role.light]));
const darkOf = (roles: Record<string, { light: string; dark: string }>) =>
  Object.fromEntries(Object.entries(roles).map(([path, role]) => [path, role.dark]));

/** `COLOR_SWATCHES` with one value of one set changed. */
const withSwatch = (
  group: "signature" | "neutral",
  set: string,
  role: string,
  mode: "light" | "dark",
  hex: string,
): Swatches => {
  const copy = structuredClone(COLOR_SWATCHES) as unknown as Record<
    string,
    Record<string, Record<string, Record<"light" | "dark", string>>>
  >;
  need(need(need(copy[group])[set])[role])[mode] = hex;
  return copy as unknown as Swatches;
};

describe("buildColorPalette", () => {
  it("ORIVILO light reproduces brand spec v1.1", () => {
    const result = buildColorPalette(orivilo());
    expect(result.status).toBe("resolved");
    expect(result.failedChecks).toEqual([]);
    expect(lightOf(result.roles)).toEqual(ORIVILO_LIGHT);
    // The rows orivilo-table-1 marks "same" or "differs", by name.
    const light = lightOf(result.roles);
    expect(light["surface.canvas"]).toBe("#F4F4F0");
    expect(light["surface.card"]).toBe("#FFFFFF");
    expect(light["surface.inverse"]).toBe("#16151D");
    expect(light["text.primary"]).toBe("#16151D");
    expect(light["text.secondary"]).toBe("#5B5A66");
    expect(light["border.control"]).toBe("#85838F");
    expect(light["border.subtle"]).toBe("#E3E2DC");
    expect(light["action.primary"]).toBe("#7A22C7");
    expect(light["action.primary-hover"]).toBe("#6B22B0");
    expect(light["action.primary-press"]).toBe("#3F1366");
    expect(light["text.on-action"]).toBe("#FFFFFF");
    expect(light["selection.fg"]).toBe("#6B22B0");
    expect(light["surface.selected"]).toBe("#F4EEFD");
    expect(light["selection.bg"]).toBe("#F4EEFD");
    // Differs (D1): lime where the brand spec shows violet; ink on lime; the focus ring takes the action color.
    expect(light["brand.signature"]).toBe("#D9F66F");
    expect(light["brand.ink"]).toBe("#16151D");
    expect(light["brand.dot-small"]).toBe("#5E7A0C");
    expect(light["focus.ring"]).toBe("#7A22C7");
    // Not a contract token, and feedback is a locked group: the node sets neither.
    expect(light).not.toHaveProperty("text.body-soft");
    expect(Object.keys(light).filter((path) => path.startsWith("feedback."))).toEqual([]);
  });

  it("ORIVILO dark reproduces brand spec v1.1", () => {
    const result = buildColorPalette(orivilo());
    const dark = darkOf(result.roles);
    expect(dark["surface.canvas"]).toBe("#16151D");
    expect(dark["surface.card"]).toBe("#1E1D26");
    expect(dark["text.primary"]).toBe("#F2F1EC");
    expect(dark["text.secondary"]).toBe("#A9A7B3");
    expect(dark["action.primary"]).toBe("#B07FEE");
    expect(dark["text.on-action"]).toBe("#16151D");
    // Differs (D1): the lime set's value where the brand spec gives #B07FEE.
    expect(dark["brand.signature"]).toBe("#D9F66F");
    expect(dark).toEqual(ORIVILO_DARK);
  });

  it("every value is traceable", () => {
    const paths = [...PALETTE_ROLES].sort();
    expect(paths).toHaveLength(35);
    expect(new Set(paths).size).toBe(35);
    const ids = new Set(COLOR_KNOWLEDGE_IDS);
    for (const [index, input] of [orivilo(), ...COLOR_PALETTE_INPUTS].entries()) {
      const result = buildColorPalette(input);
      expect(result.status, `input ${index}`).toBe("resolved");
      expect(Object.keys(result.roles).sort(), `input ${index}`).toEqual(paths);
      const { signature, neutral, canvas } = result.evaluation.decisions;
      const union = (lists: string[][]) => [...new Set(lists.flat())].sort();
      for (const [path, role] of Object.entries(result.roles)) {
        expect(role.light).toMatch(/^(#[0-9A-F]{6}|transparent)$/);
        expect(role.dark).toMatch(/^#[0-9A-F]{6}$/);
        expect(role.rules.length, path).toBeGreaterThan(0);
        expect(role.because.length, path).toBeGreaterThan(0);
        for (const id of role.because) expect(ids.has(id), `${path}: ${id}`).toBe(true);
        const decisions = path === "surface.canvas" ? ["canvas", "neutral"] : role.decisions;
        expect(role.decisions).toEqual(decisions);
        const used = role.decisions.map((key) => need(result.evaluation.decisions[key]));
        const action = path.startsWith("action.") || path === "focus.ring";
        expect(role.rules, path).toEqual(union(used.map((d) => d.rules)));
        expect(role.because, path).toEqual(
          union([
            ...used.map((d) => d.because),
            ...(action ? [["color.action-is-functional"]] : []),
          ]),
        );
        expect(role.because.includes("color.action-is-functional"), path).toBe(action);
      }
      expect(result.roles["brand.signature"]?.decisions).toEqual(["signature"]);
      expect(result.roles["brand.signature"]?.rules).toEqual(signature?.rules);
      expect(result.roles["text.primary"]?.decisions).toEqual(["neutral"]);
      expect(result.roles["text.primary"]?.rules).toEqual(neutral?.rules);
      expect(result.roles["surface.canvas"]?.rules).toEqual(
        union([need(canvas).rules, need(neutral).rules]),
      );
      expect(result.roles["surface.canvas"]?.decisions).toEqual(["canvas", "neutral"]);
      expect(Object.keys(result.contractRoles)).toEqual([
        "feedback",
        "action.destructive",
        "action.destructive-hover",
        "action.destructive-press",
        "text.on-destructive",
        "border.error",
      ]);
      for (const entry of Object.values(result.contractRoles)) {
        expect(entry.because).toEqual(["color.semantics-separate"]);
      }
    }
  });

  it("an open decision leaves its roles open", () => {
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
    const noExpressive = { ...ORIVILO.personality };
    delete noExpressive.expressive;
    const tie: DecisionRule = {
      schemaVersion: "1.0",
      version: 1,
      topic: "color",
      id: "color.fixture-cyan",
      priority: 80,
      when: { axis: "expressive", atLeast: 55 },
      then: [{ set: "signature", to: "cyan" }],
      because: ["color.audit-the-category"],
    };
    const full = Object.entries(buildColorPalette(orivilo()).roles);
    const signatureRoles = full
      .filter(([, role]) => role.decisions.includes("signature"))
      .map(([path]) => path)
      .sort();
    const neutralRoles = full
      .filter(([, role]) => !role.decisions.includes("signature"))
      .map(([path]) => path)
      .sort();
    expect(signatureRoles).toHaveLength(15);
    expect(neutralRoles).toHaveLength(20);

    const cases: [string, ColorPaletteInput, "needs-input" | "conflicted"][] = [
      ["no lineup (row 12)", orivilo({ lineup: null }), "needs-input"],
      [
        "no expressive axis (row 12)",
        orivilo({ facts: { ...ORIVILO, personality: noExpressive } }),
        "needs-input",
      ],
      ["a tie (row 13)", orivilo({ rules: [...COLOR_RULES, tie] }), "conflicted"],
      [
        "every candidate crowded (ORV-20 row 11)",
        orivilo({ lineup: everyCandidateCrowded }),
        "needs-input",
      ],
    ];
    for (const [name, input, status] of cases) {
      const result = buildColorPalette(input);
      expect(result.failedChecks, name).toEqual([]);
      expect(result.status, name).toBe(status);
      expect(result.open, name).toEqual(["signature"]);
      // The neutral and canvas roles are all there; no hex is filled in for an open role.
      expect(Object.keys(result.roles).sort(), name).toEqual(neutralRoles);
      for (const role of Object.values(result.roles)) {
        expect(role.decisions, name).not.toContain("signature");
      }
      const byId = Object.fromEntries(result.checks.map((check) => [check.id, check]));
      expect(byId.E1?.result, name).toBe("not-run");
      expect(byId.E5?.result, name).toBe("not-run");
      // E4 looked at the one open key and found no role carrying it.
      expect(byId.E4, name).toEqual({ id: "E4", result: "pass", judged: 1, failures: [] });
    }

    // A neutral left open takes surface.canvas with it, because that role reads both decisions.
    const noNeutral = buildColorPalette(
      orivilo({ rules: COLOR_RULES.filter((rule) => rule.id !== "color.neutral.near") }),
    );
    expect(noNeutral.status).toBe("needs-input");
    expect(noNeutral.open).toEqual(["neutral"]);
    expect(noNeutral.failedChecks).toEqual([]);
    expect(Object.keys(noNeutral.roles).sort()).toEqual(signatureRoles);
    // A canvas left open takes surface.canvas only.
    const noCanvas = buildColorPalette(
      orivilo({ rules: COLOR_RULES.filter((rule) => rule.id !== "color.canvas.soft") }),
    );
    expect(noCanvas.open).toEqual(["canvas"]);
    expect(noCanvas.failedChecks).toEqual([]);
    expect(Object.keys(noCanvas.roles)).toHaveLength(34);
    expect(noCanvas.roles["surface.canvas"]).toBeUndefined();
    expect(noCanvas.roles["surface.card"]).toBeDefined();
    // Only the canvas decided: no role reads it alone, so no pair has both its roles and E7, E8 do not run.
    const onlyCanvas = buildColorPalette(
      orivilo({ rules: COLOR_RULES.filter((rule) => rule.id === "color.canvas.soft") }),
    );
    expect(onlyCanvas.status).toBe("needs-input");
    expect(onlyCanvas.open).toEqual(["neutral", "signature"]);
    expect(onlyCanvas.roles).toEqual({});
    expect(onlyCanvas.failedChecks).toEqual([]);
    expect(onlyCanvas.checks.map((check) => check.result)).toEqual([
      "not-run",
      "pass",
      "pass",
      "pass",
      "not-run",
      "not-run",
      "not-run",
    ]);
    // An invalid rule set decides nothing, so no role exists.
    const invalid = buildColorPalette(
      orivilo({
        rules: [...COLOR_RULES, { ...tie, id: "color.fixture-bad", because: ["color.gone"] }],
      }),
    );
    expect(invalid.status).toBe("invalid");
    expect(invalid.roles).toEqual({});
    // E3 and E4 judge nothing on an invalid rule set and pass.
    expect(invalid.checks.filter((check) => ["E3", "E4"].includes(check.id))).toEqual([
      { id: "E3", result: "pass", judged: 0, failures: [] },
      { id: "E4", result: "pass", judged: 0, failures: [] },
    ]);
  });

  it("every check passes on every palette the node can produce", () => {
    expect(COLOR_PALETTE_INPUTS).toHaveLength(18);
    const inputs = [orivilo(), ...COLOR_PALETTE_INPUTS];
    for (const [index, input] of inputs.entries()) {
      const name = index === 0 ? "ORIVILO" : `palette ${index - 1}`;
      const result = buildColorPalette(input);
      expect(
        result.checks.map((check) => check.id),
        name,
      ).toEqual(CHECK_IDS);
      expect(result.failedChecks, name).toEqual([]);
      for (const check of result.checks) {
        expect(check.result, `${name} ${check.id}`).toBe("pass");
        expect(check.failures, `${name} ${check.id}`).toEqual([]);
      }
      expect(result.status, name).toBe("resolved");
      expect(Object.keys(result.roles), name).toHaveLength(35);
      const byId = Object.fromEntries(result.checks.map((check) => [check.id, check]));
      expect(byId.E7?.judged, name).toBe(58);
      expect(byId.E8?.judged, name).toBe(30);
      expect(byId.E2?.judged, name).toBe(1);
      expect(byId.E3?.judged, name).toBe(38);
      expect(byId.E4?.judged, name).toBe(0);
      expect(byId.E5?.judged, name).toBe(2);
      // The fingerprint covers the whole result except itself, the checks included.
      const { fingerprint, ...rest } = result;
      expect(fingerprint, name).toBe(fingerprintOf(rest));
      expect(buildColorPalette(input), name).toEqual(result);
      expect(buildColorPalette(input).fingerprint, name).toBe(result.fingerprint);
      if (index > 0) {
        const at = index - 1;
        const decided = result.evaluation.decisions;
        expect(decided.signature?.value, name).toBe(COLOR_DECISIONS.signature[Math.floor(at / 6)]);
        expect(decided.neutral?.value, name).toBe(COLOR_DECISIONS.neutral[Math.floor(at / 2) % 3]);
        expect(decided.canvas?.value, name).toBe(COLOR_DECISIONS.canvas[at % 2]);
      }
    }
    // For ORIVILO no lineup entry is in the lime family.
    expect(buildColorPalette(orivilo()).checks[0]).toEqual({
      id: "E1",
      result: "pass",
      judged: 0,
      failures: [],
    });
    // The palette keeps every field of decideColor's result and replaces the status.
    const decided = decideColor(orivilo());
    const result = buildColorPalette(orivilo());
    expect(result.evaluation).toEqual(decided.evaluation);
    expect(result.audit).toEqual(decided.audit);
    expect(result.open).toEqual(decided.open);
    expect(result.questions).toEqual(decided.questions);
    expect(result.issues).toEqual(decided.issues);
    expect(result.method).toBe("rule-based");
    // A different input is a different fingerprint, and a reversed lineup or rule list is the same.
    expect(
      buildColorPalette(orivilo({ facts: withPersonality({ warm: 20 }) })).fingerprint,
    ).not.toBe(result.fingerprint);
    expect(
      buildColorPalette(
        orivilo({ lineup: [...STAND_IN_LINEUP].reverse(), rules: [...COLOR_RULES].reverse() }),
      ),
    ).toEqual(result);
  });

  it("a failed check is named and hides the palette", () => {
    const lineup: Lineup = [
      ...STAND_IN_LINEUP,
      { name: "stand-in-h", hex: "#C6F432" },
      { name: "stand-in-i", hex: "#B5E61D" },
    ];
    const fixtureLime: DecisionRule = {
      schemaVersion: "1.0",
      version: 1,
      topic: "color",
      id: "color.signature.fixture-lime",
      priority: 90,
      when: { axis: "expressive", atLeast: 55 },
      then: [{ set: "signature", to: "lime" }],
      because: ["color.audit-the-category"],
    };
    const cases: [string, ColorPaletteInput][] = [
      ["E1", orivilo({ rules: [...COLOR_RULES, fixtureLime], lineup })],
      [
        "E5",
        orivilo({
          swatches: withSwatch("signature", "lime", "brand.signature", "light", "#FF8A8A"),
        }),
      ],
      [
        "E7",
        orivilo({ swatches: withSwatch("neutral", "near", "text.secondary", "light", "#9A99A3") }),
      ],
      [
        "E8",
        orivilo({ swatches: withSwatch("neutral", "near", "border.control", "light", "#E3E2DC") }),
      ],
    ];
    const failures: Record<string, unknown> = {};
    for (const [id, input] of cases) {
      const result = buildColorPalette(input);
      expect(result.status, id).toBe("invalid");
      expect(result.failedChecks, id).toEqual([id]);
      expect(result.roles, id).toEqual({});
      for (const check of result.checks) {
        expect(check.result, `${id} ${check.id}`).toBe(check.id === id ? "fail" : "pass");
      }
      failures[id] = result.checks.find((check) => check.id === id)?.failures;
    }
    expect(failures.E1).toEqual([{ family: "lime", entries: 2 }]);
    expect(failures.E5).toEqual([{ mode: "light", hex: "#FF8A8A", family: "red" }]);
    const pair = (fg: string, bg: string, fgHex: string, bgHex: string, floor: number) => ({
      fg,
      bg,
      mode: "light",
      fgHex,
      bgHex,
      ratio: contrastRatio(fgHex.slice(1), bgHex.slice(1)),
      floor,
    });
    const secondary = "#9A99A3";
    expect(failures.E7).toEqual([
      pair("text.secondary", "surface.canvas", secondary, "#F4F4F0", 4.5),
      pair("text.secondary", "surface.card", secondary, "#FFFFFF", 4.5),
      pair("text.secondary", "surface.raised", secondary, "#FCFCFA", 4.5),
      pair("text.secondary", "surface.sunken", secondary, "#F2F1EC", 4.5),
      pair("text.secondary", "surface.hover", secondary, "#F2F1EC", 4.5),
      pair("text.secondary", "surface.selected", secondary, "#F4EEFD", 4.5),
    ]);
    const control = "#E3E2DC";
    expect(failures.E8).toEqual([
      pair("border.control", "surface.canvas", control, "#F4F4F0", 3),
      pair("border.control", "surface.card", control, "#FFFFFF", 3),
    ]);
    expect((failures.E7 as { ratio: number }[])[0]?.ratio).toBeLessThan(4.5);
    expect((failures.E8 as { ratio: number }[])[0]?.ratio).toBeLessThan(3);
    // E5 judges dark as well: a signature in the blue band in dark alone fails, naming the mode.
    const dark = buildColorPalette(
      orivilo({ swatches: withSwatch("signature", "lime", "brand.signature", "dark", "#4F8FEF") }),
    );
    expect(dark.failedChecks).toEqual(["E5"]);
    expect(dark.checks.find((check) => check.id === "E5")?.failures).toEqual([
      { mode: "dark", hex: "#4F8FEF", family: classifyHex("#4F8FEF") },
    ]);
    // E7 and E8 judge dark mode too.
    const darkText = buildColorPalette(
      orivilo({ swatches: withSwatch("neutral", "near", "text.secondary", "dark", "#3A394A") }),
    );
    expect(darkText.failedChecks).toEqual(["E7"]);
    expect(
      darkText.checks
        .find((check) => check.id === "E7")
        ?.failures.every((f) => "mode" in f && f.mode === "dark"),
    ).toBe(true);
  });

  it("E3 names a decision and the roles that have no reason", () => {
    const noReason: DecisionRule = {
      schemaVersion: "1.0",
      version: 1,
      topic: "color",
      id: "color.signature.fixture-lime",
      priority: 90,
      when: { axis: "expressive", atLeast: 55 },
      then: [{ set: "signature", to: "lime" }],
      because: [],
    };
    // engine-bounds-1 parses supplied rules, and the rule schema asks for at least one reason, so
    // a rule with none no longer reaches E3: the door refuses it, at the rule's `because`.
    // (Before ORV-314 this input reached E3, which failed on the signature decision and on the
    // roles that read it.) E3 itself stays as defence in depth.
    let thrown: unknown;
    try {
      buildColorPalette(orivilo({ rules: [...COLOR_RULES, noReason] }));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ZodError);
    expect((thrown as ZodError).issues.map((issue) => issue.path.join("."))).toEqual([
      `rules.${COLOR_RULES.length}.because`,
    ]);
  });

  it("E5 names red, orange, yellow, green and blue and no other family", () => {
    const signatureWith = (hex: string) =>
      buildColorPalette(
        orivilo({ swatches: withSwatch("signature", "lime", "brand.signature", "light", hex) }),
      );
    const named: [string, string][] = [
      ["#FF8A8A", "red"],
      ["#E8742A", "orange"],
      ["#E8C42A", "yellow"],
      ["#2AA84A", "green"],
      ["#2A6FE8", "blue"],
    ];
    for (const [hex, family] of named) {
      expect(classifyHex(hex)).toBe(family);
      const e5 = signatureWith(hex).checks.find((check) => check.id === "E5");
      expect(e5?.result, family).toBe("fail");
      expect(e5?.failures, family).toEqual([{ mode: "light", hex, family }]);
    }
    for (const hex of [
      "#0B7570",
      "#45C3ED",
      "#B0247E",
      "#7A22C7",
      "#D9F66F",
      "#16151D",
      "#F4F4F0",
    ]) {
      expect(signatureWith(hex).checks.find((check) => check.id === "E5")?.result, hex).toBe(
        "pass",
      );
    }
  });

  it("E1 reads the light signature and counts its family in the lineup", () => {
    // The stand-in lineup holds three violets: a violet light signature fails E1, a violet dark one does not.
    const light = buildColorPalette(
      orivilo({ swatches: withSwatch("signature", "lime", "brand.signature", "light", "#7B5CF0") }),
    );
    expect(light.checks.find((check) => check.id === "E1")).toEqual({
      id: "E1",
      result: "fail",
      judged: 3,
      failures: [{ family: "violet", entries: 3 }],
    });
    const dark = buildColorPalette(
      orivilo({ swatches: withSwatch("signature", "lime", "brand.signature", "dark", "#7B5CF0") }),
    );
    expect(dark.checks.find((check) => check.id === "E1")?.result).toBe("pass");
    // One lime entry is not a crowd.
    const one = buildColorPalette(
      orivilo({ lineup: [...STAND_IN_LINEUP, { name: "stand-in-h", hex: "#C6F432" }] }),
    );
    expect(one.checks.find((check) => check.id === "E1")).toEqual({
      id: "E1",
      result: "pass",
      judged: 1,
      failures: [],
    });
  });

  it("E8 judges dark mode too", () => {
    const result = buildColorPalette(
      orivilo({ swatches: withSwatch("neutral", "near", "border.control", "dark", "#2B2A36") }),
    );
    expect(result.failedChecks).toEqual(["E8"]);
    const failures = result.checks.find((check) => check.id === "E8")?.failures ?? [];
    expect(failures.map((f) => ("mode" in f ? f.mode : null))).toEqual(["dark", "dark"]);
  });

  it("the canvas decision sets the light surface.canvas only", () => {
    for (const [index, input] of COLOR_PALETTE_INPUTS.entries()) {
      const result = buildColorPalette(input);
      const neutral = need(
        COLOR_SWATCHES.neutral[COLOR_DECISIONS.neutral[Math.floor(index / 2) % 3] ?? "near"],
      )["surface.canvas"];
      const canvas = need(result.roles["surface.canvas"]);
      expect(canvas.light, `palette ${index}`).toBe(index % 2 === 1 ? "#FFFFFF" : neutral.light);
      expect(canvas.dark, `palette ${index}`).toBe(neutral.dark);
    }
  });

  // ORV-321: the two exports the owner's colour checks read (`own-colour-checks-1`).
  it("the canvas helper gives every palette's surface.canvas", () => {
    for (const [index, input] of COLOR_PALETTE_INPUTS.entries()) {
      const result = buildColorPalette(input);
      const neutral = need(COLOR_DECISIONS.neutral[Math.floor(index / 2) % 3]);
      const canvas = need(COLOR_DECISIONS.canvas[index % 2]);
      const role = need(result.roles["surface.canvas"]);
      expect(surfaceCanvasOf(neutral, canvas), `palette ${index}`).toEqual({
        light: role.light,
        dark: role.dark,
      });
    }
    // Each of the six pairs of decisions, from the curated sets: the neutral's own values, with the
    // bright canvas's light value in place of the neutral's light one.
    for (const neutral of COLOR_DECISIONS.neutral) {
      const set = COLOR_SWATCHES.neutral[neutral]["surface.canvas"];
      expect(surfaceCanvasOf(neutral, "soft")).toEqual({ light: set.light, dark: set.dark });
      expect(surfaceCanvasOf(neutral, "bright")).toEqual({ light: "#FFFFFF", dark: set.dark });
    }
  });

  it("the canvas helper reads the swatches it is given", () => {
    const swatches = withSwatch("neutral", "near", "surface.canvas", "dark", "#010203");
    expect(surfaceCanvasOf("near", "soft", swatches).dark).toBe("#010203");
    expect(surfaceCanvasOf("near", "soft").dark).toBe("#16151D");
  });

  it("FEEDBACK_FAMILIES are the families E5 names, frozen, in E5's order", () => {
    expect([...FEEDBACK_FAMILIES]).toEqual(["red", "orange", "yellow", "green", "blue"]);
    expect(Object.isFrozen(FEEDBACK_FAMILIES)).toBe(true);
  });

  it("PALETTE_PAIRS are the contract pairs whose two sides are palette roles", () => {
    // The rules of the E0-5 contract (contrast-pairs.ts, PAIR_RULES) and the contrast values
    // semantic.json declares, copied here so the engine's copy is read against a second one.
    const pageAndCard = ["surface.canvas", "surface.card"];
    const textSurfaces = [
      ...pageAndCard,
      "surface.raised",
      "surface.sunken",
      "surface.hover",
      "surface.selected",
      "surface.board",
    ];
    const rules: [string[], string[], number][] = [
      [["text.primary", "text.secondary"], textSurfaces, 4.5],
      [["text.tertiary", "text.placeholder"], pageAndCard, 4.5],
      [["text.link", "text.link-hover", "text.brand"], pageAndCard, 4.5],
      [["text.on-action"], ["action.primary", "action.primary-hover", "action.primary-press"], 4.5],
      [["text.on-inverse"], ["surface.inverse"], 4.5],
      [["selection.fg"], ["selection.bg"], 4.5],
      [["brand.ink"], ["brand.signature"], 4.5],
      [["brand.dot-small"], ["surface.canvas"], 3],
      [["action.primary", "action.destructive"], pageAndCard, 3],
      [["border.control", "border.control-hover", "border.strong", "border.error"], pageAndCard, 3],
      [
        ["focus.ring"],
        [...pageAndCard, "surface.raised", "surface.sunken", "surface.hover", "selection.bg"],
        3,
      ],
    ];
    const declared: [string, string, number][] = [
      ["text.primary", "surface.canvas", 4.5],
      ["text.secondary", "surface.canvas", 4.5],
      ["text.tertiary", "surface.card", 4.5],
      ["text.placeholder", "surface.card", 4.5],
      ["text.on-action", "action.primary", 4.5],
      ["text.on-inverse", "surface.inverse", 4.5],
      ["text.on-inverse-secondary", "surface.inverse", 4.5],
      ["text.link", "surface.canvas", 4.5],
      ["text.link-hover", "surface.canvas", 4.5],
      ["text.brand", "surface.canvas", 4.5],
      ["border.control", "surface.card", 3],
      ["border.control-hover", "surface.card", 3],
      ["border.strong", "surface.card", 3],
      ["action.primary", "surface.canvas", 3],
      ["selection.fg", "selection.bg", 4.5],
      ["focus.ring", "surface.canvas", 3],
      ["brand.ink", "brand.signature", 4.5],
      ["brand.dot-small", "surface.canvas", 3],
    ];
    const roles = new Set<string>(PALETTE_ROLES);
    const expected = new Map<string, number>();
    const add = (fg: string, bg: string, floor: number) => {
      if (!roles.has(fg) || !roles.has(bg)) return;
      expected.set(`${fg}|${bg}`, Math.max(floor, expected.get(`${fg}|${bg}`) ?? 0));
    };
    for (const [fgs, bgs, floor] of rules)
      for (const fg of fgs) for (const bg of bgs) add(fg, bg, floor);
    for (const [fg, bg, floor] of declared) add(fg, bg, floor);
    expect(new Map(PALETTE_PAIRS.map((pair) => [`${pair.fg}|${pair.bg}`, pair.floor]))).toEqual(
      expected,
    );
    expect(PALETTE_PAIRS).toHaveLength(expected.size);
  });

  it("E7 and E8 pass at their floor and fail just under it", () => {
    // Ratios under contrastRatio, in thousandths: #6E6E6C is 4.5 on its tightest surface, #67706E 4.49;
    // #888F8B is 3.0 on its tightest surface, #84908F 2.991.
    const failures = (id: "E7" | "E8", role: string, hex: string) => {
      const swatches = withSwatch("neutral", "near", role, "light", hex);
      const result = buildColorPalette(orivilo({ swatches }));
      return { result, failures: result.checks.find((check) => check.id === id)?.failures ?? [] };
    };
    expect(failures("E7", "text.secondary", "#6E6E6C").result.failedChecks).toEqual([]);
    const under7 = failures("E7", "text.secondary", "#67706E");
    expect(under7.result.failedChecks).toEqual(["E7"]);
    expect(under7.failures.map((f) => ("ratio" in f ? f.ratio : null))).toContain(4.49);
    expect(failures("E8", "border.control", "#888F8B").result.failedChecks).toEqual([]);
    const under8 = failures("E8", "border.control", "#84908F");
    expect(under8.result.failedChecks).toEqual(["E8"]);
    expect(under8.failures.map((f) => ("ratio" in f ? f.ratio : null))).toContain(2.991);
  });

  it("the curated table is the table of tech.md section 2", () => {
    // A tripwire over every curated value: a change to one hex changes this fingerprint, so it
    // is a decision of its own, with tech.md section 2 and row 21 re-checked.
    expect(fingerprintOf(COLOR_SWATCHES)).toBe("302861f9");
  });

  it("a swatch value that breaks swatch-sets-1 throws, and bad facts throw", () => {
    const set = (
      group: "signature" | "neutral",
      name: string,
      role: string,
      mode: "light" | "dark",
      hex: string,
    ) => withSwatch(group, name, role, mode, hex);
    expect(() =>
      buildColorPalette(
        orivilo({ swatches: set("signature", "lime", "brand.ink", "light", "#16151d") }),
      ),
    ).toThrow();
    expect(() =>
      buildColorPalette(
        orivilo({ swatches: set("signature", "lime", "brand.ink", "dark", "16151D") }),
      ),
    ).toThrow();
    expect(() =>
      buildColorPalette(
        orivilo({ swatches: set("signature", "cyan", "brand.ink", "dark", "transparent") }),
      ),
    ).toThrow();
    expect(() =>
      buildColorPalette(
        orivilo({ swatches: set("neutral", "near", "border.card", "light", "#FFFFFF") }),
      ),
    ).toThrow();
    expect(() =>
      buildColorPalette(
        orivilo({ swatches: set("neutral", "near", "border.card", "dark", "transparent") }),
      ),
    ).toThrow();
    expect(() =>
      buildColorPalette(
        orivilo({ swatches: set("signature", "lime", "focus.ring", "light", "#7A22C8") }),
      ),
    ).toThrow();
    expect(() =>
      buildColorPalette(
        orivilo({ swatches: set("signature", "lime", "focus.ring", "dark", "#B07FEF") }),
      ),
    ).toThrow();
    expect(() =>
      buildColorPalette(
        orivilo({ swatches: set("signature", "cyan", "selection.bg", "light", "#FCEDF7") }),
      ),
    ).toThrow();
    expect(() =>
      buildColorPalette(
        orivilo({ swatches: set("signature", "cyan", "selection.bg", "dark", "#3A1831") }),
      ),
    ).toThrow();
    expect(() =>
      buildColorPalette(
        orivilo({ swatches: set("signature", "lime", "brand.ink", "light", "#FFF") }),
      ),
    ).toThrow();
    expect(() =>
      buildColorPalette(
        orivilo({ swatches: set("signature", "lime", "brand.ink", "light", "#16151D00") }),
      ),
    ).toThrow();
    const missing = structuredClone(COLOR_SWATCHES) as unknown as {
      neutral: { warm: Record<string, unknown> };
    };
    delete missing.neutral.warm["border.strong"];
    expect(() =>
      buildColorPalette(orivilo({ swatches: missing as unknown as Swatches })),
    ).toThrow();
    const extra = structuredClone(COLOR_SWATCHES) as unknown as {
      neutral: { warm: Record<string, unknown> };
    };
    extra.neutral.warm["text.body-soft"] = { light: "#3A394A", dark: "#3A394A" };
    expect(() => buildColorPalette(orivilo({ swatches: extra as unknown as Swatches }))).toThrow();
    const noMode = structuredClone(COLOR_SWATCHES) as unknown as {
      neutral: { cool: Record<string, Record<string, unknown>> };
    };
    delete need(noMode.neutral.cool["text.primary"]).dark;
    expect(() => buildColorPalette(orivilo({ swatches: noMode as unknown as Swatches }))).toThrow();
    const canvas = structuredClone(COLOR_SWATCHES) as unknown as {
      canvas: { bright: Record<string, unknown> };
    };
    canvas.canvas.bright["surface.canvas"] = { light: "#ffffff" };
    expect(() => buildColorPalette(orivilo({ swatches: canvas as unknown as Swatches }))).toThrow();
    expect(() => buildColorPalette(orivilo({ lineup: [] }))).toThrow();
    expect(() =>
      buildColorPalette(orivilo({ facts: { ...ORIVILO, avoid: ["Not A Slug"] } })),
    ).toThrow();
    // Names the shape does not hold: an extra top-level key, an extra set, a missing set, an extra
    // canvas key, a role under soft, a dark value under bright.
    type Tree = { [key: string]: Tree };
    const shape = (edit: (copy: Tree) => void) => {
      const copy = structuredClone(COLOR_SWATCHES) as unknown as Tree;
      edit(copy);
      return orivilo({ swatches: copy as unknown as Swatches });
    };
    const bad = (edit: (copy: Tree) => void) =>
      expect(() => buildColorPalette(shape(edit))).toThrow();
    bad((c) => void (c.extra = {}));
    bad((c) => void (need(c.signature).violet = {}));
    bad((c) => void delete need(c.signature).magenta);
    bad((c) => void (need(c.signature).teal = {}));
    bad((c) => void (need(c.neutral).hot = {}));
    bad((c) => void delete need(c.neutral).near);
    bad((c) => void delete need(c.canvas).bright);
    bad((c) => void delete need(c.canvas).soft);
    bad((c) => void (need(c.canvas).dim = {}));
    bad((c) => void (need(need(c.canvas).bright).extra = {}));
    bad((c) => void (need(need(need(c.neutral).near)["text.primary"]).mid = {}));
    bad((c) => void (need(need(c.canvas).soft)["surface.canvas"] = {}));
    bad((c) => void (need(need(need(c.canvas).bright)["surface.canvas"]).dark = {}));
    // The shipped table is itself valid.
    expect(() => buildColorPalette(orivilo({ swatches: COLOR_SWATCHES }))).not.toThrow();
  });

  it("the shipped swatches keep each pair above its floor by 0.01", () => {
    expect(PALETTE_PAIRS.filter((pair) => pair.floor === 4.5)).toHaveLength(29);
    expect(PALETTE_PAIRS.filter((pair) => pair.floor === 3)).toHaveLength(15);
    let judged = 0;
    for (const input of COLOR_PALETTE_INPUTS) {
      const { roles } = buildColorPalette(input);
      for (const pair of PALETTE_PAIRS) {
        for (const mode of ["light", "dark"] as const) {
          judged += 1;
          const ratio = contrastRatio(
            need(roles[pair.fg])[mode].slice(1),
            need(roles[pair.bg])[mode].slice(1),
          );
          expect(ratio, `${pair.fg} on ${pair.bg} ${mode}`).toBeGreaterThanOrEqual(
            pair.floor + 0.01,
          );
        }
      }
    }
    // 18 palettes x 44 pairs x 2 modes (ORV-318 row 9).
    expect(judged).toBe(1584);
  });

  it("uses the swatches it parsed", () => {
    // F1: the first read of `light` is the curated value, every later read is red. A build that
    // goes back to the object it was given after parsing would see the red one.
    const copy = structuredClone(COLOR_SWATCHES);
    let reads = 0;
    Object.defineProperty(copy.signature.lime["brand.signature"], "light", {
      enumerable: true,
      get: () => {
        reads += 1;
        return reads === 1 ? "#D9F66F" : "#FF0000";
      },
    });
    const result = buildColorPalette(orivilo({ swatches: copy }));
    expect(result.roles["brand.signature"]?.light).toBe("#D9F66F");
    expect(result.failedChecks).toEqual([]);
    expect(result.checks.find((check) => check.id === "E5")?.result).toBe("pass");
    expect(reads).toBe(1);
  });

  it("a ratio that is not a number fails", () => {
    // F2: `NaN < floor` is false, so a ratio that is not a number used to pass E7 and E8.
    const measure = vi.mocked(contrastRatio);
    const real = measure.getMockImplementation();
    measure.mockReturnValue(Number.NaN);
    try {
      const result = buildColorPalette(orivilo());
      for (const id of ["E7", "E8"]) {
        const check = need(result.checks.find((c) => c.id === id));
        expect(check.result, id).toBe("fail");
        expect(check.judged, id).toBeGreaterThan(0);
        expect(check.failures, id).toHaveLength(check.judged);
      }
      expect(result.failedChecks).toEqual(["E7", "E8"]);
      expect(result.status).toBe("invalid");
      expect(result.roles).toEqual({});
    } finally {
      measure.mockImplementation(real as (a: string, b: string) => number);
    }
  });

  it("E3 fails on a decision with no reason", () => {
    // R3: `decisionRuleSchema` asks every rule for a reason, so no input reaches E3's failure
    // path; the decision step is wrapped to hand over a signature with none.
    const decide = vi.mocked(decideColor);
    const real = need(decide.getMockImplementation());
    decide.mockImplementation((input) => {
      const result = real(input);
      const signature = need(result.evaluation.decisions.signature);
      return {
        ...result,
        evaluation: {
          ...result.evaluation,
          decisions: { ...result.evaluation.decisions, signature: { ...signature, because: [] } },
        },
      };
    });
    try {
      const result = buildColorPalette(orivilo());
      const e3 = need(result.checks.find((check) => check.id === "E3"));
      expect(e3.result).toBe("fail");
      expect(e3.failures[0]).toEqual({ item: "signature" });
      // Every other failure is a role the signature decision sets and no other reason covers: the
      // roles of the lime set, but the action roles, which carry `color.action-is-functional`.
      // A neutral or canvas role is never named.
      const named = e3.failures
        .slice(1)
        .map((failure) => String((failure as { item: string }).item));
      const bySignature = Object.keys(COLOR_SWATCHES.signature.lime).filter(
        (path) => !path.startsWith("action.") && path !== "focus.ring",
      );
      expect([...named].sort()).toEqual([...bySignature].sort());
      expect(named.length).toBeGreaterThan(0);
      expect(e3.judged).toBe(3 + PALETTE_ROLES.length);
      expect(result.failedChecks).toEqual(["E3"]);
      expect(result.status).toBe("invalid");
      expect(result.roles).toEqual({});
    } finally {
      decide.mockImplementation(real);
    }
  });

  it("the curated tables are frozen", () => {
    // F5: every nested object and array of the three exported tables, then a write that must throw.
    const before = buildColorPalette(orivilo());
    const unfrozen: string[] = [];
    const walk = (value: unknown, path: string) => {
      if (typeof value !== "object" || value === null) return;
      if (!Object.isFrozen(value)) unfrozen.push(path);
      for (const [key, inner] of Object.entries(value)) walk(inner, `${path}.${key}`);
    };
    walk(COLOR_SWATCHES, "COLOR_SWATCHES");
    walk(PALETTE_ROLES, "PALETTE_ROLES");
    walk(PALETTE_PAIRS, "PALETTE_PAIRS");
    expect(unfrozen).toEqual([]);
    expect(() => {
      COLOR_SWATCHES.signature.lime["brand.signature"].light = "#FF0000";
    }).toThrow(TypeError);
    expect(() => (PALETTE_ROLES as string[]).push("x")).toThrow(TypeError);
    expect(() => {
      need((PALETTE_PAIRS as unknown as { floor: number }[])[0]).floor = 1;
    }).toThrow(TypeError);
    expect(buildColorPalette(orivilo())).toEqual(before);
  });

  it("an unknown decision value never resolves", () => {
    // S2: a rule that sets `signature` to a value outside COLOR_DECISIONS is refused at the door.
    const violet = {
      schemaVersion: "1.0",
      version: 1,
      topic: "color",
      id: "color.fixture.violet",
      priority: 99,
      when: { always: true },
      then: [{ set: "signature", to: "violet" }],
      because: ["color.audit-the-category"],
    } as unknown as DecisionRule;
    let thrown: unknown;
    try {
      buildColorPalette(orivilo({ rules: [violet, ...COLOR_RULES] }));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ZodError);
    expect((thrown as ZodError).issues.map((issue) => issue.path.join("."))).toContain(
      "rules.0.then.0.to",
    );
  });

  it("the ids the palette adds are in the corpus", () => {
    // S5: the palette adds `color.action-is-functional` to a role and `color.semantics-separate`
    // to the contract roles; each must be in the corpus it was given.
    for (const id of ["color.action-is-functional", "color.semantics-separate"]) {
      const result = buildColorPalette(
        orivilo({ knowledgeIds: COLOR_KNOWLEDGE_IDS.filter((known) => known !== id) }),
      );
      expect(result.status, id).toBe("invalid");
      expect(result.roles, id).toEqual({});
      expect(
        result.issues.some((issue) => issue.detail.includes(id)),
        id,
      ).toBe(true);
    }
    // Rules that do not cite `color.semantics-separate` leave the palette to name it alone.
    const citing = (id: string, set: "signature" | "neutral" | "canvas", to: string) =>
      ({
        schemaVersion: "1.0",
        version: 1,
        topic: "color",
        id,
        priority: 50,
        when: { always: true },
        then: [{ set, to }],
        because: ["color.audit-the-category"],
      }) as DecisionRule;
    const quiet = [
      citing("color.fixture.signature", "signature", "lime"),
      citing("color.fixture.neutral", "neutral", "near"),
      citing("color.fixture.canvas", "canvas", "soft"),
    ];
    const withoutRules = COLOR_KNOWLEDGE_IDS.filter((id) => id !== "color.semantics-separate");
    expect(
      buildColorPalette(orivilo({ rules: quiet, knowledgeIds: COLOR_KNOWLEDGE_IDS })).status,
    ).toBe("resolved");
    const alone = buildColorPalette(orivilo({ rules: quiet, knowledgeIds: withoutRules }));
    expect(alone.status).toBe("invalid");
    expect(alone.roles).toEqual({});
    expect(alone.issues).toEqual([expect.objectContaining({ problem: "unknown-knowledge" })]);
    expect(alone.issues[0]?.detail).toContain("color.semantics-separate");
    expect(buildColorPalette(orivilo({ knowledgeIds: COLOR_KNOWLEDGE_IDS })).status).toBe(
      "resolved",
    );
  });

  // The four modules the colour node is made of; both scans below read all of them.
  const SOURCES = {
    "color-palette.ts": paletteSource,
    "color-rules.ts": rulesSource,
    "color-audit.ts": auditSource,
    "color-knowledge.ts": knowledgeSource,
  };

  it("the colour modules are pure", () => {
    expect(Object.keys(SOURCES)).toEqual([
      "color-palette.ts",
      "color-rules.ts",
      "color-audit.ts",
      "color-knowledge.ts",
    ]);
    // S3: the lines a pure module must not hold: a dynamic import(), require(), a node: import,
    // a clock (`Date.now`, `new Date`, `Date()`, `performance.now`), a random value, the network
    // and the environment.
    const IMPURE =
      /\bimport\s*\(|\brequire\s*\(|\bfrom\s*["']node:|\bDate\.now\b|\bnew\s+Date\b|\bDate\s*\(|\bperformance\.now\b|\bMath\.random\b|\bcrypto\.|\bfetch\s*\(|\bprocess\.env\b/;
    const samples = [
      'import("x")',
      'require("x")',
      'from "node:fs"',
      "Date.now()",
      "new Date()",
      "new Date;",
      "Date()",
      "performance.now()",
      "Math.random()",
      "crypto.randomUUID()",
      'fetch("x")',
      "process.env.X",
    ];
    for (const sample of samples) expect(IMPURE.test(sample), sample).toBe(true);
    for (const [name, source] of Object.entries(SOURCES)) {
      const hits = source.split("\n").filter((line) => IMPURE.test(line));
      expect(hits, name).toEqual([]);
    }
  });

  it("stays pure and imports only its siblings and zod", () => {
    // Import forms the scan reads: a single-line import, a multi-line import, a side-effect
    // import, a dynamic import() and an export ... from. Allowed: `zod`, a sibling `./<name>` whose
    // name does not start with a dot (`./..` and `./.` are refused) and `./measures/page` by name.
    const specifiers = (source: string) =>
      [...source.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"']+)["']/g)].map((m) => m[1]);
    const allowed = (specifier: string | undefined) =>
      specifier === "zod" ||
      specifier === "./measures/page" ||
      /^\.\/(?!\.)[^/]+$/.test(specifier ?? "");
    const forms = (specifier: string): [string, string][] => [
      [`import { x } from "${specifier}";`, "a single-line import"],
      [`import {\n  x,\n} from "${specifier}";`, "a multi-line import"],
      [`import "${specifier}";`, "a side-effect import"],
      [`const m = await import("${specifier}");`, "a dynamic import()"],
      [`export { y } from '${specifier}';`, "an export ... from"],
    ];
    for (const specifier of [
      "./../../db/src",
      "./measures/../../db",
      "../rules",
      "@orivilo/db",
      "node:fs",
      "./..",
      "./.",
    ]) {
      for (const [sample, form] of forms(specifier)) {
        expect(specifiers(sample), `${form}: ${specifier}`).toEqual([specifier]);
        expect(allowed(specifiers(sample)[0]), `${form}: ${specifier}`).toBe(false);
      }
    }
    for (const specifier of ["zod", "./color-audit", "./measures/page"]) {
      for (const [sample, form] of forms(specifier)) {
        expect(allowed(specifiers(sample)[0]), `${form}: ${specifier}`).toBe(true);
      }
    }
    for (const [name, source] of Object.entries(SOURCES)) {
      const found = specifiers(source);
      expect(found.length, name).toBeGreaterThan(0);
      expect(
        found.filter((specifier) => !allowed(specifier)),
        name,
      ).toEqual([]);
    }
  });
});
