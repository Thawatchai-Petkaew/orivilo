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
 * the Studio's own set (`neutral`) stays hue-free. A closed list, in the rule's table order; the dark
 * value of each is the base set's own reference.
 */
const SURFACE_TOKENS = [
  ["surface.raised", "gray.25", "#FCFCFA", "gray.800"],
  ["surface.canvas", "gray.50", "#F4F4F0", "gray.900"],
  ["surface.board", "gray.100", "#F2F1EC", "gray.950"],
  ["surface.sunken", "gray.150", "#EBEAE4", "gray.750"],
  ["surface.hover", "gray.200", "#E3E2DC", "gray.700"],
  ["surface.disabled", "gray.200", "#E3E2DC", "gray.700"],
  ["border.control-hover", "gray.300", "#C6C5CC", "gray.600"],
  ["action.primary-disabled", "gray.300", "#C6C5CC", "gray.700"],
] as const;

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

  it("overrides exactly the ten identity tokens, the three action tokens, the three panel tokens and the eight light surface tokens, and adds no primitive", () => {
    expect([...orivilo.overrides].sort()).toEqual(
      [
        ...IDENTITY_TOKENS,
        ...ACTION_TOKENS,
        ...PANEL_TOKENS,
        ...SURFACE_TOKENS.map(([path]) => path),
      ].sort(),
    );
    // 21 on develop after ORV-323 PR 268 plus the three panel tokens of round 3 (tech notes section 47).
    expect(orivilo.overrides).toHaveLength(24);
    expect(orivilo.ownPrimitives).toEqual([]);
  });

  it("restates the three panel tokens of tech notes section 47, and no emphasis token", () => {
    const raw = (path: string) => need(orivilo.tokens.get("semantic", path)).raw;
    expect(raw("elevation.glass.panel-opacity")).toEqual({
      light: "{opacity.100}",
      dark: "{opacity.100}",
    });
    expect(raw("surface.panel-tile")).toEqual({
      light: "{color.gray.150}",
      dark: "{color.gray.750}",
    });
    expect(raw("surface.panel-tile-fill")).toEqual({
      light: "{color.white}",
      dark: "{color.gray.800}",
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

  it("restates the light value of the eight tokens of book-paper-1 with their warm grey steps, and their dark value as the base set's own", () => {
    expect(SURFACE_TOKENS).toHaveLength(8);
    for (const [path, light, hex, dark] of SURFACE_TOKENS) {
      expect(need(orivilo.tokens.get("semantic", path)).raw, path).toEqual({
        light: `{color.${light}}`,
        dark: `{color.${dark}}`,
      });
      expect(valueOf(orivilo.tokens, path, "light").toUpperCase(), `${path} light`).toBe(hex);
      expect(valueOf(orivilo.tokens, path, "dark"), `${path} dark`).toBe(
        valueOf(tokens, path, "dark"),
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
        expect(valueOf(orivilo.tokens, path, mode)).toBe(valueOf(tokens, path, mode));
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
