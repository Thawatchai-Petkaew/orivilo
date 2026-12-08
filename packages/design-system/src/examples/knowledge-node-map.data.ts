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
import type { Locale } from "../i18n/locale";
import type { Messages } from "../i18n/messages/index";
import { BUSINESS_POSITIONS } from "./business-graph";
import { listOfNodes, listOfWords, nodeTitle } from "./business-text";

/**
 * What page 3 shows (ORV-317 `node-map-source-1`): the nodes of the engine's lists in their order,
 * what each requires, its number, whether the board holds a view of it, its rules and knowledge
 * entries, and the ids the brand guidebook names that are no node. Nothing is typed here; every
 * value is read from the exports when the page renders. `nodeMap` takes its lists as arguments,
 * with the exports as defaults, so a test can pass one more node and one more require.
 */

/** The lists `nodeMap` reads; each defaults to the engine's export (or the board's position table). */
export type NodeLists = {
  /** `BUSINESS_NODES`, first in the page's order. */
  business: readonly string[];
  /** `FOUNDATION_NODES`, after the business nodes. */
  foundation: readonly string[];
  /** `BUSINESS_EDGES`: `[from, to]`, the requires of a business node. */
  businessEdges: ReadonlyArray<readonly [string, string]>;
  /** `FOUNDATION_REQUIRES`: the requires of a foundation node. */
  foundationRequires: Readonly<Record<string, readonly string[]>>;
  /** `MARK_NUMBERS`: the number of the nodes the code numbers. */
  numbers: Readonly<Record<string, number>>;
  /** `BUSINESS_POSITIONS`: a node has a view on the board when it is a key of it. */
  positions: Readonly<Record<string, unknown>>;
  /** The four guidebook lists, in order; the ids that are no node are the apart list. */
  guidebook: ReadonlyArray<readonly string[]>;
  /** `COLOR_RULES`: a rule belongs to the node its `topic` names. */
  rules: ReadonlyArray<{ id: string; topic: string }>;
  /** `COLOR_KNOWLEDGE`: an entry belongs to every node its `appliesTo.topics` names. */
  knowledge: ReadonlyArray<{ id: string; appliesTo: { topics: readonly string[] } }>;
};

/** One node of the map, as the code holds it. */
export type NodeItem = {
  id: string;
  /** The ids of the nodes it requires, in the code's order; empty for a starting point. */
  requires: string[];
  /** Its number in `MARK_NUMBERS`, or `undefined` when the code gives none. */
  number: number | undefined;
  /** Whether the board draws a view of it. */
  hasView: boolean;
  /** The ids of the rules whose topic is the node, in the order of the list. */
  rules: string[];
  /** The ids of the knowledge entries that apply to the node, in the order of the list. */
  knowledge: string[];
};

export type NodeMap = {
  nodes: NodeItem[];
  /** The guidebook ids that are no node, each once, in the order first met. */
  apart: string[];
};

const ENGINE_LISTS: NodeLists = {
  business: BUSINESS_NODES,
  foundation: FOUNDATION_NODES,
  businessEdges: BUSINESS_EDGES,
  foundationRequires: FOUNDATION_REQUIRES,
  numbers: MARK_NUMBERS,
  positions: BUSINESS_POSITIONS,
  guidebook: [GUIDEBOOK_LEAD, GUIDEBOOK_FOUNDATION, GUIDEBOOK_VISUAL, GUIDEBOOK_NOT_HELD],
  rules: COLOR_RULES,
  knowledge: COLOR_KNOWLEDGE,
};

const has = (record: object, key: string) => Object.hasOwn(record, key);

/** The map's nodes and the apart ids; a list not given is the engine's. */
export function nodeMap(lists: Partial<NodeLists> = {}): NodeMap {
  const l: NodeLists = { ...ENGINE_LISTS, ...lists };
  const ids = [...new Set([...l.business, ...l.foundation])];
  const isBusiness = new Set(l.business);
  const nodes = ids.map((id): NodeItem => {
    const requires = isBusiness.has(id)
      ? l.businessEdges.filter(([, to]) => to === id).map(([from]) => from)
      : [...(has(l.foundationRequires, id) ? (l.foundationRequires[id] ?? []) : [])];
    return {
      id,
      requires,
      number: has(l.numbers, id) ? l.numbers[id] : undefined,
      hasView: has(l.positions, id),
      rules: l.rules.filter((rule) => rule.topic === id).map((rule) => rule.id),
      knowledge: l.knowledge
        .filter((entry) => entry.appliesTo.topics.includes(id))
        .map((e) => e.id),
    };
  });
  const known = new Set(ids);
  const apart = [...new Set(l.guidebook.flat())].filter((id) => !known.has(id));
  return { nodes, apart };
}

/**
 * The name of a node in the catalog's existing words `business.node.*`, or `undefined` when the
 * catalog has no word for the id (a node the code adds before the catalog does).
 */
export function nodeName(m: Messages, id: string): string | undefined {
  // The id is a string here, so a node the catalog does not know reads as undefined, never throws.
  return nodeTitle(m, id as Parameters<typeof nodeTitle>[1]);
}

/**
 * The nodes a node requires as one line: `listOfNodes`, the line the board reads, when the catalog
 * has a word for each; otherwise the same list with the id alone for a node with no word.
 */
export function requiresLine(m: Messages, locale: Locale, requires: readonly string[]): string {
  const names = requires.map((id) => nodeName(m, id));
  if (names.every((name) => name !== undefined)) {
    return listOfNodes(m, locale, requires as Parameters<typeof listOfNodes>[2]);
  }
  return listOfWords(
    locale,
    requires.map((id) => nodeName(m, id) ?? id),
  );
}

/**
 * The word of an apart id: `business.node.logoMark` for `logo-mark`, `business.guidebook.notHeld.<id>.title`
 * for the ids the guidebook does not hold, and `undefined` for an id with no word (it shows alone).
 */
export function apartWord(m: Messages, id: string): string | undefined {
  if (id === "logo-mark") return m.business.node.logoMark;
  const notHeld: Readonly<Record<string, { title: string } | undefined>> =
    m.business.guidebook.notHeld;
  return has(notHeld, id) ? notHeld[id]?.title : undefined;
}
