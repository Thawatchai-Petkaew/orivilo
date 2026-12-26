"use client";

import { useStoreApi } from "@xyflow/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FAR_ZOOM } from "../components/canvas-board/CanvasBoard";
import type { Box } from "./board-places";
import { ALL_READ, type Card, firstView, type Overview, type View } from "./board-view";
import { FAR_NAME, PART_OVER, WHOLE_NARROW_BELOW } from "./next-step";

/**
 * What the two framers of the board read from the drawn board (ORV-346 design 3.4, ORV-368 design
 * section 4): the first view of the board, the fonts, and whether a card is in a person's hand.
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

/** A key or a press, as far as it says how a person gets about. */
export interface Press {
  type: string;
  key?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  /** It was used inside a card's open menu. */
  inMenu?: boolean;
}

/** Keys that take nobody to a card: Escape only leaves, the others change another key. */
const NO_TRAVEL = /^(Escape|Shift|Control|Alt|Meta|CapsLock)$/;

/**
 * Whether the person gets about by key after this event, given how it was before (ORV-380, ORV-379
 * design section 5). A press of a mouse, a finger or a pen says no. A key says yes, but for Escape,
 * a modifier, a shortcut and a key used inside an open menu, which leave it as it was.
 */
export function cameByKey(was: boolean, event: Press): boolean {
  if (event.type === "pointerdown") return false;
  if (event.inMenu || event.ctrlKey || event.metaKey || NO_TRAVEL.test(event.key ?? "")) return was;
  return true;
}

// One person, one page. True until a press: focus that moves with no key and no press is not a
// mouse's or a finger's.
let byKey = true;

/** Listens from the first framer on, so that a press is known when a card is looked at. */
export function useHandTrace() {
  useEffect(() => {
    const listening = new AbortController();
    const trace = (event: Event) => {
      const { type, key, ctrlKey, metaKey } = event as KeyboardEvent;
      const inMenu =
        event.target instanceof Element && event.target.closest("[data-node-menu]") !== null;
      byKey = cameByKey(byKey, { type, key, ctrlKey, metaKey, inMenu });
    };
    const options = { capture: true, signal: listening.signal };
    document.addEventListener("keydown", trace, options);
    document.addEventListener("pointerdown", trace, options);
    return () => listening.abort();
  }, []);
}

/**
 * A card is in hand: a card's menu is open, or a card or a control of one holds focus the person
 * came to by key. The board never moves by itself then (ORV-380).
 */
export function cardInHand(dom: HTMLElement): boolean {
  if (document.querySelector("[data-node-menu]") !== null) return true;
  const held = document.activeElement;
  return (
    byKey &&
    held !== null &&
    dom.contains(held) &&
    held.closest(".react-flow__node") !== null &&
    held.matches(":focus-visible")
  );
}

/**
 * Calls `moved` when the person moves the board: a wheel, a drag, a key that pans or zooms, or a
 * zoom button.
 */
export function usePersonMoves(dom: HTMLElement | null, moved: () => void) {
  const latest = useRef(moved);
  useLayoutEffect(() => {
    latest.current = moved;
  });
  useEffect(() => {
    if (!dom) return;
    const mine = () => latest.current();
    let from: { x: number; y: number } | null = null;
    const down = (event: PointerEvent) => {
      from = { x: event.clientX, y: event.clientY };
    };
    // A press on a zoom or fit button of the dock, by pointer or by key; showing the small map moves
    // nothing. It can cut a glide off, which then never ends, so no compare of views would see it.
    const click = (event: MouseEvent) => {
      if ((event.target as Element).closest('.react-flow__panel [data-command^="board.zoom"]'))
        mine();
    };
    const move = (event: PointerEvent) => {
      if (from === null || event.buttons === 0) return;
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) > 4) mine();
    };
    const key = (event: KeyboardEvent) => {
      if (/^(Arrow|\+$|-$|=$|0$)/.test(event.key)) mine();
    };
    const listening = new AbortController();
    const options = { capture: true, signal: listening.signal };
    dom.addEventListener("wheel", mine, { ...options, passive: true });
    dom.addEventListener("pointerdown", down, options);
    dom.addEventListener("pointermove", move, options);
    dom.addEventListener("keydown", key, options);
    dom.addEventListener("click", click, options);
    // A double click on the canvas zooms nothing here, but its press cuts a glide off the same way.
    // One on a floating part's button is two presses of it, which the click above already reads.
    const twice = (event: MouseEvent) => {
      if (!(event.target as Element).closest(".react-flow__panel")) mine();
    };
    dom.addEventListener("dblclick", twice, options);
    return () => listening.abort();
  }, [dom]);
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

/** The cards of the board as they are measured now, in board px. */
export function cardsOf(store: ReturnType<typeof useStoreApi>): Card[] {
  return [...store.getState().nodeLookup.values()].map((n) => ({
    id: n.id,
    x: n.internals.positionAbsolute.x,
    y: n.internals.positionAbsolute.y,
    w: n.measured.width ?? 0,
    h: n.measured.height ?? 0,
  }));
}

/**
 * The first view (`firstView` of `board-view.ts`, ORV-379 design section 5), from the boxes as they
 * are measured now, in the part of the board that no floating part covers. `all` says that it shows
 * every card at a size that reads, and `count` how many cards stand whole and clear in it.
 */
export function findView({
  store,
  free,
  ids,
  end = false,
  overview,
}: {
  store: ReturnType<typeof useStoreApi>;
  /** What no part covers, in px of the board (`placesOf`). */
  free: Box;
  /** The framed set, the named card first. */
  ids: readonly string[];
  /** The run is over: the brand is seen as a whole. */
  end?: boolean | undefined;
  /** Where the whole brand may reach under the free part, at the end. */
  overview: Overview;
}): { view: View; all: boolean; count: number } | null {
  const cards = cardsOf(store);
  // A phone shows one card, with no part's name over it (ORV-394 design 1.6 and 2.6).
  const wide = store.getState().width >= WHOLE_NARROW_BELOW;
  const view = firstView({
    cards,
    framed: ids,
    free,
    // From far a card keeps its name over it, at one size on screen. At the end the names of the
    // parts stand over those (ORV-394 design 2.6).
    name: (zoom) =>
      (zoom < FAR_ZOOM ? FAR_NAME : 0) +
      (end && wide ? Math.max(PART_OVER.screen, PART_OVER.board * zoom) : 0),
    end,
    all: !end || wide,
    overview,
  });
  if (view === null) return null;
  const foot = end ? overview.foot : free.y + free.h;
  const inside = cards.filter(
    (c) =>
      c.x * view.zoom + view.x >= free.x - 0.5 &&
      (c.x + c.w) * view.zoom + view.x <= free.x + free.w + 0.5 &&
      c.y * view.zoom + view.y >= free.y - 0.5 &&
      (c.y + c.h) * view.zoom + view.y <= foot + 0.5,
  );
  // What a person sees of them: none that a floating part of the foot stands on.
  const floating = overview.box ? [...overview.under, overview.box] : overview.under;
  const seen = inside.filter((c) =>
    floating.every(
      (part) =>
        (c.x + c.w) * view.zoom + view.x <= part.x ||
        c.x * view.zoom + view.x >= part.x + part.w ||
        (c.y + c.h) * view.zoom + view.y <= part.y,
    ),
  );
  return {
    view,
    all: inside.length === cards.length && view.zoom >= ALL_READ,
    count: seen.length,
  };
}
