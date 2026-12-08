/**
 * Page 2, the knowledge entries (ORV-317 rows 16 to 19, ORV-345): what the page shows is what the
 * engine holds, and the page reads no markdown.
 *
 * Row 16 and 17: the view is rendered without a screen (`renderToStaticMarkup` inside
 * `LocaleProvider`), one entry at a time, in English and in Thai, and its text is compared with the
 * engine's values through the catalog. The expected where-used lists are worked out here from
 * `COLOR_RULES` and ORIVILO's palette, not read from the page's data module.
 *
 * Row 18, `knowledge-page-no-md-1`: `markdownFindings` reads the text of page 2's files through the
 * TypeScript syntax tree (a comment never fires it) and refuses a closed list of four forms. Each
 * finding starts with the number of its clause:
 *  1. an import of `fs`, `node:fs`, `fs/promises` or `node:fs/promises` in each form: a single-line
 *     import, a multi-line import, a side-effect import, a dynamic `import()`, an `export ... from`,
 *     an `import x = require()`, and a `require()` call;
 *  2. an import, an `export ... from` or a dynamic `import()` whose specifier ends in `.md` or holds
 *     `?raw`;
 *  3. `import.meta.glob`, in any call (also as `import.meta["glob"]`);
 *  4. a string literal or a template piece that holds `docs/knowledge` or ends in `.md`.
 * It is a tripwire against a markdown read added by habit, not a proof that none can be written.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { toId } from "storybook/internal/csf";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  COLOR_KNOWLEDGE,
  COLOR_RULES,
  confidenceBasisSchema,
  knowledgeEntrySchema,
  knowledgeKindSchema,
  knowledgeLicenseSchema,
  PALETTE_ROLES,
  sourceSchema,
  type KnowledgeEntry,
} from "@orivilo/intent-engine";
import { LocaleProvider } from "../i18n/LocaleProvider";
import { LOCALES, type Locale } from "../i18n/locale";
import { messagesFor } from "../i18n/messages/index";
import { entryRows } from "./knowledge-entries.data";
import { KnowledgeEntries } from "./knowledge-entries";
import {
  entryAddress,
  entryArg,
  ENTRIES_STORY_ID,
  palettesAddress,
  PALETTES_STORY_ID,
} from "./knowledge-links";
import { oriviloPalette } from "./knowledge-palettes.data";

// ---------- the render ----------

const norm = (text: string) => text.replace(/[ \t\n\r\f]+/g, " ");

/** The text of the markup: each tag a space, the five entities the renderer writes decoded. */
const textOf = (markup: string) =>
  norm(
    markup
      .replace(/<[^>]+>/g, " ")
      .replace(/&#x27;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&"),
  ).trim();

function render(locale: Locale, props: Parameters<typeof KnowledgeEntries>[0] = {}) {
  const markup = renderToStaticMarkup(
    createElement(LocaleProvider, { locale, children: createElement(KnowledgeEntries, props) }),
  );
  return { markup, text: textOf(markup) };
}

/** The rules and the palette roles that cite an entry, worked out from the engine's lists. */
function citedBy(id: string) {
  const palette = oriviloPalette();
  return {
    rules: COLOR_RULES.filter((rule) => rule.because.includes(id)).map((rule) => rule.id),
    roles: [
      ...PALETTE_ROLES.filter((role) => palette.roles[role]?.because.includes(id) === true),
      ...Object.keys(palette.contractRoles).filter((role) =>
        palette.contractRoles[role]?.because.includes(id),
      ),
    ],
  };
}

/** Every tag the markup holds for the element `tag`. */
const tagsOf = (markup: string, tag: string) =>
  [...markup.matchAll(new RegExp(`<${tag}\\b[^>]*>`, "g"))].map((match) => match[0]);

/** Asserts that the page, rendered for this one entry, holds each value as the engine gives it. */
function expectEntryShown(entry: KnowledgeEntry, locale: Locale, rows = entryRows([entry])) {
  const t = messagesFor(locale).knowledgeEntries;
  const { markup, text } = render(locale, { rows });
  const has = (expected: string) => expect(text, expected).toContain(norm(expected));
  const other: Locale = locale === "th" ? "en" : "th";
  /** A line in the page's language, or in the other one with the note, when the code holds only that. */
  const line = (value: KnowledgeEntry["statement"]) => {
    const own = value[locale];
    if (own !== undefined) return has(own);
    has(value[other] ?? "");
    has(t.otherLanguage);
    expect(markup).toContain(`lang="${other}"`);
  };

  has(t.title);
  has(t.note);
  has(entry.id);
  has(`${t.kind} ${t.kindWords[entry.kind]}`);
  has(`${t.severity} ${t.severityWords[entry.severity]}`);
  has(`${t.status} ${t.statusWords[entry.status]}`);
  has(`${t.confidence} ${entry.confidence}`);
  has(`${t.basis} ${t.basisWords[entry.confidenceBasis]}`);
  line(entry.statement);
  has(t.do);
  for (const value of entry.do) line(value);
  has(t.avoid);
  for (const value of entry.avoid) line(value);
  has(t.sources);
  const links = tagsOf(markup, "a");
  for (const source of entry.sources) {
    has(source.title);
    has(t.sourceKindWords[source.kind]);
    has(`${t.licence} ${t.licenceWords[source.license]}`);
    if (source.retrievedAt !== undefined) has(t.retrieved.replace("{date}", source.retrievedAt));
    if (source.url !== undefined) {
      const link = links.find((tag) => tag.includes(`href="${source.url}"`));
      expect(link, `${source.url} is the address of an a element`).toBeDefined();
      expect(link).toContain('target="_blank"');
      expect(link).toContain('rel="noopener noreferrer"');
      has(`${source.url} ${t.newTab}`);
    }
  }
  const used = citedBy(entry.id);
  has(t.whereUsed);
  if (used.rules.length === 0 && used.roles.length === 0) {
    has(`${t.whereUsed} ${t.nobody}`);
    expect(text).not.toContain(t.openPalettes);
  } else {
    has(t.openPalettes);
    has(`${t.rules} ${used.rules.length === 0 ? t.none : used.rules.join(" ")} ${t.roles}`);
    has(`${t.roles} ${used.roles.length === 0 ? t.none : used.roles.join(" ")}`);
  }
  const palettes = links.filter((tag) => tag.includes('target="_top"'));
  expect(palettes).toHaveLength(used.rules.length + used.roles.length);
  for (const tag of palettes) expect(tag).toContain(`href="${palettesAddress()}"`);
}

describe("page 2 shows every knowledge entry as the engine holds it, in both languages", () => {
  for (const locale of LOCALES) {
    it.each(COLOR_KNOWLEDGE.map((entry) => [entry.id, entry] as const))(
      `${locale}: %s`,
      (_id, entry) => {
        expectEntryShown(entry, locale);
      },
    );

    it(`${locale}: the whole page holds one tile per entry, in the engine's order`, () => {
      const { markup } = render(locale);
      const ids = [...markup.matchAll(/data-entry="([^"]+)"/g)].map((match) => match[1]);
      expect(ids).toEqual(COLOR_KNOWLEDGE.map((entry) => entry.id));
    });
  }

  it("the page's data function reads the engine's entries in their order", () => {
    expect(entryRows().map((row) => row.entry)).toEqual([...COLOR_KNOWLEDGE]);
  });

  it("the catalog holds a word for every value of each enum the page shows, in both languages", () => {
    const enums = {
      kindWords: knowledgeKindSchema.options,
      severityWords: knowledgeEntrySchema.shape.severity.options,
      statusWords: knowledgeEntrySchema.shape.status.options,
      basisWords: confidenceBasisSchema.options,
      sourceKindWords: sourceSchema.shape.kind.options,
      licenceWords: knowledgeLicenseSchema.options,
    };
    for (const locale of LOCALES) {
      const t = messagesFor(locale).knowledgeEntries;
      for (const [group, values] of Object.entries(enums)) {
        const words: Record<string, string> = t[group as keyof typeof enums];
        expect(Object.keys(words).sort(), `${locale} ${group}`).toEqual([...values].sort());
        for (const value of values)
          expect(words[value], `${locale} ${group} ${value}`).toBeTruthy();
      }
    }
  });
});

/** One more valid entry than the engine holds: English only, with a date and a link. */
const EXTRA: KnowledgeEntry = knowledgeEntrySchema.parse({
  schemaVersion: "1.0",
  id: "color.follow-the-code-fixture",
  version: 1,
  kind: "pattern",
  status: "verified",
  statement: { en: "A statement the code holds in English only." },
  do: [{ en: "Do the first fixture thing." }],
  avoid: [{ en: "Avoid the first fixture thing." }],
  severity: "must",
  appliesTo: { topics: ["color"], industries: [], audiences: [], personality: {} },
  keywords: ["fixture"],
  sources: [
    {
      kind: "book",
      title: "A fixture book",
      url: "https://example.com/a-fixture-book",
      retrievedAt: "2026-02-03",
      license: "MIT",
    },
  ],
  confidence: 0.35,
  confidenceBasis: "hypothesis",
  verifiedAt: "2026-02-03",
  verifiedBy: "a fixture person",
  relations: [],
});

describe("page 2 follows the code when an entry is added", () => {
  for (const locale of LOCALES) {
    it(`${locale}: the rendered text holds the added entry and the others`, () => {
      const rows = entryRows([...COLOR_KNOWLEDGE, EXTRA]);
      const { markup } = render(locale, { rows });
      expect(markup.match(/data-entry="/g)).toHaveLength(COLOR_KNOWLEDGE.length + 1);
      expect(markup.lastIndexOf('data-entry="color.follow-the-code-fixture"')).toBeGreaterThan(
        markup.lastIndexOf(`data-entry="${COLOR_KNOWLEDGE[COLOR_KNOWLEDGE.length - 1]?.id}"`),
      );
      expectEntryShown(EXTRA, locale, rows.slice(-1));
    });
  }
});

describe("page 2 shows a list with no member as None, and the sentence only when both are empty", () => {
  const entry = COLOR_KNOWLEDGE[0] as KnowledgeEntry;
  it.each([
    ["rules only", ["a.rule"], [] as string[]],
    ["roles only", [] as string[], ["a.role"]],
  ])("%s", (_name, rules, roles) => {
    for (const locale of LOCALES) {
      const t = messagesFor(locale).knowledgeEntries;
      const { text } = render(locale, { rows: [{ entry, rules, roles }] });
      const list = (ids: string[]) => (ids.length === 0 ? t.none : ids.join(" "));
      expect(text).toContain(norm(t.openPalettes));
      expect(text).not.toContain(norm(t.nobody));
      expect(text).toContain(norm(`${t.rules} ${list(rules)} ${t.roles} ${list(roles)}`));
    }
  });
  it("both empty shows the one sentence and nothing else", () => {
    for (const locale of LOCALES) {
      const t = messagesFor(locale).knowledgeEntries;
      const { text } = render(locale, { rows: [{ entry, rules: [], roles: [] }] });
      expect(text).toContain(norm(`${t.whereUsed} ${t.nobody}`));
      expect(text).not.toContain(norm(t.openPalettes));
      expect(text).not.toContain(norm(t.rules));
    }
  });
});

describe("page 2 marks the entry asked for", () => {
  const asked = COLOR_KNOWLEDGE[COLOR_KNOWLEDGE.length - 1] as KnowledgeEntry;

  it("marks that entry and no other, and no entry when none is asked for", () => {
    const { markup } = render("en", { entry: entryArg(asked.id) });
    expect(markup.match(/aria-current="true"/g)).toHaveLength(1);
    const tile = tagsOf(markup, "li").find((tag) => tag.includes(`data-entry="${asked.id}"`));
    expect(tile).toContain('aria-current="true"');
    expect(markup.match(/data-asked-mark/g)).toHaveLength(1);
    expect(render("en").markup).not.toContain("aria-current");
  });
});

/**
 * Design E9 (after the second sign-off of PR 292): the room a link takes on this page. A source's
 * URL link sits 8 px under its meta line and each where-used id list starts 8 px under its term,
 * so a focused link's halo stays 2 px clear of the Thai marks above it. The 12 px between the two
 * lines is the link's own 4 px box on top of that 8; the plays read the ink.
 */
describe("page 2 gives a link room under a line that can hold Thai", () => {
  const tokens = (tag: string) => (/class="([^"]*)"/.exec(tag)?.[1] ?? "").split(" ");
  const withUrl = COLOR_KNOWLEDGE.find((entry) => entry.sources.some((s) => s.url !== undefined));
  const cited = COLOR_KNOWLEDGE.find((entry) => citedBy(entry.id).rules.length > 0);

  it("puts mt-2, not mt-1, on every source link", () => {
    const { markup } = render("en", { rows: entryRows([withUrl as KnowledgeEntry]) });
    const tags = tagsOf(markup, "a").filter((tag) => tag.includes("data-source-link"));
    expect(tags.length).toBeGreaterThan(0);
    for (const tag of tags) {
      expect(tokens(tag)).toContain("mt-2");
      expect(tokens(tag)).not.toContain("mt-1");
    }
  });

  it("puts pt-2, not pt-1, on every where-used id list", () => {
    const { markup } = render("en", { rows: entryRows([cited as KnowledgeEntry]) });
    const lists = tagsOf(markup, "ul").filter((tag) => tag.includes("flex-wrap"));
    expect(lists.length).toBeGreaterThan(0);
    for (const tag of lists) {
      expect(tokens(tag)).toContain("pt-2");
      expect(tokens(tag)).not.toContain("pt-1");
    }
  });
});

describe("the links of the knowledge pages", () => {
  /** Storybook's own rule for an arg value in an address (`parseArgsParam`, storybook 10). */
  const STORYBOOK_ARG = /^[a-zA-Z0-9 _-]*$/;
  const titleOf = (file: string) =>
    /title: "([^"]+)"/.exec(readFileSync(path.join(import.meta.dirname, file), "utf8"))?.[1] ?? "";

  it("an entry id reaches page 2 in a form Storybook accepts, and the form maps back to the id", () => {
    for (const entry of COLOR_KNOWLEDGE) {
      expect(entry.id).not.toMatch(STORYBOOK_ARG);
      expect(entryArg(entry.id)).toMatch(STORYBOOK_ARG);
      expect(entryArg(entry.id).replaceAll("_", ".")).toBe(entry.id);
    }
  });

  it("the addresses name the stories the two titles give, in the top window's manager", () => {
    expect(PALETTES_STORY_ID).toBe(toId(titleOf("knowledge-palettes.stories.tsx"), "Default"));
    expect(ENTRIES_STORY_ID).toBe(toId(titleOf("knowledge-entries.stories.tsx"), "Default"));
    expect(palettesAddress()).toBe(`./?path=/story/${PALETTES_STORY_ID}`);
    const id = (COLOR_KNOWLEDGE[0] as KnowledgeEntry).id;
    expect(entryAddress(id)).toBe(`./?path=/story/${ENTRIES_STORY_ID}&args=entry:${entryArg(id)}`);
  });
});

// ---------- page 2 reads no markdown ----------

const FS_MODULES = new Set(["fs", "node:fs", "fs/promises", "node:fs/promises"]);

/** The findings of `knowledge-page-no-md-1` in one file's text; each starts with its clause number. */
function markdownFindings(source: string, name = "sample.tsx"): string[] {
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const textOfLiteral = (node: ts.Node | undefined) =>
    node !== undefined && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
      ? node.text
      : null;
  const isImportMeta = (node: ts.Node) =>
    ts.isMetaProperty(node) && node.keywordToken === ts.SyntaxKind.ImportKeyword;
  const specifier = (spec: string | null, how: string, markdownToo: boolean) => {
    if (spec === null) return;
    if (FS_MODULES.has(spec)) found.push(`1: ${how} of ${spec}`);
    if (markdownToo && (spec.endsWith(".md") || spec.includes("?raw"))) {
      found.push(`2: ${how} of ${spec}`);
    }
  };
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      specifier(textOfLiteral(node.moduleSpecifier), "an import or export", true);
    } else if (
      ts.isImportEqualsDeclaration(node) &&
      ts.isExternalModuleReference(node.moduleReference)
    ) {
      specifier(textOfLiteral(node.moduleReference.expression), "an import = require", true);
    } else if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        specifier(textOfLiteral(node.arguments[0]), "a dynamic import", true);
      } else if (ts.isIdentifier(node.expression) && node.expression.text === "require") {
        specifier(textOfLiteral(node.arguments[0]), "a require", false);
      }
    } else if (
      (ts.isPropertyAccessExpression(node) && node.name.text === "glob") ||
      (ts.isElementAccessExpression(node) && textOfLiteral(node.argumentExpression) === "glob")
    ) {
      if (isImportMeta(node.expression)) found.push("3: import.meta.glob");
    }
    const piece =
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
        ? node.text
        : null;
    if (piece !== null && (piece.includes("docs/knowledge") || piece.endsWith(".md"))) {
      found.push(`4: a string holding ${piece}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

const PAGE_FILES = [
  "knowledge-entries.tsx",
  "knowledge-entries.data.ts",
  "knowledge-entries.stories.tsx",
  "knowledge-links.ts",
];

describe("page 2 reads no markdown file (fs import in any form, .md or ?raw import, import.meta.glob, docs/knowledge path)", () => {
  it.each(PAGE_FILES)("%s passes", (name) => {
    const source = readFileSync(path.join(import.meta.dirname, name), "utf8");
    expect(markdownFindings(source, name)).toEqual([]);
  });

  /** Clause 1: every module of the closed list, and every form of an import. */
  it.each(["fs", "node:fs", "fs/promises", "node:fs/promises"])(
    "clause 1 refuses a single-line import of %s",
    (module) => {
      expect(markdownFindings(`import { readFileSync } from "${module}";`)).toEqual([
        `1: an import or export of ${module}`,
      ]);
    },
  );
  it.each([
    ["a single-line import", `import fs from "fs";`],
    ["a multi-line import", `import {\n  readFileSync,\n  readdirSync,\n} from "node:fs";`],
    ["a side-effect import", `import "node:fs/promises";`],
    ["a dynamic import()", `const fs = await import("fs/promises");`],
    ["a dynamic import() of a template", "const fs = await import(`node:fs`);"],
    ["an export ... from", `export { readFileSync } from "node:fs";`],
    ["an export * from", `export * from "fs";`],
    ["an import = require()", `import fs = require("fs");`],
    ["a require() call", `const fs = require("node:fs");`],
  ])("clause 1 refuses %s", (_form, source) => {
    expect(markdownFindings(source).filter((f) => f.startsWith("1:"))).toHaveLength(1);
  });
  it("clause 1 lets a module that only starts like one pass", () => {
    expect(
      markdownFindings(`import x from "./fs-helper"; import y from "fs-extra-lookalike";`),
    ).toEqual([]);
    expect(markdownFindings(`const x = require("./fs");`)).toEqual([]);
  });

  /** Clause 2: a `.md` or `?raw` specifier, in each form that can carry one. */
  it.each([
    ["a single-line import of a .md file", `import notes from "./notes.md";`],
    ["a side-effect import of a .md file", `import "./notes.md";`],
    ["a multi-line import of a ?raw file", `import {\n  text,\n} from "./notes.txt?raw";`],
    ["a dynamic import() of a .md file", `const m = await import("./notes.md");`],
    ["a dynamic import() of a ?raw file", `const m = await import("./notes.txt?raw");`],
    ["an export ... from a .md file", `export { default } from "./notes.md";`],
  ])("clause 2 refuses %s", (_form, source) => {
    expect(markdownFindings(source).filter((f) => f.startsWith("2:"))).toHaveLength(1);
  });
  it("clause 2 lets a specifier that only holds md or raw pass", () => {
    expect(markdownFindings(`import a from "./mdx-helper"; import b from "./rawness";`)).toEqual(
      [],
    );
  });

  /** Clause 3: `import.meta.glob` in any call. */
  it.each([
    ["a call", `const files = import.meta.glob("./*.ts");`],
    ["a call with options", `const files = import.meta.glob("./*.ts", { eager: true });`],
    ["a bracket access", `const files = import.meta["glob"]("./*.ts");`],
    ["a reference with no call", `const find = import.meta.glob;`],
  ])("clause 3 refuses %s", (_form, source) => {
    expect(markdownFindings(source)).toEqual(["3: import.meta.glob"]);
  });
  it("clause 3 lets another member of import.meta and another glob pass", () => {
    expect(
      markdownFindings(
        `const u = import.meta.url; const g = glob("./*.ts"); const h = other.glob;`,
      ),
    ).toEqual([]);
  });

  /** Clause 4: a string or a template piece with a path of the knowledge folder or a .md ending. */
  it.each([
    ["a string with docs/knowledge", `const p = "docs/knowledge/K-0001.txt";`],
    ["a string ending in .md", `const p = "notes.md";`],
    ["a template with no substitution", "const p = `docs/knowledge`;"],
    ["a template head", "const p = `docs/knowledge/${id}`;"],
    ["a template middle", "const p = `${a}docs/knowledge${b}`;"],
    ["a template tail ending in .md", "const p = `${id}.md`;"],
  ])("clause 4 refuses %s", (_form, source) => {
    expect(markdownFindings(source).filter((f) => f.startsWith("4:"))).toHaveLength(1);
  });
  it("clause 4 lets a string that only mentions markdown or knowledge pass", () => {
    expect(
      markdownFindings(`const a = "markdown"; const b = "knowledge"; const c = "md";`),
    ).toEqual([]);
  });

  it("a comment never fires it", () => {
    expect(
      markdownFindings(`// import fs from "fs"; docs/knowledge notes.md\nconst a = 1;`),
    ).toEqual([]);
  });
});
