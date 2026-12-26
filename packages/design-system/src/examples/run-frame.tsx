"use client";

import { type BusinessView, type RunStepId } from "@orivilo/intent-engine";
import { useNodesInitialized, useReactFlow, useStore, useStoreApi } from "@xyflow/react";
import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { BUSINESS_POSITIONS } from "./business-graph";
import { findView, useDockCover, useFontCount } from "./frame-view";
import { type FrameGraph, WHOLE_NARROW_BELOW } from "./next-step";
import { type RunHeld, stepsUnderWay } from "./node-mark";

/**
 * What the board frames while the run has the say, and the order its cards fill in (ORV-374,
 * ORV-368 design sections 3 and 4). The view follows the step under way: once per step, two seconds
 * after the step before it filled, and never after the person moved the board or opened a step.
 */

/** 2 s after a fill the view glides for 600 ms; the cards of one fill are 200 ms apart (design 3). */
export const GLIDE_AFTER_MS = 2_000;
export const GLIDE_MS = 600;
export const FILL_STEP_MS = 200;
/** From this zoom on, a board that shows every card stays for the whole run. */
const ALL_ZOOM = 0.6;
/** In a pane under 640 px no frame goes under this zoom: the words stay readable (design 4). */
const NARROW_ZOOM = 0.6;

/** The frames of design section 4, per step: from 640 px wide, and narrower. */
const FRAMES: Record<RunStepId, { wide: readonly string[]; narrow: string }> = {
  positioning: {
    wide: ["positioning", "situation", "business-core", "audience", "competitive-frame"],
    narrow: "positioning",
  },
  brand: { wide: ["positioning", "identity-frame", "core-idea"], narrow: "identity-frame" },
  logo: {
    wide: ["core-idea", "name", "color", "typography", "logo-type", "logo-mark"],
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
  marks,
  stages,
  theirs,
  mayMove,
}: {
  phase: RunStepId;
  /** How each node stands, by id: `making`, `draft:ai`, `draft:rules`, `plain` and so on. */
  marks: Readonly<Record<string, string>>;
  stages: FrameGraph["stages"];
  /** True once the person panned or zoomed: the view is theirs until the page is loaded again. */
  theirs: RefObject<boolean>;
  /** False once a step was opened. */
  mayMove: boolean;
}) {
  const flow = useReactFlow();
  const store = useStoreApi();
  const ready = useNodesInitialized();
  const dom = useStore((s) => s.domNode);
  const width = useStore((s) => s.width);
  const height = useStore((s) => s.height);
  const narrow = width < WHOLE_NARROW_BELOW;
  const fonts = useFontCount();
  const cover = useDockCover(dom, ready);
  const instance = useRef(flow);
  /** What the view on screen was framed for. */
  const framed = useRef<{ size: string; phase: RunStepId; all: boolean } | null>(null);
  /** The view the last frame set, and whether its glide has ended. */
  const left = useRef<{ view: View; ended: boolean } | null>(null);
  const waiting = useRef<{ phase: RunStepId; timer: ReturnType<typeof setTimeout> } | null>(null);
  const latest = useRef({ phase, narrow, cover, mayMove });
  useLayoutEffect(() => {
    instance.current = flow;
    latest.current = { phase, narrow, cover, mayMove };
  });

  useEffect(() => {
    if (!dom) return;
    const mine = () => {
      theirs.current = true;
    };
    let from: { x: number; y: number } | null = null;
    const down = (event: PointerEvent) => {
      from = { x: event.clientX, y: event.clientY };
    };
    // A press on the dock's buttons zooms or fits, by pointer or by key. It can cut a glide off,
    // which then never ends, so the compare below would not see it.
    const click = (event: MouseEvent) => {
      if ((event.target as Element).closest(".react-flow__panel button")) mine();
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
    dom.addEventListener("click", click, options);
    // A double click zooms, and cuts a glide off the same way.
    dom.addEventListener("dblclick", mine, options);
    return () => listening.abort();
  }, [dom, theirs]);

  useEffect(
    () => () => {
      if (waiting.current !== null) clearTimeout(waiting.current.timer);
      waiting.current = null;
    },
    [],
  );

  const initialized = flow.viewportInitialized;
  const size = [width, height, narrow, fonts, cover].join("|");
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
      const find = (ids: readonly string[], zmin?: number) =>
        findView({
          store,
          dom,
          narrow: now.narrow,
          cover: now.cover,
          ids,
          named: null,
          stages,
          zmin,
        });
      const every = find([...store.getState().nodeLookup.keys()], ALL_ZOOM);
      // A narrow frame never goes under the floor: its one card then stands alone (design 4).
      const placed = every.whole
        ? every
        : find(runFrameIds(now.phase, now.narrow), now.narrow ? NARROW_ZOOM : undefined);
      framed.current = { size, phase: now.phase, all: every.whole };
      const view = { x: placed.x, y: placed.y, zoom: placed.zoom };
      const aim = { view, ended: false };
      left.current = aim;
      // Ended when the board says so: in a hidden tab no frame comes while the clock runs on.
      void instance.current
        .setViewport(
          view,
          // Linear: the smooth path zooms out on the way.
          { duration, interpolate: "linear" },
        )
        .then(() => {
          aim.ended = true;
        });
    };
    // The first view, and a pane, a font or a dock of another size, take their place at once.
    if (framed.current === null || framed.current.size !== size) {
      const frame = requestAnimationFrame(() => show(0));
      return () => cancelAnimationFrame(frame);
    }
    if (framed.current.all || framed.current.phase === phase || waiting.current?.phase === phase)
      return;
    if (waiting.current !== null) clearTimeout(waiting.current.timer);
    waiting.current = {
      phase,
      timer: setTimeout(() => {
        waiting.current = null;
        // A hidden tab takes its place at once: it draws no frame to glide with.
        show(reduced() || dom.ownerDocument.hidden ? 0 : GLIDE_MS);
      }, GLIDE_AFTER_MS),
    };
  }, [ready, initialized, dom, width, height, size, phase, mayMove, theirs, stages, store]);

  // A card takes its final size at once; what it holds fades in (design 3, M2 to M6).
  const before = useRef(marks);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = marks;
    if (!dom || was === marks || reduced()) return;
    const at = framed.current;
    const glide =
      latest.current.mayMove && !theirs.current && at !== null && !at.all && at.phase !== phase;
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
  }, [dom, marks, phase, theirs]);
  return null;
}
