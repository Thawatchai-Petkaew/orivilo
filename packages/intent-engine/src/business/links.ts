import { z } from "zod";
import { BOARD_NODES, type BoardLinkId, type BoardNodeId, type LinkRefusal } from "./board";
import { FOUNDATION_EDGES } from "./foundation-marks";
import { BUSINESS_EDGES } from "./place";

/**
 * The links a person draws between nodes (ORV-372 tech notes section 2): a link means "use this node
 * too when you draft that one", so one that would change nothing is refused. One rule for both
 * sides: the page asks it while a link is dragged, and the server asks it again before it stores
 * one. Pure code, no AI.
 */

/** The most links that a person draws into one node. */
export const NODE_LINKS_MAX = 3;

/**
 * What a node can take beyond what its draft reads already: the closed list of pairs, target first.
 * A new pair needs a line here, an addition to ADR 0009 when it joins two jobs that none names, and
 * no migration.
 */
export const LINK_PAIRS: Readonly<Partial<Record<BoardNodeId, readonly BoardNodeId[]>>> = {
  "logo-mark": ["business-core", "audience", "positioning", "identity-frame"],
};

/**
 * What a node's draft reads (`logoFrameOf`), which the lines on the board do not say. It is not
 * `FOUNDATION_REQUIRES`, which also says what a node has to wait for.
 */
export const DRAFT_READS: Readonly<Partial<Record<BoardNodeId, readonly BoardNodeId[]>>> = {
  "logo-mark": ["name", "core-idea", "logo-type", "color", "typography"],
};

const isPair = (from: BoardNodeId, to: BoardNodeId) => LINK_PAIRS[to]?.includes(from) === true;

const nodeId = z.enum(BOARD_NODES);
/** A link that stands, as its row is read back. A pair that has left the list is no link any more. */
export const boardLinkSchema = z
  .object({ from: nodeId, to: nodeId })
  .strict()
  .refine(({ from, to }) => isPair(from, to));
export type BoardLink = z.infer<typeof boardLinkSchema>;

/** The one id of a link, in a save, in the page's queue and in its history. */
export const linkId = ({ from, to }: BoardLink): BoardLinkId => `${from}>${to}`;

export function linkEnds(id: BoardLinkId): BoardLink {
  const [from, to] = id.split(">") as [BoardNodeId, BoardNodeId];
  return { from, to };
}

/** The brand's own lines, and what the drafts read beside them. */
const BRAND_LINES: readonly BoardLink[] = [
  ...[...BUSINESS_EDGES, ...FOUNDATION_EDGES].map(([from, to]) => ({ from, to })),
  ...BOARD_NODES.flatMap((to) => (DRAFT_READS[to] ?? []).map((from) => ({ from, to }))),
];

/** Whether `node` comes after `source`, along any of the lines. */
function restsOn(node: BoardNodeId, source: BoardNodeId, lines: readonly BoardLink[]): boolean {
  // A set takes what is added while it is walked, and each node once, so a circle ends too.
  const after = new Set<BoardNodeId>([source]);
  for (const at of after) {
    for (const { from, to } of lines) if (from === at) after.add(to);
  }
  return after.has(node);
}

/** Why a link cannot be drawn. `exists` is the page's alone: for the server it is a repeat. */
export type LinkProblem = LinkRefusal | "exists" | "full";

/**
 * Why `from` cannot be linked into `to` on a board with these links, or null when it can: the first
 * reason in the order of the tech notes. It knows the nodes and not what they hold, so it does not
 * say that a source is empty.
 */
export function linkProblem(
  links: readonly BoardLink[],
  from: BoardNodeId,
  to: BoardNodeId,
): LinkProblem | null {
  if (from === to) return "self";
  if (BRAND_LINES.some((line) => line.from === from && line.to === to)) return "used";
  if (restsOn(from, to, [...BRAND_LINES, ...links])) return "circle";
  if (LINK_PAIRS[to] === undefined) return "not-taken";
  // Its text names other brands, and none of them may go into a picture (ADR 0009 point 6).
  if (from === "competitive-frame") return "brands";
  if (!isPair(from, to)) return "no-use";
  const into = links.filter((link) => link.to === to);
  if (into.some((link) => link.from === from)) return "exists";
  return into.length >= NODE_LINKS_MAX ? "full" : null;
}
