import {
  type BusinessView,
  DONE_STATES,
  type FoundationNode,
  type FoundationNodeId,
} from "@orivilo/intent-engine";

/**
 * ORV-346: the next step of the business board, worked out from the saved view alone (spec
 * `next-action-1`, `next-step-1`, `path-end-1`). Pure: no model, no clock, no random source, no
 * network and no stored choice, so the same view gives the same step on every load. It returns ids
 * and catalog keys only; `business-text.ts` turns them into words.
 */

/** The nine nodes the walk goes through, in path order: the fill order the board's Tab order follows. */
export const PATH_NODES = [
  "positioning",
  "identity-frame",
  "architecture",
  "name",
  "core-idea",
  "logo-type",
  "logo-mark",
  "color",
  "typography",
] as const satisfies readonly ("positioning" | FoundationNodeId)[];

export type PathNodeId = (typeof PATH_NODES)[number];

/**
 * The catalog key of the action a state names (`next-action-1`). A question key (`business.question.*`)
 * names a node whose step is a question and the button "Save this answer".
 */
export type NextActionKey =
  | "business.positioning.draft"
  | "business.positioning.writeOwn"
  | "business.next.pickOption"
  | "business.identity.describe"
  | "business.question.subBrands"
  | "business.name.give"
  | "business.question.appIcon"
  | "business.logoMark.draw"
  | "business.next.pickDraft"
  | "business.logoMark.drawAgain"
  | "business.color.give"
  | "business.question.scripts";

/** The catalog key of a line that says why the step is on another node than the one it concerns (N12). */
export type NextReasonKey = "business.color.needsPersonality";

export type NextStateId =
  | "N1"
  | "N2"
  | "N3"
  | "N4"
  | "N5"
  | "N6"
  | "N7"
  | "N8"
  | "N9"
  | "N10"
  | "N11"
  | "N12"
  | "N13"
  | "N14";

/**
 * The two actions only a drafted node names (ORV-374, ORV-368 design section 9). `business-text.ts`
 * has no words for them yet, so only a caller that asks for drafts meets them.
 */
export type DraftActionKey = "business.next.checkPersonality" | "business.next.confirmName";

export type NextStep =
  | {
      kind: "next";
      state: NextStateId;
      node: PathNodeId;
      action: NextActionKey;
      reason?: NextReasonKey;
    }
  /** D1 with no skipped node, D2 with `skipped` of them. */
  | { kind: "done"; state: "D1" | "D2"; skipped: number }
  /** X1 and X2 name the node's own reason; X3 shows the node's state line. */
  | {
      kind: "stopped";
      state: "X1" | "X2" | "X3";
      node: PathNodeId;
      reason: "business.architecture.notInVersion" | "business.color.notDecided" | "stateLine";
    };

/** `NextStep` as the walk that reads drafts gives it: a next step may also name a `DraftActionKey`. */
export type DraftedNextStep =
  NextStep | (Omit<Extract<NextStep, { kind: "next" }>, "action"> & { action: DraftActionKey });

/** What the rail says of a node (design 3.3). */
export type PathState = "next" | "done" | "waiting" | "skipped" | "stopped" | "open";

type FoundationOf<Id extends FoundationNodeId> = Extract<FoundationNode, { id: Id }>;

function foundationNode<Id extends FoundationNodeId>(
  view: BusinessView,
  id: Id,
): FoundationOf<Id> | undefined {
  return view.foundation.find((n): n is FoundationOf<Id> => n.id === id);
}

type Step = Extract<NextStep, { kind: "next" }>;
type StepOf = Omit<Step, "kind" | "node">;

/** The step of one node, by the first row of `next-action-1` that matches it; null when none does. */
function stepOfNode(view: BusinessView, id: PathNodeId): StepOf | null {
  if (id === "positioning") {
    const { gate, skipped, controls } = view.positioning;
    if (gate === "open" && !skipped) {
      if (controls.includes("draft")) return { state: "N1", action: "business.positioning.draft" };
      if (!controls.includes("pick"))
        return { state: "N2", action: "business.positioning.writeOwn" };
    }
    if (gate === "awaiting-choice" && controls.includes("pick")) {
      return { state: "N3", action: "business.next.pickOption" };
    }
    return null;
  }
  if (id === "identity-frame") {
    const node = foundationNode(view, id);
    return node?.state === "empty" && node.controls.includes("describe")
      ? { state: "N4", action: "business.identity.describe" }
      : null;
  }
  if (id === "architecture") {
    const node = foundationNode(view, id);
    return node?.state === "empty" && node.controls.includes("answer")
      ? { state: "N5", action: "business.question.subBrands" }
      : null;
  }
  if (id === "name") {
    const node = foundationNode(view, id);
    return node?.state === "empty" && node.controls.includes("give")
      ? { state: "N6", action: "business.name.give" }
      : null;
  }
  if (id === "core-idea") {
    const node = foundationNode(view, id);
    return node?.state === "empty" && node.controls.includes("writeOwn")
      ? { state: "N7", action: "business.positioning.writeOwn" }
      : null;
  }
  if (id === "logo-type") {
    const node = foundationNode(view, id);
    return node?.state === "needsAnswer" && node.controls.includes("answer")
      ? { state: "N8", action: "business.question.appIcon" }
      : null;
  }
  if (id === "logo-mark") {
    const node = foundationNode(view, id);
    if (node === undefined) return null;
    if (node.state === "empty" && node.controls.includes("draw")) {
      return { state: "N9", action: "business.logoMark.draw" };
    }
    if (node.state === "awaitingChoice") {
      if (node.controls.includes("pick"))
        return { state: "N10", action: "business.next.pickDraft" };
      if (node.controls.includes("draw")) {
        return { state: "N11", action: "business.logoMark.drawAgain" };
      }
    }
    return null;
  }
  if (id === "color") {
    const node = foundationNode(view, id);
    if (node === undefined) return null;
    if (node.state === "needsAnswer" && node.needsPersonality) {
      // The step is on an earlier node: Colour's own line says why.
      return {
        state: "N12",
        action: "business.identity.describe",
        reason: "business.color.needsPersonality",
      };
    }
    if (
      (node.state === "needsAnswer" || node.state === "partly") &&
      node.signatureOpen?.why === "waitsForLineup" &&
      node.controls.includes("give")
    ) {
      return { state: "N13", action: "business.color.give" };
    }
    return null;
  }
  const node = foundationNode(view, id);
  return node?.state === "needsAnswer" && node.controls.includes("answer")
    ? { state: "N14", action: "business.question.scripts" }
    : null;
}

/** The step of a node that holds a draft the person has not settled; null when it holds none. */
function draftStepOf(view: BusinessView, id: PathNodeId) {
  if (id === "identity-frame" || id === "core-idea") {
    const node = foundationNode(view, id);
    // `pick` is offered exactly while a draft is stored and nothing of the person's is.
    if (node?.state !== "empty" || !node.controls.includes("pick")) return null;
    return id === "identity-frame"
      ? ({ state: "N4", action: "business.next.checkPersonality" } as const)
      : ({ state: "N7", action: "business.next.pickOption" } as const);
  }
  if (id === "name") {
    const node = foundationNode(view, id);
    return node?.state === "empty" && node.drafted !== null && node.controls.includes("give")
      ? ({ state: "N6", action: "business.next.confirmName" } as const)
      : null;
  }
  return null;
}

/** The node an N12 step is on: Colour's step is Brand personality's. */
function nodeOfStep(id: PathNodeId, step: StepOf): PathNodeId {
  return step.state === "N12" ? "identity-frame" : id;
}

/** A node's state line (`waiting`, `skipped`, `agreed`, ...); Positioning has none of the foundation's. */
function foundationState(view: BusinessView, id: Exclude<PathNodeId, "positioning">): string {
  return view.foundation.find((n) => n.id === id)?.state ?? "";
}

/** `path-end-1`: Positioning with gate `given` or `confirmed`, or a foundation node in `DONE_STATES`. */
function isSettled(view: BusinessView, id: PathNodeId): boolean {
  if (id === "positioning") {
    return view.positioning.gate === "given" || view.positioning.gate === "confirmed";
  }
  return (DONE_STATES as readonly string[]).includes(foundationState(view, id));
}

/** `path-end-1`: Positioning with `positioning.skipped`, or a foundation node in state `skipped`. */
function isSkipped(view: BusinessView, id: PathNodeId): boolean {
  return id === "positioning" ? view.positioning.skipped : foundationState(view, id) === "skipped";
}

/** A foundation node in state `waiting`; Positioning never waits. */
function isWaiting(view: BusinessView, id: PathNodeId): boolean {
  return id !== "positioning" && foundationState(view, id) === "waiting";
}

/**
 * `next-step-1` and `path-end-1`: what the board names to do next, or why it names none. With
 * `drafts`, a node that holds a draft is named by what the person does with it.
 */
export function nextStepOf(view: BusinessView): NextStep;
export function nextStepOf(view: BusinessView, options: { drafts: true }): DraftedNextStep;
export function nextStepOf(view: BusinessView, options?: { drafts: true }): DraftedNextStep {
  for (const id of PATH_NODES) {
    const own = stepOfNode(view, id);
    // A draft step only rewords a step the node has, so the walk's order and nodes stay the same.
    if (own !== null) {
      const draft = options?.drafts ? draftStepOf(view, id) : null;
      return { kind: "next", node: nodeOfStep(id, own), ...own, ...draft };
    }
  }
  const skipped = PATH_NODES.filter((id) => isSkipped(view, id)).length;
  const unsettled = PATH_NODES.filter((id) => !isSettled(view, id) && !isSkipped(view, id));
  if (unsettled.length === 0) return { kind: "done", state: skipped === 0 ? "D1" : "D2", skipped };
  // The first node neither settled, skipped nor waiting; every node left waiting never happens in
  // the engine's views (a node waits on one that is not settled), so the first unsettled one then.
  const node = unsettled.find((id) => !isWaiting(view, id)) ?? (unsettled[0] as PathNodeId);
  if (node === "architecture" && foundationState(view, node) === "notInVersion") {
    return { kind: "stopped", state: "X1", node, reason: "business.architecture.notInVersion" };
  }
  if (node === "color" && foundationNode(view, "color")?.notDecided === true) {
    return { kind: "stopped", state: "X2", node, reason: "business.color.notDecided" };
  }
  return { kind: "stopped", state: "X3", node, reason: "stateLine" };
}

/** The settled steps an earlier change left behind, in the path's order (ORV-368 design section 5). */
export function outOfDateOf(view: BusinessView): PathNodeId[] {
  return PATH_NODES.filter((id) => {
    const standing =
      id === "positioning"
        ? view.positioning.standing
        : view.foundation.find((n) => n.id === id)?.standing;
    return standing?.is === "changed" && !isSkipped(view, id);
  });
}

/** What the rail says of `id` under `step` (design 3.3): the node the walk names is `next`, whatever its own state. */
export function pathStateOf(view: BusinessView, step: DraftedNextStep, id: PathNodeId): PathState {
  if (step.kind === "next" && step.node === id) return "next";
  if (step.kind === "stopped" && step.node === id) return "stopped";
  if (isSettled(view, id)) return "done";
  if (isSkipped(view, id)) return "skipped";
  if (isWaiting(view, id)) return "waiting";
  return "open";
}

// ----- finding the step on the board: whole cards only (design 3.4, spec row 21) -----

/** What `frameIdsOf` reads of the board: its edges as `[source, target]` and its stages with their nodes. */
export interface FrameGraph {
  edges: readonly (readonly [string, string])[];
  stages: readonly { id: string; nodes: readonly string[] }[];
}

/** The six nodes of the brand as it stands, framed in a done or stopped state when the board is wide. */
const BRAND_NODES = ["core-idea", "name", "color", "typography", "logo-type", "logo-mark"] as const;

/**
 * The nodes the first view brings into frame (design 3.4, "What is framed"). Next, wide: the named
 * node and every node with an edge into it; when every one of those sources is in the first stage
 * (Positioning's four answers), that whole stage. Next, narrower: the named node alone. Done or
 * stopped, wide: the six brand nodes; narrower: Colour alone, the piece that reads whole in a phone's
 * first screen. The node the step names is always the first id.
 */
export function frameIdsOf(step: DraftedNextStep, graph: FrameGraph, narrow: boolean): string[] {
  if (step.kind !== "next") return narrow ? ["color"] : [...BRAND_NODES];
  if (narrow) return [step.node];
  const sources = graph.edges.filter(([, to]) => to === step.node).map(([from]) => from);
  const told = graph.stages.find((stage) => stage.id === "told")?.nodes ?? [];
  if (sources.length > 0 && sources.every((id) => told.includes(id))) {
    return [step.node, ...told];
  }
  return [step.node, ...sources];
}

/** A card on the board in board px, with the screen px its label takes above it. */
export interface CardBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label: number;
}

/** The screen px a card's name takes over it from far (ORV-380): the label of every box. */
export const FAR_NAME = 24;
/** A stage's ground reaches this far past its cards, labels included, on each side (design 5A.3). */
export const STAGE_PAD = 24;
/** The band over a stage's ground that its name stands in, in board px (design 5A.3). */
export const STAGE_NAME_BAND = 40;
/** The width the first view keeps free for a stage's name: the card's own width, wider than any name. */
const STAGE_NAME_WIDTH = 320;

/** The id a stage's name has in the first view's boxes and framed set. */
export const stageNameId = (stage: string) => `stage:${stage}`;

/**
 * The stages' names as boxes of the first view (design 3.4, "Stage names"): each stands in the 40 px
 * band over its ground's top start corner, so it is one more box that must be whole or outside the
 * board. A box's `label` is the screen px the node labels take above a card, which the ground also
 * keeps, so the name's top is read as a card's top is. The box reaches 24 board px under the band, a
 * little more than the name itself, which only asks the first view for that much more room.
 */
export function stageNameBoxes(boxes: readonly CardBox[], stages: FrameGraph["stages"]): CardBox[] {
  return stages.flatMap((stage) => {
    const own = boxes.filter((b) => stage.nodes.includes(b.id));
    const first = own[0];
    if (first === undefined) return [];
    return [
      {
        id: stageNameId(stage.id),
        x: Math.min(...own.map((b) => b.x)) - STAGE_PAD,
        y: Math.min(...own.map((b) => b.y)) - STAGE_PAD - STAGE_NAME_BAND,
        w: STAGE_NAME_WIDTH,
        h: STAGE_NAME_BAND,
        label: first.label,
      },
    ];
  });
}

/** `ids` with the name of every stage whose nodes are all in it: a stage framed whole brings its name. */
export function withStageNames(ids: readonly string[], stages: FrameGraph["stages"]): string[] {
  return [
    ...ids,
    ...stages
      .filter((stage) => stage.nodes.every((node) => ids.includes(node)))
      .map((stage) => stageNameId(stage.id)),
  ];
}

/** Screen px kept free inside the pane on each side of the framed set. */
export interface Padding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** A box in the pane's own px, such as the dock's. */
export interface PaneRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface WholeView {
  x: number;
  y: number;
  zoom: number;
  /** False when no zoom gave a view with every card whole or outside: the view is the plain fit. */
  whole: boolean;
}

/** A card keeps this far from the pane's edges, and this far from the dock, or lies wholly outside the pane. */
const WHOLE_INSET = 16;
const DOCK_CLEAR = 8;
/**
 * Pans are tried in steps of this many px across and down. Down is finer because a card that must
 * stand wholly outside the board box (its border included) can be one px short of it on a 4 px grid,
 * which cost a whole zoom step (N4 at 1280 by 800, ORV-346 rework 1).
 */
const PAN_STEP_X = 4;
const PAN_STEP_Y = 1;
/** Under this pane width the first view frames the next node alone. */
export const WHOLE_NARROW_BELOW = 640;
/** The zoom the search starts from (wide, narrower) and the least it goes to. */
export const WHOLE_ZOOM = { wide: 1, narrow: 0.9, min: 0.3 } as const;
/** A frame held at the top is searched first at most this many px below its place (design row W1). */
const TOP_REACH = 12;
/**
 * The most pans the search looks at in all (R-S2). A board no zoom can frame would otherwise visit
 * every pan of every zoom (6 million of them in 165 ms at a pane of 1016 by 684, 41 million in 1.6 s
 * at 2400 by 1300). The real states take at most 376 000 (N8 to N11 and N13 at a pane of 3000 by
 * 1400, the largest tried), so this is about 2.7 times that and never stops a real frame; past it the
 * search gives up and the plain fit comes back with `whole: false`.
 */
export const WHOLE_WORK = 1_000_000;
/** Float noise from a zoom times a position never fails a box that sits on its limit. */
const EPSILON = 1e-6;

/** The framed set's padding in screen px: `dock` is the height the dock covers at the pane's foot. */
export function wholePadding(narrow: boolean, dock: number): Padding {
  return narrow
    ? { top: 16, right: 16, bottom: dock + 16, left: 16 }
    : { top: 24, right: 32, bottom: dock + 16, left: 32 };
}

interface ScreenBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * A box is whole when it stands inside the inset and clear of the dock, or has no point inside the
 * board box: the pane and the `edge` px of the board's own border around it.
 */
function isWhole(
  b: ScreenBox,
  pane: { w: number; h: number },
  dock: PaneRect | null,
  edge: number,
): boolean {
  if (
    b.right <= EPSILON - edge ||
    b.left >= pane.w + edge - EPSILON ||
    b.bottom <= EPSILON - edge ||
    b.top >= pane.h + edge - EPSILON
  ) {
    return true;
  }
  const inside =
    b.left >= WHOLE_INSET - EPSILON &&
    b.right <= pane.w - WHOLE_INSET + EPSILON &&
    b.top >= WHOLE_INSET - EPSILON &&
    b.bottom <= pane.h - WHOLE_INSET + EPSILON;
  if (!inside) return false;
  if (dock === null) return true;
  return (
    b.right <= dock.left - DOCK_CLEAR + EPSILON ||
    b.left >= dock.right + DOCK_CLEAR - EPSILON ||
    b.bottom <= dock.top - DOCK_CLEAR + EPSILON ||
    b.top >= dock.bottom + DOCK_CLEAR - EPSILON
  );
}

/** A card's box on the screen at `zoom`, before any pan. */
function screenOf(b: CardBox, zoom: number): ScreenBox {
  return {
    left: b.x * zoom,
    right: (b.x + b.w) * zoom,
    top: b.y * zoom - b.label,
    bottom: (b.y + b.h) * zoom,
  };
}

/** The box that holds a set of boxes. */
function hullOf(set: readonly ScreenBox[]): ScreenBox {
  return {
    left: Math.min(...set.map((b) => b.left)),
    right: Math.max(...set.map((b) => b.right)),
    top: Math.min(...set.map((b) => b.top)),
    bottom: Math.max(...set.map((b) => b.bottom)),
  };
}

/**
 * The first view, found by search (design 3.4, "How the view is found"). From `zmax` down to `zmin`
 * in hundredths of a zoom, every pan (4 px across, 1 px down) that keeps the framed boxes inside the pane less
 * `pad`, the one nearest the preferred pan first (centred across; centred down, or at the top when
 * `down` is `top`): the first zoom with a pan under which every box, framed or not, is whole inside the
 * inset and clear of the dock, or wholly outside the board box (the pane and its `edge` px of border, 0 by default), wins. A box is its card with its label above
 * it. When `down` is `top` the search runs twice: first only the pans at most `TOP_REACH` (12) px below
 * the place, then, only if that finds none, every pan. When no zoom passes the plain fit of the framed set comes back with `whole: false`, so a story
 * play can fail on it and the case is seen. The search looks at `WHOLE_WORK` pans at most, in both runs together, so a board
 * no zoom can frame never holds the page for seconds (R-S2). Pure: the same input gives the same view.
 */
export function wholeCardView(
  boxes: readonly CardBox[],
  framed: readonly string[],
  pane: { w: number; h: number },
  pad: Padding,
  dock: PaneRect | null,
  zmax: number,
  zmin: number,
  down: "centre" | "top",
  edge = 0,
): WholeView {
  const inFrame = boxes.filter((b) => framed.includes(b.id));
  if (inFrame.length === 0) return { x: 0, y: 0, zoom: zmax, whole: false };
  const availW = pane.w - pad.left - pad.right;
  const availH = pane.h - pad.top - pad.bottom;
  /** The pan range of the framed set at `zoom`, and the preferred pan inside it; null when it does not fit. */
  const pansAt = (zoom: number) => {
    const hull = hullOf(inFrame.map((b) => screenOf(b, zoom)));
    const xMin = Math.ceil(pad.left - hull.left - EPSILON);
    const xMax = Math.floor(pane.w - pad.right - hull.right + EPSILON);
    const yMin = Math.ceil(pad.top - hull.top - EPSILON);
    const yMax = Math.floor(pane.h - pad.bottom - hull.bottom + EPSILON);
    if (xMin > xMax || yMin > yMax) return null;
    const centredX = Math.round(pad.left + (availW - (hull.right - hull.left)) / 2 - hull.left);
    const centredY = Math.round(pad.top + (availH - (hull.bottom - hull.top)) / 2 - hull.top);
    return {
      xMin,
      xMax,
      yMin,
      yMax,
      x: Math.min(xMax, Math.max(xMin, centredX)),
      y: down === "top" ? yMin : Math.min(yMax, Math.max(yMin, centredY)),
    };
  };
  let plain: WholeView | null = null;
  let work = 0;
  /**
   * The first zoom, from `zmax` down, with a pan under which every box is whole; only pans up to
   * `reach` steps below the preferred place are tried (Infinity: every pan).
   */
  const search = (reach: number): WholeView | null => {
    for (
      let hundredths = Math.round(zmax * 100);
      hundredths >= Math.round(zmin * 100);
      hundredths--
    ) {
      const zoom = hundredths / 100;
      const pans = pansAt(zoom);
      if (pans === null) continue;
      plain ??= { x: pans.x, y: pans.y, zoom, whole: false };
      const all = boxes.map((b) => screenOf(b, zoom));
      let best: WholeView | null = null;
      let bestAt = Infinity;
      const kLast = Math.floor((pans.xMax - pans.x) / PAN_STEP_X);
      const lLast = Math.min(reach, Math.floor((pans.yMax - pans.y) / PAN_STEP_Y));
      for (let k = Math.ceil((pans.xMin - pans.x) / PAN_STEP_X); k <= kLast; k++) {
        const x = pans.x + k * PAN_STEP_X;
        for (let l = Math.ceil((pans.yMin - pans.y) / PAN_STEP_Y); l <= lLast; l++) {
          if (++work > WHOLE_WORK) return null;
          const near = (k * PAN_STEP_X) ** 2 + (l * PAN_STEP_Y) ** 2;
          if (near >= bestAt) continue;
          const y = pans.y + l * PAN_STEP_Y;
          const cut = all.some(
            (b) =>
              !isWhole(
                { left: b.left + x, right: b.right + x, top: b.top + y, bottom: b.bottom + y },
                pane,
                dock,
                edge,
              ),
          );
          if (cut) continue;
          best = { x, y, zoom, whole: true };
          bestAt = near;
        }
      }
      if (best !== null) return best;
    }
    return null;
  };
  // A frame held at the top keeps its place: a neighbour that would be cut costs a zoom step, not a
  // pan far below the place (row W1). Only when no zoom holds the place is every pan tried.
  const held = down === "top" ? search(TOP_REACH) : null;
  const found = held ?? search(Infinity);
  if (found !== null) return found;
  if (plain !== null) return plain;
  // No zoom down to the floor fits the framed set: the floor, centred.
  const hull = hullOf(inFrame.map((b) => screenOf(b, zmin)));
  return {
    x: Math.round(pad.left + (availW - (hull.right - hull.left)) / 2 - hull.left),
    y:
      down === "top"
        ? Math.round(pad.top - hull.top)
        : Math.round(pad.top + (availH - (hull.bottom - hull.top)) / 2 - hull.top),
    zoom: zmin,
    whole: false,
  };
}

// ----- the board beside the step panel (ORV-367 design section 4) -----

/** A board viewport: the pan in screen px and the zoom. */
export interface PanZoom {
  x: number;
  y: number;
  zoom: number;
}

type Pane = { w: number; h: number };

/** Screen px kept between an opened card and the pane's edge or the dock. */
const OPEN_MARGIN = 16;
/** The zoom an opened card is read at: under it the card's words are too small (design 4). */
const OPEN_ZOOM = { min: 0.8, max: 1 } as const;

/** The least move that puts `[start, end]` inside `[low, high]`; a span too long shows its start. */
const slide = (start: number, end: number, low: number, high: number) =>
  start < low || end - start > high - low ? low - start : end > high ? high - end : 0;

/**
 * B1: the card keeps its place and zoom; only when it or its label is not whole and clear of the
 * dock (`cover`, screen px at the pane's foot) does the view pan, the least it needs. `head` is what
 * covers the pane's top, such as the run's floating line (ORV-374).
 */
export function leastPanTo(
  card: CardBox,
  view: PanZoom,
  pane: Pane,
  cover: number,
  head = 0,
): PanZoom {
  if (head !== 0) {
    const free = { ...pane, h: pane.h - head };
    const under = leastPanTo(card, { ...view, y: view.y - head }, free, cover);
    return { ...under, y: under.y + head };
  }
  const left = card.x * view.zoom + view.x;
  const top = card.y * view.zoom + view.y - card.label * Math.max(1, view.zoom);
  const right = left + card.w * view.zoom;
  const bottom = card.y * view.zoom + view.y + card.h * view.zoom;
  const foot = pane.h - cover;
  const dx =
    left >= 0 && right <= pane.w ? 0 : slide(left, right, OPEN_MARGIN, pane.w - OPEN_MARGIN);
  const dy = top >= 0 && bottom <= foot ? 0 : slide(top, bottom, OPEN_MARGIN, foot - OPEN_MARGIN);
  return { x: view.x + dx, y: view.y + dy, zoom: view.zoom };
}

/**
 * B2: the card with its label goes to the middle of the part above the dock, at the present zoom
 * held between 0.8 and 1, less only when it would not fit there.
 */
export function centreOn(
  card: CardBox,
  pane: Pane,
  cover: number,
  zoomNow: number,
  head = 0,
): PanZoom {
  const free = pane.h - cover - head;
  const zoom = Math.min(
    Math.max(OPEN_ZOOM.min, Math.min(OPEN_ZOOM.max, zoomNow)),
    (pane.w - 2 * OPEN_MARGIN) / card.w,
    (free - 2 * OPEN_MARGIN - card.label) / card.h,
  );
  return {
    x: pane.w / 2 - (card.x + card.w / 2) * zoom,
    y: head + (free - card.h * zoom - card.label) / 2 + card.label - card.y * zoom,
    zoom,
  };
}
