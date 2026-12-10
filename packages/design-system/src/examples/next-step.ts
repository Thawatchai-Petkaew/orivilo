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

/** `next-step-1` and `path-end-1`: what the board names to do next, or why it names none. */
export function nextStepOf(view: BusinessView): NextStep {
  for (const id of PATH_NODES) {
    const step = stepOfNode(view, id);
    if (step !== null) return { kind: "next", node: nodeOfStep(id, step), ...step };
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

/** What the rail says of `id` under `step` (design 3.3): the node the walk names is `next`, whatever its own state. */
export function pathStateOf(view: BusinessView, step: NextStep, id: PathNodeId): PathState {
  if (step.kind === "next" && step.node === id) return "next";
  if (step.kind === "stopped" && step.node === id) return "stopped";
  if (isSettled(view, id)) return "done";
  if (isSkipped(view, id)) return "skipped";
  if (isWaiting(view, id)) return "waiting";
  return "open";
}
