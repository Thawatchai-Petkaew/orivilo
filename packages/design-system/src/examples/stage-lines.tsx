"use client";

import { useStore } from "@xyflow/react";
import { useLayoutEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useMessages } from "../i18n/LocaleProvider";
import { BUSINESS_STAGES } from "./business-graph";
import { STAGE_NAME_BAND, STAGE_PAD } from "./next-step";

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
export function StageLayer() {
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
