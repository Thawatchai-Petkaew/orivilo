/**
 * The palette page's data guard and its render check (ORV-317 rows 11 and 12, `palette-page-data-1`).
 *
 * `findings` is a pure function over source text. It reads the TypeScript syntax tree, so a comment
 * never fires it and a value cannot hide in a template or in JSX text. It fires on:
 *  - a colour literal in any string, template or JSX text: `#` with 3, 4, 6 or 8 hex digits, `rgb(`,
 *    `hsl(` (and `rgba(`, `hsla(`);
 *  - a decimal number literal, or a decimal typed as text;
 *  - an integer equal to a count the engine gives (a number literal in any notation, or an integer
 *    typed as text);
 *  - the name `swatches` (a key, a shorthand, a property access or a string), which is how a
 *    `swatches` key reaches a `buildColorPalette` call;
 *  - `COLOR_SWATCHES` by name: a single-line import, a multi-line import, an aliased import, a
 *    namespace member, a destructured dynamic `import()`, an `export ... from` and a string key.
 *    A side-effect import binds no name, so it cannot carry the table: the sample for it must pass.
 * The data module is read outside its two input constants, and the guard fails when either is missing.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  buildColorPalette,
  COLOR_PALETTE_INPUTS,
  COLOR_SWATCHES,
  contrastRatio,
  PALETTE_CHECK_IDS,
  PALETTE_PAIRS,
  PALETTE_ROLES,
  type ColorPaletteInput,
  type ColorPaletteResult,
} from "@orivilo/intent-engine";
import { LocaleProvider } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { fill, messagesFor } from "../i18n/messages/index";
import {
  curatedPalette,
  demonstrationPalette,
  ORIVILO_INPUT,
  oriviloPalette,
  picksOf,
} from "./knowledge-palettes.data";
import { ChecksPanel, Demonstration, PairsPanel, RolesPanel } from "./knowledge-palettes";

// ---------- the guard ----------

const COLOUR =
  /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![0-9a-z])|\b(?:rgb|hsl)a?\(/i;
const PLAIN_NUMBER = /^\s*\d+(?:\.\d+)?\s*$/;
const INPUT_CONSTANTS = ["ORIVILO_INPUT", "DEMO_INPUT"] as const;

/** The counts the engine gives, which no file may type: lengths, pairs per floor, and `judged`. */
function engineCounts(): Map<number, string> {
  const orivilo = oriviloPalette();
  const judged = (id: string) => orivilo.checks.find((check) => check.id === id)?.judged ?? 0;
  const counts = new Map<number, string>([
    [COLOR_PALETTE_INPUTS.length, "COLOR_PALETTE_INPUTS"],
    [PALETTE_ROLES.length, "PALETTE_ROLES"],
    [PALETTE_PAIRS.length, "PALETTE_PAIRS"],
    [PALETTE_CHECK_IDS.length, "PALETTE_CHECK_IDS"],
    [judged("E3"), "E3 judged"],
    [judged("E7"), "E7 judged"],
    [judged("E8"), "E8 judged"],
  ]);
  for (const floor of new Set(PALETTE_PAIRS.map((pair) => pair.floor))) {
    counts.set(PALETTE_PAIRS.filter((pair) => pair.floor === floor).length, `pairs at ${floor}`);
  }
  return counts;
}

function nameOf(name: ts.PropertyName | ts.BindingName | undefined): string | undefined {
  if (name === undefined) return undefined;
  if (ts.isIdentifier(name) || ts.isStringLiteralLike(name)) return name.text;
  if (ts.isComputedPropertyName(name) && ts.isStringLiteralLike(name.expression)) {
    return name.expression.text;
  }
  return undefined;
}

function findings(
  source: string,
  file: string,
  counts: ReadonlyMap<number, string>,
  inputConstants: readonly string[] = [],
): string[] {
  const kind = file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind);
  const found: string[] = [];
  const skipped = new Set<string>();

  const text = (value: string) => {
    if (COLOUR.test(value)) found.push(`colour literal in "${value.slice(0, 24)}"`);
    if (PLAIN_NUMBER.test(value)) {
      if (value.includes(".")) found.push(`decimal typed as text "${value.trim()}"`);
      else if (counts.has(Number(value))) found.push(`count typed as text "${value.trim()}"`);
    }
  };

  const visit = (node: ts.Node): void => {
    if (
      ts.isVariableStatement(node) &&
      node.parent === tree &&
      node.declarationList.declarations.some((d) => inputConstants.includes(nameOf(d.name) ?? ""))
    ) {
      for (const d of node.declarationList.declarations) skipped.add(nameOf(d.name) ?? "");
      return;
    }
    if (ts.isNumericLiteral(node)) {
      if (/[.eE]/.test(node.getText()) && !/^0[xXbBoO]/.test(node.getText())) {
        found.push(`decimal literal ${node.getText()}`);
      } else if (counts.has(Number(node.text))) {
        found.push(`count ${node.text} (${counts.get(Number(node.text))})`);
      }
    }
    if (ts.isStringLiteralLike(node)) {
      text(node.text);
      if (node.text === "COLOR_SWATCHES") found.push("COLOR_SWATCHES as a string");
      if (node.text === "swatches") found.push("swatches as a string");
    }
    if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      text(node.text);
    }
    if (ts.isJsxText(node)) text(node.text);
    if (ts.isIdentifier(node)) {
      if (node.text === "COLOR_SWATCHES") found.push("COLOR_SWATCHES by name");
      if (node.text === "swatches") found.push("a swatches key");
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);

  for (const name of inputConstants) {
    if (!skipped.has(name)) found.push(`input constant ${name} not found`);
  }
  return found;
}

/** The strings of a catalog group with a digit in them, Arabic or Thai. */
function digitFindings(group: object, prefix = ""): string[] {
  return Object.entries(group).flatMap(([key, value]): string[] => {
    const at = `${prefix}${key}`;
    if (typeof value === "string") return /[0-9๐-๙]/.test(value) ? [`${at}: "${value}"`] : [];
    return digitFindings(value as object, `${at}.`);
  });
}

const here = import.meta.dirname;
const view = readFileSync(path.join(here, "knowledge-palettes.tsx"), "utf8");
const data = readFileSync(path.join(here, "knowledge-palettes.data.ts"), "utf8");
const COUNTS = engineCounts();

describe("the palette page holds no typed value", () => {
  const view_ = (source: string) => findings(source, "view.tsx", COUNTS);
  const data_ = (source: string) => findings(source, "data.ts", COUNTS, INPUT_CONSTANTS);
  const constants = "export const ORIVILO_INPUT = {};\nexport const DEMO_INPUT = {};\n";

  it("passes the page as built", () => {
    expect(view_(view)).toEqual([]);
    expect(data_(data)).toEqual([]);
    for (const locale of ["th", "en"] as const) {
      expect(digitFindings(messagesFor(locale).knowledgePalettes), locale).toEqual([]);
    }
  });

  it("does not fire on a clean sample", () => {
    const clean = [
      'const classes = "gap-12 p-6 bg-surface-card";',
      "const zero = 0; const one = 1; const two = 2;",
      'import { buildColorPalette } from "@orivilo/intent-engine";',
      'import "@orivilo/intent-engine";',
      'const anchor = "#address";',
      "// a comment may say #FFFFFF, 4.5, 44 and COLOR_SWATCHES",
      "const v = <p>text</p>;",
    ].join("\n");
    expect(view_(clean)).toEqual([]);
  });

  // The six colour forms of the spec, each in a string, and two other places a value can sit.
  it.each([
    ["hex with three digits", 'const a = "#FA0";'],
    ["hex with four digits", 'const a = "#FA0F";'],
    ["hex with six digits", 'const a = "#D9F66F";'],
    ["hex with eight digits", 'const a = "#D9F66FCC";'],
    ["rgb(", 'const a = "rgb(1 2 3)";'],
    ["rgba(", 'const a = "rgba(1 2 3 / 50%)";'],
    ["hsla(", 'const a = "hsla(70 90% 70% / 50%)";'],
    ["hsl(", 'const a = "hsl(70 90% 70%)";'],
    ["a hex in a class string", 'const a = "bg-' + '[#D9F66F] p-4";'],
    ["a hex in a template tail", "const a = `x ${b} #D9F66F`;"],
    ["a hex in a template head", "const a = `#D9F66F ${b}`;"],
    ["a hex in a template middle", "const a = `${a} #D9F66F ${b}`;"],
    ["a hex in a template without a substitution", "const a = `#D9F66F`;"],
    ["a hex in JSX text", "const a = <p>#D9F66F</p>;"],
  ])("fails on a colour literal: %s", (_name, source) => {
    expect(view_(source)).not.toEqual([]);
    expect(view_(source)[0]).toMatch(/^colour literal/);
  });

  it.each([
    ["a decimal literal", "const a = 4.5;"],
    ["a decimal with a leading dot", "const a = .5;"],
    ["a decimal in an exponent", "const a = 1e3;"],
    ["a decimal typed as text", 'const a = "6.145";'],
  ])("fails on a decimal: %s", (_name, source) => {
    expect(view_(source).join()).toMatch(/decimal/);
  });

  it("reads every count from the engine: lengths, pairs per floor and the judged of E3, E7, E8", () => {
    const judged = (id: string) =>
      oriviloPalette().checks.find((check) => check.id === id)?.judged ?? -1;
    const floors = [...new Set(PALETTE_PAIRS.map((pair) => pair.floor))].map(
      (floor) => PALETTE_PAIRS.filter((pair) => pair.floor === floor).length,
    );
    const wanted = [
      COLOR_PALETTE_INPUTS.length,
      PALETTE_ROLES.length,
      PALETTE_PAIRS.length,
      PALETTE_CHECK_IDS.length,
      judged("E3"),
      judged("E7"),
      judged("E8"),
      ...floors,
    ];
    expect(floors).toHaveLength(2);
    expect([...COUNTS.keys()].sort((a, b) => a - b)).toEqual(
      [...new Set(wanted)].sort((a, b) => a - b),
    );
  });

  it("fails on an integer equal to each count the engine gives", () => {
    expect(COUNTS.size).toBeGreaterThanOrEqual(7);
    for (const [count, name] of COUNTS) {
      expect(view_(`const a = ${count};`).join(), `${name} as a literal`).toMatch(/count/);
      expect(view_(`const a = 0x${count.toString(16)};`).join(), `${name} in hex`).toMatch(/count/);
      expect(view_(`const a = "${count}";`).join(), `${name} as text`).toMatch(/count/);
      expect(view_(`const a = <b>{" "}${count}</b>;`).join(), `${name} in JSX`).toMatch(/count/);
    }
  });

  it("moves with one count: the next integer does not fire", () => {
    for (const [count] of COUNTS) {
      if (COUNTS.has(count + 1)) continue;
      expect(view_(`const a = ${count + 1};`)).toEqual([]);
    }
  });

  it.each([
    ["a key in the call", "buildColorPalette({ ...input, swatches: custom });"],
    ["a shorthand key", "buildColorPalette({ ...input, swatches });"],
    ["a string key", 'buildColorPalette({ ...input, "swatches": custom });'],
    ["a computed key", 'buildColorPalette({ ...input, ["swatches"]: custom });'],
    ["an assignment on the input", "input.swatches = custom;"],
  ])("fails on a swatches key: %s", (_name, source) => {
    expect(view_(source).join()).toMatch(/swatches/);
  });

  // Import forms: a single-line import, a multi-line import, an aliased import, a namespace member,
  // a dynamic import() and an export ... from. A side-effect import binds no name, and passes.
  it.each([
    ["a single-line import", 'import { COLOR_SWATCHES } from "@orivilo/intent-engine";'],
    [
      "a multi-line import",
      'import {\n  buildColorPalette,\n  COLOR_SWATCHES,\n} from "@orivilo/intent-engine";',
    ],
    ["an aliased import", 'import { COLOR_SWATCHES as table } from "@orivilo/intent-engine";'],
    [
      "a namespace member",
      'import * as engine from "@orivilo/intent-engine"; engine.COLOR_SWATCHES;',
    ],
    ["a dynamic import()", 'const { COLOR_SWATCHES } = await import("@orivilo/intent-engine");'],
    ["an export ... from", 'export { COLOR_SWATCHES } from "@orivilo/intent-engine";'],
    ["a string key", 'const table = engine["COLOR_SWATCHES"];'],
  ])("fails on COLOR_SWATCHES: %s", (_name, source) => {
    expect(view_(source).join()).toMatch(/COLOR_SWATCHES/);
  });

  it("does not fire on a side-effect import, which binds no name", () => {
    expect(view_('import "@orivilo/intent-engine";')).toEqual([]);
  });

  it("reads the data module outside its two input constants only", () => {
    const hexInside = constants.replace("{}", '{ hex: "#D9F66F", priority: 90, n: 4.5 }');
    expect(data_(hexInside)).toEqual([]);
    expect(data_(`${constants}const a = "#D9F66F";`).join()).toMatch(/colour literal/);
    expect(data_(`${constants}const a = 4.5;`).join()).toMatch(/decimal/);
    const [first] = [...COUNTS.keys()];
    expect(data_(`${constants}const a = ${first};`).join()).toMatch(/count/);
  });

  it("exempts a top-level input constant only, not one inside a function", () => {
    const nested = `${constants}function f() { const ORIVILO_INPUT = "#D9F66F"; return ORIVILO_INPUT; }`;
    expect(data_(nested).join()).toMatch(/colour literal/);
  });

  it("fails when an input constant is missing from the data module", () => {
    expect(data_("export const ORIVILO_INPUT = {};")).toEqual([
      "input constant DEMO_INPUT not found",
    ]);
    expect(data_("export const DEMO_INPUT = {};")).toEqual([
      "input constant ORIVILO_INPUT not found",
    ]);
    expect(data_("const a = 1;")).toHaveLength(2);
  });

  it("fails on a digit in a knowledgePalettes string", () => {
    expect(digitFindings({ a: "35 roles" })).toEqual(['a: "35 roles"']);
    expect(digitFindings({ a: { b: "ครบ ๓๕ บทบาท" } })).toHaveLength(1);
    expect(digitFindings({ a: { b: "no digit {count}" } })).toEqual([]);
  });
});

// ---------- the render ----------

const textOf = (markup: string) =>
  markup
    .replace(/<[^>]+>/g, "")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

function render(element: ReactElement, locale: Locale = "en") {
  const markup = renderToStaticMarkup(createElement(LocaleProvider, { locale, children: element }));
  return { markup, text: textOf(markup) };
}

const word = (result: ColorPaletteResult, key: "signature" | "neutral" | "canvas") =>
  result.evaluation.decisions[key]?.value ?? "";

/** Every palette the page can show: ORIVILO's and the 18 curated, told apart by their decisions. */
const PALETTES: [string, ColorPaletteResult][] = [
  ["ORIVILO", oriviloPalette()],
  ...COLOR_PALETTE_INPUTS.map((input): [string, ColorPaletteResult] => {
    const result = buildColorPalette(input);
    return [
      `${word(result, "signature")}, ${word(result, "neutral")}, ${word(result, "canvas")}`,
      result,
    ];
  }),
];

describe("the page shows what the engine builds for every palette", () => {
  it("covers ORIVILO and every curated input, each told apart by its decisions", () => {
    expect(PALETTES).toHaveLength(COLOR_PALETTE_INPUTS.length + 1);
    expect(new Set(PALETTES.slice(1).map(([name]) => name)).size).toBe(COLOR_PALETTE_INPUTS.length);
    for (const [name, result] of PALETTES.slice(1)) {
      expect(curatedPalette(picksOf(result)), name).toEqual(result);
    }
  });

  it.each(PALETTES)("%s: no check fails and the palette is shown", (_name, result) => {
    expect(result.status).toBe("resolved");
    for (const check of result.checks) expect(check.failures, check.id).toEqual([]);
  });

  it.each(PALETTES)("%s: every role's light and dark value, in order", (_name, result) => {
    const { markup, text } = render(createElement(RolesPanel, { result }));
    const expected = PALETTE_ROLES.flatMap((path) => {
      const role = result.roles[path];
      return role === undefined ? [] : [role.light, role.dark];
    }).filter((hex) => hex.startsWith("#"));
    const shown = [...markup.matchAll(/>(#[0-9A-Fa-f]{6})</g)].map((m) => m[1]);
    expect(shown).toEqual(expected);
    const none = PALETTE_ROLES.flatMap((path) => [
      result.roles[path]?.light,
      result.roles[path]?.dark,
    ]).filter((hex) => hex !== undefined && !hex.startsWith("#")).length;
    const words = text.split(messagesFor("en").knowledgePalettes.transparent).length - 1;
    expect(words).toBe(none);
    for (const [path, role] of Object.entries(result.contractRoles)) {
      const row = markup.split(`>${path}<`)[1] ?? "";
      for (const id of role.because) expect(row, `${path} ${id}`).toContain(`>${id}<`);
    }
    expect(markup.split("data-role=").length - 1).toBe(PALETTE_ROLES.length);
  });

  it.each(PALETTES)("%s: every pair's two ratios and its verdict", (_name, result) => {
    for (const [locale, to, verdicts] of [
      ["en", "to 1", ["Passes", "Fails"]],
      ["th", "ต่อ 1", ["ผ่าน", "ไม่ผ่าน"]],
    ] as const) {
      const { text } = render(createElement(PairsPanel, { result }), locale);
      const expected = [...new Set(PALETTE_PAIRS.map((pair) => pair.floor))].flatMap((floor) =>
        PALETTE_PAIRS.filter((pair) => pair.floor === floor).flatMap((pair) =>
          (["light", "dark"] as const).map((mode) => {
            const fg = result.roles[pair.fg]?.[mode] ?? "";
            const bg = result.roles[pair.bg]?.[mode] ?? "";
            const ratio = contrastRatio(fg.replace("#", ""), bg.replace("#", ""));
            return `${ratio} ${to}${ratio >= pair.floor ? verdicts[0] : verdicts[1]}`;
          }),
        ),
      );
      const shown = [
        ...text.matchAll(
          new RegExp(`(\\d+(?:\\.\\d+)?) ${to}(${verdicts[1]}|${verdicts[0]})`, "g"),
        ),
      ].map((m) => m[0]);
      expect(shown, locale).toEqual(expected);
    }
  });

  it.each(PALETTES)("%s: every check's result word and count, in order", (_name, result) => {
    const t = messagesFor("en").knowledgePalettes;
    const { markup } = render(createElement(ChecksPanel, { result }));
    const rows = markup.split('data-check="').slice(1);
    expect(rows.map((row) => row.slice(0, row.indexOf('"')))).toEqual([...PALETTE_CHECK_IDS]);
    for (const row of rows) {
      const id = row.slice(0, row.indexOf('"')) as (typeof PALETTE_CHECK_IDS)[number];
      const check = result.checks.find((entry) => entry.id === id);
      const text = textOf(row);
      expect(text, id).toContain(t.check[id].name);
      expect(text, id).toContain(fill(t.check[id].count, { count: check?.judged ?? -1 }));
      expect(text, id).toContain(check?.result === "pass" ? t.passes : "?");
      expect(text, id).toContain(t.noFailures);
    }
  });
});

describe("the demonstration shows a failure and no value", () => {
  it("holds the failed check's id and line, and no hex and no swatch", () => {
    const result = demonstrationPalette();
    expect(result.status).toBe("invalid");
    expect(result.roles).toEqual({});
    for (const locale of ["en", "th"] as const) {
      const t = messagesFor(locale).knowledgePalettes;
      const { markup, text } = render(createElement(Demonstration), locale);
      expect(markup).not.toContain("data-swatch");
      expect(text).not.toMatch(/#[0-9A-Fa-f]{6}/);
      expect(text).toContain(t.demoTitle);
      expect(text).toContain(t.demoBadge);
      expect(text).toContain(t.notShown);
      const failed = result.failedChecks[0] ?? "";
      expect(markup).toContain(`data-failed-check="true">${failed}<`);
      expect(text).toContain(t.check.E1.name);
    }
  });

  it("counts the lime crowd the way the engine does", () => {
    const e1 = demonstrationPalette().checks.find((check) => check.id === "E1");
    expect(e1?.failures).toEqual([{ family: "lime", entries: 2 }]);
    const { text } = render(createElement(Demonstration));
    expect(text).toContain(`Lime: ${e1?.judged} competitor colours`);
  });
});

describe("the page's ratios come from the function the checks use", () => {
  it("a failing pair's ratio in E7 equals contrastRatio on its two hexes", () => {
    const swatches = structuredClone(COLOR_SWATCHES) as typeof COLOR_SWATCHES;
    swatches.neutral.near["text.secondary"].light = "#9A99A3";
    const input: ColorPaletteInput = { ...ORIVILO_INPUT, swatches };
    const result = buildColorPalette(input);
    const e7 = result.checks.find((check) => check.id === "E7");
    expect(e7?.result).toBe("fail");
    const first = e7?.failures[0];
    if (first === undefined || !("ratio" in first)) throw new Error("E7 named no pair");
    expect(contrastRatio(first.fgHex.slice(1), first.bgHex.slice(1))).toBe(first.ratio);
  });
});
