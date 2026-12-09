/**
 * The palette page's data guard and its render check (ORV-317 rows 11 and 12, `palette-page-data-1`).
 *
 * `findings` is a pure function over source text for clauses 1 to 7 of the rule; it reads the
 * TypeScript syntax tree, so a comment never fires it and a value cannot hide in a template or in JSX
 * text. Each finding starts with the number of the clause it breaks, so a test can name its clause:
 *  1. a number literal other than `0` and `1`, in any notation (`2`, `4.5`, `.5`, `1e3`, `0x23`,
 *     `1.0`, `2n`);
 *  2. an expression whose operands are all literals, whatever its operator: (a) a binary operator
 *     but the comparisons and the logical and nullish joins (`+ - * / % ** << >> >>> & | ^` and the
 *     comma); (b) a prefix `~` or `!`; (c) a prefix `+`, and a prefix `-` but `-1` on its own. A
 *     literal is a number, a string, a template with no substitution, a bigint, `true`, `false` or
 *     `null`, through parentheses and a prefix `+` or `-`. And a literal in a template substitution;
 *  3. `.length` of an array, string or template literal;
 *  4. a string, template piece or JSX text with a colour (`#` and 3, 4, 6 or 8 hex digits, `rgb(`,
 *     `hsl(`, `rgba(`, `hsla(`), a decimal anywhere in it, or nothing but a number; and a string or
 *     template piece that is only a run of 3, 4, 6 or 8 hex digits;
 *  5. a digit in JSX text, or in a string that is a JSX child (also in a conditional branch);
 *  6. an inline `style` value that is not a name or a property read (a literal, a template, a call);
 *  7. the name `swatches` (a key, a shorthand, a property access or a string), and `COLOR_SWATCHES`
 *     by name: a single-line import, a multi-line import, an aliased import, a namespace member, a
 *     destructured dynamic `import()`, an `export ... from` and a string key. A side-effect import
 *     binds no name, so it cannot carry the table: its sample must pass.
 * Clause 8 (a digit in a `knowledgePalettes` string) is `digitFindings`, clause 9 (the count list) is
 * `engineCounts`, and clauses 10 to 12 are the render tests below. The data module is read outside
 * its two input constants, and the guard fails when either is missing.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildColorPalette,
  COLOR_DECISIONS,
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
  crowdedFailure,
  curatedPalette,
  demonstrationPalette,
  ORIVILO_INPUT,
  oriviloPalette,
  picksOf,
} from "./knowledge-palettes.data";
import { entryAddress, ENTRIES_STORY_ID, entryArg } from "./knowledge-links";
import {
  ChecksPanel,
  Demonstration,
  KnowledgePalettes,
  PairsPanel,
  Reasons,
  RolesPanel,
} from "./knowledge-palettes";

/** Renders every knowledge page; sized for the CI runner under the parallel full suite (testing.md). */
const HEAVY_TIMEOUT = 30_000;

// ---------- the guard ----------

const COLOUR =
  /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![0-9a-z])|\b(?:rgb|hsl)a?\(/i;
const DECIMAL = /\d\.\d/;
const WHOLE_NUMBER = /^\s*(?:\d+\.?\d*|\.\d+)\s*$/;
const HEX_RUN = /^(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})$/i;
const DIGIT = /[0-9๐-๙]/;
const INPUT_CONSTANTS = ["ORIVILO_INPUT", "DEMO_INPUT"] as const;
/** Clause 2 (a): every binary operator but the comparisons and the logical and nullish joins. */
const ARITHMETIC = new Set<ts.SyntaxKind>([
  ts.SyntaxKind.PlusToken,
  ts.SyntaxKind.MinusToken,
  ts.SyntaxKind.AsteriskToken,
  ts.SyntaxKind.SlashToken,
  ts.SyntaxKind.PercentToken,
  ts.SyntaxKind.AsteriskAsteriskToken,
  ts.SyntaxKind.LessThanLessThanToken,
  ts.SyntaxKind.GreaterThanGreaterThanToken,
  ts.SyntaxKind.GreaterThanGreaterThanGreaterThanToken,
  ts.SyntaxKind.AmpersandToken,
  ts.SyntaxKind.BarToken,
  ts.SyntaxKind.CaretToken,
  ts.SyntaxKind.CommaToken,
]);
/** Clause 2 (b): the prefix operators refused on a literal whatever its value. */
const PREFIX_ON_LITERAL = new Set<ts.SyntaxKind>([
  ts.SyntaxKind.TildeToken,
  ts.SyntaxKind.ExclamationToken,
  ts.SyntaxKind.PlusToken,
]);
const CHILD_JOINS = new Set<ts.SyntaxKind>([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
]);

/**
 * The members of the count list (clause 9), each with every value it takes: the counts the engine
 * gives, which no file may type. The `judged` of a check is read on ORIVILO and on every curated input.
 */
function engineCounts(): Map<string, number[]> {
  const builds = [
    oriviloPalette(),
    ...COLOR_PALETTE_INPUTS.map((input) => buildColorPalette(input)),
  ];
  const members = new Map<string, number[]>([
    ["COLOR_DECISIONS.signature", [COLOR_DECISIONS.signature.length]],
    ["COLOR_DECISIONS.neutral", [COLOR_DECISIONS.neutral.length]],
    ["COLOR_DECISIONS.canvas", [COLOR_DECISIONS.canvas.length]],
    ["COLOR_PALETTE_INPUTS", [COLOR_PALETTE_INPUTS.length]],
    ["PALETTE_ROLES", [PALETTE_ROLES.length]],
    ["PALETTE_PAIRS", [PALETTE_PAIRS.length]],
    ["PALETTE_CHECK_IDS", [PALETTE_CHECK_IDS.length]],
  ]);
  const floors = [...new Set(PALETTE_PAIRS.map((pair) => pair.floor))].sort((a, b) => b - a);
  floors.forEach((floor, at) => {
    members.set(at === 0 ? "pairs at the higher floor" : "pairs at the lower floor", [
      PALETTE_PAIRS.filter((pair) => pair.floor === floor).length,
    ]);
  });
  for (const id of PALETTE_CHECK_IDS) {
    const values = builds.flatMap((build) =>
      build.checks.filter((c) => c.id === id).map((c) => c.judged),
    );
    members.set(`${id} judged`, values);
  }
  const e1 = demonstrationPalette().checks.find((check) => check.id === "E1");
  members.set("demonstration E1 judged", e1 === undefined ? [] : [e1.judged]);
  members.set(
    "demonstration E1 entries",
    (e1?.failures ?? []).flatMap((failure) => crowdedFailure(failure)?.entries ?? []),
  );
  return members;
}

function nameOf(name: ts.PropertyName | ts.BindingName | undefined): string | undefined {
  if (name === undefined) return undefined;
  if (ts.isIdentifier(name) || ts.isStringLiteralLike(name)) return name.text;
  if (ts.isComputedPropertyName(name) && ts.isStringLiteralLike(name.expression)) {
    return name.expression.text;
  }
  return undefined;
}

/** An expression without its parentheses and its leading sign. */
function bare(expression: ts.Expression): ts.Expression {
  let current = expression;
  for (;;) {
    if (ts.isParenthesizedExpression(current)) current = current.expression;
    else if (
      ts.isPrefixUnaryExpression(current) &&
      (current.operator === ts.SyntaxKind.MinusToken ||
        current.operator === ts.SyntaxKind.PlusToken)
    ) {
      current = current.operand;
    } else return current;
  }
}

/**
 * A number, a string, a template with no substitution, a bigint, `true`, `false` or `null`, read
 * through parentheses and a prefix `+` or `-`. Arithmetic on literals is not asked about here: its
 * own literal operands are already a finding of clause 2.
 */
function isLiteral(expression: ts.Expression): boolean {
  const e = bare(expression);
  return (
    ts.isNumericLiteral(e) ||
    ts.isBigIntLiteral(e) ||
    ts.isStringLiteralLike(e) ||
    e.kind === ts.SyntaxKind.TrueKeyword ||
    e.kind === ts.SyntaxKind.FalseKeyword ||
    e.kind === ts.SyntaxKind.NullKeyword
  );
}

/** The one signed form clause 2 leaves: a prefix `-` directly on the number `1`. */
function isMinusOne(node: ts.PrefixUnaryExpression): boolean {
  if (node.operator !== ts.SyntaxKind.MinusToken) return false;
  let operand: ts.Expression = node.operand;
  while (ts.isParenthesizedExpression(operand)) operand = operand.expression;
  return ts.isNumericLiteral(operand) && operand.getText() === "1";
}

/** A literal that holds a length: an array, a string or a template. */
function isMeasurable(expression: ts.Expression): boolean {
  const e = bare(expression);
  return ts.isArrayLiteralExpression(e) || ts.isStringLiteralLike(e) || ts.isTemplateExpression(e);
}

/** A string shown as a JSX child: `{"x"}`, and a branch of `{a ? "x" : "y"}` or `{a && "x"}`. */
function isJsxChild(node: ts.Node): boolean {
  let current = node;
  for (;;) {
    const parent = current.parent;
    if (ts.isParenthesizedExpression(parent)) current = parent;
    else if (ts.isConditionalExpression(parent) && parent.condition !== current) current = parent;
    else if (ts.isBinaryExpression(parent) && CHILD_JOINS.has(parent.operatorToken.kind)) {
      current = parent;
    } else return ts.isJsxElement(parent.parent) || ts.isJsxFragment(parent.parent);
  }
}

/** The findings of clauses 1 to 7, each as `clause N: what`. */
function findings(source: string, file: string, inputConstants: readonly string[] = []): string[] {
  const kind = file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind);
  const found: string[] = [];
  const skipped = new Set<string>();

  const text = (value: string, runs: boolean) => {
    if (COLOUR.test(value)) found.push(`clause 4: colour literal in "${value.slice(0, 24)}"`);
    if (DECIMAL.test(value)) found.push(`clause 4: decimal in "${value.slice(0, 24)}"`);
    if (WHOLE_NUMBER.test(value)) found.push(`clause 4: nothing but a number "${value.trim()}"`);
    if (runs && HEX_RUN.test(value)) found.push(`clause 4: bare hex digits "${value}"`);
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
    if (ts.isNumericLiteral(node) || ts.isBigIntLiteral(node)) {
      const written = node.getText();
      if (written !== "0" && written !== "1") found.push(`clause 1: number literal ${written}`);
    }
    if (
      ts.isBinaryExpression(node) &&
      ARITHMETIC.has(node.operatorToken.kind) &&
      isLiteral(node.left) &&
      isLiteral(node.right)
    ) {
      found.push(`clause 2: arithmetic on literals ${node.getText().slice(0, 24)}`);
    }
    if (
      ts.isPrefixUnaryExpression(node) &&
      isLiteral(node.operand) &&
      (PREFIX_ON_LITERAL.has(node.operator) ||
        (node.operator === ts.SyntaxKind.MinusToken && !isMinusOne(node)))
    ) {
      found.push(`clause 2: a prefix operator on a literal ${node.getText().slice(0, 24)}`);
    }
    if (ts.isTemplateExpression(node) && node.templateSpans.some((s) => isLiteral(s.expression))) {
      found.push(`clause 2: a literal in a template substitution ${node.getText().slice(0, 24)}`);
    }
    if (
      ts.isPropertyAccessExpression(node) &&
      node.name.text === "length" &&
      isMeasurable(node.expression)
    ) {
      found.push(`clause 3: length of a literal ${node.getText().slice(0, 24)}`);
    }
    if (ts.isStringLiteralLike(node)) {
      text(node.text, true);
      if (DIGIT.test(node.text) && isJsxChild(node)) {
        found.push(`clause 5: a digit in a JSX child string "${node.text.slice(0, 24)}"`);
      }
      if (node.text === "COLOR_SWATCHES") found.push("clause 7: COLOR_SWATCHES as a string");
      if (node.text === "swatches") found.push("clause 7: swatches as a string");
    }
    if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      text(node.text, true);
    }
    if (ts.isJsxText(node)) {
      text(node.text, false);
      if (DIGIT.test(node.text)) found.push(`clause 5: a digit in JSX text "${node.text.trim()}"`);
    }
    if (ts.isJsxAttribute(node) && node.name.getText() === "style") {
      const value = node.initializer;
      const object =
        value !== undefined && ts.isJsxExpression(value) ? value.expression : undefined;
      if (object !== undefined && ts.isObjectLiteralExpression(object)) {
        for (const property of object.properties) {
          if (
            ts.isPropertyAssignment(property) &&
            !ts.isIdentifier(property.initializer) &&
            !ts.isPropertyAccessExpression(property.initializer)
          ) {
            found.push(
              `clause 6: a style value that is no name: ${property.getText().slice(0, 24)}`,
            );
          }
        }
      }
    }
    if (ts.isIdentifier(node)) {
      if (node.text === "COLOR_SWATCHES") found.push("clause 7: COLOR_SWATCHES by name");
      if (node.text === "swatches") found.push("clause 7: a swatches key");
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);

  for (const name of inputConstants) {
    if (!skipped.has(name)) found.push(`input constant ${name} not found`);
  }
  return found;
}

/** Clause 8: the strings of a catalog group with a digit in them, Arabic or Thai. */
function digitFindings(group: object, prefix = ""): string[] {
  return Object.entries(group).flatMap(([key, value]): string[] => {
    const at = `${prefix}${key}`;
    if (typeof value === "string") return DIGIT.test(value) ? [`${at}: "${value}"`] : [];
    return digitFindings(value as object, `${at}.`);
  });
}

const here = import.meta.dirname;
const view = readFileSync(path.join(here, "knowledge-palettes.tsx"), "utf8");
const data = readFileSync(path.join(here, "knowledge-palettes.data.ts"), "utf8");
const MEMBERS = engineCounts();
/** Every count the engine gives that is 2 or more: a typed 0 or 1 cannot be told from the allowed ones. */
const COUNTS = [...new Set([...MEMBERS.values()].flat().filter((count) => count >= 2))];

describe("no value is typed into the page (hex, rgb or hsl, decimal, engine count, digit in copy, swatches override, COLOR_SWATCHES import, number other than 0 and 1, arithmetic on literals, length of a literal, bare hex digits, digit in JSX, literal style value)", () => {
  const view_ = (source: string) => findings(source, "view.tsx");
  const data_ = (source: string) => findings(source, "data.ts", INPUT_CONSTANTS);
  /** Whether the guard names clause `n` on a sample read as the view. */
  const fires = (source: string, n: number) =>
    view_(source).some((finding) => finding.startsWith(`clause ${n}:`));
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
      "const zero = 0; const one = 1; const back = -1;",
      "const next = at + 1; const last = parts.length - 1; const first = list[0];",
      "const joined = 'a' + name; const sum = a + 1; const n = list.length;",
      "const sized = [a, b].map(f).length;",
      "const t = `x ${name} y ${1 + a}`;",
      'import { buildColorPalette } from "@orivilo/intent-engine";',
      'import "@orivilo/intent-engine";',
      'const anchor = "#address";',
      'const words = "abcde top 3 FA FA0F0 FA0F0F0 FA0F0F0F0";',
      "// a comment may say #FFFFFF, 4.5, 44, 2 + 2 and COLOR_SWATCHES",
      'const v = <p className="gap-12 @[48rem]:p-6">text {name} {count}</p>;',
      "const s = <b style={{ background: hex, color: pair.fg }} />;",
      "const h = <b style={{ hex }} />;",
    ].join("\n");
    expect(view_(clean)).toEqual([]);
  });

  // Clause 1: every number literal other than 0 and 1, in any notation.
  it.each([
    ["an integer", "const a = 2;"],
    ["a larger integer", "const a = 35;"],
    ["a negative integer", "const a = -2;"],
    ["a decimal", "const a = 4.5;"],
    ["a decimal with a leading dot", "const a = .5;"],
    ["an exponent", "const a = 1e3;"],
    ["a hex number", "const a = 0x23;"],
    ["a hex zero", "const a = 0x0;"],
    ["one written as 1.0", "const a = 1.0;"],
    ["a big integer", "const a = 2n;"],
    ["a number in JSX", "const a = <b size={3} />;"],
    ["a number as an argument", "f(7);"],
  ])("clause 1 fails on a number literal: %s", (_name, source) => {
    expect(fires(source, 1)).toBe(true);
  });

  // Clause 2: arithmetic on two literals, and a literal in a template substitution.
  it.each([
    ["a sum", "const a = 1 + 1;"],
    ["a difference", "const a = 1 - 1;"],
    ["a product", "const a = 1 * 1;"],
    ["a quotient", "const a = 1 / 1;"],
    ["a remainder", "const a = 1 % 1;"],
    ["a power", "const a = 1 ** 1;"],
    ["a sum and a product", "const a = 17 * 2 + 1;"],
    ["a division", "const a = 9 / 2;"],
    ["two strings", 'const a = "#" + "1A1A1A";'],
    ["a string and a number", 'const a = "x" + 1;'],
    ["a string and a template", 'const a = `x` + "y";'],
    ["a leading minus", "const a = -1 + 1;"],
    ["a leading plus", "const a = +1 + 1;"],
    ["parentheses", "const a = (1) + (1);"],
    ["nested arithmetic", "const a = (1 + 1) + 1;"],
    ["a string in a template substitution", 'const a = `#${"D9F66F"}`;'],
    ["a number in a template substitution", "const a = `x ${1} y`;"],
    ["arithmetic in a template substitution", "const a = `x ${1 + 1} y`;"],
    ["a template in a template substitution", "const a = `x ${`y`} z`;"],
  ])("clause 2 fails on arithmetic on literals: %s", (_name, source) => {
    expect(fires(source, 2)).toBe(true);
  });

  // Clause 2 as v1.4 words it: the binary operators (a), the prefix operators (b) and (c), and the
  // literal kinds (a bigint, true, false, null, a template with no substitution).
  it.each([
    ["a left shift", "const a = 1 << 1;"],
    ["a right shift", "const a = 1 >> 1;"],
    ["an unsigned right shift", "const a = 1 >>> 1;"],
    ["a bitwise and", "const a = 1 & 1;"],
    ["a bitwise or", "const a = 1 | 1;"],
    ["a bitwise xor", "const a = 1 ^ 1;"],
    ["the comma", "const a = (1, 1);"],
    ["a chain of shifts and ors (W8)", "const a = (1 << 1 << 1) | (1 << 1) | 1;"],
  ])("clause 2 fails on a binary operator of (a): %s", (_name, source) => {
    expect(fires(source, 2)).toBe(true);
  });

  it.each([
    ["a prefix tilde", "const a = ~1;"],
    ["a prefix bang", "const a = !1;"],
    ["a prefix bang on a string", 'const a = !"";'],
    ["a prefix plus on a number", "const a = +1;"],
    ["a prefix plus on true", "const a = +true;"],
    ["a prefix minus on a string", 'const a = -"1";'],
    ["a prefix minus on true", "const a = -true;"],
    ["a prefix minus on null", "const a = -null;"],
    ["a prefix minus on zero", "const a = -0;"],
    ["a prefix minus on one written 1.0", "const a = -1.0;"],
    ["a prefix minus on a parenthesised prefix plus", "const a = -(+1);"],
    ["a prefix minus on a prefix minus", "const a = - -1;"],
    ["a tilde under a minus (W8)", "const a = -~1;"],
    ["booleans under a plus (W8)", "const a = +true + +true;"],
  ])("clause 2 fails on a prefix operator of (b) or (c): %s", (_name, source) => {
    expect(fires(source, 2)).toBe(true);
  });

  it.each([
    ["a bigint", "const a = 1n + 1n;"],
    ["true", "const a = true + true;"],
    ["false", "const a = false | false;"],
    ["null", "const a = null + null;"],
    ["a template with no substitution", "const a = `a` + `b`;"],
    ["true and a number", "const a = true + 1;"],
    ["a string and null", 'const a = "x" + null;'],
    ["true in a template substitution", "const a = `x ${true} y`;"],
    ["null in a template substitution", "const a = `x ${null} y`;"],
    ["a bigint in a template substitution", "const a = `x ${1n} y`;"],
  ])("clause 2 reads a literal of this kind: %s", (_name, source) => {
    expect(fires(source, 2)).toBe(true);
  });

  it("clause 2 leaves the one signed form, a name beside a literal, and operators it does not list", () => {
    for (const source of [
      "const a = -1;",
      "const a = -(1);",
      "const a = -x;",
      "const a = +x;",
      "const a = ~x;",
      "const a = !x;",
      "const a = !ok && ready;",
      "const a = x << 1;",
      "const a = 1 << x;",
      "const a = x | 1;",
      "const a = (x, 1);",
      "const a = at + 1;",
      "const a = 1 === 1;",
      "const a = 1 < 1;",
      "const a = 1 && 1;",
      "const a = 1 || 1;",
      "const a = 1 ?? 1;",
      'const a = "x" in y;',
      "const a = x instanceof Y;",
      "const a = 1 == 1;",
      "const a = 1 != 1;",
      "const a = 1 !== 1;",
      "const a = 1 <= 1;",
      "const a = 1 > 1;",
      "const a = 1 >= 1;",
    ]) {
      expect(fires(source, 2), source).toBe(false);
    }
  });

  // Clause 3: the length of an array, a string or a template literal.
  it.each([
    ["an array literal", "const a = [x, y].length;"],
    ["an empty array literal", "const a = [].length;"],
    ["a string literal", 'const a = "abc".length;'],
    ["a template without a substitution", "const a = `abc`.length;"],
    ["a template with a substitution", "const a = `a${b}`.length;"],
    ["a parenthesised literal", 'const a = ("abc").length;'],
  ])("clause 3 fails on the length of a literal: %s", (_name, source) => {
    expect(fires(source, 3)).toBe(true);
  });

  // Clause 4: the six colour forms of the spec, in a string, a template and JSX text.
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
  ])("clause 4 fails on a colour literal: %s", (_name, source) => {
    expect(fires(source, 4)).toBe(true);
    expect(view_(source).find((finding) => finding.startsWith("clause 4:"))).toMatch(
      /colour literal/,
    );
  });

  it.each([
    ["a decimal inside a longer string", 'const a = "about 4.5 to 1";'],
    ["a decimal inside a class string", 'const a = "gap-1.5 p-4";'],
    ["a decimal typed as the whole text", 'const a = "6.145";'],
    ["a decimal in a template piece", "const a = `x ${b} (4.5)`;"],
    ["a decimal in JSX text", "const a = <p>text (4.5)</p>;"],
  ])("clause 4 fails on a decimal: %s", (_name, source) => {
    expect(view_(source).join()).toMatch(/clause 4: decimal/);
  });

  it.each([
    ["a whole-text integer", 'const a = "7";'],
    ["a whole-text integer with blanks", 'const a = " 12 ";'],
    ["a whole-text decimal with a leading dot", 'const a = ".5";'],
    ["a whole template piece", "const a = `${b} 35`;"],
    ["a number alone in JSX text", "const a = <p>35</p>;"],
  ])("clause 4 fails on nothing but a number: %s", (_name, source) => {
    expect(view_(source).join()).toMatch(/clause 4: nothing but a number/);
  });

  it.each([
    ["three digits", 'const a = "1A1";'],
    ["three letters", 'const a = "add";'],
    ["four digits", 'const a = "FA0F";'],
    ["six digits", 'const a = "1A1A1A";'],
    ["six lowercase digits", 'const a = "d9f66f";'],
    ["eight digits", 'const a = "D9F66FCC";'],
    ["a template piece", "const a = `1A1A1A`;"],
    ["a template head", "const a = `1A1A1A${b}`;"],
  ])("clause 4 fails on a bare run of hex digits: %s", (_name, source) => {
    expect(view_(source).join()).toMatch(/clause 4: bare hex digits/);
  });

  it.each([
    ["two digits", 'const a = "FA";'],
    ["five digits", 'const a = "FA0F0";'],
    ["seven digits", 'const a = "FA0F0F0";'],
    ["nine digits", 'const a = "FA0F0F0F0";'],
    ["a non-hex letter", 'const a = "FA0G";'],
    ["a word of hex letters as JSX text", "const a = <p>add</p>;"],
  ])("clause 4 holds its run lengths at 3, 4, 6 and 8, in strings only: %s", (_name, source) => {
    expect(view_(source)).toEqual([]);
  });

  // Clause 5: a digit in JSX text, and in a string that is a JSX child.
  it.each([
    ["JSX text", "const a = <p>about 35 roles</p>;"],
    ["JSX text after a space child", 'const a = <p>{" "}top 3</p>;'],
    ["JSX text in a fragment", "const a = <>top 3</>;"],
    ["a Thai digit in JSX text", "const a = <p>๓๕ บทบาท</p>;"],
    ["a string child", 'const a = <p>{"top 3"}</p>;'],
    ["the true branch of a conditional child", 'const a = <p>{ok ? "top 3" : "a"}</p>;'],
    ["the false branch of a conditional child", 'const a = <p>{ok ? "a" : "top 3"}</p>;'],
    ["a branch of a parenthesised conditional child", 'const a = <p>{(ok ? "a" : "top 3")}</p>;'],
    ["an and-branch child", 'const a = <p>{ok && "top 3"}</p>;'],
    ["an or-branch child", 'const a = <p>{ok || "top 3"}</p>;'],
    ["a nullish-branch child", 'const a = <p>{ok ?? "top 3"}</p>;'],
    ["a string child of a fragment", 'const a = <>{"top 3"}</>;'],
  ])("clause 5 fails on a digit in JSX: %s", (_name, source) => {
    expect(fires(source, 5)).toBe(true);
  });

  it.each([
    ["a string outside JSX", 'const a = "top 3";'],
    ["a string in an attribute", 'const a = <p title="top 3">x</p>;'],
    ["the condition of a child", 'const a = <p>{x === "top 3" ? "a" : "b"}</p>;'],
    ["a string in a call inside a child", 'const a = <p>{f("top 3")}</p>;'],
    ["a string that is the condition of a child", 'const a = <p>{"top 3" ? "a" : "b"}</p>;'],
  ])("clause 5 leaves a digit that is not shown as JSX text: %s", (_name, source) => {
    expect(fires(source, 5)).toBe(false);
  });

  // Clause 6: an inline style value is a name or a property read.
  it.each([
    ["a string literal", 'const a = <b style={{ color: "red" }} />;'],
    ["a number literal", "const a = <b style={{ opacity: 0 }} />;"],
    ["a template", "const a = <b style={{ background: `#${hex}` }} />;"],
    ["a call", "const a = <b style={{ color: pick(fg) }} />;"],
    ["a conditional", "const a = <b style={{ color: ok ? fg : bg }} />;"],
    ["the second value of two", 'const a = <b style={{ background: bg, color: "red" }} />;'],
  ])("clause 6 fails on a style value: %s", (_name, source) => {
    expect(fires(source, 6)).toBe(true);
  });

  it("clause 6 leaves a name, a property read and a shorthand", () => {
    expect(fires("const a = <b style={{ background: bg, color: pair.fg }} />;", 6)).toBe(false);
    expect(fires("const a = <b style={{ hex }} />;", 6)).toBe(false);
    expect(fires('const a = <b className="x" />;', 6)).toBe(false);
    expect(fires('const a = <Chart options={{ label: "x", size: 0 }} />;', 6)).toBe(false);
  });

  // Clause 9: the count list holds these members, in this order, and each takes the engine's values.
  it("clause 9 holds exactly the listed members of the count list", () => {
    expect([...MEMBERS.keys()]).toEqual([
      "COLOR_DECISIONS.signature",
      "COLOR_DECISIONS.neutral",
      "COLOR_DECISIONS.canvas",
      "COLOR_PALETTE_INPUTS",
      "PALETTE_ROLES",
      "PALETTE_PAIRS",
      "PALETTE_CHECK_IDS",
      "pairs at the higher floor",
      "pairs at the lower floor",
      "E1 judged",
      "E2 judged",
      "E3 judged",
      "E4 judged",
      "E5 judged",
      "E7 judged",
      "E8 judged",
      "demonstration E1 judged",
      "demonstration E1 entries",
    ]);
    expect([...PALETTE_CHECK_IDS]).toEqual(["E1", "E2", "E3", "E4", "E5", "E7", "E8"]);
  });

  it("clause 9 gives each member the value the engine gives it", () => {
    const builds = [
      oriviloPalette(),
      ...COLOR_PALETTE_INPUTS.map((input) => buildColorPalette(input)),
    ];
    const judged = (id: string) =>
      builds.map((build) => build.checks.find((check) => check.id === id)?.judged ?? -1);
    const above = PALETTE_PAIRS.filter((pair) => pair.floor === 4.5).length;
    const below = PALETTE_PAIRS.filter((pair) => pair.floor === 3).length;
    const demo = demonstrationPalette().checks.find((check) => check.id === "E1");
    expect(MEMBERS.get("COLOR_DECISIONS.signature")).toEqual([COLOR_DECISIONS.signature.length]);
    expect(MEMBERS.get("COLOR_DECISIONS.neutral")).toEqual([COLOR_DECISIONS.neutral.length]);
    expect(MEMBERS.get("COLOR_DECISIONS.canvas")).toEqual([COLOR_DECISIONS.canvas.length]);
    expect(MEMBERS.get("COLOR_PALETTE_INPUTS")).toEqual([COLOR_PALETTE_INPUTS.length]);
    expect(MEMBERS.get("PALETTE_ROLES")).toEqual([PALETTE_ROLES.length]);
    expect(MEMBERS.get("PALETTE_PAIRS")).toEqual([PALETTE_PAIRS.length]);
    expect(MEMBERS.get("PALETTE_CHECK_IDS")).toEqual([PALETTE_CHECK_IDS.length]);
    expect(MEMBERS.get("pairs at the higher floor")).toEqual([above]);
    expect(MEMBERS.get("pairs at the lower floor")).toEqual([below]);
    expect(above + below).toBe(PALETTE_PAIRS.length);
    for (const id of PALETTE_CHECK_IDS) {
      expect(MEMBERS.get(`${id} judged`), id).toEqual(judged(id));
      expect(MEMBERS.get(`${id} judged`), id).toHaveLength(COLOR_PALETTE_INPUTS.length + 1);
    }
    expect(MEMBERS.get("demonstration E1 judged")).toEqual([demo?.judged]);
    expect(MEMBERS.get("demonstration E1 entries")).toEqual([2]);
  });

  it("clause 9 fails on each listed count of 2 or more typed in each form", () => {
    expect(COUNTS.length).toBeGreaterThanOrEqual(6);
    // The demonstration's two lime competitors are the smallest count the page shows (M7 typed it).
    expect(COUNTS).toContain(2);
    for (const count of COUNTS) {
      expect(fires(`const a = ${count};`, 1), `${count} as a decimal literal`).toBe(true);
      expect(fires(`const a = 0x${count.toString(16)};`, 1), `${count} in hex`).toBe(true);
      expect(fires(`const a = "${count}";`, 4), `${count} as text`).toBe(true);
      expect(fires(`const a = <b>{" "}${count}</b>;`, 5), `${count} in JSX`).toBe(true);
    }
  });

  it.each([
    ["a key in the call", "buildColorPalette({ ...input, swatches: custom });"],
    ["a shorthand key", "buildColorPalette({ ...input, swatches });"],
    ["a string key", 'buildColorPalette({ ...input, "swatches": custom });'],
    ["a computed key", 'buildColorPalette({ ...input, ["swatches"]: custom });'],
    ["an assignment on the input", "input.swatches = custom;"],
  ])("clause 7 fails on a swatches key: %s", (_name, source) => {
    expect(fires(source, 7)).toBe(true);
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
  ])("clause 7 fails on COLOR_SWATCHES: %s", (_name, source) => {
    expect(fires(source, 7)).toBe(true);
    expect(view_(source).join()).toMatch(/COLOR_SWATCHES/);
  });

  it("does not fire on a side-effect import, which binds no name", () => {
    expect(view_('import "@orivilo/intent-engine";')).toEqual([]);
  });

  it("reads the data module outside its two input constants only", () => {
    const hexInside = constants.replace("{}", '{ hex: "#D9F66F", priority: 90, n: 4.5, k: 2 + 2 }');
    expect(data_(hexInside)).toEqual([]);
    expect(data_(`${constants}const a = "#D9F66F";`).join()).toMatch(/colour literal/);
    expect(data_(`${constants}const a = 4.5;`).join()).toMatch(/number literal 4.5/);
    expect(data_(`${constants}const a = ${COUNTS[0]};`).join()).toMatch(/clause 1/);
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

  it("clause 8 fails on a digit in a knowledgePalettes string", () => {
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

describe("the page shows what the engine builds for every palette (clauses 10 to 12)", () => {
  /**
   * The inline style declarations of a markup, as the tag, the property and the value. Clause 11
   * judges all of them but the `width` the Table sets on a column header (`th`).
   */
  const declarations = (markup: string) =>
    [...markup.matchAll(/<(\w+)[^>]*? style="([^"]*)"/g)].flatMap((match) =>
      (match[2] ?? "")
        .split(";")
        .filter((part) => part !== "")
        .map((part) => ({
          tag: match[1] ?? "",
          property: part.slice(0, part.indexOf(":")),
          value: part.slice(part.indexOf(":") + 1),
        })),
    );
  /** The declarations clause 11 judges, with the one the Table sets left out. */
  const judged = (markup: string) =>
    declarations(markup).filter(({ tag, property }) => !(tag === "th" && property === "width"));
  /** The judged declarations whose value is no role value. */
  const foreign = (markup: string, values: readonly string[]) =>
    judged(markup).filter(({ value }) => !values.includes(value));

  it("clause 11 refuses a declaration that is no role value, whatever its property", () => {
    const values = ["#111111", "#EEEEEE"];
    const ok = '<span style="background:#111111"></span><i style="color:#EEEEEE"></i>';
    expect(foreign(ok, values)).toEqual([]);
    // The Table's width on a column header is the one declaration left out.
    expect(foreign('<th style="width:14rem">x</th>', values)).toEqual([]);
    // The refused sample of review task ORV-317-review-2: ModeCell with backgroundColor typed.
    const ground = '<span style="background:#111111;background-color:white"></span>';
    expect(foreign(ground, values).map(({ property }) => property)).toEqual(["background-color"]);
    // A width anywhere but on a column header is judged, and so is any other property.
    expect(foreign('<div style="width:14rem">x</div>', values)).toHaveLength(1);
    expect(foreign('<td style="width:14rem">x</td>', values)).toHaveLength(1);
    expect(foreign('<th style="color:white">x</th>', values)).toHaveLength(1);
    expect(foreign('<span style="opacity:0"></span>', values)).toHaveLength(1);
    expect(foreign('<span style="color:#111111;margin:0"></span>', values)).toHaveLength(1);
    expect(foreign('<b style="color:white"></b>', values)).toHaveLength(1);
    // A value that is a role value of another kind of property is still a role value.
    expect(foreign('<b style="border-color:#111111"></b>', values)).toEqual([]);
  });

  it("clause 10: the counts the page shows come from the engine's lists", () => {
    for (const locale of ["en", "th"] as const) {
      const t = messagesFor(locale).knowledgePalettes;
      const { markup, text } = render(createElement(KnowledgePalettes), locale);
      const limits = textOf(/data-limits[^>]*>(.*?)<\/p>/s.exec(markup)?.[1] ?? "");
      const [before = "", after = ""] = fill(t.limits, {
        count: COLOR_DECISIONS.signature.length,
        names: "{names}",
      }).split("{names}");
      expect(limits.startsWith(before), locale).toBe(true);
      expect(limits.endsWith(after), locale).toBe(true);
      const tabs = [...markup.matchAll(/data-count[^>]*>(\d+)</g)].map((match) => Number(match[1]));
      expect(tabs, locale).toEqual([
        PALETTE_ROLES.length,
        PALETTE_PAIRS.length,
        PALETTE_CHECK_IDS.length,
      ]);
      const e1 = demonstrationPalette().checks.find((check) => check.id === "E1");
      const entries = (e1?.failures ?? []).flatMap(
        (failure) => crowdedFailure(failure)?.entries ?? [],
      );
      const family = messagesFor(locale).business.color.family.lime ?? "";
      expect(entries).toHaveLength(1);
      expect(text, locale).toContain(fill(t.demoText, { family, count: entries[0] ?? -1 }));
      expect(text, locale).toContain(fill(t.failure, { family, count: entries[0] ?? -1 }));
    }
  });

  it.each(PALETTES)("%s: clause 11, every inline style value is a role value", (_name, result) => {
    const values = Object.values(result.roles).flatMap((role) => [role.light, role.dark]);
    for (const panel of [RolesPanel, PairsPanel]) {
      const { markup } = render(createElement(panel, { result }));
      expect(judged(markup).length, panel.name).toBeGreaterThan(0);
      expect(foreign(markup, values), panel.name).toEqual([]);
    }
  });

  afterEach(() => {
    vi.doUnmock("@orivilo/intent-engine");
    vi.resetModules();
  });

  it("clause 12: a curated palette is found by its decision values, not by its position", async () => {
    vi.resetModules();
    vi.doMock("@orivilo/intent-engine", async (importOriginal) => ({
      ...(await importOriginal<Record<string, unknown>>()),
      COLOR_PALETTE_INPUTS: [...COLOR_PALETTE_INPUTS].reverse(),
    }));
    const engine = await import("@orivilo/intent-engine");
    expect(engine.COLOR_PALETTE_INPUTS[0]).toBe(COLOR_PALETTE_INPUTS.at(-1));
    const fresh = await import("./knowledge-palettes.data");
    for (const [name, result] of PALETTES.slice(1)) {
      expect(fresh.curatedPalette(fresh.picksOf(result)), name).toEqual(result);
    }
  });
});

describe("the demonstration shows a failure and no value", () => {
  it("holds the failed check's id and line, and no hex, no swatch and no style (clause 11)", () => {
    const result = demonstrationPalette();
    expect(result.status).toBe("invalid");
    expect(result.roles).toEqual({});
    for (const locale of ["en", "th"] as const) {
      const t = messagesFor(locale).knowledgePalettes;
      const { markup, text } = render(createElement(Demonstration), locale);
      expect(markup).not.toContain("data-swatch");
      expect(markup).not.toContain("style=");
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

describe("knowledge ids are links only when the build holds page 2", () => {
  const result = oriviloPalette();
  /**
   * The knowledge ids the page shows in markup without a screen: a closed row's reasons are not in
   * the markup, so they are rendered through `Reasons` itself, one decision or role at a time, and
   * the contract list is read from the roles panel.
   */
  const reasons = [
    ...Object.values(result.evaluation.decisions).map((decision) => decision?.because ?? []),
    ...Object.values(result.roles).map((role) => role.because),
  ];
  const contract = Object.values(result.contractRoles).flatMap((role) => role.because);
  const renderReasons = (because: readonly string[], link?: (id: string) => string) =>
    render(createElement(Reasons, { rules: [], because, cols: "", link })).markup;
  const anchors = (markup: string) =>
    [...markup.matchAll(/<a ([^>]*)>([^<]*)<\/a>/g)].map((match) => ({
      attributes: match[1] ?? "",
      id: match[2] ?? "",
      href: (/href="([^"]*)"/.exec(match[1] ?? "")?.[1] ?? "").replaceAll("&amp;", "&"),
    }));
  /** The `span` that holds an id as text. */
  const asText = (markup: string, id: string) =>
    new RegExp(`<span[^>]*>${id.replaceAll(".", "\\.")}</span>`).test(markup);

  it(
    "shows every knowledge id as text, and no a element, when the page has no link",
    () => {
      expect(reasons.flat().length).toBeGreaterThan(0);
      expect(contract.length).toBeGreaterThan(0);
      for (const because of reasons) {
        const markup = renderReasons(because);
        expect(markup).not.toMatch(/<a[\s>]/);
        for (const id of because) expect(asText(markup, id), id).toBe(true);
      }
      for (const markup of [
        render(createElement(RolesPanel, { result })).markup,
        render(createElement(KnowledgePalettes)).markup,
      ]) {
        expect(markup).not.toMatch(/<a[\s>]/);
        for (const id of contract) expect(asText(markup, id), id).toBe(true);
      }
    },
    HEAVY_TIMEOUT,
  );

  it("puts each knowledge id in an a whose address names page 2 and that id, when it has the link", () => {
    const check = (markup: string, ids: readonly string[]) => {
      const found = anchors(markup);
      expect(found.map((anchor) => anchor.id)).toEqual(ids);
      for (const anchor of found) {
        expect(anchor.href, anchor.id).toBe(
          `./?path=/story/${ENTRIES_STORY_ID}&args=entry:${entryArg(anchor.id)}`,
        );
        expect(anchor.attributes, anchor.id).toContain('target="_top"');
        expect(anchor.attributes, anchor.id).toContain("text-text-link");
      }
      for (const id of new Set(ids)) expect(asText(markup, id), id).toBe(false);
    };
    for (const because of reasons) check(renderReasons(because, entryAddress), because);
    check(render(createElement(RolesPanel, { result, link: entryAddress })).markup, contract);
    check(render(createElement(KnowledgePalettes, { link: entryAddress })).markup, contract);
  });

  it("the link the page is given decides each address", () => {
    const link = (id: string) => `#${id}`;
    const markup = render(createElement(RolesPanel, { result, link })).markup;
    expect(anchors(markup).map((anchor) => anchor.href)).toEqual(contract.map(link));
    const first = reasons.find((because) => because.length > 0) ?? [];
    expect(anchors(renderReasons(first, link)).map((anchor) => anchor.href)).toEqual(
      first.map(link),
    );
  });

  /**
   * Design E9 and E13 (after the sign-off of PR 292): a link pulls its block padding back and its
   * containers give the box room, each only when the ids are links; without the link the markup is
   * what it was. The id cell of the contract list holds one id in every row today, so its `gap-2`
   * is read here from the markup, with two ids, and not from a play.
   */
  describe("the room a link takes, only when the ids are links", () => {
    const two = ["color.action-is-functional", "color.audit-the-category"];
    const classOf = (markup: string, tag: string, inner: string) =>
      new RegExp(`<${tag} class="([^"]*)"[^>]*>${inner}`).exec(markup)?.[1] ?? "";
    const withLink = renderReasons(two, entryAddress);
    const without = renderReasons(two);
    const panelWith = render(createElement(RolesPanel, { result, link: entryAddress })).markup;
    const panelWithout = render(createElement(RolesPanel, { result })).markup;
    const tokens = (cls: string) => cls.split(" ");

    it("pulls the block padding back on the link, and on nothing else", () => {
      for (const anchor of anchors(withLink)) expect(tokens(anchor.attributes)).toContain("-my-1");
      expect(without).not.toContain("-my-1");
      expect(panelWithout).not.toContain("-my-1");
    });

    it("gives the reason list gap-6 and each item gap-3 with the link, gap-3 and none without", () => {
      const list = classOf(withLink, "ul", '<li class="flex flex-col gap-3"');
      expect(tokens(list)).toContain("gap-6");
      expect(tokens(list)).not.toContain("gap-3");
      expect(withLink.match(/<li class="flex flex-col gap-3"/g)).toHaveLength(two.length);
      const plain = classOf(without, "ul", '<li class="flex flex-col"');
      expect(tokens(plain)).toContain("gap-3");
      expect(tokens(plain)).not.toContain("gap-6");
      expect(without.match(/<li class="flex flex-col"/g)).toHaveLength(two.length);
    });

    it("gives each contract row gap-y-2 and its id cell gap-2 with the link, and neither without", () => {
      const rows = (markup: string) => [
        ...(/data-contract[^>]*>(.*?)<\/ul>/.exec(markup)?.[1] ?? "").matchAll(
          /<li class="([^"]*)"[^>]*>(.*?)<\/li>/g,
        ),
      ];
      const linked = rows(panelWith);
      const plain = rows(panelWithout);
      expect(linked).toHaveLength(Object.keys(result.contractRoles).length);
      expect(plain).toHaveLength(linked.length);
      for (const [, cls, inner] of linked) {
        expect(tokens(cls ?? "")).toContain("gap-y-2");
        expect(inner).toMatch(/<span class="flex flex-col [^"]*\bgap-2\b[^"]*">/);
      }
      for (const [, cls, inner] of plain) {
        expect(tokens(cls ?? "")).not.toContain("gap-y-2");
        expect(inner).not.toMatch(/\bgap-2\b/);
      }
    });
  });
});
