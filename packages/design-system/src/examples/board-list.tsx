"use client";

import { type ComponentType, useEffect, useId, useRef } from "react";
import { Button, Card, Row, RowList, ScrollArea } from "../components/index";
import { CheckIcon, CloseIcon, RadioDotIcon } from "../components/icons";
import { useMessages } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";

/**
 * The list of steps of the canvas screen (ORV-379 design sections 7 and 8): its notes, then the
 * board's three parts with a row per node. Everything comes in as props: which row is next, what
 * each says and which is open is the caller's. Parts of the board screen, not components of the
 * library.
 */

export interface ListRow {
  id: string;
  title: string;
  Glyph: ComponentType;
  /** The word of the row's state, at its end. */
  word: string;
  /** `primary` for a state that asks to be seen; `secondary` by default. */
  ink?: "primary" | "secondary" | undefined;
  /** The glyph in the quiet ink: the step waits. */
  faint?: boolean | undefined;
  /** The one next step: `aria-current="step"`. */
  next?: boolean | undefined;
  /** Written to `data-path-state`. */
  state?: string | undefined;
}

export type ListStage = "told" | "strategy" | "identity";

export interface ListGroup {
  stage: ListStage;
  rows: readonly ListRow[];
}

/** A node the person told: a check where it holds an answer, else the dot and its own state line. */
export function toldRow(
  m: Messages,
  node: { id: string; title: string; answered: boolean; line: string },
): ListRow {
  const { id, title, answered, line } = node;
  return answered
    ? { id, title, Glyph: CheckIcon, word: m.business.next.rail.answered }
    : { id, title, Glyph: RadioDotIcon, word: line };
}

export interface BoardListProps {
  /** What is said over the rows, in order. */
  notes: readonly string[];
  groups: readonly ListGroup[];
  /** The node whose panel is open: its row is selected and comes into view. */
  openId?: string | undefined;
  onOpen: (id: string) => void;
}

const STAGE_NUMBER: Record<ListStage, string> = { told: "01", strategy: "02", identity: "03" };

function ListBody({ notes, groups, openId, onOpen }: BoardListProps) {
  const m = useMessages();
  const body = useRef<HTMLDivElement>(null);
  // The least scroll of the list's own view, never of the page.
  useEffect(() => {
    const row = body.current?.querySelector("[data-selected]");
    const view = body.current?.closest('[role="region"]');
    if (!row || !view) return;
    const at = row.getBoundingClientRect();
    const box = view.getBoundingClientRect();
    if (at.top < box.top) view.scrollTop += at.top - box.top;
    else if (at.bottom > box.bottom) view.scrollTop += at.bottom - box.bottom;
  }, [openId]);
  return (
    // A row's gap is 8 px here and its state word the small size, so no English word is broken.
    <div
      ref={body}
      className="flex flex-col gap-3 pe-3 pb-1 ps-1 wrap-anywhere [--cmp-row-column-gap:var(--ds-space-inline-md)]"
    >
      {notes.map((note) => (
        <p key={note} className="text-body-xs text-text-secondary" data-list-note="">
          {note}
        </p>
      ))}
      {groups.map(({ stage, rows }) => (
        <div key={stage} className="flex flex-col gap-1">
          <h3 className="flex gap-2 text-body-xs text-text-secondary">
            <span>{STAGE_NUMBER[stage]}</span>
            <span>{m.business.board.stage[stage]}</span>
          </h3>
          <RowList
            as="ol"
            density="compact"
            aria-label={fill("{number} {name}", {
              number: STAGE_NUMBER[stage],
              name: m.business.board.stage[stage],
            })}
          >
            {rows.map(({ id, title, Glyph, word, ink, faint, next, state }) => (
              <Row
                key={id}
                data-path-node={id}
                data-path-state={state}
                selected={id === openId}
                onClick={() => onOpen(id)}
                {...(next ? { "aria-current": "step" as const } : {})}
                lead={
                  <span
                    className={
                      faint
                        ? "flex size-4 *:size-full text-text-secondary"
                        : "flex size-4 *:size-full"
                    }
                    {...(faint ? { "data-faint": "" } : {})}
                  >
                    <Glyph />
                  </span>
                }
                title={next ? <span className="text-label-md">{title}</span> : title}
                end={
                  <span
                    className={
                      next
                        ? "text-label-md"
                        : ink === "primary"
                          ? "text-body-xs text-text-primary"
                          : "text-body-xs text-text-secondary"
                    }
                  >
                    {word}
                  </span>
                }
              />
            ))}
          </RowList>
        </div>
      ))}
    </div>
  );
}

/**
 * The floating card beside the board. It ends with its last row and scrolls past the height its
 * holder gives it: a grid under a `max-height`, never a flex column (design section 7).
 */
export function BoardListCard({ onClose, ...list }: BoardListProps & { onClose: () => void }) {
  const m = useMessages();
  const title = useId();
  return (
    <Card
      variant="float"
      as="section"
      aria-labelledby={title}
      className="grid max-h-full min-h-0 grid-rows-[auto_minmax(0,1fr)]"
      data-board-list=""
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id={title} className="text-heading-sm">
          {m.business.panel.allSteps}
        </h2>
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label={m.business.frame.closeSteps}
          onClick={onClose}
        >
          <CloseIcon className="size-4" />
        </Button>
      </div>
      <ScrollArea label={m.business.next.path} className="-ms-1 -me-3 min-h-0">
        <ListBody {...list} />
      </ScrollArea>
    </Card>
  );
}

/**
 * The same list as what the viewer dialog holds under 1024 px, with the way back at its foot. The
 * dialog gives the title and the X. `data-chrome-rows` gives the rows the face of the floating card.
 */
export function BoardListInDialog({ onBack, ...list }: BoardListProps & { onBack: () => void }) {
  const m = useMessages();
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3" data-chrome-rows="">
      <ScrollArea label={m.business.next.path} className="-ms-1 min-h-0 flex-1">
        <ListBody {...list} />
      </ScrollArea>
      <Button variant="ghost" onClick={onBack}>
        {m.business.panel.back}
      </Button>
    </div>
  );
}
