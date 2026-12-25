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
  saturateRgb,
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

  it("counts 117 floored semantic pairs and 4 boundary pairs", () => {
    expect(semanticPairs(tokens)).toHaveLength(117);
    expect(boundaryPairs()).toHaveLength(4);
  });

  /**
   * Round 3 (tech notes 55.1): 108 to 116, a closed list of eight pairs. The two current inks and the
   * emphasis ink declare their pair in `semantic.json` and sit in `PAIR_RULES` too, so each counts once.
   */
  it("adds the eight pairs of 55.1: the current row's inks, the emphasis ink over both stops, two ink pairs on two panel grounds", () => {
    const keys = new Set(semanticPairs(tokens).map((p) => `${p.fg}|${p.bg}|${p.floor}`));
    const added = [
      "text.on-row-current|surface.row-current|4.5",
      "text.on-row-current-secondary|surface.row-current|4.5",
      "text.on-emphasis|surface.emphasis-start|4.5",
      "text.on-emphasis|surface.emphasis-end|4.5",
      ...["text.primary", "text.secondary"].flatMap((fg) =>
        ["surface.panel-tile", "surface.panel-tile-fill"].map((bg) => `${fg}|${bg}|4.5`),
      ),
    ];
    expect(added).toHaveLength(8);
    for (const key of added) expect(keys.has(key), key).toBe(true);
  });

  /**
   * ORV-341: the failed pick line of the logo mark (ORV-339 design P2) sets `feedback.danger.fg` on a
   * draft's sunken panel. The pair is held at the text floor under every set and both modes, one
   * pair more than the 116 before it, and only for danger: no other kind sits on the sunken step.
   */
  it("holds the failed pick line's pair: danger ink on the sunken step at the text floor, for danger alone", () => {
    const keys = semanticPairs(tokens).map((p) => `${p.fg}|${p.bg}|${p.floor}`);
    expect(keys).toContain("feedback.danger.fg|surface.sunken|4.5");
    for (const kind of ["success", "warning", "info"])
      expect(keys).not.toContain(`feedback.${kind}.fg|surface.sunken|4.5`);
    const rule = PAIR_RULES.find((r) => r.on.length === 1 && r.on[0] === "surface.sunken");
    expect(rule).toMatchObject({ fg: ["feedback.danger.fg"], floor: 4.5 });
  });

  it("holds the two new rules and the two new surface names in PAIR_RULES itself, since the declared pairs of semantic.json would hide a lost entry", () => {
    const rule = (fg: string) => PAIR_RULES.find((r) => r.fg.includes(fg));
    expect(rule("text.on-row-current")).toMatchObject({
      fg: ["text.on-row-current", "text.on-row-current-secondary"],
      on: ["surface.row-current"],
      floor: 4.5,
    });
    expect(rule("text.on-emphasis")).toMatchObject({
      fg: ["text.on-emphasis"],
      on: ["surface.emphasis-start", "surface.emphasis-end"],
      floor: 4.5,
    });
    const body = PAIR_RULES.find((r) => r.fg.includes("text.secondary") && r.on.length > 5);
    expect(body?.on).toEqual(
      expect.arrayContaining(["surface.panel-tile", "surface.panel-tile-fill"]),
    );
    expect(body?.on).toHaveLength(9);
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

  it("fails a sample whose light fill is color.gray.100: 1.03 on paper is not a step", () => {
    const broken = structuredClone(semantic) as typeof semantic;
    broken.surface.sunken.$value.light = "{color.gray.100}";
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
 * Round 3 (tech notes 55.5, `uil-layer-1`): the ladder gains the panel, its tile and the tile's fill.
 * Each pair is held at 1.07, exact; a closed list of values per set and mode, and two samples that
 * fail (the round 2 share and orivilo's share at 1 with a white tile).
 */
describe("the surface ladder of round 3 (ORV-322, uil-layer-1, tech notes 55.5)", () => {
  type SetEntry = (typeof CONTRAST_SETS)[number];
  const rgb = (set: TokenSet, path: string, mode: (typeof MODES)[number]) => {
    const value = parseRgb(valueOf(set, path, mode));
    if (!value) throw new Error(`${path} is not a hex`);
    return value;
  };
  const number = (set: TokenSet, path: string, mode: (typeof MODES)[number]) => {
    const token = set.get("semantic", path);
    if (!token) throw new Error(`no ${path}`);
    return Number(set.resolve(token, mode).value);
  };
  /** The three stops of the backdrop: the ground and the ground under each glow. */
  const stops = (set: TokenSet, mode: (typeof MODES)[number]) => {
    const ground = rgb(set, "backdrop.ground", mode);
    return [
      ground,
      mixOver(
        rgb(set, "backdrop.glow-start", mode),
        number(set, "backdrop.glow-start-opacity", mode),
        ground,
      ),
      mixOver(
        rgb(set, "backdrop.glow-end", mode),
        number(set, "backdrop.glow-end-opacity", mode),
        ground,
      ),
    ] as const;
  };
  interface Overrides {
    /** The panel share, in place of `elevation.glass.panel-opacity`. */
    share?: number;
    /** The tile, in place of `surface.panel-tile`. */
    tile?: readonly [number, number, number];
  }

  /** The panel on each stop, its tile on the panel and the fill on the tile, as exact ratios. */
  function ladder(set: TokenSet, mode: (typeof MODES)[number], o: Overrides = {}) {
    const share = o.share ?? number(set, "elevation.glass.panel-opacity", mode);
    const card = rgb(set, "surface.card", mode);
    const tile = o.tile ?? rgb(set, "surface.panel-tile", mode);
    const fill = rgb(set, "surface.panel-tile-fill", mode);
    const panels = stops(set, mode).map((stop) => mixOver(card, share, stop));
    return {
      panelOnStop: stops(set, mode).map((stop, i) => exactRatioOf(panels[i] ?? card, stop)),
      tileOnPanel: panels.map((panel) => exactRatioOf(tile, panel)),
      fillOnTile: exactRatioOf(fill, tile),
    };
  }

  const fmt = (values: readonly number[]) => values.map((v) => v.toFixed(4));
  const set = (id: string): SetEntry["set"] => {
    const found = CONTRAST_SETS.find((s) => s.id === id)?.set;
    if (!found) throw new Error(`no set ${id}`);
    return found;
  };

  it("holds the panel on each backdrop stop at 1.07 in light, under every set", () => {
    for (const { id, set: s } of CONTRAST_SETS)
      for (const [i, ratio] of ladder(s, "light").panelOnStop.entries())
        expect(ratio, `${id} stop ${i}`).toBeGreaterThanOrEqual(LADDER_FLOOR);
  });

  it("holds the panel tile on the panel and its fill on the tile at 1.07, under every set in both modes", () => {
    for (const { id, set: s } of CONTRAST_SETS)
      for (const mode of MODES) {
        const l = ladder(s, mode);
        for (const [i, ratio] of l.tileOnPanel.entries())
          expect(ratio, `${id} ${mode} tile on the panel over stop ${i}`).toBeGreaterThanOrEqual(
            LADDER_FLOOR,
          );
        expect(l.fillOnTile, `${id} ${mode} fill on the tile`).toBeGreaterThanOrEqual(LADDER_FLOOR);
      }
  });

  it("holds the current row on the card and on the sunken step at 1.07, under every set in both modes", () => {
    for (const { id, set: s } of CONTRAST_SETS)
      for (const mode of MODES)
        for (const on of ["surface.card", "surface.sunken"])
          expect(
            exactRatioOf(rgb(s, "surface.row-current", mode), rgb(s, on, mode)),
            `${id} ${mode} on ${on}`,
          ).toBeGreaterThanOrEqual(LADDER_FLOOR);
  });

  it("matches the figures of 55.5 to four decimals", () => {
    // Neutral light: the panel at 0.60 over the ground, the violet stop and the lime stop.
    expect(fmt(ladder(tokens, "light").panelOnStop)).toEqual(["1.1191", "1.3431", "1.1241"]);
    expect(fmt(ladder(tokens, "light").tileOnPanel)).toEqual(["1.0751", "1.1982", "1.0802"]);
    expect(fmt(ladder(tokens, "dark").tileOnPanel)).toEqual(["1.0876", "1.0876", "1.0876"]);
    expect(fmt([ladder(tokens, "light").fillOnTile, ladder(tokens, "dark").fillOnTile])).toEqual([
      "1.2030",
      "1.0876",
    ]);
    // Professional, Friendly and orivilo restate the share at 1: the base stops, an opaque card.
    for (const id of ["professional", "friendly", "orivilo"])
      expect(fmt(ladder(set(id), "light").panelOnStop), id).toEqual(["1.2030", "1.6093", "1.2142"]);
    expect(
      fmt([
        ladder(set("professional"), "light").tileOnPanel[0] ?? 0,
        ladder(set("professional"), "dark").tileOnPanel[0] ?? 0,
      ]),
    ).toEqual(["1.1958", "1.6505"]);
    expect(
      fmt([
        ladder(set("friendly"), "light").tileOnPanel[0] ?? 0,
        ladder(set("friendly"), "dark").tileOnPanel[0] ?? 0,
      ]),
    ).toEqual(["1.1743", "1.6362"]);
    expect(
      fmt([
        ladder(set("orivilo"), "light").tileOnPanel[0] ?? 0,
        ladder(set("orivilo"), "dark").tileOnPanel[0] ?? 0,
      ]),
      // 1.2030 before ORV-323 PR 268 (tile on neutral.150); 1.2054 on its gray.150 (tech notes 47).
    ).toEqual(["1.2054", "1.0886"]);
    expect(
      fmt([
        ladder(set("professional"), "light").fillOnTile,
        ladder(set("professional"), "dark").fillOnTile,
      ]),
    ).toEqual(["1.1958", "1.6505"]);
    expect(
      fmt([
        ladder(set("friendly"), "light").fillOnTile,
        ladder(set("friendly"), "dark").fillOnTile,
      ]),
    ).toEqual(["1.1743", "1.6362"]);
    expect(
      fmt([ladder(set("orivilo"), "light").fillOnTile, ladder(set("orivilo"), "dark").fillOnTile]),
    ).toEqual(["1.2054", "1.0886"]);
  });

  it("reads the lowest current row on the card at 1.495 (Friendly dark) and the neutral figures of 55.5", () => {
    const on = (id: string, mode: (typeof MODES)[number], path: string) =>
      exactRatioOf(rgb(set(id), "surface.row-current", mode), rgb(set(id), path, mode));
    const all = CONTRAST_SETS.flatMap(({ id }) =>
      MODES.map((mode) => on(id, mode, "surface.card")),
    );
    expect(Math.min(...all).toFixed(3)).toBe("1.495");
    expect(on("friendly", "dark", "surface.card").toFixed(3)).toBe("1.495");
    expect(
      [
        on("neutral", "light", "surface.card"),
        on("neutral", "light", "surface.sunken"),
        on("neutral", "dark", "surface.card"),
        on("neutral", "dark", "surface.sunken"),
      ].map((v) => v.toFixed(2)),
    ).toEqual(["18.10", "15.04", "2.45", "2.26"]);
  });

  it("fails a sample at the round 2 share, 0.64: the panel tile on the panel over the ground is 1.0672", () => {
    const [onGround] = ladder(tokens, "light", { share: 0.64 }).tileOnPanel;
    expect(onGround?.toFixed(4)).toBe("1.0672");
    expect(onGround ?? 0).toBeLessThan(LADDER_FLOOR);
  });

  it("fails a sample of orivilo's share at 1 with the base white tile: 1.0000", () => {
    const [onGround] = ladder(set("orivilo"), "light", { tile: [255, 255, 255] }).tileOnPanel;
    expect(onGround?.toFixed(4)).toBe("1.0000");
    expect(onGround ?? 0).toBeLessThan(LADDER_FLOOR);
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

  it("prints the two lines of tech notes 55.7, with 0 under floor and the no-claim", () => {
    const lines = output().trimEnd().split("\n");
    expect(lines.slice(-2)).toEqual([
      "117 semantic pairs x 4 sets x 2 modes = 936 checks; 424 recipe pairs x 4 x 2 = 3392 checks; 50 translucent pairs = 248 checks over their worst backdrop; 0 under floor, 0 unexplained; lowest 3.1 (focus.ring on surface.sunken, friendly light)",
      "4 semantic, 29 recipe boundary and 32 rim pairs x 4 x 2 = 520 reported with no floor (ADR 0024); no claim of WCAG 2.2 SC 1.4.11",
    ]);
    // 65 report lines (the stage rim adds two), one blank line and the two closing lines: 68 in all
    // (tech notes 55.7 and ORV-347 4.3).
    expect(lines).toHaveLength(68);
  }, 60_000);

  it("lists each boundary and rim pair by name with its ratios and no pass or fail: 65 report lines", () => {
    const lines = output()
      .split("\n")
      .filter((l) => l.startsWith("report"));
    expect(lines).toHaveLength(65);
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

  it("prints one rim line per rule, stop and parent: 32, two decimals, per set and mode", () => {
    const rim = output()
      .split("\n")
      .filter((l) => l.startsWith("report  rim | "));
    expect(rim).toHaveLength(32);
    expect(rim[0]).toMatch(
      /^report {2}rim \| container start on surface\.card over surface\.canvas {2}neutral: light 1\.10, dark 1\.46; professional: light \d\.\d\d, dark \d\.\d\d; friendly: .*; orivilo: .*$/,
    );
    expect(rim.at(-1)).toContain("stage end on surface.card over backdrop.ground");
  }, 60_000);
});

/**
 * Round 2 (tech notes section 34.1): the rim is reported by name with no floor. `RIM_RULES` is a
 * closed list of ten rules after round 3 (55.4); each stop is mixed into the ground (the colour at its
 * share, then the ground at the rest, unrounded), and its exact ratio on each parent is reported to
 * two decimals.
 */
describe("the rim report (ORV-322 rounds 2 and 3, uil-contrast-1)", () => {
  it("is exactly the eleven rules of 34.1, 55.4 and ORV-347 4.1, in order, each with its ground and parents", () => {
    expect(RIM_RULES.map((r) => [r.kind, r.ground, ...r.on])).toEqual([
      ["container", "surface.card", "surface.canvas", "surface.board"],
      ["control", "surface.sunken", "surface.canvas", "surface.card"],
      // The band parent goes in round 3: the Table's header band is gone.
      ["check", "surface.sunken", "surface.canvas", "surface.card"],
      ["float", "surface.raised", "surface.card", "surface.canvas"],
      ["float", "surface.card", "surface.board"],
      ["panel", "surface.card", "backdrop.ground"],
      ["container", "surface.sunken", "surface.card", "surface.raised"],
      ["container", "surface.card", "surface.sunken"],
      ["control", "surface.card", "surface.sunken"],
      ["check", "surface.card", "surface.sunken"],
      // ORV-347 tech notes 4.1: the stage rim on the card, over the backdrop's ground.
      ["stage", "surface.card", "backdrop.ground"],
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

  it("reports 32 pairs x 4 sets x 2 modes with a ratio and no floor or pass", () => {
    expect(rows).toHaveLength(32 * 4 * 2);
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
    ["control", "surface.sunken", "surface.card", ["1.35", "1.20", "1.34", "1.09"]],
    ["check", "surface.sunken", "surface.canvas", ["1.39", "1.66", "2.27", "1.61"]],
    ["check", "surface.sunken", "surface.card", ["1.53", "1.83", "2.09", "1.48"]],
    ["float", "surface.raised", "surface.card", ["1.00", "1.32", "1.66", "1.12"]],
    ["float", "surface.raised", "surface.canvas", ["1.10", "1.20", "1.80", "1.21"]],
    ["float", "surface.card", "surface.board", ["1.13", "1.14", "2.02", "1.36"]],
    ["panel", "surface.card", "backdrop.ground", ["1.20", "1.20", "2.02", "1.36"]],
    // Round 3, rules 7 to 10 (tech notes 55.4).
    ["container", "surface.sunken", "surface.card", ["1.00", "1.41", "1.48", "1.19"]],
    ["container", "surface.sunken", "surface.raised", ["1.03", "1.38", "1.48", "1.19"]],
    ["container", "surface.card", "surface.sunken", ["1.20", "1.02", "1.24", "1.00"]],
    ["control", "surface.card", "surface.sunken", ["1.07", "1.20", "1.12", "1.09"]],
    ["check", "surface.card", "surface.sunken", ["1.07", "1.28", "1.76", "1.24"]],
    // ORV-347 tech notes 4.3: the stage rim, top then foot, light then dark.
    ["stage", "surface.card", "backdrop.ground", ["1.20", "1.20", "3.30", "1.54"]],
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
      // Round 3 (55.4, last column): the Professional dark extremes of rules 7, 8 and 10.
      at("professional", "dark", "container", "surface.sunken", "surface.card", "start"),
      at("professional", "dark", "container", "surface.sunken", "surface.card", "end"),
      at("professional", "dark", "container", "surface.card", "surface.sunken", "start"),
      at("professional", "dark", "container", "surface.card", "surface.sunken", "end"),
      at("professional", "dark", "control", "surface.card", "surface.sunken", "start"),
      at("professional", "dark", "control", "surface.card", "surface.sunken", "end"),
      at("professional", "dark", "check", "surface.card", "surface.sunken", "start"),
      at("professional", "dark", "check", "surface.card", "surface.sunken", "end"),
    ]).toEqual([
      "1.07",
      "1.10",
      "1.87",
      "1.50",
      "1.17",
      "1.00",
      "3.33",
      "3.37",
      "2.74",
      "1.34",
      "1.58",
      "2.25",
      "1.81",
      "2.05",
      "1.65",
      "5.83",
      "3.71",
    ]);
  });

  it("names the twelve rim colours, so none is unexplained and none is exempt", () => {
    const named = RIM_RULES.map((r) => r.kind);
    expect(new Set(named)).toEqual(
      new Set(["container", "control", "check", "float", "panel", "stage"]),
    );
    for (const { id, set } of CONTRAST_SETS) {
      const unexplained = unexplainedColours(set).filter((path) => path.startsWith("rim."));
      expect(unexplained, id).toEqual([]);
    }
    expect(Object.keys(EXEMPT).filter((path) => path.startsWith("rim."))).toEqual([]);
  });
});

/**
 * Round 2 (tech notes section 34.2, `uil-translucent-1`): text on a translucent surface holds its
 * floor over its worst backdrop. After round 3 (55.3) a closed list of twelve entries, 30 pairs, 168
 * checks; ORV-347 PR 1 adds "Text on the dark backdrop" (tech notes 4.2): 13 entries, 34 pairs, 184
 * checks; ORV-351 adds the three stage entries (tech notes 4.2): 16 entries, 47 pairs, 236 checks; ORV-379 names the mini map's own inks: 50 pairs, 248 checks. The command palette has no entry: it is solid (design R2-B.5 row G1, tech notes 32.1).
 */
describe("text on glass (ORV-322 rounds 2 and 3, uil-translucent-1)", () => {
  it("is the sixteen entries of 34.2, 55.3 and ORV-347 4.2, in order, with 50 foregrounds", () => {
    expect(TRANSLUCENT_RULES.map((r) => r.member)).toEqual([
      "NodeToolbar",
      "CanvasControls",
      "BlockLibrary",
      "TaskBar",
      "MiniMap",
      "Note card",
      "Card top panel",
      "Table on a top panel",
      "TopNavigation on the backdrop",
      "TaskBar current row track",
      "Toast action",
      "Toast action, hover",
      "Text on the dark backdrop",
      "Node on the stage",
      "Top panel on the stage",
      "Inner layer on the stage",
    ]);
    expect(TRANSLUCENT_RULES.flatMap((r) => r.fg)).toHaveLength(50);
    expect(TRANSLUCENT_RULES.map((r) => [r.surface, r.opacity, r.modes.join("+")])).toEqual([
      ["surface.card", "elevation.glass.opacity", "light+dark"],
      ["surface.card", "elevation.glass.opacity", "light+dark"],
      ["surface.card", "elevation.glass.opacity", "light+dark"],
      ["surface.card", "elevation.glass.dock-opacity", "light"],
      ["surface.card", "elevation.glass.dock-opacity", "light"],
      ["surface.card", "elevation.glass.opacity", "light+dark"],
      ["surface.card", "elevation.glass.panel-opacity", "light"],
      ["surface.card", "elevation.glass.panel-opacity", "light"],
      ["surface.card", "elevation.glass.panel-opacity", "light"],
      ["text.on-row-current", "opacity.row-current-track", "light+dark"],
      ["text.on-inverse", "opacity.inverse-fill", "light+dark"],
      ["text.on-inverse", "opacity.inverse-fill-hover", "light+dark"],
      ["backdrop.glow-start", "backdrop.glow-start-opacity", "dark"],
      ["surface.card", "elevation.glass.stage-opacity", "dark"],
      ["surface.card", "elevation.glass.stage-opacity", "dark"],
      ["surface.stage-layer", "opacity.stage-layer-start", "dark"],
    ]);
  });

  it("holds the floors of 34.2: text at 4.5, disabled labels and the mini map's marks at 3", () => {
    const floors = TRANSLUCENT_RULES.map((r) => r.fg.map(([path, floor]) => `${path} ${floor}`));
    expect(floors).toEqual([
      ["text.primary 4.5", "text.disabled 3"],
      ["text.primary 4.5", "text.secondary 4.5", "text.disabled 3"],
      ["text.primary 4.5", "text.secondary 4.5"],
      [
        "text.primary 4.5",
        "text.secondary 4.5",
        "status.running 4.5",
        "feedback.success.fg 4.5",
        "feedback.danger.fg 4.5",
      ],
      [
        "text.primary 3",
        "canvas.selection 3",
        "text.tertiary 3",
        "status.running 3",
        "status.stale 3",
        "feedback.danger.fg 3",
      ],
      ["text.primary 4.5", "text.secondary 4.5"],
      ["text.primary 4.5", "text.secondary 4.5"],
      ["text.primary 4.5", "text.secondary 4.5", "text.tertiary 4.5", "feedback.danger.fg 4.5"],
      ["text.primary 4.5", "text.secondary 4.5", "selection.fg 4.5", "text.link-hover 4.5"],
      ["text.on-row-current 3"],
      ["text.on-inverse 4.5"],
      ["text.on-inverse 4.5"],
      ["text.primary 4.5", "text.secondary 4.5", "text.link 4.5", "focus.ring 3"],
      [
        "text.primary 4.5",
        "text.secondary 4.5",
        "port.text 3",
        "port.image 3",
        "port.palette 3",
        "port.type 3",
        "port.profile 3",
      ],
      ["text.primary 4.5", "text.secondary 4.5", "focus.ring 3", "action.primary 3"],
      ["text.primary 3", "brand.signature 3"],
    ]);
  });

  const results = checkTranslucent(CONTRAST_SETS);

  it("runs 248 checks and none is under its floor", () => {
    expect(results).toHaveLength(248);
    const failed = results.filter((r) => !r.pass);
    expect(
      failed.map((r) => `${r.member} ${r.profile} ${r.mode} ${r.fg} ${r.ratio.toFixed(2)}`),
    ).toEqual([]);
  });

  it("lists the backdrops of the board set and the panel's three, and has no entry for the command palette", () => {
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
    expect(by("CommandMenu")).toBeUndefined();
    expect(by("Note card")).toEqual([
      "surface.board",
      "surface.card",
      "surface.sunken",
      { primitive: "color.black" },
      { primitive: "color.white" },
    ]);
    const panel = [
      "backdrop.ground",
      { mix: "backdrop.glow-start", share: "backdrop.glow-start-opacity", over: "backdrop.ground" },
      { mix: "backdrop.glow-end", share: "backdrop.glow-end-opacity", over: "backdrop.ground" },
    ];
    for (const member of [
      "Card top panel",
      "Table on a top panel",
      "TopNavigation on the backdrop",
    ])
      expect(by(member), member).toEqual(panel);
    // The running row's track is its own ink at a share over the current row's ground.
    expect(by("TaskBar current row track")).toEqual(["surface.row-current"]);
    expect(by("Toast action")).toEqual(["surface.inverse"]);
    // Text on the dark backdrop: the bare ground, and the lime glow over the ground (the violet glow
    // is the member's own surface, so the violet peak is the ground under it and the lime peak is
    // where both glows meet).
    expect(by("Text on the dark backdrop")).toEqual([
      "backdrop.ground",
      { mix: "backdrop.glow-end", share: "backdrop.glow-end-opacity", over: "backdrop.ground" },
    ]);
  });

  /** The lowest ratio of each foreground over every set, as 34.2 prints it: [member, fg, mode, ratio]. */
  const WORST: readonly (readonly [string, string, "light" | "dark", string])[] = [
    ["NodeToolbar", "text.primary", "light", "14.25"],
    ["NodeToolbar", "text.disabled", "light", "3.12"],
    ["NodeToolbar", "text.primary", "dark", "9.60"],
    ["NodeToolbar", "text.disabled", "dark", "3.09"],
    ["CanvasControls", "text.secondary", "light", "4.69"],
    ["CanvasControls", "text.secondary", "dark", "4.86"],
    ["BlockLibrary", "text.primary", "light", "14.25"],
    ["BlockLibrary", "text.secondary", "light", "4.69"],
    ["TaskBar", "text.primary", "light", "14.25"],
    ["TaskBar", "text.secondary", "light", "4.69"],
    ["TaskBar", "status.running", "light", "6.19"],
    ["TaskBar", "feedback.success.fg", "light", "5.35"],
    ["TaskBar", "feedback.danger.fg", "light", "5.62"],
    ["MiniMap", "text.primary", "light", "14.25"],
    ["MiniMap", "status.running", "light", "6.19"],
    ["MiniMap", "status.stale", "light", "4.64"],
    ["MiniMap", "feedback.danger.fg", "light", "5.62"],
    ["MiniMap", "canvas.selection", "light", "6.23"],
    ["MiniMap", "text.tertiary", "light", "4.69"],
    ["Note card", "text.primary", "light", "14.25"],
    ["Note card", "text.secondary", "light", "4.69"],
    ["Note card", "text.primary", "dark", "9.60"],
    ["Note card", "text.secondary", "dark", "4.86"],
    // The panel members read the lowest over all four sets: Professional, Friendly and orivilo
    // restate the share at 1, so their worst is the solid white card (5.49), not the glass.
    ["Card top panel", "text.primary", "light", "15.10"],
    ["Card top panel", "text.secondary", "light", "5.49"],
    ["Table on a top panel", "text.primary", "light", "15.10"],
    ["Table on a top panel", "text.secondary", "light", "5.49"],
    ["Table on a top panel", "text.tertiary", "light", "5.49"],
    ["Table on a top panel", "feedback.danger.fg", "light", "5.49"],
    ["TopNavigation on the backdrop", "text.primary", "light", "15.10"],
    ["TopNavigation on the backdrop", "text.secondary", "light", "5.49"],
    ["TopNavigation on the backdrop", "selection.fg", "light", "7.06"],
    ["TopNavigation on the backdrop", "text.link-hover", "light", "11.71"],
    ["TaskBar current row track", "text.on-row-current", "light", "6.86"],
    ["TaskBar current row track", "text.on-row-current", "dark", "3.54"],
    ["Toast action", "text.on-inverse", "light", "9.45"],
    ["Toast action", "text.on-inverse", "dark", "11.70"],
    ["Toast action, hover", "text.on-inverse", "light", "7.31"],
    ["Toast action, hover", "text.on-inverse", "dark", "9.83"],
    // ORV-347 tech notes 4.3: the lowest over the four sets, in dark.
    ["Text on the dark backdrop", "text.primary", "dark", "11.71"],
    ["Text on the dark backdrop", "text.secondary", "dark", "5.89"],
    ["Text on the dark backdrop", "text.link", "dark", "6.17"],
    ["Text on the dark backdrop", "focus.ring", "dark", "4.75"],
    // ORV-347 tech notes 4.3 (ORV-351): the lowest over the four sets, in dark.
    ["Node on the stage", "text.primary", "dark", "11.84"],
    ["Node on the stage", "text.secondary", "dark", "6.65"],
    ["Node on the stage", "port.text", "dark", "12.54"],
    ["Node on the stage", "port.image", "dark", "9.57"],
    ["Node on the stage", "port.palette", "dark", "8.05"],
    ["Node on the stage", "port.type", "dark", "7.10"],
    ["Node on the stage", "port.profile", "dark", "8.40"],
    ["Top panel on the stage", "text.primary", "dark", "11.84"],
    ["Top panel on the stage", "text.secondary", "dark", "6.65"],
    ["Top panel on the stage", "focus.ring", "dark", "5.34"],
    ["Top panel on the stage", "action.primary", "dark", "5.34"],
    ["Inner layer on the stage", "text.primary", "dark", "9.39"],
    ["Inner layer on the stage", "brand.signature", "dark", "4.23"],
  ];

  it("reproduces the worst figures of 34.2 to two decimals", () => {
    for (const [member, fg, mode, ratio] of WORST) {
      const own = results.filter((r) => r.member === member && r.fg === fg && r.mode === mode);
      expect(own, `${member} ${fg} ${mode}`).toHaveLength(4);
      const lowest = Math.min(...own.map((r) => r.ratio));
      expect(lowest.toFixed(2), `${member} ${fg} ${mode}`).toBe(ratio);
    }
  });

  it("reads the neutral panel at 0.60: 15.12 and 5.66 over the violet stop (tech notes 55.3)", () => {
    const own = (fg: string) =>
      results.find(
        (r) =>
          r.member === "Card top panel" &&
          r.profile === "neutral" &&
          r.mode === "light" &&
          r.fg === fg,
      );
    expect(own("text.primary")?.ratio.toFixed(2)).toBe("15.10");
    expect(own("text.secondary")?.ratio.toFixed(3)).toBe("5.668");
    expect(own("text.secondary")?.backdrop).toBe(
      "backdrop.glow-start at backdrop.glow-start-opacity over backdrop.ground",
    );
  });

  it("runs no translucent check where a member is opaque: TaskBar, MiniMap and the panel members in dark", () => {
    for (const member of [
      "TaskBar",
      "MiniMap",
      "Card top panel",
      "Table on a top panel",
      "TopNavigation on the backdrop",
    ])
      expect(
        results.some((r) => r.member === member && r.mode === "dark"),
        member,
      ).toBe(false);
  });

  it("runs the three stage entries in dark only: in light the share is 1 and no stage is drawn", () => {
    for (const member of [
      "Node on the stage",
      "Top panel on the stage",
      "Inner layer on the stage",
    ])
      expect(
        results.some((r) => r.member === member && r.mode === "light"),
        member,
      ).toBe(false);
  });

  it("tripwire (W2): at the round 1 share of 0.72 a white glass ground gives 9.08 and 3.41 over black, and text.secondary fails", () => {
    const broken = structuredClone(primitives) as typeof primitives;
    broken.opacity.glass.$value = 0.72;
    const sets = [{ id: "neutral", set: new TokenSet(broken, semantic, component) }];
    const light = checkTranslucent(sets).filter((r) => r.mode === "light");
    // W2's input is a white ground (surface.card) and the light text.primary and text.secondary:
    // CanvasControls reads exactly those.
    const own = (fg: string) => light.find((r) => r.member === "CanvasControls" && r.fg === fg);
    expect(own("text.primary")?.ratio.toFixed(2)).toBe("9.08");
    expect(own("text.secondary")?.ratio.toFixed(2)).toBe("3.41");
    expect(own("text.secondary")?.backdrop).toBe("black");
    expect(own("text.secondary")?.pass).toBe(false);
  });

  it("reports the backdrop that gave the lowest ratio", () => {
    // Friendly restates the share at 1, so the card is opaque white: the lowest ratio of the primary
    // ink is over the ground, where the first of the three backdrops ties the others (the strict
    // comparison keeps the first). Neutral's glass gives the violet stop (the next test).
    const hit = results.find(
      (r) =>
        r.member === "Card top panel" &&
        r.profile === "friendly" &&
        r.mode === "light" &&
        r.fg === "text.primary",
    );
    expect(hit?.backdrop).toBe("backdrop.ground");
    const neutral = results.find(
      (r) =>
        r.member === "Card top panel" &&
        r.profile === "neutral" &&
        r.mode === "light" &&
        r.fg === "text.primary",
    );
    expect(neutral?.backdrop).toBe(
      "backdrop.glow-start at backdrop.glow-start-opacity over backdrop.ground",
    );
  });

  it("exempts surface.scrim with its reason, and no translucent backdrop names it", () => {
    expect(EXEMPT["surface.scrim"]).toBe("a translucent overlay; nothing is read on it");
    const named = TRANSLUCENT_RULES.flatMap((r) => r.backdrops).map((b) =>
      typeof b === "string" ? b : "mix" in b ? [b.mix, b.over] : [],
    );
    expect(named.flat()).not.toContain("surface.scrim");
    for (const { id, set } of CONTRAST_SETS) {
      expect(unexplainedColours(set), id).toEqual([]);
      expect(staleExemptions(set), id).toEqual([]);
    }
  });
});

/**
 * ORV-351 (ORV-347 tech notes 4.1 to 4.3, `signin-glass-1`): the grammar's two new terms, the member's
 * own backdrop saturation (`saturate`) and the translucent member a surface sits on (`under`), and
 * the three stage entries. Entries without the terms compute exactly as before (the 184 checks of
 * the thirteen older entries are held by the figures above).
 */
describe("the stage entries and the grammar's saturate and under terms (ORV-351)", () => {
  const stage = (member: string) => TRANSLUCENT_RULES.find((r) => r.member === member);
  const results = checkTranslucent(CONTRAST_SETS);
  const lowest = (member: string, fg: string, profile?: string) => {
    const own = results.filter(
      (r) => r.member === member && r.fg === fg && (!profile || r.profile === profile),
    );
    return Math.min(...own.map((r) => r.ratio));
  };

  it("names the four backdrops of the stage: the ground, the violet and lime peaks, and an unblurred dot", () => {
    const backdrops = [
      "backdrop.ground",
      { mix: "backdrop.glow-start", share: "backdrop.glow-start-opacity", over: "backdrop.ground" },
      { mix: "backdrop.glow-end", share: "backdrop.glow-end-opacity", over: "backdrop.ground" },
      "surface.sunken",
    ];
    for (const member of [
      "Node on the stage",
      "Top panel on the stage",
      "Inner layer on the stage",
    ])
      expect(stage(member)?.backdrops, member).toEqual(backdrops);
  });

  it("gives the three entries the node's own saturate and, for the layer, the node's glass under it", () => {
    expect(stage("Node on the stage")?.saturate).toBe("elevation.glass.saturate");
    expect(stage("Top panel on the stage")?.saturate).toBe("elevation.glass.saturate");
    expect(stage("Inner layer on the stage")?.saturate).toBe("elevation.glass.saturate");
    expect(stage("Node on the stage")?.under).toBeUndefined();
    expect(stage("Top panel on the stage")?.under).toBeUndefined();
    expect(stage("Inner layer on the stage")?.under).toEqual({
      surface: "surface.card",
      opacity: "elevation.glass.stage-opacity",
    });
    // The thirteen older entries leave both terms out, so none of their figures can move.
    for (const rule of TRANSLUCENT_RULES.slice(0, 13)) {
      expect(rule.saturate, rule.member).toBeUndefined();
      expect(rule.under, rule.member).toBeUndefined();
    }
  });

  it("applies the saturate matrix of Filter Effects 1 to sRGB channels and clamps to 0 to 255", () => {
    expect(saturateRgb([120, 80, 200], 1)).toEqual([120, 80, 200]);
    const grey = saturateRgb([255, 0, 0], 0);
    expect(grey.map((c) => c.toFixed(1))).toEqual(["54.3", "54.3", "54.3"]);
    // 1.4 pushes red's red over 255 and its green under 0: both clamp.
    expect(saturateRgb([255, 0, 0], 1.4)).toEqual([255, 0, 0]);
    const mid = saturateRgb([100, 150, 200], 1.4);
    expect(mid.map((c) => c.toFixed(2))).toEqual(["82.82", "152.82", "222.82"]);
  });

  it("names a backdrop of an entry with saturate or under by it: ' saturated', then ' under <surface>'", () => {
    const node = results.find((r) => r.member === "Node on the stage" && r.fg === "text.secondary");
    expect(node?.backdrop).toMatch(/ saturated$/);
    const layer = results.find((r) => r.member === "Inner layer on the stage");
    expect(layer?.backdrop).toMatch(/ saturated under surface\.card$/);
  });

  it("reproduces the neutral figures of 4.3: the worst is the saturated violet glow", () => {
    expect(lowest("Node on the stage", "text.secondary", "neutral").toFixed(2)).toBe("6.65");
    const worst = results.find(
      (r) =>
        r.member === "Node on the stage" &&
        r.fg === "text.secondary" &&
        r.profile === "neutral" &&
        r.ratio === lowest("Node on the stage", "text.secondary", "neutral"),
    );
    expect(worst?.backdrop).toBe(
      "backdrop.glow-start at backdrop.glow-start-opacity over backdrop.ground saturated",
    );
    expect(lowest("Inner layer on the stage", "brand.signature", "neutral").toFixed(2)).toBe(
      "4.23",
    );
    expect(lowest("Inner layer on the stage", "text.primary", "professional").toFixed(2)).toBe(
      "9.39",
    );
  });

  it("tripwire: over the violet glow the Node entry reads 6.65 with its saturate and 6.84 without it, neutral text.secondary", () => {
    const node = stage("Node on the stage");
    if (!node) throw new Error("no Node entry");
    const violet = node.backdrops[1];
    if (!violet) throw new Error("no violet backdrop");
    const sets = CONTRAST_SETS.filter((s) => s.id === "neutral");
    const read = (rule: typeof node) =>
      Math.min(
        ...checkTranslucent(sets, [{ ...rule, backdrops: [violet] }])
          .filter((r) => r.fg === "text.secondary")
          .map((r) => r.ratio),
      ).toFixed(2);
    expect(read(node)).toBe("6.65");
    const flat = { ...node };
    delete flat.saturate;
    expect(read(flat)).toBe("6.84");
  });

  it("tripwire: the Inner layer entry without under reads 4.01 for neutral brand.signature, not 4.23", () => {
    const layer = stage("Inner layer on the stage");
    if (!layer) throw new Error("no Inner layer entry");
    const flat = { ...layer };
    delete flat.under;
    const sets = CONTRAST_SETS.filter((s) => s.id === "neutral");
    const own = checkTranslucent(sets, [flat]).filter((r) => r.fg === "brand.signature");
    expect(Math.min(...own.map((r) => r.ratio)).toFixed(2)).toBe("4.01");
  });

  it("tripwire: color.gray.400 at #5B5B5B puts a stage entry under its floor", () => {
    const broken = structuredClone(primitives) as typeof primitives;
    broken.color.gray["400"].$value = "#5B5B5B";
    const sets = [{ id: "neutral", set: new TokenSet(broken, semantic, component) }];
    const failed = checkTranslucent(sets).filter((r) => !r.pass);
    const members = new Set(failed.map((r) => r.member));
    expect(members.has("Node on the stage")).toBe(true);
    expect(members.has("Top panel on the stage")).toBe(true);
  });

  it("covers surface.stage-layer through the layer entry: neither unexplained nor exempt", () => {
    for (const { id, set } of CONTRAST_SETS) {
      expect(unexplainedColours(set), id).toEqual([]);
      expect(staleExemptions(set), id).toEqual([]);
    }
    expect(EXEMPT).not.toHaveProperty("surface.stage-layer");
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
    expect(fmt(tokens)).toEqual(["1.215", "1.076", "1.087"]);
    const professional = CONTRAST_SETS.find((s) => s.id === "professional")?.set;
    if (!professional) throw new Error("no professional set");
    expect(fmt(professional)).toEqual(["1.660", "1.270", "1.485"]);
  });

  it("fails a lime share of 0.08: 1.0644 on the dark card, under the floor", () => {
    const [, , lime] = ladder(tokens, 0.08);
    expect(lime?.toFixed(4)).toBe("1.0644");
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
