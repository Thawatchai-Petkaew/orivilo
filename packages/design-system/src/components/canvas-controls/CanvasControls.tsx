"use client";

import { Panel, useViewport } from "@xyflow/react";
import type { ReactNode } from "react";
import { type CommandId, commandById, shortcutsOf, surfaceCommands } from "../../commands/index";
import { formatPercent } from "../../i18n/format";
import { useLocale, useMessages, useWord } from "../../i18n/LocaleProvider";
import { fill } from "../../i18n/messages/index";
import { useBoard } from "../canvas-board/context";
import { CommandButton } from "../command-button";
import {
  CursorIcon,
  FitIcon,
  HandIcon,
  KeyboardIcon,
  MapIcon,
  MinusIcon,
  PlusIcon,
  RedoIcon,
  SearchIcon,
  UndoIcon,
} from "../icons";
import { Kbd } from "../kbd/Kbd";
import { ToggleGroup, ToggleGroupItem } from "../toggle-group/ToggleGroup";
import { Tooltip } from "../tooltip/Tooltip";

/** The controls' own order; anything else the registry sends to `canvas-controls` goes last. */
const ORDER: CommandId[] = [
  "board.zoom-out",
  "board.zoom-100",
  "board.zoom-in",
  "board.zoom-to-fit",
  "board.zoom-to-selection",
  "board.select-mode",
  "board.pan-mode",
  "board.toggle-minimap",
  "board.undo",
  "board.redo",
  "board.add-node",
  "board.command-menu",
  "board.search",
  "board.shortcut-sheet",
];

const GLYPH: Partial<Record<CommandId, React.ReactNode>> = {
  "board.zoom-out": <MinusIcon className="size-4" />,
  "board.zoom-in": <PlusIcon className="size-4" />,
  "board.zoom-to-fit": <FitIcon className="size-4" />,
  "board.zoom-to-selection": <FitIcon className="size-4 opacity-70" />,
  "board.toggle-minimap": <MapIcon className="size-4" />,
  "board.undo": <UndoIcon className="size-4" />,
  "board.redo": <RedoIcon className="size-4" />,
  "board.add-node": <PlusIcon className="size-4" />,
  "board.command-menu": <SearchIcon className="size-4" />,
  "board.search": <SearchIcon className="size-4 opacity-70" />,
  "board.shortcut-sheet": <KeyboardIcon className="size-4" />,
};

/** Where a divider goes: before these commands. */
const DIVIDE_BEFORE = new Set<CommandId>([
  "board.select-mode",
  "board.toggle-minimap",
  "board.undo",
  "board.add-node",
  "board.command-menu",
]);

/** The four commands that move the viewport: all a centre dock shows (design §6, ORV-274). */
const VIEWPORT = new Set<CommandId>([
  "board.zoom-out",
  "board.zoom-100",
  "board.zoom-in",
  "board.zoom-to-fit",
]);

export interface CanvasControlsProps {
  className?: string | undefined;
  /**
   * `start` (default) is the panel at the bottom-left; `center` is the dock at the bottom centre:
   * only the four viewport commands, and on a read-only board the "View only" word first. The
   * board's corner badge then hides, so the word lives here (ORV-274).
   */
  position?: "start" | "center" | undefined;
  /**
   * `view`: the four view commands and the minimap's, without the read-only word (ORV-379). The
   * minimap's is drawn only where the board offers it.
   */
  set?: "view" | undefined;
  /**
   * After the read-only word and its divider on a read-only board, then a divider, then the
   * commands: a chapter strip, for one.
   */
  children?: ReactNode;
}

const VIEW_SET = new Set<CommandId>([...VIEWPORT, "board.toggle-minimap"]);

/**
 * Zoom, fit, pan or select, minimap, undo, redo, add, find and the shortcut sheet (catalog
 * CanvasControls): every control is a registry command with its shortcut in the tooltip. Sits
 * bottom-left over the board on the glass toolbar. The present variant keeps only what moves
 * the viewport. At `center` it is a dock with only those commands, the read-only word and the
 * page's children (ORV-274).
 */
export function CanvasControls({
  className,
  position = "start",
  set,
  children,
}: CanvasControlsProps) {
  const board = useBoard();
  const m = useMessages();
  const word = useWord();
  const locale = useLocale();
  const { zoom } = useViewport();
  const available = surfaceCommands("canvas-controls").map((c) => c.id);
  const ids = [
    ...ORDER.filter((id) => available.includes(id)),
    ...available.filter((id) => !ORDER.includes(id)),
  ];
  const centre = position === "center";
  const shown = ids.filter(
    (id) =>
      (board.enabled(id) || !board.readOnly) &&
      (!centre || VIEWPORT.has(id)) &&
      (set !== "view" || VIEW_SET.has(id)),
  );
  const percent = formatPercent(zoom, locale);
  const modeIds: CommandId[] = ["board.select-mode", "board.pan-mode"];
  const hasModes = modeIds.every((id) => shown.includes(id));

  return (
    <Panel
      position={centre ? "bottom-center" : "bottom-left"}
      className={["ds-toolbar ds-controls", className].filter(Boolean).join(" ")}
      role="toolbar"
      aria-label={m.controls.label}
      data-position={position}
      data-set={set}
    >
      {centre && board.readOnly ? (
        <>
          <span className="ds-controls__mode">{m.board.readOnly}</span>
          <span className="ds-controls__divider" />
        </>
      ) : null}
      {children ? (
        <>
          <div className="ds-controls__children">{children}</div>
          <span className="ds-controls__divider" />
        </>
      ) : null}
      {shown.map((id) => {
        // The view set is one group of five: no divider before the map's button.
        const divider =
          set !== "view" && DIVIDE_BEFORE.has(id) ? (
            <span className="ds-controls__divider" />
          ) : null;
        if (id === "board.zoom-100") {
          const command = commandById(id);
          const key = shortcutsOf(id)[0];
          return (
            <Tooltip
              key={id}
              content={
                <span className="inline-flex items-center gap-2">
                  {word(command.label)}
                  {key ? <Kbd shortcut={key} /> : null}
                </span>
              }
            >
              <button
                type="button"
                className="ds-controls__zoom"
                aria-label={fill(m.controls.zoomNow, { label: word(command.label), percent })}
                aria-keyshortcuts={key}
                data-command={id}
                disabled={!board.enabled(id)}
                onClick={() => board.run(id)}
              >
                {percent}
              </button>
            </Tooltip>
          );
        }
        if (modeIds.includes(id)) {
          if (!hasModes || id !== "board.select-mode") return null;
          return (
            <span key="modes" className="contents">
              {divider}
              <ToggleGroup
                type="single"
                size="sm"
                aria-label={m.controls.pointerMode}
                value={board.tool}
                onValueChange={(value) => {
                  if (value === "pan") board.run("board.pan-mode");
                  if (value === "select") board.run("board.select-mode");
                }}
              >
                <ToggleGroupItem
                  value="select"
                  aria-label={fill(m.controls.withKey, {
                    label: word(commandById("board.select-mode").label),
                    key: shortcutsOf("board.select-mode")[0] ?? "",
                  })}
                >
                  <CursorIcon className="size-4" />
                </ToggleGroupItem>
                <ToggleGroupItem
                  value="pan"
                  aria-label={fill(m.controls.withKey, {
                    label: word(commandById("board.pan-mode").label),
                    key: shortcutsOf("board.pan-mode")[0] ?? "",
                  })}
                >
                  <HandIcon className="size-4" />
                </ToggleGroupItem>
              </ToggleGroup>
            </span>
          );
        }
        return (
          <span key={id} className="contents">
            {divider}
            <CommandButton
              id={id}
              pressed={id === "board.toggle-minimap" ? board.minimapShown : undefined}
            >
              {GLYPH[id] ?? <PlusIcon className="size-4" />}
            </CommandButton>
          </span>
        );
      })}
    </Panel>
  );
}
