"use client";

import {
  type BusinessView,
  RUN_STEPS,
  type RunStepId,
  type RunStepView,
} from "@orivilo/intent-engine";
import { type ReactNode, useId, useLayoutEffect, useRef } from "react";
import { Alert, Button, Card, CardTitle, Spinner } from "../components/index";
import { ChevronRightIcon, StopIcon, WarningIcon } from "../components/icons";
import { formatUsd } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";
import { FIELD_NOTE, listOfNodes, nodeTitle } from "./business-text";
import { Phrases } from "./color-view";
import type { DraftedNextStep, PathNodeId } from "./next-step";
import { failureReason, type RunHeld, standingOf, stepsUnderWay, useMayRetry } from "./node-mark";

/**
 * What the board says of the run (ORV-374, ORV-368 design sections 5 and 8): the region that takes
 * the place of the next step, the alerts under it, the floating line shown while a step is open
 * beside the board, and the offer on an old board. Where each stands is the board's.
 */

export type RunLineState = { filled: number; total: number } &
  /** `offline`: no answer from the server. `refused`: it answered no. */
  (
    | { kind: "on" | "stopping" | "stopped" | "offline" | "refused" }
    /** The run ended with nothing agreed; `node` is where the person starts. */
    | { kind: "done" | "part"; node: PathNodeId }
  );

/** The state of the run's table, or null where the board shows today's next step. */
export function runLineOf(
  view: BusinessView,
  step: DraftedNextStep,
  held: RunHeld,
): RunLineState | null {
  const run = view.run;
  if (run === undefined || run.state === "none") return null;
  const at = { filled: run.filled, total: run.total };
  const running = run.steps.some((s) => s.state === "running");
  const left =
    running ||
    run.steps.some(
      (s) =>
        s.state === "ready" ||
        // With no "value" answer no positioning can come, however long it waits.
        (s.state === "waiting" && !(s.id === "positioning" && view.positioning.needsValue)),
    );
  const ended = (): RunLineState | null => {
    const settled = [view.positioning, ...view.foundation].some((n) => n.standing.is === "person");
    if (settled || step.kind !== "next") return null;
    const whole = run.steps.every((s) => s.state === "filled");
    return { ...at, kind: whole ? "done" : "part", node: step.node };
  };
  if (run.state === "ended") return ended();
  if (held.halted === "unreachable") return { ...at, kind: "offline" };
  if (held.halted === "refused") return { ...at, kind: "refused" };
  if (held.pending === "stop" || run.state === "stopped") {
    if (running) return { ...at, kind: "stopping" };
    return left ? { ...at, kind: "stopped" } : ended();
  }
  return { ...at, kind: "on" };
}

/** The titles of the step's nodes that the person has not settled, as one line. */
function nodesOf(m: Messages, locale: Locale, view: BusinessView, step: RunStepId): string {
  return listOfNodes(
    m,
    locale,
    RUN_STEPS[step].fills.filter((id) => standingOf(view, id)?.is !== "person"),
  );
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

/** An alert for each step that could not make its nodes, with the button that tries it again. */
export function RunFailures({
  view,
  onRetry,
  busy = null,
}: {
  view: BusinessView;
  /** Absent, no button. */
  onRetry?: ((step: RunStepId) => void) | undefined;
  busy?: RunStepId | null | undefined;
}) {
  const m = useMessages();
  const locale = useLocale();
  const failed = view.run?.steps.filter((s) => s.state === "failed") ?? [];
  const mayRetry = useMayRetry(failed.map((s) => s.retryAt));
  return failed.map((step) => (
    <Alert
      key={step.id}
      variant={step.reason === "ai-failed" || step.reason === "failed" ? "danger" : "warning"}
      live="off"
      title={<Phrases text={failureTitle(m, locale, view, step)} />}
      description={
        <Phrases text={failureReason(m, locale, step.reason ?? "failed", step.retryAt)} />
      }
      action={
        !mayRetry(step.reason ?? "failed", step.retryAt) || onRetry === undefined ? undefined : (
          <Button size="sm" loading={busy === step.id} onClick={() => onRetry(step.id)}>
            {m.business.run.retry}
          </Button>
        )
      }
    />
  ));
}

function failureTitle(m: Messages, locale: Locale, view: BusinessView, step: RunStepView): string {
  return step.id === "logo"
    ? m.business.run.notDrawn
    : fill(m.business.run.notDrafted, { nodes: nodesOf(m, locale, view, step.id) });
}

export interface RunRegionProps {
  view: BusinessView;
  /** The rules' next step (`nextStepOf` with `drafts`), for the button that opens it. */
  step: DraftedNextStep;
  held: RunHeld;
  onStop: () => void;
  onGo: () => void;
  onOpen: (node: PathNodeId) => void;
  onRetry?: ((step: RunStepId) => void) | undefined;
  /** The region left the page while it had focus. */
  onFocusLost?: (() => void) | undefined;
}

/** The region of the next step while the run has the say; nothing when it has none. */
export function RunRegion(props: RunRegionProps) {
  const state = runLineOf(props.view, props.step, props.held);
  if (state === null) return null;
  return (
    <KeepsFocus onFocusLost={props.onFocusLost}>
      <Region {...props} state={state} />
    </KeepsFocus>
  );
}

function Region({
  view,
  step,
  held,
  onStop,
  onGo,
  onOpen,
  onRetry,
  state,
}: RunRegionProps & { state: RunLineState }) {
  const m = useMessages();
  const locale = useLocale();
  const id = useId();
  const words = m.business.run;
  const counts = { filled: String(state.filled), total: String(state.total) };
  const count = fill(words.count, counts);
  const plane: { eyebrow: string | null; headline: string; line: string | null } =
    state.kind === "done" || state.kind === "part"
      ? {
          eyebrow: null,
          headline: state.kind === "done" ? words.doneTitle : fill(words.partTitle, counts),
          line: fill(words.doneLine, { node: nodeTitle(m, state.node) }),
        }
      : state.kind === "on"
        ? { eyebrow: words.title, headline: count, line: makingLine(m, locale, view, held) }
        : state.kind === "stopping"
          ? { eyebrow: words.stopping, headline: count, line: words.stoppingLine }
          : state.kind === "stopped"
            ? { eyebrow: words.stopped, headline: count, line: words.kept }
            : // Halted: nobody pressed stop, and the alert under the buttons says why.
              {
                eyebrow: state.kind === "refused" ? words.refused : words.offline,
                headline: count,
                line: null,
              };

  const handedOver = state.kind === "done" || state.kind === "part";
  const open = step.kind !== "next" ? null : step.node;
  const openWords = open === null ? "" : fill(m.business.next.open, { node: nodeTitle(m, open) });
  // N12's line under the button: why the step is on another node than the one it concerns.
  const reason =
    step.kind === "next" && step.reason !== undefined ? m.business.color.needsPersonality : null;
  const press = useSettledPress(handedOver ? "open" : state.kind === "on" ? "stop" : "go");
  return (
    <section
      data-run-region={state.kind}
      aria-labelledby={id}
      className="flex min-w-0 flex-col gap-4"
    >
      <Card variant="emphasis">
        <div id={id} role="status" className="flex min-w-0 flex-col gap-1">
          {plane.eyebrow === null ? null : <p className="text-label-md">{plane.eyebrow}</p>}
          <p className="text-heading-md text-balance">
            <Phrases text={plane.headline} />
          </p>
          {plane.line === null ? null : (
            // While the run has the say the sentence keeps two lines, so the button never moves.
            <p className={`text-body-md text-pretty${handedOver ? "" : " min-h-[2lh]"}`}>
              <Phrases text={plane.line} />
            </p>
          )}
        </div>
      </Card>
      <div className="flex flex-col gap-2">
        {/* One button in one place: stop, go and the next step, so focus stays through all three. */}
        <Button
          key="main"
          size="lg"
          className="w-full"
          variant={state.kind === "on" ? "secondary" : "primary"}
          loading={held.pending === "go" && !handedOver}
          iconLeading={state.kind === "on" ? <StopIcon /> : undefined}
          iconTrailing={handedOver ? <ChevronRightIcon /> : undefined}
          data-run-action={handedOver ? "open" : state.kind === "on" ? "stop" : "go"}
          onClick={() =>
            press(() => {
              if (handedOver) onOpen(state.node);
              else if (state.kind === "on") onStop();
              else onGo();
            })
          }
        >
          {handedOver ? openWords : state.kind === "on" ? words.stop : words.go}
        </Button>
        {handedOver || state.kind === "on" || open === null ? null : (
          <Button
            size="lg"
            className="w-full"
            iconTrailing={<ChevronRightIcon />}
            onClick={() => onOpen(open)}
          >
            {openWords}
          </Button>
        )}
        {state.kind === "on" ? (
          <p className={FIELD_NOTE}>
            <Phrases text={words.note} />
          </p>
        ) : null}
        {handedOver ? (
          <>
            {reason === null ? null : <p className={FIELD_NOTE}>{reason}</p>}
            <p className="text-body-xs text-text-secondary">{m.business.next.byRule}</p>
          </>
        ) : null}
      </div>
      {held.halted !== null && (state.kind === "offline" || state.kind === "refused") ? (
        <Halted why={held.halted} />
      ) : (
        <RunFailures view={view} onRetry={onRetry} />
      )}
    </section>
  );
}

/** Why the hook gave up until a press: no answer from the server, or a refusal. */
function Halted({ why }: { why: NonNullable<RunHeld["halted"]> }) {
  const run = useMessages().business.run;
  const [title, description] =
    why === "refused" ? [run.refused, run.refusedLine] : [run.offline, run.offlineLine];
  return (
    <Alert
      variant="danger"
      live="off"
      title={<Phrases text={title} />}
      description={<Phrases text={description} />}
    />
  );
}

export interface RunLineProps extends Omit<RunRegionProps, "onOpen"> {
  /** The node of the open step: a failure its slot shows is left out of the line. */
  openNode?: string | undefined;
}

/** The one line at the board's top while the region is not on screen (design section 5). */
export function RunLine({
  view,
  step,
  held,
  openNode,
  onStop,
  onGo,
  onRetry,
  onFocusLost,
}: RunLineProps) {
  const m = useMessages();
  const locale = useLocale();
  const state = runLineOf(view, step, held);
  const words = m.business.run;
  const mayRetry = useMayRetry(view.run?.steps.map((s) => s.retryAt) ?? []);
  const press = useSettledPress(state?.kind === "on" ? "stop" : "go");
  let said: { text: string; working: boolean; failed?: boolean; button: ReactNode } | null = null;
  const go = (
    <Button size="sm" loading={held.pending === "go"} onClick={() => press(onGo)}>
      {words.go}
    </Button>
  );
  if (state !== null && state.kind !== "done" && state.kind !== "part") {
    const counts = { filled: String(state.filled), total: String(state.total) };
    said = {
      on: {
        text: fill(words.lineOn, counts),
        working: true,
        button: (
          <Button size="sm" onClick={() => press(onStop)}>
            {words.stop}
          </Button>
        ),
      },
      stopping: { text: words.stopping, working: true, button: go },
      stopped: { text: fill(words.lineStopped, counts), working: false, button: go },
      offline: { text: words.offline, working: false, button: go },
      refused: { text: words.refused, working: false, button: go },
    }[state.kind];
  } else if (view.run !== undefined && view.run.state !== "none") {
    const failed = view.run.steps.find(
      (s) =>
        s.state === "failed" &&
        !(RUN_STEPS[s.id].fills as readonly string[]).includes(openNode ?? ""),
    );
    if (failed !== undefined) {
      said = {
        text: failureTitle(m, locale, view, failed),
        working: false,
        failed: true,
        button:
          !mayRetry(failed.reason ?? "failed", failed.retryAt) || onRetry === undefined ? null : (
            <Button size="sm" onClick={() => onRetry(failed.id)}>
              {words.retry}
            </Button>
          ),
      };
    }
  }
  if (said === null) return null;
  return (
    <KeepsFocus onFocusLost={onFocusLost}>
      {/* `!`: the card recipe is not in a layer, so a plain utility would lose to its padding and shadow. */}
      <Card className="w-max max-w-full p-2! shadow-overlay!" data-run-float="">
        <div className="flex min-w-0 items-center gap-2 ps-2">
          {said.working ? <Spinner decorative /> : null}
          {said.failed ? (
            <span className="contents text-feedback-danger-fg" data-run-failed="">
              <WarningIcon className="size-5 shrink-0" />
            </span>
          ) : null}
          <p role="status" className="min-w-0 text-body-sm">
            {said.text}
          </p>
          {said.button}
        </div>
      </Card>
    </KeepsFocus>
  );
}

/** The offer on a board saved before the run (design section 8): the next step keeps the primary. */
export function RunOffer({
  view,
  held,
  onGo,
}: {
  view: BusinessView;
  held: RunHeld;
  onGo: () => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const run = view.run;
  if (run === undefined || run.offer === null) return null;
  if (run.state === "on" || run.state === "stopped") return null;
  const words = m.business.run;
  const cost = fill(words.offerCost, { amount: formatUsd(run.offer.cents / 100, locale) });
  const text = run.offer.steps.includes("logo") ? `${words.offerPictures} ${cost}` : cost;
  return (
    <div className="flex min-w-0 flex-col gap-4" data-run-offer="">
      <Card>
        {/* An `h2`: the offer stands right under the page's own heading. */}
        <CardTitle as="h2">{words.offerTitle}</CardTitle>
        <p className={FIELD_NOTE}>
          <Phrases text={text} />
        </p>
        <Button className="self-start" loading={held.pending === "go"} onClick={onGo}>
          {words.offer}
        </Button>
      </Card>
      {held.halted === null ? null : <Halted why={held.halted} />}
    </div>
  );
}
