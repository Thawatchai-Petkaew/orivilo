/**
 * The contrast contract (spec E0-5): every derived pair meets its floor under the neutral set, every
 * profile and every brand profile in both modes, every semantic colour is paired or exempt with a reason, the pairs
 * declared in semantic.json are a subset of the derived set, and a broken value is caught.
 *
 * ORV-322 and ADR 0024 split the control boundary out: `BOUNDARY_RULES` (a closed list of four pairs)
 * is reported with no floor under the four Studio sets and floored at 3.0 for a palette profile.
 * The surface ladder of `uil-layer-1` is held here at 1.07, exact ratio.
 */
import { execFileSync, spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { luminance } from "../foundations/contrast";
import { BRAND_PROFILES, CONTRAST_SETS, PROFILE_IDS } from "../profiles/index";
import {
  BOUNDARY_RULES,
  EXEMPT,
  PAIR_RULES,
  RIM_RULES,
  TRANSLUCENT_RULES,
  boundaryPairs,
  checkContrast,
  checkTranslucent,
  exactRatio as exactRatioOf,
  mixOver,
  parseRgb,
  reportBoundary,
  reportRim,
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

  it("prints the two lines of tech notes 34.7, with 0 under floor and the no-claim", () => {
    const lines = output().trimEnd().split("\n");
    expect(lines.slice(-2)).toEqual([
      "108 semantic pairs x 4 sets x 2 modes = 864 checks; 336 recipe pairs x 4 x 2 = 2688 checks; 25 translucent pairs = 160 checks over their worst backdrop; 0 under floor, 0 unexplained; lowest 3.1 (focus.ring on surface.sunken, friendly light)",
      "4 semantic, 26 recipe boundary and 22 rim pairs x 4 x 2 = 416 reported with no floor (ADR 0024); no claim of WCAG 2.2 SC 1.4.11",
    ]);
  }, 60_000);

  it("lists each boundary and rim pair by name with its ratios and no pass or fail: 52 report lines", () => {
    const lines = output()
      .split("\n")
      .filter((l) => l.startsWith("report"));
    expect(lines).toHaveLength(52);
    expect(lines.some((l) => l.includes("border.control-hover on surface.card"))).toBe(true);
    for (const l of lines) expect(l).not.toMatch(/\b(pass|FAIL)\b/);
  }, 60_000);

  // Tech notes 34.7: a translucent pair under its floor prints a FAIL line, counts in the `under
  // floor` figure and fails the build. A loader hook rewrites `opacity.glass` to 0.72, round 1's
  // share (spec W2), as the script reads the token sources; no file changes.
  it("fails the build on a translucent pair under its floor: FAIL lines, the count and the exit code", () => {
    const hook = `export async function load(url, context, nextLoad) {
      const result = await nextLoad(url, context);
      if (!url.endsWith("/tokens/source/primitives.json")) return result;
      const source = JSON.parse(String(result.source));
      source.opacity.glass.$value = 0.72;
      return { ...result, source: JSON.stringify(source) };
    }`;
    const register = `import { register } from "node:module"; register("data:text/javascript,${encodeURIComponent(hook)}");`;
    const run = spawnSync(
      process.execPath,
      ["--import", `data:text/javascript,${encodeURIComponent(register)}`, script],
      { encoding: "utf8", cwd: path.join(import.meta.dirname, "../..") },
    );
    expect(run.status).toBe(1);
    const fails = run.stdout.split("\n").filter((l) => l.startsWith("FAIL") && l.includes(" | "));
    expect(fails.length).toBeGreaterThan(0);
    expect(
      fails.some((l) =>
        l.includes("CanvasControls | text.secondary 3.40 / 4.5  (lowest over black)"),
      ),
    ).toBe(true);
    expect(run.stdout).toContain(`; ${fails.length} under floor, 0 unexplained;`);
  }, 60_000);

  it("prints one rim line per rule, stop and parent: 22, two decimals, per set and mode", () => {
    const rim = output()
      .split("\n")
      .filter((l) => l.startsWith("report  rim | "));
    expect(rim).toHaveLength(22);
    expect(rim[0]).toMatch(
      /^report {2}rim \| container start on surface\.card over surface\.canvas {2}neutral: light 1\.10, dark 1\.46; professional: light \d\.\d\d, dark \d\.\d\d; friendly: .*; orivilo: .*$/,
    );
    expect(rim.at(-1)).toContain("panel end on surface.card over backdrop.ground");
  }, 60_000);
});

/**
 * Round 2 (tech notes section 34.1): the rim is reported by name with no floor. `RIM_RULES` is a
 * closed list of six rules; each stop is mixed into the ground (the colour at its share, then the
 * ground at the rest, unrounded), and its exact ratio on each parent is reported to two decimals.
 */
describe("the rim report (ORV-322 round 2, uil-contrast-1)", () => {
  it("is exactly the six rules of 34.1, in order, each with its ground and parents", () => {
    expect(RIM_RULES.map((r) => [r.kind, r.ground, ...r.on])).toEqual([
      ["container", "surface.card", "surface.canvas", "surface.board"],
      ["control", "surface.sunken", "surface.canvas", "surface.card"],
      ["check", "surface.sunken", "surface.canvas", "surface.card", "surface.sunken"],
      ["float", "surface.raised", "surface.card", "surface.canvas"],
      ["float", "surface.card", "surface.board"],
      ["panel", "surface.card", "backdrop.ground"],
    ]);
  });

  const rows = reportRim(CONTRAST_SETS);
  const at = (
    set: string,
    mode: (typeof MODES)[number],
    kind: string,
    ground: string,
    on: string,
    stop: "start" | "end",
  ) => {
    const row = rows.find(
      (r) =>
        r.profile === set &&
        r.mode === mode &&
        r.kind === kind &&
        r.ground === ground &&
        r.on === on &&
        r.stop === stop,
    );
    if (!row) throw new Error(`no rim row ${set} ${mode} ${kind} ${ground} ${on} ${stop}`);
    return row.ratio.toFixed(2);
  };

  it("reports 22 pairs x 4 sets x 2 modes with a ratio and no floor or pass", () => {
    expect(rows).toHaveLength(22 * 4 * 2);
    for (const r of rows) {
      expect(r).not.toHaveProperty("floor");
      expect(r).not.toHaveProperty("pass");
      expect(r.ratio).toBeGreaterThanOrEqual(1);
    }
  });

  /** Neutral, light then dark, top then bottom, from the table of 34.1. */
  const NEUTRAL: readonly (readonly [string, string, string, string[]])[] = [
    ["container", "surface.card", "surface.canvas", ["1.10", "1.07", "1.46", "1.18"]],
    ["container", "surface.card", "surface.board", ["1.13", "1.04", "1.64", "1.32"]],
    ["control", "surface.sunken", "surface.canvas", ["1.23", "1.09", "1.46", "1.18"]],
    ["control", "surface.sunken", "surface.card", ["1.35", "1.20", "1.35", "1.09"]],
    ["check", "surface.sunken", "surface.canvas", ["1.39", "1.66", "2.27", "1.61"]],
    ["check", "surface.sunken", "surface.card", ["1.53", "1.83", "2.09", "1.48"]],
    ["check", "surface.sunken", "surface.sunken", ["1.28", "1.52", "1.92", "1.36"]],
    ["float", "surface.raised", "surface.card", ["1.00", "1.32", "1.66", "1.12"]],
    ["float", "surface.raised", "surface.canvas", ["1.10", "1.20", "1.80", "1.21"]],
    ["float", "surface.card", "surface.board", ["1.13", "1.14", "2.02", "1.36"]],
    ["panel", "surface.card", "backdrop.ground", ["1.20", "1.20", "2.02", "1.36"]],
  ];

  it("matches the neutral columns of 34.1, to the two decimals", () => {
    for (const [kind, ground, on, [lt, lb, dt, db]] of NEUTRAL) {
      const label = `${kind} on ${ground} over ${on}`;
      expect(
        [
          at("neutral", "light", kind, ground, on, "start"),
          at("neutral", "light", kind, ground, on, "end"),
          at("neutral", "dark", kind, ground, on, "start"),
          at("neutral", "dark", kind, ground, on, "end"),
        ],
        label,
      ).toEqual([lt, lb, dt, db]);
    }
  });

  it("matches the extremes of the other sets (34.1, last column)", () => {
    expect([
      at("professional", "light", "container", "surface.card", "surface.canvas", "start"),
      at("professional", "light", "container", "surface.card", "surface.canvas", "end"),
      at("professional", "dark", "container", "surface.card", "surface.canvas", "start"),
      at("professional", "dark", "container", "surface.card", "surface.canvas", "end"),
      at("friendly", "light", "container", "surface.card", "surface.board", "start"),
      at("friendly", "light", "container", "surface.card", "surface.board", "end"),
      at("professional", "dark", "check", "surface.sunken", "surface.canvas", "start"),
      at("friendly", "dark", "check", "surface.sunken", "surface.canvas", "start"),
      at("professional", "dark", "float", "surface.card", "surface.board", "start"),
    ]).toEqual(["1.07", "1.10", "1.87", "1.50", "1.17", "1.00", "3.33", "3.37", "2.75"]);
  });

  it("names the ten rim colours, so none is unexplained and none is exempt", () => {
    const named = RIM_RULES.map((r) => r.kind);
    expect(new Set(named)).toEqual(new Set(["container", "control", "check", "float", "panel"]));
    for (const { id, set } of CONTRAST_SETS) {
      const unexplained = unexplainedColours(set).filter((path) => path.startsWith("rim."));
      expect(unexplained, id).toEqual([]);
    }
    expect(Object.keys(EXEMPT).filter((path) => path.startsWith("rim."))).toEqual([]);
  });
});

/**
 * Round 2 (tech notes section 34.2, `uil-translucent-1`): text on a translucent surface holds its
 * floor over its worst backdrop. A closed list of ten entries, 25 pairs, 160 checks.
 */
describe("text on glass (ORV-322 round 2, uil-translucent-1)", () => {
  it("is the ten entries of 34.2, in order, with 25 foregrounds", () => {
    expect(TRANSLUCENT_RULES.map((r) => r.member)).toEqual([
      "NodeToolbar",
      "CanvasControls",
      "BlockLibrary",
      "CommandMenu",
      "TaskBar",
      "MiniMap",
      "Note card",
      "Card top panel",
      "Toast action",
      "Toast action, hover",
    ]);
    expect(TRANSLUCENT_RULES.flatMap((r) => r.fg)).toHaveLength(25);
    expect(TRANSLUCENT_RULES.map((r) => [r.surface, r.opacity, r.modes.join("+")])).toEqual([
      ["surface.card", "elevation.glass.opacity", "light+dark"],
      ["surface.card", "elevation.glass.opacity", "light+dark"],
      ["surface.card", "elevation.glass.opacity", "light+dark"],
      ["surface.raised", "elevation.glass.opacity", "light+dark"],
      ["surface.card", "elevation.glass.dock-opacity", "light"],
      ["surface.card", "elevation.glass.dock-opacity", "light"],
      ["surface.card", "elevation.glass.opacity", "light+dark"],
      ["surface.card", "elevation.glass.panel-opacity", "light"],
      ["text.on-inverse", "opacity.inverse-fill", "light+dark"],
      ["text.on-inverse", "opacity.inverse-fill-hover", "light+dark"],
    ]);
  });

  it("holds the floors of 34.2: text at 4.5, disabled labels and the mini map's marks at 3", () => {
    const floors = TRANSLUCENT_RULES.map((r) => r.fg.map(([path, floor]) => `${path} ${floor}`));
    expect(floors).toEqual([
      ["text.primary 4.5", "text.disabled 3"],
      ["text.primary 4.5", "text.secondary 4.5", "text.disabled 3"],
      ["text.primary 4.5", "text.secondary 4.5"],
      ["text.primary 4.5", "text.secondary 4.5", "text.placeholder 4.5", "text.disabled 3"],
      [
        "text.primary 4.5",
        "text.secondary 4.5",
        "status.running 4.5",
        "feedback.success.fg 4.5",
        "feedback.danger.fg 4.5",
      ],
      ["border.strong 3", "canvas.selection 3", "text.tertiary 3"],
      ["text.primary 4.5", "text.secondary 4.5"],
      ["text.primary 4.5", "text.secondary 4.5"],
      ["text.on-inverse 4.5"],
      ["text.on-inverse 4.5"],
    ]);
  });

  const results = checkTranslucent(CONTRAST_SETS);

  it("runs 160 checks and none is under its floor", () => {
    expect(results).toHaveLength(160);
    const failed = results.filter((r) => !r.pass);
    expect(
      failed.map((r) => `${r.member} ${r.profile} ${r.mode} ${r.fg} ${r.ratio.toFixed(2)}`),
    ).toEqual([]);
  });

  it("lists the backdrops of the board set, the command's six and the panel's three", () => {
    const board = [
      "surface.board",
      "surface.card",
      "surface.sunken",
      "canvas.selection",
      { primitive: "color.black" },
      { primitive: "color.white" },
    ];
    const by = (member: string) => TRANSLUCENT_RULES.find((r) => r.member === member)?.backdrops;
    for (const member of ["NodeToolbar", "CanvasControls", "BlockLibrary", "TaskBar", "MiniMap"])
      expect(by(member), member).toEqual(board);
    expect(by("CommandMenu")).toEqual([
      "surface.canvas",
      "surface.card",
      "surface.board",
      { mix: "surface.scrim", share: "opacity.scrim", over: "surface.board" },
      { primitive: "color.black" },
      { primitive: "color.white" },
    ]);
    expect(by("Note card")).toEqual([
      "surface.board",
      "surface.card",
      "surface.sunken",
      { primitive: "color.black" },
      { primitive: "color.white" },
    ]);
    expect(by("Card top panel")).toEqual([
      "backdrop.ground",
      { mix: "backdrop.glow-start", share: "backdrop.glow-start-opacity", over: "backdrop.ground" },
      { mix: "backdrop.glow-end", share: "backdrop.glow-end-opacity", over: "backdrop.ground" },
    ]);
    expect(by("Toast action")).toEqual(["surface.inverse"]);
  });

  /** The lowest ratio of each foreground over every set, as 34.2 prints it: [member, fg, mode, ratio]. */
  const WORST: readonly (readonly [string, string, "light" | "dark", string])[] = [
    ["NodeToolbar", "text.primary", "light", "14.25"],
    ["NodeToolbar", "text.disabled", "light", "3.12"],
    ["NodeToolbar", "text.primary", "dark", "9.60"],
    ["NodeToolbar", "text.disabled", "dark", "3.11"],
    ["CanvasControls", "text.secondary", "light", "4.69"],
    ["CanvasControls", "text.secondary", "dark", "4.88"],
    ["BlockLibrary", "text.primary", "light", "14.25"],
    ["BlockLibrary", "text.secondary", "light", "4.69"],
    ["CommandMenu", "text.primary", "light", "13.81"],
    ["CommandMenu", "text.secondary", "light", "4.57"],
    ["CommandMenu", "text.placeholder", "light", "4.57"],
    ["CommandMenu", "text.disabled", "light", "3.03"],
    ["CommandMenu", "text.primary", "dark", "9.60"],
    ["CommandMenu", "text.secondary", "dark", "4.88"],
    ["CommandMenu", "text.placeholder", "dark", "4.62"],
    ["CommandMenu", "text.disabled", "dark", "3.11"],
    ["TaskBar", "text.primary", "light", "14.25"],
    ["TaskBar", "text.secondary", "light", "4.69"],
    ["TaskBar", "status.running", "light", "6.19"],
    ["TaskBar", "feedback.success.fg", "light", "5.35"],
    ["TaskBar", "feedback.danger.fg", "light", "5.62"],
    ["MiniMap", "border.strong", "light", "14.25"],
    ["MiniMap", "canvas.selection", "light", "6.23"],
    ["MiniMap", "text.tertiary", "light", "4.69"],
    ["Note card", "text.primary", "light", "14.25"],
    ["Note card", "text.secondary", "light", "4.69"],
    ["Note card", "text.primary", "dark", "9.60"],
    ["Note card", "text.secondary", "dark", "4.88"],
    ["Card top panel", "text.primary", "light", "14.17"],
    ["Card top panel", "text.secondary", "light", "4.67"],
    ["Toast action", "text.on-inverse", "light", "9.45"],
    ["Toast action", "text.on-inverse", "dark", "11.70"],
    ["Toast action, hover", "text.on-inverse", "light", "7.31"],
    ["Toast action, hover", "text.on-inverse", "dark", "9.83"],
  ];

  it("reproduces the worst figures of 34.2 to two decimals", () => {
    for (const [member, fg, mode, ratio] of WORST) {
      const own = results.filter((r) => r.member === member && r.fg === fg && r.mode === mode);
      expect(own, `${member} ${fg} ${mode}`).toHaveLength(4);
      const lowest = Math.min(...own.map((r) => r.ratio));
      expect(lowest.toFixed(2), `${member} ${fg} ${mode}`).toBe(ratio);
    }
  });

  it("runs no translucent check where a member is opaque: TaskBar, MiniMap and the panel in dark", () => {
    for (const member of ["TaskBar", "MiniMap", "Card top panel"])
      expect(
        results.some((r) => r.member === member && r.mode === "dark"),
        member,
      ).toBe(false);
  });

  it("tripwire (W2): at the round 1 share of 0.72 a white glass ground gives 9.09 and 3.40 over black, and text.secondary fails", () => {
    const broken = structuredClone(primitives) as typeof primitives;
    broken.opacity.glass.$value = 0.72;
    const sets = [{ id: "neutral", set: new TokenSet(broken, semantic, component) }];
    const light = checkTranslucent(sets).filter((r) => r.mode === "light");
    // W2's input is a white ground (surface.card) and the light text.primary and text.secondary:
    // CanvasControls reads exactly those.
    const own = (fg: string) => light.find((r) => r.member === "CanvasControls" && r.fg === fg);
    expect(own("text.primary")?.ratio.toFixed(2)).toBe("9.09");
    expect(own("text.secondary")?.ratio.toFixed(2)).toBe("3.40");
    expect(own("text.secondary")?.backdrop).toBe("black");
    expect(own("text.secondary")?.pass).toBe(false);
    // The command glass sits on surface.raised (#FCFCFC), one step off white: it fails the same way.
    const command = light.find((r) => r.member === "CommandMenu" && r.fg === "text.secondary");
    expect(command?.pass).toBe(false);
    expect(command?.ratio.toFixed(2)).toBe("3.32");
  });

  it("reports the backdrop that gave the lowest ratio", () => {
    const hit = results.find(
      (r) =>
        r.member === "Card top panel" &&
        r.profile === "friendly" &&
        r.mode === "light" &&
        r.fg === "text.primary",
    );
    expect(hit?.backdrop).toBe(
      "backdrop.glow-start at backdrop.glow-start-opacity over backdrop.ground",
    );
  });

  it("covers surface.scrim as a backdrop: it is not exempt and no exemption is stale", () => {
    expect(EXEMPT).not.toHaveProperty("surface.scrim");
    for (const { id, set } of CONTRAST_SETS) {
      expect(unexplainedColours(set), id).toEqual([]);
      expect(staleExemptions(set), id).toEqual([]);
    }
  });
});

/**
 * Tech notes 34.3: in dark the panel is the opaque card on the backdrop. The card on each dark stop
 * holds `uil-layer-1`'s 1.07, exact, under every set; a share of 0.08 on the lime stop does not.
 */
describe("the dark backdrop under the opaque panel (tech notes 34.3)", () => {
  const rgb = (set: TokenSet, path: string, mode: (typeof MODES)[number]) => {
    const value = parseRgb(valueOf(set, path, mode));
    if (!value) throw new Error(`${path} is not a hex`);
    return value;
  };
  const share = (set: TokenSet, path: string) => {
    const token = set.get("semantic", path);
    if (!token) throw new Error(`no ${path}`);
    return Number(set.resolve(token, "dark").value);
  };

  /** The card on the ground, on the violet stop and on the lime stop, per set, at the shares given. */
  function ladder(set: TokenSet, limeShare: number) {
    const ground = rgb(set, "backdrop.ground", "dark");
    const card = rgb(set, "surface.card", "dark");
    const violet = mixOver(
      rgb(set, "backdrop.glow-start", "dark"),
      share(set, "backdrop.glow-start-opacity"),
      ground,
    );
    const lime = mixOver(rgb(set, "backdrop.glow-end", "dark"), limeShare, ground);
    return [ground, violet, lime].map((stop) => exactRatioOf(card, stop));
  }

  it("holds the card on the ground, the violet stop and the lime stop at 1.07 under every set", () => {
    for (const { id, set } of CONTRAST_SETS) {
      const lime = share(set, "backdrop.glow-end-opacity");
      for (const [i, ratio] of ladder(set, lime).entries())
        expect(ratio, `${id} stop ${i}`).toBeGreaterThanOrEqual(LADDER_FLOOR);
    }
  });

  it("matches the ladder of 34.3 under neutral and Professional", () => {
    const fmt = (set: TokenSet) =>
      ladder(set, share(set, "backdrop.glow-end-opacity")).map((r) => r.toFixed(3));
    expect(fmt(tokens)).toEqual(["1.218", "1.078", "1.092"]);
    const professional = CONTRAST_SETS.find((s) => s.id === "professional")?.set;
    if (!professional) throw new Error("no professional set");
    expect(fmt(professional)).toEqual(["1.665", "1.268", "1.493"]);
  });

  it("fails a lime share of 0.08: 1.0693 on the dark card, under the floor", () => {
    const [, , lime] = ladder(tokens, 0.08);
    expect(lime?.toFixed(4)).toBe("1.0693");
    expect(lime ?? 0).toBeLessThan(LADDER_FLOOR);
  });

  it("holds the light solid fallback: the white card on #EAEAEA at 1.203", () => {
    expect(
      exactRatioOf(
        rgb(tokens, "surface.card", "light"),
        rgb(tokens, "backdrop.ground", "light"),
      ).toFixed(3),
    ).toBe("1.203");
  });
});
