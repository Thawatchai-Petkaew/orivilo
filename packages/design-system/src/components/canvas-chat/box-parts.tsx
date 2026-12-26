"use client";

import {
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type RefObject,
  type ReactNode,
} from "react";
import { formatNumber } from "../../i18n/format";
import { useLocale, useMessages } from "../../i18n/LocaleProvider";
import { fill } from "../../i18n/messages/index";
import { Button } from "../button/Button";
import {
  ChatIcon,
  CloseIcon,
  GenerateStepIcon,
  SpinnerIcon,
  UndoIcon,
  WarningIcon,
} from "../icons";
import { Tooltip } from "../tooltip/Tooltip";

/** A button that has just come takes no press for this long: the time of a double click. */
export const PRESS_HOLD_MS = 500;

/** The click handler, for the capture phase, that holds back a press on a button that has just come. */
export const holdPress =
  (cameAt: RefObject<number>, startAgain = true) =>
  (event: MouseEvent) => {
    const now = performance.now();
    if (now - cameAt.current >= PRESS_HOLD_MS) return;
    if (startAgain) cameAt.current = now;
    event.preventDefault();
    event.stopPropagation();
  };

/** A press that takes no focus, so the field keeps it and a phone keeps its keyboard. */
export const keepFocus = (event: MouseEvent) => event.preventDefault();

/** A line of ours: it breaks at its spaces only, unless one phrase is wider than the line. */
export function Phrases({ text }: { text: string }) {
  return text.split(" ").map((phrase, i) => (
    <Fragment key={i}>
      {i === 0 ? null : " "}
      <span className="ds-chat__phrase">{phrase}</span>
    </Fragment>
  ));
}

/** What the next question is about: a node with an X, or the whole brand, with a way back to a node. */
export function ScopeChip({
  scope,
  openNode,
  nameOf,
  icon,
  bare,
  onChange,
}: {
  scope: string | null;
  openNode: string | null;
  nameOf: (id: string) => string;
  icon: ReactNode;
  /** No room for the picture. */
  bare: boolean;
  /** Without it the chip has no button. */
  onChange: ((scope: string | null) => void) | undefined;
}) {
  const m = useMessages();
  const label = scope === null ? m.chat.brand : nameOf(scope);
  const kind = !onChange ? "none" : scope !== null ? "off" : openNode !== null ? "back" : "none";
  // Like Send and Stop: the X or the arrow that has just come takes no press for a moment.
  const cameAt = useRef(-Infinity);
  const was = useRef(kind);
  useLayoutEffect(() => {
    if (was.current === kind) return;
    was.current = kind;
    cameAt.current = performance.now();
  }, [kind]);
  const says =
    kind === "back" && openNode !== null
      ? fill(m.chat.scopeBack, { title: nameOf(openNode) })
      : m.chat.scopeOff;
  return (
    <span className="ds-tag ds-chat__subject" data-size="md" title={label}>
      <span className="ds-tag__main">
        {bare ? null : (
          <span className="ds-chat__mark" aria-hidden="true">
            {scope === null ? <GenerateStepIcon /> : icon}
          </span>
        )}
        <span className="ds-tag__label">{label}</span>
      </span>
      {kind === "none" ? null : (
        <Tooltip key={kind} content={says}>
          <button
            type="button"
            className="ds-tag__remove"
            aria-label={says}
            onClickCapture={holdPress(cameAt)}
            onMouseDown={keepFocus}
            onClick={() => onChange?.(kind === "off" ? null : openNode)}
          >
            {kind === "off" ? <CloseIcon className="size-4" /> : <UndoIcon className="size-4" />}
          </button>
        </Tooltip>
      )}
    </span>
  );
}

/** What a folded conversation has to say: nothing new, or one of three things. */
export type FoldedState = "plain" | "streaming" | "answer" | "failed";

/** Opens a folded conversation, and says what happened in it meanwhile. */
export function UnfoldButton({
  state,
  count,
  narrow,
  onOpen,
}: {
  state: FoldedState;
  /** How many questions the conversation holds. */
  count: number;
  /** The words are for a screen reader only. */
  narrow: boolean;
  onOpen: () => void;
}) {
  const m = useMessages();
  const shown = formatNumber(count, useLocale());
  // A button that shows its words needs no tooltip that says them again (design section 13).
  const [hint, setHint] = useState(false);
  const words = {
    plain: m.chat.unfold,
    streaming: m.chat.streamingAi,
    answer: m.chat.news,
    failed: m.chat.noAnswer,
  }[state];
  return (
    <Tooltip content={m.chat.unfold} open={narrow && hint} onOpenChange={setHint}>
      <Button
        variant="secondary"
        size="sm"
        className="ds-chat__unfold"
        data-state={state}
        aria-label={
          state === "plain"
            ? fill(m.chat.unfoldLabel, { count: shown })
            : fill(m.chat.unfoldState, { state: words })
        }
        onClick={onOpen}
      >
        <span className="ds-chat__mark" aria-hidden="true">
          {state === "streaming" ? (
            <SpinnerIcon className="ds-spin" />
          ) : state === "failed" ? (
            <WarningIcon />
          ) : (
            <ChatIcon />
          )}
        </span>
        <span className={narrow ? "sr-only" : undefined}>{words}</span>
        {/* The number is drawn from the attribute: the name says it in a sentence of its own, and a
            speech user calls the button by its words. */}
        {state === "plain" ? <span className="ds-chat__count" data-count={shown} /> : null}
      </Button>
    </Tooltip>
  );
}
