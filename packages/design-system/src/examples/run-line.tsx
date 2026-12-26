"use client";

import { type BusinessView, RUN_STEPS, type RunStepId } from "@orivilo/intent-engine";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import { Button, Card, Progress, Spinner } from "../components/index";
import {
  CheckIcon,
  ChevronRightIcon,
  RadioDotIcon,
  StopIcon,
  WarningIcon,
} from "../components/icons";
import { formatUsd } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";
import { nextPlaneLines, nodeTitle } from "./business-text";
import { Phrases } from "./color-view";
import { type DraftedNextStep, outOfDateOf, type PathNodeId } from "./next-step";
import {
  draftedFor,
  failedSteps,
  failureReason,
  failureTitle,
  nodesOf,
  retryLabel,
  type RunHeld,
  slotSaysFailure,
  slotSaysLost,
  standingOf,
  stepOfNode,
  stepsUnderWay,
  useMayRetry,
} from "./node-mark";
import { heldForMarks } from "./run-frame";

/**
 * What the board says of where the work stands (ORV-374, ORV-379 design section 6): one line for the
 * run, else the next step, and at most one second line under it for a step that failed, a press that
 * was not taken or the offer on an older board. Where the lines stand is the board's.
 */

export type RunLineState = { filled: number; total: number } &
  /** `offline`: no answer from the server. `refused`: it answered no. `notStopped`: a lost stop. */
  (
    | { kind: "on" | "stopped" | "offline" | "refused" }
    /** `idle`: nothing is being made while the stop is sent, or after it did not get through. */
    | { kind: "stopping" | "notStopped"; idle: boolean }
    /** The run ended with nothing agreed; `node` is where the person starts. */
    | { kind: "done" | "part"; node: PathNodeId }
    /** A step the person asked for is made while the run has no say (D24); `node` is its own. */
    | { kind: "asked"; node: PathNodeId; go: boolean }
  );

/** The state of the run's table, or null where the board shows today's next step. */
export function runLineOf(
  view: BusinessView,
  step: DraftedNextStep,
  held: RunHeld,
): RunLineState | null {
  const run = view.run;
  if (run === undefined) return null;
  const at = { filled: run.filled, total: run.total };
  const running = run.steps.some((s) => s.state === "running");
  // A look that did not get through is said in every state (D19), and a stop that did not is said
  // while the run is still on (D21): once it has ended there is nothing left to stop.
  if (held.stopLost && run.state === "on") return { ...at, kind: "notStopped", idle: !running };
  const lost = held.halted === "unreachable" ? "offline" : "refused";
  // A press that did not get through on a board with no run is the offer's to say.
  const look = held.again === "retry" || run.state !== "none";
  if (held.halted !== null && look) return { ...at, kind: lost };
  /** Whether a step, `but` apart, is still to be made. */
  const leftBut = (but: RunStepId | null) =>
    run.steps.some(
      (s) =>
        s.id !== but &&
        (s.state === "running" ||
          s.state === "ready" ||
          // With no "value" answer no positioning can come, however long it waits.
          (s.state === "waiting" && !(s.id === "positioning" && view.positioning.needsValue))),
    );
  const asked = run.asked;
  if (asked !== null && run.state !== "on") {
    const fills = RUN_STEPS[asked].fills as readonly PathNodeId[];
    const node =
      fills.find((id) => draftedFor(view, id)) ??
      fills.find((id) => standingOf(view, id)?.is !== "person") ??
      fills[0];
    const go = run.state === "stopped" && leftBut(asked);
    if (node !== undefined) return { ...at, kind: "asked", node, go };
  }
  if (run.state === "none") return null;
  const left = leftBut(null);
  const ended = (): RunLineState | null => {
    const settled = [view.positioning, ...view.foundation].some((n) => n.standing.is === "person");
    if (settled || step.kind !== "next") return null;
    const whole = run.steps.every((s) => s.state === "filled");
    return { ...at, kind: whole ? "done" : "part", node: step.node };
  };
  if (run.state === "ended") return ended();
  // Until the view reads stopped, the stop is being sent (D21).
  if (run.state === "stopped") {
    if (running) return { ...at, kind: "stopping", idle: false };
    return left ? { ...at, kind: "stopped" } : ended();
  }
  if (held.pending === "stop") return { ...at, kind: "stopping", idle: !running };
  return { ...at, kind: "on" };
}

/** What is being made, with the usual time where a step has been timed. */
function makingLine(m: Messages, locale: Locale, view: BusinessView, held: RunHeld): string | null {
  const step = stepsUnderWay(view, held)[0];
  if (step === undefined) return null;
  const run = m.business.run;
  if (step === "logo") return `${run.drawing} ${run.usual.logo}`;
  const drafting = fill(run.drafting, { nodes: nodesOf(m, locale, view, step) });
  return step === "positioning" ? `${drafting} ${run.usual.positioning}` : drafting;
}

/**
 * Calls `onFocusLost` when it leaves the page with focus inside it, before the node is taken out, so
 * the board can put focus where the design sends it.
 */
function KeepsFocus({
  onFocusLost,
  children,
}: {
  onFocusLost: (() => void) | undefined;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const lost = useRef(onFocusLost);
  useLayoutEffect(() => {
    lost.current = onFocusLost;
  });
  useLayoutEffect(() => {
    const element = box.current;
    return () => {
      if (element?.contains(document.activeElement)) lost.current?.();
    };
  }, []);
  return (
    <div ref={box} className="contents">
      {children}
    </div>
  );
}

/** The button takes no press for this long after its meaning changed (design 5). */
const SETTLE_MS = 600;

/** Runs a press only once the button has meant the same for a while, so a double press is one. */
function useSettledPress(meaning: string) {
  const was = useRef(meaning);
  const changed = useRef(-Infinity);
  useLayoutEffect(() => {
    if (was.current === meaning) return;
    was.current = meaning;
    changed.current = performance.now();
  }, [meaning]);
  return (act: () => void) => {
    if (performance.now() - changed.current >= SETTLE_MS) act();
  };
}

/** What a line's button does, and how it looks. */
export type LineButton =
  | {
      /** Written to `data-run-action`. */
      act: "open" | "stop" | "go" | "retry";
      label: string;
      variant: "primary" | "secondary";
      loading: boolean;
      node?: PathNodeId | undefined;
    }
  | { act: "next"; label: string; variant: "primary"; node: PathNodeId }
  | { act: "book"; label: string; href: string };

export interface LineSaid {
  /** The run's state, or `next`, `changed`, `done` and `stopped-version` with no run. */
  kind: RunLineState["kind"] | "next" | "changed" | "all" | "version";
  glyph: "working" | "warning" | "done" | "dot" | null;
  strong: string;
  quiet: string | null;
  /** Why the next step is on another node (N12). */
  reason: string | null;
  /** The meter of a run that is on. */
  meter: { filled: number; total: number } | null;
  button: LineButton | null;
}

export interface BoardLineOfProps {
  view: BusinessView;
  /** The rules' next step (`nextStepOf` with `drafts`). */
  step: DraftedNextStep;
  /** Absent where the board has no run to speak of. */
  held?: RunHeld | undefined;
  /** The node of the open step: then the line speaks for the run only. */
  openNode?: string | undefined;
  /** The line speaks for the run only, as with a node open: the chat has the room (ORV-385 D5). */
  runOnly?: boolean | undefined;
  /** The next step's words where the step does not hold its usual act (D33). */
  nextWords?: string | undefined;
  guidebookHref?: string | undefined;
}

/** What the line's main button does, which is also what it means to a second press. */
function mainActOf(state: RunLineState, held: RunHeld): "open" | "stop" | "go" | "retry" {
  if (state.kind === "done" || state.kind === "part") return "open";
  if (state.kind === "asked") return state.go ? "go" : "open";
  if (state.kind === "on" || state.kind === "notStopped") return "stop";
  if (state.kind !== "offline" && state.kind !== "refused") return "go";
  const again = held.again ?? (state.kind === "offline" ? "retry" : "go");
  return again === "retry" ? "retry" : "go";
}

/** The first line: the run's state while it has the say, else the next step; null with nothing to say. */
export function boardLineOf(
  m: Messages,
  locale: Locale,
  { view, step, held, openNode, runOnly, nextWords, guidebookHref }: BoardLineOfProps,
): LineSaid | null {
  const state = held === undefined ? null : runLineOf(view, step, held);
  const words = m.business.run;
  const next = m.business.next;
  const beside = openNode !== undefined || runOnly === true;
  const openOf = (node: PathNodeId) => fill(next.open, { node: nodeTitle(m, node) });

  if (state === null || held === undefined) {
    if (beside) return null;
    const bare = { reason: null, meter: null } as const;
    // Done, but not all of it stands: the line leads to the first step out of date.
    const old = step.kind === "done" ? outOfDateOf(view) : [];
    const [first] = old;
    if (first !== undefined) {
      const title = old.length === 1 ? words.changedTitleOne : words.changedTitle;
      return {
        ...bare,
        kind: "changed",
        glyph: "dot",
        strong: fill(title, { count: String(old.length) }),
        quiet: fill(words.changedLine, { node: nodeTitle(m, first) }),
        button: { act: "next", label: openOf(first), variant: "primary", node: first },
      };
    }
    const lines = nextPlaneLines(m, locale, step, view);
    if (step.kind === "next") {
      return {
        ...bare,
        kind: "next",
        glyph: "dot",
        strong: fill(next.inView, { node: lines.headline }),
        quiet: nextWords ?? lines.line,
        reason: lines.reason,
        button: { act: "next", label: openOf(step.node), variant: "primary", node: step.node },
      };
    }
    return {
      ...bare,
      kind: step.kind === "done" ? "all" : "version",
      glyph: step.kind === "done" ? "done" : "dot",
      strong: lines.headline,
      quiet: lines.line,
      button:
        guidebookHref === undefined
          ? null
          : { act: "book", label: m.business.board.openGuidebook, href: guidebookHref },
    };
  }

  const counts = { filled: String(state.filled), total: String(state.total) };
  const made = makingLine(m, locale, view, heldForMarks(held, held.stopLost));
  const act = mainActOf(state, held);
  const loading =
    (act === "go" && held.pending === "go") || (act === "retry" && held.looking === true);
  // Beside the person's own step on a stopped run, "go" drafts the other steps as well.
  const go = state.kind === "asked" ? words.goRest : words.go;
  const label = act === "stop" ? words.stop : act === "retry" ? words.retry : go;
  /** One button in one place; beside an open step it is never the primary one. */
  const button: LineButton = {
    act,
    label,
    loading,
    variant: act === "stop" || beside ? "secondary" : "primary",
  };
  const said = (rest: Pick<LineSaid, "glyph" | "strong" | "quiet"> & Partial<LineSaid>) => ({
    kind: state.kind,
    reason: null,
    meter: null,
    button,
    ...rest,
  });
  switch (state.kind) {
    case "on":
      return said({
        glyph: "working",
        strong: fill(words.lineOn, counts),
        quiet: made,
        meter: { filled: state.filled, total: state.total },
      });
    case "stopping":
      return said({
        glyph: "working",
        strong: words.stopping,
        quiet: state.idle ? null : words.stoppingLine,
      });
    case "notStopped":
      return said({
        glyph: "warning",
        strong: state.idle ? words.lineNotStoppedIdle : words.lineNotStopped,
        quiet: state.idle ? words.notStoppedIdleLine : words.notStoppedLine,
      });
    case "stopped":
      return said({ glyph: null, strong: fill(words.lineStopped, counts), quiet: words.kept });
    case "offline":
    case "refused":
      // The open step's slot says it, with the same button.
      if (
        state.kind === "offline" &&
        openNode !== undefined &&
        slotSaysLost(view, openNode, heldForMarks(held))
      )
        return null;
      return said({
        glyph: "warning",
        strong: state.kind === "offline" ? words.offline : words.refused,
        quiet: state.kind === "offline" ? words.offlineLine : words.refusedLine,
      });
    case "asked": {
      // The run stays stopped beside the person's own step, and can still go on.
      if (beside)
        return state.go && made !== null
          ? said({ glyph: "working", strong: made, quiet: null })
          : null;
      const open: LineButton = {
        act: "open",
        label: openOf(state.node),
        loading: false,
        variant: "secondary",
        node: state.node,
      };
      return said({
        glyph: "working",
        strong: made ?? fill(words.lineOn, counts),
        quiet: state.go ? words.restStopped : null,
        button: state.go ? button : open,
      });
    }
    case "done":
    case "part":
      if (beside) return null;
      return said({
        glyph: "done",
        strong: state.kind === "done" ? words.doneTitle : fill(words.partTitle, counts),
        quiet: fill(words.doneLine, { node: nodeTitle(m, state.node) }),
        reason:
          step.kind === "next" && step.reason !== undefined
            ? m.business.color.needsPersonality
            : null,
        button: {
          act: "open",
          label: openOf(state.node),
          loading: false,
          variant: "primary",
          node: state.node,
        },
      });
  }
}

function Glyph({ is }: { is: LineSaid["glyph"] }) {
  if (is === null) return null;
  if (is === "working")
    return (
      <span className="ms-2 flex shrink-0">
        <Spinner decorative />
      </span>
    );
  if (is === "warning")
    return (
      <span className="ms-2 flex shrink-0 text-feedback-danger-fg" data-run-failed="">
        <WarningIcon className="size-4" />
      </span>
    );
  const Mark = is === "done" ? CheckIcon : RadioDotIcon;
  return (
    <span className="ms-2 flex shrink-0">
      <Mark className="size-4" />
    </span>
  );
}

/*
 * Under 440 px of frame (416 of line, the frame's edges off) a line's card takes the frame's width
 * and may wrap: its words keep 144 px, and a button that leaves them less goes to its own row, at
 * the end.
 */
const LINE_CARD =
  "max-w-full min-w-0 @max-[416px]:w-full @max-[416px]:flex-wrap @max-[416px]:gap-y-1!";
const LINE_BUTTON = "shrink-0 @max-[416px]:ms-auto";
/** A line's words: the strong ones, then the quiet ones, which take a second row short of room. */
const WORDS = "flex min-w-0 flex-wrap items-baseline gap-x-2 px-2 @max-[416px]:flex-[1_1_144px]";
const QUIET = "min-w-0 font-body text-body-xs text-text-secondary";

export interface BoardLineProps extends BoardLineOfProps {
  onStop: () => void;
  onGo: () => void;
  onOpen: (node: PathNodeId) => void;
  /** The line's button left the page while it had focus. */
  onFocusLost?: (() => void) | undefined;
  /** Short of room with a second line under it, the next step leaves out its quiet words. */
  brief?: boolean | undefined;
}

/**
 * The one line that says where the work stands, and the page's one live status. With nothing to say
 * its card takes no place and its status stays in the page, empty, so the next words are read out.
 */
export function BoardLine(props: BoardLineProps) {
  const { onStop, onGo, onOpen, onFocusLost, brief = false } = props;
  const m = useMessages();
  const locale = useLocale();
  const said = boardLineOf(m, locale, props);
  const act = said?.button?.act ?? "next";
  const press = useSettledPress(act);
  const button = said?.button ?? null;
  const kind = said?.kind;
  const ofStep = kind === "next" || kind === "changed" || kind === "all" || kind === "version";
  return (
    <Card
      variant="float"
      shape="bar"
      live={said?.glyph === "working"}
      className={said === null ? "contents!" : LINE_CARD}
      {...(said === null
        ? { "data-line-empty": "" }
        : ofStep
          ? { "data-next-step": "", "data-next-state": props.step.state }
          : { "data-run-region": said.kind, "data-run-float": "" })}
    >
      {said === null ? null : <Glyph is={said.glyph} />}
      <div role="status" className={WORDS}>
        {said === null ? null : (
          <>
            <p
              className="min-w-0 text-label-md text-balance"
              data-line-words=""
              {...(ofStep ? { "data-next-step-headline": "" } : {})}
              {...(said.glyph === "warning" ? { "data-line-title": "" } : {})}
            >
              <Phrases text={said.strong} />
            </p>
            {said.quiet === null ? null : (
              <p
                // Short of room, the next step's line, and the hand-over that names it, leave these out.
                className={
                  brief && ["next", "done", "part"].includes(said.kind)
                    ? `${QUIET} @max-[616px]:hidden`
                    : QUIET
                }
                {...(ofStep ? { "data-next-step-action": "" } : {})}
              >
                <Phrases text={said.quiet} />
              </p>
            )}
            {said.reason === null ? null : (
              <p className={QUIET} data-next-step-reason="">
                {said.reason}
              </p>
            )}
          </>
        )}
      </div>
      {said === null || said.meter === null ? null : (
        // The words say the count; the bar only draws it.
        <span aria-hidden="true" className="hidden w-18 shrink-0 @min-[544px]:block">
          <Progress
            label={said.strong}
            labelHidden
            size="sm"
            value={said.meter.filled}
            max={said.meter.total}
          />
        </span>
      )}
      {button === null ? null : (
        <KeepsFocus onFocusLost={onFocusLost}>
          {button.act === "book" ? (
            <Button asChild size="sm" variant="secondary" className={LINE_BUTTON}>
              <a href={button.href} data-next-step-open="">
                {button.label}
              </a>
            </Button>
          ) : button.act === "next" ? (
            <Button
              key="main"
              size="sm"
              variant={button.variant}
              className={LINE_BUTTON}
              iconTrailing={<ChevronRightIcon />}
              data-next-step-open=""
              onClick={() => onOpen(button.node)}
            >
              {button.label}
            </Button>
          ) : (
            // One button in one place: stop, go and the next step, so focus stays through all three.
            <Button
              key="main"
              size="sm"
              variant={button.variant}
              className={LINE_BUTTON}
              loading={button.loading}
              iconLeading={button.act === "stop" ? <StopIcon /> : undefined}
              iconTrailing={button.act === "open" ? <ChevronRightIcon /> : undefined}
              data-run-action={button.act}
              onClick={() =>
                press(() => {
                  if (button.act === "open") {
                    if (button.node !== undefined) onOpen(button.node);
                  } else if (button.act === "stop") onStop();
                  else onGo();
                })
              }
            >
              {button.label}
            </Button>
          )}
        </KeepsFocus>
      )}
    </Card>
  );
}

export interface SecondSaid {
  tone: "danger" | "warning" | "offer";
  strong: string;
  quiet: string | null;
  button: { label: string; loading: boolean; onPress: () => void; offer?: boolean } | null;
}

export interface SecondLineProps {
  view: BusinessView;
  held?: RunHeld | undefined;
  openNode?: string | undefined;
  /** No offer, as with a node open (ORV-385 D5). */
  runOnly?: boolean | undefined;
  /** Why a press was not taken, with the step it was for (D23). */
  failure?: { step: RunStepId; line: string } | undefined;
  /** The first line says what did not get through. */
  said: LineSaid | null;
  /** The step a press is under way for: its button loads. */
  busy?: RunStepId | null | undefined;
  /** Absent, no button to try a step again. */
  onRetry?: ((step: RunStepId) => void) | undefined;
  onOffer: () => void;
}

/**
 * The second line, one at most, the first that holds: a step that failed, a press that was not
 * taken, the offer on an older board with its cost.
 */
export function useSecondLine({
  view,
  held,
  openNode,
  runOnly,
  failure,
  said,
  busy = null,
  onRetry,
  onOffer,
}: SecondLineProps): SecondSaid | null {
  const m = useMessages();
  const locale = useLocale();
  const run = view.run;
  const words = m.business.run;
  const mayRetry = useMayRetry(run?.steps.map((s) => s.retryAt) ?? []);
  if (run === undefined || held === undefined) return null;
  const openStep = openNode === undefined ? undefined : stepOfNode(openNode);
  // Left out only where the open slot says it, and where the first line says what did not get through.
  const halted =
    said?.kind === "offline" || said?.kind === "refused" || said?.kind === "notStopped";
  const slotSays = openNode !== undefined && slotSaysFailure(view, openNode) ? openStep : undefined;
  const failed = halted ? undefined : failedSteps(view).find((s) => s.id !== slotSays);
  if (failed !== undefined) {
    const reason = failed.reason ?? "failed";
    const due = reason === "ai-spend-cap" && mayRetry(reason, failed.retryAt);
    const seen = due ? "failed" : reason;
    const label = retryLabel(m, locale, failed.id);
    const refused = failure?.step === failed.id ? failure.line : undefined;
    return {
      tone: seen === "ai-failed" || seen === "failed" ? "danger" : "warning",
      strong: failureTitle(m, locale, view, failed.id),
      quiet:
        refused ??
        (failed.held
          ? m.business.mark.before
          : failureReason(m, locale, seen, due ? null : failed.retryAt)),
      button:
        failed.held || label === null || !mayRetry(reason, failed.retryAt) || onRetry === undefined
          ? null
          : { label, loading: busy === failed.id, onPress: () => onRetry(failed.id) },
    };
  }
  if (failure !== undefined && failure.step !== openStep)
    return { tone: "danger", strong: failure.line, quiet: null, button: null };
  if (openNode !== undefined || runOnly || run.offer === null) return null;
  if (run.state === "on" || run.state === "stopped") return null;
  const cost = fill(words.offerCost, { amount: formatUsd(run.offer.cents / 100, locale) });
  const press = { label: words.offer, loading: held.pending === "go", onPress: onOffer };
  const lost = held.halted !== null && !halted && said?.kind !== "done";
  return {
    tone: lost ? "danger" : "offer",
    strong: lost ? (held.halted === "refused" ? words.refused : words.offline) : words.offerTitle,
    quiet: lost
      ? held.halted === "refused"
        ? words.refusedLine
        : words.offlineLine
      : run.offer.steps.includes("logo")
        ? `${words.offerPictures} ${cost}`
        : cost,
    button: { ...press, offer: true },
  };
}

/** A card of the second line: a failure's or the offer's. */
function SecondCard({
  said,
  onFocusLost,
}: {
  said: SecondSaid;
  onFocusLost: (() => void) | undefined;
}) {
  return (
    <KeepsFocus onFocusLost={onFocusLost}>
      <Card
        variant="float"
        shape="bar"
        className={LINE_CARD}
        {...(said.button?.offer ? { "data-run-offer": "" } : { "data-run-second": "" })}
      >
        {said.tone === "offer" ? null : (
          <span
            className={
              said.tone === "danger"
                ? "ms-2 flex shrink-0 text-feedback-danger-fg"
                : "ms-2 flex shrink-0 text-feedback-warning-fg"
            }
            data-run-failed={said.tone}
          >
            <WarningIcon className="size-4" />
          </span>
        )}
        <div className={WORDS}>
          <p
            className="min-w-0 text-label-md text-balance"
            data-line-words=""
            {...(said.tone === "offer" ? {} : { "data-line-title": "" })}
          >
            <Phrases text={said.strong} />
          </p>
          {said.quiet === null ? null : (
            <p className={QUIET}>
              <Phrases text={said.quiet} />
            </p>
          )}
        </div>
        {said.button === null ? null : (
          <Button
            size="sm"
            variant="secondary"
            className={LINE_BUTTON}
            loading={said.button.loading}
            onClick={said.button.onPress}
          >
            {said.button.label}
          </Button>
        )}
      </Card>
    </KeepsFocus>
  );
}

interface SecondPlaceProps {
  said: SecondSaid | null;
  onFocusLost?: (() => void) | undefined;
}

/**
 * The place of a failure, over the first line. Its box stays on the page when it is empty, so what
 * arrives in it is spoken. An offer is not a failure and is not drawn here.
 */
export function SecondLine({ said, onFocusLost }: SecondPlaceProps) {
  return (
    <div role="alert" className="contents">
      {said === null || said.tone === "offer" ? null : (
        <SecondCard said={said} onFocusLost={onFocusLost} />
      )}
    </div>
  );
}

/** The place of the offer, under the first line: plain content, so its cost interrupts nobody. */
export function OfferLine({ said, onFocusLost }: SecondPlaceProps) {
  return said?.tone !== "offer" ? null : <SecondCard said={said} onFocusLost={onFocusLost} />;
}
