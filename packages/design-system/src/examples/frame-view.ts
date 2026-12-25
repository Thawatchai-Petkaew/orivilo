"use client";

import { useStoreApi } from "@xyflow/react";
import { useEffect, useState } from "react";
import {
  type CardBox,
  type FrameGraph,
  stageNameBoxes,
  stageNameId,
  WHOLE_ZOOM,
  wholeCardView,
  wholePadding,
  type WholeView,
  withStageNames,
} from "./next-step";

/**
 * What the two framers of the board read from the drawn board (ORV-346 design 3.4, ORV-368 design
 * section 4): the view that shows a set of cards whole, the fonts and the height the dock covers.
 */

/** A count that grows when a font arrives: it changes a card's lines and the dock's buttons. */
export function useFontCount(): number {
  const [fonts, setFonts] = useState(0);
  useEffect(() => {
    const again = () => setFonts((n) => n + 1);
    void document.fonts.ready.then(again);
    document.fonts.addEventListener("loadingdone", again);
    return () => document.fonts.removeEventListener("loadingdone", again);
  }, []);
  return fonts;
}

/**
 * How much of the pane's foot the dock covers. Only its height is kept as state: its width follows
 * the zoom's own figure, which must not frame the board again.
 */
export function useDockCover(dom: HTMLElement | null, ready: boolean): number {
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
  return cover;
}

/** The view of `wholeCardView` for `ids`, from the boxes as they are measured now. */
export function findView({
  store,
  dom,
  narrow,
  cover,
  ids,
  named,
  stages,
  zmin = WHOLE_ZOOM.min,
}: {
  store: ReturnType<typeof useStoreApi>;
  dom: HTMLElement;
  narrow: boolean;
  cover: number;
  ids: readonly string[];
  /** The node whose stage name comes too when that costs little. */
  named: string | null;
  stages: FrameGraph["stages"];
  zmin?: number | undefined;
}): WholeView {
  const { nodeLookup, transform, width, height } = store.getState();
  // A label keeps its size on screen at any zoom under 1, and grows with the zoom above it.
  const label = dom.querySelector<HTMLElement>(".react-flow__node .ds-node__label");
  const labelHeight = label ? label.getBoundingClientRect().height / Math.max(1, transform[2]) : 0;
  const cards: CardBox[] = [...nodeLookup.values()].map((n) => ({
    id: n.id,
    x: n.internals.positionAbsolute.x,
    y: n.internals.positionAbsolute.y,
    w: n.measured.width ?? 0,
    h: n.measured.height ?? 0,
    label: labelHeight,
  }));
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
      zmin,
      narrow ? "top" : "centre",
      edge,
    );
  // A stage framed whole brings its name. The named node's own stage name comes too when that
  // costs at most 0.02 of zoom (design 3.4); narrower, the card alone keeps the top.
  const base = withStageNames(ids, stages);
  const placed = find(base);
  const own = stages.find((stage) => named !== null && stage.nodes.includes(named));
  if (!narrow && own !== undefined && !base.includes(stageNameId(own.id))) {
    const withOwn = find([...base, stageNameId(own.id)]);
    if (withOwn.whole && (!placed.whole || placed.zoom - withOwn.zoom <= 0.02)) return withOwn;
  }
  return placed;
}
