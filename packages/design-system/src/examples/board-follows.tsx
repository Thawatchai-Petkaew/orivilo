"use client";

import { useReactFlow, useStore, useStoreApi } from "@xyflow/react";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { FAR_ZOOM } from "../components/canvas-board/CanvasBoard";
import { centreOn, FAR_NAME, leastPanTo, type PanZoom } from "./next-step";

/** How long a pan to an opened node takes (design 4). */
const PAN_MS = 200;

/** The step that was opened; `seq` counts openings, so the same node opened again is a new one. */
export interface StepAim {
  id: string;
  from: "node" | "list";
  seq: number;
}

/**
 * The board beside the step panel (ORV-367 design section 4), drawn inside the board whose view it
 * moves. Once a step was opened, the cards keep their place in the window when the pane's start edge
 * moves (B1, B4). After an opening the view goes to the node: from its card by the least pan (B1),
 * from the list to the middle of the free part (B2). A save moves nothing (B3).
 */
export function BoardFollows({ aim }: { aim: StepAim | null }) {
  const flow = useReactFlow();
  const store = useStoreApi();
  const dom = useStore((s) => s.domNode);
  const instance = useRef(flow);
  const opened = useRef(false);
  const latest = useRef(aim);
  // Where a pan still under way is heading: a move made meanwhile starts from there, not half way.
  const heading = useRef<{ to: PanZoom; until: number } | null>(null);
  const view = useCallback((): PanZoom => {
    const pan = heading.current;
    if (pan !== null && performance.now() < pan.until) return pan.to;
    const [x, y, zoom] = store.getState().transform;
    return { x, y, zoom };
  }, [store]);
  useLayoutEffect(() => {
    instance.current = flow;
    latest.current = aim;
    if (aim !== null) opened.current = true;
  });
  useEffect(() => {
    if (!dom) return;
    let left = dom.getBoundingClientRect().left;
    const observer = new ResizeObserver(() => {
      const now = dom.getBoundingClientRect().left;
      const moved = now - left;
      left = now;
      if (!opened.current || moved === 0) return;
      const { x, y, zoom } = view();
      heading.current = null;
      void instance.current.setViewport({ x: x - moved, y, zoom }, { duration: 0 });
    });
    observer.observe(dom);
    return () => observer.disconnect();
  }, [dom, view]);
  useEffect(() => {
    if (!dom || latest.current === null) return;
    const { id, from } = latest.current;
    // Two frames: the first lays out the new column and keeps the cards in place.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const node = store.getState().nodeLookup.get(id);
        if (!node) return;
        const at = view();
        const { zoom } = at;
        const paneBox = dom.getBoundingClientRect();
        const dock = dom.querySelector<HTMLElement>(".react-flow__panel.bottom");
        const cover = dock ? Math.max(0, paneBox.bottom - dock.getBoundingClientRect().top) : 0;
        // The run's floating line covers the pane's head: an opened card stays clear of it.
        const float = dom.closest("[data-board-box]")?.querySelector("[data-run-float]");
        const head = float ? Math.max(0, float.getBoundingClientRect().bottom - paneBox.top) : 0;
        const card = {
          id,
          x: node.internals.positionAbsolute.x,
          y: node.internals.positionAbsolute.y,
          w: node.measured.width ?? 0,
          h: node.measured.height ?? 0,
          // From far a card opened from the board keeps its name over it; the list zooms in.
          label: from === "node" && zoom < FAR_ZOOM ? FAR_NAME : 0,
        };
        const pane = { w: paneBox.width, h: paneBox.height };
        const next =
          from === "node"
            ? leastPanTo(card, at, pane, cover, head)
            : centreOn(card, pane, cover, zoom, head);
        if (next.x === at.x && next.y === at.y && next.zoom === zoom) return;
        const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : PAN_MS;
        heading.current = { to: next, until: performance.now() + duration };
        // Linear: the smooth path zooms out on the way, and a pan must keep its zoom.
        void instance.current.setViewport(next, { duration, interpolate: "linear" });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [aim?.seq, dom, store, view]);
  return null;
}
