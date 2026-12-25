/**
 * Page 3, the node map (ORV-317 rows 20 and 21, ORV-345): what the page shows is what the engine's
 * lists hold, and it follows the code when a node is added.
 *
 * The view is rendered without a screen (`renderToStaticMarkup` inside `LocaleProvider`), in English
 * and in Thai, and its text is compared with the engine's lists through the catalog. The expected
 * values are worked out here from the exports (`BUSINESS_EDGES`, `FOUNDATION_REQUIRES`,
 * `MARK_NUMBERS`, `BUSINESS_POSITIONS`, the guidebook lists, `COLOR_RULES`, `COLOR_KNOWLEDGE`), not
 * read from the page's data module.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  BUSINESS_EDGES,
  BUSINESS_NODES,
  COLOR_KNOWLEDGE,
  COLOR_RULES,
  FOUNDATION_NODES,
  FOUNDATION_REQUIRES,
  GUIDEBOOK_FOUNDATION,
  GUIDEBOOK_LEAD,
  GUIDEBOOK_NOT_HELD,
  GUIDEBOOK_VISUAL,
  MARK_NUMBERS,
} from "@orivilo/intent-engine";
import { LocaleProvider } from "../i18n/LocaleProvider";
import { LOCALES, type Locale } from "../i18n/locale";
import { fill, messagesFor } from "../i18n/messages/index";
import { BUSINESS_POSITIONS } from "./business-graph";
import { listOfNodes, listOfWords, nodeTitle } from "./business-text";
import { palettesAddress } from "./knowledge-links";
import { KnowledgeNodeMap } from "./knowledge-node-map";
import { nodeMap } from "./knowledge-node-map.data";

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

function render(locale: Locale, props: Parameters<typeof KnowledgeNodeMap>[0] = {}) {
  const markup = renderToStaticMarkup(
    createElement(LocaleProvider, { locale, children: createElement(KnowledgeNodeMap, props) }),
  );
  return { markup, text: textOf(markup) };
}

/** The markup of each node's tile (inside its `li`) and of the apart section, cut out of the page. */
function sectionsOf(markup: string, ids: readonly string[]) {
  const apartAt = markup.indexOf("<section");
  const tagStart = (id: string) => markup.lastIndexOf("<li", markup.indexOf(`data-node="${id}"`));
  const starts = ids.map(tagStart);
  expect(starts.every((at) => at >= 0)).toBe(true);
  const tiles = ids.map((_id, i) => {
    const tile = markup.slice(starts[i], starts[i + 1] ?? apartAt);
    return tile.slice(tile.indexOf(">") + 1);
  });
  return { tiles, apart: markup.slice(apartAt) };
}

/** Asserts that each part is in the text, in this order. */
function expectInOrder(text: string, parts: readonly string[]) {
  let from = 0;
  for (const part of parts) {
    const at = text.indexOf(norm(part), from);
    expect(at, `"${part}" follows in order`).toBeGreaterThanOrEqual(from);
    from = at + part.length;
  }
}

// What the engine's lists give, worked out from the exports.

const NODES = [...BUSINESS_NODES, ...FOUNDATION_NODES] as string[];

const requiresOf = (id: string): readonly string[] =>
  (BUSINESS_NODES as readonly string[]).includes(id)
    ? BUSINESS_EDGES.filter(([, to]) => to === id).map(([from]) => from)
    : ((FOUNDATION_REQUIRES as Record<string, readonly string[]>)[id] ?? []);

const APART = [
  ...new Set([
    ...GUIDEBOOK_LEAD,
    ...GUIDEBOOK_FOUNDATION,
    ...GUIDEBOOK_VISUAL,
    ...GUIDEBOOK_NOT_HELD,
  ]),
].filter((id) => !NODES.includes(id));

const rulesOf = (id: string) => COLOR_RULES.filter((rule) => rule.topic === id).map((r) => r.id);
const knowledgeOf = (id: string) =>
  COLOR_KNOWLEDGE.filter((entry) => entry.appliesTo.topics.includes(id as never)).map((e) => e.id);

describe("page 3 shows every node and link the engine's lists hold, in both languages", () => {
  for (const locale of LOCALES) {
    const m = messagesFor(locale);
    const t = m.knowledgeNodeMap;

    it(`${locale}: the title and the note`, () => {
      const { text } = render(locale);
      expectInOrder(text, [t.title, t.note]);
    });

    it.each(NODES.map((id) => [id] as const))(`${locale}: node %s`, (id) => {
      const { markup } = render(locale);
      const { tiles } = sectionsOf(markup, NODES);
      const tile = tiles[NODES.indexOf(id)] as string;
      const text = textOf(tile);
      const name = nodeTitle(m, id as Parameters<typeof nodeTitle>[1]);
      const requires = requiresOf(id);
      const number = (MARK_NUMBERS as Record<string, number | undefined>)[id];
      const rules = rulesOf(id);
      const knowledge = knowledgeOf(id);
      expectInOrder(text, [
        name,
        id,
        number === undefined ? t.noNumber : fill(t.number, { number: String(number) }),
        ...(requires.length === 0
          ? [t.requiresNothing]
          : [t.requires, listOfNodes(m, locale, requires as never)]),
        id in BUSINESS_POSITIONS ? t.hasView : t.noView,
        ...(rules.length === 0 ? [] : [t.rules, rules.join(" ")]),
        ...(knowledge.length === 0 ? [] : [t.knowledge, knowledge.join(" ")]),
        ...(rules.length === 0 && knowledge.length === 0 ? [] : [t.open]),
      ]);
      // The other view line and the other requires wording are absent.
      // In Thai the line for no view holds the words of the line for one, so it is taken out first.
      if (id in BUSINESS_POSITIONS) expect(text).not.toContain(norm(t.noView));
      else expect(text.replace(norm(t.noView), "")).not.toContain(norm(t.hasView));
      expect(text.includes(norm(t.requiresNothing))).toBe(requires.length === 0);
      expect(text.includes(norm(t.noNumber))).toBe(number === undefined);
      // The colour node's lists, and the link only where a rule or an entry sits.
      expect(text.includes(norm(t.rules))).toBe(rules.length > 0);
      expect(text.includes(norm(t.knowledge))).toBe(knowledge.length > 0);
      const links = [...tile.matchAll(/<a\b[^>]*>/g)].map((match) => match[0]);
      expect(links).toHaveLength(rules.length + knowledge.length > 0 ? 1 : 0);
      for (const link of links) {
        expect(link).toContain(`href="${palettesAddress()}"`);
        expect(link).toContain('target="_top"');
      }
    });

    it(`${locale}: one tile per node in the code's order, then the apart section with no link`, () => {
      const { markup } = render(locale);
      const ids = [...markup.matchAll(/data-node="([^"]+)"/g)].map((match) => match[1]);
      expect(ids).toEqual(NODES);
      const { apart } = sectionsOf(markup, NODES);
      const text = textOf(apart);
      const words: Record<string, string> = {
        "logo-mark": m.business.node.logoMark,
        ...Object.fromEntries(
          Object.entries(m.business.guidebook.notHeld).map(([id, lines]) => [id, lines.title]),
        ),
      };
      expectInOrder(text, [
        t.apartTitle,
        t.apartNote,
        ...APART.flatMap((id) => [words[id] as string, id]),
      ]);
      expect(apart.match(/data-apart-id="/g)).toHaveLength(APART.length);
      expect(apart).not.toMatch(/<a\b/);
    });
  }

  it("the page draws a list: no board and no line between nodes", () => {
    const { markup } = render("en");
    expect(markup).not.toContain("react-flow");
    expect(markup).not.toContain("<svg");
  });

  it("the catalog holds the same keys and placeholders in both languages, with the no-break space as an escape", () => {
    const [th, en] = [messagesFor("th").knowledgeNodeMap, messagesFor("en").knowledgeNodeMap];
    expect(Object.keys(th)).toEqual(Object.keys(en));
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(th[key].match(/\{\w+\}/g), key).toEqual(en[key].match(/\{\w+\}/g));
    }
    expect(th.number).toBe("โหนดที่\u00a0{number}");
    expect(en.number).toBe("Node\u00a0{number}");
    expect(th.note).toContain("เอน\u2060จิน");
    expect(th.apartNote).toContain("เอน\u2060จิน");
  });
});

describe("page 3 follows the code when a node is added", () => {
  const added = "fixture-node";
  const alone = "fixture-step";
  const lists = {
    foundation: [...FOUNDATION_NODES, added],
    foundationRequires: {
      ...FOUNDATION_REQUIRES,
      typography: [...FOUNDATION_REQUIRES.typography, "color"],
      [added]: ["color", "typography"],
    },
    numbers: { ...MARK_NUMBERS, [added]: 99 },
    guidebook: [
      [...GUIDEBOOK_LEAD],
      [...GUIDEBOOK_FOUNDATION],
      [...GUIDEBOOK_VISUAL],
      [...GUIDEBOOK_NOT_HELD, alone],
    ],
  };

  for (const locale of LOCALES) {
    const m = messagesFor(locale);
    const t = m.knowledgeNodeMap;

    it(`${locale}: the added node, its require, its number and the added apart id show`, () => {
      const ids = [...NODES, added];
      const { markup } = render(locale, { map: nodeMap(lists) });
      const { tiles, apart } = sectionsOf(markup, ids);
      expect([...markup.matchAll(/data-node="([^"]+)"/g)].map((match) => match[1])).toEqual(ids);
      // The new node has no word in the catalog, so its id stands alone as its name; it is no key
      // of the board's table, so it has no view; it requires two nodes, as one line.
      expectInOrder(textOf(tiles[ids.indexOf(added)] as string), [
        added,
        fill(t.number, { number: "99" }),
        t.requires,
        listOfNodes(m, locale, ["color", "typography"]),
        t.noView,
      ]);
      expect(textOf(tiles[ids.indexOf(added)] as string).split(added)).toHaveLength(2);
      // A require added to an existing node shows in its line, in the code's order.
      expectInOrder(textOf(tiles[ids.indexOf("typography")] as string), [
        t.requires,
        listOfNodes(m, locale, [...FOUNDATION_REQUIRES.typography, "color"]),
      ]);
      expectInOrder(textOf(apart), [alone]);
      expect(textOf(apart).split(alone)).toHaveLength(2);
      expect(apart.match(/data-apart-id="/g)).toHaveLength(APART.length + 1);
    });

    it(`${locale}: a required node with no word in the catalog shows its id in the line`, () => {
      const unknown = "fixture-root";
      const ids = [...NODES];
      const { markup } = render(locale, {
        map: nodeMap({
          foundationRequires: { ...FOUNDATION_REQUIRES, typography: ["identity-frame", unknown] },
        }),
      });
      const { tiles } = sectionsOf(markup, ids);
      expectInOrder(textOf(tiles[ids.indexOf("typography")] as string), [
        t.requires,
        listOfWords(locale, [m.business.node.identityFrame, unknown]),
      ]);
    });
  }

  it("a node named in two lists, and an apart id named in two lists, each show once", () => {
    const map = nodeMap({
      foundation: [...FOUNDATION_NODES, BUSINESS_NODES[0]],
      guidebook: [
        [...GUIDEBOOK_LEAD, "fixture-twice"],
        [...GUIDEBOOK_FOUNDATION, "fixture-twice"],
        [...GUIDEBOOK_VISUAL],
        [...GUIDEBOOK_NOT_HELD, "fixture-twice"],
      ],
    });
    const { markup } = render("en", { map });
    expect([...markup.matchAll(/data-node="([^"]+)"/g)].map((match) => match[1])).toEqual(NODES);
    expect(markup.match(/data-apart-id="fixture-twice"/g)).toHaveLength(1);
    expect(map.apart).toEqual(["fixture-twice", ...APART]);
  });

  it("a node with only a rule, or only an entry, shows that list and the link, and not the other list", () => {
    for (const locale of LOCALES) {
      const t = messagesFor(locale).knowledgeNodeMap;
      const ids = [...NODES];
      const rulesOnly = render(locale, {
        map: nodeMap({
          rules: [{ id: "fixture.rule", topic: "audience" }],
          knowledge: [],
        }),
      });
      const audience = textOf(
        sectionsOf(rulesOnly.markup, ids).tiles[ids.indexOf("audience")] ?? "",
      );
      expectInOrder(audience, [t.rules, "fixture.rule", t.open]);
      expect(audience).not.toContain(norm(t.knowledge));
      expect(rulesOnly.markup.match(/<a\b/g)).toHaveLength(1);
      const entryOnly = render(locale, {
        map: nodeMap({
          rules: [],
          knowledge: [{ id: "fixture.entry", appliesTo: { topics: ["positioning"] } }],
        }),
      });
      const positioning = textOf(
        sectionsOf(entryOnly.markup, ids).tiles[ids.indexOf("positioning")] ?? "",
      );
      expectInOrder(positioning, [t.knowledge, "fixture.entry", t.open]);
      expect(positioning).not.toContain(norm(t.rules));
      expect(entryOnly.markup.match(/<a\b/g)).toHaveLength(1);
    }
  });

  it("a node the code numbers not at all shows the no-number line, and one with no rule or entry has no link", () => {
    const map = nodeMap({ numbers: {} });
    expect(map.nodes.every((node) => node.number === undefined)).toBe(true);
    const { text, markup } = render("en", { map });
    const t = messagesFor("en").knowledgeNodeMap;
    expect(text.split(t.noNumber)).toHaveLength(NODES.length + 1);
    expect(text).not.toContain("Node\u00a0");
    expect(markup.match(/<a\b/g)).toHaveLength(1);
  });
});
