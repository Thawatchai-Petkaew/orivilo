import type { ComponentType } from "react";
import { Badge, type BadgeVariant } from "../badge/Badge";
import type { NodeFrameState } from "../canvas-board/graph";
import {
  CheckIcon,
  DraftStepIcon,
  FillEmptyIcon,
  type IconProps,
  LockIcon,
  SpinnerIcon,
  StaleIcon,
  WarningIcon,
} from "../icons";

/** One mark a state, each its own shape, so none needs its colour to be told apart. */
export const MARKS: Record<NodeFrameState, { tone: BadgeVariant; Mark: ComponentType<IconProps> }> =
  {
    empty: { tone: "neutral", Mark: FillEmptyIcon },
    drafting: { tone: "neutral", Mark: SpinnerIcon },
    waiting: { tone: "neutral", Mark: DraftStepIcon },
    done: { tone: "success", Mark: CheckIcon },
    changed: { tone: "warning", Mark: StaleIcon },
    failed: { tone: "danger", Mark: WarningIcon },
    locked: { tone: "neutral", Mark: LockIcon },
  };

export interface NodeStateMarkProps {
  state: NodeFrameState;
  /** The state in words; left out, the mark stands alone. */
  word?: string | undefined;
  /** The one node whose turn it is, marked from far in the action's ink. */
  turn?: boolean | undefined;
}

/**
 * A state of a node, the same mark and word on the card, in the list of steps and in the panel
 * (ORV-380). The mark is decoration beside a word; a mark alone says nothing to a screen reader, so
 * its caller names the state elsewhere.
 */
export function NodeStateMark({ state, word, turn }: NodeStateMarkProps) {
  const { tone, Mark } = MARKS[state];
  return (
    <Badge
      size="sm"
      variant={tone as Exclude<BadgeVariant, "brand">}
      icon={<Mark className={state === "drafting" ? "ds-spin" : undefined} />}
      className="ds-node__state"
      data-state={state}
      data-turn={turn ? "" : undefined}
    >
      {word}
    </Badge>
  );
}
