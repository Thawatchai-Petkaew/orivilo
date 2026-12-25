"use client";

import type { BusinessView } from "@orivilo/intent-engine";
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
  ScrollArea,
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
import {
  FIELD_NOTE,
  fieldLabel,
  formatSavedAt,
  foundationFieldLabel,
  foundationStateLine,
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
import { DraftImage, type LogoMarkControls } from "./logo-mark-view";
import {
  type CardBox,
  type FrameGraph,
  frameIdsOf,
  type NextStep,
  nextStepOf,
  PATH_NODES,
  type PathNodeId,
  type PathState,
  pathStateOf,
  STAGE_NAME_BAND,
  STAGE_PAD,
  stageNameBoxes,
  stageNameId,
  WHOLE_NARROW_BELOW,
  WHOLE_ZOOM,
  wholeCardView,
  wholePadding,
  withStageNames,
} from "./next-step";
import { TrueHandles } from "./true-handles";

/**
 * The project board screen, slice 2 (ORV-281 design sections 6.1 and 6.3, ORV-282): the project
 * name, what the page holds, when it was saved, then the five business nodes on a read-only present
 * board. A node at rest is a card with its state and the names of its fields, never an answer: each
 * answer must carry its label, which belongs in the view. Opening a node (click, Enter or Space)
 * shows that node's view in a viewer dialog. It takes a `BusinessView`, which holds keys and values
 * and no resolved text, so a language switch redraws it with no second load. Slice 3 (ORV-283): when
 * the saved record has no model reading, an info Alert under the header says AI did not read and
 * why, and the viewer's view carries the readings or the same line. Slice 4 (ORV-285): the Positioning
 * node shows the state of its gate on the card and holds the controls to draft options, pick or edit one,
 * write one's own statement or skip in its view. The text of an open editor is held here, so it stays while the viewer closes and
 * opens. It knows no route and no action: the page's wrapper gives it `positioning`. ORV-291: the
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
  /** A node whose view is open when the board first shows (ORV-361); read once. */
  openStep?: string | undefined;
  /**
   * The Positioning gate's decision: the request that is running, what the server refused or failed
   * with, and what to call. Absent, the view shows the statement and its labels with no control.
   */
  positioning?: Omit<PositioningControls, "editor" | "onEditor"> | undefined;
  /** The foundation nodes' entries, as `positioning` is for the gate. Absent, their views show no control. */
  foundation?: Omit<FoundationControls, "editor" | "onEditor"> | undefined;
  /** The Logo mark node's draw and pick and the image paths of its drafts (ORV-341). Absent, it shows no control. */
  logo?: LogoMarkControls | undefined;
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
      openStep={props.openStep}
      positioning={props.positioning}
      foundation={props.foundation}
      logo={props.logo}
    />
  );
}

function ReadyBoard({
  view,
  listHref,
  guidebookHref,
  openStep,
  positioning,
  foundation,
  logo,
}: {
  view: BusinessView;
  listHref: string;
  guidebookHref: string | undefined;
  openStep: string | undefined;
  positioning: BusinessBoardScreenProps["positioning"];
  foundation: BusinessBoardScreenProps["foundation"];
  logo: BusinessBoardScreenProps["logo"];
}) {
  const m = useMessages();
  const locale = useLocale();
  const built = useMemo(() => boardGraphOf(view, m), [view, m]);
  // The board writes selection and size back; the graph it was built from wins again when the view
  // or the language changes.
  const [held, setHeld] = useState<{ source: Graph; graph: Graph }>({
    source: built,
    graph: built,
  });
  const graph = held.source === built ? held.graph : built;
  const [openId, setOpenId] = useState<string | null>(openStep ?? null);
  // Where the viewer was first opened from, and which card, decides where focus goes in and back out
  // (design 8). The pointer's button swaps the view inside the same dialog and leaves this alone, so
  // Escape still returns to the card that opened the dialog (ORV-355 row 26).
  const [origin, setOrigin] = useState<{ from: "region" | "node"; id: string }>({
    from: "node",
    id: openStep ?? "",
  });
  const step = useMemo(() => nextStepOf(view), [view]);
  const frameGraph = useMemo<FrameGraph>(
    () => ({
      edges: built.edges.map((edge) => [edge.source, edge.target] as const),
      stages: BUSINESS_STAGES,
    }),
    [built],
  );
  const root = useRef<HTMLDivElement>(null);
  const [editor, setEditor] = useState<PositioningEditor>(null);
  const [foundationEditor, setFoundationEditor] = useState<FoundationEditor>(null);
  const board = useRef<HTMLDivElement>(null);
  const viewer = useRef<HTMLDivElement>(null);
  const opened = openId === null ? undefined : view.nodes.find((n) => n.id === openId);
  const openedFoundation =
    openId === null ? undefined : view.foundation.find((n) => n.id === openId);
  const openedId = (opened ?? openedFoundation)?.id;
  const openFrom = (from: "region" | "node") => (id: string) => {
    setOrigin({ from, id });
    setOpenId(id);
  };
  // Closing the viewer leaves the gate undecided: the caller drops the last failure.
  const closeViewer = () => {
    setOpenId(null);
    positioning?.onDismiss?.();
    foundation?.onDismiss?.();
  };
  // The pointer's button: the next step's view takes the place of this one in the same dialog, and
  // focus goes to that view's action once it is drawn (design 6 and 8). Leaving a view leaves its
  // gate undecided, as closing does.
  const focusAction = useRef(false);
  const swapTo = (id: string) => {
    positioning?.onDismiss?.();
    foundation?.onDismiss?.();
    focusAction.current = true;
    setOpenId(id);
  };
  useEffect(() => {
    if (!focusAction.current || openedId === undefined) return;
    focusAction.current = false;
    const region = viewer.current?.querySelector<HTMLElement>('[role="region"]');
    if (region) region.scrollTop = 0;
    viewer.current?.querySelector<HTMLElement>("[data-next-action]")?.focus();
  }, [openedId]);

  const renderBody = (boardNode: BoardNode) => (
    <CardRest id={boardNode.id} view={view} step={step} sources={logo?.sources} />
  );

  return (
    <div
      ref={root}
      className="@container mx-auto flex w-full min-w-0 flex-col gap-6 p-6 wrap-anywhere"
    >
      <PageHeader
        title={<bdi>{view.projectName}</bdi>}
        description={<Phrases text={m.business.board.lede} />}
        meta={
          <span className={FIELD_NOTE}>
            {fill(m.business.board.savedAt, { date: formatSavedAt(view.savedAt, locale) })}
          </span>
        }
        actions={
          <>
            {guidebookHref === undefined || step.kind !== "next" ? null : (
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
          title={m.business.label.aiUnavailable}
          description={readReasonLine(m, view.reading.reason)}
        />
      ) : null}
      <div className="grid min-w-0 grid-cols-1 gap-4 @4xl:grid-cols-[22rem_minmax(0,1fr)] @4xl:gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          <NextStepRegion
            step={step}
            view={view}
            guidebookHref={guidebookHref}
            onOpen={openFrom("region")}
          />
          <PathRail step={step} view={view} />
        </div>
        {/* The board's height is layout: 70 percent of the window, never under 480 px; beside the aside it is the window less 216 px, never under 560 px. */}
        <div
          ref={board}
          className="h-[max(480px,70dvh)] min-w-0 @4xl:h-[max(560px,calc(100dvh-216px))]"
        >
          <CanvasBoard
            variant="present"
            chrome={false}
            minimap={false}
            fitView={false}
            graph={graph}
            onChange={(next) => setHeld({ source: built, graph: next })}
            label={m.business.board.label}
            renderBody={renderBody}
            onNodeOpen={openFrom("node")}
          >
            <CanvasControls position="center" />
            <TrueHandles />
            <StageLayer />
            <FrameWhole step={step} graph={frameGraph} />
          </CanvasBoard>
        </div>
      </div>
      {openedId === undefined ? null : (
        <Dialog open onOpenChange={(next) => (next ? undefined : closeViewer())}>
          <DialogContent
            size="viewer"
            title={nodeTitle(m, openedId)}
            description={
              opened?.gatePassed
                ? m.business.positioning.gatePassed
                : opened?.gate
                  ? m.business.state.gate
                  : openedFoundation?.id === "core-idea"
                    ? openedFoundation.gatePassed
                      ? m.business.coreIdea.gatePassed
                      : m.business.state.gate
                    : undefined
            }
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              // From the next step's control, focus goes to the view's action; from a card, arrow
              // keys scroll the view, so focus goes to its scroll region.
              const action =
                origin.from === "region"
                  ? viewer.current?.querySelector<HTMLElement>("[data-next-action]")
                  : null;
              (action ?? viewer.current?.querySelector<HTMLElement>('[role="region"]'))?.focus();
            }}
            onCloseAutoFocus={(event) => {
              // Back to the control or the node that opened it, and the viewport stays where it was.
              event.preventDefault();
              const control =
                origin.from === "region"
                  ? root.current?.querySelector<HTMLElement>("[data-next-step-open]")
                  : null;
              (
                control ??
                board.current?.querySelector<HTMLElement>(
                  `.react-flow__node[data-id="${origin.id}"]`,
                )
              )?.focus({ preventScroll: true });
            }}
          >
            <div ref={viewer} className="flex min-h-0 flex-1 flex-col">
              <ScrollArea label={nodeTitle(m, openedId)} className="min-h-0 flex-1">
                {/* Radix draws the bar over the viewport: leave it room, bar 4 plus 8 (row D3). */}
                <div className="pe-3">
                  {opened === undefined ? null : (
                    <BusinessNodeView
                      key={opened.id}
                      node={opened}
                      heading={false}
                      reading={view.reading}
                      positioning={view.positioning}
                      controls={
                        positioning === undefined
                          ? undefined
                          : { ...positioning, editor, onEditor: setEditor }
                      }
                    />
                  )}
                  {openedFoundation === undefined ? null : (
                    <FoundationNodeView
                      key={openedFoundation.id}
                      node={openedFoundation}
                      heading={false}
                      logo={logo}
                      controls={
                        foundation === undefined
                          ? undefined
                          : {
                              ...foundation,
                              editor: foundationEditor,
                              onEditor: setFoundationEditor,
                            }
                      }
                    />
                  )}
                </div>
              </ScrollArea>
              <ViewerPointer
                step={step}
                view={view}
                shown={openedId}
                guidebookHref={guidebookHref}
                onOpen={swapTo}
              />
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
function FrameWhole({ step, graph }: { step: NextStep; graph: FrameGraph }) {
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
  // A font that swaps in changes a card's lines and the dock's buttons: frame again once it has.
  const [fonts, setFonts] = useState(0);
  useEffect(() => {
    const again = () => setFonts((n) => n + 1);
    void document.fonts.ready.then(again);
    document.fonts.addEventListener("loadingdone", again);
    return () => document.fonts.removeEventListener("loadingdone", again);
  }, []);
  // The dock sets how much of the pane's foot the framed cards must clear. Only its height is kept
  // as state: its width follows the zoom's own figure, which must not frame the board again.
  const [cover, setCover] = useState(0);
  useEffect(() => {
    if (!dom || !ready) return;
    const dock = dom.querySelector<HTMLElement>(".react-flow__panel.bottom");
    if (!dock) return;
    const read = () =>
      setCover(Math.max(0, dom.getBoundingClientRect().bottom - dock.getBoundingClientRect().top));
    read();
    const observer = new ResizeObserver(read);
    observer.observe(dock);
    return () => observer.disconnect();
  }, [dom, ready]);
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
      const { nodeLookup, transform } = store.getState();
      // A label keeps its size on screen at any zoom under 1, and grows with the zoom above it.
      const label = dom.querySelector<HTMLElement>(".react-flow__node .ds-node__label");
      const labelHeight = label
        ? label.getBoundingClientRect().height / Math.max(1, transform[2])
        : 0;
      const cards: CardBox[] = [...nodeLookup.values()].map((n) => ({
        id: n.id,
        x: n.internals.positionAbsolute.x,
        y: n.internals.positionAbsolute.y,
        w: n.measured.width ?? 0,
        h: n.measured.height ?? 0,
        label: labelHeight,
      }));
      const { ids: framedIds, step: named, stages } = latest.current;
      // Every stage name is one more box that must be whole or outside the board (design 3.4).
      const boxes = [...cards, ...stageNameBoxes(cards, stages)];
      const paneBox = dom.getBoundingClientRect();
      // The board's own border stands around the pane: a card there still shows (row 21 reads the board box).
      const boardBox = dom.parentElement?.getBoundingClientRect();
      const edge = boardBox === undefined ? 0 : Math.max(0, paneBox.left - boardBox.left);
      const dockBox = dom
        .querySelector<HTMLElement>(".react-flow__panel.bottom")
        ?.getBoundingClientRect();
      const find = (framed: readonly string[]) =>
        wholeCardView(
          boxes,
          framed,
          { w: width, h: height },
          wholePadding(narrow, cover),
          dockBox
            ? {
                left: dockBox.left - paneBox.left,
                top: dockBox.top - paneBox.top,
                right: dockBox.right - paneBox.left,
                bottom: dockBox.bottom - paneBox.top,
              }
            : null,
          narrow ? WHOLE_ZOOM.narrow : WHOLE_ZOOM.wide,
          WHOLE_ZOOM.min,
          narrow ? "top" : "centre",
          edge,
        );
      // A stage framed whole brings its name. The named node's own stage name comes too when that
      // costs at most 0.02 of zoom (design 3.4); narrower, the card alone keeps the top.
      const base = withStageNames(framedIds, stages);
      let placed = find(base);
      const own = stages.find((stage) => named.kind === "next" && stage.nodes.includes(named.node));
      if (!narrow && own !== undefined && !base.includes(stageNameId(own.id))) {
        const withOwn = find([...base, stageNameId(own.id)]);
        if (withOwn.whole && (!placed.whole || placed.zoom - withOwn.zoom <= 0.02))
          placed = withOwn;
      }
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
}: {
  step: NextStep;
  view: BusinessView;
  guidebookHref: string | undefined;
  onOpen: (id: string) => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const id = useId();
  const lines = nextPlaneLines(m, locale, step, view);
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
            {step.kind === "next" ? lines.line : <Phrases text={lines.line} />}
          </p>
        </div>
      </Card>
      <div className="flex flex-col gap-2">
        {step.kind === "next" ? (
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            iconTrailing={chevron}
            data-next-step-open=""
            onClick={() => onOpen(step.node)}
          >
            {fill(m.business.next.open, { node: nodeTitle(m, step.node) })}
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

/**
 * The pointer under the viewer's scroll region (design 6): in an N state, when the view shown is not
 * the one the walk names, the next step's node and action with the one control that shows that node's
 * view in its place; when the view is that node's own, nothing (its action is in the view). In a D or
 * X state, the guidebook link in every view. It stays in view because it sits outside the scroll.
 */
function ViewerPointer({
  step,
  view,
  shown,
  guidebookHref,
  onOpen,
}: {
  step: NextStep;
  view: BusinessView;
  shown: string;
  guidebookHref: string | undefined;
  onOpen: (id: string) => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const id = useId();
  if (step.kind === "next" && step.node === shown) return null;
  if (step.kind !== "next" && guidebookHref === undefined) return null;
  const lines = nextPlaneLines(m, locale, step, view);
  return (
    <Panel data-next-step-pointer="" role="group" aria-labelledby={id} className="mt-4 shrink-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {step.kind === "next" ? (
          <>
            <div className="flex min-w-0 flex-[1_1_14rem] flex-col gap-1">
              <p id={id} className="text-body-sm font-medium text-text-secondary">
                {fill(m.business.next.inView, { node: nodeTitle(m, step.node) })}
              </p>
              <p className="text-body-md">{lines.line}</p>
            </div>
            <Button variant="secondary" data-next-pointer-open="" onClick={() => onOpen(step.node)}>
              {fill(m.business.next.open, { node: nodeTitle(m, step.node) })}
            </Button>
          </>
        ) : (
          <>
            <p id={id} className="min-w-0 flex-[1_1_14rem] text-body-md">
              {lines.headline}
            </p>
            <Button variant="secondary" asChild>
              <a href={guidebookHref} data-next-pointer-open="">
                {m.business.board.openGuidebook}
              </a>
            </Button>
          </>
        )}
      </div>
    </Panel>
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
 * the word of its state, never a tint alone. Static rows, no Tab stop. The wrapper hides it under
 * 56 rem because the list's own recipe sets its display.
 */
function PathRail({ step, view }: { step: NextStep; view: BusinessView }) {
  const m = useMessages();
  return (
    <div className="hidden @4xl:block">
      <RowList as="ol" density="compact" aria-label={m.business.next.path}>
        {PATH_NODES.map((id: PathNodeId) => {
          const state = pathStateOf(view, step, id);
          const Glyph = RAIL_GLYPH[state];
          // The next row is a rest row (design row R1): its glyph, its weight and its word mark it, on
          // the ground of the others, so the view holds one primary bar, the control's.
          const next = state === "next";
          return (
            <Row
              key={id}
              data-path-node={id}
              data-path-state={state}
              {...(next ? { "aria-current": "step" as const } : {})}
              lead={<Glyph />}
              title={
                next ? <span className="text-label-md">{nodeTitle(m, id)}</span> : nodeTitle(m, id)
              }
              end={
                <span className={next ? "text-label-md" : "text-body-sm text-text-secondary"}>
                  {railWord(m, state)}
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
}: {
  node: Foundation;
  sources: LogoMarkControls["sources"] | undefined;
}) {
  const m = useMessages();
  switch (node.id) {
    case "identity-frame":
      return node.state === "given" && node.person !== null ? (
        <Own text={node.person} className="text-body-md line-clamp-3" />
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
        <Own text={node.statement.text} className="text-body-lg line-clamp-3" />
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
function NextTile({ step }: { step: Extract<NextStep, { kind: "next" }> }) {
  const m = useMessages();
  return (
    <Card variant="inverse" data-next-tile="">
      <p className="flex items-center gap-1 text-label-md">
        <RadioDotIcon />
        {m.business.next.title}
      </p>
      <p className="text-body-md font-medium">{nextActionLine(m, step)}</p>
    </Card>
  );
}

/**
 * What a card shows at rest (design 5.1 and 5.2): the state line first, then what the node holds,
 * then the next tile when the region names this node. A node that waits or was skipped shows its
 * state line only. The full text and the readings stay in the view.
 */
function CardRest({
  id,
  view,
  step,
  sources,
}: {
  id: string;
  view: BusinessView;
  step: NextStep;
  sources: LogoMarkControls["sources"] | undefined;
}) {
  const m = useMessages();
  const locale = useLocale();
  const tile = step.kind === "next" && step.node === id ? <NextTile step={step} /> : null;
  const found = view.foundation.find((n) => n.id === id);
  if (found !== undefined) {
    return (
      <div className="flex min-w-0 flex-col gap-2">
        <p className={FIELD_NOTE} data-node-state={found.state}>
          {foundationStateLine(m, locale, found)}
        </p>
        <FoundationValue node={found} sources={sources} />
        {tile}
      </div>
    );
  }
  const node = view.nodes.find((n) => n.id === id);
  if (node === undefined) return null;
  const given = node.fields.find((f) => f.answer !== null);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className={FIELD_NOTE} data-node-state={node.state}>
        {nodeStateLine(m, node.id, node.state)}
      </p>
      {node.id === "positioning" ? (
        node.gatePassed && view.positioning.statement !== null ? (
          <Own text={view.positioning.statement.text} className="text-body-md line-clamp-4" />
        ) : null
      ) : given?.answer == null ? null : (
        <div className="flex min-w-0 flex-col gap-1">
          <p className={FIELD_NOTE}>{fieldLabel(m, given.field)}</p>
          <Own text={given.answer.text} className="text-body-md line-clamp-3" />
        </div>
      )}
      {tile}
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
