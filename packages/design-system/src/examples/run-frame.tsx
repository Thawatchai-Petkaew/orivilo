"use client";

import { type BusinessView, type RunStepId } from "@orivilo/intent-engine";
import { useNodesInitialized, useReactFlow, useStore, useStoreApi } from "@xyflow/react";
import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { BUSINESS_POSITIONS } from "./business-graph";
import { findView, useDockCover, useFontCount, whenHandsFree } from "./frame-view";
import { brandFrameIds, type DraftedNextStep, WHOLE_NARROW_BELOW } from "./next-step";
import { type RunHeld, stepsUnderWay } from "./node-mark";

/**
 * What the board frames while the run has the say, and the order its cards fill in (ORV-374,
 * ORV-368 design sections 3 and 4). The view follows the step under way: once per step, two seconds
 * after the step before it filled, and never after the person moved the board or opened a step, nor
 * while a card is in their hands. With the run over, or no step next, it shows the brand as a whole
 * (`brandFrameIds`).
 */

/** 2 s after a fill the view glides for 600 ms; the cards of one fill are 200 ms apart (design 3). */
export const GLIDE_AFTER_MS = 2_000;
export const GLIDE_MS = 600;
export const FILL_STEP_MS = 200;
/** The frames of design section 4, per step, the card it is about first: from 640 px wide, and narrower. */
const FRAMES: Record<RunStepId, { wide: readonly string[]; narrow: string }> = {
  positioning: {
    wide: ["positioning", "business-core", "audience", "competitive-frame", "situation"],
    narrow: "positioning",
  },
  brand: { wide: ["identity-frame", "positioning", "core-idea"], narrow: "identity-frame" },
  logo: {
    wide: ["logo-mark", "core-idea", "logo-type", "name", "color", "typography"],
    narrow: "logo-mark",
  },
};

/**
 * What the cards, the rows, the slot and the camera go by, which is not always what the region says:
 * after the server refused, no card says AI is working (ORV-374 D26); after a stop it did not take,
 * the step under way keeps its ring and no other gets one (D21).
 */
export function heldForMarks(held: RunHeld, stopLost = false): RunHeld {
  if (stopLost) return { halted: null, pending: "stop" };
  return held.halted === "refused" ? { halted: "unreachable", pending: null, refused: true } : held;
}

/** The step under way, else the first one the run could still make, else the end. */
export function runPhaseOf(view: BusinessView, held: RunHeld): RunStepId {
  const open = view.run?.steps.find(
    (s) => s.state === "ready" || s.state === "running" || s.state === "failed",
  );
  return stepsUnderWay(view, held)[0] ?? view.run?.next ?? open?.id ?? "logo";
}

export const runFrameIds = (phase: RunStepId, narrow: boolean): string[] =>
  narrow ? [FRAMES[phase].narrow] : [...FRAMES[phase].wide];

/** Which of `now` just filled, in the order they fade in, with each one's delay. */
export function fillOrder(
  before: Readonly<Record<string, string>>,
  now: Readonly<Record<string, string>>,
  glide: boolean,
): { id: string; delay: number }[] {
  const at = (id: string) => BUSINESS_POSITIONS[id as keyof typeof BUSINESS_POSITIONS];
  const fresh = Object.keys(now)
    .filter(
      (id) => now[id]?.startsWith("draft") && (before[id] === "making" || before[id] === "plain"),
    )
    .sort((a, b) => at(a).x - at(b).x || at(a).y - at(b).y);
  // With no glide to come, all go left to right. Before one, what AI did not make waits for it.
  const first = glide ? fresh.filter((id) => now[id] === "draft:ai") : fresh;
  return [
    ...first.map((id, i) => ({ id, delay: i * FILL_STEP_MS })),
    ...fresh
      .filter((id) => !first.includes(id))
      .map((id, i) => ({ id, delay: GLIDE_AFTER_MS + GLIDE_MS + i * FILL_STEP_MS })),
  ];
}

/** Where the board stands: the pan and the zoom. */
type View = { x: number; y: number; zoom: number };
const sameView = (a: View, b: View) =>
  Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.zoom - b.zoom) < 0.001;

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A duration token as milliseconds: "200ms" or ".2s". */
const msOf = (value: string) => parseFloat(value) * (value.trim().endsWith("ms") ? 1 : 1000) || 0;

export function RunFrame({
  phase,
  step,
  working,
  marks,
  theirs,
  mayMove,
  end,
}: {
  phase: RunStepId;
  step: DraftedNextStep;
  /** A step of the run is under way: its frame stands, whatever the next step says. */
  working: boolean;
  /** How each node stands, by id: `making`, `draft:ai`, `draft:rules`, `plain` and so on. */
  marks: Readonly<Record<string, string>>;
  /** True once the person panned or zoomed: the view is theirs until the page is loaded again. */
  theirs: RefObject<boolean>;
  /** False once a step was opened. */
  mayMove: boolean;
  /** The run is over, so a first view shows the brand as a whole. */
  end: boolean;
}) {
  const flow = useReactFlow();
  const store = useStoreApi();
  const ready = useNodesInitialized();
  const dom = useStore((s) => s.domNode);
  const width = useStore((s) => s.width);
  const height = useStore((s) => s.height);
  const narrow = width < WHOLE_NARROW_BELOW;
  // A failed step is the run's to show, so a run that ended on one is not over for the frame.
  const brand = working ? null : brandFrameIds(step, narrow, end);
  const aim = brand === null ? phase : "whole";
  const fonts = useFontCount();
  const cover = useDockCover(dom, ready);
  const instance = useRef(flow);
  /** What the view on screen was framed for. */
  const framed = useRef<{ size: string; pane: string; aim: string; all: boolean } | null>(null);
  /** The view the last frame set, and whether its glide has ended. */
  const left = useRef<{ view: View; ended: boolean } | null>(null);
  const waiting = useRef<{ aim: string; stop: () => void } | null>(null);
  const ids = brand ?? runFrameIds(phase, narrow);
  const latest = useRef({ aim, ids, narrow, cover, mayMove, whole: end || brand !== null });
  useLayoutEffect(() => {
    instance.current = flow;
    latest.current = { aim, ids, narrow, cover, mayMove, whole: end || brand !== null };
  });

  useEffect(() => {
    if (!dom) return;
    const mine = () => {
      theirs.current = true;
    };
    let from: { x: number; y: number } | null = null;
    const down = (event: PointerEvent) => {
      // A press on a zoom or fit button of the dock; showing the small map moves nothing.
      if ((event.target as Element).closest('.react-flow__panel [data-command^="board.zoom"]'))
        mine();
      from = { x: event.clientX, y: event.clientY };
    };
    const move = (event: PointerEvent) => {
      if (from === null || event.buttons === 0) return;
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) > 4) mine();
    };
    const key = (event: KeyboardEvent) => {
      if (/^(Arrow|\+$|-$|=$|0$)/.test(event.key)) mine();
    };
    // Tab to a card pans the board and cuts a glide off, which then never ends.
    const focus = () => {
      if (left.current?.ended === false) mine();
    };
    const listening = new AbortController();
    const options = { capture: true, signal: listening.signal };
    dom.addEventListener("wheel", mine, { ...options, passive: true });
    dom.addEventListener("pointerdown", down, options);
    dom.addEventListener("pointermove", move, options);
    dom.addEventListener("keydown", key, options);
    dom.addEventListener("focusin", focus, options);
    return () => listening.abort();
  }, [dom, theirs]);

  useEffect(
    () => () => {
      waiting.current?.stop();
      waiting.current = null;
    },
    [],
  );

  const initialized = flow.viewportInitialized;
  const size = [width, height, narrow, fonts, cover].join("|");
  const pane = `${width}x${height}`;
  useEffect(() => {
    if (!ready || !initialized || !dom || width === 0 || height === 0) return;
    if (!mayMove || theirs.current) return;
    const show = (duration: number) => {
      const now = latest.current;
      if (!now.mayMove || theirs.current) return;
      // Any other view than the one set here is the person's doing, however they moved it: a key,
      // the dock, or the pan that follows Tab to a card (ORV-374 D37).
      const set = left.current;
      if (set?.ended && !sameView(instance.current.getViewport(), set.view)) {
        theirs.current = true;
        return;
      }
      const found = findView({
        store,
        narrow: now.narrow,
        cover: now.cover,
        ids: now.ids,
        end: now.whole,
      });
      if (found === null) return;
      framed.current = { size, pane, aim: now.aim, all: found.all };
      const to = { view: found.view, ended: false };
      left.current = to;
      // Ended when the board says so: in a hidden tab no frame comes while the clock runs on.
      void instance.current
        .setViewport(
          found.view,
          // Linear: the smooth path zooms out on the way.
          { duration, interpolate: "linear" },
        )
        .then(() => {
          to.ended = true;
        });
    };
    // The first view, and a pane of another size, take their place at once. So does a font or a dock
    // of another size, unless a card is in the person's hands.
    if (framed.current === null || framed.current.size !== size) {
      const resized = framed.current?.pane !== pane;
      let stop = () => {};
      const frame = requestAnimationFrame(() => {
        if (resized) show(0);
        else stop = whenHandsFree(dom, GLIDE_AFTER_MS, () => show(0));
      });
      return () => {
        cancelAnimationFrame(frame);
        stop();
      };
    }
    if (framed.current.all || framed.current.aim === aim || waiting.current?.aim === aim) return;
    waiting.current?.stop();
    let stop = () => {};
    const timer = setTimeout(() => {
      stop = whenHandsFree(dom, GLIDE_AFTER_MS, () => {
        waiting.current = null;
        // A hidden tab takes its place at once: it draws no frame to glide with.
        show(reduced() || dom.ownerDocument.hidden ? 0 : GLIDE_MS);
      });
    }, GLIDE_AFTER_MS);
    waiting.current = {
      aim,
      stop: () => {
        clearTimeout(timer);
        stop();
      },
    };
  }, [ready, initialized, dom, width, height, size, pane, aim, mayMove, theirs, store]);

  // A card takes its final size at once; what it holds fades in (design 3, M2 to M6).
  const before = useRef(marks);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = marks;
    if (!dom || was === marks || reduced()) return;
    const at = framed.current;
    const glide =
      latest.current.mayMove &&
      !theirs.current &&
      at !== null &&
      !at.all &&
      at.aim !== latest.current.aim;
    for (const { id, delay } of fillOrder(was, marks, glide)) {
      const held = dom.querySelector<HTMLElement>(
        `.react-flow__node[data-id="${id}"] [data-card-rest]`,
      );
      if (!held) continue;
      const style = getComputedStyle(held);
      held.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: msOf(style.getPropertyValue("--ds-motion-overlay-duration")),
        easing: style.getPropertyValue("--ds-motion-easing").trim() || "ease-out",
        delay,
        fill: "backwards",
        id: "run-fill",
      });
    }
  }, [dom, marks, aim, theirs]);
  return null;
}
