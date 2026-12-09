/**
 * The profile contract (DESIGN.md §5, §8; spec E2-2). Fails when a profile overrides a name that
 * does not exist, touches a locked group, collides with a base primitive, references an unknown
 * primitive, declares a decision its tokens contradict, or when src/profiles/generated.css is
 * stale. Contrast under each profile is checked in ../tokens/contrast-pairs.test.ts (E0-5).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { DECISION_VOCABULARY, curatedProfileSchema } from "@orivilo/intent-engine";
import { describe, expect, it } from "vitest";
import component from "../tokens/source/component.json" with { type: "json" };
import primitives from "../tokens/source/primitives.json" with { type: "json" };
import semantic from "../tokens/source/semantic.json" with { type: "json" };
import { MODES, tokens } from "../tokens/index";
import {
  BRAND_PROFILES,
  CONTRAST_SETS,
  DECISIONS,
  LOCKED_GROUPS,
  PROFILE_IDS,
  Profile,
  type ProfileSource,
  STUDIO_REMAP,
  emitProfilesCss,
  profiles,
} from "./index";

const base = { primitives, semantic, component };

function need<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("expected a value");
  return value;
}

/** A minimal valid profile to mutate in the defect tests. */
function source(overrides: Partial<ProfileSource> = {}): ProfileSource {
  return {
    $id: "probe",
    $name: { th: "ทดสอบ", en: "Probe" },
    $description: "test fixture",
    $decisions: { shape: "rounded", surfaceTreatment: "flat" },
    semantic: {
      ...IDENTITY_OVERRIDES,
      action: { primary: { $value: { light: "{color.blue.700}", dark: "{color.blue.300}" } } },
    },
    ...overrides,
  };
}

/** Every identity token, mapped to blue, so a fixture is valid unless a test breaks something else. */
const IDENTITY_OVERRIDES = {
  surface: { selected: { $value: { light: "{color.blue.50}", dark: "{color.blue.950}" } } },
  text: {
    link: { $value: { light: "{color.blue.700}", dark: "{color.blue.300}" } },
    "link-hover": { $value: { light: "{color.blue.900}", dark: "{color.blue.200}" } },
    brand: { $value: { light: "{color.blue.700}", dark: "{color.blue.300}" } },
  },
  selection: {
    bg: { $value: { light: "{color.blue.50}", dark: "{color.blue.950}" } },
    fg: { $value: { light: "{color.blue.700}", dark: "{color.blue.300}" } },
  },
  focus: { ring: { $value: { light: "{color.blue.700}", dark: "{color.blue.300}" } } },
  brand: {
    signature: { $value: { light: "{color.blue.600}", dark: "{color.blue.400}" } },
    "dot-small": { $value: { light: "{color.blue.700}", dark: "{color.blue.400}" } },
    ink: { $value: { light: "{color.white}", dark: "{color.gray.900}" } },
  },
};

/** Merges an override tree into the fixture's semantic tree (one level of groups). */
function withSemantic(extra: Record<string, Record<string, unknown>>): ProfileSource {
  const base = source();
  const semantic: Record<string, unknown> = { ...base.semantic };
  for (const [group, nodes] of Object.entries(extra)) {
    semantic[group] = { ...((semantic[group] as Record<string, unknown>) ?? {}), ...nodes };
  }
  return { ...base, semantic };
}

describe("the shipped profiles", () => {
  it("are professional and friendly, after neutral", () => {
    expect(PROFILE_IDS).toEqual(["neutral", "professional", "friendly"]);
    expect(profiles.map((p) => p.id)).toEqual(["professional", "friendly"]);
  });

  for (const p of profiles) {
    describe(p.id, () => {
      it("is valid", () => {
        expect(p.validate()).toEqual([]);
      });

      it("overrides a real share of the contract and adds its own ramps", () => {
        expect(p.overrides.length).toBeGreaterThanOrEqual(30);
        expect(p.ownPrimitives.length).toBeGreaterThanOrEqual(12);
        expect(p.tokens.layer("semantic").length).toBe(tokens.layer("semantic").length);
      });

      it("counts the overrides and own primitives of ORV-322 round 3 (tech notes 12.2, 12.3, 29 and 47)", () => {
        const counts = { professional: [51, 24], friendly: [50, 36] } as const;
        expect([p.overrides.length, p.ownPrimitives.length]).toEqual(
          counts[p.id as keyof typeof counts],
        );
      });

      // Tech notes section 29: round 2 adds exactly four restatements to each profile (round 1 held 40
      // and 39), each replacing the whole value with both modes.
      it("restates exactly the four tokens of tech notes section 29 in round 2", () => {
        const round2 = {
          "rim.check.start-opacity": { light: "{opacity.12}", dark: "{opacity.42}" },
          "rim.check.end-opacity": { light: "{opacity.20}", dark: "{opacity.26}" },
          "elevation.glass.opacity": { light: "{opacity.glass}", dark: "{opacity.glass-dense}" },
          "surface.board":
            p.id === "professional"
              ? { light: "{color.slate.100}", dark: "{color.gray.950}" }
              : { light: "{color.cream.100}", dark: "{color.gray.950}" },
        };
        for (const [path, value] of Object.entries(round2)) {
          expect(p.overrides, path).toContain(path);
          expect(need(p.tokens.get("semantic", path)).raw, path).toEqual(value);
        }
        // Round 3 adds seven more (section 47, the next test); round 1 held 40 and 39.
        expect(p.overrides.length - Object.keys(round2).length - 7).toBe(
          p.id === "professional" ? 40 : 39,
        );
      });

      // Tech notes section 47: round 3 adds exactly seven restatements to each profile, each replacing
      // the whole value, and no profile carries the Studio-scoped emphasis plane.
      it("restates exactly the seven tokens of tech notes section 47 in round 3", () => {
        const ramp = p.id === "professional" ? "slate" : "cream";
        const c = (step: string) => `{color.${ramp}.${step}}`;
        const round3: Record<string, unknown> = {
          "shape.tile.radius": p.id === "professional" ? "{radius.6}" : "{radius.16}",
          "surface.row-current": { light: c("900"), dark: c("700") },
          "text.on-row-current": { light: c("100"), dark: c("50") },
          "text.on-row-current-secondary": { light: c("400"), dark: c("200") },
          "surface.panel-tile": { light: c("100"), dark: c("950") },
          "surface.panel-tile-fill": { light: "{color.white}", dark: c("800") },
          "elevation.glass.panel-opacity": { light: "{opacity.100}", dark: "{opacity.100}" },
        };
        expect(Object.keys(round3)).toHaveLength(7);
        for (const [path, value] of Object.entries(round3)) {
          expect(p.overrides, path).toContain(path);
          expect(need(p.tokens.get("semantic", path)).raw, path).toEqual(value);
        }
      });

      it("overrides no emphasis token: the plane is Studio-scoped and renders as the signature", () => {
        expect(
          p.overrides.filter((path) => /^surface\.emphasis-|^text\.on-emphasis$/.test(path)),
        ).toEqual([]);
      });

      it("restates no backdrop token: its colours remap to the canvas and its shares change nothing", () => {
        expect(p.overrides.filter((path) => path.startsWith("backdrop."))).toEqual([]);
      });

      it("restates the light hairline in its own ramp, as color.gray.300 and gray.600 are in the base set", () => {
        const ramp = { professional: "slate", friendly: "cream" } as const;
        const name = ramp[p.id as keyof typeof ramp];
        expect(need(p.tokens.get("semantic", "border.control-hover")).raw).toEqual({
          light: `{color.${name}.300}`,
          dark: `{color.${name}.600}`,
        });
      });

      it("restates no border that the Studio sets draw as none, but may keep its own card edge", () => {
        for (const path of ["border.control", "border.subtle", "border.disabled"]) {
          expect(p.overrides, path).not.toContain(path);
        }
        expect(p.overrides.includes("border.card")).toBe(p.id === "professional");
      });

      it("leaves the locked groups at their base values in both modes", () => {
        for (const t of tokens.layer("semantic")) {
          if (!LOCKED_GROUPS.includes(t.path.split(".")[0] ?? "")) continue;
          const under = p.tokens.get("semantic", t.path);
          expect(under).toBeDefined();
          if (!under) continue;
          for (const mode of MODES) {
            expect(p.tokens.resolve(under, mode).value).toEqual(tokens.resolve(t, mode).value);
          }
        }
      });

      it("leaves shape.round.radius at the full radius, so a radio stays round (ORV-221)", () => {
        expect(p.overrides).not.toContain("shape.round.radius");
        const under = p.tokens.get("semantic", "shape.round.radius");
        expect(under).toBeDefined();
        if (!under) return;
        for (const mode of MODES) {
          const full = tokens.get("semantic", "shape.round.radius");
          expect(full && p.tokens.resolve(under, mode).value).toEqual(
            full && tokens.resolve(full, mode).value,
          );
        }
      });

      it("changes the look: action, canvas, and control radius differ from neutral or from each other", () => {
        const other = profiles.find((o) => o.id !== p.id);
        const changed = ["action.primary", "surface.canvas", "shape.control.radius"].filter(
          (path) => {
            const d = p.diff(path, "light");
            const o = other?.diff(path, "light");
            return d && (d.base !== d.profile || (o && o.profile !== d.profile));
          },
        );
        expect(changed).toEqual(["action.primary", "surface.canvas", "shape.control.radius"]);
      });
    });
  }
});

/**
 * ORV-192 row 9, restated by ADR 0025 decision 3. Focus takes the profile's brand hue: under
 * neutral the ring is the primitive behind `brand.signature` (the action is ink there); under
 * every shipped profile and brand profile it is the primitive behind that profile's
 * `action.primary`. Both in both modes, so the focused line reads as the colour a user sees.
 */
describe("focus.ring is the brand hue under every set and mode (ORV-192 row 9, ADR 0025 decision 3)", () => {
  const sets = [
    { id: "neutral", tokens, hue: "brand.signature" },
    ...[...profiles, ...BRAND_PROFILES].map((p) => ({
      id: p.id,
      tokens: p.tokens,
      hue: "action.primary",
    })),
  ];
  for (const set of sets) {
    for (const mode of MODES) {
      it(`${set.id}, ${mode}: the ring equals ${set.hue}`, () => {
        const ring = set.tokens.get("semantic", "focus.ring");
        const hue = set.tokens.get("semantic", set.hue);
        if (!ring || !hue) throw new Error(`focus.ring or ${set.hue} is missing`);
        expect(set.tokens.resolve(ring, mode).value).toEqual(set.tokens.resolve(hue, mode).value);
        expect(set.tokens.resolve(ring, mode).chain).toEqual(set.tokens.resolve(hue, mode).chain);
      });
    }
  }

  it("under neutral the ring is not the action: the action is ink and the ring stays violet", () => {
    const ring = need(tokens.get("semantic", "focus.ring"));
    const action = need(tokens.get("semantic", "action.primary"));
    for (const mode of MODES) {
      expect(tokens.resolve(ring, mode).value).not.toEqual(tokens.resolve(action, mode).value);
    }
  });
});

/**
 * ORV-192 row 7. A browser draws a weight only from the faces the loaded files carry (fonts.css):
 * a value between two faces splits a Thai and Latin line across two faces, so the line looks uneven.
 */
const WEIGHTS_BY_FAMILY: Record<string, readonly number[]> = {
  Inter: [400, 500, 600],
  "IBM Plex Mono": [400, 500],
};

describe("type weights", () => {
  const sets = [
    { id: "neutral", set: tokens },
    ...profiles.map((p) => ({ id: p.id, set: p.tokens })),
  ];

  for (const { id, set } of sets) {
    it(`under ${id}, every type.* weight is one its stack carries`, () => {
      const types = set.layer("semantic").filter((t) => t.path.startsWith("type."));
      expect(types.length).toBeGreaterThanOrEqual(12);
      for (const t of types) {
        const v = set.resolve(t, "light").value as { fontFamily: string[]; fontWeight: number };
        const allowed = WEIGHTS_BY_FAMILY[v.fontFamily[0] ?? ""];
        expect(allowed, `${t.path} has a known first family`).toBeDefined();
        expect(allowed, `${t.path} weight ${v.fontWeight}`).toContain(Number(v.fontWeight));
      }
    });

    it(`under ${id}, display and heading are 500, numerals lead at 400 (ORV-322, uil-numeral-1), body and code are 400`, () => {
      const weight = (path: string) => {
        const token = set.get("semantic", path);
        if (!token) throw new Error(`no semantic token ${path}`);
        return Number((set.resolve(token, "light").value as { fontWeight: number }).fontWeight);
      };
      for (const path of [
        "type.display.lg",
        "type.display.md",
        "type.heading.md",
        "type.heading.sm",
        "type.label.md",
        "type.label.sm",
        "type.control.md",
      ]) {
        expect(weight(path), path).toBe(500);
      }
      for (const path of [
        "type.numeral.lg",
        "type.numeral.md",
        "type.body.lg",
        "type.body.md",
        "type.body.sm",
        "type.field.sm",
        "type.code.md",
      ]) {
        expect(weight(path), path).toBe(400);
      }
    });
  }
});

/**
 * ORV-275 `type-face-1` (owner, ORV-274 comment 10644; supersedes ORV-192 rows 15 and 16 for the
 * Thai heading face). The browser takes the first family that carries the glyph, so each stack names
 * its Latin face first and its Thai face second: Inter then Anuphan for the four heading styles,
 * Inter then Sarabun for the ten body styles, IBM Plex Mono then Sarabun for code. Every set of
 * `CONTRAST_SETS` (neutral, Professional, Friendly, the ORIVILO brand profile) carries the same
 * families; no stack names IBM Plex Sans or IBM Plex Sans Thai.
 */
describe("type faces (ORV-275 type-face-1)", () => {
  const HEADING = ["type.display.lg", "type.display.md", "type.heading.md", "type.heading.sm"];
  const BODY = [
    "type.body.lg",
    "type.body.md",
    "type.body.sm",
    "type.body.xs",
    "type.label.md",
    "type.label.sm",
    "type.control.md",
    "type.field.sm",
    "type.numeral.lg",
    "type.numeral.md",
  ];
  const CODE = ["type.code.md"];
  const INTER_ANUPHAN = ["Inter", "Anuphan", "system-ui", "sans-serif"];
  const INTER_SARABUN = ["Inter", "Sarabun", "system-ui", "sans-serif"];
  const PLEX_MONO = ["IBM Plex Mono", "Sarabun", "ui-monospace", "monospace"];
  /** Weights each Thai face ships as true faces (fonts.css). */
  const THAI_WEIGHTS: Record<string, readonly number[]> = {
    Anuphan: [400, 500, 600],
    Sarabun: [400, 500, 600],
  };

  it("covers neutral, Professional, Friendly and the ORIVILO brand profile", () => {
    expect(CONTRAST_SETS.map((s) => s.id)).toEqual([
      "neutral",
      "professional",
      "friendly",
      "orivilo",
    ]);
  });

  for (const { id, set } of CONTRAST_SETS) {
    const family = (path: string) => {
      const token = set.get("semantic", path);
      if (!token) throw new Error(`no semantic token ${path}`);
      const value = set.resolve(token, "light").value as string[] | { fontFamily: string[] };
      return Array.isArray(value) ? value : value.fontFamily;
    };
    const weight = (path: string) => {
      const token = set.get("semantic", path);
      if (!token) throw new Error(`no semantic token ${path}`);
      return Number((set.resolve(token, "light").value as { fontWeight: number }).fontWeight);
    };

    it(`under ${id}, the four heading styles and font.display are Inter then Anuphan`, () => {
      for (const path of [...HEADING, "font.display"]) {
        expect(family(path), path).toEqual(INTER_ANUPHAN);
      }
    });

    it(`under ${id}, the ten body styles and font.body are Inter then Sarabun`, () => {
      for (const path of [...BODY, "font.body"]) {
        expect(family(path), path).toEqual(INTER_SARABUN);
      }
    });

    it(`under ${id}, type.code.md and font.mono are IBM Plex Mono then Sarabun`, () => {
      for (const path of [...CODE, "font.mono"]) {
        expect(family(path), path).toEqual(PLEX_MONO);
      }
    });

    it(`under ${id}, no stack names IBM Plex Sans or IBM Plex Sans Thai`, () => {
      const names = set
        .layer("semantic")
        .filter((t) => t.path.startsWith("type.") || t.path.startsWith("font."))
        .map((t) => t.path);
      expect(names.length).toBeGreaterThanOrEqual(15);
      for (const path of names) {
        expect(family(path), path).not.toContain("IBM Plex Sans");
        expect(family(path), path).not.toContain("IBM Plex Sans Thai");
      }
    });

    it(`under ${id}, each style's weight is one its Thai face carries`, () => {
      for (const path of [...HEADING, ...BODY, ...CODE]) {
        const thai = family(path)[1] ?? "";
        const allowed = THAI_WEIGHTS[thai];
        expect(allowed, `${path} has a known Thai face`).toBeDefined();
        expect(allowed, `${path} weight ${weight(path)}`).toContain(weight(path));
      }
    });
  }
});

/**
 * Sarabun's stacks reach 1.25 em above the baseline and its lower vowels 0.33 em below, so a line
 * height under 1.7 lets a stack such as ที่ touch the ุ of the line above (measured, ORV-192 row 18).
 */
describe("running text clears Thai marks (row 18)", () => {
  const sets = [
    { id: "neutral", set: tokens },
    ...profiles.map((p) => ({ id: p.id, set: p.tokens })),
  ];
  for (const { id, set } of sets) {
    it(`under ${id}, every type.body.* line height is at least 1.7`, () => {
      const body = set.layer("semantic").filter((t) => t.path.startsWith("type.body."));
      expect(body.map((t) => t.path).sort()).toEqual([
        "type.body.lg",
        "type.body.md",
        "type.body.sm",
        "type.body.xs",
      ]);
      for (const t of body) {
        const { lineHeight } = set.resolve(t, "light").value as { lineHeight: number };
        expect(lineHeight, t.path).toBeGreaterThanOrEqual(1.7);
      }
    });
    it(`under ${id}, wrapping labels and headings clear Thai marks (ORV-194 row 6)`, () => {
      for (const path of ["type.label.md", "type.heading.sm"]) {
        const token = set.layer("semantic").find((t) => t.path === path);
        if (!token) throw new Error(`no ${path} token`);
        const { lineHeight } = set.resolve(token, "light").value as { lineHeight: number };
        expect(lineHeight, path).toBeGreaterThanOrEqual(1.7);
      }
    });
    it(`under ${id}, a single-line control label is the label at 1.6 (ORV-194 row 6b)`, () => {
      const value = (path: string) => {
        const token = set.layer("semantic").find((t) => t.path === path);
        if (!token) throw new Error(`no ${path} token`);
        return set.resolve(token, "light").value as {
          fontFamily: unknown;
          fontSize: unknown;
          fontWeight: unknown;
          letterSpacing: unknown;
          lineHeight: number;
        };
      };
      const control = value("type.control.md");
      const label = value("type.label.md");
      expect(control.fontFamily).toEqual(label.fontFamily);
      expect(control.fontSize).toEqual(label.fontSize);
      expect(control.fontWeight).toEqual(label.fontWeight);
      expect(control.letterSpacing).toEqual(label.letterSpacing);
      expect(control.lineHeight).toBe(1.6);
    });
    it(`under ${id}, a single-line sm field value is body.sm at 1.6 (ORV-199)`, () => {
      const value = (path: string) => {
        const token = set.layer("semantic").find((t) => t.path === path);
        if (!token) throw new Error(`no ${path} token`);
        return set.resolve(token, "light").value as {
          fontFamily: unknown;
          fontSize: unknown;
          fontWeight: unknown;
          letterSpacing: unknown;
          lineHeight: number;
        };
      };
      const field = value("type.field.sm");
      const body = value("type.body.sm");
      expect(field.fontFamily).toEqual(body.fontFamily);
      expect(field.fontSize).toEqual(body.fontSize);
      expect(field.fontWeight).toEqual(body.fontWeight);
      expect(field.letterSpacing).toEqual(body.letterSpacing);
      expect(field.lineHeight).toBe(1.6);
    });
  }
});

/**
 * Display type pads its own top by `space.stack.lg` (24 px) and `space.stack.md` (16 px) so the
 * tallest Thai stack (ปี๊, ฟื้) stays clear of what sits above it. The paddings were re-measured
 * with Inter and Anuphan in docs/specs/ORV-275/tech.md, section Metrics, at these sizes and these
 * line heights (1.2, 1.25, 1.3 and 1.7: ORV-275 keeps the line heights of ORV-192 row 19 and changes
 * the face only); a change to any of them needs the ink re-measured.
 */
describe("heading stack clearance (row 19, ORV-275 type-clear-1)", () => {
  const dimension = (value: unknown) => {
    const v = value as { value: number; unit?: string } | number | string;
    return typeof v === "object" ? v.value : parseFloat(String(v));
  };
  for (const { id, set } of CONTRAST_SETS) {
    const resolve = (path: string) => {
      const token = set.layer("semantic").find((t) => t.path === path);
      if (!token) throw new Error(`no ${path} token`);
      return set.resolve(token, "light").value as { fontSize: string; lineHeight: number };
    };
    it(`under ${id}, the four heading styles are 56 / 1.2, 32 / 1.25, 24 / 1.3 and 20 / 1.7`, () => {
      const rows: [string, number, number][] = [
        ["type.display.lg", 56, 1.2],
        ["type.display.md", 32, 1.25],
        ["type.heading.md", 24, 1.3],
        ["type.heading.sm", 20, 1.7],
      ];
      for (const [path, size, lineHeight] of rows) {
        const value = resolve(path);
        expect(dimension(value.fontSize), `${path} size`).toBe(size);
        expect(value.lineHeight, `${path} line height`).toBe(lineHeight);
      }
    });
    it(`under ${id}, space.stack.lg is 24 px and space.stack.md 16 px`, () => {
      expect(dimension(resolve("space.stack.lg")), "space.stack.lg").toBe(24);
      expect(dimension(resolve("space.stack.md")), "space.stack.md").toBe(16);
    });
  }
});

describe("profile CSS", () => {
  it("matches the source files (run `pnpm --filter @orivilo/design-system tokens`)", () => {
    const committed = readFileSync(path.join(import.meta.dirname, "generated.css"), "utf8");
    expect(committed).toBe(emitProfilesCss(profiles));
  });

  it("declares each profile on the mode pair of its boundary, with its overrides only", () => {
    const p = new Profile(base, source());
    const css = p.emitCss();
    expect(css).toContain('[data-design-profile="probe"]:not([data-mode="dark"]) {');
    expect(css).toContain('[data-design-profile="probe"][data-mode="dark"] {');
    expect(css).toContain("--ds-action-primary: var(--op-color-blue-700);");
    expect(css).toContain("--ds-action-primary: var(--op-color-blue-300);");
    // The three backdrop colours remap to the canvas (tech notes 27), so the name appears as a
    // reference; no profile block declares the canvas itself.
    expect(css).not.toContain("--ds-surface-canvas:");
    expect(css).not.toContain("--cmp-");
  });

  it("follows the OS for a system boundary with the same dark values", () => {
    const css = new Profile(base, source()).emitCss();
    const media = css.slice(css.indexOf("@media (prefers-color-scheme: dark)"));
    expect(media).toContain('[data-design-profile="probe"][data-mode="system"] {');
    expect(media).toContain("--ds-action-primary: var(--op-color-blue-300);");
    expect(media).not.toContain("--op-color-blue-700");
  });

  it("remaps every Studio-only token to its remap target in every block", () => {
    const css = new Profile(base, source()).emitCss();
    for (const [from, to] of Object.entries(STUDIO_REMAP)) {
      const line = `--ds-${from.replaceAll(".", "-")}: var(--ds-${to.replaceAll(".", "-")});`;
      expect(css.split(line)).toHaveLength(4);
    }
    const studio = tokens.layer("semantic").filter((t) => t.scope === "studio");
    expect(studio.map((t) => t.path).sort()).toEqual(Object.keys(STUDIO_REMAP).sort());
  });

  it("remaps the three backdrop colours to the canvas, so a boundary renders the backdrop flat (tech notes 27)", () => {
    for (const path of ["backdrop.ground", "backdrop.glow-start", "backdrop.glow-end"]) {
      expect(STUDIO_REMAP[path], path).toBe("surface.canvas");
    }
  });

  it("remaps the emphasis plane to the signature and its ink, so a boundary renders the profile's plane (tech notes 46 and 49)", () => {
    expect(STUDIO_REMAP["surface.emphasis-start"]).toBe("brand.signature");
    expect(STUDIO_REMAP["surface.emphasis-end"]).toBe("brand.signature");
    expect(STUDIO_REMAP["text.on-emphasis"]).toBe("brand.ink");
    expect(Object.keys(STUDIO_REMAP)).toHaveLength(14);
  });

  it("remaps the stage's share and its inner layer to the profile's own panel share and solid sunken ground (ORV-351, tech notes 2.1)", () => {
    expect(STUDIO_REMAP["elevation.glass.stage-opacity"]).toBe("elevation.glass.panel-opacity");
    expect(STUDIO_REMAP["surface.stage-layer"]).toBe("surface.sunken");
    expect(STUDIO_REMAP["opacity.stage-layer-start"]).toBe("elevation.glass.panel-opacity");
    expect(STUDIO_REMAP["opacity.stage-layer-end"]).toBe("elevation.glass.panel-opacity");
    const css = new Profile(base, source()).emitCss();
    expect(css).toContain(
      "--ds-elevation-glass-stage-opacity: var(--ds-elevation-glass-panel-opacity);",
    );
    expect(css).toContain("--ds-surface-stage-layer: var(--ds-surface-sunken);");
    expect(css).toContain(
      "--ds-opacity-stage-layer-start: var(--ds-elevation-glass-panel-opacity);",
    );
    expect(css).toContain("--ds-opacity-stage-layer-end: var(--ds-elevation-glass-panel-opacity);");
  });

  it("emits own primitives before the overrides that use them, in both blocks", () => {
    const p = new Profile(base, {
      ...withSemantic({
        action: {
          primary: { $value: { light: "{color.probe.500}", dark: "{color.probe.500}" } },
        },
      }),
      primitives: { color: { probe: { "500": { $type: "color", $value: "#123456" } } } },
    });
    expect(p.validate()).toEqual([]);
    const css = p.emitCss();
    expect(css.match(/--op-color-probe-500: #123456;/g)).toHaveLength(3);
    expect(css.indexOf("--op-color-probe-500")).toBeLessThan(css.indexOf("--ds-action-primary"));
  });

  it("expands a typography override to its five parts", () => {
    const p = new Profile(
      base,
      withSemantic({
        type: {
          display: {
            lg: {
              $value: {
                fontFamily: "{font.family.inter-anuphan}",
                fontSize: "{font.size.56}",
                lineHeight: "{font.line-height.1-2}",
                fontWeight: "{font.weight.700}",
                letterSpacing: "{font.letter-spacing.tight}",
              },
            },
          },
        },
      }),
    );
    expect(p.validate()).toEqual([]);
    const css = p.emitCss();
    for (const part of [
      "font-family",
      "font-size",
      "line-height",
      "font-weight",
      "letter-spacing",
    ]) {
      expect(css).toContain(`--ds-type-display-lg-${part}: var(--op-font-`);
    }
  });
});

describe("Profile.validate catches", () => {
  it("an override of a name that is not in the contract", () => {
    const p = new Profile(
      base,
      withSemantic({ surface: { glow: { $value: "{color.lime.300}" } } }),
    );
    expect(p.validate().join("\n")).toMatch(/surface\.glow is not a semantic token/);
    expect(p.overrides).not.toContain("surface.glow");
  });

  it("an override inside a locked group", () => {
    for (const path of ["feedback.danger.fg", "canvas.grid"]) {
      const [g, ...rest] = path.split(".");
      const node = rest.reduceRight<Record<string, unknown>>((acc, key) => ({ [key]: acc }), {
        $value: { light: "{color.lime.300}", dark: "{color.lime.300}" },
      });
      const p = new Profile(base, withSemantic({ [g ?? ""]: node }));
      expect(p.validate().join("\n")).toContain(`${path} is locked`);
      expect(p.overrides).not.toContain(path);
    }
  });

  it("a primitive that collides with the base", () => {
    const p = new Profile(
      base,
      source({ primitives: { color: { gray: { "900": { $type: "color", $value: "#000000" } } } } }),
    );
    expect(p.validate().join("\n")).toMatch(/color\.gray\.900 already exists/);
    expect(p.ownPrimitives).toEqual([]);
    const t = p.tokens.get("primitive", "color.gray.900");
    expect(t?.raw).toBe("#161616");
  });

  it("a reference to a primitive that does not exist", () => {
    const p = new Profile(
      base,
      withSemantic({
        action: { primary: { $value: { light: "{color.navy.700}", dark: "{color.navy.300}" } } },
      }),
    );
    expect(p.validate().join("\n")).toMatch(/unknown primitive color\.navy\.700/);
  });

  it("a type that does not match the base token", () => {
    const p = new Profile(
      base,
      source({
        semantic: { shape: { control: { radius: { $type: "color", $value: "{radius.4}" } } } },
      }),
    );
    expect(p.validate().join("\n")).toMatch(
      /shape\.control\.radius is dimension, the override says color/,
    );
  });

  it("a colour override without both modes", () => {
    const p = new Profile(
      base,
      withSemantic({ action: { primary: { $value: "{color.blue.700}" } } }),
    );
    expect(p.validate().join("\n")).toMatch(/action\.primary needs a light and a dark value/);
  });

  it("a decision outside the vocabulary or missing", () => {
    expect(
      new Profile(base, source({ $decisions: { shape: "rounded", surfaceTreatment: "glass" } }))
        .validate()
        .join("\n"),
    ).toMatch(/surfaceTreatment "glass" is not one of flat, bordered/);
    expect(
      new Profile(base, source({ $decisions: { shape: "rounded", mood: "calm" } }))
        .validate()
        .join("\n"),
    ).toMatch(/unknown decision "mood"/);
    expect(
      new Profile(base, source({ $decisions: { shape: "rounded" } })).validate().join("\n"),
    ).toMatch(/decision surfaceTreatment is required/);
  });

  it("a decision the tokens contradict", () => {
    const crisp = new Profile(
      base,
      source({ $decisions: { shape: "crisp", surfaceTreatment: "flat" } }),
    );
    expect(crisp.validate().join("\n")).toMatch(/shape crisp needs control radius <= 8/);
    const bordered = new Profile(
      base,
      source({ $decisions: { shape: "rounded", surfaceTreatment: "bordered" } }),
    );
    expect(bordered.validate().join("\n")).toMatch(
      /surfaceTreatment bordered needs a visible border\.card/,
    );
  });

  it("an override of a Studio-only token", () => {
    const p = new Profile(
      base,
      withSemantic({
        action: { intent: { $value: { light: "{color.blue.700}", dark: "{color.blue.300}" } } },
      }),
    );
    expect(p.validate().join("\n")).toMatch(/action\.intent is Studio-only/);
    expect(p.overrides).not.toContain("action.intent");
  });

  /**
   * The conflict case of tech notes 17: a profile that restates a stage value is refused with the
   * Studio-only error and the value is never applied, so the profile's set still resolves the base.
   */
  it("refuses the stage share in a profile, and never applies it (ORV-351)", () => {
    const p = new Profile(
      base,
      withSemantic({
        elevation: {
          glass: { "stage-opacity": { $value: { light: "{opacity.100}", dark: "{opacity.100}" } } },
        },
      }),
    );
    expect(p.validate()).toContain(
      "probe: elevation.glass.stage-opacity is Studio-only; a profile never carries it (inside a boundary it renders as elevation.glass.panel-opacity)",
    );
    expect(p.overrides).not.toContain("elevation.glass.stage-opacity");
    const token = need(p.tokens.get("semantic", "elevation.glass.stage-opacity"));
    expect(p.tokens.resolve(token, "dark").value).toBe(0.4);
  });

  it("refuses the inner layer's share in a profile, and never applies it (ORV-351)", () => {
    const p = new Profile(
      base,
      withSemantic({
        opacity: {
          "stage-layer-start": { $value: { light: "{opacity.0}", dark: "{opacity.30}" } },
        },
      }),
    );
    expect(p.validate()).toContain(
      "probe: opacity.stage-layer-start is Studio-only; a profile never carries it (inside a boundary it renders as elevation.glass.panel-opacity)",
    );
    expect(p.overrides).not.toContain("opacity.stage-layer-start");
    const token = need(p.tokens.get("semantic", "opacity.stage-layer-start"));
    expect(p.tokens.resolve(token, "dark").value).toBe(0.08);
  });

  it("a profile that leaves an identity token at the shell's value", () => {
    const p = new Profile(
      base,
      source({
        semantic: {
          action: { primary: { $value: { light: "{color.blue.700}", dark: "{color.blue.300}" } } },
        },
      }),
    );
    const errors = p.validate().join("\n");
    for (const path of Object.keys(IDENTITY_OVERRIDES).flatMap((g) =>
      Object.keys(IDENTITY_OVERRIDES[g as keyof typeof IDENTITY_OVERRIDES]).map((k) => `${g}.${k}`),
    )) {
      expect(errors).toContain(`${path} carries ORIVILO's identity`);
    }
  });

  it("an id that is not a slug, or neutral", () => {
    expect(new Profile(base, source({ $id: "Pro File" })).validate().join("\n")).toMatch(
      /must match/,
    );
    expect(new Profile(base, source({ $id: "neutral" })).validate().join("\n")).toMatch(
      /neutral is the base/,
    );
  });

  it("nothing on a well-formed overlay", () => {
    expect(new Profile(base, source()).validate()).toEqual([]);
  });
});

/**
 * ORV-322 `uil-radius-1` (tech notes section 9). The order of levels holds under every set, the
 * values are the table's, and `Profile.validate` checks the bands of the shape decision: `rounded`
 * is pill controls with a container from 16 to 24, `soft` pill controls with a container of at
 * least 28, `crisp` a control of at most 8 with a container of at most 12.
 */
describe("radii (ORV-322, uil-radius-1)", () => {
  const sets = [
    { id: "neutral", set: tokens },
    ...[...profiles, ...BRAND_PROFILES].map((p) => ({ id: p.id, set: p.tokens })),
  ];
  const px = (set: (typeof sets)[number]["set"], path: string, mode: "light" | "dark" = "light") =>
    Number.parseFloat(String(set.resolve(need(set.get("semantic", path)), mode).value));
  const LEVELS = [
    "shape.overlay.radius",
    "shape.container.radius",
    "shape.media.radius",
    "shape.tile.radius",
    "shape.check.radius",
  ] as const;

  /** The order check of the levels, in pixels: the shipped sets and the tripwire both run it. */
  function expectRadiusOrder(read: (path: (typeof LEVELS)[number]) => number): void {
    const [overlay, container, media, tile, check] = LEVELS.map(read);
    expect(overlay, "overlay >= container").toBeGreaterThanOrEqual(container ?? Infinity);
    expect(container, "container >= media").toBeGreaterThanOrEqual(media ?? Infinity);
    expect(media, "media >= tile").toBeGreaterThanOrEqual(tile ?? Infinity);
    expect(tile, "tile >= check").toBeGreaterThanOrEqual(check ?? Infinity);
  }

  it("the order check fails on a sample with the tile radius above the media radius", () => {
    const neutral = need(sets.find((s) => s.id === "neutral")).set;
    // In memory: neutral's own radii with the tile at {radius.20} (20) over media (16).
    const sample = (path: (typeof LEVELS)[number]) =>
      path === "shape.tile.radius" ? 20 : px(neutral, path);
    expect(() => expectRadiusOrder(sample)).toThrow(
      /media >= tile: expected 16 to be greater than or equal to 20/,
    );
    expect(() => expectRadiusOrder((path) => px(neutral, path))).not.toThrow();
  });

  for (const { id, set } of sets) {
    it(`${id}: overlay >= container >= media >= tile >= check`, () => {
      expectRadiusOrder((path) => px(set, path));
    });

    it(`${id}: controls are pills and round is 999, except a crisp control`, () => {
      expect(px(set, "shape.round.radius")).toBe(999);
      expect(px(set, "shape.control.radius")).toBe(id === "professional" ? 6 : 999);
    });
  }

  it("holds the values of the table, per set", () => {
    const row = (set: (typeof sets)[number]["set"]) => LEVELS.map((path) => px(set, path));
    const by = Object.fromEntries(sets.map((s) => [s.id, row(s.set)]));
    expect(by).toEqual({
      neutral: [24, 24, 16, 12, 4],
      professional: [16, 12, 8, 6, 4],
      friendly: [32, 32, 20, 16, 6],
      orivilo: [24, 24, 16, 12, 4],
    });
  });

  /** A profile of the given decision whose control and container radii are the given pixels. */
  function shaped(shape: string, control: number, container: number): string {
    const ramp = Object.fromEntries(
      [control, container].map((n) => [`t${n}`, { $type: "dimension", $value: `${n}px` }]),
    );
    const fixture = source({
      $decisions: { shape, surfaceTreatment: "flat" },
      primitives: { radius: ramp },
      semantic: {
        ...source().semantic,
        shape: {
          control: { radius: { $value: `{radius.t${control}}` } },
          container: { radius: { $value: `{radius.t${container}}` } },
        },
      },
    });
    return new Profile(base, fixture)
      .validate()
      .filter((e) => /shape (crisp|rounded|soft) needs/.test(e))
      .join("\n");
  }

  it("rounded takes a container from 16 to 24: 15 and 25 fail, 16 and 24 pass", () => {
    expect(shaped("rounded", 999, 15)).toMatch(
      /shape rounded needs pill controls and container 16 to 24/,
    );
    expect(shaped("rounded", 999, 16)).toBe("");
    expect(shaped("rounded", 999, 24)).toBe("");
    expect(shaped("rounded", 999, 25)).toMatch(/shape rounded needs/);
  });

  it("rounded needs pill controls", () => {
    expect(shaped("rounded", 998, 16)).toMatch(/shape rounded needs/);
  });

  it("soft takes a container of at least 28: 27 fails, 28 and 32 pass", () => {
    expect(shaped("soft", 999, 27)).toMatch(/shape soft needs pill controls and container >= 28/);
    expect(shaped("soft", 999, 28)).toBe("");
    expect(shaped("soft", 999, 32)).toBe("");
  });

  it("soft needs pill controls", () => {
    expect(shaped("soft", 998, 32)).toMatch(/shape soft needs/);
  });

  it("crisp is unchanged: control at most 8 and container at most 12, each half on its own", () => {
    expect(shaped("crisp", 8, 12)).toBe("");
    expect(shaped("crisp", 9, 12)).toMatch(
      /shape crisp needs control radius <= 8 and container <= 12/,
    );
    expect(shaped("crisp", 8, 13)).toMatch(
      /shape crisp needs control radius <= 8 and container <= 12/,
    );
  });

  it("lets the shipped Professional take soft and rounded where the donor's shape fits (refine.test.ts)", () => {
    expect(profiles.map((p) => p.validate())).toEqual([[], []]);
  });
});

describe("the decision vocabulary", () => {
  it("is small and each entry has at least two values", () => {
    expect(Object.keys(DECISIONS).length).toBeLessThanOrEqual(8);
    for (const values of Object.values(DECISIONS)) expect(values.length).toBeGreaterThanOrEqual(2);
  });

  it("matches the Intent Engine's list, so a rule can only set what a profile declares", () => {
    expect(DECISIONS).toEqual(DECISION_VOCABULARY);
  });

  it("gives the resolver a complete, valid decision set for every shipped profile", () => {
    for (const p of profiles) {
      expect(curatedProfileSchema.safeParse({ id: p.id, decisions: p.decisions }).success).toBe(
        true,
      );
    }
  });
});

/**
 * A small cascade over the generated CSS (ORV-192 row 4). It reads every rule of tokens and
 * profiles generated.css, keeps the ones that match one boundary element (a mode, a profile and
 * the OS preference), and returns the custom properties that element declares itself, by
 * specificity then source order. A property the element declares itself is reset; one it does not
 * declare is inherited from the parent boundary.
 */
function declaredOn(mode: "light" | "dark" | "system", profile: string, osDark: boolean) {
  const files = ["../tokens/generated.css", "../profiles/generated.css"];
  const own = new Map<string, { value: string; weight: number; order: number }>();
  let order = 0;
  for (const file of files) {
    const css = readFileSync(path.join(import.meta.dirname, file), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/@theme inline \{[\s\S]*?\n\}/, "");
    const rule = /(@media \(prefers-color-scheme: dark\) \{\s*)?([^{}@]+)\{([^{}]*)\}/g;
    for (const m of css.matchAll(rule)) {
      const [, media, selectors = "", body = ""] = m;
      if (media && !osDark) continue;
      for (const sel of selectors.split(",").map((s) => s.trim())) {
        if (sel === ":root") continue; // the document, never a boundary element
        const parts = [...sel.matchAll(/(:not\()?\[([a-z-]+)(?:="([^"]*)")?\]\)?/g)];
        const attrs: Record<string, string> = { "data-mode": mode, "data-design-profile": profile };
        const hits = parts.every((p) => {
          const name = p[2] ?? "";
          const equal = attrs[name] === p[3] || (p[3] === undefined && name in attrs);
          return p[1] ? !equal : equal;
        });
        if (!hits) continue;
        order += 1;
        const weight = parts.length;
        for (const d of body.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) {
          const prev = own.get(d[1] ?? "");
          if (!prev || weight >= prev.weight)
            own.set(d[1] ?? "", { value: (d[2] ?? "").trim(), weight, order });
        }
      }
    }
  }
  return own;
}

describe("a nested boundary resets every semantic value (ORV-192 row 4)", () => {
  const semanticNames = tokens
    .layer("semantic")
    .flatMap((t) => tokens.declarations(t, t.raw))
    .map((d) => d.slice(0, d.indexOf(":")));

  for (const mode of ["light", "dark", "system"] as const) {
    for (const osDark of mode === "system" ? [false, true] : [false]) {
      for (const id of PROFILE_IDS) {
        it(`${id} in ${mode}${osDark ? " with the OS in dark" : ""} declares every semantic token itself`, () => {
          const own = declaredOn(mode, id, osDark);
          const missing = semanticNames.filter((n) => !own.has(n));
          expect(missing).toEqual([]);
        });
      }
    }
  }

  it("neutral in dark inside friendly reads neutral's size, not friendly's 44px", () => {
    const neutral = declaredOn("dark", "neutral", false);
    const friendly = declaredOn("dark", "friendly", false);
    expect(friendly.get("--ds-size-control-md")?.value).toBe("var(--op-size-11)");
    expect(neutral.get("--ds-size-control-md")?.value).toBe("var(--op-size-10)");
  });
});
