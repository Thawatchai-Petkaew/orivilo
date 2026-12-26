"use client";

import { useStore } from "@xyflow/react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FAR_ZOOM } from "../components/canvas-board/CanvasBoard";
import { useMessages } from "../i18n/LocaleProvider";
import { BUSINESS_STAGES } from "./business-graph";
import { FAR_NAME, PART_OVER, PART_ROUND } from "./next-step";

// ----- the three parts of the board (ORV-379 design section 5) -----

/** The name's place inside the line's top corner, and its least size on the screen. */
const NAME_AT = { x: 32, y: 24 } as const;
/** From far the name's inset from the top of its line, on screen (ORV-394 design 2.5). */
const FAR_INSET = 4;
const NAME_SIZE = { board: 20, screen: 13 } as const;
/** What floats over the board; a line's card with no words takes no place. */
export const FLOATING =
  '.ds-card[data-variant="float"]:not([data-line-empty]), .ds-controls, .react-flow__minimap';
/** A part's name this near a floating part, or nearer, is not drawn, nor one over the window's edge. */
const CLEAR = 12;
/** With the chat's box, from far a name only has to keep off the line at the top that stands over it. */
const OFF_LINE = 1;

/** The portal of the board whose store this is, as `orivilo-canvas.tsx` takes it: a nested live board has its own. */
const ownPortal = (domNode: HTMLDivElement | null) =>
  [...(domNode?.querySelectorAll<HTMLElement>(".react-flow__viewport-portal") ?? [])].find(
    (portal) => portal.closest(".react-flow") === domNode,
  ) ?? null;

const meets = (a: DOMRect, b: DOMRect, below: number) =>
  a.left < b.right + CLEAR &&
  b.left - CLEAR < a.right &&
  a.top < b.bottom + below &&
  b.top - CLEAR < a.bottom;

/** Whether a name is whole inside the board and under no floating part. */
function showsWhole(name: HTMLElement, pane: HTMLElement, nearLine: boolean): boolean {
  const box = name.getBoundingClientRect();
  const window = pane.getBoundingClientRect();
  if (box.left < window.left || box.right > window.right) return false;
  if (box.top < window.top || box.bottom > window.bottom) return false;
  const screen = pane.closest("[data-board-frame]") ?? pane;
  return ![...screen.querySelectorAll(FLOATING)].some((part) =>
    meets(
      box,
      part.getBoundingClientRect(),
      nearLine && part.closest("[data-board-line]") !== null ? OFF_LINE : CLEAR,
    ),
  );
}

/**
 * The line round each part of the board with its number and name inside its top corner. They draw
 * into the board's own viewport portal, so they pan and zoom with the cards; they sit under the
 * edges and the cards (`-z-1`), take no pointer and are hidden from assistive technology: a part is
 * a place on the board, not a control. A name shows whole or not at all; `nearLine` lets it stand
 * nearer the line at the top when seen from far.
 */
export function StageLayer({ nearLine = false }: { nearLine?: boolean }) {
  const m = useMessages();
  const dom = useStore((s) => s.domNode);
  const portal = useStore((s) => ownPortal(s.domNode));
  const zoom = useStore((s) => s.transform[2]);
  const at = useStore((s) => `${s.transform.join()} ${s.width}x${s.height}`);
  const placed = useStore((s) =>
    [...s.nodeLookup.values()]
      .map(
        (n) =>
          `${n.id}:${n.internals.positionAbsolute.x}:${n.internals.positionAbsolute.y}:${n.measured.width ?? 0}:${n.measured.height ?? 0}`,
      )
      .join(),
  );
  // Under this zoom each card's name stands over it, at one size on screen.
  const label = zoom < FAR_ZOOM ? FAR_NAME / zoom : 0;
  const boxes = useMemo(
    () =>
      placed.split(",").map((entry) => {
        const [id = "", x = 0, y = 0, w = 0, h = 0] = entry.split(":");
        return { id, x: Number(x), y: Number(y), w: Number(w), h: Number(h) };
      }),
    [placed],
  );
  // One height for all three lines, over the highest card of the board: their names stand in one
  // row and no link runs through one (ORV-394 design 2.3).
  const sized = boxes.filter((b) => b.w > 0);
  const top =
    Math.min(...sized.map((b) => b.y)) - label - Math.max(PART_OVER.board, PART_OVER.screen / zoom);
  const [names, setNames] = useState<HTMLElement | null>(null);
  // A floating part that comes or goes moves no card, so the names are read again after a render and
  // when anything is added to the screen or leaves it: a list that opens too.
  useLayoutEffect(() => {
    if (!names || !dom) return;
    const read = () => {
      for (const name of names.querySelectorAll<HTMLElement>("[data-stage-name]"))
        name.style.visibility = showsWhole(name, dom, nearLine && label > 0) ? "" : "hidden";
    };
    let frame = requestAnimationFrame(read);
    const watch = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    });
    const screen = dom.closest("[data-board-frame]");
    if (screen) watch.observe(screen, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, [names, dom, at, placed, m, nearLine, label]);
  if (!portal) return null;
  return createPortal(
    <div ref={setNames} className="contents">
      {BUSINESS_STAGES.map((stage, index) => {
        const own = boxes.filter((b) => stage.nodes.includes(b.id as never) && b.w > 0);
        if (own.length === 0) return null;
        const left = Math.min(...own.map((b) => b.x)) - PART_ROUND;
        const right = Math.max(...own.map((b) => b.x + b.w)) + PART_ROUND;
        const bottom = Math.max(...own.map((b) => b.y + b.h)) + PART_ROUND;
        return (
          <div
            key={stage.id}
            aria-hidden="true"
            data-stage={stage.id}
            className="pointer-events-none"
          >
            <div
              data-stage-ground=""
              className="pointer-events-none absolute -z-1 border border-dashed"
              style={{
                left,
                top,
                width: right - left,
                height: bottom - top,
                // 1 px on the screen at every zoom: the browser rounds a border down to whole board
                // px before it scales it, so it is rounded up first (ORV-394 design 2.1).
                borderWidth: "round(up, calc(1px * var(--_zi, 1)), 1px)",
                borderColor: "var(--ds-border-control-hover)",
                borderRadius: "calc(2 * var(--ds-shape-container-radius))",
              }}
            />
            <p
              data-stage-name=""
              className="pointer-events-none absolute -z-1 flex items-center text-heading-sm whitespace-nowrap text-text-primary"
              style={{
                left: left + NAME_AT.x,
                top: top + (label ? FAR_INSET / zoom : NAME_AT.y),
                // In the letters' own measure, so the number keeps off the name on a small board.
                gap: "0.4em",
                fontSize: Math.max(NAME_SIZE.board, NAME_SIZE.screen / zoom),
              }}
            >
              <span className="text-text-tertiary">{String(index + 1).padStart(2, "0")}</span>
              {m.business.board.stage[stage.id]}
            </p>
          </div>
        );
      })}
    </div>,
    portal,
  );
}

/**
 * A port's name that a pointer or the keyboard shows stays inside the window: where its card stands
 * near the edge, the name moves in by what it would be cut.
 */
export function PortNamesInside() {
  const dom = useStore((s) => s.domNode);
  const view = useStore((s) => s.transform);
  // The card whose names were asked for last: its place in the window changes as the board moves.
  const asked = useRef<Element | null>(null);
  const frame = useRef(0);
  const keep = useCallback(
    (card: Element) => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        if (!dom) return;
        const window = dom.getBoundingClientRect();
        for (const name of card.querySelectorAll<HTMLElement>(".ds-port__label")) {
          name.style.transform = "";
          const box = name.getBoundingClientRect();
          if (box.width === 0) continue;
          const scale = box.width / name.offsetWidth || 1;
          const by =
            box.left < window.left ? window.left - box.left : Math.min(0, window.right - box.right);
          if (by !== 0) name.style.transform = `translateX(${by / scale}px)`;
        }
      });
    },
    [dom],
  );
  useEffect(() => {
    if (!dom) return;
    const show = (event: Event) => {
      const card = (event.target as Element).closest(".react-flow__node");
      if (!card) return;
      asked.current = card;
      keep(card);
    };
    dom.addEventListener("pointerover", show);
    dom.addEventListener("focusin", show);
    return () => {
      cancelAnimationFrame(frame.current);
      dom.removeEventListener("pointerover", show);
      dom.removeEventListener("focusin", show);
    };
  }, [dom, keep]);
  // While a name shows, each change of the view works its place out again, a glide's steps too.
  useEffect(() => {
    if (asked.current?.matches(":hover, :focus-within")) keep(asked.current);
  }, [view, keep]);
  return null;
}
