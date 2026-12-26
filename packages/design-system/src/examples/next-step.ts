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

/** The ten nodes the walk goes through, in path order: the fill order the board's Tab order follows. */
export const PATH_NODES = [
  "positioning",
  "identity-frame",
  "architecture",
  "name",
  "core-idea",
  "verbal",
  "logo-type",
  "color",
  "logo-mark",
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
  | "business.question.scripts"
  | "business.next.checkWords";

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
  | "N14"
  | "N15";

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
  if (id === "verbal") {
    // A part that is a draft or out of date: nothing drafted never holds the path (ORV-376 2.4).
    // Out of date behind an earlier step that is too, the line of the out of date steps leads there
    // first (ORV-368 design section 5), and the words are one of the steps it counts.
    const is = foundationNode(view, id)?.standing.is;
    return is === "draft" || (is === "changed" && outOfDateOf(view)[0] === "verbal")
      ? { state: "N15", action: "business.next.checkWords" }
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

/**
 * The brand words wait for the personality and the core idea: nothing held, and no draft offered.
 * The engine gives the node no `waiting` state, since a part can be written at any time.
 */
export const verbalWaits = (node: FoundationOf<"verbal">): boolean =>
  node.draft === null &&
  node.parts.every((part) => part.words === null) &&
  !node.controls.includes("draft");

/** A foundation node in state `waiting`, or the words with what they wait for; Positioning never waits. */
function isWaiting(view: BusinessView, id: PathNodeId): boolean {
  if (id === "verbal") {
    const node = foundationNode(view, id);
    return node !== undefined && verbalWaits(node);
  }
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
  // Nothing waits for the brand words and they cannot be skipped, so the path never stops on them.
  const unsettled = PATH_NODES.filter(
    (id) => id !== "verbal" && !isSettled(view, id) && !isSkipped(view, id),
  );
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

// ----- finding the step on the board (design 3.4) -----

/** What `frameIdsOf` reads of the board: its edges as `[source, target]` and its stages with their nodes. */
export interface FrameGraph {
  edges: readonly (readonly [string, string])[];
  stages: readonly { id: string; nodes: readonly string[] }[];
}

/** The six nodes of the brand as it stands, framed in a done or stopped state when the board is wide. */
const BRAND_NODES = ["core-idea", "name", "color", "typography", "logo-type", "logo-mark"] as const;

/**
 * The one rule for the end (ORV-380): with the run over, or with no step next, the board shows the
 * brand as it stands, whole, and the card whose turn it is with it. Narrower it shows one card: the
 * logo at the end of a run, else Colour. Null while a step is next and no run has just ended.
 */
export function brandFrameIds(
  step: DraftedNextStep,
  narrow: boolean,
  over: boolean,
): string[] | null {
  if (!over && step.kind === "next") return null;
  if (narrow) return [over ? "logo-mark" : "color"];
  const ids: string[] = [...BRAND_NODES];
  if (step.kind === "next" && !ids.includes(step.node)) ids.push(step.node);
  return ids;
}

/**
 * The nodes the first view brings into frame (design 3.4, "What is framed"). Next, wide: the named
 * node and every node with an edge into it; when every one of those sources is in the first stage
 * (Positioning's four answers), that whole stage. Next, narrower: the named node alone. Done or
 * stopped, wide: the six brand nodes; narrower: Colour alone, the piece that reads whole in a phone's
 * first screen. The node the step names is always the first id.
 */
export function frameIdsOf(step: DraftedNextStep, graph: FrameGraph, narrow: boolean): string[] {
  const brand = brandFrameIds(step, narrow, false);
  if (brand !== null || step.kind !== "next") return brand ?? [];
  if (narrow) return [step.node];
  const sources = graph.edges.filter(([, to]) => to === step.node).map(([from]) => from);
  const told = graph.stages.find((stage) => stage.id === "told")?.nodes ?? [];
  if (sources.length > 0 && sources.every((id) => told.includes(id))) {
    return [step.node, ...told];
  }
  return [step.node, ...sources];
}

/** The screen px a card's name takes over it from far (ORV-380): the label of every box. */
export const FAR_NAME = 24;

/** How far a part's line stands round its cards, in board px (ORV-394 design 2.4). */
export const PART_ROUND = 40;
/** The room a part's name has over the names of its cards: in board px, and at least on screen. */
export const PART_OVER = { board: 84, screen: 32 } as const;

/** Under this pane width the first view frames the next node alone. */
export const WHOLE_NARROW_BELOW = 640;
