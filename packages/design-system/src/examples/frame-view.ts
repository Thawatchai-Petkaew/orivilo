"use client";

import { useStoreApi } from "@xyflow/react";
import { useEffect, useState } from "react";
import { FAR_ZOOM } from "../components/canvas-board/CanvasBoard";
import { firstView, type View } from "./board-view";
import { FAR_NAME, wholePadding } from "./next-step";

/**
 * What the two framers of the board read from the drawn board (ORV-346 design 3.4, ORV-368 design
 * section 4): the first view of the board, the fonts and the height the dock covers.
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

/**
 * A person is in the middle of something on a card: a card's menu is open, or a card or a control of
 * one holds the key focus. The board never moves by itself then (ORV-380).
 */
export function cardInHand(dom: HTMLElement): boolean {
  if (document.querySelector("[data-node-menu]") !== null) return true;
  const held = document.activeElement;
  return (
    held !== null &&
    dom.contains(held) &&
    held.closest(".react-flow__node") !== null &&
    held.matches(":focus-visible")
  );
}

/** Runs `move` once no card is in hand, looking again every `wait` ms; the stop is returned. */
export function whenHandsFree(dom: HTMLElement, wait: number, move: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const look = () => {
    if (cardInHand(dom)) timer = setTimeout(look, wait);
    else move();
  };
  look();
  return () => clearTimeout(timer);
}

/**
 * The first view (`firstView` of `board-view.ts`, ORV-379 design section 5), from the boxes as they
 * are measured now, in the pane less its padding and the dock. `all` says that it shows every card.
 */
export function findView({
  store,
  narrow,
  cover,
  ids,
  end = false,
}: {
  store: ReturnType<typeof useStoreApi>;
  narrow: boolean;
  cover: number;
  /** The framed set, the named card first. */
  ids: readonly string[];
  /** The run is over: the brand is seen as a whole. */
  end?: boolean | undefined;
}): { view: View; all: boolean } | null {
  const { nodeLookup, width, height } = store.getState();
  const cards = [...nodeLookup.values()].map((n) => ({
    id: n.id,
    x: n.internals.positionAbsolute.x,
    y: n.internals.positionAbsolute.y,
    w: n.measured.width ?? 0,
    h: n.measured.height ?? 0,
  }));
  const pad = wholePadding(narrow, cover);
  const free = {
    x: pad.left,
    y: pad.top,
    w: width - pad.left - pad.right,
    h: height - pad.top - pad.bottom,
  };
  const view = firstView({
    cards,
    framed: ids,
    free,
    // From far a card keeps its name over it, at one size on screen.
    name: (zoom) => (zoom < FAR_ZOOM ? FAR_NAME : 0),
    end,
  });
  if (view === null) return null;
  const all = cards.every(
    (c) =>
      c.x * view.zoom + view.x >= free.x - 0.5 &&
      (c.x + c.w) * view.zoom + view.x <= free.x + free.w + 0.5 &&
      c.y * view.zoom + view.y >= free.y - 0.5 &&
      (c.y + c.h) * view.zoom + view.y <= free.y + free.h + 0.5,
  );
  return { view, all };
}
