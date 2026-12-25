import type { StoredBrandDraft } from "./brand-draft";
import { type ChangeValue, changeValueOf } from "./change";
import { CHAT_NODE_IDS, type ChatNodeId } from "./chat-board";
import {
  newestByNode,
  type PersonalityOn,
  personalityNow,
  storedPayloadOf,
  type StoredEntry,
} from "./foundation";
import { positioningNow } from "./foundation-marks";
import { type estimateRound, LOGO_ROUND_REQUESTS, logoFrameOf } from "./logo-image";
import { positioningGate, type StoredChoice, type StoredDraft } from "./positioning";
import {
  RUN_NODES,
  RUN_STEP_IDS,
  RUN_STEPS,
  runEstimate,
  type RunNodeId,
  type RunStepId,
} from "./run";
import {
  toBusinessView,
  type BusinessView,
  type FoundationNode,
  type SavedBusiness,
  type StoredLogoRound,
} from "./view";

/**
 * What a change does to a board (ORV-388 tech notes section 8; ORV-381 rows 2 and 9). What rests on
 * what is never said here a second time: a change nobody has saved is put in as the rows its save
 * would write, the board is read twice by its own rules, and the two readings are compared. Pure.
 */

const nodeOf = (view: BusinessView, id: ChatNodeId): FoundationNode | undefined =>
  view.foundation.find((n) => n.id === id);

const familiesOf = (faces: ReadonlyArray<{ id: string }>) => faces.map((face) => face.id);

/** The texts of a business node's fields: the person's answer, else what AI read for it. */
const fieldsOf = (view: BusinessView, id: ChatNodeId): Array<string | string[] | null> =>
  (view.nodes.find((n) => n.id === id)?.fields ?? []).map(({ answer, readings }) => {
    if (answer !== null) return answer.text;
    return readings.length > 0 ? readings.map((r) => r.value) : null;
  });

function foundationShows(view: BusinessView, node: FoundationNode): unknown {
  switch (node.id) {
    case "identity-frame":
    case "core-idea":
      return changeValueOf(view, node.id);
    case "architecture":
      return (node.value ?? node.drafted)?.key ?? null;
    case "name":
      return node.name ?? node.drafted;
    case "logo-type": {
      const decision = node.decision ?? node.drafted;
      return decision && [decision.type, decision.name];
    }
    case "logo-mark":
      return node.pick?.draftId ?? node.drafted?.draftId ?? null;
    case "color": {
      // `drafted` is there only while the answers alone decide nothing.
      const decided = node.drafted ?? node.decisions;
      return [
        node.own?.hex,
        decided?.signature?.value,
        decided?.neutral?.value,
        decided?.canvas?.value,
        node.carried?.family,
        node.carried?.hex,
      ].map((value) => value ?? null);
    }
    case "typography": {
      const faces = node.faces ?? node.drafted;
      return faces && [familiesOf(faces.reading), familiesOf(faces.display)];
    }
  }
}

/**
 * What a node shows, as one text to compare: the person's value, else the draft on it, with no rule
 * id and no reason. Null when it shows nothing.
 */
export function shownOf(view: BusinessView, node: ChatNodeId): string | null {
  let shows: unknown;
  if (node === "positioning") {
    // A statement agreed on older answers stays on the board until a new draft is there.
    const { statement } = view.positioning;
    const kept = statement === null ? null : { node, statement: statement.text };
    shows = [changeValueOf(view, node) ?? kept, ...fieldsOf(view, node)];
  } else {
    const inFoundation = nodeOf(view, node);
    shows = inFoundation ? foundationShows(view, inFoundation) : fieldsOf(view, node);
  }
  const nothing =
    shows === null || (Array.isArray(shows) && shows.every((value: unknown) => value === null));
  return nothing ? null : JSON.stringify(shows);
}

const standingOf = (view: BusinessView, node: RunNodeId) =>
  node === "positioning" ? view.positioning.standing : nodeOf(view, node)?.standing;

/**
 * The nodes that may hold back the step of this node: what it rests on, but for the person's own
 * answers, which hold nothing back. A held step is named by no node, so these are asked for theirs;
 * one that is not out of date names none.
 */
function holdersOf(view: BusinessView, node: RunNodeId): RunNodeId[] {
  const step = RUN_STEP_IDS.find((id) =>
    (RUN_STEPS[id].fills as readonly RunNodeId[]).includes(node),
  );
  if (step === undefined) return [];
  return RUN_STEPS[step].restsOn.filter((on) => standingOf(view, on)?.by !== "person");
}

/**
 * The difference between two views of one project: the nodes that show something else, and the nodes
 * that went out of date. These are the direct marks, what the board will say, and no chain behind
 * them.
 */
export function boardDiff(
  before: BusinessView,
  after: BusinessView,
): { changed: ChatNodeId[]; outOfDate: RunNodeId[] } {
  const marked = (view: BusinessView, node: RunNodeId) => standingOf(view, node)?.is === "changed";
  return {
    changed: CHAT_NODE_IDS.filter((node) => shownOf(before, node) !== shownOf(after, node)),
    outOfDate: RUN_NODES.filter((node) => marked(after, node) && !marked(before, node)),
  };
}

/** What stands in place of a node's value: one that is known, or `null` for a draft nobody has seen yet. */
export type BoardChange = { node: RunNodeId; value: ChangeValue | null };

type ImagePrices = Parameters<typeof estimateRound>[2];

/** The texts of the newest answers, as the server reads them when it saves or drafts. */
function basisOf(saved: SavedBusiness) {
  const intakeId = saved.positioning?.intakeId ?? "";
  const ofNewest = <D extends { intakeId: string }>(draft: D | null | undefined): D | null =>
    draft?.intakeId === intakeId ? draft : null;
  const positioningDraft = ofNewest(saved.positioning?.draft);
  const brandDraft = ofNewest(saved.brandDraft);
  const choice = saved.positioning?.choice ?? null;
  const gate = positioningGate({
    newestIntakeId: intakeId,
    choice,
    draftOfNewest: positioningDraft !== null,
  });
  const newest = newestByNode(saved.foundation ?? []);
  const positioning = positioningNow(gate, choice, positioningDraft);
  return { intakeId, choice, newest, brandDraft, positioning };
}

/** The board after a press on this value: the row its save writes in the place of the node's. */
function withValue(saved: SavedBusiness, value: ChangeValue): SavedBusiness {
  const { intakeId, newest, brandDraft: draft, positioning } = basisOf(saved);
  const row = { id: "preview", createdAt: saved.project.createdAt };
  if (value.node === "positioning") {
    const { statement } = value;
    const choice: StoredChoice = {
      ...row,
      intakeId,
      kind: "written",
      statement,
      draftId: null,
      option: null,
    };
    return { ...saved, positioning: { ...saved.positioning, intakeId, choice } };
  }
  const { node, ...payload } = value;
  const own = {
    node,
    kind: node === "core-idea" ? "written" : "given",
    payload,
    // The two arms of a value are the payloads of these two entries.
  } as Parameters<typeof storedPayloadOf>[0];
  const stored = storedPayloadOf(own, {
    draft,
    positioning,
    personality: personalityNow(newest, draft),
    newest,
  });
  // No older row of the node stays beside it, so the time of the row decides nothing.
  const others = (saved.foundation ?? []).filter((entry) => entry.node !== node);
  const entry = { ...row, node, kind: own.kind, payload: stored } as StoredEntry;
  return { ...saved, foundation: [...others, entry] };
}

/** A text no person and no model writes: it begins with a character that stands for nothing. */
const unseenText = (n: number) => `\uE000unseen ${n}`;
const UNSEEN = {
  id: "unseen",
  modelId: "unseen",
  adapter: { id: "unseen", version: "1" },
  promptVersion: "unseen",
};
const unseenOptions = () => [1, 2, 3].map((n) => ({ statement: unseenText(n), quotes: [] }));

/** With no draft to take them from, the middle of every scale. */
const MIDDLE: PersonalityOn["axes"] = {
  playful: 50,
  expressive: 50,
  structured: 50,
  warm: 50,
  premium: 50,
};

/**
 * The board once the step of this node has made its draft again: a draft nobody has seen, made from
 * what the board says now. On a node the person has answered nothing changes, because a new draft
 * does not touch an answer; so too on a node that no step makes.
 */
function withUnseen(saved: SavedBusiness, node: RunNodeId): SavedBusiness {
  const { intakeId, choice, newest, brandDraft, positioning } = basisOf(saved);
  if (node === "positioning") {
    // An agreed or skipped positioning goes before any draft beside it, so it needs no check here.
    const draft: StoredDraft = {
      ...UNSEEN,
      job: "positioning-draft",
      intakeId,
      options: unseenOptions(),
    };
    return { ...saved, positioning: { choice, intakeId, draft } };
  }
  if (node === "identity-frame" || node === "core-idea") {
    if (newest[node] !== null) return saved;
    const draft: StoredBrandDraft = {
      ...UNSEEN,
      job: "brand-draft",
      intakeId,
      options: unseenOptions(),
      brand: {
        personality: {
          words: [1, 2, 3].map(unseenText),
          never: unseenText(4),
          // New scales are not known, and a guess would name nodes that may stay as they are.
          axes: brandDraft?.brand.personality.axes ?? MIDDLE,
        },
        on: { positioning, personality: personalityNow(newest, null) },
      },
    };
    return { ...saved, brandDraft: draft };
  }
  if (node === "logo-mark") {
    const picked = saved.logo?.picked ?? null;
    if (picked !== null) return saved;
    const frame = logoFrameOf(toBusinessView(saved));
    if (frame.status !== "ready") return saved;
    const round: StoredLogoRound = {
      id: UNSEEN.id,
      createdAt: saved.project.createdAt,
      modelId: UNSEEN.modelId,
      promptVersion: UNSEEN.promptVersion,
      frame,
      requested: LOGO_ROUND_REQUESTS,
      returned: 1,
      estimateMicroUsd: 0,
      drafts: [{ id: unseenText(1), variation: 0, mediaType: "image/png" }],
    };
    return { ...saved, logo: { newest: round, picked } };
  }
  return saved;
}

const withUnseenSteps = (saved: SavedBusiness, steps: readonly RunStepId[]) =>
  RUN_STEP_IDS.filter((id) => steps.includes(id))
    .flatMap((id): readonly RunNodeId[] => RUN_STEPS[id].fills)
    .reduce(withUnseen, saved);

/**
 * The same difference for changes nobody has saved, and what making the marked nodes again would
 * cost. `microUsd` is null when a price is missing, and 0 when there is nothing to make.
 *
 * A step that waits for another is held, so its node names no step to press. That is why the marked
 * nodes are read again with the drafts of the steps found in place, until none brings another step.
 * A node that holds one of them may have been out of date before; its step is paid for all the same.
 * Nodes that only those drafts put out of date are the chain behind the change and do not count.
 */
export function previewOf(
  saved: SavedBusiness,
  changes: readonly BoardChange[],
  prices?: ImagePrices,
): {
  changed: ChatNodeId[];
  outOfDate: RunNodeId[];
  again: { steps: RunStepId[]; microUsd: number | null };
} {
  // Without the run: a step under way is not offered either, and its cost would be missing.
  const before = { ...saved };
  delete before.run;
  // In fill order, so that a node rests on what the changes before it say.
  const after = RUN_NODES.flatMap((node) => changes.filter((c) => c.node === node)).reduce(
    (board: SavedBusiness, { node, value }) =>
      value === null ? withUnseen(board, node) : withValue(board, value),
    before,
  );
  const diff = boardDiff(toBusinessView(before), toBusinessView(after));

  const steps = new Set<RunStepId>();
  for (let board = after, more = diff.outOfDate.length > 0; more;) {
    const view = toBusinessView(board);
    const asked = diff.outOfDate.flatMap((node) => [node, ...holdersOf(view, node)]);
    const found = asked.flatMap((node) => {
      const step = standingOf(view, node)?.again ?? null;
      return step === null || steps.has(step) ? [] : [step];
    });
    for (const step of found) steps.add(step);
    board = withUnseenSteps(board, found);
    more = found.length > 0;
  }
  const again = RUN_STEP_IDS.filter((id) => steps.has(id));
  const cost = runEstimate(again, prices === undefined ? {} : { prices });
  return { ...diff, again: { steps: again, microUsd: cost.ok ? cost.microUsd : null } };
}
