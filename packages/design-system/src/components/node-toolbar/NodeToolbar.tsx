"use client";

import { NodeToolbar as Primitive, Position, useStore } from "@xyflow/react";
import { useLayoutEffect, useState } from "react";
import { type CommandId, surfaceCommands } from "../../commands/index";
import { useMessages } from "../../i18n/LocaleProvider";
import { fill, type Messages } from "../../i18n/messages/index";
import { useBoard } from "../canvas-board/context";
import type { BoardNode } from "../canvas-board/graph";
import { CommandButton } from "../command-button";
import {
  CollapseIcon,
  CopyIcon,
  ExpandIcon,
  LockIcon,
  PanelEndOpenIcon,
  TrashIcon,
  UnlockIcon,
} from "../icons";

export interface NodeToolbarProps {
  node: Pick<BoardNode, "id" | "data" | "selected">;
}

const GLYPH: Partial<Record<CommandId, (node: NodeToolbarProps["node"]) => React.ReactNode>> = {
  "node.open": () => <PanelEndOpenIcon className="size-4" />,
  "selection.duplicate": () => <CopyIcon className="size-4" />,
  "selection.lock": (n) =>
    n.data.status === "locked" ? (
      <UnlockIcon className="size-4" />
    ) : (
      <LockIcon className="size-4" />
    ),
  "selection.collapse": (n) =>
    n.data.collapsed ? <ExpandIcon className="size-4" /> : <CollapseIcon className="size-4" />,
  "selection.delete": () => <TrashIcon className="size-4" />,
};

/** The label of a toggling command names the state it moves to, from the catalog. */
const WORD: Partial<
  Record<CommandId, (node: NodeToolbarProps["node"], m: Messages["nodeToolbar"]) => string>
> = {
  "selection.lock": (n, m) => (n.data.status === "locked" ? m.unlock : m.lock),
  "selection.collapse": (n, m) => (n.data.collapsed ? m.expand : m.collapse),
};

/** The toolbar's inset from the board's start and end edges: `space.inline.md`, read as pixels. */
function insetPx(el: Element): number {
  const probe = document.createElement("span");
  probe.style.paddingInlineStart = "var(--ds-space-inline-md)";
  el.append(probe);
  const px = parseFloat(getComputedStyle(probe).paddingInlineStart);
  probe.remove();
  return px;
}

/**
 * Keeps the toolbar inside the board (G3, design R3-G): its x is clamped to the board box less
 * `space.inline.md` on each side, by the `translate` property (the toolbar's own `transform` is
 * React Flow's). The start edge wins when the toolbar is wider than the board, so the first button
 * is never the one cut. Behaviour of the placement, not a token.
 */
function boardOf(toolbar: HTMLElement) {
  return toolbar.closest(".ds-board") ?? toolbar.closest(".react-flow");
}

function clampToBoard(toolbar: HTMLElement) {
  toolbar.style.translate = "";
  const board = boardOf(toolbar);
  if (!board) return;
  const area = board.getBoundingClientRect();
  const box = toolbar.getBoundingClientRect();
  const inset = insetPx(toolbar);
  let dx = Math.min(0, area.right - inset - box.right);
  dx = Math.max(dx, area.left + inset - box.left);
  if (dx !== 0) toolbar.style.translate = `${dx}px 0`;
}

/**
 * Actions for the one selected node (catalog NodeToolbar): the `node-toolbar` commands of the
 * registry that this story implements, filtered by what the node can do. React Flow keeps it
 * above the node without scaling with zoom. Hidden when several nodes are selected (their
 * actions live in the context menu) and in the present variant; disabled while the node runs.
 */
export function NodeToolbar({ node }: NodeToolbarProps) {
  const board = useBoard();
  const m = useMessages();
  const [toolbar, setToolbar] = useState<HTMLElement | null>(null);
  // Everything that moves the toolbar on the screen: the viewport and the node's box.
  const placement = useStore((state) => {
    const internal = state.nodeLookup.get(node.id);
    const { x, y } = internal?.internals.positionAbsolute ?? { x: 0, y: 0 };
    return [...state.transform, x, y, internal?.measured.width ?? 0].join(",");
  });
  useLayoutEffect(() => {
    if (!toolbar) return;
    clampToBoard(toolbar);
    // A board that changes size (the window, a panel) moves its edges under the toolbar.
    const board = boardOf(toolbar);
    if (!board) return;
    // A frame later, so the clamp never changes layout inside the observer's own delivery.
    const observer = new ResizeObserver(() => requestAnimationFrame(() => clampToBoard(toolbar)));
    observer.observe(board);
    return () => observer.disconnect();
  }, [toolbar, placement, node.data.collapsed, node.data.status, node.selected]);
  const visible = Boolean(node.selected) && board.selectedNodeIds.length === 1 && !board.readOnly;
  const running = node.data.status === "running";
  const listed = surfaceCommands("node-toolbar", ["node", "selection"]).filter((c) => GLYPH[c.id]);
  // The destructive action sits last (catalog DropdownMenu rule, applied to every surface).
  const items = [
    ...listed.filter((c) => c.id !== "selection.delete"),
    ...listed.filter((c) => c.id === "selection.delete"),
  ];
  return (
    <Primitive
      nodeId={node.id}
      isVisible={visible}
      position={Position.Top}
      offset={8}
      className="ds-toolbar ds-node-toolbar"
      role="toolbar"
      aria-label={fill(m.nodeToolbar.label, { title: node.data.title })}
      data-running={running ? "" : undefined}
      // `ref` reaches the toolbar's div through React 19's props; the primitive's types leave it out.
      {...({ ref: setToolbar } as object)}
    >
      {items.map((c) => (
        <CommandButton
          key={c.id}
          id={c.id}
          context={{ nodeId: node.id }}
          label={WORD[c.id]?.(node, m.nodeToolbar)}
          disabled={running}
        >
          {GLYPH[c.id]?.(node)}
        </CommandButton>
      ))}
    </Primitive>
  );
}
