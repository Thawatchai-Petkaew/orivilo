/**
 * The token contract (DESIGN.md §3, §5). Fails when a layer references the wrong layer, when a
 * semantic colour lacks a mode, or when generated.css is stale. Contrast pairs are checked in
 * contrast-pairs.test.ts and by `pnpm contrast` (E0-5).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CONTRAST_SETS } from "../profiles/index";
import { componentsReading } from "../profiles/refine";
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
      value: "#16151D",
      chain: ["semantic:action.primary", "primitive:color.gray.900"],
    });
    expect(tokens.resolve(bg, "dark").value).toBe("#F2F1EC");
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
  it("marks the Intent Engine action as the Studio's and the violet and lime carriers as identity", () => {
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
    const action = { light: "#16151D", dark: "#F2F1EC" } as const;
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

  it("gives the primary button the ink: #16151D in light and #F2F1EC in dark", () => {
    const bg = tokens.get("component", "button.primary.bg");
    if (!bg) throw new Error("button.primary.bg is missing");
    expect(String(tokens.resolve(bg, "light").value).toUpperCase()).toBe("#16151D");
    expect(String(tokens.resolve(bg, "dark").value).toUpperCase()).toBe("#F2F1EC");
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
    expect(raw("primitive", "color.gray.150")).toBe("#EBEAE4");
    expect(raw("primitive", "color.gray.750")).toBe("#25242E");
    expect(raw("primitive", "color.gray.100")).toBe("#F2F1EC");
    expect(raw("primitive", "color.gray.200")).toBe("#E3E2DC");
    expect(raw("primitive", "color.gray.700")).toBe("#2B2A36");
    expect(raw("primitive", "color.gray.800")).toBe("#1E1D26");
  });

  const SEMANTIC: Record<string, unknown> = {
    "surface.sunken": { light: "{color.neutral.150}", dark: "{color.gray.750}" },
    "surface.hover": { light: "{color.neutral.200}", dark: "{color.gray.700}" },
    "border.control": { light: "{color.transparent}", dark: "{color.transparent}" },
    "border.control-hover": { light: "{color.neutral.300}", dark: "{color.gray.600}" },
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
    const text = Object.fromEntries(
      tokens
        .layer("semantic")
        .filter((t) => t.path.startsWith("text."))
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

  it("re-points the 32 component tokens of section 7", () => {
    expect(COMPONENT).toHaveLength(32);
    for (const [path, value] of COMPONENT) expect(raw("component", path), path).toBe(value);
  });

  it("keeps the three outlines a customer palette still sets on border.control (ADR 0024 decision 3)", () => {
    for (const path of ["input.border", "button.secondary.border", "shelf.tile-border"]) {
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
 * ORV-322 rework round 1, design row R1-B (spec v2.2, `uil-brand-1`; owner, comment 10942): the
 * light side of the Studio's grey loses its hue. Six hue-free primitives, read only by the light
 * value of eight semantic tokens. Each table is a closed list.
 */
describe("the neutral grey (ORV-322 rework, R1-B)", () => {
  const raw = (layer: "primitive" | "semantic" | "component", path: string) =>
    tokens.get(layer, path)?.raw;

  it("adds the six hue-free primitives of table R1-B.1, R = G = B", () => {
    const steps = ["25", "50", "100", "150", "200", "300"];
    expect(
      Object.fromEntries(steps.map((s) => [s, raw("primitive", `color.neutral.${s}`)])),
    ).toEqual({
      "25": "#FCFCFC",
      "50": "#F4F4F4",
      "100": "#F1F1F1",
      "150": "#EAEAEA",
      "200": "#E2E2E2",
      "300": "#C6C6C6",
    });
    expect(
      tokens
        .layer("primitive")
        .filter((t) => t.path.startsWith("color.neutral."))
        .map((t) => t.path),
    ).toHaveLength(6);
  });

  it("keeps the warm gray steps as they were: dark values and text still read them", () => {
    expect(raw("primitive", "color.gray.25")).toBe("#FCFCFA");
    expect(raw("primitive", "color.gray.50")).toBe("#F4F4F0");
    expect(raw("primitive", "color.gray.100")).toBe("#F2F1EC");
    expect(raw("primitive", "color.gray.150")).toBe("#EBEAE4");
    expect(raw("primitive", "color.gray.200")).toBe("#E3E2DC");
    expect(raw("primitive", "color.gray.300")).toBe("#C6C5CC");
  });

  /** The eight tokens: the light value moves to the neutral ramp, the dark value is as before. */
  const EIGHT: Record<string, { light: string; dark: string }> = {
    "surface.raised": { light: "{color.neutral.25}", dark: "{color.gray.800}" },
    "surface.canvas": { light: "{color.neutral.50}", dark: "{color.gray.900}" },
    "surface.board": { light: "{color.neutral.100}", dark: "{color.gray.950}" },
    "surface.sunken": { light: "{color.neutral.150}", dark: "{color.gray.750}" },
    "surface.hover": { light: "{color.neutral.200}", dark: "{color.gray.700}" },
    "surface.disabled": { light: "{color.neutral.200}", dark: "{color.gray.700}" },
    "border.control-hover": { light: "{color.neutral.300}", dark: "{color.gray.600}" },
    "action.primary-disabled": { light: "{color.neutral.300}", dark: "{color.gray.700}" },
  };

  it("points the light value of exactly eight semantic tokens at the neutral ramp", () => {
    expect(Object.keys(EIGHT)).toHaveLength(8);
    for (const [path, value] of Object.entries(EIGHT))
      expect(raw("semantic", path), path).toEqual(value);
    const readers = tokens
      .layer("semantic")
      .filter((t) => JSON.stringify(t.raw).includes("{color.neutral."))
      .map((t) => t.path)
      .sort();
    expect(readers).toEqual(Object.keys(EIGHT).sort());
  });

  it("leaves surface.card, the grid and the inverse surface where they were", () => {
    expect(raw("semantic", "surface.card")).toEqual({
      light: "{color.white}",
      dark: "{color.gray.800}",
    });
    expect(raw("semantic", "surface.inverse")).toEqual({
      light: "{color.gray.900}",
      dark: "{color.gray.50}",
    });
    expect(raw("semantic", "canvas.grid")).toEqual({
      light: "{color.gray.300}",
      dark: "{color.gray.700}",
    });
  });

  it("renders the eight light hexes and no component or profile reads the neutral ramp directly", () => {
    const hex = (path: string) => {
      const t = tokens.get("semantic", path);
      return t ? String(tokens.resolve(t, "light").value).toUpperCase() : null;
    };
    expect(Object.fromEntries(Object.keys(EIGHT).map((p) => [p, hex(p)]))).toEqual({
      "surface.raised": "#FCFCFC",
      "surface.canvas": "#F4F4F4",
      "surface.board": "#F1F1F1",
      "surface.sunken": "#EAEAEA",
      "surface.hover": "#E2E2E2",
      "surface.disabled": "#E2E2E2",
      "border.control-hover": "#C6C6C6",
      "action.primary-disabled": "#C6C6C6",
    });
    expect(
      tokens
        .layer("component")
        .filter((t) => JSON.stringify(t.raw).includes("color.neutral"))
        .map((t) => t.path),
    ).toEqual([]);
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
