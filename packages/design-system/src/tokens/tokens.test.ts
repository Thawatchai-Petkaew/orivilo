/**
 * The token contract (DESIGN.md §3, §5). Fails when a layer references the wrong layer, when a
 * semantic colour lacks a mode, or when generated.css is stale. Contrast pairs are checked in
 * contrast-pairs.test.ts and by `pnpm contrast` (E0-5).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { luminance } from "../foundations/contrast";
import { BRAND_PROFILES, CONTRAST_SETS, profiles } from "../profiles/index";
import { componentsReading } from "../profiles/refine";
import friendlySource from "../profiles/source/friendly.json" with { type: "json" };
import orivilo from "../profiles/source/orivilo.json" with { type: "json" };
import professionalSource from "../profiles/source/professional.json" with { type: "json" };
import { BOUNDARY_RULES, EXEMPT, PAIR_RULES, RIM_RULES } from "./contrast-pairs";
import { MODES, tokens } from "./index";

/** The declarations of the block whose opening line is `header`, up to its closing brace. */
function bodyAfter(css: string, header: string): string {
  const start = css.indexOf(header);
  if (start < 0) throw new Error(`block not found: ${header}`);
  const open = start + header.length;
  return css.slice(open, css.indexOf("}", open));
}

function modeValue(raw: unknown): unknown {
  return typeof raw === "object" && raw !== null && "light" in raw && "dark" in raw
    ? (raw as { light: unknown }).light
    : raw;
}

describe("token layers", () => {
  it("reference only the layer below and carry both modes", () => {
    expect(tokens.validate()).toEqual([]);
  });

  it("has every layer populated", () => {
    expect(tokens.layer("primitive").length).toBeGreaterThan(100);
    expect(tokens.layer("semantic").length).toBeGreaterThan(80);
    expect(tokens.layer("component").length).toBeGreaterThan(60);
  });

  it("resolves a component token down to a primitive in both modes", () => {
    const bg = tokens.get("component", "button.primary.bg");
    expect(bg).toBeDefined();
    if (!bg) return;
    expect(tokens.resolve(bg, "light")).toEqual({
      value: "#161616",
      chain: ["semantic:action.primary", "primitive:color.gray.900"],
    });
    expect(tokens.resolve(bg, "dark").value).toBe("#F1F1F1");
  });
});

// ORV-221 control-shape-1: a radio is round whatever a profile's control shape is.
describe("shape.round.radius", () => {
  it("is the full radius and the radio component token reads it", () => {
    const round = tokens.get("semantic", "shape.round.radius");
    expect(round?.raw).toBe("{radius.full}");
    const radio = tokens.get("component", "radio.radius");
    expect(radio?.raw).toBe("{shape.round.radius}");
  });
});

// ORV-249 control-tokens-1 and switch-size-1: the switch tokens and the geometry of worked example W1.
describe("switch.*", () => {
  const raw = (name: string) => tokens.get("component", `switch.${name}`)?.raw;
  const px = (name: string, set = tokens) => {
    const token = set.get("component", `switch.${name}`);
    if (!token) throw new Error(`no switch.${name}`);
    return parseFloat(String(set.resolve(token, "light").value));
  };

  it("holds exactly the tokens of control-tokens-1, less the two ring sizes that A1 dropped", () => {
    const names = tokens
      .layer("component")
      .map((t) => t.path)
      .filter((path) => path.startsWith("switch."))
      .map((path) => path.slice("switch.".length))
      .sort();
    expect(names).toEqual(
      [
        "edge-error",
        "edge-on-hover",
        "height",
        "height-sm",
        "radius",
        "ring",
        "target-min",
        "thumb",
        "thumb-disabled",
        "thumb-on",
        "thumb-size",
        "thumb-size-sm",
        "track",
        "track-disabled",
        "track-hover",
        "track-on",
        "track-press",
      ].sort(),
    );
  });

  it("reads the semantic tokens of the table: on is the selection, never action.primary", () => {
    expect({
      track: raw("track"),
      "track-hover": raw("track-hover"),
      "track-on": raw("track-on"),
      "track-press": raw("track-press"),
      "track-disabled": raw("track-disabled"),
      thumb: raw("thumb"),
      "thumb-on": raw("thumb-on"),
      "thumb-disabled": raw("thumb-disabled"),
      "edge-on-hover": raw("edge-on-hover"),
      "edge-error": raw("edge-error"),
      ring: raw("ring"),
      radius: raw("radius"),
    }).toEqual({
      track: "{border.control-hover}",
      "track-hover": "{border.strong}",
      "track-on": "{selection.fg}",
      "track-press": "{border.strong}",
      "track-disabled": "{surface.sunken}",
      thumb: "{surface.card}",
      "thumb-on": "{selection.bg}",
      "thumb-disabled": "{text.disabled}",
      "edge-on-hover": "{border.strong}",
      "edge-error": "{border.error}",
      ring: "{selection.fg}",
      radius: "{shape.control.radius}",
    });
  });

  it("sizes md and sm so the track, the travel and the ring equal W1 (44x24 / 36x20, travel 20 / 16, ring 16 / 12)", () => {
    const gap = px("height") - px("thumb-size");
    const inset = gap / 2;
    const ring = parseFloat(
      String(tokens.resolve(tokens.get("semantic", "space.inline.sm") as never, "light").value),
    );
    expect([px("height") + px("thumb-size"), px("height"), px("thumb-size"), inset]).toEqual([
      44, 24, 20, 2,
    ]);
    // The thumb travels its own width: track less thumb less both insets.
    expect(px("height") + px("thumb-size") - px("thumb-size") - gap).toBe(20);
    expect(px("thumb-size") - ring).toBe(16);
    const gapSm = px("height-sm") - px("thumb-size-sm");
    expect([px("height-sm") + px("thumb-size-sm"), px("height-sm"), px("thumb-size-sm")]).toEqual([
      36, 20, 16,
    ]);
    expect(gapSm / 2).toBe(2);
    expect(px("height-sm") + px("thumb-size-sm") - px("thumb-size-sm") - gapSm).toBe(16);
    expect(px("thumb-size-sm") - ring).toBe(12);
  });

  it("keeps the sm target at the 24 px floor and the inset at 2 px at both sizes", () => {
    expect(px("target-min")).toBe(24);
    expect(px("height") - px("thumb-size")).toBe(4);
    expect(px("height-sm") - px("thumb-size-sm")).toBe(4);
  });

  it("gives a thumb radius under every profile that stays concentric: track radius less the inset", () => {
    // Neutral, friendly and orivilo are fully round; Professional's 6 px leaves 4 px (W1).
    const radii = Object.fromEntries(CONTRAST_SETS.map(({ id, set }) => [id, px("radius", set)]));
    const professional = radii["professional"] ?? NaN;
    expect(professional).toBe(6);
    expect(professional - (px("height") - px("thumb-size")) / 2).toBe(4);
    for (const id of ["neutral", "friendly"]) expect(radii[id]).toBeGreaterThan(100);
  });
});

describe("generated.css", () => {
  it("matches the source files (run `pnpm --filter @orivilo/design-system tokens`)", () => {
    const committed = readFileSync(path.join(import.meta.dirname, "generated.css"), "utf8");
    expect(committed).toBe(tokens.emitCss());
  });

  it("gives a system boundary the light set, then the dark set under the OS media query", () => {
    const css = tokens.emitCss();
    expect(css).toContain(':root,\n[data-mode="light"],\n[data-mode="system"] {');
    const media = css.slice(css.indexOf("@media (prefers-color-scheme: dark)"));
    expect(media).toContain('[data-mode="system"] {');
    expect(media).toContain("color-scheme: dark;");
    const dark = tokens.get("semantic", "surface.canvas");
    if (!dark) throw new Error("surface.canvas missing");
    expect(media).toContain(`--ds-surface-canvas: var(--op-color-gray-900);`);
  });

  // ORV-192 row 4. A declaration on the boundary element beats inheritance, so a boundary resets
  // a token only if one of its own blocks declares it. Every mode's block must therefore carry the
  // whole semantic layer, not only the colours that differ by mode; otherwise a dark boundary
  // nested in another profile inherits that profile's size, shape, space and type.
  it("declares every semantic token in the light, the dark and the system-dark block", () => {
    const css = tokens.emitCss();
    const all = tokens
      .layer("semantic")
      .flatMap((t) => tokens.declarations(t, modeValue(t.raw)))
      .map((d) => d.slice(0, d.indexOf(":")));
    const blocks: Record<string, string> = {
      light: bodyAfter(css, ':root,\n[data-mode="light"],\n[data-mode="system"] {'),
      dark: bodyAfter(css, '\n[data-mode="dark"] {'),
      "system dark": bodyAfter(
        css,
        '@media (prefers-color-scheme: dark) {\n  [data-mode="system"] {',
      ),
    };
    for (const [name, body] of Object.entries(blocks)) {
      const declared = new Set([...body.matchAll(/^\s+(--[a-z0-9-]+):/gm)].map((m) => m[1]));
      const missing = all.filter((n) => !declared.has(n));
      expect(missing, `${name} block lacks ${missing.length} semantic tokens`).toEqual([]);
    }
  });

  it("gives the dark block the same mode-independent values as the light block", () => {
    const css = tokens.emitCss();
    const light = bodyAfter(css, ':root,\n[data-mode="light"],\n[data-mode="system"] {');
    const dark = bodyAfter(css, '\n[data-mode="dark"] {');
    for (const line of ["--ds-size-control-md: var(--op-size-10);"]) {
      expect(light).toContain(line);
      expect(dark).toContain(line);
    }
  });
});

describe("token scope", () => {
  it("marks the Intent Engine action, the tinted backdrop and the emphasis plane as the Studio's and the violet and lime carriers as identity", () => {
    const by = (scope: string) =>
      tokens
        .layer("semantic")
        .filter((t) => t.scope === scope)
        .map((t) => t.path)
        .sort();
    expect(by("studio")).toEqual([
      "action.intent",
      "action.intent-hover",
      "action.intent-press",
      "backdrop.glow-end",
      "backdrop.glow-start",
      "backdrop.ground",
      // ORV-351 (tech notes 2.1, D1 and D17): the stage's share and its inner layer are the Studio's.
      "elevation.glass.stage-opacity",
      "opacity.stage-layer-end",
      "opacity.stage-layer-start",
      // Round 3 (tech notes 46): the emphasis plane is Studio-scoped, with a remap to the signature.
      "surface.emphasis-end",
      "surface.emphasis-start",
      "surface.stage-layer",
      "text.on-emphasis",
      "text.on-intent",
    ]);
    expect(by("identity")).toEqual([
      "brand.dot-small",
      "brand.ink",
      "brand.signature",
      "focus.ring",
      "selection.bg",
      "selection.fg",
      "surface.selected",
      "text.brand",
      "text.link",
      "text.link-hover",
    ]);
  });
});

describe("the small-dot token (ORV-118)", () => {
  it("lists ten identity tokens, so a profile must override each", () => {
    expect(tokens.layer("semantic").filter((t) => t.scope === "identity")).toHaveLength(10);
  });

  it("has two readers, the logo component tokens and the brand badge's bead", () => {
    expect(componentsReading(["brand.dot-small"])).toEqual(["badge", "logo"]);
    const readers = tokens
      .layer("component")
      .filter((t) => JSON.stringify(t.raw).includes("{brand.dot-small}"))
      .map((t) => t.path);
    expect(readers).toEqual(["badge.dot.brand", "logo.dot-small"]);
  });
});

describe("the violet signature and the ink action (ORV-118 comment 10336, ADR 0025 decision 2)", () => {
  const read = (path: string, mode: (typeof MODES)[number]) => {
    const token = tokens.get("semantic", path);
    if (!token) throw new Error(`semantic token ${path} is missing`);
    return tokens.resolve(token, mode);
  };

  it("keeps brand.signature violet and makes action.primary ink under neutral, in both modes", () => {
    const signature = { light: "#7A22C7", dark: "#B07FEE" } as const;
    const action = { light: "#161616", dark: "#F1F1F1" } as const;
    for (const mode of MODES) {
      expect(String(read("brand.signature", mode).value).toUpperCase(), mode).toBe(signature[mode]);
      expect(String(read("action.primary", mode).value).toUpperCase(), mode).toBe(action[mode]);
    }
    expect(read("action.primary", "light").chain).toEqual(["primitive:color.gray.900"]);
    expect(read("action.primary", "dark").chain).toEqual(["primitive:color.gray.100"]);
  });

  it("reaches its primitive directly, never through an action token", () => {
    expect(read("brand.signature", "light").chain).toEqual(["primitive:color.violet.600"]);
    expect(read("brand.signature", "dark").chain).toEqual(["primitive:color.violet.400"]);
  });

  it("keeps brand readers and action readers apart", () => {
    const brand = componentsReading(["brand.signature"]);
    expect(brand).toEqual(["logo", "tile"]);
    const action = componentsReading(["action.primary"]);
    expect(brand.filter((name) => action.includes(name))).toEqual([]);
  });

  it("gives the primary button the ink: #161616 in light and #F1F1F1 in dark", () => {
    const bg = tokens.get("component", "button.primary.bg");
    if (!bg) throw new Error("button.primary.bg is missing");
    expect(String(tokens.resolve(bg, "light").value).toUpperCase()).toBe("#161616");
    expect(String(tokens.resolve(bg, "dark").value).toUpperCase()).toBe("#F1F1F1");
    expect(tokens.resolve(bg, "light").chain).toEqual([
      "semantic:action.primary",
      "primitive:color.gray.900",
    ]);
  });

  it("holds the action trio in ink: hover toward the ground, press away from hover", () => {
    const trio = {
      "action.primary": ["gray.900", "gray.100"],
      "action.primary-hover": ["gray.700", "white"],
      "action.primary-press": ["gray.950", "gray.200"],
    } as const;
    for (const [path, [light, dark]] of Object.entries(trio)) {
      expect(tokens.get("semantic", path)?.raw, path).toEqual({
        light: `{color.${light}}`,
        dark: `{color.${dark}}`,
      });
    }
  });
});

// ORV-252 (parent open question 3): a current link is a selection and not the brand, so the nav
// item's active fill reads the selected ground and its active ink and bead read the selection ink.
describe("the nav item's active tokens read the selection (ORV-252)", () => {
  const raw = (name: string) => tokens.get("component", name)?.raw;

  it("reads nav-item.bg-active from surface.selected", () => {
    expect(raw("nav-item.bg-active")).toBe("{surface.selected}");
  });

  it("reads nav-item.fg-active from selection.fg", () => {
    expect(raw("nav-item.fg-active")).toBe("{selection.fg}");
  });

  it("reads nav-item.bead from selection.fg", () => {
    expect(raw("nav-item.bead")).toBe("{selection.fg}");
  });
});

describe("focus follows the brand (ORV-192 row 9, ADR 0025 decision 3)", () => {
  const read = (path: string, mode: (typeof MODES)[number]) => {
    const token = tokens.get("semantic", path);
    if (!token) throw new Error(`semantic token ${path} is missing`);
    return tokens.resolve(token, mode);
  };

  it("reaches the violet primitive directly, the same one brand.signature reads under neutral", () => {
    expect(read("focus.ring", "light").chain).toEqual(["primitive:color.violet.600"]);
    expect(read("focus.ring", "dark").chain).toEqual(["primitive:color.violet.400"]);
    for (const mode of MODES) {
      expect(read("focus.ring", mode).chain, mode).toEqual(read("brand.signature", mode).chain);
      expect(read("focus.ring", mode).value, mode).toEqual(read("brand.signature", mode).value);
    }
  });

  it("mixes the halo at 24 percent of the ring", () => {
    expect(tokens.get("semantic", "focus.halo-opacity")).toBeDefined();
    expect(read("focus.halo-opacity", "light").value).toBe(0.24);
    expect(read("focus.halo-opacity", "dark").value).toBe(0.24);
  });

  it("has no gap colour any more", () => {
    expect(tokens.get("semantic", "focus.offset")).toBeUndefined();
  });
});

describe("contrast pairs declared in semantic.json", () => {
  it("declares pairs for the text, action, and feedback roles (checked with every derived pair in contrast-pairs.test.ts)", () => {
    const pairs = tokens.layer("semantic").filter((t) => t.contrast && t.contrast.floor !== null);
    expect(pairs.length).toBeGreaterThan(20);
  });
});

/**
 * ORV-322 round 1, the token flip (tech notes sections 2, 3, 7 and 10; ADR 0024 and 0025). Each
 * table is a closed list: a value moved back, or one more value moved, fails one row.
 */
describe("the flip (ORV-322 round 1)", () => {
  const raw = (layer: "primitive" | "semantic" | "component", path: string) =>
    tokens.get(layer, path)?.raw;

  it("adds the two grey primitives of section 2, between their neighbours", () => {
    expect(raw("primitive", "color.gray.150")).toBe("#EAEAEA");
    expect(raw("primitive", "color.gray.750")).toBe("#252525");
    expect(raw("primitive", "color.gray.100")).toBe("#F1F1F1");
    expect(raw("primitive", "color.gray.200")).toBe("#E2E2E2");
    expect(raw("primitive", "color.gray.700")).toBe("#2B2B2B");
    expect(raw("primitive", "color.gray.800")).toBe("#1E1E1E");
  });

  const SEMANTIC: Record<string, unknown> = {
    "surface.sunken": { light: "{color.gray.150}", dark: "{color.gray.750}" },
    "surface.hover": { light: "{color.gray.200}", dark: "{color.gray.700}" },
    "border.control": { light: "{color.transparent}", dark: "{color.transparent}" },
    "border.control-hover": { light: "{color.gray.300}", dark: "{color.gray.600}" },
    "border.subtle": { light: "{color.transparent}", dark: "{color.transparent}" },
    "border.card": { light: "{color.transparent}", dark: "{color.transparent}" },
    "border.disabled": { light: "{color.transparent}", dark: "{color.transparent}" },
    "action.primary": { light: "{color.gray.900}", dark: "{color.gray.100}" },
    "action.primary-hover": { light: "{color.gray.700}", dark: "{color.white}" },
    "action.primary-press": { light: "{color.gray.950}", dark: "{color.gray.200}" },
    "shape.media.radius": "{radius.16}",
    "shape.container.radius": "{radius.24}",
  };

  it("sets the semantic values of section 3 that are colours and radii", () => {
    for (const [path, value] of Object.entries(SEMANTIC)) {
      expect(raw("semantic", path), path).toEqual(value);
    }
  });

  it("sets the numerals to weight 400 and keeps their size, line height and tracking", () => {
    expect(raw("semantic", "type.numeral.lg")).toEqual({
      fontFamily: "{font.family.inter-sarabun}",
      fontSize: "{font.size.40}",
      lineHeight: "{font.line-height.1}",
      fontWeight: "{font.weight.400}",
      letterSpacing: "{font.letter-spacing.tight}",
    });
    expect(raw("semantic", "type.numeral.md")).toEqual({
      fontFamily: "{font.family.inter-sarabun}",
      fontSize: "{font.size.32}",
      lineHeight: "{font.line-height.1}",
      fontWeight: "{font.weight.400}",
      letterSpacing: "{font.letter-spacing.tight}",
    });
  });

  it("leaves every text colour as it was (uil-numeral-1, comment 10932)", () => {
    // Round 3 adds three text roles on their own grounds (tech notes 46); no existing value moves.
    const added = ["text.on-row-current", "text.on-row-current-secondary", "text.on-emphasis"];
    const text = Object.fromEntries(
      tokens
        .layer("semantic")
        .filter((t) => t.path.startsWith("text.") && !added.includes(t.path))
        .map((t) => [t.path, t.raw]),
    );
    expect(text).toEqual({
      "text.primary": { light: "{color.gray.900}", dark: "{color.gray.100}" },
      "text.secondary": { light: "{color.gray.600}", dark: "{color.gray.400}" },
      "text.tertiary": { light: "{color.gray.600}", dark: "{color.gray.400}" },
      "text.placeholder": { light: "{color.gray.600}", dark: "{color.gray.400}" },
      "text.disabled": { light: "{color.gray.500}", dark: "{color.gray.500}" },
      "text.on-action": { light: "{color.white}", dark: "{color.gray.900}" },
      "text.on-intent": { light: "{color.gray.900}", dark: "{color.gray.900}" },
      "text.on-destructive": { light: "{color.white}", dark: "{color.gray.900}" },
      "text.on-inverse": { light: "{color.gray.100}", dark: "{color.gray.900}" },
      "text.on-inverse-secondary": { light: "{color.gray.400}", dark: "{color.gray.600}" },
      "text.link": { light: "{color.violet.700}", dark: "{color.violet.300}" },
      "text.link-hover": { light: "{color.violet.900}", dark: "{color.violet.200}" },
      "text.brand": { light: "{color.violet.700}", dark: "{color.violet.300}" },
    });
  });

  /** Section 7, rows 1 to 32, in order. */
  const COMPONENT: readonly (readonly [string, string])[] = [
    ["input.bg", "{surface.sunken}"],
    ["button.secondary.bg", "{surface.sunken}"],
    ["button.secondary.bg-press", "{surface.hover}"],
    ["checkbox.bg", "{surface.sunken}"],
    ["checkbox.border", "{border.control-hover}"],
    ["checkbox.border-hover", "{border.strong}"],
    ["checkbox.bg-checked", "{selection.fg}"],
    ["checkbox.fg-checked", "{selection.bg}"],
    ["radio.bg", "{surface.sunken}"],
    ["radio.border", "{border.control-hover}"],
    ["radio.border-hover", "{border.strong}"],
    ["switch.track", "{border.control-hover}"],
    ["switch.track-hover", "{border.strong}"],
    ["slider.track", "{border.control-hover}"],
    ["file-upload.zone-border", "{border.control-hover}"],
    ["node.border-empty", "{border.control-hover}"],
    ["tag.border-hover", "{border.control-hover}"],
    ["shelf.tile-bg", "{surface.sunken}"],
    ["table.row-border", "{surface.sunken}"],
    ["menu.border", "{surface.sunken}"],
    ["popover.border", "{surface.sunken}"],
    ["dialog.border", "{surface.sunken}"],
    ["command.border", "{surface.sunken}"],
    ["side-sheet.border", "{surface.sunken}"],
    ["skeleton.bg", "{surface.sunken}"],
    ["avatar.bg", "{surface.sunken}"],
    ["progress.track", "{surface.sunken}"],
    ["featured-icon.neutral.bg", "{surface.sunken}"],
    ["separator.line", "{surface.sunken}"],
    ["resizable.handle", "{surface.sunken}"],
    ["node.swatch-border", "{surface.sunken}"],
    ["direction.preview-border", "{surface.sunken}"],
  ];

  /** The seven rows of section 7 that round 2 moves again (tech notes 28.3). */
  const MOVED_IN_ROUND_2: Readonly<Record<string, string>> = {
    "checkbox.border": "{border.control}",
    "radio.border": "{border.control}",
    "menu.border": "{border.subtle}",
    "popover.border": "{border.subtle}",
    "dialog.border": "{border.subtle}",
    "command.border": "{border.subtle}",
    "side-sheet.border": "{border.subtle}",
  };

  /** The two rows that round 3 moves again: `table.row-border` is re-pointed, `node.swatch-border` goes (tech notes 48). */
  const MOVED_IN_ROUND_3: readonly string[] = ["table.row-border", "node.swatch-border"];

  it("holds 23 of the 32 component tokens of section 7, 7 moved in round 2 and 2 in round 3", () => {
    expect(COMPONENT).toHaveLength(32);
    const held = COMPONENT.filter(
      ([path]) => !(path in MOVED_IN_ROUND_2) && !MOVED_IN_ROUND_3.includes(path),
    );
    expect(held).toHaveLength(23);
    for (const [path, value] of held) expect(raw("component", path), path).toBe(value);
    expect(Object.keys(MOVED_IN_ROUND_2)).toHaveLength(7);
    for (const [path, value] of Object.entries(MOVED_IN_ROUND_2))
      expect(raw("component", path), path).toBe(value);
    expect(MOVED_IN_ROUND_3).toHaveLength(2);
    expect(raw("component", "table.row-border")).toBe("{border.subtle}");
    expect(tokens.get("component", "node.swatch-border")).toBeUndefined();
  });

  it("keeps the five outlines a customer palette still sets on border.control (ADR 0024 decision 3)", () => {
    for (const path of [
      "input.border",
      "button.secondary.border",
      "shelf.tile-border",
      "checkbox.border",
      "radio.border",
    ]) {
      expect(raw("component", path), path).toBe("{border.control}");
    }
  });

  it("keeps the hover edges on the light hairline", () => {
    for (const path of [
      "card.border-hover",
      "input.border-hover",
      "button.secondary.border-hover",
      "node.border-hover",
      "calendar.day-hover-edge",
    ]) {
      expect(raw("component", path), path).toBe("{border.control-hover}");
    }
  });

  it("declares border.control and border.control-hover with no floor, against the card", () => {
    for (const path of ["border.control", "border.control-hover"]) {
      expect(tokens.get("semantic", path)?.contrast, path).toEqual({
        against: "surface.card",
        floor: null,
      });
    }
  });

  it("lets no component read both the signature and the action", () => {
    const readers = (path: string) =>
      tokens
        .layer("component")
        .filter((t) => JSON.stringify(t.raw).includes(`{${path}}`))
        .map((t) => t.path.split(".")[0]);
    const signature = new Set(readers("brand.signature"));
    expect(readers("action.primary").filter((name) => signature.has(name))).toEqual([]);
  });
});

/**
 * ORV-348, the grey with no hue (spec rows 1, 2 and 4; rules `orv348-steps-1`, `orv348-hueless-1`,
 * `orv348-lightness-1`, `orv348-readers-1` and `orv348-one-grey-1`). It replaces the ORV-322 R1-B
 * block, whose second ramp this change takes out. Every table is a closed list: one value moved, one
 * step added or dropped, or one reader pointed elsewhere fails one row. The check functions take
 * plain tables, so a tripwire runs the same check on an in-memory copy with one value wrong.
 */
describe("the grey with no hue (ORV-348)", () => {
  const raw = (layer: "primitive" | "semantic" | "component", path: string) =>
    tokens.get(layer, path)?.raw;

  /** `orv348-steps-1`: the fourteen steps of the gray ramp, in order. */
  const STEPS = [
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

  /** The gray ramp before ORV-348, copied from `orv348-steps-1` (primitives.json on the base commit). */
  const OLD_GRAY: Record<string, string> = {
    "25": "#FCFCFA",
    "50": "#F4F4F0",
    "100": "#F2F1EC",
    "150": "#EBEAE4",
    "200": "#E3E2DC",
    "300": "#C6C5CC",
    "400": "#A9A7B3",
    "500": "#85838F",
    "600": "#5B5A66",
    "700": "#2B2A36",
    "750": "#25242E",
    "800": "#1E1D26",
    "900": "#16151D",
    "950": "#060509",
  };

  /** The `color.neutral` ramp of ORV-322, six steps (`orv348-steps-1`); the ramp itself is gone. */
  const OLD_NEUTRAL: Record<string, string> = {
    "25": "#FCFCFC",
    "50": "#F4F4F4",
    "100": "#F1F1F1",
    "150": "#EAEAEA",
    "200": "#E2E2E2",
    "300": "#C6C6C6",
  };

  /** The fourteen new values (tech notes section 2). */
  const NEW_GRAY: Record<string, string> = {
    "25": "#FCFCFC",
    "50": "#F4F4F4",
    "100": "#F1F1F1",
    "150": "#EAEAEA",
    "200": "#E2E2E2",
    "300": "#C6C6C6",
    "400": "#A8A8A8",
    "500": "#848484",
    "600": "#5B5B5B",
    "700": "#2B2B2B",
    "750": "#252525",
    "800": "#1E1E1E",
    "900": "#161616",
    "950": "#060606",
  };

  /** `orv348-lightness-1` (a), tightened from 1.0200 by tech notes D2: the largest ratio is 1.0046. */
  const LIGHTNESS_BOUND = 1.005;

  /** The gray primitives as step to value, read from the live set or from an in-memory copy. */
  const liveGray = (): Record<string, string> =>
    Object.fromEntries(STEPS.map((s) => [s, String(raw("primitive", `color.gray.${s}`))]));

  /** WCAG 2.x ratio of two hex values, unrounded. */
  const exactRatio = (a: string, b: string): number => {
    const [la, lb] = [luminance(a), luminance(b)];
    if (la === null || lb === null) throw new Error(`not a hex: ${a} or ${b}`);
    const [hi, lo] = la > lb ? [la, lb] : [lb, la];
    return (hi + 0.05) / (lo + 0.05);
  };

  /** Steps whose value is not R = G = B, exactly (`orv348-hueless-1`). */
  const notHueless = (gray: Record<string, string>): string[] =>
    STEPS.filter((s) => !/^#([0-9A-F]{2})\1\1$/.test(gray[s] ?? "")).map((s) => `color.gray.${s}`);

  /** Steps further than the bound from the old gray step (`orv348-lightness-1` (a)). */
  const pastBound = (gray: Record<string, string>): string[] =>
    STEPS.filter((s) => exactRatio(gray[s] ?? "", OLD_GRAY[s] ?? "") > LIGHTNESS_BOUND).map(
      (s) => `color.gray.${s}`,
    );

  /** Steps 25 to 300 that differ from the old neutral value (`orv348-lightness-1` (b)). */
  const movedFromNeutral = (gray: Record<string, string>): string[] =>
    Object.keys(OLD_NEUTRAL)
      .filter((s) => gray[s] !== OLD_NEUTRAL[s])
      .map((s) => `color.gray.${s}`);

  /** Steps whose luminance does not fall below the step before it (`orv348-lightness-1` (c)). */
  const notFalling = (gray: Record<string, string>): string[] =>
    STEPS.filter((s, i) => {
      const before = STEPS[i - 1];
      if (before === undefined) return false;
      const [now, prev] = [luminance(gray[s] ?? ""), luminance(gray[before] ?? "")];
      return now === null || prev === null || now >= prev;
    }).map((s) => `color.gray.${s}`);

  describe("row 1, orv348-hueless-1: every step is R = G = B", () => {
    it("holds the fourteen steps of orv348-steps-1 and nothing else", () => {
      expect(STEPS).toHaveLength(14);
      expect(
        tokens
          .layer("primitive")
          .filter((t) => t.path.startsWith("color.gray."))
          .map((t) => t.path),
      ).toEqual(STEPS.map((s) => `color.gray.${s}`));
    });

    it("gives every step an upper-case hex whose three channels are equal", () => {
      expect(notHueless(liveGray())).toEqual([]);
    });

    it("tripwire: a copy with one channel of gray.900 moved by 1 names color.gray.900", () => {
      expect(notHueless({ ...liveGray(), "900": "#161617" })).toEqual(["color.gray.900"]);
    });
  });

  describe("row 2, orv348-lightness-1: every step keeps its lightness", () => {
    it("pins the fourteen new values as a closed table", () => {
      expect(Object.keys(NEW_GRAY)).toEqual([...STEPS]);
      expect(liveGray()).toEqual(NEW_GRAY);
    });

    it("(a) keeps every step within the bound of its old gray step", () => {
      expect(pastBound(liveGray())).toEqual([]);
      const largest = Math.max(
        ...STEPS.map((s) => exactRatio(liveGray()[s] ?? "", OLD_GRAY[s] ?? "")),
      );
      expect(Math.round(largest * 10000) / 10000).toBe(1.0046);
    });

    it("(b) holds steps 25 to 300 at the old neutral values, so the light surfaces do not move", () => {
      expect(movedFromNeutral(liveGray())).toEqual([]);
    });

    it("(c) falls in luminance strictly from step 25 to step 950", () => {
      expect(notFalling(liveGray())).toEqual([]);
    });

    it("tripwire (a): gray.500 at #868686 (1.0226 to the old step) is past the bound", () => {
      expect(pastBound({ ...liveGray(), "500": "#868686" })).toEqual(["color.gray.500"]);
    });

    it("tripwire (b): gray.50 at #F3F3F3 (1.0089 to #F4F4F4) is not the old neutral value", () => {
      expect(movedFromNeutral({ ...liveGray(), "50": "#F3F3F3" })).toEqual(["color.gray.50"]);
    });

    it("tripwire (c): gray.750 and gray.800 swapped no longer fall", () => {
      const swapped = { ...liveGray(), "750": NEW_GRAY["800"] ?? "", "800": NEW_GRAY["750"] ?? "" };
      expect(notFalling(swapped)).toEqual(["color.gray.800"]);
    });

    it("tripwire (c), strictness: two neighbours at the same value do not fall either", () => {
      const equal = { ...liveGray(), "750": NEW_GRAY["700"] ?? "" };
      expect(notFalling(equal)).toEqual(["color.gray.750"]);
    });
  });

  describe("row 4, orv348-readers-1 and orv348-one-grey-1: one grey ramp", () => {
    /** The ten tokens that read `color.neutral` before: light at the same step of gray, dark as before. */
    const READERS: Record<string, { light: string; dark: string }> = {
      "surface.raised": { light: "{color.gray.25}", dark: "{color.gray.800}" },
      "surface.canvas": { light: "{color.gray.50}", dark: "{color.gray.900}" },
      "surface.board": { light: "{color.gray.100}", dark: "{color.gray.950}" },
      "surface.sunken": { light: "{color.gray.150}", dark: "{color.gray.750}" },
      "surface.hover": { light: "{color.gray.200}", dark: "{color.gray.700}" },
      "surface.disabled": { light: "{color.gray.200}", dark: "{color.gray.700}" },
      "surface.panel-tile-fill": { light: "{color.gray.150}", dark: "{color.gray.800}" },
      "border.control-hover": { light: "{color.gray.300}", dark: "{color.gray.600}" },
      "action.primary-disabled": { light: "{color.gray.300}", dark: "{color.gray.700}" },
      "backdrop.ground": { light: "{color.gray.150}", dark: "{color.gray.950}" },
    };

    it("points the ten readers back at color.gray at the same step, dark values as before", () => {
      expect(Object.keys(READERS)).toHaveLength(10);
      for (const [path, value] of Object.entries(READERS))
        expect(raw("semantic", path), path).toEqual(value);
    });

    it("holds no primitive path under color.neutral", () => {
      expect(
        tokens
          .layer("primitive")
          .filter((t) => t.path.startsWith("color.neutral."))
          .map((t) => t.path),
      ).toEqual([]);
    });

    it("lets no semantic or component token, and no profile or brand profile source, reference color.neutral", () => {
      const reading = (set: typeof tokens, layer: "semantic" | "component") =>
        set
          .layer(layer)
          .filter((t) => JSON.stringify(t.raw).includes("color.neutral"))
          .map((t) => t.path);
      expect(reading(tokens, "semantic")).toEqual([]);
      expect(reading(tokens, "component")).toEqual([]);
      for (const profile of [...profiles, ...BRAND_PROFILES]) {
        expect(reading(profile.tokens, "semantic"), profile.id).toEqual([]);
        expect(reading(profile.tokens, "component"), profile.id).toEqual([]);
      }
      for (const source of [professionalSource, friendlySource, orivilo])
        expect(JSON.stringify(source), source.$id).not.toContain("color.neutral");
    });

    it("still renders the eight light hexes of ORV-322 R1-B, now from the gray ramp", () => {
      const light = (path: string) => {
        const t = tokens.get("semantic", path);
        return t ? String(tokens.resolve(t, "light").value).toUpperCase() : null;
      };
      expect(
        Object.fromEntries(
          [
            "surface.raised",
            "surface.canvas",
            "surface.board",
            "surface.sunken",
            "surface.hover",
            "surface.disabled",
            "border.control-hover",
            "action.primary-disabled",
          ].map((p) => [p, light(p)]),
        ),
      ).toEqual({
        "surface.raised": "#FCFCFC",
        "surface.canvas": "#F4F4F4",
        "surface.board": "#F1F1F1",
        "surface.sunken": "#EAEAEA",
        "surface.hover": "#E2E2E2",
        "surface.disabled": "#E2E2E2",
        "border.control-hover": "#C6C6C6",
        "action.primary-disabled": "#C6C6C6",
      });
    });
  });
});

/**
 * ORV-322 rework round 1, design row R1-A (rule `uil-disabled-1`, findings F1 and F2 of the sign-off):
 * a disabled control keeps its rest fill and takes `text.disabled` for its label, glyph, dot or thumb.
 * The list is closed: 13 tokens move, the primary, intent and destructive disabled look does not.
 */
describe("the disabled states (ORV-322 rework, R1-A)", () => {
  const raw = (path: string) => tokens.get("component", path)?.raw;

  const MOVED: readonly (readonly [string, string])[] = [
    ["input.bg-disabled", "{surface.sunken}"],
    ["input.fg-disabled", "{text.disabled}"],
    ["checkbox.bg-disabled", "{surface.sunken}"],
    ["checkbox.fg-disabled", "{text.disabled}"],
    ["radio.bg-disabled", "{surface.sunken}"],
    ["radio.dot-disabled", "{text.disabled}"],
    ["button.secondary.fg-disabled", "{text.disabled}"],
    ["button.ghost.fg-disabled", "{text.disabled}"],
    ["button.link.fg-disabled", "{text.disabled}"],
    ["switch.track-disabled", "{surface.sunken}"],
    ["switch.thumb-disabled", "{text.disabled}"],
    ["tag.bg-disabled", "{surface.sunken}"],
    ["toggle.fg-disabled", "{text.disabled}"],
  ];

  it("moves the 13 disabled tokens of R1-A.2, one test row each", () => {
    expect(MOVED).toHaveLength(13);
    for (const [path, value] of MOVED) expect(raw(path), path).toBe(value);
  });

  it("keeps the rest fill and the disabled fill of a control the same token (the secondary button draws its rest fill)", () => {
    const rest: readonly (readonly [string, string])[] = [
      ["input.bg", "input.bg-disabled"],
      ["checkbox.bg", "checkbox.bg-disabled"],
      ["radio.bg", "radio.bg-disabled"],
      ["tag.bg", "tag.bg-disabled"],
    ];
    for (const [a, b] of rest) expect(raw(b), b).toBe(raw(a));
  });

  it("leaves the primary, intent and destructive disabled look as it was", () => {
    expect(raw("button.primary.bg-disabled")).toBe("{action.primary-disabled}");
    expect(raw("button.primary.fg-disabled")).toBe("{text.secondary}");
    expect(raw("button.destructive.bg-disabled")).toBe("{action.primary-disabled}");
    expect(raw("button.destructive.fg-disabled")).toBe("{text.secondary}");
  });
});

/**
 * ORV-322 round 2, the rim, the glass and the backdrop (tech notes sections 25 to 30). Each table is
 * a closed list: a value moved, a name dropped or one name more fails one row.
 */
describe("round 2: primitives (tech notes 25)", () => {
  const raw = (path: string) => tokens.get("primitive", path)?.raw;

  const STEPS = [0, 3, 4, 6, 7, 8, 10, 12, 14, 16, 18, 20, 22, 26, 30, 40, 42, 90, 100];

  it("adds the 19 opacity steps named by percent, each the key over 100", () => {
    expect(STEPS).toHaveLength(19);
    for (const step of STEPS) {
      const token = tokens.get("primitive", `opacity.${step}`);
      expect(token?.type, `opacity.${step}`).toBe("number");
      expect(token?.raw, `opacity.${step}`).toBe(step / 100);
    }
  });

  it("adds five glass primitives and changes two (the panel share moves again in round 3, to 0.60)", () => {
    expect(raw("opacity.glass")).toBe(0.93);
    expect(raw("opacity.glass-dark")).toBe(0.88);
    expect(raw("opacity.glass-dense")).toBe(0.98);
    expect(raw("opacity.glass-panel")).toBe(0.6);
    expect(raw("blur.glass")).toBe("20px");
    expect(raw("blur.panel")).toBe("24px");
    expect(raw("saturate.glass")).toBe(1.4);
    expect(tokens.get("primitive", "saturate.glass")?.type).toBe("number");
    expect(tokens.get("primitive", "blur.panel")?.type).toBe("dimension");
  });

  it("keeps the layer sizes of tech notes 49 and R3-B.4a, plus ORV-351 (tech notes 2): 226 primitives, 206 semantic (198 and eight), 905 component (885 and twenty), and ORV-379 design 14: 228, 210, 929", () => {
    expect([
      tokens.layer("primitive").length,
      tokens.layer("semantic").length,
      tokens.layer("component").length,
    ]).toEqual([228, 210, 929]);
  });
});

describe("round 2: the rim group and its kind (tech notes 26)", () => {
  const rim = (path: string) => tokens.get("semantic", path);

  /** Section 26.1, kind by kind: [start, start share, end, end share], each as [light, dark]. */
  const KINDS: Readonly<
    Record<
      string,
      readonly [[string, string], [string, string], [string, string], [string, string]]
    >
  > = {
    container: [
      ["{color.white}", "{color.white}"],
      ["{opacity.100}", "{opacity.10}"],
      ["{color.gray.900}", "{color.white}"],
      ["{opacity.8}", "{opacity.3}"],
    ],
    control: [
      ["{color.gray.900}", "{color.white}"],
      ["{opacity.6}", "{opacity.7}"],
      ["{color.gray.900}", "{color.white}"],
      ["{opacity.0}", "{opacity.0}"],
    ],
    check: [
      ["{color.gray.900}", "{color.white}"],
      ["{opacity.12}", "{opacity.20}"],
      ["{color.gray.900}", "{color.white}"],
      ["{opacity.20}", "{opacity.10}"],
    ],
    float: [
      ["{color.white}", "{color.white}"],
      ["{opacity.100}", "{opacity.16}"],
      ["{color.gray.900}", "{color.white}"],
      ["{opacity.12}", "{opacity.4}"],
    ],
    panel: [
      ["{color.white}", "{color.white}"],
      ["{opacity.90}", "{opacity.16}"],
      ["{color.white}", "{color.white}"],
      ["{opacity.30}", "{opacity.4}"],
    ],
    // ORV-351 (tech notes 2.1, D2): the stage's rim, white at 0.90 and 0.30 light, 0.30 and 0.08 dark.
    stage: [
      ["{color.white}", "{color.white}"],
      ["{opacity.90}", "{opacity.30}"],
      ["{color.white}", "{color.white}"],
      ["{opacity.30}", "{opacity.8}"],
    ],
  };
  const PARTS = ["start", "start-opacity", "end", "end-opacity"] as const;

  it("holds the six kinds with exactly four tokens each, and 24 in the group", () => {
    expect(Object.keys(KINDS)).toEqual([
      "container",
      "control",
      "check",
      "float",
      "panel",
      "stage",
    ]);
    const all = tokens
      .layer("semantic")
      .map((t) => t.path)
      .filter((path) => path.startsWith("rim."));
    expect(all).toHaveLength(24);
    for (const kind of Object.keys(KINDS)) {
      expect(
        all.filter((path) => path.startsWith(`rim.${kind}.`)),
        kind,
      ).toEqual(PARTS.map((part) => `rim.${kind}.${part}`));
    }
  });

  it("gives every rim token its light and dark value of section 26.1", () => {
    for (const [kind, parts] of Object.entries(KINDS)) {
      parts.forEach(([light, dark], i) => {
        const path = `rim.${kind}.${PARTS[i]}`;
        const token = rim(path);
        expect(token?.type, path).toBe(i % 2 === 0 ? "color" : "number");
        expect(token?.raw, path).toEqual({ light, dark });
      });
    }
  });

  it("is a kind of its own: no contrast extension, no scope, named by RIM_RULES, in no other list", () => {
    const named = new Set(RIM_RULES.map((r) => r.kind));
    for (const token of tokens.layer("semantic").filter((t) => t.path.startsWith("rim."))) {
      expect(token.contrast, `${token.path} carries no contrast extension`).toBeUndefined();
      expect(token.scope, `${token.path} carries no scope`).toBeUndefined();
      expect(EXEMPT, token.path).not.toHaveProperty(token.path);
      const kind = token.path.split(".")[1] ?? "";
      expect(named.has(kind as never), `${kind} is named by RIM_RULES`).toBe(true);
    }
    const inPairs = [
      ...PAIR_RULES.flatMap((r) => [...r.fg, ...r.on]),
      ...BOUNDARY_RULES.flatMap((r) => [...r.fg, ...r.on]),
    ];
    expect(inPairs.filter((path) => path.startsWith("rim."))).toEqual([]);
  });

  it("keeps rim and backdrop colours out of the Tailwind theme", () => {
    const css = tokens.emitCss();
    const theme = css.slice(css.indexOf("@theme inline {"));
    expect(theme).not.toMatch(/--color-rim-/);
    expect(theme).not.toMatch(/--color-backdrop-/);
    // Round 3: the emphasis plane is the Card variant's, so no page can paint a second plane.
    expect(theme).not.toMatch(/--color-surface-emphasis-/);
    expect(theme).not.toMatch(/--color-text-on-emphasis/);
    // ORV-351: the stage's inner layer is the stage nodes' own, a share of white a recipe mixes in,
    // so no page paints it either (ruling of ORV-351 comment 11250).
    expect(theme).not.toMatch(/--color-surface-stage-layer/);
    expect(theme).toContain("--color-surface-row-current:");
    expect(theme).toContain("--color-surface-panel-tile:");
    // The rule is by path, not by name: an ordinary colour still reaches the theme.
    expect(theme).toContain("--color-surface-canvas:");
  });
});

describe("round 2: glass, the panel and the backdrop (tech notes 27)", () => {
  const sem = (path: string) => tokens.get("semantic", path);

  /** Section 27, in order: path, type, raw value, scope. */
  const ROWS: readonly (readonly [string, string, unknown, string | undefined])[] = [
    [
      "elevation.glass.opacity",
      "number",
      { light: "{opacity.glass}", dark: "{opacity.glass-dark}" },
      undefined,
    ],
    ["elevation.glass.blur", "dimension", "{blur.glass}", undefined],
    ["elevation.glass.saturate", "number", "{saturate.glass}", undefined],
    [
      "elevation.glass.dock-opacity",
      "number",
      { light: "{opacity.glass}", dark: "{opacity.100}" },
      undefined,
    ],
    [
      "elevation.glass.panel-opacity",
      "number",
      { light: "{opacity.glass-panel}", dark: "{opacity.100}" },
      undefined,
    ],
    ["elevation.glass.panel-blur", "dimension", "{blur.panel}", undefined],
    ["backdrop.ground", "color", { light: "{color.gray.150}", dark: "{color.gray.950}" }, "studio"],
    [
      "backdrop.glow-start",
      "color",
      { light: "{color.violet.600}", dark: "{color.violet.600}" },
      "studio",
    ],
    [
      "backdrop.glow-end",
      "color",
      { light: "{color.lime.300}", dark: "{color.lime.300}" },
      "studio",
    ],
    [
      "backdrop.glow-start-opacity",
      "number",
      { light: "{opacity.18}", dark: "{opacity.40}" },
      undefined,
    ],
    [
      "backdrop.glow-end-opacity",
      "number",
      { light: "{opacity.40}", dark: "{opacity.7}" },
      undefined,
    ],
    ["opacity.inverse-fill", "number", "{opacity.14}", undefined],
    ["opacity.inverse-fill-hover", "number", "{opacity.22}", undefined],
  ];

  it("holds the 13 rows of section 27, each with its type, value and scope", () => {
    expect(ROWS).toHaveLength(13);
    for (const [path, type, value, scope] of ROWS) {
      const token = sem(path);
      expect(token, path).toBeDefined();
      expect(token?.type, path).toBe(type);
      expect(token?.raw, path).toEqual(value);
      expect(token?.scope, path).toBe(scope);
    }
  });

  it("renders the backdrop's three colours as the design's hexes, and the glass shares as numbers", () => {
    const hex = (path: string, mode: (typeof MODES)[number]) => {
      const t = sem(path);
      return t ? String(tokens.resolve(t, mode).value).toUpperCase() : null;
    };
    expect([hex("backdrop.ground", "light"), hex("backdrop.ground", "dark")]).toEqual([
      "#EAEAEA",
      "#060606",
    ]);
    expect(hex("backdrop.glow-start", "dark")).toBe("#7A22C7");
    expect(hex("backdrop.glow-end", "light")).toBe("#D9F66F");
    const num = (path: string, mode: (typeof MODES)[number]) => {
      const t = sem(path);
      return t ? tokens.resolve(t, mode).value : null;
    };
    expect([
      num("elevation.glass.opacity", "light"),
      num("elevation.glass.opacity", "dark"),
    ]).toEqual([0.93, 0.88]);
    expect([
      num("elevation.glass.dock-opacity", "light"),
      num("elevation.glass.dock-opacity", "dark"),
    ]).toEqual([0.93, 1]);
    expect(num("elevation.glass.blur", "light")).toBe("20px");
  });

  it("reads the panel share by the card, table and top-nav panel groups only, and the backdrop by its own group", () => {
    const readers = tokens
      .layer("component")
      .filter((t) => JSON.stringify(t.raw).includes("{elevation.glass.panel-"))
      .map((t) => t.path)
      .sort();
    expect(readers).toEqual(
      ["card", "table", "top-nav"]
        .flatMap((g) => ["opacity", "blur"].map((n) => `${g}.panel-${n}`))
        .sort(),
    );
    const backdrop = tokens
      .layer("component")
      .filter((t) => JSON.stringify(t.raw).includes("{backdrop."))
      .map((t) => t.path)
      .sort();
    expect(backdrop).toEqual(
      [
        "backdrop.ground",
        "backdrop.glow-start",
        "backdrop.glow-start-opacity",
        "backdrop.glow-end",
        "backdrop.glow-end-opacity",
      ].sort(),
    );
  });
});

describe("round 2: component tokens (tech notes 28)", () => {
  const raw = (path: string) => tokens.get("component", path)?.raw;
  const type = (path: string) => tokens.get("component", path)?.type;

  /** Section 28.1: the 20 reader sets and round 3's six, [group prefix, kind]. The note card's four are `node.note-rim-*`. */
  const READERS: readonly (readonly [string, string])[] = [
    ["card.rim-", "container"],
    ["table.rim-", "container"],
    ["prompt.rim-", "container"],
    ["inspector.rim-", "container"],
    ["chat.rim-", "container"],
    ["calendar.rim-", "container"],
    ["node.rim-", "container"],
    ["node.note-rim-", "float"],
    ["input.rim-", "control"],
    ["checkbox.rim-", "check"],
    ["radio.rim-", "check"],
    ["menu.rim-", "float"],
    ["popover.rim-", "float"],
    ["dialog.rim-", "float"],
    ["side-sheet.rim-", "float"],
    ["command.rim-", "float"],
    ["toolbar.rim-", "float"],
    ["shelf.rim-", "float"],
    ["taskbar.rim-", "float"],
    ["minimap.rim-", "float"],
    // Round 3 (tech notes 48.1): six new sets.
    ["row.rim-", "container"],
    ["stat-tile.rim-", "container"],
    ["card.panel-rim-", "panel"],
    ["table.panel-rim-", "panel"],
    ["top-nav.panel-rim-", "panel"],
    ["shelf.tile-rim-", "container"],
  ];
  const PARTS = ["start", "start-opacity", "end", "end-opacity"] as const;

  it("adds 26 reader sets of four tokens, each reading the one rim token of its kind", () => {
    expect(READERS).toHaveLength(26);
    let count = 0;
    for (const [prefix, kind] of READERS) {
      for (const part of PARTS) {
        const path = `${prefix}${part}`;
        expect(raw(path), path).toBe(`{rim.${kind}.${part}}`);
        expect(type(path), path).toBe(part.endsWith("opacity") ? "number" : "color");
        count += 1;
      }
    }
    expect(count).toBe(104);
    const all = tokens
      .layer("component")
      .map((t) => t.path)
      .filter((path) => /\.(?:note-|panel-|tile-)?rim-/.test(path));
    expect(all).toHaveLength(104);
  });

  /** Section 28.2: path, type, value. */
  const MORE: readonly (readonly [string, string, string])[] = [
    ["inspector.border", "color", "{border.card}"],
    ["calendar.border", "color", "{border.subtle}"],
    ["toolbar.saturate", "number", "{elevation.glass.saturate}"],
    ["shelf.saturate", "number", "{elevation.glass.saturate}"],
    ["node.note-saturate", "number", "{elevation.glass.saturate}"],
    ["taskbar.opacity", "number", "{elevation.glass.dock-opacity}"],
    ["minimap.opacity", "number", "{elevation.glass.dock-opacity}"],
    ["taskbar.blur", "dimension", "{elevation.glass.blur}"],
    ["minimap.blur", "dimension", "{elevation.glass.blur}"],
    ["taskbar.saturate", "number", "{elevation.glass.saturate}"],
    ["minimap.saturate", "number", "{elevation.glass.saturate}"],
    ["toast.action-fill-opacity", "number", "{opacity.inverse-fill}"],
    ["toast.action-fill-opacity-hover", "number", "{opacity.inverse-fill-hover}"],
    ["nav-item.fg-active-hover", "color", "{text.link-hover}"],
  ];

  it("adds the 14 tokens of section 28.2", () => {
    expect(MORE).toHaveLength(14);
    for (const [path, t, value] of MORE) {
      expect(raw(path), path).toBe(value);
      expect(type(path), path).toBe(t);
    }
  });

  it("re-points the 8 tokens of section 28.3", () => {
    const moved: readonly (readonly [string, string])[] = [
      ["menu.border", "{border.subtle}"],
      ["popover.border", "{border.subtle}"],
      ["dialog.border", "{border.subtle}"],
      ["command.border", "{border.subtle}"],
      ["side-sheet.border", "{border.subtle}"],
      ["checkbox.border", "{border.control}"],
      ["radio.border", "{border.control}"],
      ["minimap.bg", "{surface.card}"],
    ];
    expect(moved).toHaveLength(8);
    for (const [path, value] of moved) expect(raw(path), path).toBe(value);
  });

  it("leaves the command palette without glass tokens (section 28.4, design R2-B.5 row G1)", () => {
    for (const path of ["command.opacity", "command.blur", "command.saturate"])
      expect(tokens.get("component", path), path).toBeUndefined();
  });

  it("reads the glass tokens in exactly 30 component tokens, by chain (round 3 adds the three panel groups, ORV-351 the two stage groups)", () => {
    const readers = tokens
      .layer("component")
      .filter((t) =>
        tokens.resolve(t, "light").chain.some((c) => c.startsWith("semantic:elevation.glass.")),
      )
      .map((t) => t.path)
      .sort();
    expect(readers).toEqual(
      [
        ...["toolbar", "shelf", "taskbar", "minimap"].flatMap((g) =>
          ["opacity", "blur", "saturate"].map((n) => `${g}.${n}`),
        ),
        "node.note-opacity",
        "node.note-blur",
        "node.note-saturate",
        ...["card", "table", "top-nav"].flatMap((g) =>
          ["opacity", "blur", "saturate"].map((n) => `${g}.panel-${n}`),
        ),
        // ORV-351 (tech notes 2.2, D3): the sign-in card's group and the stage nodes' group.
        ...["card.panel-stage", "node.stage"].flatMap((g) =>
          ["opacity", "blur", "saturate"].map((n) => `${g}-${n}`),
        ),
      ].sort(),
    );
    expect(readers).toHaveLength(30);
  });
});

/**
 * ORV-322 round 3, the patterns, the row tiles, the top panel and the node views (tech notes
 * sections 45 to 49). Each table is a closed list: a value moved, a name dropped or one name more
 * fails one row.
 */
describe("round 3: primitives and semantic tokens (tech notes 45 and 46)", () => {
  const prim = (path: string) => tokens.get("primitive", path);
  const sem = (path: string) => tokens.get("semantic", path);

  it("adds opacity.24 and moves the panel share to 0.60", () => {
    expect(prim("opacity.24")?.type).toBe("number");
    expect(prim("opacity.24")?.raw).toBe(0.24);
    expect(prim("opacity.glass-panel")?.raw).toBe(0.6);
  });

  /** Section 46, in order: path, type, raw value, scope, declared contrast. */
  const ROWS: readonly (readonly [
    string,
    string,
    unknown,
    string | undefined,
    { against: string; floor: number | null } | undefined,
  ])[] = [
    ["shape.tile.radius", "dimension", "{radius.12}", undefined, undefined],
    [
      "surface.row-current",
      "color",
      { light: "{color.gray.900}", dark: "{color.gray.600}" },
      undefined,
      undefined,
    ],
    [
      "text.on-row-current",
      "color",
      { light: "{color.gray.100}", dark: "{color.gray.100}" },
      undefined,
      { against: "surface.row-current", floor: 4.5 },
    ],
    [
      "text.on-row-current-secondary",
      "color",
      { light: "{color.gray.400}", dark: "{color.gray.200}" },
      undefined,
      { against: "surface.row-current", floor: 4.5 },
    ],
    [
      "surface.emphasis-start",
      "color",
      { light: "{color.violet.600}", dark: "{color.violet.600}" },
      "studio",
      undefined,
    ],
    [
      "surface.emphasis-end",
      "color",
      { light: "{color.violet.800}", dark: "{color.violet.900}" },
      "studio",
      undefined,
    ],
    [
      "text.on-emphasis",
      "color",
      { light: "{color.white}", dark: "{color.white}" },
      "studio",
      { against: "surface.emphasis-start", floor: 4.5 },
    ],
    [
      "surface.panel-tile",
      "color",
      { light: "{color.white}", dark: "{color.gray.750}" },
      undefined,
      undefined,
    ],
    [
      "surface.panel-tile-fill",
      "color",
      { light: "{color.gray.150}", dark: "{color.gray.800}" },
      undefined,
      undefined,
    ],
    ["opacity.row-current-track", "number", "{opacity.24}", undefined, undefined],
    ["opacity.swatch-edge", "number", "{opacity.16}", undefined, undefined],
  ];

  it("holds the eleven semantic rows of section 46, each with its type, value, scope and declared pair", () => {
    expect(ROWS).toHaveLength(11);
    for (const [path, type, value, scope, contrast] of ROWS) {
      const token = sem(path);
      expect(token, path).toBeDefined();
      expect(token?.type, path).toBe(type);
      expect(token?.raw, path).toEqual(value);
      expect(token?.scope, path).toBe(scope);
      expect(token?.contrast, path).toEqual(contrast);
    }
  });

  it("keeps the panel share at 0.60 in light and 1 in dark, through the same reference", () => {
    const share = sem("elevation.glass.panel-opacity");
    expect(share?.raw).toEqual({ light: "{opacity.glass-panel}", dark: "{opacity.100}" });
    expect(share && tokens.resolve(share, "light").value).toBe(0.6);
    expect(share && tokens.resolve(share, "dark").value).toBe(1);
  });
});

describe("round 3: component tokens (tech notes 48)", () => {
  const raw = (path: string) => tokens.get("component", path)?.raw;
  const type = (path: string) => tokens.get("component", path)?.type;
  const RIM_PARTS = ["start", "start-opacity", "end", "end-opacity"] as const;
  const rimRows = (prefix: string, kind: string): [string, string][] =>
    RIM_PARTS.map((part) => [`${prefix}${part}`, `{rim.${kind}.${part}}`]);

  /** Section 48.1, group by group: path and reference. The type is read back from the reference. */
  const NEW: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
    row: [
      ["row.bg", "{surface.card}"],
      ["row.bg-on-card", "{surface.sunken}"],
      ["row.bg-on-panel", "{surface.panel-tile}"],
      ["row.control-fill", "{surface.sunken}"],
      ["row.control-fill-on-card", "{surface.card}"],
      ["row.control-fill-on-panel", "{surface.panel-tile-fill}"],
      ["row.fg", "{text.primary}"],
      ["row.meta-fg", "{text.secondary}"],
      ["row.fg-disabled", "{text.disabled}"],
      ["row.fg-missing", "{text.tertiary}"],
      ["row.bg-selected", "{surface.selected}"],
      ["row.border-selected", "{selection.fg}"],
      ["row.border", "{border.subtle}"],
      ["row.border-hover", "{border.control-hover}"],
      ["row.bg-current", "{surface.row-current}"],
      ["row.fg-current", "{text.on-row-current}"],
      ["row.meta-fg-current", "{text.on-row-current-secondary}"],
      ["row.track-current-opacity", "{opacity.row-current-track}"],
      ["row.radius", "{shape.tile.radius}"],
      ["row.gap", "{space.stack.sm}"],
      ["row.gap-compact", "{space.inline.sm}"],
      ["row.padding-block", "{space.row-block.comfortable}"],
      ["row.padding-block-compact", "{space.row-block.compact}"],
      ["row.padding-inline", "{space.inset.md}"],
      ["row.column-gap", "{space.inline.lg}"],
      ["row.type", "{type.body.sm}"],
      ...rimRows("row.rim-", "container"),
    ],
    panel: [
      ["panel.bg", "{surface.sunken}"],
      ["panel.radius", "{shape.media.radius}"],
      ["panel.padding", "{space.inset.md}"],
      ["panel.gap", "{space.stack.sm}"],
      ["panel.title-fg", "{text.primary}"],
      ["panel.title-type", "{type.label.md}"],
      ["panel.label-fg", "{text.secondary}"],
      ["panel.label-type", "{type.body.sm}"],
      ["panel.meta-fg", "{text.secondary}"],
      ["panel.control-fill", "{surface.card}"],
    ],
    "stat-tile": [
      ["stat-tile.label-fg", "{text.secondary}"],
      ["stat-tile.label-type", "{type.body.sm}"],
      ["stat-tile.value-fg", "{text.primary}"],
      ["stat-tile.value-type", "{type.numeral.md}"],
      ["stat-tile.value-type-lg", "{type.numeral.lg}"],
      ["stat-tile.muted-fg", "{text.secondary}"],
      ["stat-tile.unit-type", "{type.body.md}"],
      ["stat-tile.foot-type", "{type.body.sm}"],
      ["stat-tile.padding", "{space.inset.md}"],
      ["stat-tile.gap", "{space.stack.sm}"],
      ["stat-tile.radius", "{shape.tile.radius}"],
      ["stat-tile.border", "{border.subtle}"],
      ...rimRows("stat-tile.rim-", "container"),
    ],
    card: [
      ["card.emphasis-start", "{surface.emphasis-start}"],
      ["card.emphasis-end", "{surface.emphasis-end}"],
      ["card.fg-emphasis", "{text.on-emphasis}"],
      ["card.bg-inverse", "{surface.inverse}"],
      ["card.fg-inverse", "{text.on-inverse}"],
      ["card.fg-inverse-secondary", "{text.on-inverse-secondary}"],
      ["card.inverse-fill-opacity", "{opacity.inverse-fill}"],
      ["card.inverse-fill-opacity-hover", "{opacity.inverse-fill-hover}"],
      ["card.plane-gap", "{space.stack.sm}"],
      ["card.panel-bg", "{surface.card}"],
      ["card.panel-opacity", "{elevation.glass.panel-opacity}"],
      ["card.panel-blur", "{elevation.glass.panel-blur}"],
      ["card.panel-saturate", "{elevation.glass.saturate}"],
      ...rimRows("card.panel-rim-", "panel"),
    ],
    table: [
      ["table.row-gap", "{space.inline.sm}"],
      ["table.frame-inset", "{space.inset.sm}"],
      ["table.panel-bg", "{surface.card}"],
      ["table.panel-opacity", "{elevation.glass.panel-opacity}"],
      ["table.panel-blur", "{elevation.glass.panel-blur}"],
      ["table.panel-saturate", "{elevation.glass.saturate}"],
      ...rimRows("table.panel-rim-", "panel"),
    ],
    "top-nav": [
      ["top-nav.panel-bg", "{surface.card}"],
      ["top-nav.panel-opacity", "{elevation.glass.panel-opacity}"],
      ["top-nav.panel-blur", "{elevation.glass.panel-blur}"],
      ["top-nav.panel-saturate", "{elevation.glass.saturate}"],
      ["top-nav.panel-border", "{border.subtle}"],
      ["top-nav.panel-radius", "{shape.container.radius}"],
      ["top-nav.panel-inset", "{space.inset.sm}"],
      ...rimRows("top-nav.panel-rim-", "panel"),
    ],
    backdrop: [
      ["backdrop.ground", "{backdrop.ground}"],
      ["backdrop.glow-start", "{backdrop.glow-start}"],
      ["backdrop.glow-start-opacity", "{backdrop.glow-start-opacity}"],
      ["backdrop.glow-end", "{backdrop.glow-end}"],
      ["backdrop.glow-end-opacity", "{backdrop.glow-end-opacity}"],
    ],
    shelf: [
      ["shelf.tile-border-hover", "{border.control-hover}"],
      ...rimRows("shelf.tile-rim-", "container"),
    ],
    node: [
      ["node.swatch-edge", "{text.primary}"],
      ["node.swatch-edge-opacity", "{opacity.swatch-edge}"],
    ],
  };
  const COUNTS: Readonly<Record<string, number>> = {
    row: 30,
    panel: 10,
    "stat-tile": 16,
    card: 17,
    table: 10,
    "top-nav": 11,
    backdrop: 5,
    shelf: 5,
    node: 2,
  };

  it("adds the 106 tokens of section 48.1, group by group, each with its reference", () => {
    let total = 0;
    for (const [group, rows] of Object.entries(NEW)) {
      expect(rows, group).toHaveLength(COUNTS[group] ?? -1);
      total += rows.length;
      for (const [path, value] of rows) expect(raw(path), path).toBe(value);
    }
    expect(total).toBe(106);
  });

  it("types each new token by what it references", () => {
    const sem = (ref: string) => tokens.get("semantic", ref.slice(1, -1))?.type;
    for (const rows of Object.values(NEW))
      for (const [path, value] of rows) expect(type(path), path).toBe(sem(value));
  });

  it("re-points the two tokens of section 48.2", () => {
    expect(raw("table.row-border")).toBe("{border.subtle}");
    expect(raw("shelf.tile-radius")).toBe("{shape.tile.radius}");
  });

  it("removes the five tokens of section 48.3, so no later recipe line can bring the look back", () => {
    for (const path of [
      "table.header-bg",
      "table.row-hover",
      "taskbar.divider",
      "taskbar.running-fg",
      "node.swatch-border",
    ])
      expect(tokens.get("component", path), path).toBeUndefined();
  });
});

/**
 * ORV-351 (ORV-347 tech notes sections 2 and 21.2, `signin-glass-1`): the stage's share, its rim kind,
 * the inner layer's three semantic tokens and the twenty component tokens. Each table is a closed list.
 */
describe("ORV-351: the stage glass tokens (tech notes 2)", () => {
  const sem = (path: string) => tokens.get("semantic", path);
  const cmp = (path: string) => tokens.get("component", path);
  const num = (path: string, mode: "light" | "dark") => {
    const token = sem(path);
    if (!token) throw new Error(`${path} is missing`);
    return tokens.resolve(token, mode).value;
  };

  it("holds the stage share at 1 in light and 0.4 in dark, Studio-scoped", () => {
    const share = sem("elevation.glass.stage-opacity");
    expect(share?.type).toBe("number");
    expect(share?.raw).toEqual({ light: "{opacity.100}", dark: "{opacity.40}" });
    expect(share?.scope).toBe("studio");
    expect([
      num("elevation.glass.stage-opacity", "light"),
      num("elevation.glass.stage-opacity", "dark"),
    ]).toEqual([1, 0.4]);
  });

  /** Section 2.1: path, type, [light, dark], scope. */
  const LAYER: readonly (readonly [string, string, [string, string], string | undefined])[] = [
    ["surface.stage-layer", "color", ["{color.white}", "{color.white}"], "studio"],
    ["opacity.stage-layer-start", "number", ["{opacity.0}", "{opacity.8}"], "studio"],
    ["opacity.stage-layer-end", "number", ["{opacity.0}", "{opacity.3}"], "studio"],
  ];

  it("gives the inner layer its ink and its two shares, per mode, each Studio-scoped", () => {
    for (const [path, type, [light, dark], scope] of LAYER) {
      const token = sem(path);
      expect(token?.type, path).toBe(type);
      expect(token?.raw, path).toEqual({ light, dark });
      expect(token?.scope, path).toBe(scope);
    }
  });

  it("resolves the layer's shares to 0 in light and 0.08 then 0.03 in dark (the top is lighter than the foot)", () => {
    expect([
      num("opacity.stage-layer-start", "light"),
      num("opacity.stage-layer-end", "light"),
    ]).toEqual([0, 0]);
    expect(num("opacity.stage-layer-start", "dark")).toBe(0.08);
    expect(num("opacity.stage-layer-end", "dark")).toBe(0.03);
  });

  /** Section 2.2: path, type, value. */
  const COMPONENT: readonly (readonly [string, string, string])[] = [
    ["card.panel-stage-bg", "color", "{surface.card}"],
    ["card.panel-stage-opacity", "number", "{elevation.glass.stage-opacity}"],
    ["card.panel-stage-blur", "dimension", "{elevation.glass.blur}"],
    ["card.panel-stage-saturate", "number", "{elevation.glass.saturate}"],
    ["card.panel-stage-rim-start", "color", "{rim.stage.start}"],
    ["card.panel-stage-rim-start-opacity", "number", "{rim.stage.start-opacity}"],
    ["card.panel-stage-rim-end", "color", "{rim.stage.end}"],
    ["card.panel-stage-rim-end-opacity", "number", "{rim.stage.end-opacity}"],
    ["node.stage-bg", "color", "{surface.card}"],
    ["node.stage-opacity", "number", "{elevation.glass.stage-opacity}"],
    ["node.stage-blur", "dimension", "{elevation.glass.blur}"],
    ["node.stage-saturate", "number", "{elevation.glass.saturate}"],
    ["node.stage-rim-start", "color", "{rim.stage.start}"],
    ["node.stage-rim-start-opacity", "number", "{rim.stage.start-opacity}"],
    ["node.stage-rim-end", "color", "{rim.stage.end}"],
    ["node.stage-rim-end-opacity", "number", "{rim.stage.end-opacity}"],
    ["node.stage-layer", "color", "{surface.stage-layer}"],
    ["node.stage-layer-start-opacity", "number", "{opacity.stage-layer-start}"],
    ["node.stage-layer-end-opacity", "number", "{opacity.stage-layer-end}"],
    ["node.stage-layer-solid", "color", "{surface.sunken}"],
  ];

  it("adds the twenty component tokens of section 2.2, each of the type of what it reads", () => {
    expect(COMPONENT).toHaveLength(20);
    for (const [path, type, value] of COMPONENT) {
      expect(cmp(path)?.raw, path).toBe(value);
      expect(cmp(path)?.type, path).toBe(type);
    }
  });

  it("keeps the layer's four tokens out of the glass readers and the stage rim tokens out of the old rim reader set", () => {
    const glass = tokens
      .layer("component")
      .filter((t) =>
        tokens.resolve(t, "light").chain.some((c) => c.startsWith("semantic:elevation.glass.")),
      )
      .map((t) => t.path);
    for (const path of [
      "node.stage-layer",
      "node.stage-layer-start-opacity",
      "node.stage-layer-end-opacity",
      "node.stage-layer-solid",
    ])
      expect(glass, path).not.toContain(path);
  });

  it("renders the stage tokens in the generated CSS", () => {
    const css = tokens.emitCss();
    expect(css).toContain("--ds-elevation-glass-stage-opacity:");
    expect(css).toContain("--cmp-node-stage-layer-solid:");
    expect(css).toContain("--cmp-card-panel-stage-bg:");
  });
});
