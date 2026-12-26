"use client";

import type {
  AxisValue,
  BusinessView,
  EntryRequest,
  PersonalityAxis,
  RunStepId,
} from "@orivilo/intent-engine";
import { useNodesInitialized, useReactFlow, useStore, useStoreApi } from "@xyflow/react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Alert,
  type BoardNode,
  Button,
  CanvasBoard,
  CanvasControls,
  Card,
  Dialog,
  DialogContent,
  type Graph,
  PageHeader,
  Panel,
  Row,
  RowList,
} from "../components/index";
import {
  CheckIcon,
  ChevronRightIcon,
  FillEmptyIcon,
  MinusIcon,
  RadioDotIcon,
} from "../components/icons";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { fill } from "../i18n/messages/index";
import { BusinessAccessNotice, type BusinessAccess } from "./business-access";
import { boardGraphOf, BUSINESS_STAGES } from "./business-graph";
import {
  BusinessNodeView,
  type PositioningControls,
  type PositioningEditor,
} from "./business-node-view";
import { BoardFollows, type StepAim } from "./board-follows";
import {
  FIELD_NOTE,
  fieldLabel,
  formatSavedAt,
  foundationFieldLabel,
  logoTypeWord,
  nextActionLine,
  nextPlaneLines,
  nodeStateLine,
  nodeTitle,
  railWord,
  readReasonLine,
} from "./business-text";
import { Phrases, Strip } from "./color-view";
import {
  type FoundationControls,
  type FoundationEditor,
  FoundationNodeView,
} from "./foundation-view";
import { findView, useDockCover, useFontCount } from "./frame-view";
import { editorDone, savedAnswerOf } from "./foundation-parts";
import { DraftImage, LOGO_IDLE, type LogoMarkControls } from "./logo-mark-view";
import {
  type DraftedNextStep,
  type FrameGraph,
  frameIdsOf,
  nextStepOf,
  outOfDateOf,
  PATH_NODES,
  type PathNodeId,
  type PathState,
  pathStateOf,
  STAGE_NAME_BAND,
  STAGE_PAD,
  WHOLE_NARROW_BELOW,
} from "./next-step";
import { useOnePress } from "./one-press";
import {
  draftReplacesValue,
  nextTileReplacesDraft,
  NodeDraft,
  NodeFirstLine,
  nodeMarkOf,
  NodeSlot,
  railMarkOf,
  type RunHeld,
  type SlotPress,
  standingOf,
  stepOfNode,
  useMayRetry,
} from "./node-mark";
import { heldForMarks, RunFrame, runPhaseOf } from "./run-frame";
import { RunFailures, RunLine, runLineOf, RunOffer, RunRegion } from "./run-line";
import {
  revealFailure,
  standsInView,
  revealSubject,
  SIDE_FROM,
  StepBody,
  StepFoot,
  StepSide,
} from "./step-panel";
import { TrueHandles } from "./true-handles";

/**
 * The project board screen, slice 2 (ORV-281 design sections 6.1 and 6.3, ORV-282): the project
 * name, what the page holds, when it was saved, then the five business nodes on a read-only present
 * board. A node at rest is a card with its state and the names of its fields, never an answer: each
 * answer must carry its label, which belongs in the view. Opening a node (click, Enter or Space)
 * shows that node's step (ORV-367): beside the board from a 976 px content box, and under it in a
 * viewer dialog. The opened node is the selected one. It takes a `BusinessView`, which holds keys and values
 * and no resolved text, so a language switch redraws it with no second load. Slice 3 (ORV-283): when
 * the saved record has no model reading, an info Alert under the header says AI did not read and
 * why, and the viewer's view carries the readings or the same line. Slice 4 (ORV-285): the Positioning
 * node shows the state of its gate on the card and holds the controls to draft options, pick or edit one,
 * write one's own statement or skip in its view. The text of each open editor is held here by node,
 * so it stays while the person moves between steps, and a logo round keeps running. It knows no route and no action: the page's wrapper gives it `positioning`. ORV-291: the
 * foundation nodes of the view follow the business nodes on the same board; a card shows its state
 * line and the names of its fields, never an answer, and opening it shows `FoundationNodeView`.
 * ORV-346: beside the board the screen says the one thing to do next (`nextStepOf`, fixed rules, no
 * model), with one control that opens that node's view and puts focus on the view's action
 * (`data-next-action`), and, from 56 rem, the path of nine steps. Pressing the control only opens a
 * view: nothing is saved, drafted or drawn.
 */
export interface BusinessBoardScreenProps {
  access: BusinessAccess;
  /** Where the sign-in link goes on a signed-out screen. */
  signInHref: string;
  /** Where the project list is. */
  listHref: string;
  /** The project's brand guidebook (ORV-302). Absent, the header has no link to it. */
  guidebookHref?: string | undefined;
  /** The saved project. Required when `access` is `ready`, ignored otherwise. */
  view?: BusinessView | undefined;
  /**
   * The Positioning gate's decision: the request that is running, what the server refused or failed
   * with, and what to call. Absent, the view shows the statement and its labels with no control.
   */
  positioning?:
    Omit<PositioningControls, "editor" | "onEditor" | "chosen" | "onChosen"> | undefined;
  /** The foundation nodes' entries, as `positioning` is for the gate. Absent, their views show no control. */
  foundation?: BoardFoundationControls | undefined;
  /** The Logo mark node's draw and pick and the image paths of its drafts (ORV-341). Absent, it shows no control. */
  logo?: LogoMarkControls | undefined;
  /**
   * The run after the form (ORV-374): what drives it holds back, and what to call. Absent, the board
   * shows the next step and no run line, offer or button of the run.
   */
  run?: BoardRunControls | undefined;
}

/** What the board's buttons of the run call. */
export interface BoardRunControls {
  held: RunHeld;
  /** The server did not take the person's stop: the run is still on (ORV-374 D21). */
  stopLost?: boolean | undefined;
  /** The act that did not get through, which the main button repeats; `retry` only asks (D19). */
  again?: "retry" | "go" | "stop" | null | undefined;
  /** The `retry` press is waiting for its answer. */
  looking?: boolean | undefined;
  /** The step the person's own press is being sent for. */
  busy?: RunStepId | null | undefined;
  /** Why the person's own press was not taken, in words. */
  failure?: { step: RunStepId; line: string } | undefined;
  onStop: () => void;
  onGo: () => void;
  /** The offer's press, with the steps whose cost it showed. */
  onOffer: (steps: RunStepId[]) => void;
  /** Draft again, draw again or try again, asked by the person. */
  onStep: (step: RunStepId) => void;
  /** A step closed: the refusal of a press for it is over, and no other one is (D23). */
  onClosed?: ((step: RunStepId | undefined) => void) | undefined;
}

const NOTHING_HELD: RunHeld = { halted: null, pending: null };

/** A step of the foundation: the node whose view is on screen, which an entry is asked from. */
export type FoundationId = BusinessView["foundation"][number]["id"];

/** The foundation entries of the whole board: one request at a time, an outcome kept per node. */
export interface BoardFoundationControls {
  pending: FoundationControls["pending"];
  /** What the last entry asked from each step got back, when it was not saved. */
  outcomes?:
    Partial<Record<FoundationId, Pick<FoundationControls, "problems" | "failure">>> | undefined;
  /** Asks for the brand draft from a step (ORV-362). Absent, no Draft button is drawn. */
  onDraft?: ((from: FoundationId) => void) | undefined;
  /** `from` is the step that asked: the Colour step also enters the competitors' colours. */
  onEnter: (entry: Parameters<FoundationControls["onEnter"]>[0], from: FoundationId) => void;
  /** A node's editor was cancelled, or, with no node, the step closed: drop the outcome or all. */
  onDismiss?: ((node?: FoundationId) => void) | undefined;
}

type FoundationEditors = Partial<Record<FoundationId, NonNullable<FoundationEditor>>>;

/**
 * The editors of the steps that are off screen and were saved since `before`: a view clears its own
 * editor only while it is drawn (design 5).
 */
function savedOffScreen(
  before: BusinessView,
  view: BusinessView,
  editors: FoundationEditors,
  shown: string | undefined,
  outcomes: NonNullable<BusinessBoardScreenProps["foundation"]>["outcomes"],
): FoundationId[] {
  return view.foundation.flatMap((node) => {
    const editor = editors[node.id];
    if (editor === undefined || node.id === shown) return [];
    if (
      (editor.node === "identity-frame" || editor.node === "name" || editor.node === "core-idea") &&
      editorDone(editor, savedAnswerOf(node), outcomes?.[node.id]?.failure !== undefined)
    )
      return [node.id];
    if (node.id === "color" && editor.node === "color") {
      if (editor.part === "own") return node.controls.includes("giveOwn") ? [] : [node.id];
      const was = before.foundation.find((n) => n.id === "color");
      const changed =
        JSON.stringify(was?.id === "color" && was.lineup) !== JSON.stringify(node.lineup);
      const offered = node.controls.includes("give") || node.controls.includes("change");
      return changed || !offered ? [node.id] : [];
    }
    return [];
  });
}

const without = (editors: FoundationEditors, ids: readonly FoundationId[]): FoundationEditors =>
  Object.fromEntries(Object.entries(editors).filter(([id]) => !ids.includes(id as FoundationId)));

/**
 * A graph built again, with each card's measured size carried over: a card with no size is hidden
 * until the board measures it, and a hidden card drops the focus it holds (ORV-373).
 */
function withSizesOf(was: Graph, next: Graph): Graph {
  const sizes = new Map(was.nodes.map((n) => [n.id, n.measured]));
  return {
    ...next,
    nodes: next.nodes.map((n) => {
      const measured = sizes.get(n.id);
      return measured === undefined ? n : { ...n, measured };
    }),
  };
}

/** The line under a step's title where there is a gate on it. */
function gateLineOf(
  m: ReturnType<typeof useMessages>,
  node: BusinessView["nodes"][number] | undefined,
  foundation: BusinessView["foundation"][number] | undefined,
): string | undefined {
  if (node?.gatePassed) return m.business.positioning.gatePassed;
  if (node?.gate) return m.business.state.gate;
  if (foundation?.id !== "core-idea") return undefined;
  return foundation.gatePassed ? m.business.coreIdea.gatePassed : m.business.state.gate;
}

/** The person's out of date answer as it is, to be stored again (D29); null where there is none. */
function sameAnswerOf(node: BusinessView["foundation"][number]) {
  if (node.standing.is !== "changed" || node.standing.by !== "person") return null;
  if (node.id === "identity-frame" && node.axes !== null) {
    const axes = Object.fromEntries(node.axes.map((a) => [a.axis, a.value])) as Record<
      PersonalityAxis,
      AxisValue
    >;
    return {
      node: node.id,
      kind: "given",
      payload: {
        axes,
        ...(node.person === null ? {} : { person: node.person }),
        ...(node.never === null ? {} : { never: node.never }),
      },
    } satisfies EntryRequest;
  }
  if (node.id === "core-idea" && node.statement !== null) {
    return {
      node: node.id,
      kind: "written",
      payload: {
        statement: node.statement.text,
        ...(node.remember === null ? {} : { remember: node.remember }),
      },
    } satisfies EntryRequest;
  }
  return null;
}

export function BusinessBoardScreen(props: BusinessBoardScreenProps) {
  const m = useMessages();
  if (props.access !== "ready") {
    return (
      <div className="@container mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-6 p-6 wrap-anywhere">
        <PageHeader title={m.business.list.heading} />
        <BusinessAccessNotice access={props.access} signInHref={props.signInHref} />
      </div>
    );
  }
  if (props.view === undefined) throw new Error("BusinessBoardScreen: access ready needs a view");
  return (
    <ReadyBoard
      view={props.view}
      listHref={props.listHref}
      guidebookHref={props.guidebookHref}
      positioning={props.positioning}
      foundation={props.foundation}
      logo={props.logo}
      run={props.run}
    />
  );
}

function ReadyBoard({
  view,
  listHref,
  guidebookHref,
  positioning,
  foundation,
  logo,
  run,
}: {
  view: BusinessView;
  listHref: string;
  guidebookHref: string | undefined;
  positioning: BusinessBoardScreenProps["positioning"];
  foundation: BusinessBoardScreenProps["foundation"];
  logo: BusinessBoardScreenProps["logo"];
  run: BusinessBoardScreenProps["run"];
}) {
  const m = useMessages();
  const locale = useLocale();
  // What the hook holds back, as the run's own parts read it; the marks read `heldNow`.
  const said: RunHeld = {
    ...(run?.held ?? NOTHING_HELD),
    stopLost: run?.stopLost ?? run?.held.stopLost,
    again: run?.again ?? run?.held.again,
    looking: run?.looking ?? run?.held.looking,
  };
  const heldNow = heldForMarks(run?.held ?? NOTHING_HELD, said.stopLost);
  // How each of the nine stands, as one string: a read with the same answers changes nothing here.
  const marksKey = PATH_NODES.map((id) => {
    const mark = nodeMarkOf(view, id, heldNow);
    return `${id}=${mark.kind === "draft" ? `draft:${mark.by}` : mark.kind}`;
  }).join();
  const marks = useMemo(
    () =>
      Object.fromEntries(marksKey.split(",").map((pair) => pair.split("=") as [string, string])),
    [marksKey],
  );
  const making = useMemo(
    () => new Set(Object.keys(marks).filter((id) => marks[id] === "making")),
    [marks],
  );
  const built = useMemo(() => boardGraphOf(view, m, making), [view, m, making]);
  // The board writes selection and size back; the graph it was built from wins again when the view
  // or the language changes.
  const [held, setHeld] = useState<{ source: Graph; graph: Graph }>({
    source: built,
    graph: built,
  });
  const graph = useMemo(
    () => (held.source === built ? held.graph : withSizesOf(held.graph, built)),
    [held, built],
  );
  // The step on screen: which node, and whether it was opened from its card or from the list.
  const [open, setOpen] = useState<StepAim | null>(null);
  const openId = open?.id;
  const step = useMemo(() => nextStepOf(view, { drafts: true }), [view]);
  // With every step settled and some out of date, the guidebook is not yet the next thing (design 5).
  const allDone = step.kind === "done" && outOfDateOf(view).length === 0;
  // While the run works there is no next step anywhere: the run speaks in its place.
  const line = run === undefined ? null : runLineOf(view, step, said);
  const quiet =
    line !== null &&
    (line.kind === "on" ||
      line.kind === "stopping" ||
      line.kind === "notStopped" ||
      line.kind === "asked");
  // Once the run has had the say on this page, its last frame stays (design 4). A step the person
  // asked for moves nothing.
  const [runPhase, setRunPhase] = useState<RunStepId | null>(null);
  const phaseNow = line === null || line.kind === "asked" ? null : runPhaseOf(view, heldNow);
  // Whether a new press of a step could work (D31, D32).
  const mayRetry = useMayRetry(view.run?.steps.map((s) => s.retryAt) ?? []);
  const stepRecord = (id: RunStepId | undefined) =>
    run === undefined ? undefined : view.run?.steps.find((s) => s.id === id);
  const cannot = (id: RunStepId | undefined) => {
    const rec = stepRecord(id);
    if (rec === undefined) return false;
    if (rec.reason !== null && !mayRetry(rec.reason, rec.retryAt)) return true;
    return rec.state === "failed" && rec.held;
  };
  // While a step has failed its slot holds the one AI button, and where no try can work the step
  // holds none (D33).
  const noBodyAi = (id: RunStepId | undefined) => stepRecord(id)?.state === "failed" || cannot(id);
  // The next step names no act the step does not hold.
  const nextWords =
    step.kind !== "next" || !cannot(stepOfNode(step.node))
      ? undefined
      : step.node === "positioning"
        ? m.business.positioning.writeOwn
        : step.node === "logo-mark"
          ? m.business.mark.look
          : undefined;
  /** The slot's button that was pressed: it stays until its step ends (D36). */
  const [slotPress, setSlotPress] = useState<(SlotPress & { id: string }) | null>(null);
  if (
    slotPress !== null &&
    run?.busy !== slotPress.step &&
    stepRecord(slotPress.step)?.state !== "running"
  )
    setSlotPress(null);
  /** The step whose answer the slot's "keep" is saving. */
  const [kept, setKept] = useState<FoundationId | null>(null);
  if (phaseNow !== null && phaseNow !== runPhase) setRunPhase(phaseNow);
  /** The person moved the board: the run's frames leave it where it is. */
  const moved = useRef(false);
  const frameGraph = useMemo<FrameGraph>(
    () => ({
      edges: built.edges.map((edge) => [edge.source, edge.target] as const),
      stages: BUSINESS_STAGES,
    }),
    [built],
  );
  const grid = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [contentWidth, setContentWidth] = useState(0);
  useLayoutEffect(() => {
    const element = grid.current;
    if (!element) return;
    const read = () => setContentWidth(element.getBoundingClientRect().width);
    read();
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const side = contentWidth >= SIDE_FROM;
  const onePress = useOnePress();

  const [editor, setEditor] = useState<PositioningEditor>(null);
  const [chosen, setChosen] = useState<PositioningControls["chosen"]>(null);
  const [editors, setEditors] = useState<FoundationEditors>({});
  const [logoRun, setLogoRun] = useState(LOGO_IDLE);
  const [chosenIdea, setChosenIdea] = useState<FoundationControls["chosen"]>(null);
  // Whose entry is running: every other step's save button is inert, not loading.
  const [asked, setAsked] = useState<FoundationId | null>(null);
  const opened = view.nodes.find((n) => n.id === openId);
  const openedFoundation = view.foundation.find((n) => n.id === openId);
  const openedId = (opened ?? openedFoundation)?.id;

  // A save that landed for a step off screen leaves no editor behind.
  const [seenView, setSeenView] = useState(view);
  if (seenView !== view) {
    setSeenView(view);
    const saved = savedOffScreen(seenView, view, editors, openedId, foundation?.outcomes);
    if (saved.length > 0) setEditors(without(editors, saved));
    const gate = view.positioning.gate;
    if (openedId !== "positioning" && (gate === "given" || gate === "confirmed")) setEditor(null);
  }
  const unsaved = (id: string) =>
    id !== openedId &&
    (id === "positioning" ? editor !== null : editors[id as FoundationId] !== undefined);

  // The graph is rebuilt by every save, so the selection is worked out from the open node.
  const selected = useMemo(
    () =>
      openId === undefined
        ? graph
        : {
            ...graph,
            nodes: graph.nodes.map((n) =>
              (n.selected ?? false) === (n.id === openId) ? n : { ...n, selected: n.id === openId },
            ),
          },
    [graph, openId],
  );

  const [framing, setFraming] = useState(true);
  const openStep = (from: StepAim["from"]) => (id: string) => {
    setFraming(false);
    setOpen((now) => ({ id, from, seq: (now?.seq ?? 0) + 1 }));
  };
  // Closing drops the last failure lines; typed text stays.
  const returnTo = useRef<string | null>(null);
  const close = () => {
    returnTo.current = openId ?? null;
    setOpen(null);
    setSlotPress(null);
    setKept(null);
    run?.onClosed?.(openId === undefined ? undefined : stepOfNode(openId));
    positioning?.onDismiss?.();
    foundation?.onDismiss?.();
    setLogoRun((run) => ({ ...run, answer: null, pickFailed: null }));
  };
  // Back to the card of the step that was shown.
  const focusCard = () => {
    const id = returnTo.current;
    returnTo.current = null;
    const card = board.current?.querySelector<HTMLElement>(`.react-flow__node[data-id="${id}"]`);
    if (!card) return;
    card.focus({ preventScroll: true });
    const box = card.getBoundingClientRect();
    if (box.bottom < 0 || box.top > window.innerHeight) card.scrollIntoView({ block: "nearest" });
  };
  // Opened from a card, arrow keys read the step, so focus goes to its scroll region; from the list
  // or the next step it goes to the step's action, with what that acts on in view. A line of failure
  // left in the step is read first, one inside a drafted option takes the focus to its button, and
  // the focus is then never left on a control out of view, where Enter or Space would press it.
  const focusStep = () => {
    if (open === null) return;
    const region = shell.current?.querySelector<HTMLElement>('[role="region"]');
    const failed = region?.querySelector("[data-step-failure]");
    const answered = failed?.closest("[data-next-subject]")
      ? failed.parentElement?.previousElementSibling?.querySelector<HTMLElement>("button")
      : null;
    const action =
      open.from === "list"
        ? (answered ??
          shell.current?.querySelector<HTMLElement>("[data-next-action]") ??
          shell.current?.querySelector<HTMLElement>("[data-slot-action]"))
        : null;
    const subject = action?.closest("[data-next-subject]");
    (action ?? region)?.focus({ preventScroll: Boolean(subject || failed) });
    if (!region) return;
    if (failed) revealFailure(region, failed);
    else if (subject) revealSubject(region, subject);
    if (failed && action && !standsInView(region, action)) region.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (open === null) {
      // The dialog puts focus back itself, after it has let go of it.
      if (side) focusCard();
      return;
    }
    if (!side) {
      focusStep();
      return;
    }
    // The column draws at its first width and takes its own before the next frame: focus and the
    // scroll wait for it, or they end in the wrong place.
    const frame = requestAnimationFrame(focusStep);
    return () => cancelAnimationFrame(frame);
    // The step and its container: a window that crosses the width keeps the step and its focus.
  }, [open?.seq, open === null, side]);

  // Escape closes the step from the panel, the board and the page's body, unless an input method is
  // composing or something above them used the key. It is heard before the board's own handlers.
  const onEscape = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    if (event.isComposing || event.keyCode === 229) return;
    const target = event.target as Element;
    if (target !== document.body && !grid.current?.contains(target)) return;
    if (target.closest('[role="menu"],[role="listbox"],[role="dialog"]:not([data-step-panel])'))
      return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };
  const escape = useRef(onEscape);
  useEffect(() => {
    escape.current = onEscape;
  });
  const beside = side && openId !== undefined;
  useEffect(() => {
    if (!beside) return;
    const listen = (event: KeyboardEvent) => escape.current(event);
    document.addEventListener("keydown", listen, true);
    return () => document.removeEventListener("keydown", listen, true);
  }, [beside]);

  // A button of the run left with focus in it: to the step's text, or to the button of the region
  // that stands in its place.
  const handOver = () =>
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (active !== document.body && !active?.matches('[role="dialog"]')) return;
      const region = shell.current?.querySelector<HTMLElement>('[role="region"]');
      (
        region ??
        grid.current?.querySelector<HTMLElement>("[data-next-step-open], [data-run-action]")
      )?.focus();
    });
  // The open step changed under the person: a button that left takes its focus nowhere (D36).
  const openRunStep = stepRecord(openId === undefined ? undefined : stepOfNode(openId));
  const openKey =
    openId === undefined
      ? null
      : `${openId}:${nodeMarkOf(view, openId, heldNow).kind}:${openRunStep?.state}:${openRunStep?.reason}`;
  const wasKey = useRef(openKey);
  useEffect(() => {
    const was = wasKey.current;
    wasKey.current = openKey;
    if (was !== null && openKey !== null && was !== openKey && was.startsWith(`${openId}:`))
      handOver();
  }, [openKey]);

  const renderBody = (boardNode: BoardNode) => (
    <CardRest
      id={boardNode.id}
      view={view}
      step={step}
      quiet={quiet}
      held={heldNow}
      sources={logo?.sources}
      unsaved={unsaved(boardNode.id)}
      nextWords={nextWords}
    />
  );

  const saving = foundation?.pending ?? null;
  const positioningControls: PositioningControls | undefined =
    positioning === undefined
      ? undefined
      : {
          ...positioning,
          // A brand draft that runs is not this section's: its buttons are inert, none loads.
          pending: positioning.pending ?? (saving === null ? null : "saving"),
          elsewhere: positioning.pending == null && saving !== null,
          // While AI makes the options only that button waits (D27).
          making: making.has("positioning") && slotPress?.step !== "positioning",
          onDraft: noBodyAi("positioning") ? undefined : positioning.onDraft,
          editor,
          onEditor: setEditor,
          chosen,
          onChosen: setChosen,
        };
  const controlsFor = (id: FoundationId): FoundationControls | undefined => {
    if (foundation === undefined) return undefined;
    const elsewhere = saving === null ? positioning?.pending != null : asked !== id;
    return {
      pending: saving ?? (positioning?.pending != null ? "saving" : null),
      elsewhere,
      // While AI makes a node only its AI button waits, loading (D27, D36).
      making: making.has(id) && slotPress?.step !== stepOfNode(id),
      problems: foundation.outcomes?.[id]?.problems,
      // A refused "keep" is said in the slot, where it was pressed.
      failure: kept === id ? undefined : foundation.outcomes?.[id]?.failure,
      onDraft:
        foundation.onDraft === undefined || noBodyAi(stepOfNode(id))
          ? undefined
          : () => {
              if (saving !== null) return;
              setAsked(id);
              foundation.onDraft?.(id);
            },
      onEnter: (entry) => {
        if (saving !== null) return;
        setAsked(id);
        setKept(null);
        foundation.onEnter(entry, id);
      },
      onDismiss: () => foundation.onDismiss?.(id),
      editor: editors[id] ?? null,
      onEditor: (next) =>
        setEditors((all) => (next === null ? without(all, [id]) : { ...all, [id]: next })),
      chosen: chosenIdea,
      onChosen: setChosenIdea,
    };
  };

  const title = openedId === undefined ? "" : nodeTitle(m, openedId);
  const gateLine = gateLineOf(m, opened, openedFoundation);
  const pathAt = (PATH_NODES as readonly string[]).indexOf(openedId ?? "");
  const openStepId = openedId === undefined ? undefined : stepOfNode(openedId);
  // "Keep it as it is" stores the person's own words again, with what they rest on now (D29).
  const keptEntry = openedFoundation === undefined ? null : sameAnswerOf(openedFoundation);
  const keep =
    foundation === undefined || keptEntry === null || editors[keptEntry.node] !== undefined
      ? undefined
      : () => {
          if (saving !== null) return;
          setAsked(keptEntry.node);
          setKept(keptEntry.node);
          foundation.onEnter(keptEntry, keptEntry.node);
        };
  const keptFailure =
    openedFoundation !== undefined && kept === openedFoundation.id
      ? foundation?.outcomes?.[openedFoundation.id]?.failure
      : undefined;
  const slot =
    openedId === undefined || standingOf(view, openedId) === undefined ? null : (
      <NodeSlot
        view={view}
        id={openedId}
        held={{ ...heldNow, looking: said.looking }}
        onRun={
          run === undefined
            ? undefined
            : (press) => {
                setSlotPress({ ...press, id: openedId });
                run.onStep(press.step);
              }
        }
        busy={run?.busy}
        pressed={slotPress?.id === openedId ? slotPress : null}
        failure={run?.failure?.step === openStepId ? run?.failure?.line : keptFailure}
        onKeep={keep}
        keeping={kept !== null && kept === openedId && saving === "saving"}
        onLook={run?.onGo}
      />
    );
  // While the slot offers the next round, or one is being made, the logo view draws no button. A
  // round the person asked for from the view keeps its button, loading (D35, D36).
  const openMark = openedId === undefined ? null : nodeMarkOf(view, openedId, heldNow);
  const asksLogo = view.run?.asked === "logo" && slotPress?.step !== "logo";
  // With the server not reached or refusing, no button says the round is still being drawn (D19, D26).
  const drawingNow = run !== undefined && asksLogo && heldNow.halted === null;
  const slotDraws =
    run !== undefined &&
    (noBodyAi("logo") ||
      (asksLogo && heldNow.halted !== null) ||
      (!drawingNow &&
        (openMark?.kind === "making" ||
          (openMark?.kind === "changed" && openMark.again === "logo"))));
  // A run drafts on this board, so it shows more than the person's own words (D26).
  const drafted = view.run !== undefined && view.run.state !== "none";
  const body =
    openedId === undefined ? null : (
      <StepBody key={openedId} label={title}>
        {openedId === "logo-mark" && openMark?.kind === "making" ? (
          <NodeDraft view={view} id={openedId} mark={openMark} />
        ) : null}
        {opened === undefined ? null : (
          <BusinessNodeView
            node={opened}
            heading={false}
            reading={view.reading}
            positioning={view.positioning}
            controls={positioningControls}
            stateLine={slot === null}
            drafted={drafted}
          />
        )}
        {openedFoundation === undefined ? null : (
          <FoundationNodeView
            node={openedFoundation}
            heading={false}
            stateLine={false}
            slotDraws={slotDraws}
            drawingNow={drawingNow}
            logo={logo}
            logoRun={[logoRun, setLogoRun]}
            controls={controlsFor(openedFoundation.id)}
          />
        )}
      </StepBody>
    );
  const foot =
    openedId === undefined || quiet ? null : (
      <StepFoot
        step={step}
        view={view}
        shown={openedId}
        editing={
          openedId === "positioning"
            ? editor !== null
            : openedFoundation !== undefined && editors[openedFoundation.id] !== undefined
        }
        guidebookHref={guidebookHref}
        onNext={openStep("list")}
      />
    );

  return (
    <div
      className="@container mx-auto flex w-full min-w-0 flex-col gap-6 p-6 wrap-anywhere"
      {...onePress}
    >
      <PageHeader
        title={<bdi>{view.projectName}</bdi>}
        description={<Phrases text={m.business.board.lede} />}
        meta={
          // The note stands beside the date, so it takes no height from the board and the step
          // (ORV-373). Wrapped, it starts on the date's own edge.
          <span className="flex min-w-0 flex-wrap gap-x-4">
            <span className={FIELD_NOTE}>
              {fill(m.business.board.savedAt, { date: formatSavedAt(view.savedAt, locale) })}
            </span>
            {view.reading.status === "model" ? (
              <span className={FIELD_NOTE} data-ai-read="">
                {m.business.board.aiRead}
              </span>
            ) : null}
          </span>
        }
        actions={
          <>
            {guidebookHref === undefined ||
            !(step.kind === "next" || (step.kind === "done" && !allDone)) ? null : (
              <Button asChild variant="secondary">
                <a href={guidebookHref}>{m.business.board.openGuidebook}</a>
              </Button>
            )}
            <Button asChild variant="secondary">
              <a href={listHref}>{m.business.list.heading}</a>
            </Button>
          </>
        }
      />
      {view.reading.status === "rule-based" ? (
        <Alert
          variant="info"
          live="off"
          title={drafted ? m.business.label.aiUnavailableRun : m.business.label.aiUnavailable}
          description={readReasonLine(m, view.reading.reason, drafted)}
        />
      ) : null}
      <div
        ref={grid}
        data-board-row=""
        className={
          side && openedId !== undefined
            ? "flex min-w-0 gap-6"
            : "grid min-w-0 grid-cols-1 gap-4 @4xl:grid-cols-[22rem_minmax(0,1fr)] @4xl:gap-6"
        }
      >
        {side && openedId !== undefined ? (
          <StepSide
            shellRef={shell}
            titleId={titleId}
            title={title}
            gateLine={gateLine}
            stepNumber={pathAt < 0 ? undefined : pathAt + 1}
            contentWidth={contentWidth}
            onClose={close}
          >
            {slot}
            {body}
            {foot}
          </StepSide>
        ) : (
          <div className="flex min-w-0 flex-col gap-4">
            {line === null || run === undefined ? (
              <NextStepRegion
                step={step}
                view={view}
                guidebookHref={guidebookHref}
                onOpen={openStep("list")}
                nextWords={nextWords}
              />
            ) : (
              <RunRegion
                view={view}
                step={step}
                held={said}
                busy={run.busy}
                onStop={run.onStop}
                onGo={run.onGo}
                onOpen={openStep("list")}
                onRetry={run.onStep}
                onFocusLost={handOver}
                alerts={false}
              />
            )}
            {/* One box under either region, so an alert that arrives as they change is spoken. */}
            {run === undefined ? null : (
              <RunFailures
                view={view}
                onRetry={run.onStep}
                busy={run.busy}
                onFocusLost={handOver}
                hidden={
                  line?.kind === "offline" ||
                  line?.kind === "refused" ||
                  line?.kind === "notStopped"
                }
              />
            )}
            {run === undefined ? null : (
              <RunOffer
                view={view}
                held={said}
                said={line !== null}
                onGo={() => run.onOffer(view.run?.offer?.steps ?? [])}
                onFocusLost={handOver}
              />
            )}
            {run?.failure === undefined ? null : (
              <Alert variant="danger" title={run.failure.line} description="" />
            )}
            <PathRail
              step={step}
              quiet={quiet}
              held={heldNow}
              view={view}
              unsaved={unsaved}
              onOpen={openStep("list")}
            />
          </div>
        )}
        {/* The board's height is layout: 70 percent of the window, never under 480 px; beside the aside it is the window less 216 px, never under 560 px. */}
        <div
          ref={board}
          data-board-box=""
          className="relative h-[max(480px,70dvh)] min-w-0 flex-1 @4xl:h-[max(560px,calc(100dvh-216px))]"
        >
          <CanvasBoard
            variant="present"
            chrome={false}
            minimap={false}
            fitView={false}
            graph={selected}
            onChange={(next) => setHeld({ source: built, graph: next })}
            label={m.business.board.label}
            renderBody={renderBody}
            onNodeOpen={openStep("node")}
          >
            <CanvasControls position="center" />
            <TrueHandles />
            <StageLayer />
            {/* The first view runs until a step is first opened; after that the view is the person's.
                While the run has the say, its own frames stand in for it. */}
            {runPhase !== null ? (
              <RunFrame
                phase={runPhase}
                marks={marks}
                stages={frameGraph.stages}
                theirs={moved}
                mayMove={framing}
              />
            ) : framing ? (
              <FrameWhole step={step} graph={frameGraph} />
            ) : null}
            <BoardFollows aim={open} />
          </CanvasBoard>
          {/* A step stands beside the board in the list's place: the run says its line here. */}
          {run === undefined || !side || openedId === undefined ? null : (
            <div className="pointer-events-none absolute inset-x-0 top-4 z-10 flex justify-center px-4">
              <div className="pointer-events-auto flex min-w-0 max-w-full">
                <RunLine
                  view={view}
                  step={step}
                  held={said}
                  openNode={openedId}
                  busy={run.busy}
                  failure={run.failure}
                  onStop={run.onStop}
                  onGo={run.onGo}
                  onRetry={run.onStep}
                  onFocusLost={handOver}
                />
              </div>
            </div>
          )}
        </div>
      </div>
      {side || openedId === undefined ? null : (
        <Dialog open onOpenChange={(next) => (next ? undefined : close())}>
          <DialogContent
            size="viewer"
            title={title}
            description={gateLine}
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              focusStep();
            }}
            onCloseAutoFocus={(event) => {
              // Also runs when a wide window moves the step to the side: then nothing was closed.
              event.preventDefault();
              focusCard();
            }}
          >
            <div ref={shell} className="flex min-h-0 flex-1 flex-col gap-3">
              {slot}
              {body}
              {foot}
              <Button variant="ghost" className="w-full shrink-0" data-step-back="" onClick={close}>
                {m.business.panel.back}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

/**
 * The first view of the board (design 3.4): every card whole in the board box or wholly outside it,
 * the node the step names with what builds it in frame. The view is found by `wholeCardView` from the
 * measured boxes and the pane's size and set with `setViewport` and no animation, never with `fitView`:
 * xyflow queues a fit and runs it on the next node update with the options the store holds then, so
 * a fit by id lost to the board's own in some opens (`ChapterFit` in `orivilo-canvas.tsx` found the
 * same). It runs again whenever what the view depends on settles: the measured size of the nodes, the
 * size of the pane, the fonts and the height the dock covers. Nothing runs on a timer. The board's
 * fit control stays, so the whole board is one press away.
 */
function FrameWhole({ step, graph }: { step: DraftedNextStep; graph: FrameGraph }) {
  const flow = useReactFlow();
  const store = useStoreApi();
  const ready = useNodesInitialized();
  const dom = useStore((s) => s.domNode);
  const measured = useStore((s) =>
    [...s.nodeLookup.values()]
      .map((n) => `${n.id}:${n.measured.width}x${n.measured.height}`)
      .join(),
  );
  const width = useStore((s) => s.width);
  const height = useStore((s) => s.height);
  const narrow = width < WHOLE_NARROW_BELOW;
  const ids = useMemo(() => frameIdsOf(step, graph, narrow), [step, graph, narrow]);
  // What the first view depends on is the contents of the framed ids and the step's state and node,
  // not the identity of the objects that carry them: a refresh that hands over an equal view must
  // leave the person's own pan and zoom alone (ORV-355 R-S3).
  const idsKey = ids.join();
  const stepKey = `${step.kind}:${step.state}:${step.kind === "done" ? "" : step.node}`;
  const latest = useRef({ ids, step, stages: graph.stages });
  useEffect(() => {
    latest.current = { ids, step, stages: graph.stages };
  });
  const fonts = useFontCount();
  const cover = useDockCover(dom, ready);
  // `setViewport` does nothing before the pane's zoom handler exists.
  const initialized = flow.viewportInitialized;
  const instance = useRef(flow);
  useEffect(() => {
    instance.current = flow;
  });
  // What the last view was framed for. A refresh hands the board new node objects, which flips
  // `ready` off and on again with the same sizes: the key tells that apart from a change that needs a
  // new first view, so the person's own pan and zoom stay (ORV-355 R-S3).
  const framedFor = useRef("");
  const key = [measured, width, height, narrow, idsKey, stepKey, fonts, cover].join("|");
  useEffect(() => {
    if (!ready || !initialized || !dom || width === 0 || height === 0) return;
    if (framedFor.current === key) return;
    const frame = requestAnimationFrame(() => {
      framedFor.current = key;
      const { ids: framedIds, step: named, stages } = latest.current;
      const placed = findView({
        store,
        dom,
        narrow,
        cover,
        ids: framedIds,
        named: named.kind === "next" ? named.node : null,
        stages,
      });
      void instance.current.setViewport(
        { x: placed.x, y: placed.y, zoom: placed.zoom },
        { duration: 0 },
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [
    ready,
    initialized,
    dom,
    key,
    measured,
    width,
    height,
    narrow,
    idsKey,
    stepKey,
    fonts,
    cover,
    store,
  ]);
  return null;
}

/**
 * The region that names the next step (design 3.2): one emphasis plane with the node and the action,
 * the one primary control under it, and the line that says the step was picked by rules. In a done
 * or stopped state the control is the guidebook link, and with no link it is left out.
 */
function NextStepRegion({
  step,
  view,
  guidebookHref,
  onOpen,
  nextWords,
}: {
  step: DraftedNextStep;
  view: BusinessView;
  guidebookHref: string | undefined;
  onOpen: (id: string) => void;
  /** The action's words where the step does not hold its usual act (D33). */
  nextWords: string | undefined;
}) {
  const m = useMessages();
  const locale = useLocale();
  const id = useId();
  // Done, but not all of it stands: the plane leads to the first step out of date (design 5).
  const old = step.kind === "done" ? outOfDateOf(view) : [];
  const first = old[0];
  const lines =
    first === undefined
      ? nextPlaneLines(m, locale, step, view)
      : {
          eyebrow: null,
          headline: fill(
            old.length === 1 ? m.business.run.changedTitleOne : m.business.run.changedTitle,
            { count: String(old.length) },
          ),
          line: fill(m.business.run.changedLine, { node: nodeTitle(m, first) }),
          reason: null,
        };
  const target = step.kind === "next" ? step.node : first;
  const chevron = <ChevronRightIcon />;
  return (
    <section
      data-next-step=""
      data-next-state={step.state}
      aria-labelledby={id}
      className="flex min-w-0 flex-col gap-4"
    >
      <Card variant="emphasis">
        <div id={id} className="flex min-w-0 flex-col gap-1">
          {lines.eyebrow === null ? null : <p className="text-label-md">{lines.eyebrow}</p>}
          {/* A stopped state's headline is a sentence with a node name in it: balanced, it breaks into an even shape (ORV-355 S-N1). */}
          <p
            className={step.kind === "stopped" ? "text-heading-md text-balance" : "text-heading-md"}
            data-next-step-headline=""
          >
            {step.kind === "stopped" ? (
              <WholeNode text={lines.headline} node={nodeTitle(m, step.node)} />
            ) : step.kind === "done" ? (
              <Phrases text={lines.headline} />
            ) : (
              lines.headline
            )}
          </p>
          <p
            className={step.kind === "next" ? "text-body-lg" : "text-body-md text-pretty"}
            data-next-step-action=""
          >
            {step.kind === "next" ? (nextWords ?? lines.line) : <Phrases text={lines.line} />}
          </p>
        </div>
      </Card>
      <div className="flex flex-col gap-2">
        {target !== undefined ? (
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            iconTrailing={chevron}
            data-next-step-open=""
            onClick={() => onOpen(target)}
          >
            {fill(m.business.next.open, { node: nodeTitle(m, target) })}
          </Button>
        ) : guidebookHref === undefined ? null : (
          <Button variant="primary" size="lg" className="w-full" iconTrailing={chevron} asChild>
            <a href={guidebookHref} data-next-step-open="">
              {m.business.board.openGuidebook}
            </a>
          </Button>
        )}
        {lines.reason === null ? null : (
          <p className="text-body-sm text-text-secondary" data-next-step-reason="">
            {lines.reason}
          </p>
        )}
        <p className="text-body-xs text-text-secondary" data-next-step-rule="">
          {m.business.next.byRule}
        </p>
      </div>
    </section>
  );
}

/** A headline with the node's name kept whole: an inline block, so a line never breaks inside it. */
function WholeNode({ text, node }: { text: string; node: string }) {
  const at = text.indexOf(node);
  if (at < 0) return <Phrases text={text} />;
  return (
    <>
      {text.slice(0, at)}
      <span className="inline-block">{node}</span>
      {text.slice(at + node.length)}
    </>
  );
}

/** A walk with no next step, for the list while the run works. */
const NO_NEXT: DraftedNextStep = { kind: "done", state: "D1", skipped: 0 };

const RAIL_GLYPH: Record<PathState, typeof CheckIcon> = {
  next: RadioDotIcon,
  done: CheckIcon,
  waiting: FillEmptyIcon,
  skipped: MinusIcon,
  stopped: FillEmptyIcon,
  open: FillEmptyIcon,
};

/**
 * The path of nine steps (design 3.3), from 56 rem of the page: each node with a glyph, its title and
 * the word of its state, never a tint alone. A row opens its step (ORV-367). The wrapper hides it under
 * 56 rem because the list's own recipe sets its display.
 */
function PathRail({
  step,
  view,
  unsaved,
  onOpen,
  quiet,
  held,
}: {
  /** The run is working: no row is the next one. */
  quiet: boolean;
  held: RunHeld;
  step: DraftedNextStep;
  view: BusinessView;
  unsaved: (id: string) => boolean;
  onOpen: (id: string) => void;
}) {
  const m = useMessages();
  return (
    <div className="hidden @4xl:block">
      <RowList as="ol" density="compact" aria-label={m.business.next.path}>
        {PATH_NODES.map((id: PathNodeId) => {
          const state = pathStateOf(view, quiet ? NO_NEXT : step, id);
          // The next row is a rest row (design row R1): its glyph, its weight and its word mark it, on
          // the ground of the others, so the view holds one primary bar, the control's.
          const next = state === "next";
          const marked = nodeMarkOf(view, id, held);
          // The next row keeps its own glyph and word over a draft's, not over what says AI.
          const own =
            next && marked.kind !== "making" && marked.kind !== "offline"
              ? null
              : railMarkOf(m, marked, id);
          const Glyph = own?.Glyph ?? RAIL_GLYPH[state];
          const faint = own === null ? state === "waiting" : own.ink === "secondary";
          return (
            <Row
              key={id}
              data-path-node={id}
              data-path-state={state}
              onClick={() => onOpen(id)}
              {...(next ? { "aria-current": "step" as const } : {})}
              lead={
                faint ? (
                  <span className="contents text-text-secondary" data-faint="">
                    <Glyph />
                  </span>
                ) : (
                  <Glyph />
                )
              }
              title={
                next ? <span className="text-label-md">{nodeTitle(m, id)}</span> : nodeTitle(m, id)
              }
              end={
                <span
                  className={
                    next
                      ? "text-label-md"
                      : own?.ink === "primary"
                        ? "text-body-sm text-text-primary"
                        : "text-body-sm text-text-secondary"
                  }
                >
                  {unsaved(id) ? m.business.panel.unsavedRail : (own?.word ?? railWord(m, state))}
                </span>
              }
            />
          );
        })}
      </RowList>
    </div>
  );
}

// ----- the card at rest (design 5) -----

/** The roles the Colour card's strip draws, in the order of the palette's own strips (design 5.2). */
const STRIP_PATHS = [
  "brand.signature",
  "surface.canvas",
  "surface.card",
  "text.primary",
  "action.primary",
] as const;

type Foundation = BusinessView["foundation"][number];

/** The person's own text, clamped, with its own direction (design 5.1). */
function Own({ text, className }: { text: string; className: string }) {
  return (
    <p className={`${className} whitespace-pre-wrap`}>
      <bdi>{text}</bdi>
    </p>
  );
}

/** A face name over its field name, as the Typography card shows each of its two pairs (design 5.2). */
function FacePair({
  label,
  family,
  className,
}: {
  label: string;
  family: string;
  className: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className={FIELD_NOTE}>{label}</p>
      <p className={className}>
        <bdi>{family}</bdi>
      </p>
    </div>
  );
}

/**
 * What a foundation card holds beside its state line (design 5.2), or null when the state line alone
 * says it: a node that waits, was skipped, has no entry or no result shows no value.
 */
function FoundationValue({
  node,
  sources,
  unsaved,
}: {
  node: Foundation;
  sources: LogoMarkControls["sources"] | undefined;
  /** The card also says "text not saved": the longest answers give it that line. */
  unsaved: boolean;
}) {
  const m = useMessages();
  const long = unsaved ? "line-clamp-2" : "line-clamp-3";
  switch (node.id) {
    case "identity-frame":
      return node.state === "given" && node.person !== null ? (
        <Own text={node.person} className={`text-body-md ${long}`} />
      ) : null;
    case "architecture":
      return node.state === "derived" && node.value !== null ? (
        <p className="text-body-md">{m.business.architecture.single}</p>
      ) : null;
    case "name":
      return node.state === "given" && node.name !== null ? (
        <Own text={node.name} className="text-display-md wrap-anywhere line-clamp-2" />
      ) : null;
    case "core-idea":
      return (node.state === "agreed" || node.state === "given") && node.statement !== null ? (
        <Own text={node.statement.text} className={`text-body-lg ${long}`} />
      ) : null;
    case "logo-type":
      return node.state === "derived" && node.decision !== null ? (
        <p className="text-heading-sm">{logoTypeWord(m, node.decision.type)}</p>
      ) : null;
    case "logo-mark": {
      if (node.state === "picked" && node.pick !== null) {
        return <DraftImage src={sources?.[node.pick.draftId]} alt="" />;
      }
      if (node.state === "awaitingChoice" && node.round !== null && node.round.drafts.length > 0) {
        return (
          <div className="grid grid-cols-2 gap-2" data-drafts="">
            {node.round.drafts.map((draft) => (
              <DraftImage key={draft.id} src={sources?.[draft.id]} alt="" />
            ))}
          </div>
        );
      }
      return null;
    }
    case "color":
      return (node.state === "derived" || node.state === "partly") &&
        STRIP_PATHS.some((path) => node.roles[path] !== undefined) ? (
        <Panel aria-hidden="true">
          <Strip roles={node.roles} paths={STRIP_PATHS} mode="light" className="h-10" markFilled />
        </Panel>
      ) : null;
    case "typography": {
      const display = node.faces?.display[0];
      const reading = node.faces?.reading[0];
      return node.state === "derived" && display !== undefined && reading !== undefined ? (
        <div className="flex min-w-0 flex-col gap-2" data-faces="">
          <FacePair
            label={foundationFieldLabel(m, "displayFace")}
            family={display.family}
            className="text-heading-md"
          />
          <FacePair
            label={foundationFieldLabel(m, "readingFace")}
            family={reading.family}
            className="text-heading-sm"
          />
        </div>
      ) : null;
    }
  }
}

/**
 * The next tile (design 5.3): the card of the node the region names carries "Next step" over the
 * action's words, on the inverse plane, so the region's button and this tile share one ground. It is
 * static: the card around it is the control (row 14), so the tile holds no button and no Tab stop.
 */
function NextTile({
  step,
  words,
}: {
  step: Extract<DraftedNextStep, { kind: "next" }>;
  words: string | undefined;
}) {
  const m = useMessages();
  return (
    <Card variant="inverse" data-next-tile="">
      <p className="flex items-center gap-1 text-label-md">
        <RadioDotIcon />
        {m.business.next.title}
      </p>
      <p className="text-body-md font-medium">{words ?? nextActionLine(m, step)}</p>
    </Card>
  );
}

/**
 * What a card shows at rest (design 5.1 and 5.2, ORV-368 design section 6): how the node stands
 * first, then the draft or what the node holds, then the next tile when the region names this node.
 * A node that waits or was skipped shows its state line only. The full text stays in the view.
 */
function CardRest({
  id,
  view,
  step,
  quiet,
  held,
  sources,
  unsaved,
  nextWords,
}: {
  id: string;
  view: BusinessView;
  step: DraftedNextStep;
  quiet: boolean;
  held: RunHeld;
  sources: LogoMarkControls["sources"] | undefined;
  unsaved: boolean;
  nextWords: string | undefined;
}) {
  const m = useMessages();
  const tile =
    !quiet && step.kind === "next" && step.node === id ? (
      <NextTile step={step} words={nextWords} />
    ) : null;
  const note = unsaved ? (
    <p className="text-body-sm text-text-primary" data-unsaved="">
      {m.business.panel.unsavedCard}
    </p>
  ) : null;
  const found = view.foundation.find((n) => n.id === id);
  const node = view.nodes.find((n) => n.id === id);
  if (node !== undefined && standingOf(view, id) === undefined) {
    const given = node.fields.find((f) => f.answer !== null);
    return (
      <div className="flex min-w-0 flex-col gap-2" data-card-rest="">
        <p className={FIELD_NOTE} data-node-state={node.state}>
          {nodeStateLine(m, node.id, node.state)}
        </p>
        {given?.answer == null ? null : (
          <div className="flex min-w-0 flex-col gap-1">
            <p className={FIELD_NOTE}>{fieldLabel(m, given.field)}</p>
            <Own text={given.answer.text} className="text-body-md line-clamp-3" />
          </div>
        )}
        {tile}
        {note}
      </div>
    );
  }
  if (found === undefined && node === undefined) return null;
  const mark = nodeMarkOf(view, id, held);
  // A colour the rules could not carry on keeps the strip of what they did work out.
  const stripOnly = mark.kind === "draft" && found?.id === "color" && found.carried === null;
  const drafted = draftReplacesValue(mark) && !stripOnly;
  // A card stands below three of the nodes: there the tile takes the draft's place.
  // An out of date draft is a draft here too: no card grows over the next label (D38).
  const tiled =
    tile !== null &&
    (mark.kind === "draft" || (mark.kind === "changed" && mark.by === "ai")) &&
    nextTileReplacesDraft(id);
  const statement = view.positioning.statement;
  return (
    <div className="flex min-w-0 flex-col gap-2" data-card-rest="">
      <NodeFirstLine view={view} id={id} mark={mark} />
      {tiled ? null : drafted ? (
        <NodeDraft view={view} id={id} mark={mark} sources={sources} unsaved={unsaved} />
      ) : found !== undefined ? (
        <FoundationValue node={found} sources={sources} unsaved={unsaved} />
      ) : (node?.gatePassed || mark.kind === "changed") && statement !== null ? (
        <Own text={statement.text} className="text-body-md line-clamp-4" />
      ) : null}
      {tile}
      {note}
    </div>
  );
}

// ----- the three stages (design 5A.3) -----

/** The portal of the board whose store this is, as `orivilo-canvas.tsx` takes it: a nested live board has its own. */
const ownPortal = (domNode: HTMLDivElement | null) =>
  [...(domNode?.querySelectorAll<HTMLElement>(".react-flow__viewport-portal") ?? [])].find(
    (portal) => portal.closest(".react-flow") === domNode,
  ) ?? null;

/**
 * The stage grounds and names (design 5A.3). Each stage is a recessed ground behind its cards, their
 * labels included, grown by `STAGE_PAD` board px, with its number and name in the band over its
 * top start corner. They draw into the board's own viewport portal, so they pan and zoom with the
 * cards; they sit under the edges and the cards (`-z-1`), take no pointer and are hidden from
 * assistive technology: a stage is a place on the board, not a control. A label keeps its size on
 * screen at any zoom under 1, so its height in board px is read from the first label on the board.
 */
function StageLayer() {
  const m = useMessages();
  const portal = useStore((s) => ownPortal(s.domNode));
  const dom = useStore((s) => s.domNode);
  const zoom = useStore((s) => s.transform[2]);
  const placed = useStore((s) =>
    [...s.nodeLookup.values()]
      .map(
        (n) =>
          `${n.id}:${n.internals.positionAbsolute.x}:${n.internals.positionAbsolute.y}:${n.measured.width ?? 0}:${n.measured.height ?? 0}`,
      )
      .join(),
  );
  const [label, setLabel] = useState(0);
  useLayoutEffect(() => {
    const first = dom?.querySelector<HTMLElement>(".react-flow__node .ds-node__label");
    if (first) setLabel(first.getBoundingClientRect().height / zoom);
  }, [dom, zoom, placed]);
  const boxes = useMemo(
    () =>
      placed.split(",").map((entry) => {
        const [id = "", x = 0, y = 0, w = 0, h = 0] = entry.split(":");
        return { id, x: Number(x), y: Number(y), w: Number(w), h: Number(h) };
      }),
    [placed],
  );
  if (!portal) return null;
  return createPortal(
    BUSINESS_STAGES.map((stage, index) => {
      const own = boxes.filter((b) => stage.nodes.includes(b.id as never) && b.w > 0);
      if (own.length === 0) return null;
      const left = Math.min(...own.map((b) => b.x)) - STAGE_PAD;
      const top = Math.min(...own.map((b) => b.y)) - label - STAGE_PAD;
      const right = Math.max(...own.map((b) => b.x + b.w)) + STAGE_PAD;
      const bottom = Math.max(...own.map((b) => b.y + b.h)) + STAGE_PAD;
      return (
        <div
          key={stage.id}
          aria-hidden="true"
          data-stage={stage.id}
          className="pointer-events-none"
        >
          <div
            data-stage-ground=""
            className="pointer-events-none absolute -z-1 rounded-container bg-surface-board"
            style={{ left, top, width: right - left, height: bottom - top }}
          />
          <p
            data-stage-name=""
            className="pointer-events-none absolute -z-1 flex items-center gap-2 whitespace-nowrap text-heading-md text-text-primary"
            style={{ left, top: top - STAGE_NAME_BAND, height: STAGE_NAME_BAND }}
          >
            <span className="text-text-tertiary">{String(index + 1).padStart(2, "0")}</span>
            {m.business.board.stage[stage.id]}
          </p>
        </div>
      );
    }),
    portal,
  );
}
