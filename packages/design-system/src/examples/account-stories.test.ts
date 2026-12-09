/**
 * The account example's stories and its source (ORV-347 `account-example-1`, `account-copy-1`, rows
 * 25 and 27; tech notes 8.4 and 16). The stories file is read as source, not run: this project is
 * node only, and the plays run in the storybook project.
 *
 * 1. The closed list: the module's exports are the default meta and the eighteen stories of 8.4,
 *    in that order, nothing else.
 * 2. Each of the nine states has a Thai story and an English one; each story is built by `story(...)`
 *    with its own language, so it carries its language's globals (the Thai story the light toolbar,
 *    the English one the dark toolbar, tech notes 20.4) and the fixture note of its description.
 * 3. The text scan of `account.tsx`: no string literal that holds a letter or a digit stands as a
 *    JSX child (JSX text, `{"..."}` and a template literal) or as the value of `aria-label`, `title`
 *    or `alt` (written `="..."` or `={"..."}`). The red samples below run the scan on one source of
 *    each of those forms.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const here = import.meta.dirname;
const read = (file: string) => readFileSync(path.join(here, file), "utf8");
const parse = (file: string, source: string) =>
  ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

const STATES = [
  "SignedOut",
  "SigningIn",
  "CallbackFailed",
  "Limited",
  "Failed",
  "FailedWithReference",
  "NotConfigured",
  "SignedIn",
  "SignedInNoWorkspaceName",
] as const;

/** Tech notes 8.4, in order. */
const STORIES = STATES.flatMap((state) => [state, `${state}InEnglish`]);

/** The names a source file exports, with the call each `export const` is initialised by. */
function exportsOf(source: string) {
  const sf = parse("account.stories.tsx", source);
  const out: { name: string; callee: string | null; first: string | null }[] = [];
  sf.forEachChild((node) => {
    if (ts.isVariableStatement(node)) {
      if (!node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) return;
      for (const decl of node.declarationList.declarations) {
        const init = decl.initializer;
        const call = init && ts.isCallExpression(init) ? init : null;
        const first = call?.arguments[0];
        out.push({
          name: decl.name.getText(sf),
          callee: call ? call.expression.getText(sf) : null,
          first: first && ts.isStringLiteral(first) ? first.text : null,
        });
      }
    } else if (ts.isExportAssignment(node)) {
      out.push({ name: "default", callee: null, first: null });
    } else if (ts.isExportDeclaration(node) || ts.isFunctionDeclaration(node)) {
      if (
        ts.isExportDeclaration(node) ||
        node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
      )
        out.push({ name: node.getText(sf).slice(0, 40), callee: null, first: null });
    }
  });
  return out;
}

describe("the account stories (rows 25, 27)", () => {
  const source = read("account.stories.tsx");
  const exported = exportsOf(source);

  it("exports the default meta and exactly the eighteen stories of tech notes 8.4, in order", () => {
    expect(exported.map((e) => e.name)).toEqual(["default", ...STORIES]);
    expect(STORIES).toHaveLength(18);
  });

  it("has each of the nine states in Thai and in English", () => {
    const names = exported.map((e) => e.name);
    for (const state of STATES) {
      expect(names, state).toContain(state);
      expect(names, `${state}InEnglish`).toContain(`${state}InEnglish`);
    }
  });

  it("builds each story with `story(...)` in its own language: Thai for the plain name, English for InEnglish", () => {
    for (const { name, callee, first } of exported.filter((e) => e.name !== "default")) {
      expect(callee, name).toBe("story");
      expect(first, name).toBe(name.endsWith("InEnglish") ? "en" : "th");
    }
  });

  it("gives the Thai story the light toolbar and the English one the dark toolbar", () => {
    expect(source).toMatch(/th:\s*\{\s*locale:\s*"th",\s*mode:\s*"light"\s*\}/);
    expect(source).toMatch(/en:\s*\{\s*locale:\s*"en",\s*mode:\s*"dark"\s*\}/);
    expect(source).toContain("globals: GLOBALS[locale]");
  });

  it("says in every description that the data is a fixture and the action never reaches Google", () => {
    const note = /const FIXTURE_NOTE =\s*"([^"]*)"/.exec(source)?.[1] ?? "";
    expect(note).toContain("is a fixture");
    expect(note).toContain("never reaches Google");
    expect(source).toContain("`${what} ${FIXTURE_NOTE}`");
  });
});

// ----- the text scan -----

/** What a UI string is for this scan: a literal that holds a letter or a digit (`{" "}` is not one). */
const holdsText = (text: string) => /[\p{L}\p{N}]/u.test(text);

const NAMED_ATTRIBUTES = new Set(["aria-label", "title", "alt"]);

/** A form the scan found: where, and how the literal stands. */
export interface Found {
  line: number;
  form: string;
}

/** Every string literal, template literal or JSX text that stands as visible or named text. */
export function scanLiterals(file: string, source: string): Found[] {
  const sf = parse(file, source);
  const found: Found[] = [];
  const at = (node: ts.Node, form: string) =>
    found.push({ line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, form });
  const literal = (expr: ts.Expression): string | null =>
    ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)
      ? expr.text
      : ts.isTemplateExpression(expr)
        ? expr.head.text + expr.templateSpans.map((s) => s.literal.text).join("")
        : null;
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node) && holdsText(node.text)) at(node, "JSX text");
    if (
      ts.isJsxExpression(node) &&
      node.expression &&
      (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))
    ) {
      const text = literal(node.expression);
      if (text !== null && holdsText(text)) at(node, "a literal as a child");
    }
    if (ts.isJsxAttribute(node) && NAMED_ATTRIBUTES.has(node.name.getText(sf))) {
      const init = node.initializer;
      if (init && ts.isStringLiteral(init) && holdsText(init.text))
        at(node, `${node.name.getText(sf)}="..."`);
      if (init && ts.isJsxExpression(init) && init.expression) {
        const text = literal(init.expression);
        if (text !== null && holdsText(text)) at(node, `${node.name.getText(sf)}={"..."}`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

describe("the text scan of account.tsx (row 25)", () => {
  it("finds no literal UI string in the example", () => {
    expect(scanLiterals("account.tsx", read("account.tsx"))).toEqual([]);
  });

  // One red sample for each form the scan blocks: JSX text, a string literal as a child, a template
  // literal as a child, and the three named attributes written as a string and as an expression.
  const samples: [string, string][] = [
    ["JSX text", "export const a = <p>Sign in</p>;"],
    ["a literal as a child", 'export const a = <p>{"Sign in"}</p>;'],
    ["a literal as a child", "export const a = <p>{`Sign in`}</p>;"],
    ["a literal as a child", "export const a = <p>{`Sign ${x}`}</p>;"],
    ['aria-label="..."', 'export const a = <i aria-label="Sign in" />;'],
    ['aria-label={"..."}', 'export const a = <i aria-label={"Sign in"} />;'],
    ['title="..."', 'export const a = <i title="Sign in" />;'],
    ['title={"..."}', 'export const a = <i title={"Sign in"} />;'],
    ['alt="..."', 'export const a = <img alt="Sign in" />;'],
    ['alt={"..."}', 'export const a = <img alt={"Sign in"} />;'],
  ];

  it.each(samples)("finds %s", (form, sample) => {
    expect(scanLiterals("sample.tsx", sample).map((f) => f.form)).toEqual([form]);
  });

  it("lets a catalog value, a space and a non-text attribute pass", () => {
    const ok = [
      "export const a = <p>{m.account.signInHeading}</p>;",
      'export const b = <p>{" "}{x}</p>;',
      'export const c = <p lang="en" className="m-0" data-x="Sign in">{x}</p>;',
      "export const d = <i aria-label={m.logo.name} />;",
    ].join("\n");
    expect(scanLiterals("sample.tsx", ok)).toEqual([]);
  });
});

// ORV-350 (rows 7 and 25): the stage's name and its caption are the catalog's two stage keys, the
// stage root carries the one name, and the caption is page text outside it.
describe("the stage's two words in account.tsx (rows 7, 25)", () => {
  const source = read("account.tsx");

  it("names the stage root with account.stageAlt and draws the caption from account.stageCaption", () => {
    expect(source).toMatch(
      /<div[^>]*data-signin-stage[^>]*role="img"[^>]*aria-label=\{account\.stageAlt\}/s,
    );
    expect(source).toMatch(/<p data-stage-caption[^>]*>\s*\{account\.stageCaption\}\s*<\/p>/s);
  });

  it("is red for a literal name or a literal caption (the scan finds both forms)", () => {
    expect(
      scanLiterals(
        "sample.tsx",
        'export const a = <div data-signin-stage role="img" aria-label="Sample work" />;',
      ).map((f) => f.form),
    ).toEqual(['aria-label="..."']);
    expect(
      scanLiterals(
        "sample.tsx",
        "export const a = <p data-stage-caption>Sample work from the ORIVILO brand.</p>;",
      ).map((f) => f.form),
    ).toEqual(["JSX text"]);
  });

  it("no longer says in the stories' description that the stage is not drawn", () => {
    expect(read("account.stories.tsx")).not.toContain("is not drawn in these stories yet");
  });
});

/**
 * The `variant` each `<Backdrop>` of a source is given: `"stage"` for `variant="stage"`, the
 * written text for another form (`variant={"stage"}`, `variant="default"`) and `null` for none.
 */
function backdropVariants(source: string): (string | null)[] {
  const out: (string | null)[] = [];
  const visit = (node: ts.Node) => {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      node.tagName.getText() === "Backdrop"
    ) {
      const attr = node.attributes.properties.find(
        (p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText() === "variant",
      );
      const init = attr?.initializer;
      out.push(!init ? null : ts.isStringLiteral(init) ? init.text : init.getText());
    }
    ts.forEachChild(node, visit);
  };
  visit(parse("sample.tsx", source));
  return out;
}

describe("the stage backdrop in account.tsx (ORV-351 rows 12, 13, 34)", () => {
  it('draws the signed-out view on one Backdrop with variant="stage", and no other backdrop', () => {
    expect(backdropVariants(read("account.tsx"))).toEqual(["stage"]);
  });

  it("is red for a default backdrop, an explicit default, an expression and a second backdrop", () => {
    expect(backdropVariants('const a = <Backdrop className="x">y</Backdrop>;')).toEqual([null]);
    expect(backdropVariants('const a = <Backdrop variant="default" />;')).toEqual(["default"]);
    expect(backdropVariants('const a = <Backdrop variant={"stage"} />;')).toEqual(['{"stage"}']);
    expect(
      backdropVariants('const a = <><Backdrop variant="stage" /><Backdrop variant="stage" /></>;'),
    ).toEqual(["stage", "stage"]);
  });
});

describe("the closed list reader", () => {
  it("finds an extra export, a plain function export and an export list", () => {
    const names = (source: string) => exportsOf(source).map((e) => e.name);
    expect(
      names("export default meta;\nexport const A = story('th');\nexport const Extra = 1;"),
    ).toEqual(["default", "A", "Extra"]);
    expect(names("export function helper() {}")).toHaveLength(1);
    expect(names("const a = 1;\nexport { a };")).toHaveLength(1);
  });
});
