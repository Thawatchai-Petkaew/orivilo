/**
 * The contrast contract (spec E0-5): every derived pair meets its floor under the neutral set, every
 * profile and every brand profile in both modes, every semantic colour is paired or exempt with a reason, the pairs
 * declared in semantic.json are a subset of the derived set, and a broken value is caught.
 *
 * ORV-322 and ADR 0024 split the control boundary out: `BOUNDARY_RULES` (a closed list of four pairs)
 * is reported with no floor under the four Studio sets and floored at 3.0 for a palette profile.
 * The surface ladder of `uil-layer-1` is held here at 1.07, exact ratio.
 */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { luminance } from "../foundations/contrast";
import { BRAND_PROFILES, CONTRAST_SETS, PROFILE_IDS } from "../profiles/index";
import {
  BOUNDARY_RULES,
  EXEMPT,
  PAIR_RULES,
  boundaryPairs,
  checkContrast,
  reportBoundary,
  semanticPairs,
  staleExemptions,
  unexplainedColours,
} from "./contrast-pairs";
import { MODES, TokenSet, tokens } from "./index";
import component from "./source/component.json" with { type: "json" };
import primitives from "./source/primitives.json" with { type: "json" };
import semantic from "./source/semantic.json" with { type: "json" };

describe("the pair set", () => {
  it("the contrast sets are neutral, every profile and every brand profile", () => {
    expect(CONTRAST_SETS.map((s) => s.id)).toEqual([
      ...PROFILE_IDS,
      ...BRAND_PROFILES.map((p) => p.id),
    ]);
  });

  it("covers text on every surface and the control boundaries", () => {
    const pairs = semanticPairs(tokens);
    expect(pairs.length).toBeGreaterThanOrEqual(60);
    const keys = new Set(pairs.map((p) => `${p.fg}|${p.bg}`));
    for (const fg of ["text.primary", "text.secondary"]) {
      for (const bg of ["surface.card", "surface.hover", "surface.selected", "surface.sunken"]) {
        expect(keys.has(`${fg}|${bg}`), `${fg} on ${bg}`).toBe(true);
      }
    }
    expect(keys.has("text.on-action|action.primary-press")).toBe(true);
    expect(keys.has("feedback.danger.fg|feedback.danger.surface")).toBe(true);
    expect(keys.has("border.strong|surface.card")).toBe(true);
    expect(keys.has("border.error|surface.canvas")).toBe(true);
    expect(keys.has("brand.dot-small|surface.canvas")).toBe(true);
    expect(PAIR_RULES.every((r) => r.floor === 4.5 || r.floor === 3)).toBe(true);
  });

  it("pairs the small-dot token with the page canvas alone, at the UI floor, under the rule's wording", () => {
    const own = semanticPairs(tokens).filter((p) => p.fg === "brand.dot-small");
    expect(own.map((p) => `${p.fg}|${p.bg}|${p.floor}`)).toEqual([
      "brand.dot-small|surface.canvas|3",
    ]);
    expect(own[0]?.where).toBe("the logo's small-form dot on the page");
  });

  it("includes every pair semantic.json declares with a floor, at that floor or higher", () => {
    const pairs = semanticPairs(tokens);
    for (const token of tokens.layer("semantic")) {
      if (!token.contrast?.floor) continue;
      const found = pairs.find((p) => p.fg === token.path && p.bg === token.contrast?.against);
      expect(found, `${token.path} on ${token.contrast.against}`).toBeDefined();
      expect(found?.floor ?? 0).toBeGreaterThanOrEqual(token.contrast.floor);
    }
  });

  it("names every semantic colour token in a pair or in the exemption list, and nothing else", () => {
    for (const { id, set } of CONTRAST_SETS) {
      expect(unexplainedColours(set), `${id}: unexplained`).toEqual([]);
      expect(staleExemptions(set), `${id}: stale exemptions`).toEqual([]);
    }
    for (const reason of Object.values(EXEMPT)) expect(reason.length).toBeGreaterThan(10);
  });
});

describe("every pair meets its floor", () => {
  for (const r of checkContrast(CONTRAST_SETS, { boundary: "report" })) {
    it(`${r.profile} ${r.mode}: ${r.fg} on ${r.bg} is at least ${r.floor} (${r.where})`, () => {
      expect(r.ratio, `${r.fgValue} on ${r.bgValue}`).not.toBeNull();
      expect(r.ratio ?? 0, `${r.fgValue} on ${r.bgValue}`).toBeGreaterThanOrEqual(r.floor);
    });
  }
});

describe("the check", () => {
  it("fails when a value is pushed under its floor", () => {
    const broken = structuredClone(semantic) as typeof semantic;
    broken.text.secondary.$value.dark = "{color.gray.700}";
    const results = checkContrast(
      [{ id: "broken", set: new TokenSet(primitives, broken, component) }],
      { boundary: "report" },
    );
    const failed = results.filter((r) => !r.pass);
    expect(failed.length).toBeGreaterThan(0);
    expect(failed.every((r) => r.mode === "dark" && r.fg === "text.secondary")).toBe(true);
    expect(MODES).toEqual(["light", "dark"]);
  });

  it("fails on a value that is not a colour", () => {
    const broken = structuredClone(semantic) as typeof semantic;
    broken.text.primary.$value.light = "{color.white}";
    broken.surface.canvas.$value.light = "{opacity.disabled}";
    const set = new TokenSet(primitives, broken, component);
    const result = checkContrast([{ id: "broken", set }], { boundary: "report" }).find(
      (r) => r.mode === "light" && r.fg === "text.primary" && r.bg === "surface.canvas",
    );
    expect(result?.ratio).toBeNull();
    expect(result?.pass).toBe(false);
  });
});

/**
 * ADR 0024 decision 1 and 5, `uil-contrast-1`. The relaxed semantic pairs are one closed list, in
 * the order the ADR names them; every other non-text pair that carries meaning keeps floor 3.
 */
const KEPT_AT_THREE = [
  "border.strong",
  "border.error",
  "action.primary",
  "action.destructive",
  "focus.ring",
  "brand.dot-small",
  "canvas.selection",
  "port.text",
  "port.image",
  "port.palette",
  "port.type",
  "port.profile",
  "edge.stroke",
  "edge.stroke-hover",
  "edge.stroke-selected",
  "edge.stroke-invalid",
  "edge.stroke-stale",
  "ai.gradient-start",
  "ai.gradient-end",
] as const;

describe("the boundary lists (ADR 0024, ORV-322)", () => {
  it("BOUNDARY_RULES is exactly border.control and border.control-hover on the page and on a card", () => {
    expect(BOUNDARY_RULES).toHaveLength(1);
    expect(BOUNDARY_RULES[0]?.fg).toEqual(["border.control", "border.control-hover"]);
    expect(BOUNDARY_RULES[0]?.on).toEqual(["surface.canvas", "surface.card"]);
    expect(boundaryPairs().map((p) => `${p.fg}|${p.bg}`)).toEqual([
      "border.control|surface.canvas",
      "border.control|surface.card",
      "border.control-hover|surface.canvas",
      "border.control-hover|surface.card",
    ]);
  });

  it("floors no boundary pair in the Studio sets: none is in semanticPairs", () => {
    const floored = new Set(semanticPairs(tokens).map((p) => `${p.fg}|${p.bg}`));
    for (const pair of boundaryPairs()) {
      expect(floored.has(`${pair.fg}|${pair.bg}`), `${pair.fg} on ${pair.bg}`).toBe(false);
    }
  });

  it("declares the two boundary tokens in semantic.json with no floor", () => {
    expect(semantic.border.control.$extensions.orivilo.contrast.floor).toBeNull();
    expect(semantic.border["control-hover"].$extensions.orivilo.contrast.floor).toBeNull();
  });

  it("keeps the 19 names of W3 at floor 3 in semantic.json and in the pairs", () => {
    const declared = new Map(
      tokens
        .layer("semantic")
        .filter((t) => t.contrast)
        .map((t) => [t.path, t.contrast?.floor ?? null]),
    );
    const pairs = semanticPairs(tokens);
    expect(KEPT_AT_THREE).toHaveLength(19);
    for (const name of KEPT_AT_THREE) {
      expect(declared.get(name), `${name} declares floor 3`).toBe(3);
      const own = pairs.filter((p) => p.fg === name);
      expect(own.length, `${name} has a pair`).toBeGreaterThan(0);
      for (const pair of own) expect(pair.floor, `${name} on ${pair.bg}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("holds every floor at 4.5 or 3, and no text pair under 4.5", () => {
    for (const pair of semanticPairs(tokens)) {
      expect([4.5, 3], `${pair.fg} on ${pair.bg}`).toContain(pair.floor);
      if (pair.fg.startsWith("text.") || pair.fg.startsWith("feedback."))
        expect(pair.floor, `${pair.fg} on ${pair.bg}`).toBe(4.5);
    }
  });

  it("counts 108 floored semantic pairs and 4 boundary pairs", () => {
    expect(semanticPairs(tokens)).toHaveLength(108);
    expect(boundaryPairs()).toHaveLength(4);
  });

  it("floors the boundary pairs at 3 only when asked, as a palette profile is", () => {
    const broken = structuredClone(semantic) as typeof semantic;
    // A set whose hairline and outline both reach 3.0, but whose light outline is then pushed to 1.0.
    broken.border["control-hover"].$value = { light: "{color.gray.500}", dark: "{color.gray.500}" };
    broken.border.control.$value = { light: "{color.gray.100}", dark: "{color.gray.500}" };
    const set = new TokenSet(primitives, broken, component);
    const sets = [{ id: "broken", set }];
    const asReport = checkContrast(sets, { boundary: "report" });
    expect(asReport.filter((r) => !r.pass)).toEqual([]);
    expect(asReport.some((r) => r.fg === "border.control")).toBe(false);
    const asFloor = checkContrast(sets, { boundary: "floor" });
    const failed = asFloor.filter((r) => !r.pass);
    expect(failed.map((r) => `${r.mode} ${r.fg} on ${r.bg}`).sort()).toEqual([
      "light border.control on surface.canvas",
      "light border.control on surface.card",
    ]);
    expect(
      asFloor.filter((r) => r.fg === "border.control" || r.fg === "border.control-hover"),
    ).toHaveLength(8);
    for (const r of asFloor.filter((r) => r.fg.startsWith("border.control"))) {
      expect(r.floor).toBe(3);
    }
  });

  it("reports 4 pairs x 4 sets x 2 modes with a ratio and no floor, null where the edge is none", () => {
    const rows = reportBoundary(CONTRAST_SETS);
    expect(rows).toHaveLength(32);
    const control = rows.filter((r) => r.fg === "border.control");
    expect(control.every((r) => r.ratio === null && r.fgValue === "transparent")).toBe(true);
    const hover = rows.find(
      (r) =>
        r.profile === "neutral" &&
        r.mode === "light" &&
        r.fg === "border.control-hover" &&
        r.bg === "surface.card",
    );
    expect(hover?.fgValue.toUpperCase()).toBe("#C6C6C6");
    expect(hover?.ratio).toBe(1.7);
    for (const r of rows) expect(r).not.toHaveProperty("floor");
  });

  it("counts a boundary pair as covered, so the two boundary tokens are not unexplained", () => {
    for (const { set } of CONTRAST_SETS) {
      const unexplained = unexplainedColours(set);
      expect(unexplained).not.toContain("border.control");
      expect(unexplained).not.toContain("border.control-hover");
    }
  });
});

/**
 * `uil-layer-1` (spec D1): the floor between two adjacent steps of the ladder is 1.07, exact ratio
 * (the package's `contrastRatio` rounds to one decimal, which hides a step of 1.07). Three pairs under
 * every set of `CONTRAST_SETS` in both modes, and hover on the fill in the two sets that restate no
 * surface (neutral and orivilo).
 */
const LADDER_FLOOR = 1.07;

function exactRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  if (la === null || lb === null) throw new Error(`not a colour: ${a} or ${b}`);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

const LADDER_PAIRS = [
  ["surface.card", "surface.canvas"],
  ["surface.sunken", "surface.card"],
  ["surface.sunken", "surface.canvas"],
] as const;
const HOVER_PAIR = ["surface.hover", "surface.sunken"] as const;

function valueOf(set: TokenSet, path: string, mode: (typeof MODES)[number]): string {
  const token = set.get("semantic", path);
  if (!token) throw new Error(`no semantic token ${path}`);
  return String(set.resolve(token, mode).value);
}

function ladderFindings(sets: readonly { id: string; set: TokenSet }[]): string[] {
  const found: string[] = [];
  for (const { id, set } of sets) {
    const pairs: (readonly [string, string])[] = [...LADDER_PAIRS];
    if (id === "neutral" || id === "orivilo") pairs.push(HOVER_PAIR);
    for (const mode of MODES) {
      for (const [fg, bg] of pairs) {
        const ratio = exactRatio(valueOf(set, fg, mode), valueOf(set, bg, mode));
        if (ratio < LADDER_FLOOR)
          found.push(`${id} ${mode}: ${fg} on ${bg} is ${ratio.toFixed(4)}`);
      }
    }
  }
  return found;
}

describe("the surface ladder (ORV-322, uil-layer-1)", () => {
  it("holds card on page, fill on card and fill on page at 1.07 exact under every set and mode", () => {
    expect(ladderFindings(CONTRAST_SETS)).toEqual([]);
  });

  it("holds hover on the fill at 1.07 under neutral and orivilo", () => {
    const sets = CONTRAST_SETS.filter((s) => s.id === "neutral" || s.id === "orivilo");
    expect(sets).toHaveLength(2);
    expect(ladderFindings(sets)).toEqual([]);
  });

  it("fails a sample whose light fill is color.neutral.100: 1.03 on paper is not a step", () => {
    const broken = structuredClone(semantic) as typeof semantic;
    broken.surface.sunken.$value.light = "{color.neutral.100}";
    const findings = ladderFindings([
      { id: "neutral", set: new TokenSet(primitives, broken, component) },
    ]);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatch(/^neutral light: surface\.sunken on surface\.canvas is 1\.02\d+$/);
  });

  it("fails a card that equals the page", () => {
    const broken = structuredClone(semantic) as typeof semantic;
    broken.surface.card.$value.dark = "{color.gray.900}";
    const findings = ladderFindings([
      { id: "neutral", set: new TokenSet(primitives, broken, component) },
    ]);
    expect(findings).toContain("neutral dark: surface.card on surface.canvas is 1.0000");
  });

  it("states the exact floor at 1.07 and not at one decimal: 1.06 fails", () => {
    expect(LADDER_FLOOR).toBe(1.07);
    expect(LADDER_PAIRS.map(([fg, bg]) => `${fg} on ${bg}`)).toEqual([
      "surface.card on surface.canvas",
      "surface.sunken on surface.card",
      "surface.sunken on surface.canvas",
    ]);
    expect(HOVER_PAIR).toEqual(["surface.hover", "surface.sunken"]);
    expect(exactRatio("#EAEAEA", "#F4F4F4")).toBeGreaterThan(LADDER_FLOOR);
    expect(exactRatio("#F1F1F1", "#F4F4F4")).toBeLessThan(LADDER_FLOOR);
    expect(Math.round(exactRatio("#F1F1F1", "#F4F4F4") * 10) / 10).toBe(1);
  });
});

/**
 * ADR 0024 decision 4 and spec row 5: what `pnpm contrast` prints. The last two lines hold the
 * counts of W4 and the no-claim; a boundary pair is listed by name with its ratio and no pass or fail.
 */
describe("the contrast script (ORV-322 row 5)", () => {
  const script = path.join(import.meta.dirname, "../../scripts/check-contrast.ts");
  const output = () =>
    execFileSync(process.execPath, [script], {
      encoding: "utf8",
      cwd: path.join(import.meta.dirname, "../.."),
    });

  it("prints the two lines of tech notes 13.5, with 0 under floor and the no-claim", () => {
    const lines = output().trimEnd().split("\n");
    expect(lines.slice(-2)).toEqual([
      "108 semantic pairs x 4 sets x 2 modes = 864 checks; 334 recipe pairs x 4 x 2 = 2672 checks; 0 under floor, 0 unexplained; lowest 3.1 (focus.ring on surface.sunken, friendly light)",
      "4 semantic and 26 recipe boundary pairs x 4 x 2 = 240 reported with no floor (ADR 0024); no claim of WCAG 2.2 SC 1.4.11",
    ]);
  }, 60_000);

  it("lists each boundary pair by name with its ratios and no pass or fail", () => {
    const lines = output()
      .split("\n")
      .filter((l) => l.startsWith("report"));
    expect(lines).toHaveLength(30);
    expect(lines.some((l) => l.includes("border.control-hover on surface.card"))).toBe(true);
    for (const l of lines) expect(l).not.toMatch(/\b(pass|FAIL)\b/);
  }, 60_000);
});
