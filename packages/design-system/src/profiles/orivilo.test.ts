/**
 * ORV-52: ORIVILO's own brand as a profile the resolver chooses (spec docs/specs/ORV-52/spec.md).
 * The resolver is rule-based and chooses among profiles; it does not generate token values, so the
 * `orivilo` values are hand-copied from the base set and row 3 proves they stay equal to it.
 */
import {
  type CuratedProfile,
  DECISION_VOCABULARY,
  STARTER_KNOWLEDGE_IDS,
  STARTER_RULES,
  resolveProfile,
  type ResolveInput,
} from "@orivilo/intent-engine";
import { describe, expect, it } from "vitest";
import component from "../tokens/source/component.json" with { type: "json" };
import primitives from "../tokens/source/primitives.json" with { type: "json" };
import semantic from "../tokens/source/semantic.json" with { type: "json" };
import { checkContrast } from "../tokens/contrast-pairs";
import { MODES, type Mode, tokens } from "../tokens/index";
import oriviloSource from "./source/orivilo.json" with { type: "json" };
import {
  BRAND_PROFILES,
  CURATED_PROFILES,
  PROFILE_IDS,
  Profile,
  type ProfileSource,
  STUDIO_REMAP,
  profiles,
} from "./index";

const base = { primitives, semantic, component };

/** The ten identity-scoped tokens `orv52-tokens-1` overrides, in the order the spec names them. */
const IDENTITY_TOKENS = [
  "surface.selected",
  "text.link",
  "text.link-hover",
  "text.brand",
  "selection.bg",
  "selection.fg",
  "focus.ring",
  "brand.signature",
  "brand.ink",
  "brand.dot-small",
] as const;

/** `orv52-tokens-1` as ORV-322 round 1 extends it (ADR 0025 decision 4): the violet action trio. */
const ACTION_TOKENS = ["action.primary", "action.primary-hover", "action.primary-press"] as const;

/**
 * What ORV-322 round 3 adds to `orv52-tokens-1` (tech notes section 47, the main session's decision on
 * ORV-325 comment 10981): a Card top panel is opaque inside every profile boundary, so the panel tile
 * and the fill of a control on it take their own steps. None of the three is in brand spec v1.1.
 */
const PANEL_TOKENS = [
  "elevation.glass.panel-opacity",
  "surface.panel-tile",
  "surface.panel-tile-fill",
] as const;

/**
 * `book-paper-1` (ORV-323; ORV-52 `orv52-tokens-1`): the eight tokens whose light value the profile
 * restates with the warm grey step each read before ORV-322, so the brand's paper is #F4F4F0 while
 * the Studio's own set (`neutral`) stays hue-free. Since ORV-348 the steps are those of the profile's
 * own ramp `ink`, the fourteen warm greys the base gray ramp held. A closed list, in the rule's table
 * order; the dark value of each is the same step of `ink`.
 */
const SURFACE_TOKENS = [
  ["surface.raised", "ink.25", "#FCFCFA", "ink.800"],
  ["surface.canvas", "ink.50", "#F4F4F0", "ink.900"],
  ["surface.board", "ink.100", "#F2F1EC", "ink.950"],
  ["surface.sunken", "ink.150", "#EBEAE4", "ink.750"],
  ["surface.hover", "ink.200", "#E3E2DC", "ink.700"],
  ["surface.disabled", "ink.200", "#E3E2DC", "ink.700"],
  ["border.control-hover", "ink.300", "#C6C5CC", "ink.600"],
  ["action.primary-disabled", "ink.300", "#C6C5CC", "ink.700"],
] as const;

/**
 * ORV-348 `orv348-brand-1`, tech notes section 4.3: the 21 colour tokens the profile restates in its
 * own ramp `ink` on top of the 24 of ORV-52, ORV-322 and ORV-323. Each is the base set's own
 * reference with `color.gray` read as `color.ink`. A closed list, in the order of the notes' table.
 */
const RESTATED = [
  ["surface.card", "{color.white}", "{color.ink.800}"],
  ["surface.inverse", "{color.ink.900}", "{color.ink.50}"],
  ["surface.row-current", "{color.ink.900}", "{color.ink.600}"],
  ["text.primary", "{color.ink.900}", "{color.ink.100}"],
  ["text.secondary", "{color.ink.600}", "{color.ink.400}"],
  ["text.tertiary", "{color.ink.600}", "{color.ink.400}"],
  ["text.placeholder", "{color.ink.600}", "{color.ink.400}"],
  ["text.disabled", "{color.ink.500}", "{color.ink.500}"],
  ["text.on-action", "{color.white}", "{color.ink.900}"],
  ["text.on-destructive", "{color.white}", "{color.ink.900}"],
  ["text.on-inverse", "{color.ink.100}", "{color.ink.900}"],
  ["text.on-inverse-secondary", "{color.ink.400}", "{color.ink.600}"],
  ["text.on-row-current", "{color.ink.100}", "{color.ink.100}"],
  ["text.on-row-current-secondary", "{color.ink.400}", "{color.ink.200}"],
  ["border.strong", "{color.ink.900}", "{color.ink.100}"],
  ["rim.container.end", "{color.ink.900}", "{color.white}"],
  ["rim.control.start", "{color.ink.900}", "{color.white}"],
  ["rim.control.end", "{color.ink.900}", "{color.white}"],
  ["rim.check.start", "{color.ink.900}", "{color.white}"],
  ["rim.check.end", "{color.ink.900}", "{color.white}"],
  ["rim.float.end", "{color.ink.900}", "{color.white}"],
] as const;

/** The fourteen steps of the profile's own ramp `ink`, in source order (`orv348-steps-1`). */
const INK_STEPS = [
  "25",
  "50",
  "100",
  "150",
  "200",
  "300",
  "400",
  "500",
  "600",
  "700",
  "750",
  "800",
  "900",
  "950",
] as const;

/** The fourteen values the base gray ramp held before ORV-348, which `ink` keeps, step by step. */
const INK_VALUES = [
  "#FCFCFA",
  "#F4F4F0",
  "#F2F1EC",
  "#EBEAE4",
  "#E3E2DC",
  "#C6C5CC",
  "#A9A7B3",
  "#85838F",
  "#5B5A66",
  "#2B2A36",
  "#25242E",
  "#1E1D26",
  "#16151D",
  "#060509",
] as const;

/**
 * Row 8 of ORV-348 (`orv348-brand-1`): every semantic colour token, as the profile `orivilo` renders
 * it, `[path, light hex, dark hex]`. Generated once from the base commit c5ffbaa, by resolving each
 * path under `orivilo` through `STUDIO_REMAP` (a Studio-scoped token renders its remap target), and
 * pasted as literals. A closed list: 96 tokens, the same set the base set held, and since ORV-351 three more (`rim.stage.start`, `rim.stage.end`, `surface.stage-layer`), 99.
 */
const BRAND_COLOURS: readonly (readonly [string, string, string])[] = [
  ["surface.canvas", "#F4F4F0", "#16151D"],
  ["surface.card", "#FFFFFF", "#1E1D26"],
  ["surface.raised", "#FCFCFA", "#1E1D26"],
  ["surface.sunken", "#EBEAE4", "#25242E"],
  ["surface.hover", "#E3E2DC", "#2B2A36"],
  ["surface.selected", "#F4EEFD", "#2A2140"],
  ["surface.disabled", "#E3E2DC", "#2B2A36"],
  ["surface.inverse", "#16151D", "#F4F4F0"],
  ["surface.row-current", "#16151D", "#5B5A66"],
  ["surface.emphasis-start", "#7A22C7", "#B07FEE"],
  ["surface.emphasis-end", "#7A22C7", "#B07FEE"],
  ["surface.panel-tile", "#EBEAE4", "#25242E"],
  ["surface.panel-tile-fill", "#FFFFFF", "#1E1D26"],
  ["surface.scrim", "#000000", "#000000"],
  ["surface.board", "#F2F1EC", "#060509"],
  ["text.primary", "#16151D", "#F2F1EC"],
  ["text.secondary", "#5B5A66", "#A9A7B3"],
  ["text.tertiary", "#5B5A66", "#A9A7B3"],
  ["text.placeholder", "#5B5A66", "#A9A7B3"],
  ["text.disabled", "#85838F", "#85838F"],
  ["text.on-action", "#FFFFFF", "#16151D"],
  ["text.on-intent", "#FFFFFF", "#16151D"],
  ["text.on-destructive", "#FFFFFF", "#16151D"],
  ["text.on-inverse", "#F2F1EC", "#16151D"],
  ["text.on-inverse-secondary", "#A9A7B3", "#5B5A66"],
  ["text.on-row-current", "#F2F1EC", "#F2F1EC"],
  ["text.on-row-current-secondary", "#A9A7B3", "#E3E2DC"],
  ["text.on-emphasis", "#FFFFFF", "#16151D"],
  ["text.link", "#6B22B0", "#C49AF2"],
  ["text.link-hover", "#3F1366", "#D3B6F7"],
  ["text.brand", "#6B22B0", "#C49AF2"],
  ["border.control", "TRANSPARENT", "TRANSPARENT"],
  ["border.control-hover", "#C6C5CC", "#5B5A66"],
  ["border.subtle", "TRANSPARENT", "TRANSPARENT"],
  ["border.strong", "#16151D", "#F2F1EC"],
  ["border.card", "TRANSPARENT", "TRANSPARENT"],
  ["border.disabled", "TRANSPARENT", "TRANSPARENT"],
  ["border.error", "#B42318", "#F58A80"],
  ["action.primary", "#7A22C7", "#B07FEE"],
  ["action.primary-hover", "#6B22B0", "#C49AF2"],
  ["action.primary-press", "#3F1366", "#9A63E0"],
  ["action.primary-disabled", "#C6C5CC", "#2B2A36"],
  ["action.intent", "#7A22C7", "#B07FEE"],
  ["action.intent-hover", "#6B22B0", "#C49AF2"],
  ["action.intent-press", "#3F1366", "#9A63E0"],
  ["action.destructive", "#B42318", "#F58A80"],
  ["action.destructive-hover", "#770602", "#FEA69D"],
  ["action.destructive-press", "#4F0B06", "#E06B5F"],
  ["selection.bg", "#F4EEFD", "#2A2140"],
  ["selection.fg", "#6B22B0", "#B07FEE"],
  ["focus.ring", "#7A22C7", "#B07FEE"],
  ["brand.signature", "#7A22C7", "#B07FEE"],
  ["brand.ink", "#FFFFFF", "#16151D"],
  ["brand.dot-small", "#7A22C7", "#B07FEE"],
  ["feedback.success.fg", "#0B6E4F", "#5CC9A3"],
  ["feedback.success.surface", "#EAF9F3", "#072016"],
  ["feedback.success.border", "#83D4B5", "#0B6E4F"],
  ["feedback.warning.fg", "#B54708", "#F0A060"],
  ["feedback.warning.surface", "#FFF2E9", "#300F02"],
  ["feedback.warning.border", "#F2B180", "#B54708"],
  ["feedback.danger.fg", "#B42318", "#F58A80"],
  ["feedback.danger.surface", "#FFF0EE", "#2F0503"],
  ["feedback.danger.border", "#FEA69D", "#B42318"],
  ["feedback.info.fg", "#0C55AB", "#7FB3F5"],
  ["feedback.info.surface", "#ECF6FF", "#071A35"],
  ["feedback.info.border", "#7FB3F5", "#0C55AB"],
  ["rim.container.start", "#FFFFFF", "#FFFFFF"],
  ["rim.container.end", "#16151D", "#FFFFFF"],
  ["rim.control.start", "#16151D", "#FFFFFF"],
  ["rim.control.end", "#16151D", "#FFFFFF"],
  ["rim.check.start", "#16151D", "#FFFFFF"],
  ["rim.check.end", "#16151D", "#FFFFFF"],
  ["rim.float.start", "#FFFFFF", "#FFFFFF"],
  ["rim.float.end", "#16151D", "#FFFFFF"],
  ["rim.panel.start", "#FFFFFF", "#FFFFFF"],
  ["rim.panel.end", "#FFFFFF", "#FFFFFF"],
  // ORV-351 (tech notes 2.1): the stage's rim is white in both modes, and the inner layer is Studio-scoped,
  // so inside the brand boundary it renders its remap target, the brand's solid sunken ground.
  ["rim.stage.start", "#FFFFFF", "#FFFFFF"],
  ["rim.stage.end", "#FFFFFF", "#FFFFFF"],
  ["surface.stage-layer", "#EBEAE4", "#25242E"],
  ["backdrop.ground", "#F4F4F0", "#16151D"],
  ["backdrop.glow-start", "#F4F4F0", "#16151D"],
  ["backdrop.glow-end", "#F4F4F0", "#16151D"],
  // D6 (ORV-348 PR 2): a locked group, so it follows the Studio's grey and moved from the base commit's #C6C5CC and #2B2A36
  ["canvas.grid", "#C6C6C6", "#2B2B2B"],
  ["canvas.selection", "#7A22C7", "#B07FEE"],
  // D6 (ORV-348 PR 2): a locked group, so it follows the Studio's grey and moved from the base commit's #16151D and #F2F1EC
  ["port.text", "#161616", "#F1F1F1"],
  ["port.image", "#0F766E", "#5EEAD4"],
  ["port.palette", "#A21CAF", "#F0ABFC"],
  ["port.type", "#4338CA", "#A5B4FC"],
  ["port.profile", "#C2410C", "#FDBA74"],
  // D6 (ORV-348 PR 2): a locked group, so it follows the Studio's grey and moved from the base commit's #5B5A66 and #A9A7B3
  ["edge.stroke", "#5B5B5B", "#A8A8A8"],
  // D6 (ORV-348 PR 2): a locked group, so it follows the Studio's grey and moved from the base commit's #16151D and #F2F1EC
  ["edge.stroke-hover", "#161616", "#F1F1F1"],
  ["edge.stroke-selected", "#7A22C7", "#B07FEE"],
  ["edge.stroke-invalid", "#B42318", "#F58A80"],
  ["edge.stroke-stale", "#B54708", "#F0A060"],
  ["status.running", "#0C55AB", "#7FB3F5"],
  ["status.stale", "#B54708", "#F0A060"],
  // D6 (ORV-348 PR 2): a locked group, so it follows the Studio's grey and moved from the base commit's #5B5A66 and #A9A7B3
  ["status.locked", "#5B5B5B", "#A8A8A8"],
  ["ai.gradient-start", "#7A22C7", "#B07FEE"],
  ["ai.gradient-end", "#1D6FD6", "#7FB3F5"],
];

function need<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("expected a value");
  return value;
}

const orivilo = need(BRAND_PROFILES.find((p) => p.id === "orivilo"));

/** Resolved value of a semantic path under a set, for one mode. */
function valueOf(set: Profile["tokens"], path: string, mode: Mode): string {
  const token = need(set.get("semantic", path));
  return String(set.resolve(token, mode).value);
}

/** `orv52-vector-1`: the brand method's vector, a typed fixture. */
const FACTS: ResolveInput["facts"] = {
  personality: { playful: 65, expressive: 70, structured: 80, warm: 70, premium: 65 },
  industry: null,
  audiences: [],
  avoid: [],
};

/** `orv52-locks-1`: the three decisions the owner already made. */
const LOCKS: ResolveInput["locked"] = {
  shape: "rounded",
  surfaceTreatment: "flat",
  typeVoice: "single",
};

const asCurated = (p: Profile): CuratedProfile => ({
  id: p.id,
  decisions: p.decisions as CuratedProfile["decisions"],
});

function input(locked: ResolveInput["locked"]): ResolveInput {
  return {
    catalogVersion: "catalog-1",
    facts: FACTS,
    locked,
    adjustments: [],
    rules: [...STARTER_RULES],
    knowledgeIds: [...STARTER_KNOWLEDGE_IDS],
    profiles: [...CURATED_PROFILES, ...BRAND_PROFILES.map(asCurated)],
  };
}

describe("orivilo registration (orv52-scope-1, row 8)", () => {
  it("is a brand profile in its own list and in none of the customer lists", () => {
    expect(BRAND_PROFILES.map((p) => p.id)).toEqual(["orivilo"]);
    expect(profiles.map((p) => p.id)).not.toContain("orivilo");
    expect(CURATED_PROFILES.map((p) => p.id)).not.toContain("orivilo");
    expect(PROFILE_IDS).toEqual(["neutral", "professional", "friendly"]);
  });

  it("declares the id and the name of orv52-tokens-1", () => {
    expect(orivilo.id).toBe("orivilo");
    expect(orivilo.name).toEqual({ th: "ORIVILO", en: "ORIVILO" });
    expect(orivilo.description).toMatch(/hand-copied/);
    expect(orivilo.description).toMatch(/not generated/);
  });
});

describe("row 1: orivilo.json is valid (orv52-tokens-1, orv52-decisions-1)", () => {
  it("validates against the base set with no errors", () => {
    expect(new Profile(base, oriviloSource as ProfileSource).validate()).toEqual([]);
  });

  it("declares the five decisions of orv52-decisions-1", () => {
    expect(orivilo.decisions).toEqual({
      shape: "rounded",
      surfaceTreatment: "flat",
      emphasis: "expressive",
      typeVoice: "single",
      motion: "standard",
    });
    for (const [key, value] of Object.entries(orivilo.decisions)) {
      expect(DECISION_VOCABULARY[key as keyof typeof DECISION_VOCABULARY]).toContain(value);
    }
  });

  it("overrides exactly the ten identity tokens, the three action tokens, the three panel tokens, the eight light surface tokens and the 21 restated tokens, and owns the fourteen steps of the ramp ink", () => {
    expect([...orivilo.overrides].sort()).toEqual(
      [
        ...IDENTITY_TOKENS,
        ...ACTION_TOKENS,
        ...PANEL_TOKENS,
        ...SURFACE_TOKENS.map(([path]) => path),
        ...RESTATED.map(([path]) => path),
      ].sort(),
    );
    // 24 on develop after ORV-323 PR 268 and the panel tokens of round 3 (tech notes section 47),
    // plus the 21 of ORV-348 (tech notes section 4.3).
    expect(orivilo.overrides).toHaveLength(45);
    expect(orivilo.ownPrimitives).toEqual(INK_STEPS.map((step) => `color.ink.${step}`));
  });

  it("restates each of the 21 tokens with the base set's own reference read in the ramp ink (ORV-348)", () => {
    expect(RESTATED).toHaveLength(21);
    for (const [path, light, dark] of RESTATED) {
      expect(need(orivilo.tokens.get("semantic", path)).raw, path).toEqual({ light, dark });
    }
  });

  it("restates the three panel tokens of tech notes section 47, and no emphasis token", () => {
    const raw = (path: string) => need(orivilo.tokens.get("semantic", path)).raw;
    expect(raw("elevation.glass.panel-opacity")).toEqual({
      light: "{opacity.100}",
      dark: "{opacity.100}",
    });
    expect(raw("surface.panel-tile")).toEqual({
      light: "{color.ink.150}",
      dark: "{color.ink.750}",
    });
    expect(raw("surface.panel-tile-fill")).toEqual({
      light: "{color.white}",
      dark: "{color.ink.800}",
    });
    expect(
      orivilo.overrides.filter((path) => /^surface\.emphasis-|^text\.on-emphasis$/.test(path)),
    ).toEqual([]);
  });

  it("reads the light panel tile from the same primitive as its sunken step (the tile of a card)", () => {
    const light = (path: string) =>
      need(orivilo.tokens.get("semantic", path)).raw as { light: string };
    expect(light("surface.panel-tile").light).toBe(light("surface.sunken").light);
  });

  it("adds none of the three panel tokens to brand spec v1.1's mapped values", () => {
    for (const path of PANEL_TOKENS) expect(SPEC_VALUES.map((v) => v.token)).not.toContain(path);
  });

  it("restates the eight tokens of book-paper-1 at the steps of the ramp ink, and their dark value as the row 8 table holds it", () => {
    expect(SURFACE_TOKENS).toHaveLength(8);
    for (const [path, light, hex, dark] of SURFACE_TOKENS) {
      expect(need(orivilo.tokens.get("semantic", path)).raw, path).toEqual({
        light: `{color.${light}}`,
        dark: `{color.${dark}}`,
      });
      expect(valueOf(orivilo.tokens, path, "light").toUpperCase(), `${path} light`).toBe(hex);
      // The row 8 table, not the base set: the base set's grey loses its hue in PR 2 of ORV-348.
      expect(valueOf(orivilo.tokens, path, "dark").toUpperCase(), `${path} dark`).toBe(
        need(BRAND_COLOURS.find(([p]) => p === path))[2],
      );
      // The neutral set keeps the Studio's grey: the eight differ from the brand's in light only.
      expect(valueOf(tokens, path, "light").toUpperCase(), `${path} neutral light`).not.toBe(hex);
    }
  });

  it("makes the brand's paper #F4F4F0 and the neutral set's #F4F4F4 (book-paper-1, ORV-323 row 40)", () => {
    expect(valueOf(orivilo.tokens, "surface.canvas", "light").toUpperCase()).toBe("#F4F4F0");
    expect(valueOf(tokens, "surface.canvas", "light").toUpperCase()).toBe("#F4F4F4");
  });

  it("restates the violet action of the brand spec, where the Studio's action is ink (ADR 0025 decision 4)", () => {
    const violet = {
      "action.primary": ["violet.600", "violet.400"],
      "action.primary-hover": ["violet.700", "violet.300"],
      "action.primary-press": ["violet.900", "violet.500"],
    } as const;
    for (const [path, [light, dark]] of Object.entries(violet)) {
      expect(need(orivilo.tokens.get("semantic", path)).raw, path).toEqual({
        light: `{color.${light}}`,
        dark: `{color.${dark}}`,
      });
      expect(valueOf(orivilo.tokens, path, "light"), path).not.toBe(valueOf(tokens, path, "light"));
    }
  });

  it("keeps focus.ring equal to its own action.primary, as every shipped profile does", () => {
    for (const mode of MODES) {
      expect(valueOf(orivilo.tokens, "focus.ring", mode)).toBe(
        valueOf(orivilo.tokens, "action.primary", mode),
      );
    }
  });

  it("names a decision its tokens contradict (the shape check is live)", () => {
    const source = {
      ...(oriviloSource as ProfileSource),
      $decisions: { ...oriviloSource.$decisions, shape: "crisp" },
    };
    expect(new Profile(base, source).validate().join("\n")).toMatch(/shape crisp/);
  });
});

describe("row 2: every contrast pair meets its floor under orivilo", () => {
  const results = checkContrast([{ id: "orivilo", set: orivilo.tokens }], { boundary: "report" });

  it("checks both modes", () => {
    expect(new Set(results.map((r) => r.mode))).toEqual(new Set(MODES));
    expect(results.length).toBeGreaterThanOrEqual(120);
  });

  for (const r of results) {
    it(`${r.mode}: ${r.fg} on ${r.bg} is at least ${r.floor}`, () => {
      expect(r.ratio, `${r.fgValue} on ${r.bgValue}`).not.toBeNull();
      expect(r.ratio ?? 0, `${r.fgValue} on ${r.bgValue}`).toBeGreaterThanOrEqual(r.floor);
    });
  }
});

describe("row 3: orivilo renders the base look on its ten identity tokens", () => {
  for (const mode of MODES) {
    for (const path of IDENTITY_TOKENS) {
      it(`${path}, ${mode}`, () => {
        // The brand's ink on the signature stays #16151D in dark while the base set's ink moves to
        // #161616 (orv348-brand-1): brand.ink dark is compared with the row 8 table, not the base set.
        const expected =
          path === "brand.ink" && mode === "dark"
            ? need(BRAND_COLOURS.find(([p]) => p === path))[2]
            : valueOf(tokens, path, mode);
        expect(valueOf(orivilo.tokens, path, mode)).toBe(expected);
      });
    }
  }
});

describe("rows 4 to 6: the resolver chooses orivilo from ORIVILO's vector", () => {
  it("row 4: without locks the shape rules tie and friendly wins", () => {
    const result = resolveProfile(input({}));
    expect(result.status).toBe("conflicted");
    expect(result.conflicts).toEqual([
      {
        kind: "rule-tie",
        key: "shape",
        candidates: [
          { value: "crisp", rules: ["shape.structured-crisp"] },
          { value: "soft", rules: ["shape.playful-soft"] },
        ],
      },
    ]);
    expect(Object.keys(result.decisions)).toEqual(["emphasis", "typeVoice"]);
    expect(result.decisions.emphasis?.value).toBe("expressive");
    expect(result.decisions.typeVoice?.value).toBe("paired");
    expect(result.open).toEqual(["shape", "surfaceTreatment", "motion"]);
    expect(result.profileId).toBe("friendly");
  });

  it("row 5: with the three brand locks the resolver picks orivilo and reports every disagreement", () => {
    const result = resolveProfile(input(LOCKS));
    expect(result.profileId).toBe("orivilo");
    expect(result.profileTies).toEqual([]);
    expect(result.unsupported).toEqual([]);
    expect(result.conflicts.map((c) => c.kind)).toEqual(["locked", "locked", "locked"]);
    expect(
      result.conflicts.map((c) =>
        c.kind === "locked" ? `${c.key}:${c.locked}:${c.proposed}` : "tie",
      ),
    ).toEqual(["shape:rounded:crisp", "shape:rounded:soft", "typeVoice:single:paired"]);
    expect(result.open).toEqual(["motion"]);
  });

  it("row 6: the same input gives the same fingerprint", () => {
    expect(resolveProfile(input(LOCKS)).fingerprint).toBe(resolveProfile(input(LOCKS)).fingerprint);
  });
});

/**
 * Row 7, `orv52-match-1`. Brand spec §5 (light) and its dark set line, mapped to semantic tokens.
 * A spec value matches when the hex the profile renders for the token and mode equals it, upper
 * case, no rounding. A Studio-scoped token renders its STUDIO_REMAP target.
 */
interface SpecValue {
  token: string;
  mode: Mode;
  hex: string;
}

const light = (token: string, hex: string): SpecValue => ({ token, mode: "light", hex });
const dark = (token: string, hex: string): SpecValue => ({ token, mode: "dark", hex });

const SPEC_VALUES: readonly SpecValue[] = [
  light("surface.canvas", "#F4F4F0"),
  light("surface.card", "#FFFFFF"),
  light("surface.selected", "#F4EEFD"),
  light("surface.inverse", "#16151D"),
  light("text.primary", "#16151D"),
  light("text.secondary", "#5B5A66"),
  light("text.body-soft", "#3A394A"),
  light("action.primary", "#7A22C7"),
  light("action.primary-hover", "#6B22B0"),
  light("action.primary-press", "#3F1366"),
  light("selection.fg", "#6B22B0"),
  light("focus.ring", "#16151D"),
  light("border.control", "#85838F"),
  light("border.subtle", "#E3E2DC"),
  light("brand.signature", "#7A22C7"),
  light("feedback.success.fg", "#0B6E4F"),
  light("feedback.warning.fg", "#B54708"),
  light("feedback.danger.fg", "#B42318"),
  light("feedback.info.fg", "#1D6FD6"),
  dark("surface.canvas", "#16151D"),
  dark("surface.card", "#1E1D26"),
  dark("text.primary", "#F2F1EC"),
  dark("text.secondary", "#A9A7B3"),
  dark("action.primary", "#B07FEE"),
  dark("brand.signature", "#B07FEE"),
  dark("action.intent", "#D9F66F"),
];

/** The diff table's colour rows, keyed by the spec value they explain. */
const COLOUR_DIFFS: Readonly<Record<string, string>> = {
  "focus.ring/light": "d-1",
  "text.body-soft/light": "d-2",
  "feedback.info.fg/light": "d-3",
  "action.intent/dark": "d-4",
  "border.control/light": "d-11",
  "border.subtle/light": "d-12",
};

/** The hex a set renders for a spec value, as the token source writes it; null for no such token. */
function renders(set: Profile["tokens"], value: SpecValue): string | null {
  const token = set.get("semantic", STUDIO_REMAP[value.token] ?? value.token);
  return token ? String(set.resolve(token, value.mode).value) : null;
}

/** `orv52-match-1`: equal hex, compared upper-case, no rounding. */
function sameHex(rendered: string | null, spec: string): boolean {
  return rendered !== null && rendered.toUpperCase() === spec.toUpperCase();
}

describe("row 7: where orivilo departs from brand spec v1.1 (orv52-match-1)", () => {
  it("maps 26 spec values: 19 light rows and 7 dark values", () => {
    expect(SPEC_VALUES.filter((v) => v.mode === "light")).toHaveLength(19);
    expect(SPEC_VALUES.filter((v) => v.mode === "dark")).toHaveLength(7);
  });

  it("does not match exactly the colour rows of the diff table, d-1 to d-4, d-11 and d-12 (d-13 is withdrawn, book-paper-1)", () => {
    const mismatched = SPEC_VALUES.filter((v) => !sameHex(renders(orivilo.tokens, v), v.hex)).map(
      (v) => `${v.token}/${v.mode}`,
    );
    expect(mismatched.sort()).toEqual(Object.keys(COLOUR_DIFFS).sort());
    expect(mismatched.map((id) => COLOUR_DIFFS[id]).sort()).toEqual([
      "d-1",
      "d-11",
      "d-12",
      "d-2",
      "d-3",
      "d-4",
    ]);
  });

  it("matches by exact hex, upper-case, with no rounding (worked example 3)", () => {
    expect(sameHex("#7a22c7", "#7A22C7")).toBe(true);
    expect(sameHex("#7A22C7", "#7a22c7")).toBe(true);
    expect(sameHex("#7A22C7", "#7A22C8")).toBe(false);
    expect(sameHex(null, "#7A22C7")).toBe(false);
    const rendered = (token: string) => renders(orivilo.tokens, light(token, ""));
    expect([
      sameHex(rendered("focus.ring"), "#16151D"),
      sameHex(rendered("action.primary"), "#7A22C7"),
      sameHex(rendered("feedback.info.fg"), "#1D6FD6"),
    ]).toEqual([false, true, false]);
    expect(rendered("feedback.info.fg")?.toUpperCase()).toBe("#0C55AB");
  });

  it("has no text.body-soft token, so d-2 is a missing token and not a near miss", () => {
    expect(orivilo.tokens.get("semantic", "text.body-soft")).toBeUndefined();
  });

  it("compares the remap target for a Studio token (lime renders as action.primary)", () => {
    expect(renders(orivilo.tokens, dark("action.intent", ""))).toBe(
      renders(orivilo.tokens, dark("action.primary", "")),
    );
    expect(valueOf(orivilo.tokens, "action.intent", "dark").toUpperCase()).toBe("#D9F66F");
  });
});

/**
 * Row 8 of ORV-348, `orv348-brand-1`: the brand profile keeps every colour it renders. The closed
 * table BRAND_COLOURS holds what `orivilo` rendered on the base commit; the profile's own ramp `ink`
 * holds the fourteen old grey values, so no colour token moves under it. The tokens of `LOCKED_GROUPS`
 * (canvas, port, edge, status) are in the table too: a profile cannot restate them, they follow the
 * base set, and they change with it in PR 2 (tech notes D6).
 */
describe("row 8 of ORV-348: the brand keeps its colours (orv348-brand-1)", () => {
  /** `path/mode` of every table cell the given set does not render as the table holds it. */
  function differences(set: Profile["tokens"]): string[] {
    const out: string[] = [];
    for (const [path, lightHex, darkHex] of BRAND_COLOURS) {
      for (const [mode, hex] of [
        ["light", lightHex],
        ["dark", darkHex],
      ] as const) {
        const rendered = renders(set, { token: path, mode, hex });
        if (rendered?.toUpperCase() !== hex) out.push(`${path}/${mode}`);
      }
    }
    return out;
  }

  /** A profile built in memory from orivilo.json with one step of its ramp `ink` set to `hex`. */
  function withInk(step: string, hex: string): Profile {
    const source = structuredClone(oriviloSource) as unknown as {
      primitives: { color: { ink: Record<string, { $value: string }> } };
    };
    need(source.primitives.color.ink[step]).$value = hex;
    return new Profile(base, source as unknown as ProfileSource);
  }

  it("holds every semantic colour token once, 99 of them, and no other path", () => {
    const colours = tokens
      .layer("semantic")
      .filter((t) => t.type === "color")
      .map((t) => t.path);
    expect(colours).toHaveLength(99);
    expect(BRAND_COLOURS).toHaveLength(99);
    expect(BRAND_COLOURS.map(([path]) => path).sort()).toEqual([...colours].sort());
  });

  it("renders every token of the table in light and in dark as on the base commit, but the ten cells of the five locked tokens, which hold their PR 2 values (D6)", () => {
    expect(differences(orivilo.tokens)).toEqual([]);
  });

  it("owns the fourteen steps of ink, valued as the base gray ramp was before ORV-348", () => {
    expect(orivilo.ownPrimitives).toEqual(INK_STEPS.map((step) => `color.ink.${step}`));
    const values = orivilo.ownPrimitives.map((path) =>
      String(orivilo.tokens.resolve(need(orivilo.tokens.get("primitive", path)), "light").value),
    );
    expect(values.map((v) => v.toUpperCase())).toEqual([...INK_VALUES]);
  });

  it("emits its paper through its own ramp in the CSS it writes at runtime (the brand half of row 7)", () => {
    const css = orivilo.emitCss();
    expect(css).toContain("--op-color-ink-50: #F4F4F0;");
    expect(css).toContain("--ds-surface-canvas: var(--op-color-ink-50);");
  });

  it("goes red when a step of ink moves: ink.50 at #F4F4F4 fails surface.canvas and, through STUDIO_REMAP, backdrop.ground", () => {
    expect(differences(withInk("50", "#F4F4F4").tokens)).toEqual(
      expect.arrayContaining(["surface.canvas/light", "backdrop.ground/light"]),
    );
  });
});
