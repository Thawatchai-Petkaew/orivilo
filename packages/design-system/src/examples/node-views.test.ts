/**
 * The nine node views keep their words and reach for components only (ORV-325 row 28, tech notes
 * section 58). Rendered on the server inside `LocaleProvider`, as `TaskBar.test.ts` is, with the
 * fixture props of the views' stories, in Thai and in English.
 *
 * 1. The words: `wordsOf(markup)` is the text nodes in document order and the `aria-label` of every
 *    element, with every `aria-hidden="true"` subtree left out (the personality numerals). Each case
 *    is compared with a Vitest snapshot written by the first run on the views before round 3 changed
 *    them, so a view that drops a word or reorders two fields fails here.
 * 2. The source scan: `scanSource` reads the string and template literals of the nine views and of
 *    `foundation-parts.tsx` for a closed list of forms that draw a grey line or reach past the
 *    components: `border-border-subtle`, `border-border-card`, `border-border-control-hover`,
 *    `border-border-strong`, `border-border-disabled`, `border-surface-*`, `divide-*`, `ring-*`,
 *    `outline-*`, `shadow-*` and a class name starting `ds-`, each with any variant prefix
 *    (`hover:`, `md:`). `border-border-control` is allowed in `color-view.tsx`'s `Swatch` and
 *    `Strip` only, four lines, because those edges belong to the user's colour. A comment never
 *    fires the scan, because it reads literals from the syntax tree.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import type { BusinessView, FoundationNode } from "@orivilo/intent-engine";
import { LocaleProvider } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { Strip } from "./color-view";
import {
  aiUnavailableView,
  ENGLISH_READ_VIEW,
  foundationProject,
  POSITIONING_VIEWS,
  SKIPPED_VIEW,
  THAI_READ_VIEW,
} from "./business-fixtures";
import { BusinessNodeView, type PositioningControls } from "./business-node-view";
import {
  allDecided,
  asksAppIcon,
  asksPersonality,
  asksScripts,
  bothCrowded,
  decided,
  fallback,
  gated,
  logoTypeDecided,
  logoTypeLongNameYes,
  logoTypeWaitsForName,
  ownCaution,
  ownColour,
  partly,
  provisional,
  typographyDecided,
  typographyProvisional,
  typographyWaitsAndAsks,
  unchecked,
  waitsForPersonality,
} from "./expression-fixtures";
import {
  answeredEntry,
  CORE_IDEA_TEXT,
  coreIdeaEntry,
  coreIdeaSkippedEntry,
  given,
  givenUnchecked,
  nameEntry,
  FIXTURE_NAME,
  open,
  skippedEntry,
  waiting,
} from "./foundation-fixtures";
import {
  type FoundationControls,
  type FoundationEditor,
  FoundationNodeView,
} from "./foundation-view";
import {
  hostileRoundView,
  logoView,
  pickedAfterColourView,
  pickedOlderRoundView,
  pickedView,
  roundView,
  sourcesOf,
} from "./logo-mark-fixtures";

// ----- the words -----

const VOID = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "source",
  "track",
  "wbr",
]);
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (text: string) =>
  text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (whole, hex, dec, name) =>
    hex !== undefined
      ? String.fromCodePoint(parseInt(hex, 16))
      : dec !== undefined
        ? String.fromCodePoint(Number(dec))
        : (ENTITIES[name as string] ?? whole),
  );

const TAG = /<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|<!--[\s\S]*?-->/g;
/** One phrase span with plain text inside, and between two of them nothing but white space. */
const PHRASES = /^\s*(?:<span(?:\s[^>]*)?>[^<]*<\/span>\s*)+$/;

/**
 * The words of an element that carries `data-phrases` (design R3-I.4 rule A: a label laid out as
 * phrase spans is one piece of words). `from` is the index just after its start tag. The element's
 * inner markup must be direct, plain-text spans and white space between them and nothing else; then
 * the result is its text exactly as the DOM joins it (the spans' texts and the space between them)
 * and the index after its end tag. Any other inner markup (other text, an element that is not a
 * plain span, a span inside a span) returns null and the element is read the ordinary way.
 */
function phrasesAt(markup: string, from: number, name: string) {
  let depth = 1;
  for (const match of markup.slice(from).matchAll(TAG)) {
    if (match[2]?.toLowerCase() !== name) continue;
    const attributes = match[3] ?? "";
    if (match[1] === "/") depth -= 1;
    else if (!attributes.trimEnd().endsWith("/")) depth += 1;
    if (depth > 0) continue;
    const inner = markup.slice(from, from + match.index);
    if (!PHRASES.test(inner)) return null;
    const text = decode(inner.replace(/<[^>]*>/g, ""))
      .replace(/\s+/g, " ")
      .trim();
    return { text, end: from + match.index + match[0].length };
  }
  return null;
}

/**
 * The text nodes of static markup in document order, with each element's `aria-label` read at its
 * start tag, leaving out every subtree that opens with `aria-hidden="true"`. Whitespace runs are one
 * space and an empty node is dropped. An element with a `data-phrases` attribute whose content is
 * its phrase spans only is one entry (see `phrasesAt`).
 */
export function wordsOf(markup: string): string[] {
  const words: string[] = [];
  const stack: Array<{ name: string; hidden: boolean }> = [];
  const hidden = () => stack.some((entry) => entry.hidden);
  const push = (text: string) => {
    const clean = decode(text).replace(/\s+/g, " ").trim();
    if (clean !== "" && !hidden()) words.push(clean);
  };
  let last = 0;
  let skipTo = 0;
  for (const match of markup.matchAll(TAG)) {
    if (match.index < skipTo) continue;
    push(markup.slice(last, match.index));
    last = match.index + match[0].length;
    if (match[2] === undefined) continue;
    const name = match[2].toLowerCase();
    if (match[1] === "/") {
      while (stack.length > 0 && stack.pop()?.name !== name);
      continue;
    }
    const attributes = match[3] ?? "";
    const isHidden = /\saria-hidden="true"/.test(` ${attributes}`);
    const selfClosed = attributes.trimEnd().endsWith("/") || VOID.has(name);
    const phrases =
      !selfClosed && !isHidden && /\sdata-phrases(?:[\s=]|$)/.test(` ${attributes}`)
        ? phrasesAt(markup, last, name)
        : null;
    if (!selfClosed && phrases === null) stack.push({ name, hidden: isHidden });
    const label = /\saria-label="([^"]*)"/.exec(` ${attributes}`);
    if (label?.[1] !== undefined && !hidden() && !(selfClosed && isHidden)) push(label[1]);
    if (phrases !== null) {
      push(phrases.text);
      skipTo = last = phrases.end;
    }
  }
  push(markup.slice(last));
  return words;
}

describe("wordsOf", () => {
  it("reads text in order, reads an aria-label, and leaves out an aria-hidden subtree", () => {
    const markup =
      '<div><h3>One</h3><p>two <bdi>three &amp; four</bdi></p><span aria-hidden="true">4<b>5</b></span>' +
      '<button aria-label="Six">x</button><input aria-label="Seven"/><br/><!-- c --><p>eight</p></div>';
    expect(wordsOf(markup)).toEqual(["One", "two", "three & four", "Six", "x", "Seven", "eight"]);
  });

  // The marker `data-phrases` makes a label of phrase spans one entry. Tripwires on a small sample:
  // (a) a word inside a phrase dropped or changed, (b) the two phrases swapped, (c) the space
  // between them lost, each reads differently from the sample; (d) a marked element that holds
  // other text or another element is read the ordinary way, one entry per text.
  const label = (inner: string) => `<dl><dt data-phrases="">${inner}</dt><dd>x</dd></dl>`;
  const phrase = (a: string, b: string, gap = " ") =>
    label(`<span>${a}</span>${gap}<span>${b}</span>`);
  const sample = phrase("From Everyday and easy", "to Premium");

  it("reads the phrase spans of a marked element as one entry, the space between them kept", () => {
    expect(wordsOf(sample)).toEqual(["From Everyday and easy to Premium", "x"]);
  });

  it("reads a different entry when a word, the order or the space between the phrases changes", () => {
    const same = wordsOf(sample);
    expect(wordsOf(phrase("From Everyday and", "to Premium"))).not.toEqual(same);
    expect(wordsOf(phrase("From Everyday and easy", "to Premier"))).not.toEqual(same);
    expect(wordsOf(phrase("to Premium", "From Everyday and easy"))).not.toEqual(same);
    expect(wordsOf(phrase("From Everyday and easy", "to Premium", ""))).toEqual([
      "From Everyday and easyto Premium",
      "x",
    ]);
  });

  it("reads a marked element that holds other text or elements the ordinary way", () => {
    expect(wordsOf(label("lead <span>From a</span> <span>to b</span>"))).toEqual([
      "lead",
      "From a",
      "to b",
      "x",
    ]);
    expect(wordsOf(label("<span>From a</span> <span>to b</span> tail"))).toEqual([
      "From a",
      "to b",
      "tail",
      "x",
    ]);
    expect(wordsOf(label("<span>From a</span> <b>to b</b>"))).toEqual(["From a", "to b", "x"]);
    expect(wordsOf(label("<span>From <i>a</i></span> <span>to b</span>"))).toEqual([
      "From",
      "a",
      "to b",
      "x",
    ]);
  });
});

const NOOP = () => {};

const noControls = (editor: FoundationEditor): FoundationControls => ({
  pending: null,
  onEnter: NOOP,
  editor,
  onEditor: NOOP,
});

const positioningControls = (editor: PositioningControls["editor"]): PositioningControls => ({
  pending: null,
  onChoose: NOOP,
  onDraft: NOOP,
  editor,
  onEditor: NOOP,
});

function render(locale: Locale, element: ReactElement): string[] {
  return wordsOf(
    renderToStaticMarkup(createElement(LocaleProvider, { locale, children: element })),
  );
}

/** Every foundation view of a project, read-only and with its controls (no editor open). */
function foundationCases(
  name: string,
  locale: Locale,
  view: BusinessView,
): Array<[string, string[]]> {
  const cases: Array<[string, string[]]> = [];
  for (const node of view.foundation) {
    // The brand words have no step yet (ORV-376 U1): nothing of theirs is drawn to record.
    if (node.id === "verbal") continue;
    cases.push([
      `${name} ${node.id} read`,
      render(locale, createElement(FoundationNodeView, { node })),
    ]);
    cases.push([
      `${name} ${node.id} controls`,
      render(locale, createElement(FoundationNodeView, { node, controls: noControls(null) })),
    ]);
  }
  return cases;
}

/** The views whose editor is open, on the project that offers it. */
function editorCases(locale: Locale): Array<[string, string[]]> {
  const view = (id: FoundationNode["id"], source: BusinessView) =>
    source.foundation.find((node) => node.id === id) as FoundationNode;
  const editing = (
    label: string,
    node: FoundationNode,
    editor: FoundationEditor,
  ): [string, string[]] => [
    `editor ${label}`,
    render(locale, createElement(FoundationNodeView, { node, controls: noControls(editor) })),
  ];
  const lineup = [
    { key: 1, name: "Stand-in A", hex: "#112233" },
    { key: 2, name: "", hex: "" },
  ];
  return [
    editing("identity-frame", view("identity-frame", open(locale)), {
      node: "identity-frame",
      person: "",
      never: "",
      axes: { playful: 2, warm: 4 },
    }),
    editing("name", view("name", foundationProject(locale, "agreed")), {
      node: "name",
      name: FIXTURE_NAME,
    }),
    editing("core-idea", view("core-idea", foundationProject(locale, "agreed")), {
      node: "core-idea",
      remember: "",
      statement: "",
    }),
    editing("color lineup", view("color", partly(locale)), {
      node: "color",
      part: "lineup",
      rows: lineup,
    }),
    editing("color own", view("color", decided(locale)), {
      node: "color",
      part: "own",
      hex: "#7A22C7",
    }),
  ];
}

/** The Positioning view and the business nodes, with the gate, read-only and with controls. */
function businessCases(locale: Locale): Array<[string, string[]]> {
  const cases: Array<[string, string[]]> = [];
  const projects: Array<[string, BusinessView]> = [
    ...Object.entries(POSITIONING_VIEWS[locale]).map(([key, view]): [string, BusinessView] => [
      `positioning ${key}`,
      view,
    ]),
    ["read", locale === "th" ? THAI_READ_VIEW : ENGLISH_READ_VIEW],
    ["rule-based", aiUnavailableView(locale, "ai-not-configured")],
    ["skipped intake", SKIPPED_VIEW],
  ];
  for (const [name, view] of projects) {
    for (const node of view.nodes) {
      const props = { node, reading: view.reading, positioning: view.positioning };
      cases.push([
        `${name} ${node.id} read`,
        render(locale, createElement(BusinessNodeView, props)),
      ]);
      cases.push([
        `${name} ${node.id} controls`,
        render(
          locale,
          createElement(BusinessNodeView, { ...props, controls: positioningControls(null) }),
        ),
      ]);
    }
  }
  const agreed = POSITIONING_VIEWS[locale].drafted;
  const positioning = agreed.nodes.find((node) => node.id === "positioning");
  if (positioning !== undefined) {
    for (const [label, editor] of [
      ["write", { option: null, text: "" }],
      ["option", { option: 1, text: "A drafted line" }],
    ] as const) {
      cases.push([
        `positioning editor ${label}`,
        render(
          locale,
          createElement(BusinessNodeView, {
            node: positioning,
            reading: agreed.reading,
            positioning: agreed.positioning,
            controls: positioningControls(editor),
          }),
        ),
      ]);
    }
  }
  return cases;
}

/**
 * The Logo mark view (ORV-339), with its draw and pick given and the image paths of its drafts: the
 * words of each state of `logo-node-1`, so a view that drops a line or reorders two fails here.
 */
function logoCases(locale: Locale): Array<[string, string[]]> {
  const projects: Array<[string, BusinessView]> = [
    ["logo waiting", logoView(locale, "waiting-type")],
    ["logo ready", logoView(locale, "ready")],
    ["logo one colour", logoView(locale, "one-colour")],
    ["logo skipped idea", logoView(locale, "skipped")],
    ["logo round", roundView(locale, "ready")],
    ["logo partial", roundView(locale, "ready", 2)],
    ["logo failed round", roundView(locale, "ready", 0)],
    ["logo picked", pickedView(locale, "ready")],
    ["logo picked after colour", pickedAfterColourView(locale)],
    ["logo picked older round", pickedOlderRoundView(locale)],
    ["logo hostile name", hostileRoundView(locale, true)],
  ];
  return projects.map(([name, view]) => {
    const node = view.foundation.find((n) => n.id === "logo-mark") as FoundationNode;
    const logo = {
      sources: sourcesOf(view),
      onDraw: async () => ({ kind: "drawn" as const }),
      onPick: async () => ({ kind: "picked" as const }),
    };
    return [
      `${name} logo-mark controls`,
      render(locale, createElement(FoundationNodeView, { node, logo })),
    ];
  });
}

function everyCase(locale: Locale): Array<[string, string[]]> {
  const idea = CORE_IDEA_TEXT[locale];
  const projects: Array<[string, BusinessView]> = [
    ["waiting", waiting(locale)],
    ["open", open(locale)],
    ["skipped", foundationProject(locale, "skipped", [skippedEntry, coreIdeaSkippedEntry])],
    ["given", given(locale)],
    ["given unchecked", givenUnchecked(locale)],
    ["architecture yes", foundationProject(locale, "agreed", [answeredEntry(true)])],
    ["architecture no", foundationProject(locale, "agreed", [answeredEntry(false)])],
    ["name", foundationProject(locale, "agreed", [nameEntry(FIXTURE_NAME)])],
    [
      "core idea",
      foundationProject(locale, "agreed", [coreIdeaEntry(idea.statement, idea.remember)]),
    ],
    ["core idea alone", foundationProject(locale, "agreed", [coreIdeaEntry(idea.statement)])],
    ["colour partly", partly(locale)],
    ["colour decided", decided(locale)],
    ["colour gated", gated(locale)],
    ["colour fallback", fallback(locale)],
    ["colour crowded", bothCrowded(locale)],
    ["colour provisional", provisional(locale)],
    ["colour unchecked", unchecked(locale)],
    ["colour asks", asksPersonality(locale)],
    ["colour waits", waitsForPersonality(locale)],
    ["colour own", ownColour(locale)],
    ["colour own caution", ownCaution(locale)],
    ["typography asks", asksScripts(locale)],
    ["typography decided", typographyDecided(locale)],
    ["typography provisional", typographyProvisional(locale)],
    ["typography waits", typographyWaitsAndAsks(locale)],
    ["logo asks", asksAppIcon(locale)],
    ["logo no", logoTypeDecided(locale, false)],
    ["logo yes", logoTypeDecided(locale, true)],
    ["logo long yes", logoTypeLongNameYes(locale)],
    ["logo waits", logoTypeWaitsForName(locale)],
    ["all decided", allDecided(locale)],
  ];
  return [
    ...projects.flatMap(([name, view]) => foundationCases(name, locale, view)),
    ...logoCases(locale),
    ...editorCases(locale),
    ...businessCases(locale),
  ];
}

/**
 * The one line reworded since the snapshot was written: the gate line, by ORV-368 design section 9
 * (drafts do build on an open gate). Both sentences are typed in full, so a further change to the
 * line, or a view that drops it, still fails.
 */
const REWORDED = {
  th: [
    "จุดตัดสินใจ: ขั้นหลังจากนี้ยังไม่นับว่าเสร็จจนกว่าคุณจะเห็นชอบ",
    "จุดตัดสินใจ: ยังไม่มีขั้นใดต่อยอดจากตรงนี้จนกว่าคุณจะเห็นชอบ",
  ],
  en: [
    "A gate: nothing after this counts as done until you agree to it.",
    "A gate: nothing builds on this until you agree to it.",
  ],
} as const;

describe.each(["th", "en"] as const)("the words of the node views, %s", (locale) => {
  const cases = everyCase(locale);

  it("renders at least one case for every view", () => {
    const names = cases.map(([name]) => name);
    for (const node of [
      "identity-frame",
      "architecture",
      "name",
      "core-idea",
      "logo-type",
      "logo-mark",
      "color",
      "typography",
    ]) {
      expect(names.some((name) => name.includes(` ${node} `))).toBe(true);
    }
    expect(names.some((name) => name.includes(" positioning "))).toBe(true);
  });

  it.each(cases)("%s", (name, words) => {
    expect(words.length).toBeGreaterThan(0);
    const [now, stored] = REWORDED[locale];
    expect(words.join("\n").replaceAll(now, stored)).toMatchSnapshot(`${locale}: ${name}`);
  });
});

// ----- the source scan -----

/**
 * The files the scan reads: the ten views (the Logo mark view of ORV-339 among them), the field
 * they share and the account example (ORV-347), which composes components and names no recipe class.
 */
const EXAMPLES = import.meta.dirname;
const SCANNED = [
  ...readdirSync(EXAMPLES).filter((file) => file.endsWith("-view.tsx")),
  "foundation-parts.tsx",
  "account.tsx",
];

const GREY_LINE =
  /(?<![\w:./[-])(?:[\w[\]()=&>*-]+:)*(border-border-(?:subtle|card|control-hover|strong|disabled)|border-surface-[\w-]+|divide-[\w./[\]-]+|ring-[\w./[\]-]+|outline-[\w./[\]-]+|shadow-[\w./[\]-]+|ds-[\w-]+|border-border-control)(?![\w-])/g;

const ALLOWED_FUNCTIONS = new Set(["Swatch", "Strip"]);

/** A form the scan found: the file, the line and the class. */
export interface Finding {
  file: string;
  line: number;
  name: string;
}

/**
 * Every string, template and JSX attribute literal of `source` holding a form of the closed list,
 * as `file:line: class`. Comments are not literals, so they never fire. `border-border-control`
 * is allowed only inside a function named `Swatch` or `Strip` of `color-view.tsx`.
 */
export function scanSource(file: string, source: string): Finding[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: Finding[] = [];
  const insideAllowed = (node: ts.Node): boolean => {
    for (let at: ts.Node | undefined = node; at !== undefined; at = at.parent) {
      if (
        ts.isFunctionDeclaration(at) &&
        at.name !== undefined &&
        ALLOWED_FUNCTIONS.has(at.name.text)
      ) {
        return true;
      }
    }
    return false;
  };
  const read = (node: ts.Node, text: string, offset: number) => {
    for (const match of text.matchAll(GREY_LINE)) {
      const name = match[1] as string;
      if (
        name === "border-border-control" &&
        path.basename(file) === "color-view.tsx" &&
        insideAllowed(node)
      ) {
        continue;
      }
      const at = sf.getLineAndCharacterOfPosition(node.getStart(sf) + offset + (match.index ?? 0));
      found.push({ file: path.basename(file), line: at.line + 1, name });
    }
  };
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      read(node, node.text, 1);
    } else if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      read(node, node.text, 1);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

const show = (findings: Finding[]) => findings.map((f) => `${f.file}:${f.line}: ${f.name}`);

describe("the source scan of the nine views", () => {
  it.each(SCANNED)("%s holds no grey line and no recipe class", (file) => {
    const source = readFileSync(path.join(EXAMPLES, file), "utf8");
    expect(show(scanSource(file, source))).toEqual([]);
  });

  it("scans the ten views, the shared field and the account example", () => {
    expect(SCANNED).toEqual([
      "architecture-view.tsx",
      "business-node-view.tsx",
      "color-view.tsx",
      "core-idea-view.tsx",
      "foundation-view.tsx",
      "identity-frame-view.tsx",
      "logo-mark-view.tsx",
      "logo-type-view.tsx",
      "name-view.tsx",
      "typography-view.tsx",
      "foundation-parts.tsx",
      "account.tsx",
    ]);
  });

  it("allows border-border-control on four lines of color-view.tsx, all in Swatch and Strip", () => {
    const source = readFileSync(path.join(EXAMPLES, "color-view.tsx"), "utf8");
    const lines = source.split("\n").filter((line) => /border-border-control(?![\w-])/.test(line));
    expect(lines).toHaveLength(4);
  });

  it("finds a divider, a recipe class, a variant-prefixed shadow and a stray control edge (tripwire)", () => {
    // Joined here because the lint rule on raw style classes reads this file's literals too.
    const shadow = ["hover:shadow", "md"].join("-");
    const sample = [
      'export const a = <div className="border-t border-border-subtle pt-4" />;',
      'export const b = <div className="ds-row" />;',
      `export const c = \`flex ${shadow} \${x}\`;`,
      'export const d = "divide-y ring-2 outline-none border-surface-sunken";',
      'export const e = "border border-border-control";',
      "// border-border-subtle in a comment is not a literal",
      'export const f = "border-s border-border-control-hover border-border-card border-border-strong border-border-disabled";',
      "export const g = `outline-none`;",
      // A template with two substitutions: its head, its middle and its tail are each read.
      "export const h = `ring-1 ${a} divide-x ${b} outline-1`;",
    ].join("\n");
    expect(show(scanSource("sample-view.tsx", sample))).toEqual([
      "sample-view.tsx:1: border-border-subtle",
      "sample-view.tsx:2: ds-row",
      `sample-view.tsx:3: ${shadow.replace("hover:", "")}`,
      "sample-view.tsx:4: divide-y",
      "sample-view.tsx:4: ring-2",
      "sample-view.tsx:4: outline-none",
      "sample-view.tsx:4: border-surface-sunken",
      "sample-view.tsx:5: border-border-control",
      "sample-view.tsx:7: border-border-control-hover",
      "sample-view.tsx:7: border-border-card",
      "sample-view.tsx:7: border-border-strong",
      "sample-view.tsx:7: border-border-disabled",
      "sample-view.tsx:8: outline-none",
      "sample-view.tsx:9: ring-1",
      "sample-view.tsx:9: divide-x",
      "sample-view.tsx:9: outline-1",
    ]);
  });

  it("lets Swatch and Strip of color-view.tsx keep border-border-control and nothing else", () => {
    const allowed = [
      'function Swatch() { return <i className="border border-border-control" />; }',
      'function Strip() { return <i className="border-s border-border-control" />; }',
      'function Other() { return <i className="border border-border-control" />; }',
    ].join("\n");
    expect(show(scanSource("color-view.tsx", allowed))).toEqual([
      "color-view.tsx:3: border-border-control",
    ]);
    expect(show(scanSource("name-view.tsx", allowed))).toEqual([
      "name-view.tsx:1: border-border-control",
      "name-view.tsx:2: border-border-control",
      "name-view.tsx:3: border-border-control",
    ]);
  });
});

// ORV-346 design 5.2 row P4: only the board's Colour card asks a strip to mark its filled segments.
describe("Strip", () => {
  const roles = { "surface.card": { light: "#FFFFFF", dark: "#1C1915" } } as unknown as Parameters<
    typeof Strip
  >[0]["roles"];
  const props = { roles, paths: ["surface.card", "text.primary"], mode: "light" } as const;

  it("marks no segment unless asked, so the viewer's strips render as before", () => {
    expect(renderToStaticMarkup(createElement(Strip, props))).not.toContain("data-swatch");
  });

  it("marks the filled segment only when asked", () => {
    const markup = renderToStaticMarkup(createElement(Strip, { ...props, markFilled: true }));
    expect(markup.match(/data-swatch="role"/g)).toHaveLength(1);
    expect(markup).toMatch(/data-segment="surface\.card" data-swatch="role"/);
  });
});
