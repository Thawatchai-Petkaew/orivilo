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
  type Standing,
} from "@orivilo/intent-engine";
import { type ComponentType, useEffect, useState } from "react";
import { Badge, Button, Skeleton, Spinner } from "../components/index";
import { CheckIcon, DraftStepIcon, StaleIcon, WarningIcon } from "../components/icons";
import { formatBangkokClock, formatUsd } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";
import {
  draftedLine,
  FIELD_NOTE,
  foundationFieldLabel,
  foundationStateLine,
  listOfNodes,
  listOfWords,
  logoTypeWord,
  nodeStateLine,
} from "./business-text";
import { ColorCardField } from "./color-sheet";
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
  if (node?.id === "identity-frame" || node?.id === "color") return node.by?.label;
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
  // A colour the rules chose is no draft to settle: nothing is asked of it (ORV-363 design row 190).
  if (is === "draft" && standing.by === "rules" && id === "color" && standing.waitsFor.length === 0)
    return { kind: "settled", chosen: false };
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
      return node.appIcon === null;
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
  // AI's colour offers wait for the person's choice, whatever questions are open (ORV-363).
  if (id === "color" && nodeState(view, id) === "awaitingChoice") return words.choose;
  if (id === "identity-frame") return words.check;
  if (id === "name") return words.confirm;
  return questionOpen(foundationOf(view, id)) ? m.business.state.needsAnswer : words.before;
}

/** Whether offers newer than the one the person picked wait beside it (ORV-389 row 13). */
function newColoursWait(view: BusinessView): boolean {
  const node = foundationOf(view, "color");
  return (
    node?.id === "color" &&
    node.offers !== null &&
    node.carried?.from === "picked" &&
    node.carried.draft?.id !== node.offers.draftId
  );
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
    case "changed":
      if (id === "logo-mark") return words.drawAgain;
      if (id === "color") {
        if (mark.again !== null) return m.business.color.openAgain;
        return newColoursWait(view) ? m.business.color.openNew : words.look;
      }
      return mark.again === null ? words.look : words.draftAgain;
    case "failed":
      // The panel offers no retry where AI is not set up or the month's budget is used up.
      if (mark.reason === "ai-not-configured" || mark.reason === "ai-spend-cap") return words.look;
      return mark.retryAt === null
        ? words.tryAgain
        : fill(words.tryAfter, { time: clock(mark.retryAt, locale) });
    case "settled":
      // Only a colour of the rules is settled with no answer of the person: its node state may
      // still say what the personality waits for (ORV-389).
      if (standingOf(view, id)?.is !== "person") return m.business.state.derived;
      return draftedLine(m, answerLabel(view, id)) ?? todayLine(m, locale, view, id);
    case "plain":
      return todayLine(m, locale, view, id);
  }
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
      className="flex min-w-0 flex-wrap items-center gap-2"
      data-node-mark={mark.kind}
      data-node-state={nodeState(view, id)}
    >
      <MarkPill id={id} mark={mark} />
      {pillOnly ? null : (
        <p
          className={
            settled ? "flex min-w-0 items-center gap-1 text-body-sm text-text-primary" : FIELD_NOTE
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
    mark.kind === "making" || mark.kind === "draft" || (mark.kind === "changed" && mark.by === "ai")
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
  if (id === "color") {
    return (
      <div data-making="">
        <Skeleton shape="block" className="h-21 w-full" />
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

/** The colour a node holds, as the card's one field; nothing with no value to show. */
function colourOf(view: BusinessView) {
  const node = foundationOf(view, "color");
  return node?.id === "color" && node.carried?.hex != null ? node.carried : null;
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
}: {
  view: BusinessView;
  id: string;
  sources: Readonly<Record<string, string>> | undefined;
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
        <Words text={text} className="text-body-lg line-clamp-3" />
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
      return node.carried === null ? null : <ColorCardField carried={node.carried} />;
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
}: {
  view: BusinessView;
  id: string;
  mark: NodeMark;
  /** The image path of each logo draft, by draft id. */
  sources?: Readonly<Record<string, string>> | undefined;
}) {
  if (!draftReplacesValue(mark)) return null;
  // A colour that is made again stays where it is, in the ring (ORV-363 design section 4).
  const colour = id === "color" ? colourOf(view) : null;
  if (mark.kind === "making" && colour !== null) return <ColorCardField carried={colour} />;
  return mark.kind === "making" ? (
    <Making id={id} />
  ) : (
    <Draft view={view} id={id} sources={sources} />
  );
}

// As wide as the other glyphs, so a row's title never moves.
const MakingGlyph = () => <Spinner decorative size="lg" />;

export interface RailMark {
  Glyph: ComponentType;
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
      return { Glyph: WarningIcon, word: rail.notDrafted, ink: "primary" };
    default:
      return null;
  }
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
  const mayRetry = useMayRetry([mark.kind === "failed" ? mark.retryAt : null]);
  const lines: string[] = [];
  let action: { step: RunStepId; label: string } | null = null;
  // The colour has one failure line, whatever the cause (ORV-363 design section 5).
  const whyFailed = (step: RunStepId, reason: RunReason, retryAt: number | null) =>
    step === "color" ? m.business.color.failed : failureReason(m, locale, reason, retryAt);
  if (mark.kind === "changed") {
    // Where AI wrote what stands there, the line says who.
    lines.push(mark.by === "ai" ? m.business.panel.draftChanged : m.business.panel.sourceChanged);
    if (mark.by === "person") lines.push(m.business.panel.keeps);
    if (mark.again !== null) {
      const amount = priceOf(mark.again, locale);
      const words = {
        logo: m.business.panel.drawAgain,
        color: m.business.color.again,
        positioning: m.business.panel.draftAgain,
        brand: m.business.panel.draftAgain,
      }[mark.again];
      if (amount !== null) action = { step: mark.again, label: fill(words, { amount }) };
    }
    // The press is paid: where it changes the logo's colour, the slot says so first (D16).
    const logo = foundationOf(view, "logo-mark");
    const colour =
      action?.step === "logo" && logo?.id === "logo-mark" ? nextColourLine(m, logo) : undefined;
    if (colour !== undefined) lines.push(colour);
  } else if (mark.kind === "failed") {
    lines.push(whyFailed(mark.step, mark.reason, mark.retryAt));
    if (mayRetry(mark.reason, mark.retryAt)) {
      action = { step: mark.step, label: m.business.run.retry };
      // No paid press without its price beside it (ORV-389).
      const amount = mark.step === "color" ? priceOf("color", locale) : null;
      if (amount !== null) lines.push(fill(m.business.color.askNote, { amount }));
    }
  }
  // A try that gave nothing over a node that holds something leaves its reason (spec row 7).
  const tried = view.run?.steps.find((s) => s.id === stepOfNode(id));
  if (
    tried?.reason &&
    !tried.answered?.includes(id as RunNodeId) &&
    mark.kind !== "failed" &&
    mark.kind !== "making"
  )
    lines.push(whyFailed(tried.id, tried.reason, tried.retryAt));
  return (
    <div className="flex min-w-0 shrink-0 flex-wrap items-start gap-3" data-node-slot="">
      <div role="status" className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-2">
          {mark.kind === "making" ? <Spinner decorative /> : null}
          <NodeFirstLine view={view} id={id} mark={mark} inPanel />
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
