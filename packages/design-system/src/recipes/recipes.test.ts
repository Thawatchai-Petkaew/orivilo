/**
 * The recipe layer (ADR 0003 item 2, DESIGN.md §5 and §11, spec E2-4). Fails when a recipe writes
 * a raw value, reads a custom property no token declares or a primitive directly, or when any pair
 * in `pairs.ts` is under its floor under any set of `CONTRAST_SETS` (neutral, the profiles and the
 * brand profiles, orivilo among them) in either mode.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "../foundations/contrast";
import { CONTRAST_SETS } from "../profiles/index";
import { MODES, type Mode, TokenSet, tokens } from "../tokens/index";
import componentSource from "../tokens/source/component.json" with { type: "json" };
import primitiveSource from "../tokens/source/primitives.json" with { type: "json" };
import semanticSource from "../tokens/source/semantic.json" with { type: "json" };
import { BOUNDARY_RECIPE_PAIRS, RECIPE_PAIRS, type RecipePair, recipeColour } from "./pairs";

const here = import.meta.dirname;
const css = readFileSync(path.join(here, "recipes.css"), "utf8");
const generated = readFileSync(path.join(here, "../tokens/generated.css"), "utf8");

/** Every custom property the token build declares. */
const declared = new Set([...generated.matchAll(/^\s*(--[a-z0-9-]+):/gm)].map((m) => m[1]));

const hexOf = recipeColour;

describe("recipes.css", () => {
  it("reads only custom properties the token build declares", () => {
    const used = [...css.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1] ?? "");
    // `--radix-*` are layout measurements Radix sets on the content element; they carry no colour.
    const unknown = [...new Set(used)]
      .filter((name) => !name.startsWith("--radix-"))
      .filter((name) => !declared.has(name));
    expect(unknown, "var() names with no token").toEqual([]);
  });

  it("never references a primitive or Radix-foreign value directly", () => {
    const primitives = [...css.matchAll(/var\((--op-[a-z0-9-]+)/g)].map((m) => m[1]);
    expect(primitives, "--op-* references (DESIGN.md §3.2)").toEqual([]);
  });

  it("carries no raw colour, radius, shadow or font value", () => {
    const lines = css.split("\n");
    const hits: string[] = [];
    lines.forEach((line, i) => {
      const trimmed = line.trim();
      if (trimmed.startsWith("*") || trimmed.startsWith("/*")) return;
      if (/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch|oklab)\(/i.test(line))
        hits.push(`${i + 1}: colour literal`);
      if (/^\s*border-radius:(?!\s*var\()/.test(line)) hits.push(`${i + 1}: radius literal`);
      if (/^\s*box-shadow:(?!\s*var\()/.test(line)) hits.push(`${i + 1}: shadow literal`);
      if (/^\s*font-family:(?!\s*var\()/.test(line)) hits.push(`${i + 1}: font literal`);
      if (
        /^\s*(?:background|background-color|color|border-color):(?!\s*(?:var\(|transparent|currentColor))/i.test(
          line,
        )
      ) {
        hits.push(`${i + 1}: colour not from a token`);
      }
    });
    expect(hits).toEqual([]);
  });

  it("gives every glass surface a solid fallback under reduced transparency", () => {
    const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    const glass = rules
      .filter((m) => /backdrop-filter:\s*blur\(/.test(m[2] ?? ""))
      .map((m) => (m[1] ?? "").trim());
    const reduced = [
      ...bare.matchAll(/@media \(prefers-reduced-transparency: reduce\) \{([\s\S]*?\})\s*\}/g),
    ]
      .flatMap((m) => [...(m[1] ?? "").matchAll(/([^{}]+)\{([^{}]*)\}/g)])
      .filter((m) => /backdrop-filter:\s*none/.test(m[2] ?? ""))
      .map((m) => (m[1] ?? "").trim());
    // Where the browser cannot blur, or cannot clip a background to the border area, the share is
    // ignored and the ground is solid (tech notes 32). The five rim members read the widened
    // condition; the node header frame, which takes no rim, keeps the narrow one.
    const solidUnder = (condition: RegExp) =>
      [...bare.matchAll(new RegExp(`${condition.source} \\{([\\s\\S]*?\\})\\s*\\}`, "g"))]
        .flatMap((m) => [...(m[1] ?? "").matchAll(/([^{}]+)\{([^{}]*)\}/g)])
        .filter((m) => /--_glass:\s*var\(--cmp-/.test(m[2] ?? ""))
        .map((m) => (m[1] ?? "").trim());
    const widened = solidUnder(
      /@supports not \(\(backdrop-filter: blur\(1px\)\) and \(background-clip: border-area\)\)/,
    );
    const narrow = solidUnder(/@supports not \(backdrop-filter: blur\(1px\)\)/);
    expect(glass).toContain('.ds-node[data-kind="note"]');
    for (const selector of glass) expect(reduced, selector).toContain(selector);
    for (const selector of glass)
      expect(selector === GLASS_HEADER ? narrow : widened, selector).toContain(selector);
    // The two members new to glass in round 2 are among them.
    expect(glass).toContain(".ds-taskbar");
    expect(glass).toContain(".ds-board .react-flow__minimap.ds-minimap");
  });

  it("every component token in pairs.ts is also read by a recipe", () => {
    const unread = [...RECIPE_PAIRS, ...BOUNDARY_RECIPE_PAIRS]
      .flatMap((pair) => [pair.fg, pair.bg])
      .filter((ref) => !ref.startsWith("ds:"))
      .filter((ref, i, all) => all.indexOf(ref) === i)
      .filter((ref) => !css.includes(`var(--cmp-${ref.replace(/\./g, "-")})`));
    expect(unread, "pairs that no recipe uses").toEqual([]);
  });
});

describe("the confirm dialog recipe (ORV-226, A1)", () => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const start = bare.indexOf(".ds-confirm {");
  const end = bare.indexOf("@keyframes ds-fade-in");
  const block = bare.slice(start, end);
  const selectors = [...block.matchAll(/([^{}]+)\{/g)]
    .map((m) => (m[1] ?? "").trim())
    .filter((selector) => !selector.startsWith("@"));

  it("has a block, placed after the dialog rules", () => {
    expect(start).toBeGreaterThan(bare.indexOf(".ds-dialog__close {"));
    expect(selectors.length).toBeGreaterThan(0);
  });

  it("starts every selector at .ds-confirm, so no .ds-dialog caller changes", () => {
    expect(selectors.filter((selector) => !selector.startsWith(".ds-confirm"))).toEqual([]);
  });

  it("stacks below the 333 px content box, the cap of 384 less padding and border, less 1", () => {
    expect(block).toContain("@container (max-width: 333px) {");
  });

  it("makes the panel the one scroller and the footer sticky", () => {
    expect(block).toMatch(/\.ds-confirm \{[^}]*overflow: hidden auto;/);
    expect(block).toMatch(/\.ds-confirm \{[^}]*container-type: inline-size;/);
    expect(block).toMatch(/\.ds-confirm \.ds-dialog__footer \{[^}]*position: sticky;/);
  });
});

describe("the logo recipe (ORV-118, logo-colour-1)", () => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: (m[1] ?? "").trim().replace(/\s+/g, " "),
    body: (m[2] ?? "").trim(),
  }));
  const logo = rules.filter((r) => r.selector.includes(".ds-logo"));

  it("lists the ink and the small dot against the canvas at 3.0, and not the master dot", () => {
    const pairs = RECIPE_PAIRS.filter((p) => p.recipe === "logo").map((p) => [
      p.slot,
      p.fg,
      p.bg,
      p.floor,
    ]);
    expect(pairs).toEqual([
      ["ink", "logo.ink", "ds:surface.canvas", 3],
      ["small dot", "logo.dot-small", "ds:surface.canvas", 3],
    ]);
  });

  it("paints the ring and the strokes with logo.ink, the fills with logo.ink and the dot with logo.dot", () => {
    const body = (selector: string) => logo.find((r) => r.selector === selector)?.body;
    expect(body(".ds-logo__ring, .ds-logo__strokes")).toBe("stroke: var(--cmp-logo-ink);");
    expect(body(".ds-logo__fills")).toBe("fill: var(--cmp-logo-ink);");
    expect(body(".ds-logo__dot")).toBe("fill: var(--cmp-logo-dot);");
  });

  it("switches the dot to logo.dot-small in forms 16 and 24 only", () => {
    const small = logo.find((r) => r.selector.includes('[data-form="16"]'));
    expect(small?.selector).toBe('.ds-logo:is([data-form="16"], [data-form="24"]) .ds-logo__dot');
    expect(small?.body).toBe("fill: var(--cmp-logo-dot-small);");
  });

  it("puts the one-colour rule last, so one colour wins in every form", () => {
    const last = logo[logo.length - 1];
    expect(last?.selector).toBe('.ds-logo[data-tone="one-colour"] .ds-logo__dot');
    expect(last?.body).toBe("fill: var(--cmp-logo-ink);");
  });

  it("keeps the box whole in a flex row", () => {
    expect(logo[0]).toEqual({ selector: ".ds-logo", body: "display: block;\n  flex: none;" });
  });
});

/**
 * The calendar recipe reads only the names `cal-look-1` opens with. The guard reads the CSS text
 * and blocks four forms in a `.ds-calendar` rule: a `var()` of another component token, a `var()`
 * of a semantic token other than the two named, a `var()` of a primitive, and an `overflow`,
 * `overflow-x` or `overflow-y` declaration.
 */
const CALENDAR_OWN = /^--cmp-calendar-[a-z0-9-]+$/;
const CALENDAR_BORROWED = new Set([
  "--ds-focus-ring",
  "--ds-space-gutter",
  "--cmp-button-height-sm",
  // Locals: the shared focus halo (orivilo.css) and the calendar's own cell size.
  "--_focus-shadow-border",
  "--_cell",
  // The rim rule's selector list names .ds-calendar, so the guard scans it (tech notes 35.3).
  "--_g",
  "--_rim",
  "--_rim-box",
  "--_rim-start",
  "--_rim-start-opacity",
  "--_rim-end",
  "--_rim-end-opacity",
]);

function calendarFindings(source: string): string[] {
  const bare = source.replace(/\/\*[\s\S]*?\*\//g, "");
  const found: string[] = [];
  for (const m of bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = (m[1] ?? "").trim().replace(/\s+/g, " ");
    if (!/\.ds-calendar(?![\w-])|\.ds-calendar__/.test(selector)) continue;
    const body = m[2] ?? "";
    for (const use of body.matchAll(/var\((--[a-z0-9_-]+)/g)) {
      const name = use[1] ?? "";
      if (!CALENDAR_OWN.test(name) && !CALENDAR_BORROWED.has(name))
        found.push(`${selector}: var(${name})`);
    }
    for (const decl of body.matchAll(/^\s*(overflow(?:-[xy])?)\s*:/gm))
      found.push(`${selector}: ${decl[1]}`);
  }
  return found;
}

describe("the calendar recipe (ORV-231, cal-look-1)", () => {
  it("reads only the calendar tokens, the named borrowed names and its locals, and sets no overflow", () => {
    expect(calendarFindings(css)).toEqual([]);
  });

  it("finds each blocked form in a failing sample", () => {
    const rule = (decl: string) => `.ds-calendar__grid {\n  ${decl}\n}`;
    // Another component token, a semantic token outside the two named, a primitive, and each overflow form.
    expect(calendarFindings(rule("color: var(--cmp-popover-fg);"))).toEqual([
      ".ds-calendar__grid: var(--cmp-popover-fg)",
    ]);
    expect(calendarFindings(rule("color: var(--ds-text-primary);"))).toEqual([
      ".ds-calendar__grid: var(--ds-text-primary)",
    ]);
    expect(calendarFindings(rule("color: var(--op-neutral-900);"))).toEqual([
      ".ds-calendar__grid: var(--op-neutral-900)",
    ]);
    expect(calendarFindings(rule("overflow: hidden;"))).toEqual([".ds-calendar__grid: overflow"]);
    expect(calendarFindings(rule("overflow-x: auto;"))).toEqual([".ds-calendar__grid: overflow-x"]);
    expect(calendarFindings(rule("overflow-y: clip;"))).toEqual([".ds-calendar__grid: overflow-y"]);
    // The root selector itself, and a rule outside the calendar, which the guard leaves alone.
    expect(calendarFindings(".ds-calendar {\n  color: var(--ds-text-primary);\n}")).toHaveLength(1);
    expect(calendarFindings(".ds-popover {\n  overflow: hidden;\n}")).toEqual([]);
  });

  it("lists the pairs of cal-look-1: four at 4.5, six at 3 and three boundary pairs (ADR 0024)", () => {
    const pairs = RECIPE_PAIRS.filter((p) => p.recipe === "calendar");
    expect(pairs.filter((p) => p.floor === 4.5).map((p) => `${p.fg} on ${p.bg}`)).toEqual([
      "calendar.fg on calendar.bg",
      "calendar.weekday-fg on calendar.bg",
      "calendar.fg on calendar.day-hover-bg",
      "calendar.day-selected-fg on calendar.day-selected-bg",
    ]);
    expect(pairs.filter((p) => p.floor === 3).map((p) => `${p.fg} on ${p.bg}`)).toEqual([
      "calendar.day-selected-edge on calendar.bg",
      "calendar.day-disabled-fg on calendar.bg",
      "calendar.day-selected-edge on calendar.day-selected-bg",
      "calendar.day-disabled-fg on calendar.day-selected-bg",
      "ds:focus.ring on calendar.bg",
      "ds:focus.ring on calendar.day-selected-bg",
    ]);
    expect(
      BOUNDARY_RECIPE_PAIRS.filter((p) => p.recipe === "calendar").map((p) => `${p.fg} on ${p.bg}`),
    ).toEqual([
      "calendar.day-hover-edge on calendar.bg",
      "calendar.day-hover-edge on calendar.day-hover-bg",
      "calendar.day-hover-edge on calendar.day-selected-bg",
    ]);
  });
});

describe("the menu listbox (ORV-204, menu-separator-1, menu-label-1, menu-disabled-pair-1)", () => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const body = (selector: string) =>
    [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) => (m[1] ?? "").trim() === selector)?.[2];

  it("puts the same space-inline-lg above and below the separator", () => {
    expect(body(".ds-menu__separator")).toContain("margin-block: var(--ds-space-inline-lg);");
  });

  it("pads a group heading by space-inline-sm above and below", () => {
    expect(body(".ds-menu__label")).toContain("padding-block: var(--ds-space-inline-sm);");
  });

  it("lists the disabled option against the menu ground at the UI floor of 3", () => {
    expect(RECIPE_PAIRS.filter((p) => p.recipe === "menu" && p.slot === "disabled option")).toEqual(
      [
        {
          recipe: "menu",
          slot: "disabled option",
          fg: "menu.option.fg-disabled",
          bg: "menu.bg",
          floor: 3,
        },
      ],
    );
  });
});

describe("the separator recipe (ORV-230, sep-look-1)", () => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map((m) => ({
      selector: (m[1] ?? "").trim().replace(/\s+/g, " "),
      body: (m[2] ?? "").trim().replace(/\s+/g, " "),
    }))
    .filter((r) => r.selector.includes(".ds-separator"));
  const body = (selector: string) => rules.find((r) => r.selector === selector)?.body;

  it("draws the horizontal line as a 1 px block-start border at the parent's width", () => {
    expect(body('.ds-separator[data-orientation="horizontal"]')).toBe(
      "inline-size: 100%; block-size: 0; border-block-start: 1px solid var(--cmp-separator-line);",
    );
  });

  it("draws the vertical line as a 1 px inline-start border, stretched and at least 1lh tall", () => {
    expect(body('.ds-separator[data-orientation="vertical"]')).toBe(
      "align-self: stretch; inline-size: 0; min-block-size: 1lh; border-inline-start: 1px solid var(--cmp-separator-line);",
    );
  });

  it("never shrinks", () => {
    expect(body(".ds-separator")).toBe("flex: none;");
  });

  it("paints no background and sets no margin, so forced colours draw one line and the space is the caller's", () => {
    expect(rules).toHaveLength(3);
    for (const rule of rules) {
      expect(rule.body, rule.selector).not.toMatch(/\bbackground|\bmargin|\boutline|box-shadow/);
    }
  });

  it("reads its ink from the fill tone surface.sunken through the one token separator.line (ORV-322, uil-edge-1 exception 6)", () => {
    const source = JSON.parse(
      readFileSync(path.join(here, "../tokens/source/component.json"), "utf8"),
    ) as { separator: Record<string, { $value?: string }> };
    const names = Object.keys(source.separator).filter((key) => !key.startsWith("$"));
    expect(names).toEqual(["line"]);
    expect(source.separator["line"]?.$value).toBe("{surface.sunken}");
  });

  it("lists no contrast pair: the line is decoration and the role speaks", () => {
    expect(RECIPE_PAIRS.filter((p) => p.recipe === "separator")).toEqual([]);
  });
});

describe("the section header recipe (ORV-251, section-header-1, header-type-1, header-stack-1)", () => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
  const rule = (selector: string) =>
    bare.match(
      new RegExp(`(?:^|[}\\s])${selector.replace(/[.[\]()]/g, "\\$&")} \\{([^{}]*)\\}`),
    )?.[1];

  it("names itself in the three selectors it shares with the page header", () => {
    expect(bare).toContain(".ds-page-header__row, .ds-section-header__row {");
    expect(bare).toContain(".ds-page-header__description, .ds-section-header__description {");
    expect(bare).toContain(".ds-page-header__actions, .ds-section-header__actions {");
  });

  it("keeps the title block at size.panel.min, and nothing else as its basis", () => {
    expect(rule(".ds-section-header__text")).toContain("flex: 1 1 var(--ds-size-panel-min);");
  });

  it("puts the 479 px query after every rule of its block, so flex: none beats the basis", () => {
    const query = bare.indexOf("@container ds-section-header (max-width: 479px)");
    expect(query).toBeGreaterThan(-1);
    const end = bare.indexOf("} }", query) + 3;
    expect(bare.slice(query, end)).toContain(
      ".ds-section-header__text { flex: none; inline-size: 100%; }",
    );
    // Nothing of the part comes after the query: a later rule would win at 479 and below.
    expect(bare.slice(end)).not.toContain("ds-section-header");
  });

  it("draws the one 1 px edge only under data-divider, 16 under the last line", () => {
    expect(rule(".ds-section-header[data-divider]")).toBe(
      " padding-block-end: var(--ds-space-stack-md); border-block-end: 1px solid var(--ds-surface-sunken); ",
    );
    expect(rule(".ds-section-header")).not.toMatch(/border|padding/);
  });

  it("lists the title and the description on the canvas at the text floor", () => {
    const pairs = RECIPE_PAIRS.filter((p) => p.recipe === "section-header");
    expect(pairs.map((p) => [p.slot, p.fg, p.bg, p.floor])).toEqual([
      ["title", "ds:text.primary", "ds:surface.canvas", 4.5],
      ["description", "ds:text.secondary", "ds:surface.canvas", 4.5],
    ]);
  });
});

/**
 * ORV-322 tech notes section 8. Six lines of `recipes.css` read a neutral border name directly and
 * change name only: three to the fill tone `surface.sunken` (the present board's hairline and dot
 * grid, and the section header's divider, which "the section header recipe" below holds) and three
 * to the light hairline `border.control-hover` (the stage's page bounds on the frame and on its line
 * colour, ORV-322 comment 10939, and the evidence quote's start line). The stage's matte ring keeps
 * `surface.sunken`. Three lines stay on `border.subtle` and so draw nothing in the Studio sets: the
 * node source chip, the present-board node and the present port label. The list is closed: a
 * fourth reader fails.
 */
describe("the recipe lines of ORV-322 section 8", () => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: (m[1] ?? "").trim().replace(/\s+/g, " "),
    body: (m[2] ?? "").replace(/\s+/g, " ").trim(),
  }));
  const bodies = (selector: string) =>
    rules
      .filter((r) => r.selector === selector)
      .map((r) => r.body)
      .join(" ");

  it("draws the stage's page bounds in the light hairline, on the frame and on its line colour", () => {
    expect(bodies("[data-stage] [data-art-frame]::after")).toContain(
      "border: 1px solid var(--ds-border-control-hover);",
    );
    expect(bodies("[data-stage] [data-art-frame]")).toContain(
      "--_page-line-colour: var(--ds-border-control-hover);",
    );
  });

  it("keeps the stage's matte ring in the stage's own fill", () => {
    expect(bodies("[data-stage] [data-art-frame]")).toContain(
      "--_page-matte: var(--ds-surface-sunken);",
    );
  });

  it("draws the present board's hairline and dot grid in the fill tone", () => {
    const board = bodies('.ds-board[data-variant="present"]');
    expect(board).toContain("border: 1px solid var(--ds-surface-sunken);");
    expect(board).toContain("--xy-background-pattern-color: var(--ds-surface-sunken);");
  });

  it("draws the quote's start line in the light hairline", () => {
    expect(bodies(".ds-evidence-quote__text")).toContain(
      "border-inline-start: 2px solid var(--ds-border-control-hover);",
    );
  });

  it("leaves exactly three rules on border.subtle: the source chip, the present node and the port label", () => {
    expect(
      rules.filter((r) => r.body.includes("var(--ds-border-subtle)")).map((r) => r.selector),
    ).toEqual([
      ".ds-node__source",
      ':where(.ds-board[data-variant="present"]) .ds-node',
      '.ds-board[data-variant="present"] .ds-port__label',
    ]);
  });

  it("reads no other neutral border name directly: border.control, border.card and border.disabled", () => {
    expect(css).not.toMatch(/var\(--ds-border-(?:control|card|disabled)\)/);
  });
});

describe("the radio focus line (ORV-221, control-tokens-1, control-pairs-1, radio-api-1)", () => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const body = (selector: string) =>
    [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .find((m) => (m[1] ?? "").trim().replace(/\s+/g, " ") === selector)?.[2]
      ?.replace(/\s+/g, " ")
      .trim();

  it("lists the inner line of a focused checked radio on the checked ground at the UI floor", () => {
    const pairs = RECIPE_PAIRS.filter((p) => p.recipe === "radio" && p.slot.endsWith("on checked"));
    expect(pairs.map((p) => [p.slot, p.fg, p.bg, p.floor])).toEqual([
      ["focus line on checked", "ds:focus.ring", "radio.bg-checked", 3],
      ["error line on checked", "radio.border-error", "radio.bg-checked", 3],
    ]);
  });

  it("adds the inner line to a checked radio in focus.ring, and in the error colour when invalid", () => {
    expect(body('.ds-radio__control[data-state="checked"]:focus-visible')).toBe(
      "--_inner: inset 0 0 0 1px var(--ds-focus-ring); box-shadow: var(--_inner), var(--_focus-shadow-border);",
    );
    expect(
      body(
        '.ds-radio-group[aria-invalid="true"] .ds-radio__control[data-state="checked"]:focus-visible',
      ),
    ).toBe("--_inner: inset 0 0 0 1px var(--cmp-radio-border-error);");
  });

  it("draws no focus on the group root", () => {
    expect(body(".ds-radio-group:focus-visible")).toBe(
      "outline: none; box-shadow: var(--_focus-shadow-none);",
    );
  });
});

describe("the switch recipe (ORV-249, control-pairs-1, switch-size-1, control-tokens-1)", () => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: (m[1] ?? "").trim().replace(/\s+/g, " "),
    body: (m[2] ?? "").replace(/\s+/g, " ").trim(),
  }));
  const body = (selector: string) => rules.find((r) => r.selector === selector)?.body;
  const mine = rules.filter((r) => r.selector.includes(".ds-switch"));

  it("lists the switch pairs of control-pairs-1, each at the UI floor, less the off track's three (ADR 0024)", () => {
    const pairs = RECIPE_PAIRS.filter((p) => p.recipe === "switch");
    expect(
      BOUNDARY_RECIPE_PAIRS.filter((p) => p.recipe === "switch").map((p) => [p.fg, p.bg]),
    ).toEqual([
      ["switch.track", "ds:surface.canvas"],
      ["switch.track", "ds:surface.card"],
      ["switch.thumb", "switch.track"],
    ]);
    expect(pairs.map((p) => [p.fg, p.bg])).toEqual([
      ["switch.track-on", "ds:surface.canvas"],
      ["switch.track-on", "ds:surface.card"],
      ["switch.thumb", "switch.track-hover"],
      ["switch.thumb", "switch.track-press"],
      ["switch.thumb-on", "switch.track-on"],
      ["switch.thumb-on", "switch.track-press"],
      ["switch.edge-error", "ds:surface.canvas"],
      ["switch.edge-error", "ds:surface.card"],
      ["switch.thumb-disabled", "switch.track-disabled"],
      ["switch.ring", "switch.thumb"],
      ["switch.ring", "switch.thumb-on"],
    ]);
    expect(pairs.every((p) => p.floor === 3)).toBe(true);
  });

  it("draws an on track's focus in the fill form and an off track's in the border form", () => {
    expect(body(".ds-switch__track:focus-visible")).toContain(
      "box-shadow: var(--_focus-shadow-border);",
    );
    expect(body('.ds-switch__track[data-state="checked"]:focus-visible')).toBe(
      "box-shadow: var(--_focus-shadow-fill);",
    );
  });

  it("keeps the error edge through focus", () => {
    expect(body('.ds-switch__track[aria-invalid="true"]:focus-visible')).toBe(
      "border-color: var(--cmp-switch-edge-error);",
    );
  });

  it("lets a press win over hover: the :active selector carries [data-state]", () => {
    expect(
      body('.ds-switch__track[data-state]:active:not([data-disabled]):not([aria-busy="true"])'),
    ).toBe("background: var(--cmp-switch-track-press);");
  });

  it("turns hover off while saving or disabled, and on an invalid or focused on track", () => {
    const hover = rules.filter(
      (r) => r.selector.includes(":hover") && r.selector.includes(".ds-switch__track"),
    );
    expect(hover).toHaveLength(2);
    for (const r of hover) {
      expect(r.selector).toContain(":not([data-disabled])");
      expect(r.selector).toContain(':not([aria-busy="true"])');
    }
    // Prettier wraps the long selector inside :not( ), so the spaces it adds are dropped first.
    expect(
      hover
        .find((r) => r.selector.includes('"checked"'))
        ?.selector.replace(/\( /g, "(")
        .replace(/ \)/g, ")"),
    ).toContain(':not([aria-invalid="true"]):not(:focus-visible)');
  });

  it("reads a concentric thumb radius: the track's radius less the inset", () => {
    expect(body(".ds-switch__thumb")).toContain(
      "--_thumb-radius: calc(var(--cmp-switch-radius) - var(--_inset)); border-radius: var(--_thumb-radius);",
    );
  });

  it("sets the sizes from the tokens: the track is the height plus the thumb, the thumb travels its width", () => {
    expect(body(".ds-switch")).toContain("--_h: var(--cmp-switch-height);");
    expect(body(".ds-switch")).toContain("--_t: var(--cmp-switch-thumb-size);");
    expect(body('.ds-switch[data-size="sm"]')).toBe(
      "--_h: var(--cmp-switch-height-sm); --_t: var(--cmp-switch-thumb-size-sm);",
    );
    expect(body(".ds-switch__track")).toContain("inline-size: calc(var(--_h) + var(--_t));");
    expect(body('.ds-switch__track[data-state="checked"] .ds-switch__thumb')).toContain(
      "transform: translateX(var(--_t));",
    );
  });

  it("sizes the saving ring as the thumb less space.inline.sm, with no ring-size token", () => {
    expect(body(".ds-switch__thumb > .ds-spinner__ring")).toBe(
      "inline-size: calc(var(--_t) - var(--ds-space-inline-sm)); block-size: calc(var(--_t) - var(--ds-space-inline-sm));",
    );
  });

  it("reads disabled from tokens, never from opacity", () => {
    expect(mine.filter((r) => /\bopacity\b/.test(r.body))).toEqual([]);
    expect(body(".ds-switch__track[data-disabled]")).toContain(
      "background: var(--cmp-switch-track-disabled);",
    );
  });

  it("draws both the track and the thumb in forced colours through a transparent outline", () => {
    expect(body(".ds-switch__track")).toContain("outline: 1px solid transparent;");
    expect(body(".ds-switch__thumb")).toContain("outline: 1px solid transparent;");
  });

  it("drops the thumb's slide under reduced motion and names no spin rule", () => {
    const block =
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.ds-switch__track,\s*\.ds-switch__thumb \{([^}]*)\}/.exec(
        bare,
      );
    expect(block?.[1]?.replace(/\s+/g, " ").trim()).toBe("transition: none;");
    expect(mine.filter((r) => /\.ds-spin/.test(r.selector) && /animation/.test(r.body))).toEqual(
      [],
    );
  });

  it("lays the horizontal Field out in two columns with the control on row 1 and the error across both", () => {
    expect(body('.ds-field[data-orientation="horizontal"]')).toContain(
      "grid-template-columns: minmax(0, 1fr) auto;",
    );
    expect(
      body(
        '.ds-field[data-orientation="horizontal"] > :not(.ds-field__label, .ds-field__description, .ds-field__error)',
      ),
    ).toBe("grid-column: 2; grid-row: 1;");
    expect(body('.ds-field[data-orientation="horizontal"] > .ds-field__error')).toBe(
      "grid-column: 1 / -1;",
    );
  });
});

describe("the file upload recipe (ORV-227)", () => {
  const mine = RECIPE_PAIRS.filter((p) => p.recipe === "file-upload").map((p) => [
    p.fg,
    p.bg,
    p.floor,
  ]);

  it("lists the invalid edge on the canvas and a card at 3, the words at 4.5, and the zone edge as a boundary pair", () => {
    expect(
      BOUNDARY_RECIPE_PAIRS.filter((p) => p.recipe === "file-upload").map((p) => [p.fg, p.bg]),
    ).toEqual([
      ["file-upload.zone-border", "ds:surface.canvas"],
      ["file-upload.zone-border", "ds:surface.card"],
    ]);
    expect(mine).toEqual([
      ["file-upload.zone-border-invalid", "ds:surface.canvas", 3],
      ["file-upload.zone-border-invalid", "ds:surface.card", 3],
      ["progress.done", "ds:surface.canvas", 4.5],
      ["progress.failed", "ds:surface.canvas", 4.5],
      ["field.description", "ds:surface.card", 4.5],
    ]);
  });

  it("leaves the disabled edge and the row hairline out of the list, as pairs.ts says", () => {
    const listed = RECIPE_PAIRS.flatMap((p) => [p.fg, p.bg]);
    expect(listed).not.toContain("file-upload.zone-border-disabled");
    expect(listed).not.toContain("file-upload.item-border");
  });

  it("reads each of its component tokens in the recipe", () => {
    const names = [...generated.matchAll(/^\s*(--cmp-file-upload-[a-z-]+):/gm)].map((m) => m[1]);
    expect(names.sort()).toEqual(
      [
        "--cmp-file-upload-gap",
        "--cmp-file-upload-item-border",
        "--cmp-file-upload-padding",
        "--cmp-file-upload-radius",
        "--cmp-file-upload-zone-border",
        "--cmp-file-upload-zone-border-disabled",
        "--cmp-file-upload-zone-border-invalid",
      ].sort(),
    );
    for (const name of names) expect(css, name).toContain(`var(${name})`);
  });
});

describe("the alert recipe (ORV-222, alert-look-1)", () => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: (m[1] ?? "").trim().replace(/\s+/g, " "),
    body: (m[2] ?? "").trim(),
  }));
  const alert = rules.filter((r) => r.selector.startsWith(".ds-alert"));
  const body = (selector: string) => alert.find((r) => r.selector === selector)?.body ?? "";

  it("lists the title and description at the text floor and the danger edge at the UI floor, on alert.bg", () => {
    const pairs = RECIPE_PAIRS.filter((p) => p.recipe === "alert").map((p) => [
      p.slot,
      p.fg,
      p.bg,
      p.floor,
    ]);
    expect(pairs).toEqual([
      ["title", "alert.title", "alert.bg", 4.5],
      ["description", "alert.description", "alert.bg", 4.5],
      ["danger edge", "alert.danger-edge", "alert.bg", 3],
    ]);
  });

  it("does not list the success, warning and info edges: they are decoration", () => {
    const listed = RECIPE_PAIRS.filter((p) => p.recipe === "alert").map((p) => p.fg);
    for (const kind of ["success", "warning", "info"]) {
      expect(listed, `alert.${kind}-edge`).not.toContain(`alert.${kind}-edge`);
    }
  });

  it("draws one 1 px edge per kind from its own token", () => {
    expect(body(".ds-alert")).toContain("border: 1px solid transparent;");
    for (const kind of ["success", "warning", "danger", "info"]) {
      expect(body(`.ds-alert[data-variant="${kind}"]`)).toBe(
        `border-color: var(--cmp-alert-${kind}-edge);`,
      );
    }
  });

  it("is a block at its parent's width, with no shadow, animation or transition", () => {
    expect(body(".ds-alert")).toContain("inline-size: 100%;");
    for (const rule of alert) {
      expect(rule.body, rule.selector).not.toMatch(/animation|transition|box-shadow/);
    }
  });

  it("wraps the title and description by overflow-wrap anywhere and never clips them", () => {
    expect(body(".ds-alert__title, .ds-alert__description")).toContain("overflow-wrap: anywhere;");
    for (const rule of alert) {
      expect(rule.body, rule.selector).not.toMatch(
        /line-clamp|text-overflow|overflow:|overflow-[xy]:/,
      );
    }
  });
});

describe("the nav item and the current crumb (ORV-252, rows 39 and 78)", () => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: (m[1] ?? "").trim().replace(/\s+/g, " "),
    body: (m[2] ?? "").trim(),
  }));
  const pairsOf = (recipe: string) =>
    RECIPE_PAIRS.filter((p) => p.recipe === recipe).map((p) => [p.slot, p.fg, p.bg, p.floor]);

  it("holds the current crumb on the neutral ink, not on the selection ink", () => {
    expect(pairsOf("breadcrumb").filter(([slot]) => String(slot).startsWith("current"))).toEqual([
      ["current on canvas", "ds:text.primary", "ds:surface.canvas", 4.5],
      ["current on card", "ds:text.primary", "ds:surface.card", 4.5],
    ]);
  });

  it("paints .ds-breadcrumb__page from text.primary and no nav item token", () => {
    const body = rules.find((r) => r.selector === ".ds-breadcrumb__page")?.body ?? "";
    expect(body).toContain("color: var(--ds-text-primary);");
    expect(body).not.toContain("--cmp-nav-item-fg-active");
  });

  it("leaves ds-nav-item as the only recipe that reads the selection fill and ink", () => {
    const readers = rules
      .filter((r) => /--cmp-nav-item-(?:fg|bg)-active|--cmp-nav-item-bead:?(?!-)/.test(r.body))
      .map((r) => r.selector);
    // The marked row under the pointer takes the link hover ink (C11), which is a nav item token too.
    expect(readers).toEqual([
      ".ds-nav-item[aria-current]",
      ".ds-nav-item[aria-current]:hover",
      ".ds-nav-item__bead",
    ]);
  });

  it("lists the ten pairs of the contract row, in order (C11 re-points one and adds one)", () => {
    expect([...pairsOf("nav-item"), ...pairsOf("top-nav")]).toEqual([
      ["rest on canvas", "nav-item.fg", "ds:surface.canvas", 4.5],
      ["rest on drawer", "nav-item.fg", "side-sheet.bg", 4.5],
      ["hover", "nav-item.fg-hover", "nav-item.bg-hover", 4.5],
      ["current", "nav-item.fg-active", "nav-item.bg-active", 4.5],
      ["bead", "nav-item.bead", "nav-item.bg-active", 3],
      ["active ink on canvas", "nav-item.fg-active", "ds:surface.canvas", 4.5],
      ["active ink on drawer", "nav-item.fg-active", "side-sheet.bg", 4.5],
      ["active ink on hover", "nav-item.fg-active-hover", "nav-item.bg-hover", 4.5],
      ["current on hover", "nav-item.fg-active-hover", "nav-item.bg-active", 4.5],
      ["skip link", "ds:text.primary", "ds:surface.card", 4.5],
    ]);
  });
});

describe("the board's plate under the wait (ORV-250, D17 to D19)", () => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: (m[1] ?? "").trim().replace(/\s+/g, " "),
    body: (m[2] ?? "").trim().replace(/\s+/g, " "),
  }));
  const plate = rules.filter((r) => r.selector === ".ds-board__overlay > .ds-loading-state");

  it("gives the form the status pill's solid ground, line, radius and shadow (D17, D18)", () => {
    expect(plate).toHaveLength(1);
    expect(plate[0]?.body).toBe(
      "padding-block: var(--ds-space-inset-md); padding-inline: var(--ds-space-inset-lg); border: 1px solid var(--cmp-toolbar-border); border-radius: var(--cmp-toolbar-radius); background: var(--cmp-toolbar-bg); box-shadow: var(--cmp-toolbar-shadow);",
    );
  });

  it("is on whenever the board's overlay holds the form, with no condition on nodes (D19)", () => {
    const selectors = rules.map((r) => r.selector).filter((s) => s.includes(".ds-loading-state"));
    expect(selectors.filter((s) => s.includes(".ds-board__overlay"))).toEqual([
      ".ds-board__overlay > .ds-loading-state",
    ]);
    expect(css).not.toMatch(/:has\([^)]*react-flow__node/);
  });

  it("lists the ring and the words on the plate's ground at the text floor", () => {
    expect(
      RECIPE_PAIRS.filter(
        (p) => p.recipe === "spinner" && p.slot === "ring and label on the board's plate",
      ),
    ).toEqual([
      {
        recipe: "spinner",
        slot: "ring and label on the board's plate",
        fg: "spinner.fg",
        bg: "toolbar.bg",
        floor: 4.5,
      },
    ]);
  });

  it("keeps the pair of the board's own ground, which load-live-1 names", () => {
    expect(
      RECIPE_PAIRS.some(
        (p) =>
          p.recipe === "spinner" && p.slot === "ring and label on board" && p.bg === "board.bg",
      ),
    ).toBe(true);
  });
});

describe("recipe contrast pairs", () => {
  for (const { id, set } of CONTRAST_SETS) {
    for (const mode of MODES) {
      for (const pair of RECIPE_PAIRS) {
        it(`${pair.recipe} ${pair.slot}: ${pair.fg} on ${pair.bg} ≥ ${pair.floor} under ${id} in ${mode}`, () => {
          const fg = hexOf(set, pair.fg, mode);
          const bg = hexOf(set, pair.bg, mode);
          const ratio = contrastRatio(fg, bg);
          expect(ratio, `${fg} on ${bg}`).not.toBeNull();
          expect(ratio ?? 0, `${fg} on ${bg} = ${ratio}`).toBeGreaterThanOrEqual(pair.floor);
        });
      }
    }
  }

  it("counts 336 floored pairs: 210 at the text floor and 126 at 3", () => {
    expect(RECIPE_PAIRS).toHaveLength(336);
    expect(RECIPE_PAIRS.filter((p) => p.floor === 4.5)).toHaveLength(210);
    expect(RECIPE_PAIRS.filter((p) => p.floor === 3)).toHaveLength(126);
  });

  it("lists the disabled tag's label on its ground at the UI floor (C14)", () => {
    expect(RECIPE_PAIRS.filter((p) => p.recipe === "tag" && p.slot === "disabled")).toEqual([
      {
        recipe: "tag",
        slot: "disabled",
        fg: "tag.fg-disabled",
        bg: "tag.bg-disabled",
        floor: 3,
      },
    ]);
  });
});

/**
 * ADR 0024 decision 1 and 5, `uil-contrast-1`, tech notes section 13.3. The 26 relaxed recipe slots
 * are one closed list in the order of the table. The guard blocks a foreground whose reference
 * chain passes through ten families; it reads the name of the pair's own foreground and every
 * semantic name on its chain, so a family is caught as a `ds:` path and as a component token.
 */
const BOUNDARY_SLOTS: readonly (readonly [string, string, string, string])[] = [
  ["button", "secondary fill on card", "button.secondary.bg", "ds:surface.card"],
  ["control", "fill on card", "input.bg", "ds:surface.card"],
  ["control", "fill on canvas", "input.bg", "ds:surface.canvas"],
  ["control", "edge hover", "input.border-hover", "input.bg"],
  ["popover", "control in popover", "input.bg", "popover.bg"],
  ["dialog", "control in dialog", "input.bg", "dialog.bg"],
  ["checkbox", "fill on card", "checkbox.bg", "ds:surface.card"],
  ["checkbox", "fill on canvas", "checkbox.bg", "ds:surface.canvas"],
  ["radio", "fill on card", "radio.bg", "ds:surface.card"],
  ["radio", "fill on canvas", "radio.bg", "ds:surface.canvas"],
  ["switch", "track on canvas", "switch.track", "ds:surface.canvas"],
  ["switch", "track on card", "switch.track", "ds:surface.card"],
  ["switch", "thumb", "switch.thumb", "switch.track"],
  ["card", "hover edge", "card.border-hover", "card.bg"],
  ["table", "checkbox fill on hover row", "checkbox.bg", "table.row-hover"],
  ["table", "checkbox fill on selected row", "checkbox.bg", "table.row-selected"],
  ["slider", "track", "slider.track", "ds:surface.card"],
  ["shelf", "tile fill", "shelf.tile-bg", "shelf.bg"],
  ["tag", "hover edge", "tag.border-hover", "ds:surface.card"],
  ["chat", "composer fill", "input.bg", "chat.bg"],
  ["file-upload", "zone edge", "file-upload.zone-border", "ds:surface.canvas"],
  ["file-upload", "zone edge on card", "file-upload.zone-border", "ds:surface.card"],
  ["node", "empty frame", "node.border-empty", "board.bg"],
  ["calendar", "hover edge", "calendar.day-hover-edge", "calendar.bg"],
  ["calendar", "hover edge on hover", "calendar.day-hover-edge", "calendar.day-hover-bg"],
  ["calendar", "hover edge on selected", "calendar.day-hover-edge", "calendar.day-selected-bg"],
];

/** The families a relaxed foreground may never pass through: ADR 0024 decision 5. */
const KEPT_FAMILIES = [
  /^focus\./,
  /^border\.error$/,
  /^selection\./,
  /^feedback\./,
  /^action\./,
  /^brand\./,
  /^status\./,
  /^port\./,
  /^edge\./,
  /^canvas\.selection$/,
];

type Pair = Pick<RecipePair, "recipe" | "slot" | "fg">;

/** Every name a pair's foreground reads: its own `ds:` path and each semantic token on its chain. */
function foregroundNames(
  set: (typeof CONTRAST_SETS)[number]["set"],
  ref: string,
  mode: Mode,
): string[] {
  if (ref.startsWith("ds:")) return [ref.slice(3)];
  const token = set.get("component", ref);
  if (!token) throw new Error(`${ref}: no component token`);
  return set
    .resolve(token, mode)
    .chain.filter((link) => link.startsWith("semantic:"))
    .map((link) => link.slice("semantic:".length));
}

/** The pairs whose foreground passes through a kept family, as `recipe | slot: name`. */
function keptFamilyFindings(pairs: readonly Pair[]): string[] {
  const out: string[] = [];
  for (const { set } of CONTRAST_SETS) {
    for (const mode of MODES) {
      for (const pair of pairs) {
        for (const name of foregroundNames(set, pair.fg, mode)) {
          if (KEPT_FAMILIES.some((family) => family.test(name)))
            out.push(`${pair.recipe} | ${pair.slot}: ${name}`);
        }
      }
    }
  }
  return [...new Set(out)];
}

describe("the recipe boundary pairs (ADR 0024, ORV-322)", () => {
  it("is the 26 slots of tech notes 13.3, in order, each with no floor", () => {
    expect(BOUNDARY_RECIPE_PAIRS).toHaveLength(26);
    expect(BOUNDARY_RECIPE_PAIRS.map((p) => [p.recipe, p.slot, p.fg, p.bg])).toEqual(
      BOUNDARY_SLOTS,
    );
    for (const pair of BOUNDARY_RECIPE_PAIRS) expect(pair).not.toHaveProperty("floor");
  });

  it("shares no slot with the floored list, so no pair is counted twice", () => {
    const floored = new Set(RECIPE_PAIRS.map((p) => `${p.recipe} | ${p.slot}`));
    for (const pair of BOUNDARY_RECIPE_PAIRS) {
      expect(floored.has(`${pair.recipe} | ${pair.slot}`), `${pair.recipe} | ${pair.slot}`).toBe(
        false,
      );
    }
  });

  it("holds no foreground that passes through a kept family, under any set in either mode", () => {
    expect(keptFamilyFindings(BOUNDARY_RECIPE_PAIRS)).toEqual([]);
  });

  it("tripwire: moving a kept pair into the list fails, one sample per family and per route", () => {
    // The route through a component token: the control's focus edge reads focus.ring, its error edge border.error.
    expect(
      keptFamilyFindings([{ recipe: "control", slot: "edge focus", fg: "input.border-focus" }]),
    ).toEqual(["control | edge focus: focus.ring"]);
    expect(
      keptFamilyFindings([{ recipe: "control", slot: "edge error", fg: "input.border-error" }]),
    ).toEqual(["control | edge error: border.error"]);
    // The route through a semantic path named in the pair, one sample for each of the ten families.
    const samples = [
      "focus.ring",
      "border.error",
      "selection.fg",
      "feedback.danger.fg",
      "action.primary",
      "brand.signature",
      "status.running",
      "port.text",
      "edge.stroke",
      "canvas.selection",
    ];
    for (const name of samples) {
      expect(
        keptFamilyFindings([{ recipe: "sample", slot: name, fg: `ds:${name}` }]),
        name,
      ).toEqual([`sample | ${name}: ${name}`]);
    }
    // A relaxed name is not a kept family.
    expect(
      keptFamilyFindings([
        { recipe: "sample", slot: "hairline", fg: "ds:border.control-hover" },
        { recipe: "sample", slot: "fill", fg: "ds:surface.sunken" },
      ]),
    ).toEqual([]);
  });

  for (const { id, set } of CONTRAST_SETS) {
    for (const mode of MODES) {
      it(`resolves every boundary pair to a colour under ${id} in ${mode}, so its ratio can be printed`, () => {
        for (const pair of BOUNDARY_RECIPE_PAIRS) {
          const fg = hexOf(set, pair.fg, mode);
          const bg = hexOf(set, pair.bg, mode);
          expect(
            contrastRatio(fg, bg),
            `${pair.recipe} | ${pair.slot}: ${fg} on ${bg}`,
          ).not.toBeNull();
        }
      });
    }
  }
});

describe("the placeholder of a disabled field (ORV-322 rework, R1-A.3, uil-disabled-1)", () => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: (m[1] ?? "").trim().replace(/\s+/g, " "),
    body: (m[2] ?? "").replace(/\s+/g, " ").trim(),
  }));

  it("has one rule: the three placeholders of a disabled field read the disabled label token", () => {
    const hits = rules.filter(
      (r) => r.selector.includes("::placeholder") && r.body.includes("fg-disabled"),
    );
    expect(hits).toHaveLength(1);
    expect(hits[0]?.selector.split(",").map((s) => s.trim())).toEqual([
      ".ds-control:disabled::placeholder",
      ".ds-control[data-disabled] [data-placeholder]",
      ".ds-input-group[data-disabled] .ds-input-group__input::placeholder",
    ]);
    expect(hits[0]?.body).toBe("color: var(--cmp-input-fg-disabled);");
  });

  it("sits after the disabled control block, so it wins at equal weight", () => {
    const at = (needle: string) => bare.indexOf(needle);
    expect(at(".ds-control:disabled::placeholder")).toBeGreaterThan(at(".ds-control:disabled,"));
    expect(at(".ds-control:disabled::placeholder")).toBeGreaterThan(at(".ds-control::placeholder"));
  });

  it("lists no new pair: the disabled text pair already holds the label on the rest fill", () => {
    expect(
      RECIPE_PAIRS.filter((p) => p.recipe === "control" && p.slot === "disabled text").map((p) => [
        p.fg,
        p.bg,
        p.floor,
      ]),
    ).toEqual([["input.fg-disabled", "input.bg-disabled", 3]]);
  });
});

/**
 * ORV-322 round 2, tech notes section 35. The three tests below read `recipes.css` with comments
 * stripped and take the CSS text (and, for the edge test, the token sets) as arguments, so a
 * tripwire can pass a sample or a copied set.
 */
interface Rule {
  /** Normalised: whitespace collapsed, no space inside parentheses. */
  selector: string;
  body: string;
  /** The enclosing at-rule headers, outermost first. */
  context: string[];
}

/** Every style rule of a source, in order, with the at-rules that enclose it. Keyframes are left out. */
function parseRules(source: string): Rule[] {
  const bare = source.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: Rule[] = [];
  const stack: { header: string; body: string; nested: boolean }[] = [];
  let buf = "";
  for (const ch of bare) {
    if (ch === "{") {
      const header = buf.replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")").trim();
      const top = stack.at(-1);
      if (top) top.nested = true;
      stack.push({ header, body: "", nested: false });
      buf = "";
    } else if (ch === "}") {
      const top = stack.pop();
      if (!top) continue;
      top.body += buf;
      buf = "";
      const context = stack.map((f) => f.header);
      if (
        !top.nested &&
        !top.header.startsWith("@") &&
        !context.some((c) => c.startsWith("@keyframes"))
      )
        out.push({ selector: top.header, body: top.body.trim(), context });
    } else buf += ch;
  }
  return out;
}

const rules = parseRules(css);

/** The comma-separated selectors of a rule's list. */
const parts = (selector: string) =>
  selector
    .split(/,(?![^(]*\))/)
    .map((p) => p.trim())
    .filter(Boolean);

/** The value of a declaration in a rule body, or undefined. */
const decl = (body: string, prop: string): string | undefined =>
  new RegExp(`(?:^|[;\\s])${prop}\\s*:\\s*([^;]+);`)
    .exec(body)?.[1]
    ?.replace(/\s+/g, " ")
    .replace(/\( /g, "(")
    .replace(/ \)/g, ")")
    .trim();

/**
 * The edge test (spec row 15, `uil-edge-1`). Forms scanned, a closed list: the properties `border`,
 * `border-top`, `border-right`, `border-bottom`, `border-left`, `border-block`, `border-inline`,
 * `border-block-start`, `border-block-end`, `border-inline-start`, `border-inline-end`, each of those
 * with `-color`, `outline` and `outline-color`, and a `box-shadow` that holds `inset`. In each
 * value: every `var(--cmp-*)`, every `var(--ds-*)` and the keyword `currentColor`.
 *
 * A new line in a neutral colour fails unless it is none in every Studio set or the spec's
 * `uil-edge-1` names it: add it to the spec first, then to `EDGE_EXCEPTIONS`.
 */
const EDGE_PROPERTY =
  /^(?:border(?:-(?:top|right|bottom|left|block|inline|block-start|block-end|inline-start|inline-end))?(?:-color)?|outline(?:-color)?|box-shadow)$/;

/** The neutral names, a closed list (the spec's definition of a neutral line). */
const NEUTRAL_NAMES: readonly string[] = [
  "border.subtle",
  "border.card",
  "border.control",
  "border.control-hover",
  "border.strong",
  "border.disabled",
  "surface.sunken",
];

interface EdgeException {
  /** The number in the spec's list, or "none": a rest edge read directly that is none in every Studio set. */
  exception: number | "none";
  selector: string;
  /** The component token path, or the `--ds-*` name for a direct read. */
  name: string;
}

/** 37 entries after round 2: exceptions 8 and 19 have ended, 18 stays until round 3. */
const EDGE_EXCEPTIONS: readonly EdgeException[] = [
  { exception: 4, selector: ".ds-toast", name: "toast.neutral-edge" },
  {
    exception: 6,
    selector: '.ds-separator[data-orientation="horizontal"]',
    name: "separator.line",
  },
  { exception: 6, selector: '.ds-separator[data-orientation="vertical"]', name: "separator.line" },
  { exception: 6, selector: ".ds-section-header[data-divider]", name: "--ds-surface-sunken" },
  { exception: 7, selector: ".ds-card", name: "card.border" },
  { exception: 7, selector: ".ds-table__frame", name: "table.border" },
  { exception: 7, selector: ".ds-node", name: "node.border" },
  { exception: 7, selector: ".ds-chat", name: "chat.border" },
  { exception: 7, selector: ".ds-inspector", name: "inspector.border" },
  {
    exception: 9,
    selector: '.ds-button[data-variant="secondary"]:hover',
    name: "button.secondary.border-hover",
  },
  {
    exception: 9,
    selector:
      ".ds-control:hover:not(:disabled):not([data-disabled]):not([readonly]):not(:focus-visible):not(:focus-within)",
    name: "input.border-hover",
  },
  {
    exception: 9,
    selector: ".ds-input-group:hover:not([data-disabled])",
    name: "input.border-hover",
  },
  {
    exception: 9,
    selector: ".ds-checkbox:hover .ds-checkbox__box:not([data-disabled]):not(:focus-visible)",
    name: "checkbox.border-hover",
  },
  {
    exception: 9,
    selector:
      '.ds-radio-group:not([aria-invalid="true"]) .ds-radio:hover .ds-radio__control[data-state="unchecked"]:not([data-disabled]):not(:focus-visible)',
    name: "radio.border-hover",
  },
  {
    exception: 9,
    selector:
      '.ds-radio-group:not([aria-invalid="true"]) .ds-radio:hover .ds-radio__control[data-state="checked"]:not([data-disabled]):not(:focus-visible)',
    name: "radio.border-checked-hover",
  },
  {
    exception: 9,
    selector:
      '.ds-switch__track[data-state="checked"]:hover:not([data-disabled]):not([aria-busy="true"]):not([aria-invalid="true"]):not(:focus-visible)',
    name: "switch.edge-on-hover",
  },
  {
    exception: 9,
    selector: ".ds-card[data-interactive]:hover, .ds-card[data-interactive]:active",
    name: "card.border-hover",
  },
  { exception: 9, selector: ".ds-node:hover:not([data-readonly])", name: "node.border-hover" },
  {
    exception: 9,
    selector: ':where(.ds-board[data-variant="present"] .react-flow__node:hover) .ds-node',
    name: "node.border-hover",
  },
  {
    exception: 9,
    selector:
      ".ds-tag:has(> button.ds-tag__main):hover:not([data-selected]):not([data-disabled]):not(:has(> .ds-tag__main:focus-visible))",
    name: "tag.border-hover",
  },
  { exception: 9, selector: ".ds-chat__box:hover", name: "input.border-hover" },
  {
    exception: 9,
    selector:
      '.ds-calendar__day-button:hover:not(:disabled):not([aria-disabled="true"]):not(:focus-visible)',
    name: "calendar.day-hover-edge",
  },
  {
    exception: 9,
    selector:
      '.ds-calendar__day[data-selected] > .ds-calendar__day-button:hover:not(:disabled):not([aria-disabled="true"]):not(:focus-visible)',
    name: "calendar.day-hover-edge",
  },
  { exception: 10, selector: ".ds-file-upload__zone", name: "file-upload.zone-border" },
  { exception: 11, selector: '.ds-node[data-fill="empty"]', name: "node.border-empty" },
  { exception: 13, selector: ".ds-node__swatch", name: "node.swatch-border" },
  {
    exception: 14,
    selector: "[data-stage] [data-art-frame]::after",
    name: "--ds-border-control-hover",
  },
  { exception: 15, selector: '.ds-board[data-variant="present"]', name: "--ds-surface-sunken" },
  { exception: 16, selector: ".ds-direction__preview", name: "direction.preview-border" },
  { exception: 17, selector: ".ds-evidence-quote__text", name: "--ds-border-control-hover" },
  { exception: 18, selector: ".ds-table__td", name: "table.row-border" },
  { exception: 18, selector: ".ds-table__status", name: "table.row-border" },
  { exception: 18, selector: ".ds-table__row", name: "table.row-border" },
  { exception: 18, selector: ".ds-table__status", name: "table.row-border" },
  { exception: "none", selector: ".ds-node__source", name: "--ds-border-subtle" },
  {
    exception: "none",
    selector: ':where(.ds-board[data-variant="present"]) .ds-node',
    name: "--ds-border-subtle",
  },
  {
    exception: "none",
    selector: '.ds-board[data-variant="present"] .ds-port__label',
    name: "--ds-border-subtle",
  },
];

type TokenSets = readonly { id: string; set: (typeof CONTRAST_SETS)[number]["set"] }[];

function edgeFindings(
  source: string,
  sets: TokenSets,
  exceptions: readonly EdgeException[] = EDGE_EXCEPTIONS,
): string[] {
  const chainSet = sets[0]?.set;
  if (!chainSet) throw new Error("no token set");
  const byVar = new Map<string, { layer: "semantic" | "component"; path: string }>();
  for (const t of chainSet.tokens)
    if (t.layer !== "primitive") byVar.set(TokenSet.cssVar(t), { layer: t.layer, path: t.path });
  const neutral = new Set(NEUTRAL_NAMES.map((n) => `semantic:${n}`));
  const reachesNeutral = (layer: "semantic" | "component", path: string): boolean => {
    const token = chainSet.get(layer, path);
    if (!token) return false;
    const names = new Set<string>(layer === "semantic" ? [`semantic:${path}`] : []);
    for (const mode of MODES)
      for (const link of chainSet.resolve(token, mode).chain) names.add(link);
    return [...names].some((n) => neutral.has(n));
  };
  const noneEverywhere = (path: string) =>
    sets.every(({ set }) =>
      MODES.every((mode) => {
        const token = set.get("component", path);
        return token !== undefined && set.resolve(token, mode).value === "transparent";
      }),
    );

  const found: { selector: string; name: string; prop: string }[] = [];
  for (const rule of parseRules(source)) {
    for (const d of rule.body.matchAll(/(?:^|[;\s])([a-z-]+)\s*:\s*([^;]+);/g)) {
      const prop = d[1] ?? "";
      const value = d[2] ?? "";
      if (!EDGE_PROPERTY.test(prop)) continue;
      if (prop === "box-shadow" && !/\binset\b/.test(value)) continue;
      if (/currentColor/.test(value))
        found.push({ selector: rule.selector, name: "currentColor", prop });
      for (const use of value.matchAll(/var\((--(?:cmp|ds)-[a-z0-9-]+)/g)) {
        const ref = byVar.get(use[1] ?? "");
        if (!ref || !reachesNeutral(ref.layer, ref.path)) continue;
        // A component token that is none in every Studio set draws nothing; a semantic name read
        // directly never takes this way out.
        if (ref.layer === "component" && noneEverywhere(ref.path)) continue;
        found.push({
          selector: rule.selector,
          name: ref.layer === "component" ? ref.path : (use[1] ?? ""),
          prop,
        });
      }
    }
  }
  // The list is closed both ways, matched one entry to one declaration.
  const unused = [...exceptions];
  const out: string[] = [];
  for (const f of found) {
    const at = unused.findIndex((e) => e.selector === f.selector && e.name === f.name);
    if (at >= 0) unused.splice(at, 1);
    else out.push(`${f.selector}: ${f.prop} reads ${f.name}`);
  }
  for (const e of unused) out.push(`stale exception ${e.exception}: ${e.selector} ${e.name}`);
  return out;
}

describe("the edge test (ORV-322 round 2, spec row 15, uil-edge-1)", () => {
  it("holds: every neutral line is none in every Studio set or is one of the 37 listed exceptions", () => {
    expect(EDGE_EXCEPTIONS).toHaveLength(37);
    expect(edgeFindings(css, CONTRAST_SETS)).toEqual([]);
  });

  it("ends exceptions 8 and 19, which round 2's rim replaces, and keeps 18 until round 3", () => {
    const numbers = new Set(EDGE_EXCEPTIONS.map((e) => e.exception));
    expect(numbers.has(8)).toBe(false);
    expect(numbers.has(19)).toBe(false);
    expect(numbers.has(18)).toBe(true);
  });

  it("tripwire 1: a divider in border.subtle fails (spec row 15)", () => {
    const sample = ".ds-sample { border-block-end: 1px solid var(--ds-border-subtle); }";
    expect(edgeFindings(`${sample}\n${css}`, CONTRAST_SETS)).toEqual([
      ".ds-sample: border-block-end reads --ds-border-subtle",
    ]);
  });

  /** A copy of the token sources with one component token re-pointed, as a set the test can pass in. */
  function withComponent(path: string, value: string) {
    const copy = structuredClone(componentSource) as unknown as Record<
      string,
      Record<string, { $value: string }>
    >;
    const [group, name] = [path.slice(0, path.indexOf(".")), path.slice(path.indexOf(".") + 1)];
    const node = copy[group]?.[name];
    if (!node) throw new Error(`no component token ${path}`);
    node.$value = value;
    return [{ id: "copy", set: new TokenSet(primitiveSource, semanticSource, copy) }];
  }

  it("tripwire 2: menu.border read as surface.sunken fails .ds-menu (exception 19 has ended)", () => {
    const findings = edgeFindings(css, withComponent("menu.border", "{surface.sunken}"));
    expect(findings).toContain(".ds-menu: border reads menu.border");
  });

  it("tripwire 3: checkbox.border read as border.control-hover fails .ds-checkbox__box (exception 8 has ended)", () => {
    const findings = edgeFindings(css, withComponent("checkbox.border", "{border.control-hover}"));
    expect(findings).toContain(".ds-checkbox__box: border reads checkbox.border");
  });

  it("tripwire 4: an outline in currentColor fails", () => {
    const sample = ".ds-sample { outline: 1px solid currentColor; }";
    expect(edgeFindings(`${sample}\n${css}`, CONTRAST_SETS)).toEqual([
      ".ds-sample: outline reads currentColor",
    ]);
  });

  it("fails an exception that matches no declaration, so the list cannot go stale", () => {
    const stale: EdgeException = { exception: 19, selector: ".ds-menu", name: "menu.border" };
    expect(edgeFindings(css, CONTRAST_SETS, [...EDGE_EXCEPTIONS, stale])).toEqual([
      "stale exception 19: .ds-menu menu.border",
    ]);
  });

  it("never lets a semantic name read directly take the none-in-every-set way out", () => {
    const sample = ".ds-sample { border: 1px solid var(--ds-border-card); }";
    expect(edgeFindings(`${sample}\n${css}`, CONTRAST_SETS)).toEqual([
      ".ds-sample: border reads --ds-border-card",
    ]);
  });
});

/**
 * The glass reader test (spec row 18, `uil-glass-1`). The component tokens whose reference chain
 * reaches `elevation.glass.*` are exactly 15 (`tokens.test.ts`). Every `var(--cmp-<one of them>)`
 * sits in a rule whose selector is one of five, alone or in its `@media (prefers-reduced-transparency:
 * reduce)` and `@supports not ((backdrop-filter: blur(1px)) and (background-clip: border-area))`
 * blocks; the node header frame reads the blur and the saturate only. The command palette is solid
 * (design R2-B.5 row G1) and reads none. Round 3 adds the Card top-panel selector and the panel
 * tokens.
 */
const GLASS_MEMBERS = [
  ".ds-toolbar",
  ".ds-board .react-flow__panel.ds-shelf",
  ".ds-taskbar",
  ".ds-board .react-flow__minimap.ds-minimap",
  '.ds-node[data-kind="note"]',
] as const;
const GLASS_HEADER = ".ds-node__header";
/** The widened no-blur condition of the five rim members: it names both features the glass needs. */
const GLASS_UNSUPPORTED =
  "@supports not ((backdrop-filter: blur(1px)) and (background-clip: border-area))";
/** The component group each member reads its own tokens from. */
const GLASS_GROUP: Readonly<Record<string, string>> = {
  ".ds-toolbar": "toolbar",
  ".ds-board .react-flow__panel.ds-shelf": "shelf",
  ".ds-taskbar": "taskbar",
  ".ds-board .react-flow__minimap.ds-minimap": "minimap",
  '.ds-node[data-kind="note"]': "node-note",
};

function glassReaderFindings(source: string): string[] {
  const glass = new Set<string>();
  for (const t of tokens.layer("component")) {
    if (tokens.resolve(t, "light").chain.some((c) => c.startsWith("semantic:elevation.glass.")))
      glass.add(TokenSet.cssVar(t));
  }
  const found: string[] = [];
  const all = parseRules(source);
  for (const rule of all) {
    for (const use of rule.body.matchAll(/var\((--[a-z0-9-]+)/g)) {
      const name = use[1] ?? "";
      if (glass.has(name)) {
        const own = parts(rule.selector);
        const header = own.length === 1 && own[0] === GLASS_HEADER;
        const member =
          own.length === 1 && (GLASS_MEMBERS as readonly string[]).includes(own[0] ?? "");
        const blurOrSaturate = /-(?:blur|saturate)$/.test(name);
        if (!(member || (header && blurOrSaturate))) found.push(`${rule.selector}: reads ${name}`);
      }
      if (/^--ds-(?:elevation-glass|backdrop|rim)-/.test(name))
        found.push(`${rule.selector}: reads ${name} directly`);
    }
  }
  for (const member of GLASS_MEMBERS) {
    const own = all.filter((r) => r.selector === member);
    const base = own.filter((r) => r.context.length === 0);
    if (!base.some((r) => /backdrop-filter:\s*blur\(/.test(r.body)))
      found.push(`${member}: no backdrop-filter blur`);
    // The blur and the saturate come from the member's own tokens, the share from its own opacity
    // token, and both fallbacks fall back to its own solid ground: no raw value, no borrowed token.
    const g = GLASS_GROUP[member];
    const filter = decl(base.map((r) => r.body).join("\n"), "backdrop-filter");
    if (filter !== `blur(var(--cmp-${g}-blur)) saturate(var(--cmp-${g}-saturate))`)
      found.push(`${member}: backdrop-filter is not the member's blur and saturate tokens`);
    if (!decl(base.map((r) => r.body).join("\n"), "--_glass")?.includes(`var(--cmp-${g}-opacity)`))
      found.push(`${member}: --_glass does not read its own share`);
    for (const r of own.filter((r) => r.context.length > 0))
      if (decl(r.body, "--_glass") !== `var(--cmp-${g}-bg)`)
        found.push(`${member}: a fallback does not fall back to its own ground`);
    if (
      !own.some(
        (r) =>
          r.context.some((c) => c === "@media (prefers-reduced-transparency: reduce)") &&
          /backdrop-filter:\s*none/.test(r.body),
      )
    )
      found.push(`${member}: no reduced transparency fallback`);
    if (
      !own.some(
        (r) =>
          r.context.some((c) => c === GLASS_UNSUPPORTED) && /--_glass:\s*var\(--cmp-/.test(r.body),
      )
    )
      found.push(`${member}: no @supports fallback`);
  }
  const header = all.find(
    (r) =>
      r.selector === GLASS_HEADER && r.context.length === 0 && r.body.includes("backdrop-filter"),
  );
  if (
    decl(header?.body ?? "", "backdrop-filter") !==
    "blur(var(--cmp-node-note-blur)) saturate(var(--cmp-node-note-saturate))"
  )
    found.push(`${GLASS_HEADER}: backdrop-filter is not the note's blur and saturate tokens`);
  return found;
}

/**
 * The command palette is solid (design R2-B.5 row G1, tech notes 32.1): no rule that names it sets
 * a backdrop filter or declares a glass ground, and its base rule keeps its ground in `--_g`.
 */
function commandFindings(source: string): string[] {
  const own = parseRules(source).filter((r) => parts(r.selector).includes(".ds-command"));
  const found: string[] = [];
  for (const r of own) {
    if (decl(r.body, "backdrop-filter") !== undefined)
      found.push(`.ds-command: sets backdrop-filter in ${r.selector}`);
    if (decl(r.body, "--_glass") !== undefined)
      found.push(`.ds-command: declares --_glass in ${r.selector}`);
  }
  const base = own.find((r) => r.selector === ".ds-command" && r.context.length === 0);
  if (decl(base?.body ?? "", "--_g") !== "var(--cmp-command-bg)")
    found.push(".ds-command: --_g is not var(--cmp-command-bg)");
  return found;
}

describe("the glass readers (ORV-322 round 2, spec row 18, uil-glass-1)", () => {
  it("reads the 15 glass tokens only in the five members, with both fallbacks, and the header frame's blur and saturate", () => {
    expect(glassReaderFindings(css)).toEqual([]);
  });

  it("holds the member list as the five selectors of tech notes 32, and the header frame as the sixth", () => {
    expect(GLASS_MEMBERS).toEqual([
      ".ds-toolbar",
      ".ds-board .react-flow__panel.ds-shelf",
      ".ds-taskbar",
      ".ds-board .react-flow__minimap.ds-minimap",
      '.ds-node[data-kind="note"]',
    ]);
    expect(GLASS_HEADER).toBe(".ds-node__header");
  });

  it("tripwire: a menu reading the toolbar's share fails", () => {
    const sample =
      ".ds-menu { --_glass: color-mix(in srgb, var(--cmp-menu-bg) calc(var(--cmp-toolbar-opacity) * 100%), transparent); }";
    expect(glassReaderFindings(`${sample}\n${css}`)).toEqual([
      ".ds-menu: reads --cmp-toolbar-opacity",
    ]);
  });

  it("tripwire: the palette cannot borrow a member's glass", () => {
    const sample =
      ".ds-command { backdrop-filter: blur(var(--cmp-toolbar-blur)) saturate(var(--cmp-toolbar-saturate)); }";
    expect(glassReaderFindings(`${sample}\n${css}`)).toEqual([
      ".ds-command: reads --cmp-toolbar-blur",
      ".ds-command: reads --cmp-toolbar-saturate",
    ]);
  });

  it("tripwire: a member whose no-blur block keeps the narrow condition fails", () => {
    const without = css.replace(
      /@supports not \(\(backdrop-filter: blur\(1px\)\) and \(background-clip: border-area\)\) \{(\s*\.ds-taskbar \{[^}]*\}\s*\})/,
      "@supports not (backdrop-filter: blur(1px)) {$1",
    );
    expect(without).not.toBe(css);
    expect(glassReaderFindings(without)).toEqual([".ds-taskbar: no @supports fallback"]);
  });

  it("tripwire: the header frame reads the blur and the saturate, and no share", () => {
    const sample = ".ds-node__header { opacity: var(--cmp-node-note-opacity); }";
    expect(glassReaderFindings(`${sample}\n${css}`)).toEqual([
      ".ds-node__header: reads --cmp-node-note-opacity",
    ]);
  });

  it("fails a recipe that reads a glass, backdrop or rim token directly", () => {
    const sample =
      ".ds-menu { opacity: var(--ds-elevation-glass-opacity); color: var(--ds-rim-float-start); }";
    expect(glassReaderFindings(`${sample}\n${css}`)).toEqual([
      ".ds-menu: reads --ds-elevation-glass-opacity directly",
      ".ds-menu: reads --ds-rim-float-start directly",
    ]);
  });

  it("G1: the palette is solid, a filter or a glass ground on it fails, and command.bg and menu.bg are one reference", () => {
    expect(commandFindings(css)).toEqual([]);
    // Two forms: a backdrop filter on the palette (alone or in a block), a glass ground declared.
    expect(commandFindings(`${css}\n.ds-command { backdrop-filter: blur(4px); }`)).toEqual([
      ".ds-command: sets backdrop-filter in .ds-command",
    ]);
    expect(
      commandFindings(
        `${css}\n@media (prefers-reduced-transparency: reduce) { .ds-command { --_glass: var(--cmp-command-bg); } }`,
      ),
    ).toEqual([".ds-command: declares --_glass in .ds-command"]);
    expect(
      commandFindings(css.replace("--_g: var(--cmp-command-bg);", "--_g: var(--_glass);")),
    ).toEqual([".ds-command: --_g is not var(--cmp-command-bg)"]);
    // The palette's disabled option is held by `menu | disabled option` while the two grounds are
    // one reference (tech notes 32.1, row 9).
    expect(tokens.get("component", "command.bg")?.raw).toBe(
      tokens.get("component", "menu.bg")?.raw,
    );
  });
});

/**
 * The rim rule test (spec row 14, `uil-rim-1`). One rule sets `background: var(--_rim)`; its
 * selector list is the 21 selectors of tech notes 31.1, in that order, and it is the last rule but
 * one of the file. The last rule is the border-area block: inside `@supports (background-clip:
 * border-area)`, its selector list is `GLASS_MEMBERS` and its body is `--_rim-box: border-box
 * border-area;` alone, and no other rule sets `--_rim-box`. Each host's base rule declares `--_g` and the four `--_rim-*` locals from its own
 * `--cmp-<group>-rim-*` tokens and sets no `background`. A rule that names a host and sets
 * `background` sets it to `var(--_rim)`, `var(--_g)` or `transparent`, or is one of the four
 * disabled rules (a closed list). A Calendar in a Popover drops its border and keeps its ground.
 */
const RIM_HOSTS: readonly (readonly [string, string])[] = [
  [".ds-card", "card"],
  [".ds-table__frame", "table"],
  [".ds-prompt", "prompt"],
  [".ds-inspector", "inspector"],
  [".ds-chat", "chat"],
  [".ds-calendar", "calendar"],
  [".ds-node", "node"],
  [".ds-control", "input"],
  [".ds-input-group", "input"],
  [".ds-checkbox__box", "checkbox"],
  [".ds-radio__control", "radio"],
  [".ds-menu", "menu"],
  [".ds-chat__picker", "menu"],
  [".ds-popover", "popover"],
  [".ds-dialog", "dialog"],
  [".ds-side-sheet", "side-sheet"],
  [".ds-command", "command"],
  [".ds-toolbar", "toolbar"],
  [".ds-board .react-flow__panel.ds-shelf", "shelf"],
  [".ds-taskbar", "taskbar"],
  [".ds-board .react-flow__minimap.ds-minimap", "minimap"],
];
const NOTE_HOST = '.ds-node[data-kind="note"]';
/** The one context of the border-area block (tech notes 31.1). */
const BORDER_AREA = "@supports (background-clip: border-area)";

/** The host classes, for "a rule that names a host": the class of the last compound selector. */
const HOST_CLASSES = [
  ...RIM_HOSTS.flatMap(([selector]) => selector.match(/\.ds-[a-z-_]+/g)?.slice(-1) ?? []),
];

/** The four disabled rules of tech notes 31.3: their own `background` drops the rim by weight. */
const DISABLED_RULES: readonly string[] = [
  ".ds-checkbox__box[data-disabled]",
  ".ds-radio-group .ds-radio__control[data-disabled]",
  ".ds-control:disabled, .ds-control[data-disabled]",
  ".ds-input-group[data-disabled]",
];

function rimFindings(source: string): string[] {
  const all = parseRules(source);
  const found: string[] = [];
  const rim = all.filter((r) => /(?:^|[;\s])background\s*:\s*var\(--_rim\)\s*;/.test(r.body));
  if (rim.length !== 1) found.push(`${rim.length} rules set background: var(--_rim), not one`);
  const rule = rim[0];
  const block = all.find((r) => r.context.length === 1 && r.context[0] === BORDER_AREA);
  if (rule) {
    if (JSON.stringify(parts(rule.selector)) !== JSON.stringify(RIM_HOSTS.map(([s]) => s)))
      found.push("the rim rule's selector list is not the 21 hosts in order");
    if (all.at(-2) !== rule || all.at(-1) !== block)
      found.push("the rim rule and the border-area block are not the last two rules of the file");
  }
  if (!block) found.push("no border-area block");
  else {
    if (JSON.stringify(parts(block.selector)) !== JSON.stringify(GLASS_MEMBERS))
      found.push("the border-area block is not the glass members in order");
    if (block.body.replace(/\s+/g, " ") !== "--_rim-box: border-box border-area;")
      found.push("the border-area block sets more than --_rim-box");
  }
  for (const r of all)
    if (r !== rule && r !== block && decl(r.body, "--_rim-box") !== undefined)
      found.push(`${r.selector}: sets --_rim-box outside the rim rule and the border-area block`);
  const hosts: readonly (readonly [string, string])[] = [...RIM_HOSTS, [NOTE_HOST, "node.note"]];
  for (const [selector, group] of hosts) {
    const own = all.filter((r) => r.selector === selector && r.context.length === 0);
    const base = own.find((r) => /--_g\s*:/.test(r.body));
    if (!base) {
      found.push(`${selector}: no base rule declares --_g`);
      continue;
    }
    const prefix = group === "node.note" ? "node-note" : group;
    for (const part of ["start", "start-opacity", "end", "end-opacity"]) {
      if (decl(base.body, `--_rim-${part}`) !== `var(--cmp-${prefix}-rim-${part})`)
        found.push(`${selector}: --_rim-${part} does not read --cmp-${prefix}-rim-${part}`);
    }
    for (const r of own)
      if (/(?:^|[;\s])background\s*:/.test(r.body))
        found.push(`${selector}: a base rule sets background`);
  }
  for (const r of all) {
    if (r === rule || r === block) continue;
    for (const sel of parts(r.selector)) {
      const subject = sel.split(/\s*[>+~]\s*|\s+(?![^(]*\))/).at(-1) ?? "";
      // A pseudo-element (the running ring's ::before) is drawn on the host, not the host's ground.
      if (subject.includes("::")) continue;
      if (
        !HOST_CLASSES.some((c) => new RegExp(`${c.replace(/\./, "\\.")}(?![\\w-])`).test(subject))
      )
        continue;
      const value = decl(r.body, "background");
      if (value === undefined) continue;
      if (["var(--_rim)", "var(--_g)", "transparent"].includes(value)) continue;
      if (DISABLED_RULES.includes(r.selector)) continue;
      found.push(`${sel}: a state that changes the ground sets --_g`);
    }
  }
  const popover = all.find((r) => r.selector === ".ds-popover .ds-calendar");
  if (!popover) found.push(".ds-popover .ds-calendar: no rule");
  else {
    if (decl(popover.body, "border-width") !== "0")
      found.push(".ds-popover .ds-calendar: border-width is not 0");
    if (decl(popover.body, "background") !== "var(--_g)")
      found.push(".ds-popover .ds-calendar: background is not var(--_g)");
  }
  return found;
}

describe("the rim rule (ORV-322 round 2, spec row 14, uil-rim-1)", () => {
  it("is written once, on the 21 hosts, last but one in the file, and every host keeps its ground in --_g", () => {
    expect(RIM_HOSTS).toHaveLength(21);
    expect(rimFindings(css)).toEqual([]);
  });

  it("draws the masked border: the ground on the padding box, the gradient on the border box", () => {
    const rule = rules.find((r) => /background\s*:\s*var\(--_rim\)/.test(r.body));
    expect(rule?.body.replace(/\s+/g, " ")).toBe(
      "--_rim-box: border-box; --_rim: linear-gradient(var(--_g), var(--_g)) padding-box, linear-gradient( to bottom, color-mix(in srgb, var(--_rim-start) calc(var(--_rim-start-opacity) * 100%), var(--_g)), color-mix(in srgb, var(--_rim-end) calc(var(--_rim-end-opacity) * 100%), var(--_g)) ) var(--_rim-box); background: var(--_rim);",
    );
  });

  it("tripwire: a state that sets background to change the ground fails", () => {
    const sample = ".ds-card[data-selected] { background: var(--cmp-card-bg-selected); }";
    const findings = rimFindings(`${sample}\n${css}`);
    expect(findings).toEqual([
      ".ds-card[data-selected]: a state that changes the ground sets --_g",
    ]);
  });

  it("fails a second rule that sets the rim, and a rim rule and block that are not the last two", () => {
    expect(rimFindings(`${css}\n.ds-sample { background: var(--_rim); }`).join("\n")).toContain(
      "2 rules set background: var(--_rim), not one",
    );
    // Tripwire 5: the order the weights of tech notes 31.1 need.
    expect(rimFindings(`${css}\n.ds-sample { color: inherit; }`)).toEqual([
      "the rim rule and the border-area block are not the last two rules of the file",
    ]);
  });

  it("tripwire: a host outside the glass list that sets --_rim-box fails, bare or in the @supports block", () => {
    const finding = ".ds-menu: sets --_rim-box outside the rim rule and the border-area block";
    expect(rimFindings(`${css}\n.ds-menu { --_rim-box: border-box border-area; }`)).toContain(
      finding,
    );
    expect(
      rimFindings(
        `${css}\n@supports (background-clip: border-area) { .ds-menu { --_rim-box: border-box border-area; } }`,
      ),
    ).toContain(finding);
  });

  it("tripwire: the toolbar out of the border-area block puts its rim layer back under its padding box", () => {
    const without = css.replace(
      /(@supports \(background-clip: border-area\) \{\s*)\.ds-toolbar,\s*/,
      "$1",
    );
    expect(without).not.toBe(css);
    expect(rimFindings(without)).toEqual([
      "the border-area block is not the glass members in order",
    ]);
  });

  it("tripwire: a second declaration in the border-area block fails", () => {
    const more = css.replace(/(--_rim-box: border-box border-area;)/, "$1\n    background: none;");
    expect(more).not.toBe(css);
    expect(rimFindings(more)).toEqual(["the border-area block sets more than --_rim-box"]);
  });

  it("fails a host that keeps a background in its base rule, or reads another group's tokens", () => {
    const withBackground = css.replace(
      /(\.ds-prompt \{[^}]*?)(--_g:)/,
      "$1background: var(--cmp-prompt-bg);\n  $2",
    );
    expect(withBackground).not.toBe(css);
    expect(rimFindings(withBackground)).toContain(".ds-prompt: a base rule sets background");
    const wrong = css.replace(
      "var(--cmp-prompt-rim-end-opacity)",
      "var(--cmp-card-rim-end-opacity)",
    );
    expect(wrong).not.toBe(css);
    expect(rimFindings(wrong)).toContain(
      ".ds-prompt: --_rim-end-opacity does not read --cmp-prompt-rim-end-opacity",
    );
  });

  it("fails a Calendar in a Popover that keeps its border", () => {
    const kept = css.replace("border-width: 0;", "border-width: 1px;");
    expect(kept).not.toBe(css);
    expect(rimFindings(kept)).toContain(".ds-popover .ds-calendar: border-width is not 0");
  });

  it("gives the inspector, the calendar and the chat a 1 px border for the rim to draw in, and the chat no outline", () => {
    const base = (selector: string) =>
      rules.find((r) => r.selector === selector && r.context.length === 0)?.body ?? "";
    for (const [selector, group] of [
      [".ds-inspector", "inspector"],
      [".ds-calendar", "calendar"],
      [".ds-chat", "chat"],
    ] as const)
      expect(decl(base(selector), "border"), selector).toBe(`1px solid var(--cmp-${group}-border)`);
    expect(base(".ds-chat")).not.toMatch(/outline/);
  });

  it("gives the running ring and the dashed frame their own ground, so no rim shows beside them", () => {
    const body = (selector: string) => rules.find((r) => r.selector === selector)?.body ?? "";
    expect(decl(body('.ds-node[data-status="running"]'), "background")).toBe("var(--_g)");
    expect(decl(body('.ds-node[data-fill="empty"]'), "background")).toBe("var(--_g)");
  });

  it("moves a changed ground to --_g: selected card, checked box and radio, the glass members, the solid palette", () => {
    const g = (selector: string) =>
      rules.find((r) => r.selector === selector || parts(r.selector).includes(selector));
    expect(decl(g(".ds-card[data-selected]")?.body ?? "", "--_g")).toBe(
      "var(--cmp-card-bg-selected)",
    );
    expect(decl(g('.ds-checkbox__box[data-state="checked"]')?.body ?? "", "--_g")).toBe(
      "var(--cmp-checkbox-bg-checked)",
    );
    expect(decl(g('.ds-radio__control[data-state="checked"]')?.body ?? "", "--_g")).toBe(
      "var(--cmp-radio-bg-checked)",
    );
    for (const member of GLASS_MEMBERS)
      expect(
        decl(
          rules.find((r) => r.selector === member && r.context.length === 0)?.body ?? "",
          "--_g",
        ),
        member,
      ).toBe("var(--_glass)");
    expect(
      decl(
        rules.find((r) => r.selector === ".ds-command" && r.context.length === 0)?.body ?? "",
        "--_g",
      ),
    ).toBe("var(--cmp-command-bg)");
  });
});

/**
 * Tech notes section 33, the sweep lines of round 2 (C7, C8, C11, C12 and the disabled slider).
 */
describe("the sweep lines of ORV-322 round 2 (tech notes 33)", () => {
  const body = (selector: string) =>
    rules
      .filter((r) => r.selector === selector && r.context.length === 0)
      .map((r) => r.body)
      .join("\n");

  it("C7: the toast action is a soft pill on a fill of the toast's own ink, no outline", () => {
    const shared = body(".ds-toast__action, .ds-toast__close");
    expect(decl(shared, "border")).toBe("1px solid transparent");
    expect(decl(shared, "--_fill")).toBe(
      "color-mix(in srgb, var(--cmp-toast-fg) calc(var(--cmp-toast-action-fill-opacity) * 100%), transparent)",
    );
    expect(decl(shared, "--_fill-hover")).toBe(
      "color-mix(in srgb, var(--cmp-toast-fg) calc(var(--cmp-toast-action-fill-opacity-hover) * 100%), transparent)",
    );
    expect(decl(body(".ds-toast__action"), "background")).toBe("var(--_fill)");
    expect(decl(body(".ds-toast__action:hover"), "background")).toBe("var(--_fill-hover)");
    expect(decl(body(".ds-toast__close:hover"), "background")).toBe("var(--_fill-hover)");
    expect(body(".ds-toast__close:hover")).not.toContain("border-color");
  });

  it("C8: the drop zone's edge is dashed, in every state", () => {
    expect(decl(body(".ds-file-upload__zone"), "border")).toBe(
      "1px dashed var(--cmp-file-upload-zone-border)",
    );
    expect(css).not.toContain("solid until the drop target lands");
    for (const r of rules.filter((r) => r.selector.includes(".ds-file-upload__zone")))
      expect(r.body, r.selector).not.toMatch(/border-style|border:\s*1px solid/);
  });

  it("C11: a marked nav item under the pointer takes the link hover ink, after the marked rule", () => {
    const at = (selector: string) => rules.findIndex((r) => r.selector === selector);
    expect(decl(body(".ds-nav-item[aria-current]:hover"), "color")).toBe(
      "var(--cmp-nav-item-fg-active-hover)",
    );
    expect(at(".ds-nav-item[aria-current]:hover")).toBeGreaterThan(
      at(".ds-nav-item[aria-current]"),
    );
  });

  it("C12: the disabled tag's border reads the tag's own border token", () => {
    expect(decl(body(".ds-tag[data-disabled]"), "border-color")).toBe("var(--cmp-tag-border)");
  });

  it("the disabled slider's edge is transparent: an edge in its own fill is a line to the edge test", () => {
    const selector =
      ".ds-slider[data-disabled] .ds-slider__range, .ds-slider[data-disabled] .ds-slider__thumb";
    expect(decl(body(selector), "border-color")).toBe("transparent");
  });

  it("the calendar's comment says whose two borders --_cell subtracts", () => {
    expect(css).toContain("the 2px is the calendar's own two borders");
  });
});
