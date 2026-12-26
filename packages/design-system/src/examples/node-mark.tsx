"use client";

import {
  type BusinessNodeId,
  type BusinessView,
  type FoundationNodeId,
  type FoundationNode,
  type NodeStanding,
  RUN_STEP_IDS,
  RUN_STEPS,
  runEstimate,
  type RunReason,
  type RunStepId,
  type RunStepView,
  type Standing,
} from "@orivilo/intent-engine";
import { type ComponentType, useEffect, useState } from "react";
import type { NodeFrame, NodeFrameState, NodeGlyph } from "../components/canvas-board/graph";
import { MARKS, NodeStateMark } from "../components/canvas-node/NodeStateMark";
import { Button, Panel, Skeleton, Spinner } from "../components/index";
import { formatBangkokClock, formatUsd } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";
import {
  draftedLine,
  familyWord,
  FIELD_NOTE,
  foundationStateLine,
  listOfNodes,
  nodeStateLine,
  nodeTitle,
} from "./business-text";
import { Phrases, Strip } from "./color-view";
import { nextColourLine } from "./logo-mark-text";
import { logoStopLines } from "./logo-mark-text";
import { DraftImage } from "./logo-mark-view";
import { verbalWaits } from "./next-step";

/**
 * How a node stands (ORV-374; ORV-380 design section 4): one function, `nodeFrameFor`, gives the
 * state, its word, who made the node and its main action to the card, to the list of steps and to
 * the slot of the step's panel. Every state is read from the engine's view; nothing here works a
 * standing out.
 */

/** What the hook that drives the run holds back (`useBrandRun`'s `halted` and `pending`). */
export interface RunHeld {
  halted: "unreachable" | "refused" | null;
  pending: "stop" | "go" | null;
  /** The server did not take the person's stop (D21). */
  stopLost?: boolean | undefined;
  /** The act that did not get through, which the main button repeats (`useBrandRun`'s `again`). */
  again?: "retry" | "go" | "stop" | null | undefined;
  /** The look at the server is waiting for its answer. */
  looking?: boolean | undefined;
  /** Set by `heldForMarks`: the server answered no, so nothing says it cannot be reached. */
  refused?: boolean | undefined;
}

export type NodeMark =
  /** `keeps`: the node holds the person's own out of date answer, which stays in view (D28). */
  | { kind: "making"; keeps?: boolean | undefined }
  /** It was being made, and the server cannot be reached (D19). `stale`: what it holds is out of date. */
  | { kind: "offline"; stale?: boolean | undefined }
  | { kind: "draft"; by: "ai" | "rules" | "form" }
  | { kind: "changed"; by: Standing["by"]; again: Standing["again"] }
  | {
      kind: "failed";
      step: RunStepId;
      reason: RunReason;
      retryAt: number | null;
      held: boolean;
    }
  | { kind: "settled"; chosen: boolean }
  | { kind: "plain" };

/**
 * The steps that look started: the ones running, and the one the run is about to call. With no
 * answer from the server nothing claims to be working; a stop or a refusal starts no next one.
 */
export function stepsUnderWay(view: BusinessView, held: RunHeld): RunStepId[] {
  const run = view.run;
  if (run === undefined || held.halted === "unreachable") return [];
  const starting = run.state === "on" && held.halted === null && held.pending !== "stop";
  return run.steps
    .filter((s) => s.state === "running" || (starting && s.id === run.next))
    .map((s) => s.id);
}

const foundationOf = (view: BusinessView, id: string) => view.foundation.find((n) => n.id === id);

/** The engine's standing of a node the run works on; the four lead nodes have none. */
export function standingOf(view: BusinessView, id: string): Standing | undefined {
  return id === "positioning" ? view.positioning.standing : foundationOf(view, id)?.standing;
}

/** Whether the step is running, or is the one a run that is on calls now. */
const isMade = (view: BusinessView, step: RunStepId): boolean =>
  view.run?.steps.some((s) => s.id === step && s.state === "running") === true ||
  (view.run?.state === "on" && view.run.next === step);

/**
 * Whether a press or the run drafts the node: not one the person has settled, and not a personality
 * they answered, also when it is out of date: the job takes it as settled (D28). A colour the rules
 * worked out is drafted over while the colour step is under way (ORV-363 row 8).
 */
export function draftedFor(view: BusinessView, id: string): boolean {
  const standing = standingOf(view, id);
  if (standing?.is === "person")
    return id === "color" && standing.by === "rules" && isMade(view, "color");
  return !(id === "identity-frame" && standing?.is === "changed" && standing.by === "person");
}

export const stepOfNode = (id: string): RunStepId | undefined =>
  RUN_STEP_IDS.find((step) => (RUN_STEPS[step].fills as readonly string[]).includes(id));

const nodeState = (view: BusinessView, id: string): string =>
  foundationOf(view, id)?.state ?? view.nodes.find((n) => n.id === id)?.state ?? "";

/** States that keep today's line with no glyph, whoever stands on the node. */
const PLAIN_STATES = ["skipped", "waiting", "empty", "notInVersion", "needsAnswer"];

/** Who the person's answer on the node is by: their own words, or a draft picked or edited. */
function answerLabel(view: BusinessView, id: string): string | undefined {
  if (id === "positioning") return view.positioning.statement?.label;
  const node = foundationOf(view, id);
  if (node?.id === "identity-frame" || node?.id === "color") return node.by?.label;
  if (node?.id === "verbal") {
    // One label where the parts agree; where they do not, the person has had a hand in a draft.
    const labels = new Set(node.parts.flatMap((part) => part.label?.label ?? []));
    return labels.size > 1 ? "business.positioning.by.edited" : [...labels][0];
  }
  return node?.id === "core-idea" ? node.statement?.label : undefined;
}

type VerbalNode = Extract<FoundationNode, { id: "verbal" }>;

/** Who the brand words are by (ORV-376 design 2.3): AI's while one part is nobody's. */
function verbalMade(m: Messages, view: BusinessView, node: VerbalNode): Made | undefined {
  if (node.parts.some((part) => part.by === "ai")) return { by: "ai", word: m.business.draft.by };
  if (node.parts.every((part) => part.by === null)) return undefined;
  const drafted = draftedLine(m, answerLabel(view, node.id));
  return drafted === undefined
    ? { by: "person", word: m.business.positioning.by.own }
    : { by: "ai", word: drafted };
}

/** "1 of 4 parts checked", once a part is settled; a part with nothing does not count. */
function checkedLine(m: Messages, node: VerbalNode): string | null {
  const n = node.parts.filter((part) => part.is === "person").length;
  const total = node.parts.filter((part) => part.words !== null).length;
  return n === 0 ? null : fill(m.business.verbal.checked, { n: String(n), total: String(total) });
}

/** The line that says why a node was not made; the brand words say what there is to do. */
function reasonLine(
  m: Messages,
  locale: Locale,
  id: string,
  reason: RunReason,
  retryAt: number | null,
): string {
  const gaveNothing: readonly RunReason[] = [
    "failed",
    "ai-failed",
    "ai-rate-limited",
    "ai-spend-cap",
  ];
  return id === "verbal" && gaveNothing.includes(reason)
    ? m.business.verbal.failed
    : failureReason(m, locale, reason, retryAt);
}

const waitingForWords = (m: Messages, locale: Locale): string =>
  fill(m.business.state.waiting, {
    nodes: listOfNodes(m, locale, ["identity-frame", "core-idea"]),
  });

/** Whether the person's answer on the node is a draft they picked or edited. */
const chosenDraft = (view: BusinessView, id: string): boolean =>
  ["business.positioning.by.picked", "business.positioning.by.edited"].includes(
    answerLabel(view, id) ?? "",
  );

/** First match: made, skipped, failed, out of date, a draft, settled, else today's card. */
export function nodeMarkOf(view: BusinessView, id: string, held: RunHeld): NodeMark {
  const standing = standingOf(view, id);
  if (standing === undefined) return { kind: "plain" };
  const is: NodeStanding = standing.is;
  const step = stepOfNode(id);
  // A node nothing is drafted for never gets the ring.
  const own = is === "changed" && standing.by === "person";
  if (step !== undefined && draftedFor(view, id)) {
    if (stepsUnderWay(view, held).includes(step))
      return own ? { kind: "making", keeps: true } : { kind: "making" };
    if (held.halted === "unreachable" && !held.refused && isMade(view, step))
      return is === "changed" ? { kind: "offline", stale: true } : { kind: "offline" };
  }
  const state = nodeState(view, id);
  if (state === "skipped") return { kind: "plain" };
  const failed = view.run?.steps.find((s) => s.id === step && s.state === "failed");
  if (failed !== undefined && is === "none") {
    return {
      kind: "failed",
      step: failed.id,
      reason: failed.reason ?? "failed",
      retryAt: failed.retryAt,
      held: failed.held,
    };
  }
  if (is === "changed") return { kind: "changed", by: standing.by, again: standing.again };
  if (is === "draft" && standing.by !== null && standing.by !== "person")
    return { kind: "draft", by: standing.by };
  if (is === "person" && !PLAIN_STATES.includes(state))
    return { kind: "settled", chosen: chosenDraft(view, id) };
  return { kind: "plain" };
}

/** Positioning's question with no answer and no skip of the person's: it is their turn. */
const positioningAsks = (view: BusinessView): boolean =>
  view.positioning.needsValue && !view.positioning.skipped;

/** Today's state line of a node, as the card reads it. */
function todayLine(m: Messages, locale: Locale, view: BusinessView, id: string): string {
  const found = foundationOf(view, id);
  if (found !== undefined) return foundationStateLine(m, locale, found);
  const node = view.nodes.find((n) => n.id === id);
  return node === undefined ? "" : nodeStateLine(m, node.id, node.state);
}

/** Whether a rule-made node asks a question that is unanswered and can be answered now. */
function questionOpen(node: FoundationNode | undefined): boolean {
  switch (node?.id) {
    case "architecture":
      return node.subBrands === null && node.controls.includes("answer");
    case "logo-type":
      // A long name needs no answer: then no question is asked (D36).
      return node.appIcon === null && node.controls.includes("answer");
    case "typography":
      return node.scripts === null && node.controls.includes("answer");
    case "color":
      // With a colour on the node the competitors' colours are no question (ORV-363 F1).
      return node.carried?.hex == null && node.lineup === null && node.controls.includes("give");
    default:
      return false;
  }
}

/** A colour AI drafted that the person has not taken: it waits for their choice. */
const isDraftColour = (view: BusinessView, id: string): boolean => {
  const node = foundationOf(view, id);
  return node?.id === "color" && node.carried?.hex != null && node.carried.from === "draft";
};

/** What a draft waits for, first match. `full` spells a gate out, where there is room. */
function waitsLine(
  m: Messages,
  locale: Locale,
  view: BusinessView,
  id: string,
  full: boolean,
): string {
  const words = m.business.mark;
  const gates = standingOf(view, id)?.waitsFor ?? [];
  if (gates.length > 0)
    return fill(full ? words.waitsFull : words.waits, { gates: listOfNodes(m, locale, gates) });
  if (id === "positioning" || id === "core-idea" || id === "logo-mark" || isDraftColour(view, id))
    return words.choose;
  if (id === "identity-frame") return words.check;
  if (id === "name") return words.confirm;
  return questionOpen(foundationOf(view, id)) ? m.business.state.needsAnswer : words.before;
}

const clock = (at: number, locale: Locale) =>
  formatBangkokClock(new Date(at).toISOString(), locale);

/** The line under the slot's pill: the gate spelled out, who wrote it, or today's state line. */
export function slotLineOf(
  m: Messages,
  locale: Locale,
  view: BusinessView,
  id: string,
  mark: NodeMark,
): string | null {
  switch (mark.kind) {
    case "making":
      // The panel has room for the usual time as well.
      return id === "logo-mark" ? `${m.business.run.drawing} ${m.business.run.usual.logo}` : null;
    case "draft": {
      const node = foundationOf(view, id);
      // The words with no gate before them say how far the person has got.
      return node?.id === "verbal" && node.standing.waitsFor.length === 0
        ? checkedLine(m, node)
        : waitsLine(m, locale, view, id, true);
    }
    case "offline":
      // The pill carries the words; the slot says what to do about it under them.
      return null;
    case "settled": {
      const node = foundationOf(view, id);
      if (node?.id === "verbal") return verbalMade(m, view, node)?.word ?? null;
      return draftedLine(m, answerLabel(view, id)) ?? todayLine(m, locale, view, id);
    }
    case "plain": {
      const node = foundationOf(view, id);
      if (node?.id === "verbal") return verbalWaits(node) ? waitingForWords(m, locale) : null;
      // The engine calls this skipped; nobody skipped it, and the pill says what it waits for.
      return id === "positioning" && positioningAsks(view) ? null : todayLine(m, locale, view, id);
    }
    default:
      return null;
  }
}

/** The kind of each node as a picture (design section 2). */
export const NODE_GLYPHS: Record<BusinessNodeId | FoundationNodeId, NodeGlyph> = {
  situation: "flag",
  "business-core": "gem",
  audience: "users",
  "competitive-frame": "compass",
  positioning: "target",
  "identity-frame": "smile",
  architecture: "network",
  name: "tag",
  "core-idea": "lightbulb",
  verbal: "quote",
  "logo-type": "shapes",
  "logo-mark": "hexagon",
  color: "droplet",
  typography: "type",
};

export interface NodeFrameOptions {
  held?: RunHeld | undefined;
  /** The node the next step names: its action is the one in ink. */
  turn?: boolean | undefined;
  /** Typed text of this node is not saved. */
  unsaved?: boolean | undefined;
  /** The action's words where the step of the turn does not hold its usual act (ORV-374 D33). */
  turnWords?: string | undefined;
}

type Made = NonNullable<NodeFrame["made"]>;
/** A state and its word, and what goes with them. */
type Stands = {
  state: NodeFrameState;
  word: string;
  action?: string;
  made?: Made | undefined;
  reason?: string;
  note?: string;
};

/** Who a draft or an out of date node is by. */
function madeBy(m: Messages, view: BusinessView, id: string, by: Standing["by"]): Made | undefined {
  const words = m.business.mark;
  switch (by) {
    case "ai":
      return { by: "ai", word: m.business.draft.by };
    case "rules":
      return { by: "rules", word: words.rules };
    case "form":
      return { by: "person", word: words.form };
    case "person": {
      // A logo is never the person's own drawing: they pick one that AI drew.
      if (id === "logo-mark") return { by: "ai", word: m.business.draft.chosen };
      // The view no longer says whose words a stale Positioning is, so it names nobody.
      if (answerLabel(view, id) === "business.positioning.stale") return undefined;
      const drafted = draftedLine(m, answerLabel(view, id));
      return drafted === undefined
        ? { by: "person", word: m.business.state.given }
        : { by: "ai", word: drafted };
    }
    default:
      return undefined;
  }
}

/** Who made a node that is done. */
function doneBy(m: Messages, view: BusinessView, id: string): Made {
  const state = nodeState(view, id);
  if (id === "logo-mark") return { by: "ai", word: m.business.draft.chosen };
  const drafted = draftedLine(m, answerLabel(view, id));
  if (drafted !== undefined) return { by: "ai", word: drafted };
  return state === "derived"
    ? { by: "rules", word: m.business.state.derived }
    : { by: "person", word: m.business.state.given };
}

/** A node the person told: it has an answer, was skipped, or holds nothing yet. */
function toldStands(m: Messages, view: BusinessView, id: string): Stands {
  const words = m.business.mark;
  const node = view.nodes.find((n) => n.id === id);
  if (node?.state === "skipped")
    return { state: "empty", word: m.business.state.skipped, action: words.open };
  if (node?.fields.some((f) => f.answer !== null))
    return {
      state: "done",
      word: m.business.next.rail.done,
      action: words.open,
      made: { by: "answers", word: m.business.state.fromAnswers },
    };
  return {
    state: "empty",
    word: m.business.state.empty,
    action: node !== undefined && node.stillToAsk.length > 0 ? words.openAnswer : words.open,
  };
}

/** What there is to do about an out of date node (ORV-374 D28, D34). */
function changedAct(
  m: Messages,
  view: BusinessView,
  id: string,
  again: Standing["again"],
): Pick<Stands, "action" | "note"> {
  const words = m.business.mark;
  const node = foundationOf(view, id);
  if (id !== "logo-mark") {
    // New ideas stand under the person's answer, and wait for a pick.
    if (node?.id === "core-idea" && node.newIdeas && node.controls.includes("pick"))
      return { action: words.openPick };
    return { action: again === null ? words.look : words.draftAgain };
  }
  if (again !== null) return { action: words.drawAgain };
  if (node?.id === "logo-mark" && node.pick !== null) {
    const picked = node.pick.draftId;
    const drafts = node.round?.drafts ?? [];
    // The pick is not of the newest round: there is a new one to pick from.
    if (drafts.length > 0 && !drafts.some((d) => d.id === picked))
      return { action: words.openPick };
  }
  const held = view.run?.steps.some((s) => s.id === "logo" && s.held) === true;
  return { action: words.look, ...(held ? { note: words.before } : {}) };
}

/** The brand words as they are drafted, settled or not yet there (ORV-376 design 2.3). */
function verbalStands(
  m: Messages,
  locale: Locale,
  view: BusinessView,
  node: VerbalNode,
  mark: NodeMark,
): Stands {
  const words = m.business.mark;
  const made = verbalMade(m, view, node);
  if (mark.kind === "draft") {
    if (node.standing.waitsFor.length > 0)
      return {
        state: "waiting",
        word: m.business.next.rail.drafted,
        action: words.open,
        made,
        note: waitsLine(m, locale, view, node.id, false),
      };
    const checked = checkedLine(m, node);
    return {
      state: "waiting",
      word: words.check,
      action: words.look,
      made,
      ...(checked === null ? {} : { note: checked }),
    };
  }
  if (node.parts.some((part) => part.words !== null))
    return { state: "done", word: m.business.next.rail.done, action: words.open, made };
  if (verbalWaits(node)) return { state: "empty", word: words.before, action: words.open };
  return { state: "empty", word: m.business.state.empty, action: words.openAnswer };
}

/** A node with a standing, first match (design section 4, "Which word when"). */
function workedStands(
  m: Messages,
  locale: Locale,
  view: BusinessView,
  id: string,
  mark: NodeMark,
): Stands {
  const words = m.business.mark;
  const rail = m.business.next.rail;
  if (mark.kind === "making")
    return { state: "drafting", word: id === "logo-mark" ? rail.drawing : rail.drafting };
  // The server cannot be reached (ORV-374 D19): nothing claims to work, and nothing is paid for.
  if (mark.kind === "offline") {
    const word = m.business.run.offline;
    const by = standingOf(view, id)?.by ?? null;
    return mark.stale
      ? {
          state: "changed",
          word,
          reason: m.business.panel.sourceChanged,
          made: madeBy(m, view, id, by),
          action: words.look,
        }
      : { state: "empty", word, action: words.open };
  }
  if (mark.kind === "failed") {
    // No "try again" where an earlier step comes first, AI is not set up, the budget is used up or a
    // time must pass first.
    const retry =
      !mark.held &&
      mark.reason !== "ai-not-configured" &&
      mark.reason !== "ai-spend-cap" &&
      mark.retryAt === null;
    return {
      state: "failed",
      word: id === "logo-mark" ? words.notDrawn : words.notDrafted,
      reason: mark.held ? words.before : reasonLine(m, locale, id, mark.reason, mark.retryAt),
      action: retry ? words.tryAgain : words.open,
    };
  }
  const found = foundationOf(view, id);
  if (mark.kind === "changed") {
    return {
      state: "changed",
      word: words.changed,
      reason: m.business.panel.sourceChanged,
      made: found?.id === "verbal" ? verbalMade(m, view, found) : madeBy(m, view, id, mark.by),
      ...changedAct(m, view, id, mark.again),
    };
  }
  if (found?.id === "verbal") return verbalStands(m, locale, view, found, mark);
  const answer = (word: string, made?: Made): Stands => ({
    state: "waiting",
    word,
    action: words.openAnswer,
    made,
  });
  // A colour the rules could work out in part only is never done.
  if (found?.id === "color" && found.state === "partly") {
    const made: Made = { by: "rules", word: words.rules };
    return found.lineup === null
      ? answer(m.business.state.needsAnswer, made)
      : { state: "waiting", word: m.business.state.partly, action: words.open, made };
  }
  if (mark.kind === "draft") {
    // A colour the person gave is carried as theirs, whoever the rest of the palette is by.
    const made: Made | undefined =
      found?.id === "color" && found.carried?.from === "own"
        ? { by: "person", word: m.business.state.given }
        : madeBy(m, view, id, mark.by);
    const waiting = (word: string, action: string, note?: string): Stands => ({
      state: "waiting",
      word,
      action,
      made,
      ...(note === undefined ? {} : { note }),
    });
    const gates = standingOf(view, id)?.waitsFor ?? [];
    if (gates.length > 0)
      return waiting(rail.drafted, words.open, waitsLine(m, locale, view, id, false));
    if (id === "positioning" || id === "core-idea" || id === "logo-mark")
      return waiting(words.choose, words.openPick);
    if (id === "identity-frame") return waiting(words.check, words.look);
    if (id === "name") return waiting(words.confirm, words.openConfirm);
    if (questionOpen(found)) return answer(m.business.state.needsAnswer, made);
    if (isDraftColour(view, id)) return waiting(words.choose, words.open);
    return waiting(rail.drafted, words.open, words.before);
  }
  const state = nodeState(view, id);
  // The personality and the core idea, when empty, ask their question in the tray.
  const asks =
    questionOpen(found) || (state === "empty" && (id === "identity-frame" || id === "core-idea"));
  const empty = (word: string): Stands => ({
    state: "empty",
    word,
    action: asks ? words.openAnswer : words.open,
  });
  if (id === "positioning" && state === "skipped" && positioningAsks(view))
    return answer(m.business.state.needsAnswer);
  if (state === "skipped") return empty(m.business.state.skipped);
  if (mark.kind === "settled" || ["given", "agreed", "derived", "picked"].includes(state))
    return {
      state: "done",
      word: rail.done,
      action: words.open,
      made: doneBy(m, view, id),
    };
  if (id === "positioning" && state === "proposed")
    return { state: "empty", word: rail.open, action: words.open };
  switch (state) {
    case "waiting":
      return empty(words.before);
    case "needsAnswer":
      // A colour with its lineup given waits for something else: it never asks for it again.
      if (found?.id === "color" && found.lineup !== null)
        return {
          state: "empty",
          word: found.needsPersonality ? words.before : rail.open,
          action: words.open,
        };
      return answer(m.business.state.needsAnswer);
    case "awaitingChoice":
      // A round that gave no picture has nothing to pick: it is drawn again.
      if (found?.id === "logo-mark" && (found.round?.drafts.length ?? 0) === 0)
        return {
          state: "failed",
          word: words.notDrawn,
          reason: logoStopLines(m, { kind: "failed" }).title,
          action: words.drawAgain,
        };
      return { state: "waiting", word: words.choose, action: words.openPick };
    case "notInVersion":
      return empty(m.business.state.notInVersion);
    default:
      return empty(m.business.state.empty);
  }
}

/**
 * The frame of a node (design sections 4 and 6): its picture, state, word, maker, reason and main
 * action, from the engine's view. The card, the list and the slot all read this one answer.
 */
export function nodeFrameFor(
  m: Messages,
  locale: Locale,
  view: BusinessView,
  id: BusinessNodeId | FoundationNodeId,
  {
    held = { halted: null, pending: null },
    turn = false,
    unsaved = false,
    turnWords,
  }: NodeFrameOptions = {},
): NodeFrame {
  const stands =
    standingOf(view, id) === undefined
      ? toldStands(m, view, id)
      : workedStands(m, locale, view, id, nodeMarkOf(view, id, held));
  const note = unsaved
    ? { word: m.business.panel.unsavedCard, strong: true }
    : stands.note === undefined
      ? undefined
      : { word: stands.note };
  return {
    glyph: NODE_GLYPHS[id],
    state: stands.state,
    word: stands.word,
    ...(stands.reason === undefined ? {} : { reason: stands.reason }),
    ...(stands.made === undefined ? {} : { made: stands.made }),
    ...(note === undefined ? {} : { note }),
    ...(stands.action === undefined
      ? {}
      : { action: { label: turn ? (turnWords ?? stands.action) : stands.action, turn } }),
  };
}

/** Whether a card holds `NodeDraft` in the place of the value it shows when it is settled. */
export function draftReplacesValue(mark: NodeMark): boolean {
  return (
    (mark.kind === "making" && !mark.keeps) ||
    mark.kind === "draft" ||
    // What stood there stays while the server cannot be reached (D19).
    mark.kind === "offline" ||
    (mark.kind === "changed" && mark.by === "ai")
  );
}

/** The four tiles of the logo, and the grey lines of any other picture, while it is made. */
function Making({ id }: { id: string }) {
  if (id === "logo-mark") {
    return (
      <div className="grid grid-cols-[minmax(0,107fr)_minmax(0,33fr)] gap-2" data-making="">
        <Skeleton shape="block" className="aspect-square w-full" />
        <div className="flex min-w-0 flex-col gap-2">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} shape="block" className="min-h-0 w-full flex-1" />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="flex min-w-0 flex-col gap-2" data-making="">
      <Skeleton shape="block" className="h-20 w-full" />
      <Skeleton className="w-3/5" />
    </div>
  );
}

function ColorDraft({ node }: { node: Extract<FoundationNode, { id: "color" }> }) {
  const m = useMessages();
  const carried = node.carried;
  if (carried === null) return null;
  // `Strip` reads the light value of the paths it is given and nothing else of a role.
  const roles = { "brand.signature": { light: carried.hex } } as unknown as Parameters<
    typeof Strip
  >[0]["roles"];
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {carried.hex === null ? null : (
        <Panel aria-hidden="true">
          <Strip
            roles={roles}
            paths={["brand.signature"]}
            mode="light"
            className="h-20"
            markFilled
          />
        </Panel>
      )}
      <p className="text-body-md">{familyWord(m, carried.family)}</p>
    </div>
  );
}

function LogoDraft({
  node,
  sources,
}: {
  node: Extract<FoundationNode, { id: "logo-mark" }>;
  sources: Readonly<Record<string, string>> | undefined;
}) {
  const carried = node.drafted;
  if (carried === null) return null;
  const others = (node.round?.drafts ?? []).filter((d) => d.id !== carried.draftId);
  return (
    <div
      className={
        others.length === 0
          ? "min-w-0"
          : "grid grid-cols-[minmax(0,107fr)_minmax(0,33fr)] items-start gap-2"
      }
      data-drafts=""
    >
      <div className="min-w-0" data-carried="">
        <DraftImage src={sources?.[carried.draftId]} alt="" />
      </div>
      {others.length === 0 ? null : (
        <div className="flex min-w-0 flex-col gap-2">
          {others.map((draft) => (
            <DraftImage key={draft.id} src={sources?.[draft.id]} alt="" />
          ))}
        </div>
      )}
    </div>
  );
}

/** The picture that goes on, on the colour and the logo mark node: made, drafted, or nothing. */
export function NodeDraft({
  view,
  id,
  mark,
  sources,
}: {
  view: BusinessView;
  id: "color" | "logo-mark";
  mark: NodeMark;
  /** The image path of each logo draft, by draft id. */
  sources?: Readonly<Record<string, string>> | undefined;
}) {
  if (!draftReplacesValue(mark)) return null;
  if (mark.kind === "making") return <Making id={id} />;
  const node = foundationOf(view, id);
  if (node?.id === "color") return <ColorDraft node={node} />;
  return node?.id === "logo-mark" ? <LogoDraft node={node} sources={sources} /> : null;
}

// As large as the other glyphs, so a row's title never moves: the ring's own size beats its box's.
const MakingGlyph = () => <Spinner decorative size="sm" />;

export interface RailMark {
  /** Null keeps the row's own glyph. */
  Glyph: ComponentType | null;
  word: string;
  ink: "primary" | "secondary";
}

/** The states that ask for the person, or say that something is wrong. */
const LOUD: readonly NodeFrameState[] = ["drafting", "changed", "failed"];

/** The mark and word of the list's row: the card's own, from the same function. */
export function railMarkOf(m: Messages, frame: NodeFrame): RailMark {
  const loud =
    LOUD.includes(frame.state) ||
    (frame.state === "waiting" && frame.word !== m.business.next.rail.drafted);
  const offline = frame.word === m.business.run.offline;
  // A node that is only not reached keeps its row's own glyph (D19).
  const own = offline && frame.state === "empty";
  return {
    Glyph: own ? null : frame.state === "drafting" ? MakingGlyph : MARKS[frame.state].Mark,
    word: frame.word,
    ink: loud || offline ? "primary" : "secondary",
  };
}

/** The titles of the nodes the step drafts, as one line. */
export function nodesOf(m: Messages, locale: Locale, view: BusinessView, step: RunStepId): string {
  return listOfNodes(
    m,
    locale,
    RUN_STEPS[step].fills.filter((id) => draftedFor(view, id)),
  );
}

/** What a step that gave nothing is called, in its alert and in the slot. */
export function failureTitle(
  m: Messages,
  locale: Locale,
  view: BusinessView,
  step: RunStepId,
): string {
  return step === "logo"
    ? m.business.run.notDrawn
    : fill(m.business.run.notDrafted, { nodes: nodesOf(m, locale, view, step) });
}

/**
 * The steps whose newest try gave nothing: the failed ones, and a filled one over a node it would
 * draft that is a draft or out of date, or over a picked logo (D35).
 */
export function failedSteps(view: BusinessView): RunStepView[] {
  const over = (id: string) => {
    const node = foundationOf(view, id);
    if (node?.id === "logo-mark" && node.pick !== null) return true;
    const is = standingOf(view, id)?.is;
    return (is === "changed" || is === "draft") && draftedFor(view, id);
  };
  return (
    view.run?.steps.filter(
      (s) =>
        s.state === "failed" ||
        (s.state === "filled" && s.reason !== null && RUN_STEPS[s.id].fills.some(over)),
    ) ?? []
  );
}

/** The open slot of the node says why its step's newest try gave nothing. */
export function slotSaysFailure(view: BusinessView, id: string): boolean {
  const node = foundationOf(view, id);
  return draftedFor(view, id) || (node?.id === "logo-mark" && node.pick !== null);
}

/** The open slot of the node says the server cannot be reached, so no line does (design 2). */
export function slotSaysLost(view: BusinessView, id: string, held: RunHeld): boolean {
  if (nodeMarkOf(view, id, held).kind === "offline") return true;
  return pickedRunning(view, id) && held.halted === "unreachable" && !held.refused;
}

/** A round runs over the node's picked logo, which reads as settled meanwhile (D35). */
function pickedRunning(view: BusinessView, id: string): boolean {
  const node = foundationOf(view, id);
  return (
    node?.id === "logo-mark" &&
    node.pick !== null &&
    view.run?.steps.some((s) => s.id === "logo" && s.state === "running") === true
  );
}

/** The line that says why a step did not make its nodes. */
export function failureReason(
  m: Messages,
  locale: Locale,
  reason: RunReason,
  retryAt: number | null,
): string {
  const run = m.business.run;
  switch (reason) {
    case "ai-not-configured":
      return run.notSetUp;
    case "ai-spend-cap":
      return run.budget;
    case "ai-rate-limited":
      // With no time to name, only that it failed is said.
      return retryAt === null ? run.failed : fill(run.limit, { time: clock(retryAt, locale) });
    case "ai-failed":
    case "failed":
      return run.failed;
  }
}

/** The longest a timer holds: a longer wait would fire at once. */
export const MAX_TIMER_MS = 2_147_483_647;

/** How long to wait for `at`: the whole way, or as far as one timer holds. */
export const timerDelay = (at: number, now: number): number => Math.min(at - now, MAX_TIMER_MS);

/**
 * Whether "try again" can work (ORV-368 design section 5): never with AI not set up, and at a limit
 * or a used-up budget only once its time has passed (D32). `times` are the retry times on the
 * screen: the answer changes when the next of them comes.
 */
export function useMayRetry(times: readonly (number | null)[]) {
  const [now, setNow] = useState(() => Date.now());
  const next = Math.min(...times.map((t) => (t !== null && t > now ? t : Infinity)), Infinity);
  useEffect(() => {
    if (next === Infinity) return;
    const timer = setTimeout(() => setNow(Date.now()), timerDelay(next, Date.now()));
    return () => clearTimeout(timer);
  }, [next, now]);
  return (reason: RunReason, retryAt: number | null): boolean => {
    if (reason === "ai-not-configured") return false;
    if (retryAt === null) return reason !== "ai-spend-cap";
    return retryAt <= now;
  };
}

/** The price of a step as its button names it, or null with no price: then nothing is offered. */
export function priceOf(step: RunStepId, locale: Locale): string | null {
  const cost = runEstimate([step]);
  return cost.ok ? formatUsd(cost.cents / 100, locale) : null;
}

/** "Try again" with what the press costs (D33), or null with no price. */
export function retryLabel(m: Messages, locale: Locale, step: RunStepId): string | null {
  const amount = priceOf(step, locale);
  return amount === null ? null : fill(m.business.run.retryCost, { amount });
}

/** On a phone the status is a box of its own, 12 px over the button (ORV-374 S4). */
const BELOW_STATUS =
  "contents max-sm:mb-2 max-sm:flex max-sm:w-full max-sm:min-w-0 max-sm:flex-col max-sm:gap-1";

/**
 * Between a step's title block and its body, in the side panel and the dialog (design section 7):
 * the node's state line, and for a node out of date or not made, why and the button that does it.
 */
/** A button of the slot that was pressed: it stays, with its words, until its step ends (D36). */
export type SlotPress = {
  step: RunStepId;
  label: string;
  /** A new set beside what stands (ORV-381): nothing waits for it, so its button is a ghost. */
  quiet?: boolean | undefined;
  /** It stood under the words on a narrow screen, so it stays there while its step runs. */
  under?: boolean;
};

/** The set of drafts the node shows, as text to compare; null with none. One call drafts the pair. */
function setOf(view: BusinessView, id: string): string | null {
  if (id === "positioning") return view.positioning.options?.draftId ?? null;
  const node = foundationOf(view, id);
  if (node?.id === "identity-frame" || node?.id === "verbal") return node.draft?.id ?? null;
  return node?.id === "core-idea" ? (node.options?.id ?? null) : null;
}

/** Whether the person has answered the node, or a part of it. */
function answeredBy(view: BusinessView, id: string): boolean {
  const node = foundationOf(view, id);
  return node?.id === "verbal"
    ? node.parts.some((part) => part.is === "person")
    : standingOf(view, id)?.by === "person";
}

export function NodeSlot({
  view,
  id,
  held,
  onRun,
  busy = null,
  pressed = null,
  failure,
  onKeep,
  keeping = false,
  kept = false,
  onLook,
}: {
  view: BusinessView;
  id: string;
  held: RunHeld;
  /** Why the person's own press was not taken, already in words. */
  failure?: string | undefined;
  /** Draft again, draw again or try again: the step, asked by the person. Absent, no button. */
  onRun?: ((press: SlotPress) => void) | undefined;
  /** The step whose call is under way: its button loads. */
  busy?: RunStepId | null | undefined;
  /** The slot's own button that was pressed for this node, if its step still runs. */
  pressed?: SlotPress | null | undefined;
  /** Keeps the person's out of date answer as it is (D29). Absent, no button. */
  onKeep?: (() => void) | undefined;
  /** The keep press is being saved. */
  keeping?: boolean | undefined;
  /** The keep press has landed on this visit: the slot says so. */
  kept?: boolean | undefined;
  /** Looks at the server again, after it could not be reached (D19). */
  onLook?: (() => void) | undefined;
}) {
  const m = useMessages();
  const locale = useLocale();
  const mark = nodeMarkOf(view, id, held);
  // Only the nine nodes the run works on have a slot, and every one of them is a node of the board.
  const frame = nodeFrameFor(m, locale, view, id as FoundationNodeId, { held });
  const line = slotLineOf(m, locale, view, id, mark);
  const stepId = stepOfNode(id);
  const tried = view.run?.steps.find((s) => s.id === stepId);
  const mayRetry = useMayRetry([tried?.retryAt ?? null]);
  // A budget whose month has ended while the page stood open is a plain failure again (D32); a
  // limit's line names its time, and the next read of the page says it failed.
  const reason =
    tried?.reason === "ai-spend-cap" && mayRetry(tried.reason, tried.retryAt)
      ? "failed"
      : (tried?.reason ?? null);
  // Whether a new press of the step would be taken and could work (D31, D33).
  const can = !tried?.held && (tried?.reason == null || mayRetry(tried.reason, tried.retryAt));
  const node = foundationOf(view, id);
  const standing = standingOf(view, id);
  const controls: readonly string[] =
    id === "positioning" ? view.positioning.controls : (node?.controls ?? []);
  const answered = answeredBy(view, id);
  const set = setOf(view, id);
  // A set that came while the step was open is said once, until something else changes here.
  const now = { id, set, is: JSON.stringify([standing?.is, answerLabel(view, id)]) };
  const [seen, setSeen] = useState({ ...now, isNew: false });
  if (seen.id !== id || seen.set !== set || seen.is !== now.is)
    setSeen({
      ...now,
      isNew: seen.id === id && set !== null && seen.set !== set && (seen.set !== null || answered),
    });
  // The person's own answer, which can stay as it is; the colour keeps its place in its own view.
  const own =
    standing?.is === "changed" &&
    standing.by === "person" &&
    ["positioning", "identity-frame", "core-idea", "logo-mark"].includes(id);
  // An out of date positioning comes first: once it stands, these two may be right as they are. Its
  // open gate holds their paid step, so no button of it is here.
  const lookFirst =
    own && view.positioning.stale && (id === "identity-frame" || id === "core-idea");
  const newIdeas = node?.id === "core-idea" && node.newIdeas;
  const picked = node?.id === "logo-mark" && node.pick !== null;
  // A try that gave nothing over a node that holds something leaves its reason (spec row 7), only
  // where the line names what the screen holds: a draft, an out of date node or a picked logo (D36).
  const drafts = (mark.kind === "draft" || mark.kind === "changed") && draftedFor(view, id);
  // Over a picked logo the node reads as settled: what the run does there is said under the check.
  const overPick = picked && mark.kind === "settled" ? tried : undefined;
  // An answer that stands says why a new set did not come (ORV-381).
  const settled = mark.kind === "settled" && !["identity-frame", "logo-mark"].includes(id);
  const over =
    reason !== null && stepId !== undefined && (drafts || overPick !== undefined || settled);
  const lines: { text: string; danger?: boolean }[] = [];
  let action: SlotPress | null = null;
  const newDraft =
    node?.id === "verbal" &&
    mark.kind === "changed" &&
    mark.again === null &&
    node.parts.some((part) => part.drafted !== null);
  if (newDraft) {
    lines.push({ text: m.business.verbal.newDraftLine });
  } else if (mark.kind === "changed" || (mark.kind === "making" && mark.keeps)) {
    const by = standing?.by;
    // Where AI wrote what stands there, the line says who.
    lines.push({
      text: by === "ai" ? m.business.panel.draftChanged : m.business.panel.sourceChanged,
    });
    // With a try that gave nothing, its reason already says what is safe.
    if (by === "person" && !over)
      lines.push({ text: newIdeas ? m.business.panel.newIdeas : m.business.panel.keeps });
    if (lookFirst)
      lines.push({
        text: fill(m.business.panel.lookFirst, { node: nodeTitle(m, "positioning") }),
      });
    // An out of date positioning has no `again`: its first set for the answers of now is `draft`.
    const again =
      mark.kind !== "changed"
        ? null
        : id === "positioning" && controls.includes("draft")
          ? "positioning"
          : mark.again;
    if (again !== null && can) {
      const amount = priceOf(again, locale);
      const words = again === "logo" ? m.business.panel.drawAgain : m.business.panel.draftAgain;
      if (amount !== null) action = { step: again, label: fill(words, { amount }) };
    }
    // The press is paid: where it changes the logo's colour, the slot says so first (D16).
    const colour =
      action?.step === "logo" && node?.id === "logo-mark" ? nextColourLine(m, node) : undefined;
    if (colour !== undefined) lines.push({ text: colour });
  } else if (mark.kind === "failed") {
    lines.push({
      text: mark.held
        ? m.business.mark.before
        : reasonLine(m, locale, id, reason ?? "failed", mark.retryAt),
    });
    // The words' line says what to do; a limit's own line, with when AI works again, follows it.
    if (id === "verbal" && reason === "ai-rate-limited" && !mark.held && mark.retryAt !== null)
      lines.push({ text: failureReason(m, locale, reason, mark.retryAt) });
    // Why no retry stands there. `run.budget` speaks of a draft, and there is none.
    if (id === "verbal" && reason === "ai-spend-cap" && !mark.held)
      lines.push({ text: m.business.errors.aiSpendCapRun });
    const label = retryLabel(m, locale, mark.step);
    if (can && label !== null) action = { step: mark.step, label };
  } else if (mark.kind === "offline") {
    lines.push({ text: m.business.run.offlineLine });
  } else if (node?.id === "verbal" && frame.state === "empty" && node.controls.includes("draft")) {
    // Nothing drafted yet, as on an older board: AI is asked for here, at its price.
    const amount = priceOf("verbal", locale);
    if (can && node.draft === null && amount !== null && !verbalWaits(node))
      action = { step: "verbal", label: fill(m.business.panel.draftFirst, { amount }) };
  }
  const lost = overPick !== undefined && slotSaysLost(view, id, held);
  // After a lost or a refused look nothing says AI is at work (D26).
  const drawing = overPick?.state === "running" && held.halted === null;
  if (lost) {
    lines.push({ text: m.business.run.offline, danger: true });
    lines.push({ text: m.business.run.offlineLine });
  }
  if (over) {
    lines.push({ text: failureTitle(m, locale, view, stepId), danger: true });
    lines.push({ text: failureReason(m, locale, reason, tried?.retryAt ?? null) });
  }
  const made = tried?.state === "running" && !held.refused;
  // `draft-again-1`: a new set, where the slot has no button of its own. The colour's offers are not
  // in its view yet, so it is not asked to pay for them here (ORV-389).
  const setComes = settled && made && held.halted === null;
  const mayDraftAgain = setComes || (can && id !== "color" && controls.includes("draftAgain"));
  const setCost = stepId === undefined ? null : priceOf(stepId, locale);
  if (action === null && mayDraftAgain && setCost !== null && stepId && onRun) {
    const words = set === null ? m.business.panel.draftFirst : m.business.panel.draftAgain;
    action = { step: stepId, label: fill(words, { amount: setCost }), quiet: true };
    if (setComes) lines.push({ text: m.business.panel.draftingSet });
    if (!answered) lines.push({ text: m.business.panel.replaces });
    else if (!kept && !own && !over) lines.push({ text: m.business.panel.keeps });
    const pair = ["identity-frame", "core-idea"];
    if (pair.includes(id) && pair.every((one) => standingOf(view, one)?.is === "draft"))
      lines.push({ text: m.business.panel.together });
  }
  if (seen.isNew && !made) lines.unshift({ text: m.business.panel.newSet });
  if (kept && !own) lines.unshift({ text: m.business.panel.kept });
  const waiting = pressed !== null && (busy === pressed.step || made);
  if (waiting && pressed.step === stepId) action = pressed;
  // Beside the words of a try that gave nothing, its priced button leaves them a few words a line.
  const under = over || mark.kind === "failed" || (waiting && pressed.under === true);
  const offline = mark.kind === "offline" || lost;
  // The words' node has its own place for the button (ORV-376 sign-off V5).
  const below = under && id !== "verbal";
  const keep =
    own && onKeep !== undefined ? (
      <Button size="sm" loading={keeping} data-slot-keep="" data-slot-action="" onClick={onKeep}>
        {m.business.panel.keep}
      </Button>
    ) : null;
  const run =
    action === null || onRun === undefined || offline ? null : (
      <Button
        size="sm"
        variant={
          action.quiet
            ? "ghost"
            : mark.kind === "changed" || (mark.kind === "making" && mark.keeps)
              ? "primary"
              : "secondary"
        }
        loading={waiting || setComes || busy === action.step}
        aria-disabled={keeping || undefined}
        // Opening the step never puts the focus on a paid button that nothing waits for.
        {...{ [action.quiet ? "data-slot-quiet" : "data-slot-action"]: "" }}
        onClick={() => action && onRun({ ...action, under })}
      >
        {action.label}
      </Button>
    );
  return (
    <div className="flex min-w-0 shrink-0 flex-wrap items-center gap-x-3 gap-y-1" data-node-slot="">
      {/* The pill and the button share the first row, and the sentences stand under both over the
          whole width. The button goes under the pill only where the two do not fit, so the status
          gives its two halves to this row. On a phone, a try that gave nothing on any node but the
          words puts its button under the words instead (ORV-374 S4), so the status keeps a box. */}
      <div role="status" className={below ? BELOW_STATUS : "contents"}>
        {/* The card's own pill, its spinner with it. The line keeps its height in every state, so
            the body under it stands still. */}
        <div
          className="flex min-h-6 min-w-min flex-1 flex-wrap items-center gap-2"
          data-node-mark={mark.kind}
          data-node-state={nodeState(view, id)}
        >
          <NodeStateMark state={frame.state} word={frame.word} />
          {line === null || line === frame.word ? null : <p className={FIELD_NOTE}>{line}</p>}
          {mark.kind === "draft" && frame.made && id !== "verbal" ? (
            <p className={FIELD_NOTE}>{frame.made.word}</p>
          ) : null}
        </div>
        {!drawing && lines.length === 0 && failure === undefined ? null : (
          <div className="order-1 flex w-full min-w-0 flex-col gap-1" data-slot-lines="">
            {drawing ? (
              <div className="flex min-w-0 items-start gap-1" data-drawing="">
                <Spinner decorative />
                <p className={FIELD_NOTE}>
                  <Phrases text={`${m.business.run.drawing} ${m.business.run.usual.logo}`} />
                </p>
              </div>
            ) : null}
            {lines.map((line) => (
              <p
                key={line.text}
                className={
                  line.danger ? "text-body-sm text-feedback-danger-fg" : `${FIELD_NOTE} text-pretty`
                }
              >
                <Phrases text={line.text} />
              </p>
            ))}
            {failure === undefined ? null : (
              <p className="text-body-sm text-feedback-danger-fg" data-step-failure="">
                {failure}
              </p>
            )}
          </div>
        )}
      </div>
      {offline && onLook !== undefined ? (
        <Button size="sm" loading={held.looking} data-slot-action="" onClick={onLook}>
          {m.business.run.retry}
        </Button>
      ) : own || action?.quiet ? (
        // Beside the lines two buttons would leave the words no room, so they take their own row. So
        // does a quiet one: the status keeps the first row, and the body stands still when it changes.
        keep === null && run === null ? null : (
          <div
            className={`order-2 flex w-full flex-wrap gap-2 ${below ? "sm:mt-2" : "mt-2"}`}
            data-slot-row=""
          >
            {keep}
            {run}
          </div>
        )
      ) : (
        run
      )}
    </div>
  );
}
