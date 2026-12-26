"use client";

import type {
  AxisValue,
  BusinessView,
  EntryRequest,
  PersonalityAxis,
  RunStepId,
} from "@orivilo/intent-engine";
import { useNodesInitialized, useReactFlow, useStore, useStoreApi } from "@xyflow/react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { RUN_STEPS } from "@orivilo/intent-engine";
import {
  type BoardNode,
  Button,
  CanvasBoard,
  Dialog,
  DialogContent,
  type Graph,
  PageHeader,
} from "../components/index";
import { type WholeView, WholeViewContext } from "../components/canvas-board/context";
import { CheckIcon, FillEmptyIcon, MinusIcon, RadioDotIcon } from "../components/icons";
import type { Locale } from "../i18n/locale";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import type { Messages } from "../i18n/messages/index";
import { BusinessAccessNotice, type BusinessAccess } from "./business-access";
import { boardGraphOf, BUSINESS_STAGES } from "./business-graph";
import {
  BusinessNodeView,
  type PositioningControls,
  type PositioningEditor,
} from "./business-node-view";
import { BoardFollows, type PartAim, type StepAim } from "./board-follows";
import {
  BoardListCard,
  BoardListInDialog,
  type ListGroup,
  type ListRow,
  toldRow,
} from "./board-list";
import { askableNode, BoardChat, type BoardChatControls, useKeyboard } from "./board-chat";
import {
  BoardBook,
  BoardBrand,
  BoardFrame,
  type BoardPart,
  BoardParts,
  BoardTheme,
  type BrandLink,
} from "./board-parts";
import { type Box, mapFits, placesOf } from "./board-places";
import { nodeStateLine, nodeTitle, railWord, readReasonLine } from "./business-text";
import {
  type FoundationControls,
  type FoundationEditor,
  FoundationNodeView,
} from "./foundation-view";
import { findView, useFontCount, useHandTrace, usePersonMoves, whenHandsFree } from "./frame-view";
import { GLIDE_AFTER_MS } from "./run-frame";
import { editorDone, savedAnswerOf } from "./foundation-parts";
import { verbalHeld } from "./verbal-fields";
import { tagsOf } from "./own-words";
import { LOGO_IDLE, type LogoMarkControls } from "./logo-mark-view";
import {
  type DraftedNextStep,
  type FrameGraph,
  frameIdsOf,
  nextStepOf,
  PATH_NODES,
  type PathNodeId,
  type PathState,
  pathStateOf,
  WHOLE_NARROW_BELOW,
  brandFrameIds,
} from "./next-step";
import type { Overview } from "./board-view";
import { useOnePress } from "./one-press";
import {
  NodeDraft,
  nodeFrameFor,
  nodeMarkOf,
  NodeSlot,
  railMarkOf,
  type RunHeld,
  type SlotPress,
  standingOf,
  stepOfNode,
  stepsUnderWay,
  useMayRetry,
} from "./node-mark";
import { heldForMarks, RunFrame, runPhaseOf } from "./run-frame";
import {
  BoardLine,
  boardLineOf,
  OfferLine,
  runLineOf,
  SecondLine,
  useSecondLine,
} from "./run-line";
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
import { CardBody } from "./board-card";
import { FLOATING, PortNamesInside, StageLayer } from "./stage-lines";

/** The zoom bar under a finger, whose buttons are 44 px themselves (design section 3). */
const fingerBar = (mapButton: boolean) => ({ w: mapButton ? 232 : 188, h: 46 });
const COARSE = "(pointer: coarse)";
const onPointer = (changed: () => void) => {
  const query = window.matchMedia(COARSE);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};
const useFinger = () =>
  useSyncExternalStore(
    onPointer,
    () => window.matchMedia(COARSE).matches,
    () => false,
  );

/** From this screen width the list of steps is open at first and stands beside an open node. */
const LIST_OPEN_FROM = 1240;
const LIST_KEY = "orv-board-steps";

function readListChoice(): boolean | null {
  try {
    const stored = window.localStorage.getItem(LIST_KEY);
    return stored === null ? null : stored === "open";
  } catch {
    return null;
  }
}

function keepListChoice(open: boolean) {
  try {
    window.localStorage.setItem(LIST_KEY, open ? "open" : "closed");
  } catch {
    // Storage blocked (private window): the list still works, it just forgets.
  }
}

/**
 * The project board screen (ORV-379): a canvas that fills the box it is given, the business and
 * foundation nodes on a read-only present board, and what a person steers with floating over it
 * (`BoardFrame`): the brand, the board's parts, the line that says where the work stands, the list
 * of steps and the panel of a node. A node at rest is a card with its state and the names of its
 * fields, never an answer: each answer must carry its label, which belongs in the view. Opening a
 * node (click, Enter or Space) shows that node's step (ORV-367): beside the board from a 1024 px
 * screen, and under it in a viewer dialog. The opened node is the selected one. It takes a
 * `BusinessView`, which holds keys and values and no resolved text, so a language switch redraws it
 * with no second load. Slice 3 (ORV-283): when the saved record has no model reading, a note in the
 * list says AI did not read and why, and the viewer's view carries the readings or the same line. Slice 4 (ORV-285): the Positioning
 * node shows the state of its gate on the card and holds the controls to draft options, pick or edit one,
 * write one's own statement or skip in its view. The text of each open editor is held here by node,
 * so it stays while the person moves between steps, and a logo round keeps running. It knows no route and no action: the page's wrapper gives it `positioning`. ORV-291: the
 * foundation nodes of the view follow the business nodes on the same board; a card shows its state
 * line and the names of its fields, never an answer, and opening it shows `FoundationNodeView`.
 * ORV-346: the line says the one thing to do next (`nextStepOf`, fixed rules, no model), with one
 * control that opens that node's view and puts focus on the view's action (`data-next-action`).
 * Pressing the control only opens a view: nothing is saved, drafted or drawn.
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
  /** The person's other brands, newest first, for the brand's menu. Absent, no group of them. */
  brands?: readonly BrandLink[] | undefined;
  /** The canvas's theme and what the press calls. Absent, no theme button. */
  theme?: { mode: "dark" | "light"; onToggle: () => void } | undefined;
  /** Switches the language from the brand's menu. Absent, the menu has no language group. */
  onLanguage?: ((locale: Locale) => void) | undefined;
  /** The chat about the brand (ORV-385): its box stands at the foot. Absent, there is none. */
  chat?: BoardChatControls | undefined;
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

/** The words of the personality as it stands, else as drafted: the voice has a line for each. */
function voiceWordsOf(view: BusinessView): string[] {
  const node = view.foundation.find((n) => n.id === "identity-frame");
  if (node?.id !== "identity-frame") return [];
  return (node.person === null ? node.draft?.words : tagsOf(node.person)) ?? [];
}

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
    if (node.id === "verbal" && editor.node === "verbal") {
      const refused = () => outcomes?.verbal?.failure !== undefined;
      return verbalHeld(node, editor, refused) === null ? [node.id] : [];
    }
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
      brands={props.brands}
      theme={props.theme}
      onLanguage={props.onLanguage}
      chat={props.chat}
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
  brands,
  theme,
  onLanguage,
  chat,
}: {
  view: BusinessView;
  listHref: string;
  guidebookHref: string | undefined;
  positioning: BusinessBoardScreenProps["positioning"];
  foundation: BusinessBoardScreenProps["foundation"];
  logo: BusinessBoardScreenProps["logo"];
  run: BusinessBoardScreenProps["run"];
  brands: BusinessBoardScreenProps["brands"];
  theme: BusinessBoardScreenProps["theme"];
  onLanguage: BusinessBoardScreenProps["onLanguage"];
  chat: BusinessBoardScreenProps["chat"];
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
  // The step on screen: which node, and whether it was opened from its card or from the list.
  const [open, setOpen] = useState<StepAim | null>(null);
  const openId = open?.id;
  const step = useMemo(() => nextStepOf(view, { drafts: true }), [view]);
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
  const grid = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // The screen's own width, in layout px: two other screens draw this one scaled down.
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = grid.current;
    if (!element) return;
    const read = () => setWidth(element.offsetWidth);
    read();
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const side = width >= SIDE_FROM;
  const onePress = useOnePress();
  const finger = useFinger();
  // What the person chose of the list, kept in this browser and read before the cards are drawn.
  const [listChoice, setListChoice] = useState<boolean | null>(null);
  useLayoutEffect(() => {
    const stored = readListChoice();
    if (stored !== null) setListChoice(stored);
  }, []);
  // The chat's conversation and the chip on its box live as long as the page (ORV-385).
  const [chatOpen, setChatOpen] = useState(false);
  const [chipOff, setChipOff] = useState(false);
  const keyboard = useKeyboard(grid, chat !== undefined);
  /** The button under an answer that opened the step: closing it gives the focus back. */
  const namedFrom = useRef<HTMLElement | null>(null);
  /** Under `SIDE_FROM` the list covers the board, and only on a press. */
  const [coverList, setCoverList] = useState(false);
  const [part, setPart] = useState<PartAim | null>(null);
  /** The screen is putting focus back on a card: that focus moves no board. */
  const quietFocus = useRef(false);
  /** The board is on its way to an opened card: that card is not out of sight. */
  const movingToCard = useRef(false);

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
  // While the run works there is no next step on any card either.
  const turn = !quiet && step.kind === "next" ? step.node : undefined;
  // The whole graph is worked out from the view on each render: thirteen nodes, their places fixed.
  const unsavedKey = PATH_NODES.filter(unsaved).join();
  const built = useMemo(
    () =>
      boardGraphOf(view, m, {
        locale,
        held: { halted: heldNow.halted, pending: heldNow.pending, refused: heldNow.refused },
        turn,
        turnWords: nextWords,
        unsaved: (id) => unsavedKey.split(",").includes(id),
      }),
    [
      view,
      m,
      locale,
      heldNow.halted,
      heldNow.pending,
      heldNow.refused,
      turn,
      nextWords,
      unsavedKey,
    ],
  );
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

  const frameGraph = useMemo<FrameGraph>(
    () => ({
      edges: built.edges.map((edge) => [edge.source, edge.target] as const),
      stages: BUSINESS_STAGES,
    }),
    [built],
  );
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
    setChipOff(false);
    namedFrom.current = null;
    setOpen((now) => ({ id, from, seq: (now?.seq ?? 0) + 1 }));
  };
  // Closing drops the last failure lines; typed text stays.
  const returnTo = useRef<string | null>(null);
  const close = () => {
    returnTo.current = openId ?? null;
    setOpen(null);
    setChipOff(false);
    setSlotPress(null);
    setKept(null);
    run?.onClosed?.(openId === undefined ? undefined : stepOfNode(openId));
    positioning?.onDismiss?.();
    foundation?.onDismiss?.();
    setLogoRun((run) => ({ ...run, answer: null, pickFailed: null }));
  };
  // Back to the card of the step that was shown; out of sight, to the board, which does not move.
  const focusCard = () => {
    const id = returnTo.current;
    returnTo.current = null;
    const named = namedFrom.current;
    namedFrom.current = null;
    // Folded or gone, the button draws no box, and the card has the focus as from anywhere else.
    if (named?.isConnected && named.getClientRects().length > 0) {
      named.focus({ preventScroll: true });
      return;
    }
    const canvas = board.current?.querySelector<HTMLElement>(".ds-board");
    const card = board.current?.querySelector<HTMLElement>(`.react-flow__node[data-id="${id}"]`);
    if (!canvas || !card) return;
    const box = card.getBoundingClientRect();
    const view = canvas.getBoundingClientRect();
    // What of the card is in the window, and whether one floating part lies over all of it.
    const left = Math.max(box.left, view.left);
    const right = Math.min(box.right, view.right);
    const top = Math.max(box.top, view.top);
    const bottom = Math.min(box.bottom, view.bottom);
    const under = [...(grid.current?.querySelectorAll(FLOATING) ?? [])].some((part) => {
      const over = part.getBoundingClientRect();
      return over.left <= left && over.right >= right && over.top <= top && over.bottom >= bottom;
    });
    // A card on its way into the free part counts as seen, but not where the list has come back as
    // the node closed: that way was worked out without the list, so the card is judged as it stands.
    const listCameBack = side && width < LIST_OPEN_FROM && listShown;
    const seen =
      (movingToCard.current && !listCameBack) || (left < right && top < bottom && !under);
    quietFocus.current = true;
    (seen ? card : canvas).focus({ preventScroll: true });
    quietFocus.current = false;
  };
  const listWide = listChoice ?? width >= LIST_OPEN_FROM;
  // Under `LIST_OPEN_FROM` the list and a node take turns.
  const listShown = side
    ? listWide && !(openId !== undefined && width < LIST_OPEN_FROM)
    : coverList && openId === undefined;
  const chooseList = (on: boolean) => {
    setListChoice(on);
    keepListChoice(on);
  };
  const focusListButton = () =>
    requestAnimationFrame(() =>
      grid.current?.querySelector<HTMLElement>("[data-board-parts] [aria-expanded]")?.focus(),
    );
  const closeList = () => {
    chooseList(false);
    focusListButton();
  };
  const onList = () => {
    if (!side) {
      setCoverList((on) => !on);
      return;
    }
    if (openId !== undefined && width < LIST_OPEN_FROM) {
      close();
      chooseList(true);
    } else chooseList(!listWide);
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

  // Escape closes one thing, unless an input method is composing or something above used the key: the
  // list from inside the list, else the step from the panel, the board and the page's body. It is
  // heard before the board's own handlers.
  const onEscape = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    if (event.isComposing || event.keyCode === 229) return;
    const target = event.target as Element;
    if (target !== document.body && !grid.current?.contains(target)) return;
    // Escape inside the chat concerns the chat alone (ORV-385 design section 13).
    if (target.closest('[data-board-place="chat"]')) return;
    if (target.closest('[role="menu"],[role="listbox"],[role="dialog"]:not([data-step-panel])'))
      return;
    const inList = target.closest("[data-board-list]") !== null;
    if (!inList && openId === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    if (inList) closeList();
    else close();
  };
  const escape = useRef(onEscape);
  useEffect(() => {
    escape.current = onEscape;
  });
  const beside = side && (openId !== undefined || listShown);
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
  // An offer whose press failed moves over the line, and back: its button keeps the focus.
  const handOverSecond = () =>
    requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      const offer = grid.current?.querySelector<HTMLElement>("[data-run-offer] button");
      if (offer) offer.focus();
      else handOver();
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
    <CardBody id={boardNode.id} view={view} held={heldNow} sources={logo?.sources} />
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
          <NodeDraft view={view} id="logo-mark" mark={openMark} />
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
            voiceWords={voiceWordsOf(view)}
            drafting={openMark?.kind === "making"}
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

  // What the floating parts say.
  const lineProps = {
    view,
    step,
    held: run === undefined ? undefined : said,
    openNode: openedId,
    // Under 1024 px the next step would take the room of an open conversation or a keyboard's (D5).
    runOnly: chat !== undefined && !side && (chatOpen || keyboard.keys > 0),
    nextWords,
    guidebookHref,
  };
  const first = boardLineOf(m, locale, lineProps);
  const second = useSecondLine({
    view,
    held: lineProps.held,
    openNode: openedId,
    runOnly: lineProps.runOnly,
    failure: run?.failure,
    said: first,
    busy: run?.busy,
    onRetry: run?.onStep,
    onOffer: () => run?.onOffer(view.run?.offer?.steps ?? []),
  });
  const notes = [
    ...(quiet && first?.kind === "on" ? [m.business.run.note] : []),
    ...(!quiet && step.kind === "next" ? [m.business.next.byRule] : []),
    ...(view.reading.status === "model" ? [m.business.board.aiRead] : []),
    ...(view.reading.status === "rule-based"
      ? [
          drafted ? m.business.label.aiUnavailableRun : m.business.label.aiUnavailable,
          readReasonLine(m, view.reading.reason, drafted),
        ]
      : []),
  ];
  const listProps = {
    notes,
    groups: listGroupsOf({ m, locale, view, step, quiet, held: heldNow, unsaved }),
    openId: openedId,
    onOpen: (id: string) => {
      setCoverList(false);
      openStep("list")(id);
    },
  };
  const underWay = stepsUnderWay(view, heldNow)[0];
  const currentNode =
    underWay !== undefined
      ? RUN_STEPS[underWay].fills[0]
      : step.kind === "done"
        ? undefined
        : step.node;
  const current = BUSINESS_STAGES.find((stage) =>
    (stage.nodes as readonly string[]).includes(currentNode ?? ""),
  )?.id;
  const toPart = (stage: string, focus: boolean) =>
    setPart((now) => ({ stage, focus, seq: (now?.seq ?? 0) + 1 }));
  const panelMax = placesOf({ w: width, h: 0, list: listShown, panel: true }).panelMax;
  const stepContent = (
    <>
      {slot}
      {body}
      {foot}
    </>
  );

  return (
    <div
      ref={grid}
      data-board-screen=""
      className="size-full min-h-0 overflow-hidden"
      {...onePress}
    >
      <BoardFrame
        bar={finger ? fingerBar : undefined}
        brand={
          <BoardBrand
            name={view.projectName}
            savedAt={view.savedAt}
            brands={brands}
            allHref={listHref}
            onAnswers={() => toPart("told", true)}
            onLanguage={onLanguage}
          />
        }
        parts={
          <BoardParts
            parts={partsOf(view)}
            current={current}
            listOpen={listShown}
            onList={onList}
            onPart={(stage) => toPart(stage, false)}
          />
        }
        theme={
          theme === undefined ? undefined : (
            <BoardTheme mode={theme.mode} onToggle={theme.onToggle} />
          )
        }
        book={guidebookHref === undefined ? undefined : <BoardBook href={guidebookHref} />}
        lines={[
          // A failure stands over the run's line, the offer under the next step's (design 6).
          {
            key: "failure",
            quiet: second === null || second.tone === "offer",
            node: <SecondLine said={second} onFocusLost={handOverSecond} />,
          },
          {
            key: "first",
            quiet: first === null,
            node: (
              <BoardLine
                {...lineProps}
                brief={second !== null}
                onStop={() => run?.onStop()}
                onGo={() => run?.onGo()}
                onOpen={openStep("list")}
                onFocusLost={handOver}
              />
            ),
          },
          {
            key: "offer",
            quiet: second?.tone !== "offer",
            node: <OfferLine said={second} onFocusLost={handOverSecond} />,
          },
        ]}
        list={side && listShown ? <BoardListCard {...listProps} onClose={closeList} /> : undefined}
        chat={
          chat === undefined
            ? undefined
            : {
                open: chatOpen,
                ...keyboard,
                render: (places) => (
                  <BoardChat
                    chat={chat}
                    places={places}
                    open={chatOpen}
                    onOpenChange={setChatOpen}
                    scope={chipOff ? null : askableNode(openedId)}
                    openNode={askableNode(openedId)}
                    onScopeChange={(next) => setChipOff(next === null)}
                    onOpenNode={(id) => {
                      const pressed = document.activeElement as HTMLElement | null;
                      openStep("list")(id);
                      namedFrom.current = pressed;
                    }}
                  />
                ),
              }
        }
        panel={
          side && openedId !== undefined ? (
            <StepSide
              shellRef={shell}
              titleId={titleId}
              title={title}
              gateLine={gateLine}
              stepNumber={pathAt < 0 ? undefined : pathAt + 1}
              max={panelMax}
              onClose={close}
            >
              {stepContent}
            </StepSide>
          ) : undefined
        }
      >
        {(places, size) => {
          // A view of many cards reads the board as if the conversation were folded (design 2).
          const { free, still, credit, overview } = places;
          // "Whole board" gives the view of the end of a run (ORV-394 design 1.7). A phone, where the
          // end is one card, keeps the board's own fit of every card.
          const wholeBoard: WholeView = (store) =>
            store.getState().width < WHOLE_NARROW_BELOW
              ? null
              : findView({
                  store,
                  free: still,
                  overview,
                  ids: brandFrameIds(step, false, true) ?? [],
                  end: true,
                });
          return (
            <div ref={board} data-board-box="" className="size-full wrap-anywhere">
              <WholeViewContext value={wholeBoard}>
                <CanvasBoard
                  variant="present"
                  ground="window"
                  className="size-full"
                  minimap={mapFits(size.w, size.h)}
                  corner={{
                    end: size.w - credit.x - credit.w,
                    bottom: size.h - credit.y - credit.h,
                  }}
                  free={{
                    top: free.y,
                    start: free.x,
                    end: size.w - free.x - free.w,
                    bottom: size.h - free.y - free.h,
                  }}
                  fitView={false}
                  graph={selected}
                  onChange={(next) => setHeld({ source: built, graph: next })}
                  label={m.business.board.label}
                  renderBody={renderBody}
                  onNodeOpen={openStep("node")}
                  // A jump from a node's menu is the person's move: no frame takes the view back.
                  onNodeJump={() => {
                    moved.current = true;
                    setFraming(false);
                  }}
                >
                  <TrueHandles />
                  <StageLayer />
                  <PortNamesInside />
                  {/* The first view runs until a step is first opened; after that the view is the
                      person's. While the run has the say, its own frames stand in for it. */}
                  {runPhase !== null ? (
                    <RunFrame
                      phase={runPhase}
                      step={step}
                      working={underWay !== undefined}
                      marks={marks}
                      theirs={moved}
                      mayMove={framing}
                      end={view.run?.state === "ended"}
                      failed={view.run?.steps.find((s) => s.state === "failed")?.id}
                      free={still}
                      overview={overview}
                      screen={size}
                    />
                  ) : framing ? (
                    <FrameWhole
                      step={step}
                      graph={frameGraph}
                      free={still}
                      overview={overview}
                      screen={size}
                    />
                  ) : null}
                  <BoardFollows
                    aim={open}
                    part={part}
                    free={free}
                    still={still}
                    list={side && listShown}
                    quiet={quietFocus}
                    covered={!side}
                    moving={movingToCard}
                    onPart={() => {
                      moved.current = true;
                      setFraming(false);
                    }}
                  />
                </CanvasBoard>
              </WholeViewContext>
            </div>
          );
        }}
      </BoardFrame>
      {side || (openedId === undefined && !listShown) ? null : (
        <Dialog
          open
          onOpenChange={(next) => {
            if (next) return;
            if (openedId !== undefined) close();
            setCoverList(false);
          }}
        >
          <DialogContent
            size="viewer"
            title={openedId === undefined ? m.business.panel.allSteps : title}
            description={openedId === undefined ? undefined : gateLine}
            onOpenAutoFocus={(event) => {
              if (openedId === undefined) return;
              event.preventDefault();
              focusStep();
            }}
            onCloseAutoFocus={(event) => {
              // Also runs when a wide window moves the step to the side: then nothing was closed.
              event.preventDefault();
              if (returnTo.current === null) focusListButton();
              else focusCard();
            }}
          >
            {openedId === undefined ? (
              <BoardListInDialog {...listProps} onBack={() => setCoverList(false)} />
            ) : (
              <div ref={shell} className="flex min-h-0 flex-1 flex-col gap-3 wrap-anywhere">
                {stepContent}
                <Button
                  variant="ghost"
                  className="w-full shrink-0"
                  data-step-back=""
                  onClick={close}
                >
                  {m.business.panel.back}
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

/**
 * The first view of the board (design 3.4, ORV-379 design section 5): every card where they all fit
 * at a size to read, else the node the step names with what builds it. The view is found by
 * `firstView` from the measured boxes and the pane's size and set with `setViewport` and no animation, never with `fitView`:
 * xyflow queues a fit and runs it on the next node update with the options the store holds then, so
 * a fit by id lost to the board's own in some opens (`ChapterFit` in `orivilo-canvas.tsx` found the
 * same). It runs again whenever what the view depends on settles: the measured size of the nodes, the
 * size of the pane and the fonts. Nothing runs on a timer. The board's
 * fit control stays, so the whole board is one press away.
 */
function FrameWhole({
  step,
  graph,
  free,
  overview,
  screen,
}: {
  step: DraftedNextStep;
  graph: FrameGraph;
  /** What no floating part covers: read when a view is set, never a reason to set one. */
  free: Box;
  /** Where the whole brand may reach under it, read the same way. */
  overview: Overview;
  /** The screen `free` was worked out for: no view is set until the board has that size too. */
  screen: { w: number; h: number };
}) {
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
  const latest = useRef({ ids, free, overview });
  useEffect(() => {
    latest.current = { ids, free, overview };
  });
  const fonts = useFontCount();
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
  const paneFor = useRef("");
  // A first view that waits for a card in hand is dropped once the person moves the board.
  const moves = useRef(0);
  /** The moves as they stood when the view was last set: more since then make it the person's. */
  const framedMoves = useRef(0);
  /** The step the view on screen was framed for. */
  const framedStep = useRef("");
  const waited = useRef({ key: "", moves: 0 });
  useHandTrace();
  usePersonMoves(dom, () => {
    moves.current += 1;
  });
  const whole = step.kind !== "next";
  const key = [measured, width, height, narrow, idsKey, stepKey, fonts].join("|");
  useEffect(() => {
    if (!ready || !initialized || !dom || width === 0 || height === 0) return;
    if (width !== screen.w || height !== screen.h) return;
    if (framedFor.current === key) return;
    const pane = `${width}x${height}`;
    const aim = `${stepKey}|${idsKey}`;
    const move = () => {
      framedFor.current = key;
      paneFor.current = pane;
      framedStep.current = aim;
      framedMoves.current = moves.current;
      const found = findView({ store, ...latest.current, end: whole });
      if (found !== null) void instance.current.setViewport(found.view, { duration: 0 });
    };
    let stop = () => {};
    // The person's moves as they stood when this change came: a later one drops its wait.
    if (waited.current.key !== key) waited.current = { key, moves: moves.current };
    const since = waited.current.moves;
    const frame = requestAnimationFrame(() => {
      // A window of another size is framed at once, but for a view the person moved, which stays
      // (V8); anything else waits for a card in hand.
      if (paneFor.current !== pane) {
        if (paneFor.current === "" || moves.current === framedMoves.current) move();
        else {
          framedFor.current = key;
          paneFor.current = pane;
        }
        return;
      }
      // A view the person moved stays until the step changes: a font or a card that grew is no
      // reason to take it from them.
      if (moves.current > framedMoves.current && framedStep.current === aim) {
        framedFor.current = key;
        return;
      }
      stop = whenHandsFree(dom, GLIDE_AFTER_MS, () => {
        if (moves.current === since) move();
        else {
          framedFor.current = key;
          framedStep.current = aim;
        }
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      stop();
    };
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
    whole,
    fonts,
    store,
    screen.w,
    screen.h,
  ]);
  return null;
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

/** Whether the person told something on this node of the first part. */
const answered = (view: BusinessView, id: string) =>
  view.nodes.find((n) => n.id === id)?.fields.some((f) => f.answer !== null) === true;

/** How many cards of each part hold something, and whether the person settled them all. */
function partsOf(view: BusinessView): BoardPart[] {
  return BUSINESS_STAGES.map(({ id, nodes }) => {
    const told = id === "told";
    const filled = nodes.filter((node) =>
      told ? answered(view, node) : (standingOf(view, node)?.is ?? "none") !== "none",
    ).length;
    const settled = nodes.every((node) =>
      told ? answered(view, node) : standingOf(view, node)?.is === "person",
    );
    return { id, filled, total: nodes.length, settled };
  });
}

/**
 * The list's rows in the board's three parts (ORV-379 design section 7). The first part holds what
 * the person told; the other two the nine steps in path order, each with its glyph and the word of
 * its state, never a tint alone.
 */
function listGroupsOf({
  m,
  locale,
  view,
  step,
  quiet,
  held,
  unsaved,
}: {
  m: Messages;
  locale: Locale;
  view: BusinessView;
  step: DraftedNextStep;
  /** The run is working: no row is the next one. */
  quiet: boolean;
  held: RunHeld;
  unsaved: (id: string) => boolean;
}): ListGroup[] {
  const stepRow = (id: PathNodeId): ListRow => {
    const state = pathStateOf(view, quiet ? NO_NEXT : step, id);
    // The next row is a rest row (design row R1): its glyph, its weight and its word mark it, on
    // the ground of the others, so the view holds one primary bar, the control's.
    const next = state === "next";
    const marked = nodeMarkOf(view, id, held);
    const frame = nodeFrameFor(m, locale, view, id, { held });
    // The next row keeps its own glyph and word over a draft's, not over what says AI or that
    // the server cannot be reached.
    const own =
      next && marked.kind !== "making" && marked.kind !== "offline" ? null : railMarkOf(m, frame);
    return {
      id,
      title: nodeTitle(m, id),
      Glyph: own?.Glyph ?? RAIL_GLYPH[state],
      word: unsaved(id) ? m.business.panel.unsavedRail : (own?.word ?? railWord(m, state)),
      ink: own?.ink,
      faint: own === null ? state === "waiting" : own.ink === "secondary",
      next,
      state,
    };
  };
  return BUSINESS_STAGES.map(({ id: stage, nodes }) => ({
    stage,
    rows:
      stage === "told"
        ? view.nodes
            .filter((node) => (nodes as readonly string[]).includes(node.id))
            .map((node) =>
              toldRow(m, {
                id: node.id,
                title: nodeTitle(m, node.id),
                answered: answered(view, node.id),
                line: nodeStateLine(m, node.id, node.state),
              }),
            )
        : PATH_NODES.filter((id) => (nodes as readonly string[]).includes(id)).map(stepRow),
  }));
}
