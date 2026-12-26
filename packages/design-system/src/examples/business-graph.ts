import {
  BUSINESS_EDGES,
  type BusinessNodeId,
  type BusinessView,
  FOUNDATION_EDGES,
  type FoundationNodeId,
} from "@orivilo/intent-engine";
import type { BoardEdge, BoardNode, Graph, PortSpec } from "../components/canvas-board/graph";
import type { Messages } from "../i18n/messages/index";
import { nodeTitle } from "./business-text";

/**
 * The business nodes as a present board (ORV-281 design section 6.3, ORV-282 slice 2). A pure
 * function of the view and the catalog: five `CanvasNode`s in ORV-126's fill order, which is the
 * Tab order, and the six edges the engine's `BUSINESS_EDGES` names. Positions are a fixed table
 * (`BUSINESS_POSITIONS`), so a card's label and the next card never meet at any zoom the board
 * allows. Nothing is saved on the board and nothing moves.
 *
 * ORV-291: the foundation nodes of the view follow the business nodes, with one edge per require
 * (`FOUNDATION_EDGES`) whose target the view holds. A node with more than one source gets one input
 * handle per source, named `from-<source>`; a node with one source keeps the single `in`.
 */

/**
 * Where each node sits, in board pixels (ORV-346 design 5A.3): the columns are 472 apart (a card is
 * 320, the edge lane 152, wide enough for the port name pills to clear the next card), 480 before
 * Name (a lane of 160) and 500 before Logo type (180), whose pill "Brand architecture" in English
 * needs the room (the lane before Logo type was 160 until that pill stood 6 world px from Name's
 * handle on CI's fonts, 10.4 on the Mac's).
 * The stages read left to right, told, strategy, identity. Typography sits above Logo mark so no edge
 * runs behind a card and comes out as if that card fed it. A card under another keeps its neighbour's
 * label plus 8 world px (46 at the least first-view zoom, 0.6) below the upper card's tallest foot,
 * the tallest each node reaches in design 5A.3's table: Name 450, Logo mark 200, Brand architecture 720.
 * Brand architecture was 620 until design row P3 moved it: N12's first view frames Brand personality, Positioning,
 * Core idea, Name and the name of stage 02 whole, and at 620 its label started 16 board
 * px under Name's foot, too near for any pan to leave it wholly outside the board box.
 */
export const BUSINESS_POSITIONS: Record<
  BusinessNodeId | FoundationNodeId,
  { x: number; y: number }
> = {
  // Stage 01, what the person told.
  situation: { x: 0, y: 236 },
  "business-core": { x: 472, y: 236 },
  audience: { x: 472, y: 472 },
  "competitive-frame": { x: 472, y: 0 },
  // Stage 02, brand strategy.
  positioning: { x: 944, y: 236 },
  "identity-frame": { x: 1416, y: -200 },
  architecture: { x: 1416, y: 720 },
  name: { x: 1896, y: 450 },
  "core-idea": { x: 1896, y: 220 },
  // Stage 03, visual identity.
  "logo-type": { x: 2396, y: 400 },
  "logo-mark": { x: 2868, y: 200 },
  color: { x: 2396, y: 40 },
  typography: { x: 2868, y: -120 },
};

/** The three stages of the board (design 5A.2) with the nodes each holds: told, strategy, identity. */
export const BUSINESS_STAGES: readonly {
  id: "told" | "strategy" | "identity";
  nodes: readonly (BusinessNodeId | FoundationNodeId)[];
}[] = [
  { id: "told", nodes: ["situation", "competitive-frame", "business-core", "audience"] },
  {
    id: "strategy",
    nodes: ["positioning", "identity-frame", "architecture", "core-idea", "name"],
  },
  { id: "identity", nodes: ["color", "typography", "logo-type", "logo-mark"] },
];

/** The kind each stage's nodes carry (design 5A.1): what the person told, directions, made things. */
const STAGE_KIND = { told: "knowledge", strategy: "direction", identity: "artifact" } as const;
const kindOf = (id: NodeRef) =>
  STAGE_KIND[BUSINESS_STAGES.find((stage) => stage.nodes.includes(id))?.id ?? "told"];

/**
 * The nodes whose value fixed rules work out from their sources (design 5A.1): the edges into them
 * read "derived from". Logo mark is drawn by a model from its sources, so its edges stay input.
 */
const DERIVED_TARGETS: readonly NodeRef[] = ["logo-type", "color", "typography"];

const OUT = "out";
const IN = "in";
type NodeRef = BusinessNodeId | FoundationNodeId;
const from = (id: NodeRef) => `from-${id}`;

/** The edges of the board: ORV-281's six, then the foundation requires whose target the view holds. */
const edgesOf = (view: BusinessView): ReadonlyArray<readonly [NodeRef, NodeRef]> => [
  ...BUSINESS_EDGES,
  ...FOUNDATION_EDGES.filter(([, to]) => view.foundation.some((node) => node.id === to)),
];

const port = (id: string, label: string): PortSpec => ({ id, kind: "text", label });

/**
 * The top-to-bottom order of a node's input ports where it is not the order of the edge list
 * (design 2.2): the upper source enters the upper port, so no two edges cross at the card. The
 * engine lists Brand architecture's requires in ORV-126's order, Situation first; Situation sits
 * below Positioning on the board. Core idea lists Positioning first, and Brand personality sits
 * above it. Colour lists Competitive frame first; Brand personality sits above it. Logo type lists
 * Brand architecture first; Name sits above it. Logo mark lists Core idea first, and Core idea
 * sits above Logo type (ORV-339 design B2).
 */
const INPUT_ORDER: Partial<Record<NodeRef, readonly NodeRef[]>> = {
  architecture: ["positioning", "situation"],
  "core-idea": ["identity-frame", "positioning"],
  "logo-type": ["name", "architecture"],
  "logo-mark": ["core-idea", "logo-type"],
  color: ["identity-frame", "competitive-frame"],
};

/** The ports of one node: what it takes in from the nodes before it, and what it gives on. */
function portsOf(
  id: NodeRef,
  edges: ReturnType<typeof edgesOf>,
  m: Messages,
): { inputs: PortSpec[]; outputs: PortSpec[] } {
  const listed = edges.filter(([, to]) => to === id).map(([source]) => source);
  const order = INPUT_ORDER[id];
  const sources =
    order === undefined ? listed : [...listed].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const feeds = edges.some(([source]) => source === id);
  return {
    // A node with several sources has one input per source, each labelled by the node it comes from.
    inputs:
      sources.length > 1
        ? sources.map((source) => port(from(source), nodeTitle(m, source)))
        : sources.map((source) => port(IN, nodeTitle(m, source))),
    outputs: feeds ? [port(OUT, nodeTitle(m, id))] : [],
  };
}

export function boardGraphOf(
  view: BusinessView,
  m: Messages,
  /** The nodes being made now: their card takes the ring and the lines into it the light. */
  making: ReadonlySet<string> = new Set(),
): Graph {
  const edgeList = edgesOf(view);
  const nodes: BoardNode[] = [...view.nodes, ...view.foundation].map((node) => ({
    id: node.id,
    type: "orivilo",
    position: BUSINESS_POSITIONS[node.id],
    data: {
      title: nodeTitle(m, node.id),
      kind: kindOf(node.id),
      size: "md",
      pad: "text",
      // A business node opens one view, not pages, so it has no count (decision N1, option a).
      open: {},
      ...(making.has(node.id) ? { status: "running" as const } : {}),
      ...portsOf(node.id, edgeList, m),
    },
  }));
  const edges: BoardEdge[] = edgeList.map(([source, target]) => {
    const targetHandle = edgeList.filter(([, to]) => to === target).length > 1 ? from(source) : IN;
    return {
      id: `e:${source}:${OUT}:${target}:${targetHandle}`,
      type: "orivilo",
      source,
      sourceHandle: OUT,
      target,
      targetHandle,
      // The stroke and the port glyphs carry the meaning; pills would crowd Positioning.
      data: { meaning: DERIVED_TARGETS.includes(target) ? "derived" : "input", label: false },
    };
  });
  return { nodes, edges };
}
