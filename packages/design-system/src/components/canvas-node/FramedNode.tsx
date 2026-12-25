"use client";

import { type NodeProps, useUpdateNodeInternals } from "@xyflow/react";
import {
  type ComponentType,
  type CSSProperties,
  type SyntheticEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useMessages, useWord } from "../../i18n/LocaleProvider";
import { fill } from "../../i18n/messages/index";
import { CANVAS_WORDS } from "../../tokens/canvas";
import { Button } from "../button/Button";
import { useBoard } from "../canvas-board/context";
import {
  type BoardNode,
  neighbours,
  type NodeFrame,
  type NodeGlyph,
  nodeRuns,
  type PortSpec,
} from "../canvas-board/graph";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../dropdown-menu/DropdownMenu";
import {
  ArtifactIcon,
  DevicesIcon,
  DirectionIcon,
  DropletIcon,
  EllipsisIcon,
  FlagIcon,
  GemIcon,
  GenerateStepIcon,
  GridIcon,
  HexagonIcon,
  type IconProps,
  LightbulbIcon,
  NetworkIcon,
  PersonIcon,
  QuoteIcon,
  ReadStepIcon,
  RulerIcon,
  SmileIcon,
  TagIcon,
  TargetIcon,
  TypeIcon,
  UsersIcon,
  WarningIcon,
  StaleIcon,
} from "../icons";
import { NodePort } from "../node-port/NodePort";
import { NodeToolbar } from "../node-toolbar/NodeToolbar";
import { Skeleton } from "../skeleton/Skeleton";
import { NodeStateMark } from "./NodeStateMark";

/** The picture of each kind; exported for its test. */
export const GLYPHS: Record<NodeGlyph, ComponentType<IconProps>> = {
  flag: FlagIcon,
  compass: DirectionIcon,
  gem: GemIcon,
  users: UsersIcon,
  target: TargetIcon,
  smile: SmileIcon,
  network: NetworkIcon,
  lightbulb: LightbulbIcon,
  tag: TagIcon,
  droplet: DropletIcon,
  type: TypeIcon,
  shapes: ArtifactIcon,
  hexagon: HexagonIcon,
  quote: QuoteIcon,
  grid: GridIcon,
  devices: DevicesIcon,
  book: ReadStepIcon,
};

export const MADE_BY: Record<NonNullable<NodeFrame["made"]>["by"], ComponentType<IconProps>> = {
  answers: PersonIcon,
  person: PersonIcon,
  rules: RulerIcon,
  ai: GenerateStepIcon,
};

/** The menu is portalled, and React sends its events up to the node; they stop here. */
const stop = (event: SyntheticEvent) => event.stopPropagation();

/**
 * The framed node (ORV-380): a header with the kind as a picture, the name, the state and a menu; a
 * tray that holds the thing itself (`renderBody`, else `summary`); a footer with who made it and
 * one main action. From far (`data-far` on the board) the name and the state's mark stand over the
 * card. The card stays one Tab stop: its two buttons do nothing its keys cannot. The main action's
 * click goes up to the card, so there is one path to the step and one call.
 */
export function FramedNode({
  id,
  data,
  selected,
  dragging,
  frame,
}: NodeProps<BoardNode> & { frame: NodeFrame }) {
  const board = useBoard();
  const m = useMessages();
  const word = useWord();
  const { graph } = board;
  const Kind = GLYPHS[frame.glyph];
  const { state, made, note, action } = frame;
  const size = data.size ?? "md";
  const running = nodeRuns(data);
  const candidate =
    board.connecting?.targets[board.connecting.index]?.nodeId === id ? "" : undefined;
  const body =
    board.renderBody?.({ id, type: "orivilo", position: { x: 0, y: 0 }, data }) ?? data.summary;

  // A body that follows a draft fades in; one that was there from the start does not.
  const before = useRef(state);
  const [arrived, setArrived] = useState(false);
  useLayoutEffect(() => {
    if (before.current === state) return;
    setArrived(before.current === "drafting");
    before.current = state;
  }, [state]);

  // A port that appears or goes without the card changing size is still told to React Flow.
  const updateInternals = useUpdateNodeInternals();
  const portKey = [...data.inputs, ...data.outputs].map((p) => p.id).join("|");
  useLayoutEffect(() => updateInternals(id), [portKey, id, updateInternals]);

  const titleOf = (node: string) => graph.nodes.find((n) => n.id === node)?.data.title ?? node;
  const inputName = (port: PortSpec) => {
    const sources = graph.edges
      .filter((e) => e.target === id && e.targetHandle === port.id)
      .map((e) => titleOf(e.source));
    if (sources.length === 0) return undefined;
    return fill(m.port.from, {
      title: sources.join(", "),
      kind: word(CANVAS_WORDS.port[port.kind]),
    });
  };
  const outputName = (port: PortSpec) =>
    fill(m.port.passesOn, { kind: word(CANVAS_WORDS.port[port.kind]) });

  // What a menu item asks for runs when the menu has closed, so the menu does not take focus back
  // from the card or the step it opened.
  const chosen = useRef<(() => void) | null>(null);
  const jumps = [
    [m.node.menu.from, neighbours(graph.edges, id, "upstream")],
    [m.node.menu.to, neighbours(graph.edges, id, "downstream")],
  ] as const;

  const Made = made ? MADE_BY[made.by] : null;
  const ports = Math.max(data.inputs.length, data.outputs.length);

  return (
    <div
      className="ds-node"
      data-frame=""
      data-kind={data.kind}
      data-size={size}
      data-state={state}
      data-status={running ? "running" : undefined}
      data-selected={selected ? "" : undefined}
      data-dragging={dragging ? "" : undefined}
      data-pad={data.pad ?? "text"}
      data-open={data.open ? "" : undefined}
      data-readonly={board.readOnly ? "" : undefined}
      data-connect-candidate={candidate}
      aria-busy={running || undefined}
      style={ports > 0 ? ({ "--_ports": String(ports) } as CSSProperties) : undefined}
    >
      <NodeToolbar node={{ id, data, selected }} />
      {/* The node's own name says the title and the state at every zoom. */}
      <div className="ds-node__far" aria-hidden="true">
        <NodeStateMark state={state} turn={action?.turn} />
        <bdi className="ds-node__far-name">{data.title}</bdi>
      </div>
      <div className="ds-node__bar">
        <span className="ds-node__tile">
          <Kind />
        </span>
        <div className="ds-node__who">
          <span className="ds-node__name" title={data.title}>
            <bdi>{data.title}</bdi>
          </span>
          <NodeStateMark state={state} word={frame.word} />
        </div>
        <span
          className="ds-node__more"
          onClick={stop}
          onDoubleClick={stop}
          onKeyDown={stop}
          onContextMenu={stop}
        >
          <DropdownMenu>
            <DropdownMenuTrigger>
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                tabIndex={-1}
                aria-label={fill(m.node.menu.label, { title: data.title })}
                className="ds-node__menu nodrag nopan"
              >
                <EllipsisIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              data-node-menu=""
              onCloseAutoFocus={(event) => {
                const run = chosen.current;
                if (!run) return;
                chosen.current = null;
                event.preventDefault();
                run();
              }}
            >
              {board.canOpen ? (
                <DropdownMenuItem
                  onSelect={() => {
                    chosen.current = () => board.openNode(id);
                  }}
                >
                  {m.node.menu.open}
                </DropdownMenuItem>
              ) : null}
              {jumps.map(([label, list], side) =>
                list.length === 0 ? null : (
                  <div key={label} role="group" aria-label={label}>
                    {side > 0 || board.canOpen ? <DropdownMenuSeparator /> : null}
                    <DropdownMenuLabel>{label}</DropdownMenuLabel>
                    {list.map((other) => (
                      <DropdownMenuItem
                        key={other}
                        onSelect={() => {
                          chosen.current = () => board.jumpToNode(other);
                        }}
                      >
                        <bdi>{titleOf(other)}</bdi>
                      </DropdownMenuItem>
                    ))}
                  </div>
                ),
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </span>
      </div>
      {state === "changed" && frame.reason ? (
        <p className="ds-node__why">
          <StaleIcon />
          <span>{frame.reason}</span>
        </p>
      ) : null}
      <div className="ds-node__tray" data-arrived={arrived ? "" : undefined}>
        {state === "failed" && frame.reason ? (
          <p className="ds-node__lost">
            <WarningIcon />
            <span>{frame.reason}</span>
          </p>
        ) : (
          (body ??
          (state === "drafting" ? (
            <div className="ds-node__lines-to-come">
              <Skeleton className="w-full" />
              <Skeleton className="w-full" />
              <Skeleton className="w-3/5" />
            </div>
          ) : null))
        )}
      </div>
      {/* A node being drafted keeps the footer's room and shows nothing in it. */}
      <div className="ds-node__foot">
        {state === "drafting" ? null : (
          <>
            {made || note ? (
              <span className="ds-node__made" data-by={made?.by}>
                {Made ? <Made /> : null}
                <span className="ds-node__by">
                  {made ? <span>{made.word}</span> : null}
                  {note ? (
                    <span className="ds-node__note" data-strong={note.strong ? "" : undefined}>
                      {note.word}
                    </span>
                  ) : null}
                </span>
              </span>
            ) : null}
            {action ? (
              <Button
                size="sm"
                variant={action.turn ? "primary" : "secondary"}
                tabIndex={-1}
                className="ds-node__act nodrag nopan"
                // A present board opens on the card's own click; an edit board does not.
                onClick={
                  board.readOnly
                    ? undefined
                    : (event) => {
                        event.stopPropagation();
                        board.openNode(id);
                      }
                }
              >
                {action.label}
              </Button>
            ) : null}
          </>
        )}
      </div>
      {(["input", "output"] as const).map((direction) => {
        const list = direction === "input" ? data.inputs : data.outputs;
        if (list.length === 0) return null;
        return (
          <ul
            key={direction}
            className="ds-node__dots"
            data-direction={direction}
            aria-label={direction === "input" ? m.node.inputs : m.node.outputs}
          >
            {list.map((port) => (
              <NodePort
                key={port.id}
                port={port}
                direction={direction}
                disabled={state === "locked"}
                name={direction === "input" ? inputName(port) : outputName(port)}
              />
            ))}
          </ul>
        );
      })}
    </div>
  );
}
