"use client";

import {
  type BusinessView,
  type FoundationNode,
  type NodeStanding,
  RUN_STEP_IDS,
  RUN_STEPS,
  runEstimate,
  type RunNodeId,
  type RunReason,
  type RunStepId,
  type RunStepView,
  type Standing,
} from "@orivilo/intent-engine";
import { type ComponentType, useEffect, useState } from "react";
import { Badge, Button, Panel, Skeleton, Spinner } from "../components/index";
import { CheckIcon, DraftStepIcon, StaleIcon, WarningIcon } from "../components/icons";
import { formatBangkokClock, formatUsd } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";
import {
  draftedLine,
  familyWord,
  FIELD_NOTE,
  foundationFieldLabel,
  foundationStateLine,
  listOfNodes,
  listOfWords,
  logoTypeWord,
  nodeStateLine,
} from "./business-text";
import { Phrases, Strip } from "./color-view";
import { nextColourLine } from "./logo-mark-text";
import { DraftImage } from "./logo-mark-view";

/**
 * How a node stands while the run is on and after it (ORV-374, ORV-368 design sections 6 and 7):
 * the card's first line, the draft a card holds, the glyph and word of the list, and the slot of the
 * step's panel. Every state is read from the engine's view; nothing here works a standing out.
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

/** The engine's standing of one of the nine nodes; the four lead nodes have none. */
export function standingOf(view: BusinessView, id: string): Standing | undefined {
  return id === "positioning" ? view.positioning.standing : foundationOf(view, id)?.standing;
}

/**
 * Whether a press or the run drafts the node: not one the person has settled, and not a personality
 * they answered, also when it is out of date: the job takes it as settled (D28).
 */
export function draftedFor(view: BusinessView, id: string): boolean {
  const standing = standingOf(view, id);
  if (standing?.is === "person") return false;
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
  // A node nothing is drafted for never gets the ring.
  const own = is === "changed" && standing.by === "person";
  if (step !== undefined && draftedFor(view, id)) {
    if (stepsUnderWay(view, held).includes(step))
      return own ? { kind: "making", keeps: true } : { kind: "making" };
    const made =
      view.run?.steps.some((s) => s.id === step && s.state === "running") === true ||
      (view.run?.state === "on" && view.run.next === step);
    if (held.halted === "unreachable" && !held.refused && made)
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

/** Today's state line of a node, as the card reads it. */
function todayLine(m: Messages, locale: Locale, view: BusinessView, id: string): string {
  const found = foundationOf(view, id);
  if (found !== undefined) return foundationStateLine(m, locale, found);
  const node = view.nodes.find((n) => n.id === id);
  return node === undefined ? "" : nodeStateLine(m, node.id, node.state);
}

/** Whether the question a rule-made node asks is still unanswered. */
function questionOpen(node: FoundationNode | undefined): boolean {
  switch (node?.id) {
    case "architecture":
      return node.subBrands === null;
    case "logo-type":
      // A long name needs no answer: then no question is asked (D36).
      return node.appIcon === null && node.controls.includes("answer");
    case "typography":
      return node.scripts === null;
    case "color":
      return node.lineup === null;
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

/** The words of the first line, the pill apart. */
export function firstLineOf(
  m: Messages,
  locale: Locale,
  view: BusinessView,
  id: string,
  mark: NodeMark,
  full = false,
): string {
  const words = m.business.mark;
  switch (mark.kind) {
    case "making":
      if (id !== "logo-mark") return words.making;
      // The panel has room for the usual time as well.
      return full
        ? `${m.business.run.drawing} ${m.business.run.usual.logo}`
        : m.business.run.drawing;
    case "draft":
      return waitsLine(m, locale, view, id, full);
    case "offline":
      return m.business.run.offline;
    case "changed": {
      if (id === "logo-mark") return logoChangedLine(m, view, mark.again);
      // New ideas stand under the person's answer, and wait for a pick (D28).
      const node = foundationOf(view, id);
      if (node?.id === "core-idea" && node.controls.includes("pick")) return words.choose;
      return mark.again === null ? words.look : words.draftAgain;
    }
    case "failed":
      if (mark.held) return words.before;
      // The panel offers no retry where AI is not set up or the month's budget is used up.
      if (mark.reason === "ai-not-configured" || mark.reason === "ai-spend-cap") return words.look;
      return mark.retryAt === null
        ? words.tryAgain
        : fill(words.tryAfter, { time: clock(mark.retryAt, locale) });
    case "settled":
      return draftedLine(m, answerLabel(view, id)) ?? todayLine(m, locale, view, id);
    case "plain":
      return todayLine(m, locale, view, id);
  }
}

/** An out of date logo says what there is to do (D34). */
function logoChangedLine(m: Messages, view: BusinessView, again: Standing["again"]): string {
  const words = m.business.mark;
  if (again !== null) return words.drawAgain;
  const node = foundationOf(view, "logo-mark");
  if (node?.id === "logo-mark" && node.pick !== null) {
    const picked = node.pick.draftId;
    const drafts = node.round?.drafts ?? [];
    if (drafts.length > 0 && !drafts.some((d) => d.id === picked)) return words.choose;
  }
  if (view.run?.steps.some((s) => s.id === "logo" && s.held)) return words.before;
  return words.look;
}

const clock = (at: number, locale: Locale) =>
  formatBangkokClock(new Date(at).toISOString(), locale);

function MarkPill({ id, mark }: { id: string; mark: NodeMark }) {
  const m = useMessages();
  const words = m.business.mark;
  if (mark.kind === "draft") {
    const who = { ai: m.business.draft.by, rules: words.rules, form: words.form }[mark.by];
    return (
      <Badge size="sm" variant="neutral" icon={<DraftStepIcon />}>
        {who}
      </Badge>
    );
  }
  if (mark.kind === "changed") {
    return (
      <Badge size="sm" variant="warning" icon={<StaleIcon />}>
        {words.changed}
      </Badge>
    );
  }
  if (mark.kind === "failed") {
    return (
      <Badge size="sm" variant="danger" icon={<WarningIcon />}>
        {id === "logo-mark" ? words.notDrawn : words.notDrafted}
      </Badge>
    );
  }
  return null;
}

/**
 * The first line of a card. `inPanel` is the slot's: the gate is spelled out, and "Open to ..." is
 * left out, because the step is open already.
 */
export function NodeFirstLine({
  view,
  id,
  mark,
  inPanel = false,
}: {
  view: BusinessView;
  id: string;
  mark: NodeMark;
  inPanel?: boolean | undefined;
}) {
  const m = useMessages();
  const locale = useLocale();
  const settled = mark.kind === "settled";
  const pillOnly = inPanel && (mark.kind === "changed" || mark.kind === "failed");
  return (
    <div
      // In the slot the line keeps its height in every state, so the body under it stands still.
      className={`flex min-w-0 flex-wrap items-center gap-2${inPanel ? " min-h-6" : ""}`}
      data-node-mark={mark.kind}
      data-node-state={nodeState(view, id)}
    >
      <MarkPill id={id} mark={mark} />
      {pillOnly ? null : (
        <p
          className={
            settled
              ? "flex min-w-0 items-center gap-1 text-body-sm text-text-primary"
              : inPanel && mark.kind === "offline"
                ? "text-body-sm text-feedback-danger-fg"
                : FIELD_NOTE
          }
        >
          {settled ? <CheckIcon className="size-4 shrink-0" /> : null}
          {firstLineOf(m, locale, view, id, mark, inPanel)}
        </p>
      )}
    </div>
  );
}

/** Whether the card holds `NodeDraft` in the place of the value it shows today. */
export function draftReplacesValue(mark: NodeMark): boolean {
  return (
    (mark.kind === "making" && !mark.keeps) ||
    mark.kind === "draft" ||
    (mark.kind === "changed" && mark.by === "ai")
  );
}

/** A card stands below these three, so the "Next step" tile takes the draft's place on them. */
export const nextTileReplacesDraft = (id: string): boolean =>
  id === "core-idea" || id === "color" || id === "typography";

/** The grey lines that keep the room of the words, and the four tiles of the logo. */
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
  const widths = id === "positioning" ? ["w-full", "w-full", "w-3/5"] : ["w-full", "w-3/5"];
  return (
    <div className="flex min-w-0 flex-col gap-2" data-making="">
      {widths.map((width, n) => (
        <Skeleton key={n} className={width} />
      ))}
    </div>
  );
}

/** The person's or the model's words as text of their own direction. */
function Words({ text, className }: { text: string; className: string }) {
  return (
    <p className={`${className} whitespace-pre-wrap wrap-anywhere`}>
      <bdi>{text}</bdi>
    </p>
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
            className="h-10"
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

function Draft({
  view,
  id,
  sources,
  unsaved,
}: {
  view: BusinessView;
  id: string;
  sources: Readonly<Record<string, string>> | undefined;
  unsaved: boolean;
}) {
  const m = useMessages();
  const locale = useLocale();
  if (id === "positioning") {
    const text = view.positioning.options?.items[0]?.statement;
    return text === undefined ? null : <Words text={text} className="text-body-md line-clamp-4" />;
  }
  const node = foundationOf(view, id);
  switch (node?.id) {
    case "identity-frame":
      return node.draft === null ? null : (
        <Words text={listOfWords(locale, node.draft.words)} className="text-body-md line-clamp-3" />
      );
    case "core-idea": {
      const text = node.options?.items[0]?.statement;
      return text === undefined ? null : (
        // With "text not saved" under it the idea is cut as an answer is (D38).
        <Words
          text={text}
          className={`text-body-lg ${unsaved ? "line-clamp-2" : "line-clamp-3"}`}
        />
      );
    }
    case "name":
      return node.drafted === null ? null : (
        <Words text={node.drafted} className="text-display-md line-clamp-2" />
      );
    case "architecture":
      return node.drafted === null ? null : (
        <p className="text-body-md">{m.business.architecture.single}</p>
      );
    case "logo-type":
      return node.drafted === null ? null : (
        <p className="text-heading-sm">{logoTypeWord(m, node.drafted.type)}</p>
      );
    case "typography": {
      const faces = [
        ["displayFace", node.drafted?.display[0], "text-heading-md"],
        ["readingFace", node.drafted?.reading[0], "text-heading-sm"],
      ] as const;
      return node.drafted === null ? null : (
        <div className="flex min-w-0 flex-col gap-2" data-faces="">
          {faces.map(([field, face, size]) =>
            face === undefined ? null : (
              <div key={field} className="flex min-w-0 flex-col gap-1">
                <p className={FIELD_NOTE}>{foundationFieldLabel(m, field)}</p>
                <p className={size}>
                  <bdi>{face.family}</bdi>
                </p>
              </div>
            ),
          )}
        </div>
      );
    }
    case "color":
      return <ColorDraft node={node} />;
    case "logo-mark":
      return <LogoDraft node={node} sources={sources} />;
    default:
      return null;
  }
}

/** What a card holds under its first line while the node is made or is a draft; else nothing. */
export function NodeDraft({
  view,
  id,
  mark,
  sources,
  unsaved = false,
}: {
  view: BusinessView;
  id: string;
  mark: NodeMark;
  /** The image path of each logo draft, by draft id. */
  sources?: Readonly<Record<string, string>> | undefined;
  /** The card also says "text not saved". */
  unsaved?: boolean | undefined;
}) {
  if (!draftReplacesValue(mark)) return null;
  return mark.kind === "making" ? (
    <Making id={id} />
  ) : (
    <Draft view={view} id={id} sources={sources} unsaved={unsaved} />
  );
}

// As wide as the other glyphs, so a row's title never moves.
const MakingGlyph = () => <Spinner decorative size="lg" />;

export interface RailMark {
  /** Null keeps the row's own glyph. */
  Glyph: ComponentType | null;
  word: string;
  ink: "primary" | "secondary";
}

/** The glyph and word of the list's row; null leaves the row as it is today. */
export function railMarkOf(m: Messages, mark: NodeMark, id: RunNodeId | string): RailMark | null {
  const rail = m.business.next.rail;
  switch (mark.kind) {
    case "making":
      return {
        Glyph: MakingGlyph,
        word: id === "logo-mark" ? rail.drawing : rail.drafting,
        ink: "primary",
      };
    case "draft":
      return { Glyph: DraftStepIcon, word: rail.drafted, ink: "secondary" };
    case "changed":
      return { Glyph: StaleIcon, word: m.business.mark.changed, ink: "primary" };
    case "failed":
      return {
        Glyph: WarningIcon,
        word: id === "logo-mark" ? rail.notDrawn : rail.notDrafted,
        ink: "primary",
      };
    case "offline":
      // A check beside these words would still say done.
      return { Glyph: mark.stale ? StaleIcon : null, word: m.business.run.offline, ink: "primary" };
    default:
      return null;
  }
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

/**
 * Between a step's title block and its body, in the side panel and the dialog (design section 7):
 * the node's state line, and for a node out of date or not made, why and the button that does it.
 */
/** A button of the slot that was pressed: it stays, with its words, until its step ends (D36). */
export type SlotPress = {
  step: RunStepId;
  label: string;
  /** It stood under the words on a narrow screen, so it stays there while its step runs. */
  under?: boolean;
};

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
  /** Looks at the server again, after it could not be reached (D19). */
  onLook?: (() => void) | undefined;
}) {
  const m = useMessages();
  const locale = useLocale();
  const mark = nodeMarkOf(view, id, held);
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
  const own =
    standing?.is === "changed" &&
    standing.by === "person" &&
    (id === "identity-frame" || id === "core-idea");
  const newIdeas = own && node?.id === "core-idea" && node.controls.includes("pick");
  const picked = node?.id === "logo-mark" && node.pick !== null;
  // A try that gave nothing over a node that holds something leaves its reason (spec row 7), only
  // where the line names what the screen holds: a draft, an out of date node or a picked logo (D36).
  const drafts = (mark.kind === "draft" || mark.kind === "changed") && draftedFor(view, id);
  // Over a picked logo the node reads as settled: what the run does there is said under the check.
  const overPick = picked && mark.kind === "settled" ? tried : undefined;
  const over = reason !== null && stepId !== undefined && (drafts || overPick !== undefined);
  const lines: { text: string; danger?: boolean }[] = [];
  let action: { step: RunStepId; label: string } | null = null;
  if (mark.kind === "changed" || (mark.kind === "making" && mark.keeps)) {
    const by = standing?.by;
    // Where AI wrote what stands there, the line says who.
    lines.push({
      text: by === "ai" ? m.business.panel.draftChanged : m.business.panel.sourceChanged,
    });
    // With a try that gave nothing, its reason already says what is safe.
    if (by === "person" && !over)
      lines.push({ text: newIdeas ? m.business.panel.newIdeas : m.business.panel.keeps });
    const again = mark.kind === "changed" ? mark.again : null;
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
        : failureReason(m, locale, reason ?? "failed", mark.retryAt),
    });
    const label = retryLabel(m, locale, mark.step);
    if (can && label !== null) action = { step: mark.step, label };
  } else if (mark.kind === "offline") {
    lines.push({ text: m.business.run.offlineLine });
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
  const waiting = pressed !== null && (busy === pressed.step || made);
  if (waiting && pressed.step === stepId) action = pressed;
  // Beside the words of a try that gave nothing, its priced button leaves them a few words a line.
  const under = over || mark.kind === "failed" || (waiting && pressed.under === true);
  const offline = mark.kind === "offline" || lost;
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
        loading={waiting || busy === action.step}
        data-slot-action=""
        onClick={() => action && onRun({ ...action, under })}
      >
        {action.label}
      </Button>
    );
  return (
    <div className="flex min-w-0 shrink-0 flex-wrap items-start gap-3" data-node-slot="">
      <div
        role="status"
        className={`flex min-w-0 flex-1 flex-col gap-1${under ? " max-sm:basis-full" : ""}`}
      >
        <div className="flex min-w-0 items-start gap-2">
          {mark.kind === "making" && !waiting ? (
            // As high as one line, so the spinner stands on the first of wrapped words.
            <span className="flex h-6 shrink-0 items-center">
              <Spinner decorative />
            </span>
          ) : null}
          <NodeFirstLine view={view} id={id} mark={mark} inPanel />
        </div>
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
      {offline && onLook !== undefined ? (
        <Button size="sm" loading={held.looking} data-slot-action="" onClick={onLook}>
          {m.business.run.retry}
        </Button>
      ) : own ? (
        // Beside the lines two buttons would leave the words no room, so they take their own row.
        keep === null && run === null ? null : (
          <div className="flex w-full flex-wrap gap-2" data-slot-row="">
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
