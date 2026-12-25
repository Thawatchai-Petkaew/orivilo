"use client";

import { MiniMap as Primitive } from "@xyflow/react";
import { useMessages } from "../../i18n/LocaleProvider";
import { type BoardNode, nodeFrameOf, nodeRuns } from "../canvas-board/graph";

export interface MiniMapProps {
  className?: string | undefined;
}

/**
 * The map's box. React Flow works out what the map shows from these two numbers, so they are its
 * `style`, not a recipe value.
 */
const SIZE = { width: 200, height: 124 };
/** The corner of a card on the map, in board units. */
const NODE_RADIUS = 40;
/** The line round the view, in screen pixels. */
const VIEW_LINE = 1.25;
/**
 * React Flow takes the line's width in map pixels, but it then fits the view box, padded by 5 on
 * each side, into the map by its height. This gives the padding back.
 */
const MASK_LINE = (VIEW_LINE * (SIZE.height + 10)) / SIZE.height;

/**
 * The recipe fills each class from the minimap tokens; no colour value lives here. The open card
 * first, then what is being made, what failed, what is out of date.
 */
function nodeClass(node: BoardNode): string {
  if (node.type === "group") return "ds-minimap__group";
  if (node.selected) return "ds-minimap__node-selected";
  // A framed node says its state in its frame (ORV-380), every other node in `status` and `error`.
  const state = nodeFrameOf(node.data)?.state;
  if (nodeRuns(node.data)) return "ds-minimap__node-running";
  if (node.data.error || state === "failed") return "ds-minimap__node-failed";
  if (node.data.status === "stale" || state === "changed") return "ds-minimap__node-stale";
  return "ds-minimap__node";
}

/**
 * The board's overview, bottom-right (catalog MiniMap), 200 by 124: node fills by status from the
 * minimap tokens, the view as a line of ink with no shade round it, pannable and zoomable with a
 * pointer. It is named for screen readers but has no keyboard path; the same navigation lives in CanvasControls.
 * The board hides it under ten nodes unless toggled on (`board.toggle-minimap`).
 */
export function MiniMap({ className }: MiniMapProps) {
  const m = useMessages();
  return (
    <Primitive<BoardNode>
      className={["ds-minimap", className].filter(Boolean).join(" ")}
      position="bottom-right"
      pannable
      zoomable
      nodeClassName={nodeClass}
      nodeBorderRadius={NODE_RADIUS}
      maskStrokeWidth={MASK_LINE}
      style={SIZE}
      ariaLabel={m.minimap.label}
    />
  );
}
