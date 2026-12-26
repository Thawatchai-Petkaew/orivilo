"use client";

import {
  applyEdgeChanges,
  applyNodeChanges,
  Background,
  BackgroundVariant,
  type Connection,
  type EdgeChange,
  type EdgeTypes,
  type FinalConnectionState,
  MarkerType,
  type NodeChange,
  type NodeTypes,
  type ProOptions,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useReactFlow,
  useStore,
  useStoreApi,
} from "@xyflow/react";
import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { type Locale, pick } from "../../i18n/locale";
import { useLocale, useMessages } from "../../i18n/LocaleProvider";
import { fill, type Messages } from "../../i18n/messages/index";
import { deleteMessage } from "./delete-message";
import { CANVAS_WORDS, type EdgeMeaning } from "../../tokens/canvas";
import { tokens } from "../../tokens/index";
import {
  type CommandId,
  type CommandScope,
  commandAvailable,
  commandById,
  commandForKey,
  shortcutsOf,
} from "../../commands/index";
import { CanvasContextMenu, type ContextTarget } from "../canvas-context-menu/CanvasContextMenu";
import { CanvasControls } from "../canvas-controls/CanvasControls";
import { CanvasConnectionLine, CanvasEdge } from "../canvas-edge/CanvasEdge";
import { CanvasNode } from "../canvas-node/CanvasNode";
import { NODE_MENU_EVENT } from "../canvas-node/FramedNode";
import { CommandMenu, type CommandMenuMode } from "../command-menu/CommandMenu";
import { openContextMenuAt } from "../context-menu/ContextMenu";
import { cx } from "../cx";
import { EmptyState } from "../empty-state/EmptyState";
import { ArtifactIcon } from "../icons";
import { LoadingState } from "../loading-state/LoadingState";
import { MiniMap } from "../mini-map/MiniMap";
import { NodeGroup } from "../node-group/NodeGroup";
import { ShortcutSheet } from "../shortcut-sheet/ShortcutSheet";
import {
  addNoteNext,
  type AlignEdge,
  alignSelected,
  type Clipboard,
  copySelection,
  cutSelection,
  detachIfOutside,
  distributeSelected,
  duplicateSelected,
  groupSelected,
  isGroup,
  pasteClipboard,
  reorderSelected,
  selectOnly,
  toggleCollapseSelected,
  toggleLockSelected,
  ungroup,
  ungroupSelected,
} from "./arrange";
import {
  BoardContext,
  type BoardContextValue,
  WholeViewContext,
  type BoardTool,
  type CommandContext,
  type JumpOptions,
  type KeyboardConnecting,
} from "./context";
import {
  type BoardEdge,
  type BoardNode,
  connectedHandles,
  connectionProblem,
  connectTargets,
  disconnectNode,
  edgeFor,
  edgeLabel,
  type Graph,
  neighbours,
  nodeFrameOf,
  nodeLabel,
  nodeOpenLabel,
  nudgeSelected,
  portOf,
  removeFromGraph,
  selectAll,
  setEdgeMeaning,
} from "./graph";
import { usePillLayout } from "./pill-layout";

export type { CommandContext, JumpOptions } from "./context";

export type BoardVariant = "edit" | "present";
export type BoardGround = "board" | "none" | "window";

/** Where the small map and the library's name stand, in px from the board's end and foot. */
export interface BoardCorner {
  end: number;
  bottom: number;
}

/** The part of the board nothing covers, as the room on each side of it in px. */
export interface BoardFree {
  top: number;
  end: number;
  bottom: number;
  start: number;
}

export interface CanvasBoardProps {
  graph: Graph;
  /** The whole next graph after any change; the shell owns the document (spec E4-2). */
  onChange?: ((graph: Graph) => void) | undefined;
  /**
   * A registry command the board cannot complete itself: `board.add-node` (with the position),
   * `node.rename`, `node.open` and `node.mention` (with the node), `board.undo`, `board.redo`, `app.toggle-mode`,
   * `panel.toggle-inspector`, `panel.toggle-library`.
   */
  onCommand?: ((command: CommandId, context: CommandContext) => void) | undefined;
  /** The shell's history: undo and redo are offered only when it says it can (spec E4-3). */
  canUndo?: boolean | undefined;
  canRedo?: boolean | undefined;
  /** `present` shows the board read-only: nothing moves, connects or deletes. */
  variant?: BoardVariant | undefined;
  /**
   * `none` draws no ground, line or radius on this board's own root and renders neither the
   * read-only words, the status line nor React Flow's credit; the dots stay. A present board only
   * (it throws on an edit board, whose status line is its live region). A board inside one of its
   * nodes is its own CanvasBoard and keeps its own ground and credit. The host makes the board inert.
   *
   * `window` (ORV-379) is the board as the window's own ground, a present board only: `surface.board`
   * with dots 24 px apart on screen, no line, radius or read-only words, the status line for a screen
   * reader only. A drag or a two-finger scroll moves it, a press with a slip of up to 3 px opens a
   * card, a pinch, Ctrl or Cmd with a scroll and a mouse wheel zoom round the pointer. Its chrome's
   * controls are the view set, and `minimap={false}` draws neither the map nor its button.
   */
  ground?: BoardGround | undefined;
  /** With `ground="window"`: where the small map and the library's name stand. */
  corner?: BoardCorner | undefined;
  /**
   * The part of the board nothing covers. Fits frame into it, a fit zooms 100 percent at most, and
   * the zoom buttons zoom round its middle. Without it the board's own panels are measured.
   */
  free?: BoardFree | undefined;
  loading?: boolean | undefined;
  /** The region's accessible name. */
  label: string;
  /** Shown and announced in the board's status line (generation status from the shell). */
  status?: string | undefined;
  emptyText?: string | undefined;
  /** The consumer's action for an empty board, usually a Button that adds a node. */
  emptyAction?: ReactNode;
  /** Rich node body; a node's `summary` renders when this returns nothing. */
  renderBody?: ((node: BoardNode) => ReactNode) | undefined;
  /** Fit every node into the part of the board no panel covers, on mount; on by default. */
  fitView?: boolean | undefined;
  /** The controls, context menu, command menu and shortcut sheet; on by default (E4-3). */
  chrome?: boolean | undefined;
  /** `auto` (default) shows the minimap from ten nodes; Shift+M and the control override it. */
  minimap?: "auto" | boolean | undefined;
  className?: string | undefined;
  /** Panels placed over the board (E4-3 onward). */
  children?: ReactNode;
  /**
   * Called with the id of a node whose data has `open` (ORV-274): on a double click, on Enter or
   * Space while the node has focus (the key never reaches `node.open` or the pan key), and on a
   * single click on a present board, where nothing drags. Without it, or on a node without `open`,
   * every key and click does what it did before. On an edit board `node.open` stays reachable from
   * the node toolbar and the context menu.
   */
  onNodeOpen?: ((id: string) => void) | undefined;
  /**
   * The person chose another node in a framed node's menu and the view moved to it (ORV-380): a
   * host that frames the board itself leaves the view alone from then on.
   */
  onNodeJump?: ((id: string) => void) | undefined;
}

/**
 * React Flow's own option that renders no credit (ORV-347 D14, tech notes section 6): the library's
 * licence is MIT, and its makers ask commercial users who hide it to subscribe, which is the
 * owner's to weigh. One object, so the prop's identity never changes between renders.
 */
const HIDE_ATTRIBUTION: ProOptions = { hideAttribution: true };
const NO_GROUND_ON_EDIT =
  "CanvasBoard: ground none is for a present board; an edit board's status line is its live region (ORV-347 D5)";
const NO_WINDOW_ON_EDIT = "CanvasBoard: ground window is for a present board (ORV-379)";
/**
 * How far a press may slip and still be a press, in screen pixels (ORV-379 design 5). React Flow
 * reads a press as a drag past this distance, so 3 lets 3 px open a card and 4 move the board.
 */
const PRESS_SLIP = 3;
/** React Flow's own step of one zoom button. */
const ZOOM_STEP = 1.2;
/** The keys that turn a scroll into a zoom. */
const ZOOM_KEYS = ["Meta", "Control"];
/** A scroll of this many pixels straight up or down is a turn of a mouse wheel, not two fingers. */
const WHEEL_NOTCH = 100;
/** What a browser adds to `wheelDeltaY` for one step of a mouse wheel. */
const WHEEL_STEP = 120;
/** A scroll with no event for this long has ended: the next one is read anew. */
const GESTURE_GAP = 150;
/** How the window board takes the hand (ORV-379 design 5). */
const WINDOW_FEEL = {
  panOnScroll: true,
  zoomActivationKeyCode: ZOOM_KEYS,
  paneClickDistance: PRESS_SLIP,
  nodeClickDistance: PRESS_SLIP,
  autoPanOnNodeFocus: false,
  // No selection box, also not with Shift: the board only shows.
  selectionKeyCode: null,
};

const NODE_TYPES: NodeTypes = { orivilo: CanvasNode, group: NodeGroup };
const EDGE_TYPES: EdgeTypes = { orivilo: CanvasEdge };
/** How near a fitting port pulls the line being drawn (ORV-57), in screen pixels. */
const CONNECTION_RADIUS = 40;
/** The most a board zooms in, for the `maxZoom` of the flow and for the fit's top padding. */
const MAX_ZOOM = 2;
/** The least a board zooms out, for the `minZoom` of the flow and for the jump's free band. */
const MIN_ZOOM = 0.25;
/** Under this zoom a framed node is seen from far (ORV-380): 14 px of its name is under 9.1. */
export const FAR_ZOOM = 0.65;
/** The screen px the far name takes over its card: the 20 px mark and the 4 px under it. */
const FAR_NAME_REACH = 24;
/** The most a fit into a named free part zooms in. */
const FREE_MAX_ZOOM = 1;

/**
 * The bottom padding of a jump to one node, in screen pixels. `bottom` is the padding that keeps the
 * node clear of the bottom panels and the task bar. When the free band left between `top` and
 * `bottom` is shorter than the node at the zoom floor, xyflow centres the node in a band with no room
 * and it lands off the board (ORV-325 C1), so the band is cut to the node's own height and the node
 * sits at the top of it, inside the board. Any other band is left as it is. A board shorter than the
 * node at the floor cannot hold it, so it keeps `bottom` too.
 */
export const jumpBottomPadding = (
  height: number,
  top: number,
  bottom: number,
  nodeHeight: number,
  minZoom: number,
) => {
  const shown = nodeHeight * minZoom;
  if (height - top - bottom >= shown) return bottom;
  if (height - top < shown) return bottom;
  return Math.floor(height - top - shown);
};

/** Under this board width the status line can lie over a node the fit centres (ORV-329 P2). */
const NARROW_BOARD = 480;

/**
 * Narrows a selector to the board's own elements: not one inside the viewport of the board it is
 * read from, where the body of a node can hold a board of its own with its own credit and status
 * line (ORV-350 V1). Without it that board's panel counted as a cover of this one and the fit fell
 * to the zoom floor. `:scope` is the board the query runs on, so a board that is itself inside
 * another's node still finds its own panels.
 */
const OWN = ":not(:scope .react-flow__viewport *)";

/** xyflow's own padding on one side for a number padding `base` of `extent` (V): floor((V - V / (1 + p)) / 2). */
const xyflowSide = (extent: number, base: number) => Math.floor((extent - extent / (1 + base)) / 2);

/**
 * How far up from the board's foot the bottom panels, the task bar and, on a board under 480 px
 * wide, the status line cover it, in screen pixels. The status line counts at its one-line height
 * whether or not it holds text at the moment (an empty line has no padding and no border): the two
 * insets, the node body's line and the 2 px of border, the sum `--_clear` of the recipes uses. On a
 * wider board it lies clear of the nodes a fit centres, so it adds nothing there.
 */
const boardCover = (board: HTMLElement, rect: DOMRect) => {
  const overlays = [
    ...board.querySelectorAll<HTMLElement>(`.react-flow__panel.bottom${OWN}, .ds-taskbar${OWN}`),
  ];
  const covers = overlays.map((o) => rect.bottom - o.getBoundingClientRect().top);
  const pill =
    rect.width < NARROW_BOARD ? board.querySelector<HTMLElement>(`.ds-board__status${OWN}`) : null;
  if (pill) {
    const style = getComputedStyle(pill);
    const inset = parseFloat(style.getPropertyValue("--ds-space-inset-sm"));
    const oneLine = 2 * inset + parseFloat(style.lineHeight) + 2;
    covers.push(rect.bottom - (pill.getBoundingClientRect().bottom - oneLine));
  }
  return Math.max(0, ...covers);
};

/**
 * Whether a jump to one node finds the board too short for it: the free band under xyflow's top
 * margin and above the bottom cover (`boardCover`) is less than the node at the zoom floor, the
 * first test of `jumpBottomPadding`. `nodeHeight` is the node's own height in board units. The
 * board and the task bar share this rule: the bar folds its open list first when it says short
 * (ORV-329 P1), and `freePadding` reads the same cover.
 */
export const jumpRoom = (board: HTMLElement, nodeHeight: number): { short: boolean } => {
  const rect = board.getBoundingClientRect();
  const y = xyflowSide(rect.height, 0.5);
  const covered = y + Math.ceil(boardCover(board, rect));
  return { short: rect.height - y - covered < nodeHeight * MIN_ZOOM };
};

/** One grid unit, from `space.grid-gap`; nudge, snap and the dot pitch share it. */
export const GRID_UNIT = (() => {
  const token = tokens.get("semantic", "space.grid-gap");
  if (!token) throw new Error("semantic space.grid-gap missing");
  return parseFloat(String(tokens.resolve(token, "light").value));
})();

/** The minimap appears on its own from this many nodes (catalog MiniMap). */
export const MINIMAP_FROM = 10;

/** React Flow's hidden descriptions and live messages from the catalog, with keys from the registry. */
function ariaFor(m: Messages, locale: Locale) {
  const keysOf = (id: CommandId) => shortcutsOf(id).join(m.board.or);
  const node = fill(m.board.aria.node, {
    nudge: keysOf("selection.nudge").replaceAll("Arrow", ""),
    connect: keysOf("node.connect"),
    connectLabel: pick(commandById("node.connect").label, locale),
    remove: keysOf("selection.delete"),
    deselect: keysOf("selection.deselect"),
  });
  return {
    "node.a11yDescription.default": node,
    "node.a11yDescription.keyboardDisabled": node,
    "node.a11yDescription.ariaLiveMessage": ({
      direction,
      x,
      y,
    }: {
      direction: string;
      x: number;
      y: number;
    }) => fill(m.board.aria.nodeMoved, { direction, x, y }),
    "edge.a11yDescription.default": fill(m.board.aria.edge, {
      remove: keysOf("edge.delete"),
      kinds: ["edge.kind-input", "edge.kind-reference", "edge.kind-derived"]
        .map((id) => shortcutsOf(id as CommandId)[0])
        .join(" "),
      deselect: keysOf("selection.deselect"),
    }),
    "handle.ariaLabel": m.board.aria.handle,
  };
}

const DIRECTION_KEY: Record<string, keyof Messages["board"]["direction"]> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};
const DIRECTION_DELTA: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

const ALIGN_OF: Partial<Record<CommandId, AlignEdge>> = {
  "selection.align-left": "left",
  "selection.align-right": "right",
  "selection.align-top": "top",
  "selection.align-bottom": "bottom",
};

/** What the present variant may still run: viewing and finding, never editing (spec AC 17). */
const PRESENT_ALLOWED = new Set<CommandId>([
  "board.zoom-in",
  "board.zoom-out",
  "board.zoom-100",
  "board.zoom-to-fit",
  "board.zoom-to-selection",
  "board.pan-mode",
  "board.select-mode",
  "board.toggle-minimap",
  "board.command-menu",
  "board.search",
  "board.shortcut-sheet",
  "node.jump-upstream",
  "node.jump-downstream",
  "app.open-context-menu",
  "app.toggle-mode",
]);

/** Commands the shell completes (spec E4-3 rule "one runner"; the panels of E4-4). */
const SHELL_COMMANDS = new Set<CommandId>([
  "board.add-node",
  "node.rename",
  "node.open",
  "node.mention",
  "panel.toggle-inspector",
  "panel.toggle-library",
  "board.undo",
  "board.redo",
  "app.toggle-mode",
]);

function isTextInput(el: Element | null): boolean {
  if (!el) return false;
  return el.matches("input, textarea, select, [contenteditable=''], [contenteditable='true']");
}

function markerColour(edge: BoardEdge): string {
  if (edge.data?.invalid) return "var(--cmp-edge-stroke-invalid)";
  if (edge.data?.stale) return "var(--cmp-edge-stroke-stale)";
  if (edge.selected) return "var(--cmp-edge-stroke-selected)";
  return "var(--cmp-edge-stroke)";
}

const MEANING_OF: Partial<Record<CommandId, EdgeMeaning>> = {
  "edge.kind-input": "input",
  "edge.kind-reference": "reference",
  "edge.kind-derived": "derived",
};

/**
 * The dots of a present board, at a fixed pitch on screen (ORV-274): the pitch and the dot size
 * are divided by the zoom, so React Flow's own multiplication by the zoom cancels. Only this
 * child renders again when the zoom changes. An edit board keeps the plain Background.
 */
function PresentGround({ dot }: { dot: number }) {
  const zoom = useStore((s) => s.transform[2]);
  return <Background variant={BackgroundVariant.Dots} gap={GRID_UNIT / zoom} size={dot / zoom} />;
}

/**
 * The Intent Studio board (ADR 0004): React Flow for viewport, drag, selection, connection and
 * focus order; every visual value from the board, node, port and edge tokens; every key from the
 * command registry. Controlled: the shell passes the graph and receives the next one. One runner
 * (`runCommand`) serves the keyboard, the node toolbar, the controls, both menus and the sheet.
 */
export function CanvasBoard(props: CanvasBoardProps) {
  return (
    <ReactFlowProvider>
      <Board {...props} />
    </ReactFlowProvider>
  );
}

function Board({
  graph,
  onChange,
  onCommand,
  canUndo = false,
  canRedo = false,
  variant = "edit",
  ground = "board",
  corner,
  free,
  loading = false,
  label,
  status,
  emptyText,
  emptyAction,
  renderBody,
  fitView = true,
  chrome = true,
  minimap = "auto",
  className,
  children,
  onNodeOpen,
  onNodeJump,
}: CanvasBoardProps) {
  if (ground === "none" && variant !== "present") throw new Error(NO_GROUND_ON_EDIT);
  if (ground === "window" && variant !== "present") throw new Error(NO_WINDOW_ON_EDIT);
  const readOnly = variant === "present";
  const bare = ground === "none";
  const windowed = ground === "window";
  const locale = useLocale();
  const m = useMessages();
  const aria = useMemo(() => ariaFor(m, locale), [m, locale]);
  const flow = useReactFlow<BoardNode, BoardEdge>();
  const wrapper = useRef<HTMLElement>(null);
  const store = useStoreApi();
  const wholeView = useContext(WholeViewContext);
  const framed = graph.nodes.some((n) => nodeFrameOf(n.data) !== undefined);
  // `--_zi` (1 / zoom) lives on the root, so an edge keeps its width and dash length on screen at
  // every zoom (ORV-274). It is written from the store, not from render: the board does not render
  // again on a zoom.
  useLayoutEffect(() => {
    const root = wrapper.current;
    if (!root) return;
    let written = 0;
    const write = () => {
      const zoom = store.getState().transform[2];
      if (zoom === written) return;
      written = zoom;
      root.style.setProperty("--_zi", String(1 / zoom));
      // Under this zoom a framed node's name is not read in its header, so it stands over the card.
      root.toggleAttribute("data-far", framed && zoom < FAR_ZOOM);
    };
    write();
    return store.subscribe(write);
  }, [store, framed]);
  // A present board draws a pill only where it is whole and clear of every card, dot and kept pill
  // (ORV-280 rows 20 and 21).
  usePillLayout(wrapper, readOnly);
  // The working copy: React Flow fires edge and node changes for one deletion in two calls in one
  // tick, so each handler reads and writes here; `rendered` is the graph of the last render, the
  // basis for "what was connected before this deletion".
  const graphRef = useRef(graph);
  graphRef.current = graph;
  const rendered = useRef(graph);
  rendered.current = graph;
  // Set when a delete leaves no node, to the ids that were on the board; the effect below moves
  // focus off the vanished node once the host's graph has none, in whichever commit that is.
  const focusWhenEmpty = useRef<ReadonlySet<string> | null>(null);
  const [message, setMessage] = useState("");
  const [connecting, setConnecting] = useState<KeyboardConnecting | null>(null);
  const [tool, setTool] = useState<BoardTool>("select");
  const [snap, setSnap] = useState(true);
  const [minimapOverride, setMinimapOverride] = useState<boolean | null>(null);
  const [commandMenu, setCommandMenu] = useState<CommandMenuMode | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [menuTarget, setMenuTarget] = useState<ContextTarget>({ kind: "board" });
  // The board's own clipboard (spec AC 12): never the system clipboard.
  const [clipboard, setClipboard] = useState<Clipboard | null>(null);

  // When a delete leaves no node and focus fell to the body, the board keeps the keyboard (the
  // form line of a cut) and Tab reaches the empty form's action in page order, after the toolbar
  // and the attribution link (`empty-board-1`). A host may apply the delete after the board's own
  // commit, so the flag waits while the graph holds only nodes it was set from, and clears when
  // the graph has no node (the move runs) or gains a node it did not have (the host went its own
  // way, as after a refused delete).
  useEffect(() => {
    const pending = focusWhenEmpty.current;
    if (!pending) return;
    if (graph.nodes.length > 0) {
      if (graph.nodes.some((n) => !pending.has(n.id))) focusWhenEmpty.current = null;
      return;
    }
    focusWhenEmpty.current = null;
    // Focus is on the body, or still on a node element that React Flow is about to take out.
    const active = document.activeElement;
    if (active === null || active === document.body || active.closest(".react-flow__node")) {
      wrapper.current?.focus();
    }
  });

  // A new status from the shell replaces whatever the board last said.
  useEffect(() => {
    setMessage("");
  }, [status]);

  // The override is for this board state; a new document starts from the rule again. On the window
  // ground `false` says there is no room for the map, and the person's choice outlasts it.
  useEffect(() => {
    if (!windowed) setMinimapOverride(null);
  }, [minimap, windowed]);

  const noMap = windowed && minimap === false;
  const minimapShown = noMap
    ? false
    : (minimapOverride ?? (minimap === "auto" ? graph.nodes.length >= MINIMAP_FROM : minimap));

  const emit = useCallback(
    (next: Graph) => {
      graphRef.current = next;
      onChange?.(next);
    },
    [onChange],
  );

  const titleOf = (id: string) => graphRef.current.nodes.find((n) => n.id === id)?.data.title ?? id;

  // The node data reads whether a handler exists, never which one: an inline handler from a page
  // would otherwise remap every node on each render (ORV-280 review S1).
  const canOpen = Boolean(onNodeOpen);

  const nodes = useMemo(
    () =>
      graph.nodes.map((n) => {
        const locked = n.data.status === "locked";
        const group = n.type === "group";
        return {
          ...n,
          type: group ? ("group" as const) : ("orivilo" as const),
          ariaLabel:
            n.ariaLabel ??
            (n.data.open ? nodeOpenLabel(n.data, locale) : nodeLabel(n.data, locale)),
          // The popup attribute says a gesture opens a dialog, so it is set only when the board has a
          // handler to open it (ORV-280 D9).
          ...(n.data.open && canOpen
            ? { domAttributes: { ...n.domAttributes, "aria-haspopup": "dialog" as const } }
            : {}),
          // A group frame is a ground: it sits under the edges and their pills, so no pill is cut at
          // its frame; its children draw above the edges (ORV-280 D3). Bring to front still wins.

          // A group frame is a ground: it sits under the edges and their pills, so no pill is cut at
          // its frame; its children draw above the edges (ORV-280 D3). Bring to front still wins.
          ...(group && n.zIndex === undefined ? { zIndex: -1 } : {}),
          draggable: !readOnly && !locked && (n.draggable ?? true),
          connectable: !readOnly && !locked && !group,
          deletable: !readOnly && !locked,
        };
      }),
    [graph.nodes, readOnly, locale, canOpen],
  );

  const edges = useMemo(
    () =>
      graph.edges.map((e) => ({
        ...e,
        type: "orivilo" as const,
        ariaLabel: edgeLabel(e, graph.nodes, locale),
        deletable: !readOnly,
        // A present board draws no arrow head: the port glyph at each end shows the direction.
        ...(readOnly
          ? {}
          : {
              markerEnd: {
                type: MarkerType.ArrowClosed,
                color: markerColour(e),
                width: 14,
                height: 14,
              },
            }),
      })),
    [graph.edges, graph.nodes, readOnly, locale],
  );

  const onNodesChange = useCallback(
    (changes: NodeChange<BoardNode>[]) => {
      const g = graphRef.current;
      const removed = changes.filter((c) => c.type === "remove").map((c) => c.id);
      const kept = changes.filter((c) => c.type !== "remove");
      let next: Graph = { nodes: applyNodeChanges(kept, g.nodes), edges: g.edges };
      if (removed.length > 0) {
        next = removeFromGraph(next, { nodeIds: removed }, rendered.current.edges);
      }
      emit(next);
    },
    [emit],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange<BoardEdge>[]) => {
      const g = graphRef.current;
      const removed = changes.filter((c) => c.type === "remove").map((c) => c.id);
      const kept = changes.filter((c) => c.type !== "remove");
      let next: Graph = { nodes: g.nodes, edges: applyEdgeChanges(kept, g.edges) };
      if (removed.length > 0) next = removeFromGraph(next, { edgeIds: removed });
      emit(next);
    },
    [emit],
  );

  /**
   * Deleting a group ungroups it and keeps every node inside (spec AC 11): the group leaves the
   * graph here, its children stay, and React Flow removes only what is left in the list.
   */
  const onBeforeDelete = useCallback(
    ({ nodes: n, edges: e }: { nodes: BoardNode[]; edges: BoardEdge[] }) => {
      const groups = n.filter(isGroup);
      if (groups.length === 0) return Promise.resolve(true);
      const groupIds = new Set(groups.map((g) => g.id));
      let next = graphRef.current;
      for (const g of groups) next = ungroup(next, g.id);
      emit(next);
      const names = groups.map((g) => g.data.title).join(", ");
      setMessage(fill(m.board.ungrouped, { names }));
      const keep = n.filter(
        (x) => !groupIds.has(x.id) && !(x.parentId && groupIds.has(x.parentId) && !x.selected),
      );
      const keptIds = new Set(keep.map((x) => x.id));
      // Edges React Flow gathered for the children stay with them; only selected edges and
      // edges of nodes that still go are removed.
      const edges = e.filter((x) => x.selected || keptIds.has(x.source) || keptIds.has(x.target));
      return Promise.resolve({ nodes: keep, edges });
    },
    [emit],
  );

  const onDelete = useCallback(
    ({ nodes: n, edges: e }: { nodes: BoardNode[]; edges: BoardEdge[] }) => {
      if (n.length === 0 && e.length === 0) return;
      const stale = graphRef.current.nodes.filter((x) => x.data.status === "stale").length;
      setMessage(deleteMessage(m, { nodes: n.length, edges: e.length, stale }));
      // The delete leaves no node (read from the last render, whatever the order of the changes):
      // the board keeps the keyboard once the node's element is gone.
      const gone = new Set(n.map((x) => x.id));
      focusWhenEmpty.current = rendered.current.nodes.every((x) => gone.has(x.id))
        ? new Set(rendered.current.nodes.map((x) => x.id))
        : null;
    },
    [m],
  );

  /** A child dragged out of its group's frame leaves the group (spec AC 11). */
  const onNodeDragStop = useCallback(
    (_event: MouseEvent | TouchEvent, node: BoardNode) => {
      if (!node.parentId) return;
      const g = graphRef.current;
      const next = detachIfOutside(g, node.id);
      if (next !== g) {
        emit(next);
        setMessage(fill(m.board.leftGroup, { title: node.data.title }));
      }
    },
    [emit, m],
  );

  const connect = useCallback(
    (c: Connection) => {
      const g = graphRef.current;
      emit({ ...g, edges: [...g.edges, edgeFor(c)] });
      setMessage(fill(m.board.connected, { source: titleOf(c.source), target: titleOf(c.target) }));
    },
    [emit, m],
  );

  const isValidConnection = useCallback(
    (c: Connection | BoardEdge) =>
      connectionProblem(graphRef.current, {
        source: c.source,
        sourceHandle: c.sourceHandle ?? null,
        target: c.target,
        targetHandle: c.targetHandle ?? null,
      }) === null,
    [],
  );

  const onConnectEnd = useCallback(
    (_event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      if (state.isValid || !state.fromHandle) return;
      const g = graphRef.current;
      const from = { nodeId: state.fromHandle.nodeId, handleId: state.fromHandle.id ?? null };
      const kind = portOf(g.nodes, from)?.port.kind;
      if (state.toHandle) {
        const to = { nodeId: state.toHandle.nodeId, handleId: state.toHandle.id ?? null };
        const [src, dst] = state.fromHandle.type === "source" ? [from, to] : [to, from];
        const why = connectionProblem(
          g,
          {
            source: src.nodeId,
            sourceHandle: src.handleId,
            target: dst.nodeId,
            targetHandle: dst.handleId,
          },
          locale,
        );
        setMessage(why ?? "");
        return;
      }
      setMessage(
        kind
          ? fill(m.board.dropOnKind, { kind: pick(CANVAS_WORDS.port[kind], locale) })
          : m.graph.otherNode,
      );
    },
    [m, locale],
  );

  const pickMessage = (sourceId: string, targets: KeyboardConnecting["targets"], index: number) => {
    const t = targets[index];
    return fill(m.board.pickTarget, {
      source: titleOf(sourceId),
      target: t ? titleOf(t.nodeId) : "",
      index: index + 1,
      count: targets.length,
    });
  };

  /** Keyboard connect (catalog NodePort a11y, spec E4-2 AC 6). */
  const startConnecting = (nodeId: string) => {
    const g = graphRef.current;
    const node = g.nodes.find((n) => n.id === nodeId);
    const first = node?.data.outputs[0];
    if (!node || !first) {
      setMessage(fill(m.board.noOutputs, { title: titleOf(nodeId) }));
      return;
    }
    const from = { nodeId, handleId: first.id };
    const targets = connectTargets(g, from);
    if (targets.length === 0) {
      setMessage(fill(m.board.noTargets, { kind: pick(CANVAS_WORDS.port[first.kind], locale) }));
      return;
    }
    setConnecting({ from, targets, index: 0 });
    setMessage(pickMessage(nodeId, targets, 0));
  };

  const nodeElement = (id: string) =>
    wrapper.current?.querySelector<HTMLElement>(`.react-flow__node[data-id="${id}"]`) ?? null;

  const focusNode = (id: string) => {
    nodeElement(id)?.focus();
  };

  /**
   * The screen height a present card's label takes above the card's box at the fit (ORV-298-design-r1):
   * its box, the card's 1 px hairline and the 4 px its clip keeps above it for a Thai mark
   * (`--_label-gap`). Up to zoom 1 the label keeps its screen size; above 1 it grows with the board, so
   * the reach is scaled by the zoom the fit would reach, an upper bound of the zoom it does reach.
   * xyflow fits the node boxes only. 0 on an edit board, which draws no label above a card.
   */
  const labelReach = (
    rect: DOMRect,
    x: number,
    y: number,
    bottom: number,
    nodes: { id: string }[] | undefined,
    maxZoom: number,
  ) => {
    const label = readOnly ? wrapper.current?.querySelector<HTMLElement>(".ds-node__label") : null;
    if (!label && !framed) return 0;
    const style = label ? getComputedStyle(label) : undefined;
    const reach = style
      ? parseFloat(style.blockSize) + 1 + parseFloat(style.getPropertyValue("--_label-gap"))
      : FAR_NAME_REACH;
    const shown = nodes ?? flow.getNodes().filter((n) => !n.hidden);
    const box = flow.getNodesBounds(shown.map((n) => n.id));
    const zoom = Math.min(
      (rect.width - 2 * x) / box.width,
      (rect.height - y - bottom - reach) / box.height,
      maxZoom,
    );
    if (!label) return zoom < FAR_ZOOM ? FAR_NAME_REACH : 0;
    return Math.ceil(reach * Math.max(1, zoom));
  };

  /**
   * Per-side padding for a fit: xyflow's own for `base` on each side, plus, on the bottom, the board
   * height that the bottom panels and the task bar cover, so no node lands under them (ORV-194 row
   * 10), plus, on a present board, the label's reach on the top. xyflow reads a number padding p as
   * floor((V - V / (1 + p)) / 2) per side. On a board under 480 px wide the cover includes the
   * status line (`boardCover`, ORV-329 P2). With `whole`, a fit of one node keeps that node on the
   * board when the free band is shorter than it (`jumpBottomPadding`).
   */
  const freePadding = (
    base: number,
    nodes?: { id: string }[],
    maxZoom = MAX_ZOOM,
    whole = false,
  ) => {
    const el = wrapper.current;
    if (!el) return base;
    const rect = el.getBoundingClientRect();
    if (free) {
      const px = (n: number): `${number}px` => `${n}px`;
      const reach = labelReach(
        rect,
        (free.start + free.end) / 2,
        free.top,
        free.bottom,
        nodes,
        Math.min(maxZoom, FREE_MAX_ZOOM),
      );
      return {
        top: px(free.top + reach),
        right: px(free.end),
        bottom: px(free.bottom),
        left: px(free.start),
      };
    }
    const cover = boardCover(el, rect);
    const y = xyflowSide(rect.height, base);
    const x = xyflowSide(rect.width, base);
    const px = (n: number): `${number}px` => `${n}px`;
    const covered = y + Math.ceil(cover);
    const top = y + labelReach(rect, x, y, covered, nodes, maxZoom);
    const bottom =
      whole && nodes
        ? jumpBottomPadding(
            rect.height,
            top,
            covered,
            flow.getNodesBounds(nodes.map((n) => n.id)).height,
            MIN_ZOOM,
          )
        : covered;
    return { top: px(top), right: px(x), bottom: px(bottom), left: px(x) };
  };

  /**
   * The options of xyflow's own first fit. It runs when the nodes are measured, in the same update
   * that shows them, so no frame shows the graph unfitted. `padding` is read at that moment, so it
   * sees the panels as laid out then (ORV-194 row 10).
   */
  /** A fit into a named free part zooms 100 percent at most. */
  const capped = free ? { maxZoom: FREE_MAX_ZOOM } : {};
  const firstFit = {
    get padding() {
      return freePadding(0.15);
    },
    ...capped,
  };

  /** How long a move takes: 200 ms on a window board and none with reduced motion. */
  const moveMs = (ms: number) => {
    if (!windowed) return ms;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 200;
  };

  /** Sets the zoom and keeps the board's point under `at`, in px from the board's corner, there. */
  const zoomAround = (at: { x: number; y: number }, zoom: number, duration: number) => {
    const view = flow.getViewport();
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
    const by = next / view.zoom;
    void flow.setViewport(
      { x: at.x - (at.x - view.x) * by, y: at.y - (at.y - view.y) * by, zoom: next },
      { duration },
    );
  };

  /** A zoom button: round the middle of the free part when the host named one, else `own`. */
  const zoomStep = (zoom: number, own: (duration: number) => void) => {
    const duration = moveMs(150);
    const rect = wrapper.current?.getBoundingClientRect();
    if (!free || !rect) return own(duration);
    zoomAround(
      {
        x: free.start + (rect.width - free.start - free.end) / 2,
        y: free.top + (rect.height - free.top - free.bottom) / 2,
      },
      zoom,
      duration,
    );
  };

  // A turn of a mouse wheel zooms round the pointer. React Flow cannot tell it from two fingers that
  // scroll, so this one case is taken before React Flow sees the event. One gesture keeps the answer
  // its first event got, so the fast middle of a flick does not turn into a zoom.
  const gesture = useRef({ at: -Infinity, zooms: false });
  const wheel = useRef<(event: WheelEvent) => void>(() => undefined);
  wheel.current = (event) => {
    if (event.ctrlKey || event.metaKey) return;
    const target = event.target as Element;
    if (target.closest(".nowheel")) return;
    const lines = event.deltaMode === 1;
    // Not in the standard, and every engine sends it: a wheel's steps are 120 each, two fingers
    // send three times `deltaY`.
    const legacy = (event as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY ?? 0;
    const step =
      event.deltaX === 0 &&
      legacy !== 0 &&
      legacy % WHEEL_STEP === 0 &&
      Math.abs(legacy) !== 3 * Math.abs(event.deltaY);
    if (event.timeStamp - gesture.current.at >= GESTURE_GAP) {
      gesture.current.zooms =
        lines || step || (event.deltaX === 0 && Math.abs(event.deltaY) >= WHEEL_NOTCH);
    }
    gesture.current.at = event.timeStamp;
    if (!gesture.current.zooms) return;
    const rect = wrapper.current?.getBoundingClientRect();
    if (!rect) return;
    event.preventDefault();
    event.stopPropagation();
    // A step the engine reports small (a zoomed page, a slow first notch) zooms as a full one.
    const by = step && Math.abs(event.deltaY) < WHEEL_NOTCH ? -legacy : event.deltaY;
    zoomAround(
      { x: event.clientX - rect.left, y: event.clientY - rect.top },
      flow.getViewport().zoom * 2 ** (-by * (lines ? 0.05 : 0.002)),
      0,
    );
  };
  // On the renderer, inside `.react-flow`: whatever listens there hears the wheel first, so a host
  // learns that the person took the view.
  useEffect(() => {
    const renderer = wrapper.current?.querySelector<HTMLElement>(`.react-flow__renderer${OWN}`);
    if (!windowed || !renderer) return;
    const onWheel = (event: WheelEvent) => wheel.current(event);
    const stop = new AbortController();
    renderer.addEventListener("wheel", onWheel, {
      capture: true,
      passive: false,
      signal: stop.signal,
    });
    return () => stop.abort();
  }, [windowed, chrome]);

  const jumpToNode = (id: string, options?: JumpOptions) => {
    const g = graphRef.current;
    const node = g.nodes.find((n) => n.id === id);
    if (!node) return;
    if (options?.select) {
      const only = node.selected && selectedNodes(g).length === 1;
      if (!only) emit(selectOnly(g, [id]));
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    void flow.fitView({
      nodes: [{ id }],
      duration: reduced ? 0 : 200,
      maxZoom: 1,
      padding: freePadding(0.5, [{ id }], 1, true),
    });
    focusNode(id);
    setMessage(fill(m.board.jumped, { title: node.data.title }));
  };

  /** The centre of the board in flow coordinates, where a keyboard add puts a node. */
  const centre = () => {
    const rect = wrapper.current?.getBoundingClientRect();
    return rect
      ? flow.screenToFlowPosition({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
      : { x: 0, y: 0 };
  };

  /** The graph with the context's node selected alone when it is not part of the selection. */
  const withTarget = (g: Graph, ctx: CommandContext): Graph => {
    if (!ctx.nodeId) return g;
    const node = g.nodes.find((n) => n.id === ctx.nodeId);
    return node && !node.selected ? selectOnly(g, [node.id]) : g;
  };

  const selectedNodes = (g: Graph) => g.nodes.filter((n) => n.selected);

  /** The node a node-scoped command means: the context's, else the one selected node. */
  const targetNode = (g: Graph, ctx: CommandContext): BoardNode | undefined => {
    if (ctx.nodeId) return g.nodes.find((n) => n.id === ctx.nodeId);
    const picked = selectedNodes(g);
    return picked.length === 1 ? picked[0] : undefined;
  };

  const targetEdge = (g: Graph, ctx: CommandContext): BoardEdge | undefined => {
    if (ctx.edgeId) return g.edges.find((e) => e.id === ctx.edgeId);
    const picked = g.edges.filter((e) => e.selected);
    return picked.length === 1 ? picked[0] : undefined;
  };

  /** Whether a surface may offer the command now (spec E4-3 AC 5 to 9, 17). */
  const enabled = (id: CommandId, ctx: CommandContext = {}): boolean => {
    const command = commandById(id);
    if (!commandAvailable(command)) return false;
    if (readOnly && !PRESENT_ALLOWED.has(id)) return false;
    if (SHELL_COMMANDS.has(id) && !onCommand) return false;
    const g = graphRef.current;
    const picked = selectedNodes(g);
    const node = targetNode(g, ctx);
    switch (id) {
      case "board.undo":
        return canUndo;
      case "board.redo":
        return canRedo;
      case "board.toggle-minimap":
        return !noMap;
      // On the window ground a drag always moves, and no menu, search or sheet is mounted until the
      // cards that bring something to hold (ORV-381, ORV-382).
      case "board.pan-mode":
      case "board.select-mode":
      case "board.command-menu":
      case "board.search":
      case "board.shortcut-sheet":
        return !windowed;
      // A framed card's own menu (ORV-380) is on every ground: this is its key.
      case "app.open-context-menu":
        return !windowed || (node !== undefined && nodeFrameOf(node.data) !== undefined);
      case "board.paste":
        return clipboard !== null && clipboard.nodes.length > 0;
      case "board.zoom-to-selection":
        return picked.length > 0;
      case "selection.group":
        return picked.length >= 2 && !picked.some(isGroup);
      case "selection.ungroup":
        return picked.some(isGroup) || (node ? isGroup(node) : false);
      case "selection.distribute-horizontal":
      case "selection.distribute-vertical":
        return picked.length >= 3;
      case "selection.align-left":
      case "selection.align-right":
      case "selection.align-top":
      case "selection.align-bottom":
        return picked.length >= 2;
      case "selection.delete":
        return picked.length > 0 || g.edges.some((e) => e.selected) || Boolean(node);
      case "node.connect":
        return Boolean(node) && (node?.data.outputs.length ?? 0) > 0;
      case "node.disconnect":
        return Boolean(node) && g.edges.some((e) => e.source === node?.id || e.target === node?.id);
      case "selection.collapse":
        return picked.length > 0 || Boolean(node);
      default:
        break;
    }
    switch (command.scope) {
      case "node":
        return Boolean(node);
      case "selection":
        return picked.length > 0 || Boolean(node);
      case "edge":
        return Boolean(targetEdge(g, ctx));
      default:
        return true;
    }
  };

  /**
   * The one runner (spec E4-3). Returns true when the board acted, false when the command belongs
   * to React Flow (delete, deselect, focus order) or nothing applies, so the keyboard handler
   * knows whether to stop the event.
   */
  const runCommand = (id: CommandId, ctx: CommandContext = {}): boolean => {
    const g = graphRef.current;
    const node = targetNode(g, ctx);
    if (id === "node.connect" && ctx.key && node && node.data.outputs.length === 0 && !readOnly) {
      // From the keyboard the user hears why; a surface simply does not offer the command.
      setMessage(fill(m.board.noOutputs, { title: node.data.title }));
      return true;
    }
    if (!enabled(id, ctx)) return false;
    const picked = selectedNodes(g);
    const count = (next: Graph) => next.nodes.filter((n) => n.selected).length;
    switch (id) {
      case "board.zoom-in":
        zoomStep(flow.getViewport().zoom * ZOOM_STEP, (duration) => void flow.zoomIn({ duration }));
        setMessage(m.board.zoomIn);
        return true;
      case "board.zoom-out":
        zoomStep(
          flow.getViewport().zoom / ZOOM_STEP,
          (duration) => void flow.zoomOut({ duration }),
        );
        setMessage(m.board.zoomOut);
        return true;
      case "board.zoom-100":
        zoomStep(1, (duration) => void flow.zoomTo(1, { duration }));
        setMessage(m.board.zoom100);
        return true;
      case "board.zoom-to-fit": {
        const whole = wholeView?.(store);
        if (whole)
          void flow.setViewport(whole.view, { duration: moveMs(200), interpolate: "linear" });
        else void flow.fitView({ padding: freePadding(0.15), duration: moveMs(200), ...capped });
        const fitted = whole?.count ?? g.nodes.length;
        setMessage(fitted === 1 ? m.board.fitAllOne : fill(m.board.fitAll, { count: fitted }));
        return true;
      }
      case "board.zoom-to-selection":
        void flow.fitView({
          nodes: picked.map((n) => ({ id: n.id })),
          padding: freePadding(
            0.3,
            picked.map((n) => ({ id: n.id })),
          ),
          duration: moveMs(200),
          ...capped,
        });
        setMessage(
          picked.length === 1
            ? m.board.fitSelectionOne
            : fill(m.board.fitSelection, { count: picked.length }),
        );
        return true;
      case "board.pan-mode":
        setTool("pan");
        setMessage(m.board.panMode);
        return true;
      case "board.select-mode":
        setTool("select");
        setMessage(m.board.selectMode);
        return true;
      case "board.toggle-minimap":
        setMinimapOverride(!minimapShown);
        setMessage(minimapShown ? m.board.minimapHidden : m.board.minimapShown);
        return true;
      case "board.toggle-snap":
        setSnap(!snap);
        setMessage(snap ? m.board.snapOff : m.board.snapOn);
        return true;
      case "board.command-menu":
        setCommandMenu("commands");
        return true;
      case "board.search":
        setCommandMenu("nodes");
        return true;
      case "board.shortcut-sheet":
        setSheetOpen(true);
        return true;
      case "app.open-context-menu": {
        // A framed card on a present board has its own menu, and this is its key.
        const framedCard =
          readOnly && ctx.nodeId
            ? nodeElement(ctx.nodeId)?.querySelector<HTMLElement>(".ds-node[data-frame]")
            : null;
        if (framedCard) {
          framedCard.dispatchEvent(new CustomEvent(NODE_MENU_EVENT));
          return true;
        }
        const el =
          (ctx.nodeId ? nodeElement(ctx.nodeId) : null) ??
          (document.activeElement instanceof HTMLElement &&
          wrapper.current?.contains(document.activeElement)
            ? document.activeElement
            : wrapper.current?.querySelector<HTMLElement>(".react-flow__pane")) ??
          null;
        if (!el) return false;
        openContextMenuAt(el);
        return true;
      }
      case "board.select-all":
        emit(selectAll(g));
        setMessage(fill(m.board.selectedAll, { nodes: g.nodes.length, edges: g.edges.length }));
        return true;
      case "selection.duplicate": {
        const next = duplicateSelected(withTarget(g, ctx));
        emit(next);
        setMessage(fill(m.board.duplicated, { count: count(next) }));
        return true;
      }
      case "selection.copy": {
        const clip = copySelection(withTarget(g, ctx));
        setClipboard(clip);
        setMessage(fill(m.board.copied, { count: clip.nodes.length }));
        return true;
      }
      case "selection.cut": {
        const cut = cutSelection(withTarget(g, ctx));
        setClipboard(cut.clipboard);
        emit(cut.graph);
        setMessage(fill(m.board.cut, { count: cut.clipboard.nodes.length }));
        // The focused node may be gone; the board keeps the keyboard so paste works at once.
        if (ctx.nodeId && cut.clipboard.nodes.some((n) => n.id === ctx.nodeId)) {
          wrapper.current?.focus();
        }
        return true;
      }
      case "board.paste": {
        if (!clipboard) return false;
        const next = pasteClipboard(g, clipboard);
        emit(next);
        setMessage(fill(m.board.pasted, { count: clipboard.nodes.length }));
        return true;
      }
      case "selection.group": {
        const n = g.nodes.filter(isGroup).length + 1;
        const title = fill(m.board.groupTitle, { n });
        const next = groupSelected(g, title);
        emit(next);
        setMessage(fill(m.board.grouped, { count: picked.length, title }));
        return true;
      }
      case "selection.ungroup": {
        const next = ungroupSelected(withTarget(g, ctx));
        emit(next);
        setMessage(m.board.ungroupedOne);
        return true;
      }
      case "selection.lock": {
        const target = withTarget(g, ctx);
        const next = toggleLockSelected(target);
        const locking = target.nodes.some((n) => n.selected && n.data.status !== "locked");
        emit(next);
        setMessage(fill(locking ? m.board.locked : m.board.unlocked, { count: count(next) }));
        return true;
      }
      case "selection.collapse": {
        const target = withTarget(g, ctx);
        const next = toggleCollapseSelected(target);
        const collapsing = target.nodes.some((n) => n.selected && !n.data.collapsed);
        emit(next);
        setMessage(fill(collapsing ? m.board.collapsed : m.board.expanded, { count: count(next) }));
        return true;
      }
      case "selection.align-left":
      case "selection.align-right":
      case "selection.align-top":
      case "selection.align-bottom": {
        const edge = ALIGN_OF[id];
        if (!edge) return false;
        emit(alignSelected(g, edge));
        setMessage(fill(m.board.aligned, { edge: m.board.align[edge], count: picked.length }));
        return true;
      }
      case "selection.distribute-horizontal":
        emit(distributeSelected(g, "horizontal"));
        setMessage(fill(m.board.distributedHorizontal, { count: picked.length }));
        return true;
      case "selection.distribute-vertical":
        emit(distributeSelected(g, "vertical"));
        setMessage(fill(m.board.distributedVertical, { count: picked.length }));
        return true;
      case "selection.bring-to-front":
        emit(reorderSelected(withTarget(g, ctx), "front"));
        setMessage(m.board.broughtToFront);
        return true;
      case "selection.send-to-back":
        emit(reorderSelected(withTarget(g, ctx), "back"));
        setMessage(m.board.sentToBack);
        return true;
      case "selection.delete": {
        // From a key, React Flow deletes through `deleteKeyCode`; from a surface the board asks it.
        if (ctx.key) return false;
        const ids = withTarget(g, ctx)
          .nodes.filter((n) => n.selected)
          .map((n) => ({ id: n.id }));
        const edgeIds = g.edges.filter((e) => e.selected).map((e) => ({ id: e.id }));
        void flow.deleteElements({ nodes: ids, edges: edgeIds });
        return true;
      }
      case "edge.delete": {
        if (ctx.key) return false;
        const edge = targetEdge(g, ctx);
        if (!edge) return false;
        void flow.deleteElements({ edges: [{ id: edge.id }] });
        return true;
      }
      case "node.add-note": {
        if (!node) return false;
        emit(addNoteNext(g, node.id, undefined, m.board.noteTitle));
        setMessage(fill(m.board.noteAdded, { title: node.data.title }));
        return true;
      }
      case "node.connect":
        if (!node) return false;
        focusNode(node.id);
        startConnecting(node.id);
        return true;
      case "selection.nudge":
      case "selection.nudge-far": {
        const movable = picked.filter((n) => n.data.status !== "locked").length;
        const delta = ctx.key ? DIRECTION_DELTA[ctx.key] : undefined;
        if (movable === 0 || !delta) return false;
        const units = id === "selection.nudge" ? 1 : 10;
        emit(nudgeSelected(g, delta[0] * units * GRID_UNIT, delta[1] * units * GRID_UNIT));
        const key = DIRECTION_KEY[ctx.key ?? ""];
        setMessage(
          fill(m.board.nudged, {
            count: movable,
            direction: key ? m.board.direction[key] : "",
            units,
          }),
        );
        return true;
      }
      case "node.disconnect": {
        if (!node) return false;
        const n = g.edges.filter((e) => e.source === node.id || e.target === node.id).length;
        emit(disconnectNode(g, node.id));
        setMessage(fill(m.board.disconnected, { count: n, title: node.data.title }));
        return true;
      }
      case "edge.kind-input":
      case "edge.kind-reference":
      case "edge.kind-derived": {
        const meaning = MEANING_OF[id];
        const edge = targetEdge(g, ctx);
        if (!edge || !meaning) return false;
        emit(setEdgeMeaning(g, edge.id, meaning));
        setMessage(
          fill(m.board.edgeMeaningSet, { meaning: pick(CANVAS_WORDS.edge[meaning], locale) }),
        );
        return true;
      }
      case "node.jump-upstream":
      case "node.jump-downstream": {
        if (!node) return false;
        const side = id === "node.jump-upstream" ? "upstream" : "downstream";
        const next = neighbours(g.edges, node.id, side)[0];
        if (next) focusNode(next);
        else setMessage(side === "upstream" ? m.board.noUpstream : m.board.noDownstream);
        return true;
      }
      case "board.add-node":
        onCommand?.("board.add-node", { position: ctx.position ?? centre() });
        return true;
      case "node.rename":
        if (!node) return false;
        onCommand?.("node.rename", { nodeId: node.id });
        return true;
      case "node.mention":
        // The shell adds the id to the chat's controlled `mentions` (ORV-107).
        if (!node) return false;
        onCommand?.("node.mention", { nodeId: node.id });
        return true;
      case "node.open":
        // Opening is also picking: the node is selected alone, then the shell shows it.
        if (!node) return false;
        if (!node.selected || picked.length !== 1) emit(selectOnly(g, [node.id]));
        onCommand?.("node.open", { nodeId: node.id });
        return true;
      case "board.undo":
      case "board.redo":
      case "app.toggle-mode":
      case "panel.toggle-inspector":
      case "panel.toggle-library":
        onCommand?.(id, {});
        return true;
      default:
        // selection.deselect, node.next and friends: React Flow handles them.
        return false;
    }
  };

  const runRef = useRef(runCommand);
  runRef.current = runCommand;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const openRef = useRef(onNodeOpen);
  openRef.current = onNodeOpen;
  const open = useCallback((id: string) => openRef.current?.(id), []);
  const jumpedRef = useRef(onNodeJump);
  jumpedRef.current = onNodeJump;
  const jumped = useCallback((id: string) => jumpedRef.current?.(id), []);
  const jumpRef = useRef(jumpToNode);
  jumpRef.current = jumpToNode;
  const run = useCallback((id: CommandId, ctx?: CommandContext) => {
    runRef.current(id, ctx);
  }, []);
  const can = useCallback((id: CommandId, ctx?: CommandContext) => enabledRef.current(id, ctx), []);
  const jump = useCallback((id: string, options?: JumpOptions) => jumpRef.current(id, options), []);

  const selectedNodeIds = useMemo(
    () => graph.nodes.filter((n) => n.selected).map((n) => n.id),
    [graph.nodes],
  );
  const selectedEdgeIds = useMemo(
    () => graph.edges.filter((e) => e.selected).map((e) => e.id),
    [graph.edges],
  );

  const context = useMemo<BoardContextValue>(
    () => ({
      readOnly,
      renderBody,
      connected: connectedHandles(graph.edges),
      connecting,
      graph,
      selectedNodeIds,
      selectedEdgeIds,
      run,
      enabled: can,
      jumpToNode: jump,
      openNode: open,
      jumped,
      tool,
      snap,
      minimapShown,
      canOpen,
    }),
    // `enabled` reads the latest graph, clipboard and shell flags through a ref; the surfaces must
    // render again when any of them changes, so they are dependencies here on purpose.
    [
      readOnly,
      renderBody,
      graph,
      connecting,
      selectedNodeIds,
      selectedEdgeIds,
      run,
      can,
      jump,
      open,
      jumped,
      tool,
      snap,
      minimapShown,
      canOpen,
      clipboard,
      canUndo,
      canRedo,
      onCommand,
    ],
  );

  const onKeyDownCapture = (event: ReactKeyboardEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    // A framed node's menu is portalled: its keys are the menu's own, never a board command.
    if (isTextInput(target) || target.closest("[data-node-menu]")) return;
    const nodeId = target.closest<HTMLElement>(".react-flow__node")?.dataset["id"];
    const edgeId = target.closest<HTMLElement>(".react-flow__edge")?.dataset["id"];

    if (connecting) {
      const delta = DIRECTION_DELTA[event.key];
      if (delta) {
        const step = delta[0] + delta[1] > 0 ? 1 : -1;
        const index =
          (connecting.index + step + connecting.targets.length) % connecting.targets.length;
        setConnecting({ ...connecting, index });
        setMessage(pickMessage(connecting.from.nodeId, connecting.targets, index));
      } else if (event.key === "Enter") {
        const t = connecting.targets[connecting.index];
        if (t) {
          connect({
            source: connecting.from.nodeId,
            sourceHandle: connecting.from.handleId,
            target: t.nodeId,
            targetHandle: t.handleId,
          });
        }
        setConnecting(null);
      } else if (event.key === "Escape") {
        setConnecting(null);
        setMessage(m.board.connectCancelled);
      } else {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    // Escape on a card or a link of the window board does nothing: React Flow would select the card,
    // then drop the focus.
    if (windowed && event.key === "Escape" && (nodeId || edgeId)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    // A node that opens something takes Enter and Space itself, before command routing, so neither
    // `node.open` nor the pan key runs (ORV-274). Only the focused node card, plain keys.
    if (
      onNodeOpen &&
      nodeId &&
      target.classList.contains("react-flow__node") &&
      (event.key === "Enter" || event.key === " ") &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !event.shiftKey &&
      graphRef.current.nodes.find((n) => n.id === nodeId)?.data.open
    ) {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) onNodeOpen(nodeId);
      return;
    }

    const scopes: CommandScope[] = nodeId
      ? ["node", "selection", "board", "app"]
      : edgeId
        ? ["edge", "selection", "board", "app"]
        : ["board", "app"];
    const command = commandForKey(event, scopes);
    if (!command) return;
    const ctx: CommandContext = { key: event.key };
    if (nodeId) ctx.nodeId = nodeId;
    if (edgeId) ctx.edgeId = edgeId;
    if (runCommand(command.id, ctx)) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  /** What a right-click or Shift+F10 is on; an unselected node is selected first (spec AC 8). */
  const onContextMenuCapture = (event: ReactMouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    const nodeId = target.closest<HTMLElement>(".react-flow__node")?.dataset["id"];
    const edgeId = target.closest<HTMLElement>(".react-flow__edge")?.dataset["id"];
    const position = flow.screenToFlowPosition({ x: event.clientX, y: event.clientY });
    if (nodeId) {
      const g = graphRef.current;
      if (!g.nodes.find((n) => n.id === nodeId)?.selected) emit(selectOnly(g, [nodeId]));
      setMenuTarget({ kind: "node", id: nodeId, position });
    } else if (edgeId) {
      setMenuTarget({ kind: "edge", id: edgeId });
    } else {
      setMenuTarget({ kind: "board", position });
    }
  };

  const onDoubleClick = (event: ReactMouseEvent<HTMLElement>) => {
    if (readOnly || !onCommand) return;
    const target = event.target as HTMLElement;
    if (!target.classList.contains("react-flow__pane")) return;
    onCommand("board.add-node", {
      position: flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }),
    });
  };

  // A double click opens on an edit board; on a present board the first click has opened already.
  const onNodeDoubleClick = (_event: ReactMouseEvent, node: BoardNode) => {
    if (!readOnly && node.data.open) onNodeOpen?.(node.id);
  };
  const onNodeClick = (_event: ReactMouseEvent, node: BoardNode) => {
    if (readOnly && node.data.open) onNodeOpen?.(node.id);
  };

  const empty = !loading && graph.nodes.length === 0;

  const flowElement = (
    <ReactFlow<BoardNode, BoardEdge>
      nodes={nodes}
      edges={edges}
      nodeTypes={NODE_TYPES}
      edgeTypes={EDGE_TYPES}
      connectionLineComponent={CanvasConnectionLine}
      connectionRadius={CONNECTION_RADIUS}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onConnect={connect}
      onConnectEnd={onConnectEnd}
      onBeforeDelete={onBeforeDelete}
      onDelete={onDelete}
      onNodeDragStop={onNodeDragStop}
      onNodeClick={onNodeClick}
      onNodeDoubleClick={onNodeDoubleClick}
      isValidConnection={isValidConnection}
      fitView={fitView}
      fitViewOptions={firstFit}
      minZoom={MIN_ZOOM}
      maxZoom={MAX_ZOOM}
      snapToGrid={snap}
      snapGrid={[GRID_UNIT, GRID_UNIT]}
      selectionOnDrag={!windowed && tool === "select"}
      panOnDrag={windowed || tool === "pan" ? true : [1]}
      {...(windowed ? WINDOW_FEEL : {})}
      panActivationKeyCode="Space"
      selectionMode={SelectionMode.Partial}
      zoomOnDoubleClick={false}
      deleteKeyCode={readOnly ? null : [...shortcutsOf("selection.delete")]}
      nodesDraggable={!readOnly}
      nodesConnectable={!readOnly}
      nodesFocusable
      edgesFocusable
      elementsSelectable
      ariaLabelConfig={aria}
      {...(bare ? { proOptions: HIDE_ATTRIBUTION } : {})}
      className="ds-board__flow"
      data-tool={tool}
    >
      {readOnly ? (
        <PresentGround dot={windowed ? 2 : 1} />
      ) : (
        <Background variant={BackgroundVariant.Dots} gap={GRID_UNIT} size={1} />
      )}
      {chrome ? <CanvasControls {...(windowed ? { set: "view" as const } : {})} /> : null}
      {children}
      {/* After the children, so a shelf among them comes first in tree order: the mini map anchors
          to the shelf's top edge (G4), and an anchor must precede its box. The mini map has no tab
          stop, so no keyboard order moves. */}
      {chrome && minimapShown ? <MiniMap /> : null}
    </ReactFlow>
  );

  return (
    <section
      ref={wrapper}
      tabIndex={0}
      aria-label={label}
      aria-busy={loading ? true : undefined}
      className={cx("ds-board", className)}
      data-variant={variant}
      data-framed={framed ? "" : undefined}
      data-ground={ground === "board" ? undefined : ground}
      style={
        windowed && corner
          ? ({
              "--_corner-end": `${corner.end}px`,
              "--_corner-bottom": `${corner.bottom}px`,
            } as CSSProperties)
          : undefined
      }
      data-has-selection={selectedNodeIds.length > 0 ? "" : undefined}
      data-loading={loading ? "" : undefined}
      data-empty={empty ? "" : undefined}
      data-connecting={connecting ? "" : undefined}
      data-snap={snap ? "" : undefined}
      onKeyDownCapture={onKeyDownCapture}
      onContextMenuCapture={chrome && !windowed ? onContextMenuCapture : undefined}
      onDoubleClick={onDoubleClick}
    >
      {/* The AI gradient for icons of the engine at work, in 24-unit icon space (ORV-57). */}
      <svg className="ds-board__defs" aria-hidden="true" focusable={false}>
        <defs>
          <linearGradient
            id="ds-ai-gradient"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2="24"
            y2="24"
          >
            <stop offset="0" className="ds-edge__flow-start" />
            <stop offset="1" className="ds-edge__flow-end" />
          </linearGradient>
        </defs>
      </svg>
      <BoardContext.Provider value={context}>
        {chrome && !windowed ? (
          <CanvasContextMenu target={menuTarget} disabled={readOnly}>
            <div className="ds-board__surface">{flowElement}</div>
          </CanvasContextMenu>
        ) : (
          flowElement
        )}
        {chrome && !windowed ? (
          <>
            <CommandMenu
              open={commandMenu !== null}
              onOpenChange={(open) => {
                if (!open) setCommandMenu(null);
              }}
              mode={commandMenu ?? "commands"}
            />
            <ShortcutSheet open={sheetOpen} onOpenChange={setSheetOpen} />
          </>
        ) : null}
      </BoardContext.Provider>
      {readOnly && !bare && !windowed ? (
        <span className="ds-board__mode">{m.board.readOnly}</span>
      ) : null}
      {loading ? (
        <div className="ds-board__overlay">
          <LoadingState live="off" label={m.board.loading} />
        </div>
      ) : null}
      {empty ? (
        <div className="ds-board__overlay">
          <EmptyState
            size="md"
            level={2}
            icon={ArtifactIcon}
            title={emptyText ?? m.board.empty}
            action={emptyAction}
          />
        </div>
      ) : null}
      {bare ? null : (
        <p className="ds-board__status" role="status" aria-live="polite">
          {loading ? m.board.loading : message || status || ""}
        </p>
      )}
    </section>
  );
}
