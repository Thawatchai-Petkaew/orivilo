"use client";

import { useReactFlow, useStore, useStoreApi } from "@xyflow/react";
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { FAR_ZOOM } from "../components/canvas-board/CanvasBoard";
import type { Box } from "./board-places";
import { boardMove, type BoardEvent, type Card, type View } from "./board-view";
import { BUSINESS_STAGES } from "./business-graph";
import { cardsOf } from "./frame-view";
import { FAR_NAME } from "./next-step";

/** How long a move to a card takes (design section 5). */
const MOVE_MS = 200;
/** A list that opened or a panel made wider is answered once it has stood this long. */
const SETTLE_MS = 150;

/** The step that was opened; `seq` counts openings, so the same node opened again is a new one. */
export interface StepAim {
  id: string;
  from: "node" | "list";
  seq: number;
}

/** A press on a part of the board; `seq` counts presses, `focus` puts focus on its first card. */
export interface PartAim {
  stage: string;
  seq: number;
  focus: boolean;
}

/**
 * The moves that bring a card into the free part (ORV-379 design section 5: V1, V2, V4, V5 and V6),
 * drawn inside the board whose view they move. Nothing moves when a panel or the list closes.
 */
export function BoardFollows({
  aim,
  part,
  free,
  still,
  list,
  quiet,
  covered,
  moving,
  onPart,
}: {
  /** The open step, or null. */
  aim: StepAim | null;
  part: PartAim | null;
  /** What no part covers, in px of the board. */
  free: Box;
  /** The same as if the chat's conversation were folded: a chat that opens moves nothing (V9). */
  still: Box;
  /** The list of steps stands beside the board. */
  list: boolean;
  /** True while the screen puts focus back on a card: that focus moves nothing. */
  quiet: RefObject<boolean>;
  /** True from an opening until the board has reached the card it moves to. */
  moving: RefObject<boolean>;
  /** Something covers the board: a move takes its place at once. */
  covered: boolean;
  /** A part was framed: the view is the person's from then on. */
  onPart: () => void;
}) {
  const flow = useReactFlow();
  const store = useStoreApi();
  const dom = useStore((s) => s.domNode);
  const latest = useRef({ flow, aim, free, still, onPart, covered });
  useLayoutEffect(() => {
    latest.current = { flow, aim, free, still, onPart, covered };
  });

  const move = useCallback(
    (event: (cards: Card[]) => BoardEvent | null) => {
      const { flow, free, still, covered } = latest.current;
      const cards = cardsOf(store);
      const what = event(cards);
      if (what === null) return;
      const [x, y, zoom] = store.getState().transform;
      const view: View = { x, y, zoom };
      const to = boardMove(what, {
        view,
        free,
        still,
        cards,
        name: (at) => (at < FAR_ZOOM ? FAR_NAME : 0),
      });
      if (to === null) {
        moving.current = false;
        return;
      }
      // Behind what covers the board nobody sees a glide, and focus comes back to a card in place.
      const atOnce = covered || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      // Linear: the smooth path zooms out on the way, and a move must keep its zoom.
      void flow
        .setViewport(to, { duration: atOnce ? 0 : MOVE_MS, interpolate: "linear" })
        .then(() => {
          moving.current = false;
        });
    },
    [store, moving],
  );
  const toCard = useCallback(
    (kind: "press" | "open" | "room" | "focus", id: string) =>
      move((cards) => {
        const card = cards.find((c) => c.id === id);
        return card === undefined ? null : { kind, card };
      }),
    [move],
  );

  // V1 and V2. Two frames: the first lays the panel out, the second has measured it.
  useEffect(() => {
    if (!dom || latest.current.aim === null) return;
    const { id, from } = latest.current.aim;
    moving.current = true;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => toCard(from === "node" ? "press" : "open", id));
    });
    return () => cancelAnimationFrame(frame);
  }, [aim?.seq, dom, toCard, moving]);

  // A move that the person's own wheel or press cuts never says it has ended.
  useEffect(() => {
    if (!dom) return;
    const cut = () => {
      moving.current = false;
    };
    dom.addEventListener("wheel", cut, true);
    dom.addEventListener("pointerdown", cut, true);
    return () => {
      dom.removeEventListener("wheel", cut, true);
      dom.removeEventListener("pointerdown", cut, true);
    };
  }, [dom, moving]);

  // V4 and V8: with a node open the free part lost room at a side (the list opened, the panel got
  // wider, the window got narrower), or the window got lower. Room that comes back moves nothing
  // (V3), and neither does a line (V7). The box compared with is the last one answered, so a handle
  // dragged out and a little back is still answered.
  const screenWidth = useStore((s) => s.width);
  const screenHeight = useStore((s) => s.height);
  const was = useRef({
    x: still.x,
    w: still.w,
    width: screenWidth,
    height: screenHeight,
    seq: aim?.seq,
    list,
  });
  // V3 also for the panel that grows back as the list closes, in a later drawing. Nothing says when
  // it has grown, so this holds until the person's next key or press, or another window size.
  const listLeft = useRef(false);
  useEffect(() => {
    const listening = new AbortController();
    const acted = () => {
      listLeft.current = false;
    };
    const options = { capture: true, signal: listening.signal };
    window.addEventListener("keydown", acted, options);
    window.addEventListener("pointerdown", acted, options);
    return () => listening.abort();
  }, []);
  useEffect(() => {
    const before = was.current;
    const now = {
      x: still.x,
      w: still.w,
      width: screenWidth,
      height: screenHeight,
      seq: aim?.seq,
      list,
    };
    const open = latest.current.aim;
    const sameWindow = now.width === before.width && now.height === before.height;
    listLeft.current = !list && sameWindow && (before.list || listLeft.current);
    const lost =
      !listLeft.current &&
      (now.x > before.x || now.x + now.w < before.x + before.w || now.height < before.height);
    // The room that changes because a node was opened is the opening's own move to answer.
    if (!dom || open === null || before.seq !== now.seq || !lost) {
      was.current = now;
      return;
    }
    let timer = setTimeout(function look() {
      // Once the handle is let go and the move to an opened card has ended: not in the middle of it.
      if (moving.current || document.querySelector(".ds-resizable[data-dragging]")) {
        timer = setTimeout(look, SETTLE_MS);
      } else {
        was.current = now;
        toCard("room", open.id);
      }
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [still.x, still.w, screenWidth, screenHeight, list, aim?.seq, dom, toCard, moving]);

  // V5: a card that takes focus from the keyboard is not left under a part.
  useEffect(() => {
    if (!dom) return;
    let frame = 0;
    const focus = (event: FocusEvent) => {
      const target = event.target as Element;
      if (quiet.current || !target.matches(".react-flow__node:focus-visible")) return;
      frame = requestAnimationFrame(() => toCard("focus", target.getAttribute("data-id") ?? ""));
    };
    dom.addEventListener("focusin", focus);
    return () => {
      cancelAnimationFrame(frame);
      dom.removeEventListener("focusin", focus);
    };
  }, [dom, quiet, toCard]);

  // V6.
  useEffect(() => {
    if (!dom || part === null) return;
    const ids = BUSINESS_STAGES.find((s) => s.id === part.stage)?.nodes ?? [];
    latest.current.onPart();
    move(() => ({ kind: "part", framed: ids }));
    if (!part.focus) return;
    quiet.current = true;
    dom
      .querySelector<HTMLElement>(`.react-flow__node[data-id="${ids[0]}"]`)
      ?.focus({ preventScroll: true });
    quiet.current = false;
  }, [part?.seq, dom, quiet, move]);
  return null;
}
