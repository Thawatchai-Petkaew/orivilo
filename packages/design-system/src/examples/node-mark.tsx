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
} from "./business-text";
import { Strip } from "./color-view";
import { nextColourLine } from "./logo-mark-text";
import { logoStopLines } from "./logo-mark-text";
import { DraftImage } from "./logo-mark-view";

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
}

export type NodeMark =
  | { kind: "making" }
  | { kind: "draft"; by: "ai" | "rules" | "form" }
  | { kind: "changed"; by: Standing["by"]; again: Standing["again"] }
  | { kind: "failed"; step: RunStepId; reason: RunReason; retryAt: number | null }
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

/** The engine's standing of one of the nine nodes; the four lead nodes have none. */
export function standingOf(view: BusinessView, id: string): Standing | undefined {
  return id === "positioning" ? view.positioning.standing : foundationOf(view, id)?.standing;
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
  if (node?.id === "identity-frame") return node.by?.label;
  return node?.id === "core-idea" ? node.statement?.label : undefined;
}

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
  // A node the person has settled never gets the ring.
  if (step !== undefined && is !== "person" && stepsUnderWay(view, held).includes(step))
    return { kind: "making" };
  const state = nodeState(view, id);
  if (state === "skipped") return { kind: "plain" };
  const failed = view.run?.steps.find((s) => s.id === step && s.state === "failed");
  if (failed !== undefined && is === "none") {
    return {
      kind: "failed",
      step: failed.id,
      reason: failed.reason ?? "failed",
      retryAt: failed.retryAt,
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
      return node.appIcon === null && node.controls.includes("answer");
    case "typography":
      return node.scripts === null && node.controls.includes("answer");
    case "color":
      return node.lineup === null && node.controls.includes("give");
    default:
      return false;
  }
}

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
  if (id === "positioning" || id === "core-idea" || id === "logo-mark") return words.choose;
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
    case "draft":
      return waitsLine(m, locale, view, id, true);
    case "settled":
      return draftedLine(m, answerLabel(view, id)) ?? todayLine(m, locale, view, id);
    case "plain":
      // The engine calls this skipped; nobody skipped it, and the pill says what it waits for.
      return id === "positioning" && positioningAsks(view) ? null : todayLine(m, locale, view, id);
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
  if (mark.kind === "failed") {
    // No "try again" where AI is not set up, the budget is used up or a time must pass first.
    const retry =
      mark.reason !== "ai-not-configured" &&
      mark.reason !== "ai-spend-cap" &&
      mark.retryAt === null;
    return {
      state: "failed",
      word: id === "logo-mark" ? words.notDrawn : words.notDrafted,
      reason: failureReason(m, locale, mark.reason, mark.retryAt),
      action: retry ? words.tryAgain : words.open,
    };
  }
  if (mark.kind === "changed") {
    const again = id === "logo-mark" ? words.drawAgain : words.draftAgain;
    return {
      state: "changed",
      word: words.changed,
      reason: m.business.panel.sourceChanged,
      made: madeBy(m, view, id, mark.by),
      action: mark.again === null ? words.look : again,
    };
  }
  const found = foundationOf(view, id);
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
  { held = { halted: null, pending: null }, turn = false, unsaved = false }: NodeFrameOptions = {},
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
    ...(stands.action === undefined ? {} : { action: { label: stands.action, turn } }),
  };
}

/** Whether a card holds `NodeDraft` in the place of the value it shows when it is settled. */
export function draftReplacesValue(mark: NodeMark): boolean {
  return (
    mark.kind === "making" || mark.kind === "draft" || (mark.kind === "changed" && mark.by === "ai")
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
      {carried.compared ? null : <p className={FIELD_NOTE}>{m.business.mark.notCompared}</p>}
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

// As wide as the other glyphs, so a row's title never moves.
const MakingGlyph = () => <Spinner decorative size="lg" />;

export interface RailMark {
  Glyph: ComponentType;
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
  return {
    Glyph: frame.state === "drafting" ? MakingGlyph : MARKS[frame.state].Mark,
    word: frame.word,
    ink: loud ? "primary" : "secondary",
  };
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

/**
 * Whether "try again" can work (ORV-368 design section 5): never with AI not set up or the month's
 * budget used up, and at a limit only once its time has passed. `times` are the retry times on the
 * screen: the answer changes when the next of them comes.
 */
export function useMayRetry(times: readonly (number | null)[]) {
  const [now, setNow] = useState(() => Date.now());
  const next = Math.min(...times.map((t) => (t !== null && t > now ? t : Infinity)), Infinity);
  useEffect(() => {
    if (next === Infinity) return;
    const timer = setTimeout(() => setNow(Date.now()), next - Date.now());
    return () => clearTimeout(timer);
  }, [next]);
  return (reason: RunReason, retryAt: number | null): boolean =>
    reason !== "ai-not-configured" &&
    reason !== "ai-spend-cap" &&
    (retryAt === null || retryAt <= now);
}

/** The price of a step as its button names it, or null with no price: then nothing is offered. */
function priceOf(step: RunStepId, locale: Locale): string | null {
  const cost = runEstimate([step]);
  return cost.ok ? formatUsd(cost.cents / 100, locale) : null;
}

/**
 * Between a step's title block and its body, in the side panel and the dialog (design section 7):
 * the node's state line, and for a node out of date or not made, why and the button that does it.
 */
export function NodeSlot({
  view,
  id,
  held,
  onRun,
  busy = null,
  failure,
}: {
  view: BusinessView;
  id: string;
  held: RunHeld;
  /** Why the person's own press was not taken, already in words. */
  failure?: string | undefined;
  /** Draft again, draw again or try again: the step, asked by the person. Absent, no button. */
  onRun?: ((step: RunStepId) => void) | undefined;
  /** The step whose call is under way: its button loads. */
  busy?: RunStepId | null | undefined;
}) {
  const m = useMessages();
  const locale = useLocale();
  const mark = nodeMarkOf(view, id, held);
  // Only the nine nodes the run works on have a slot, and every one of them is a node of the board.
  const frame = nodeFrameFor(m, locale, view, id as FoundationNodeId, { held });
  const line = slotLineOf(m, locale, view, id, mark);
  const mayRetry = useMayRetry([mark.kind === "failed" ? mark.retryAt : null]);
  const lines: string[] = [];
  let action: { step: RunStepId; label: string } | null = null;
  if (mark.kind === "changed") {
    // Where AI wrote what stands there, the line says who.
    lines.push(mark.by === "ai" ? m.business.panel.draftChanged : m.business.panel.sourceChanged);
    if (mark.by === "person") lines.push(m.business.panel.keeps);
    if (mark.again !== null) {
      const amount = priceOf(mark.again, locale);
      const words =
        mark.again === "logo" ? m.business.panel.drawAgain : m.business.panel.draftAgain;
      if (amount !== null) action = { step: mark.again, label: fill(words, { amount }) };
    }
    // The press is paid: where it changes the logo's colour, the slot says so first (D16).
    const logo = foundationOf(view, "logo-mark");
    const colour =
      action?.step === "logo" && logo?.id === "logo-mark" ? nextColourLine(m, logo) : undefined;
    if (colour !== undefined) lines.push(colour);
  } else if (mark.kind === "failed") {
    lines.push(failureReason(m, locale, mark.reason, mark.retryAt));
    if (mayRetry(mark.reason, mark.retryAt))
      action = { step: mark.step, label: m.business.run.retry };
  }
  // A try that gave nothing over a node that holds something leaves its reason (spec row 7).
  const tried = view.run?.steps.find((s) => s.id === stepOfNode(id));
  if (tried?.reason && mark.kind !== "failed" && mark.kind !== "making")
    lines.push(failureReason(m, locale, tried.reason, tried.retryAt));
  return (
    <div className="flex min-w-0 shrink-0 flex-wrap items-start gap-3" data-node-slot="">
      <div role="status" className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-2">
          {mark.kind === "making" ? <Spinner decorative /> : null}
          <div
            className="flex min-w-0 flex-wrap items-center gap-2"
            data-node-mark={mark.kind}
            data-node-state={nodeState(view, id)}
          >
            <NodeStateMark state={frame.state} word={frame.word} />
            {line === null || line === frame.word ? null : <p className={FIELD_NOTE}>{line}</p>}
            {mark.kind === "draft" && frame.made ? (
              <p className={FIELD_NOTE}>{frame.made.word}</p>
            ) : null}
          </div>
        </div>
        {lines.map((line) => (
          <p key={line} className={FIELD_NOTE}>
            {line}
          </p>
        ))}
        {failure === undefined ? null : (
          <p className="text-body-sm text-feedback-danger-fg" data-step-failure="">
            {failure}
          </p>
        )}
      </div>
      {action === null || onRun === undefined ? null : (
        <Button size="sm" loading={busy === action.step} onClick={() => onRun(action.step)}>
          {action.label}
        </Button>
      )}
    </div>
  );
}
