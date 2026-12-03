/**
 * The color node against the design system's contrast contract (ORV-125 rows 21, 23 and 32).
 * The node (`buildColorPalette`, packages/intent-engine) cannot import the design system, so this
 * test is the one place the two meet: every palette the node can produce is turned into a runtime
 * profile and put through the E0-5 pairs, the node's role and pair lists are held equal to the
 * contract's own sources, and the brand signature is kept apart from feedback. A palette profile
 * keeps the boundary floor of 3.0 that the Studio sets relax (ADR 0024 decision 3): its judged pairs
 * are the contract's floored pairs plus `boundaryPairs()` at 3.
 */
import {
  COLOR_PALETTE_INPUTS,
  COLOR_SWATCHES,
  PALETTE_PAIRS,
  PALETTE_ROLES,
  buildColorPalette,
  classifyHex,
  type ColorPaletteResult,
  type HueFamily,
} from "@orivilo/intent-engine";
import { describe, expect, it } from "vitest";
import { LOCKED_GROUPS, Profile, type BaseSources, type ProfileSource } from "../profiles/index";
import { boundaryPairs, checkContrast, semanticPairs, unexplainedColours } from "./contrast-pairs";
import { MODES, tokens, type Mode } from "./index";
import component from "./source/component.json" with { type: "json" };
import primitives from "./source/primitives.json" with { type: "json" };
import semantic from "./source/semantic.json" with { type: "json" };

const base: BaseSources = { primitives, semantic, component };

type Json = Record<string, unknown>;

/** The ramp name the palettes' own primitives sit under; it is not in primitives.json. */
const RAMP = "node-palette";

/** ORIVILO's own profile decisions (`orivilo.json`): rounded, flat, so light `border.card` is transparent. */
const DECISIONS = {
  shape: "rounded",
  surfaceTreatment: "flat",
  emphasis: "expressive",
  typeVoice: "single",
  motion: "standard",
};

function need<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`expected ${what}`);
  return value;
}

/** A DTCG tree with `node` at the dotted `path`. */
function treeOf(entries: readonly (readonly [string, Json])[]): Json {
  const root: Json = {};
  for (const [path, node] of entries) {
    const parts = path.split(".");
    let cur = root;
    for (const part of parts.slice(0, -1)) {
      cur[part] ??= {};
      cur = cur[part] as Json;
    }
    cur[need(parts[parts.length - 1], "a path")] = node;
  }
  return root;
}

/** The decision values a palette was built from, for its profile id. */
function decisionsOf(result: ColorPaletteResult) {
  const { decisions } = result.evaluation;
  return {
    signature: need(decisions.signature, "a signature decision").value,
    neutral: need(decisions.neutral, "a neutral decision").value,
    canvas: need(decisions.canvas, "a canvas decision").value,
  };
}

/** The step that turns a palette into a profile source (tech.md section 5.4). */
function sourceOf(id: string, result: ColorPaletteResult): ProfileSource {
  const roles = Object.entries(result.roles);
  const primitiveEntries: (readonly [string, Json])[] = [];
  const semanticEntries: (readonly [string, Json])[] = [];
  for (const [path, role] of roles) {
    const value: Json = {};
    for (const mode of MODES) {
      const hex = role[mode];
      if (hex === "transparent") {
        value[mode] = "{color.transparent}";
        continue;
      }
      const slug = `${path.replaceAll(".", "-")}-${mode}`;
      primitiveEntries.push([`color.${RAMP}.${slug}`, { $type: "color", $value: hex }]);
      value[mode] = `{color.${RAMP}.${slug}}`;
    }
    semanticEntries.push([path, { $value: value }]);
  }
  return {
    $id: id,
    $name: { th: id, en: id },
    $description: `A palette of the color node as a runtime profile (ORV-125 row 21): ${id}.`,
    $decisions: DECISIONS,
    primitives: treeOf(primitiveEntries),
    semantic: treeOf(semanticEntries),
  };
}

describe("the color node and the contrast contract", () => {
  it("every palette the color node can produce passes the contrast contract", () => {
    expect(COLOR_PALETTE_INPUTS).toHaveLength(18);
    const problems: string[] = [];
    const ids = new Set<string>();
    let judged = 0;
    let boundaryJudged = 0;
    for (const input of COLOR_PALETTE_INPUTS) {
      const result = buildColorPalette(input);
      const d = decisionsOf(result);
      const id = `node-${d.signature}-${d.neutral}-${d.canvas}`;
      ids.add(id);
      if (result.status !== "resolved") {
        problems.push(
          `${id}: status ${result.status}, failed checks ${result.failedChecks.join(", ")}`,
        );
        continue;
      }
      const profile = new Profile(base, sourceOf(id, result));
      for (const error of profile.validate()) problems.push(`${id}: invalid profile: ${error}`);
      const results = checkContrast([{ id, set: profile.tokens }], { boundary: "floor" });
      judged += results.length;
      const boundary = results.filter((r) => r.fg.startsWith("border.control"));
      boundaryJudged += boundary.length;
      for (const r of boundary) {
        if (r.floor !== 3)
          problems.push(`${id} ${r.mode}: ${r.fg} on ${r.bg} is judged at ${r.floor}`);
      }
      for (const r of results) {
        if (!r.pass) {
          problems.push(
            `${id} ${r.mode}: ${r.fg} on ${r.bg} is ${r.ratio ?? "not a colour"}, floor ${r.floor} (${r.fgValue} on ${r.bgValue})`,
          );
        }
      }
      for (const path of unexplainedColours(profile.tokens)) {
        problems.push(`${id}: ${path} is in no pair and not exempt`);
      }
    }
    expect(problems).toEqual([]);
    // 18 distinct profiles, each judged on every contract pair of the base set in both modes, the
    // four boundary pairs at 3.0 included.
    expect(ids.size).toBe(18);
    expect(boundaryJudged).toBe(18 * boundaryPairs().length * MODES.length);
    expect(judged).toBe(
      18 * (semanticPairs(tokens).length + boundaryPairs().length) * MODES.length,
    );
  });

  it("brand stays apart from feedback", () => {
    // E5's list (`palette-checks-1`), the families a signature may never sit in, and the family of
    // each feedback foreground in the same mode (ORV-125 row 23, ORV-318 row 11). Teal left the
    // signature candidates, so no set shares a family with a feedback foreground in either mode.
    const E5_FAMILIES: readonly HueFamily[] = ["red", "orange", "yellow", "green", "blue"];
    const resolveBase = (path: string, mode: Mode) =>
      String(tokens.resolve(need(tokens.get("semantic", path), path), mode).value);
    const feedbackFamilies = (mode: Mode) =>
      (["success", "warning", "danger", "info"] as const).map((kind) =>
        classifyHex(resolveBase(`feedback.${kind}.fg`, mode)),
      );
    for (const mode of MODES) {
      expect(feedbackFamilies(mode), mode).toEqual(["teal", "orange", "red", "blue"]);
    }

    const apart: string[] = [];
    const sharingFeedbackFamily: string[] = [];
    for (const [name, set] of Object.entries(COLOR_SWATCHES.signature)) {
      const signature = set["brand.signature"];
      const action = set["action.primary"];
      for (const mode of MODES) {
        const signatureFamily = classifyHex(signature[mode]);
        const actionFamily = classifyHex(action[mode]);
        if (E5_FAMILIES.includes(signatureFamily)) {
          apart.push(
            `${name} ${mode}: brand.signature ${signature[mode]} is ${signatureFamily}, an E5 family`,
          );
        }
        if (signatureFamily === actionFamily) {
          apart.push(
            `${name} ${mode}: brand.signature ${signature[mode]} and action.primary ${action[mode]} are both ${signatureFamily}`,
          );
        }
        if (feedbackFamilies(mode).includes(signatureFamily)) {
          apart.push(
            `${name} ${mode}: brand.signature ${signature[mode]} is ${signatureFamily}, a feedback foreground family`,
          );
          sharingFeedbackFamily.push(`${name} ${mode}`);
        }
        if (feedbackFamilies(mode).includes(actionFamily)) {
          apart.push(
            `${name} ${mode}: action.primary ${action[mode]} is ${actionFamily}, a feedback foreground family`,
          );
        }
        if (set["selection.fg"][mode] === signature[mode]) {
          apart.push(`${name} ${mode}: selection.fg is the signature ${signature[mode]}`);
        }
      }
    }
    expect(apart).toEqual([]);
    expect(sharingFeedbackFamily).toEqual([]);
  });

  it("the node's roles and pairs match the contract", () => {
    // `palette-roles-1`: the semantic colours a profile may override, less the fourteen paths the node
    // leaves at the contract value (five danger paths, four that are not brand expression, and the
    // five colours of ORV-322 round 3, tech notes 55.6: the current row, its two inks, the panel tile
    // and its fill hold no brand colour, so a palette inherits them and its own text is checked on them).
    const KEPT = [
      "action.destructive",
      "action.destructive-hover",
      "action.destructive-press",
      "text.on-destructive",
      "border.error",
      "surface.scrim",
      "surface.board",
      "ai.gradient-start",
      "ai.gradient-end",
      "surface.row-current",
      "text.on-row-current",
      "text.on-row-current-secondary",
      "surface.panel-tile",
      "surface.panel-tile-fill",
    ];
    const overridable = tokens
      .layer("semantic")
      .filter((t) => t.type === "color")
      .filter((t) => !LOCKED_GROUPS.includes(t.path.split(".")[0] ?? ""))
      .filter((t) => t.scope !== "studio")
      // The rim colours are a kind of their own (tech notes 26.2): a share of white or ink the
      // recipe mixes into the layer's ground. A palette profile overrides none, so none is a role.
      .filter((t) => !t.path.startsWith("rim."))
      .map((t) => t.path);
    for (const path of KEPT) expect(overridable, `${path} is a contract path`).toContain(path);
    const contractRoles = overridable.filter((path) => !KEPT.includes(path)).sort();
    expect([...PALETTE_ROLES].sort()).toEqual(contractRoles);
    expect(PALETTE_ROLES).toHaveLength(35);
    expect(new Set(PALETTE_ROLES).size).toBe(35);

    // `palette-pairs-1`: the pairs of `semanticPairs` and the boundary pairs (at the palette's floor
    // of 3) whose two sides are both roles, as fg, bg, floor.
    const inRoles = new Set(PALETTE_ROLES);
    const key = (p: { fg: string; bg: string; floor: number }) => `${p.fg}|${p.bg}|${p.floor}`;
    const contractPairs = [...semanticPairs(tokens), ...boundaryPairs()]
      .filter((p) => inRoles.has(p.fg) && inRoles.has(p.bg))
      .map(key)
      .sort();
    expect(PALETTE_PAIRS.map(key).sort()).toEqual(contractPairs);
    expect(PALETTE_PAIRS.filter((p) => p.floor === 4.5)).toHaveLength(29);
    expect(PALETTE_PAIRS.filter((p) => p.floor === 3)).toHaveLength(15);
  });
});
