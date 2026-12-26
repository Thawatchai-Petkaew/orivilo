"use client";

import { type BusinessView, type RunStepId } from "@orivilo/intent-engine";
import { useNodesInitialized, useReactFlow, useStore, useStoreApi } from "@xyflow/react";
import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { BUSINESS_POSITIONS } from "./business-graph";
import { findView, useFontCount, useHandTrace, usePersonMoves, whenHandsFree } from "./frame-view";
import type { Box } from "./board-places";
import type { Overview } from "./board-view";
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
  verbal: { wide: ["verbal", "core-idea", "identity-frame"], narrow: "verbal" },
  color: { wide: ["color", "identity-frame", "core-idea"], narrow: "color" },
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
  failed,
  free,
  overview,
  screen,
}: {
  /** What no floating part covers: read when a view is set, never a reason to set one. */
  free: Box;
  /** Where the whole brand may reach under it, read the same way. */
  overview: Overview;
  /** The screen `free` was worked out for: no view is set until the board has that size too. */
  screen: { w: number; h: number };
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
  /** The first step of the run that failed. */
  failed: RunStepId | undefined;
}) {
  const flow = useReactFlow();
  const store = useStoreApi();
  const ready = useNodesInitialized();
  const dom = useStore((s) => s.domNode);
  const width = useStore((s) => s.width);
  const height = useStore((s) => s.height);
  const narrow = width < WHOLE_NARROW_BELOW;
  // A phone shows one card: after a failed step, the one the page says it could not make. A wide
  // board holds the failed cards in its frame of the whole brand.
  const stuck = narrow && !working ? failed : undefined;
  const brand = working || stuck ? null : brandFrameIds(step, narrow, end);
  // The step that fails is the one that was under way, under a line that has grown: a new aim.
  const aim = brand === null ? (stuck ? `failed:${stuck}` : phase) : "whole";
  const fonts = useFontCount();
  const instance = useRef(flow);
  /** What the view on screen was framed for. */
  const framed = useRef<{ size: string; pane: string; aim: string; all: boolean } | null>(null);
  /** The view the last frame set, and whether its glide has ended. */
  const left = useRef<{ view: View; ended: boolean } | null>(null);
  const waiting = useRef<{ aim: string; stop: () => void } | null>(null);
  const ids = brand ?? runFrameIds(stuck ?? phase, narrow);
  const size = [width, height, narrow, fonts].join("|");
  const pane = `${width}x${height}`;
  const now = { aim, ids, mayMove, free, overview, size, pane, whole: brand !== null };
  const latest = useRef(now);
  useLayoutEffect(() => {
    instance.current = flow;
    latest.current = now;
  });

  useHandTrace();
  usePersonMoves(dom, () => {
    theirs.current = true;
  });
  // Tab to a card pans the board and cuts a glide off, which then never ends.
  useEffect(() => {
    if (!dom) return;
    const focus = (event: FocusEvent) => {
      // A control of a floating part moves no board: a press on the map's button leaves the run's say.
      if ((event.target as Element).closest(".react-flow__panel")) return;
      if (left.current?.ended === false) theirs.current = true;
    };
    dom.addEventListener("focusin", focus, true);
    return () => dom.removeEventListener("focusin", focus, true);
  }, [dom, theirs]);

  useEffect(
    () => () => {
      waiting.current?.stop();
      waiting.current = null;
    },
    [],
  );

  const initialized = flow.viewportInitialized;
  useEffect(() => {
    if (!ready || !initialized || !dom || width === 0 || height === 0) return;
    if (width !== screen.w || height !== screen.h) return;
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
        free: now.free,
        overview: now.overview,
        ids: now.ids,
        end: now.whole,
      });
      if (found === null) return;
      framed.current = { size: now.size, pane: now.pane, aim: now.aim, all: found.all };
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
    // of another size, unless a card is in the person's hands. A font that comes with a new step
    // waits with that step: its card has not been measured at its new height yet (ORV-394 row 4).
    const resized = framed.current?.pane !== pane;
    const grown = framed.current?.size !== size;
    if (resized || (grown && framed.current?.aim === aim)) {
      let stop = () => {};
      // Two frames: a card a font made higher is measured after the first.
      let frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          if (resized) show(0);
          else stop = whenHandsFree(dom, GLIDE_AFTER_MS, () => show(0));
        });
      });
      return () => {
        cancelAnimationFrame(frame);
        stop();
      };
    }
    const at = framed.current;
    if (at === null || (!grown && (at.all || at.aim === aim)) || waiting.current?.aim === aim)
      return;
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
  }, [
    ready,
    initialized,
    dom,
    width,
    height,
    size,
    pane,
    aim,
    mayMove,
    theirs,
    store,
    screen.w,
    screen.h,
  ]);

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
