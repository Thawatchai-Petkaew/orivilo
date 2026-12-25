import {
  BUSINESS_EDGES,
  BUSINESS_NODES,
  type BusinessNodeId,
  type BusinessView,
  FOUNDATION_EDGES,
  FOUNDATION_NODES,
  type FoundationNodeId,
} from "@orivilo/intent-engine";
import type { BoardEdge, BoardNode, Graph, PortSpec } from "../components/canvas-board/graph";
import { placeBoard } from "../components/canvas-board/place";
import { DEFAULT_LOCALE, type Locale } from "../i18n/locale";
import type { Messages } from "../i18n/messages/index";
import { nodeTitle } from "./business-text";
import { nodeFrameFor, type RunHeld } from "./node-mark";

/**
 * The business nodes as a present board (ORV-281, ORV-282, ORV-291; ORV-380 design sections 6, 7
 * and 11). A pure function of the view and the catalog: thirteen framed nodes in fill order, which
 * is the Tab order, and one link per require of the engine. A node names its stage, its width and
 * the room of its body; `placeBoard` gives every place, the order of the input ports and the way of
 * every link, from those and the brand's own links alone, never from a line a person draws
 * (ORV-372). Nothing is saved on the board and nothing moves.
 *
 * A node with more than one source gets one input handle per source, named `from-<source>`; a node
 * with one source keeps the single `in`.
 */

/**
 * The brand words are in the view and the run, and their card, step and place on the path are not
 * built yet (ORV-376 task U1): the board leaves them out until then, so none is shown half built.
 */
type OffBoard = "verbal";
type OnBoard = Exclude<FoundationNodeId, OffBoard>;
export const isOnBoard = <N extends string>(id: N): id is Exclude<N, OffBoard> => id !== "verbal";

type NodeRef = BusinessNodeId | OnBoard;

/** The three stages of the board (design 5A.2) with the nodes each holds: told, strategy, identity. */
export const BUSINESS_STAGES: readonly {
  id: "told" | "strategy" | "identity";
  nodes: readonly NodeRef[];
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
const stageOf = (id: NodeRef) =>
  BUSINESS_STAGES.find((stage) => stage.nodes.includes(id))?.id ?? "told";

/**
 * The most each node's body takes, in board px (design sections 11 and 16, measured on the longest
 * case of each), so that nothing moves when a body fills. A node is 320 wide but for the two that
 * hold one drawing and one word.
 */
export const NODE_BOXES: Record<NodeRef, { width: 240 | 320; room: number }> = {
  situation: { width: 320, room: 360 },
  "business-core": { width: 320, room: 360 },
  audience: { width: 320, room: 360 },
  "competitive-frame": { width: 320, room: 248 },
  positioning: { width: 320, room: 416 },
  "identity-frame": { width: 320, room: 496 },
  architecture: { width: 240, room: 296 },
  name: { width: 320, room: 304 },
  "core-idea": { width: 320, room: 368 },
  "logo-type": { width: 240, room: 296 },
  "logo-mark": { width: 320, room: 376 },
  color: { width: 320, room: 320 },
  typography: { width: 320, room: 304 },
};

const ALL_EDGES: ReadonlyArray<readonly [NodeRef, NodeRef]> = [
  ...BUSINESS_EDGES,
  ...FOUNDATION_EDGES.flatMap(([from, to]) =>
    isOnBoard(from) && isOnBoard(to) ? [[from, to] as const] : [],
  ),
];
const PATH: readonly NodeRef[] = [...BUSINESS_NODES, ...FOUNDATION_NODES.filter(isOnBoard)];

/** The board laid out, once: it depends on no view. */
const LAYOUT = placeBoard({
  stages: BUSINESS_STAGES.map((stage) => stage.id),
  nodes: PATH.map((id) => ({ id, stage: stageOf(id), ...NODE_BOXES[id] })),
  links: ALL_EDGES,
});

/** Where each node sits, in board pixels, keyed in path order. */
export const BUSINESS_POSITIONS = LAYOUT.at as Record<NodeRef, { x: number; y: number }>;

const OUT = "out";
const IN = "in";
const from = (id: NodeRef) => `from-${id}`;

/** The edges of the board: ORV-281's six, then the foundation requires whose target the view holds. */
const edgesOf = (view: BusinessView) =>
  ALL_EDGES.filter(
    ([, to]) =>
      (BUSINESS_NODES as readonly string[]).includes(to) ||
      view.foundation.some((node) => node.id === to),
  );

const port = (id: string, label: string): PortSpec => ({ id, kind: "text", label });

/** The ports of one node: its inputs from top to bottom as the lines arrive, and what it gives on. */
function portsOf(
  id: NodeRef,
  edges: ReturnType<typeof edgesOf>,
  m: Messages,
): { inputs: PortSpec[]; outputs: PortSpec[] } {
  const listed = edges.filter(([, to]) => to === id).map(([source]) => source);
  const order = LAYOUT.inputs[id] ?? [];
  const sources = [...listed].sort((a, b) => order.indexOf(a) - order.indexOf(b));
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

export interface BoardGraphOptions {
  /** The language of the lists and times inside a node's words. */
  locale?: Locale | undefined;
  held?: RunHeld | undefined;
  /** The node the next step names. */
  turn?: string | undefined;
  /** That node's action in words, where its step does not hold the usual act (ORV-374 D33). */
  turnWords?: string | undefined;
  unsaved?: ((id: string) => boolean) | undefined;
}

export function boardGraphOf(
  view: BusinessView,
  m: Messages,
  { locale = DEFAULT_LOCALE, held, turn, turnWords, unsaved }: BoardGraphOptions = {},
): Graph {
  const edgeList = edgesOf(view);
  const ids = [...view.nodes, ...view.foundation].map(({ id }) => id).filter(isOnBoard);
  const nodes: BoardNode[] = ids.map((id) => ({
    id,
    type: "orivilo",
    position: BUSINESS_POSITIONS[id],
    data: {
      title: nodeTitle(m, id),
      kind: STAGE_KIND[stageOf(id)],
      size: NODE_BOXES[id].width === 240 ? "sm" : "md",
      // Pictures sit nearer the tray's edge than words.
      pad: id === "color" || id === "logo-mark" ? "media" : "text",
      // A business node opens one view, not pages, so it has no count (decision N1, option a).
      open: {},
      frame: nodeFrameFor(m, locale, view, id, {
        held,
        turn: turn === id,
        turnWords,
        unsaved: unsaved?.(id) ?? false,
      }),
      ...portsOf(id, edgeList, m),
    },
  }));
  const edges: BoardEdge[] = edgeList.map(([source, target]) => {
    const targetHandle = edgeList.filter(([, to]) => to === target).length > 1 ? from(source) : IN;
    const way = LAYOUT.ways[`${source}>${target}`];
    return {
      id: `e:${source}:${OUT}:${target}:${targetHandle}`,
      type: "orivilo",
      source,
      sourceHandle: OUT,
      target,
      targetHandle,
      // The stroke and the port glyphs carry the meaning; pills would crowd Positioning.
      data: { meaning: "input", label: false, ...(way === undefined ? {} : { way }) },
    };
  });
  return { nodes, edges };
}
