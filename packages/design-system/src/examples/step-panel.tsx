"use client";

import type { BusinessView } from "@orivilo/intent-engine";
import type { ReactNode, RefObject } from "react";
import { Button, Card, Resizable, ScrollArea } from "../components/index";
import { ChevronLeftIcon, ChevronRightIcon } from "../components/icons";
import { useMessages } from "../i18n/LocaleProvider";
import { fill } from "../i18n/messages/index";
import { nodeTitle } from "./business-text";
import { type NextStep, PATH_NODES, type PathNodeId, pathStateOf } from "./next-step";

/**
 * The step of one node beside the board (ORV-367 design sections 2, 3 and 6): its head, its body
 * that scrolls and its foot that stays. From `SIDE_FROM` px of the page's content the three stand in
 * a resizable column at the board's start side; under it the body and the foot stand in the viewer
 * dialog. Parts of the board screen, not components of the library.
 */

/** Content width, in px, from which the step stands beside the board (design L1). */
export const SIDE_FROM = 976;
const GAP = 24;
const BOARD_MIN = 552;
const PANEL = { first: 480, min: 400, max: 640 } as const;

/** The most the panel may take, so the board keeps its least width (design L3 and L4). */
const panelMax = (content: number) => Math.min(PANEL.max, content - GAP - BOARD_MIN);

/**
 * The scrolling part, named by the node. The 4 px at the start keep a field's focus halo whole, and
 * the end gutter leaves the bar its room.
 */
export function StepBody({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ScrollArea label={label} className="-ms-1 min-h-0 flex-1">
      <div className="ps-1 pe-3">{children}</div>
    </ScrollArea>
  );
}

/**
 * The one control under the body (design section 3): the way to the next step, or to the guidebook
 * when there is no next one. None while the shown step is the next one: its action is in the body.
 * `primary` only when the shown step is done and no editor is open in it.
 */
export function StepFoot({
  step,
  view,
  shown,
  editing,
  guidebookHref,
  onNext,
}: {
  step: NextStep;
  view: BusinessView;
  shown: string;
  editing: boolean;
  guidebookHref: string | undefined;
  onNext: (id: string) => void;
}) {
  const m = useMessages();
  if (step.kind === "next" && step.node === shown) return null;
  if (step.kind !== "next" && guidebookHref === undefined) return null;
  const done =
    (PATH_NODES as readonly string[]).includes(shown) &&
    pathStateOf(view, step, shown as PathNodeId) === "done";
  const variant = done && !editing ? "primary" : "secondary";
  const chevron = <ChevronRightIcon />;
  return (
    <div className="shrink-0" data-next-step-pointer="">
      {step.kind === "next" ? (
        <Button
          variant={variant}
          size="lg"
          className="w-full"
          iconTrailing={chevron}
          data-next-pointer-open=""
          onClick={() => onNext(step.node)}
        >
          {fill(m.business.next.inView, { node: nodeTitle(m, step.node) })}
        </Button>
      ) : (
        <Button variant={variant} size="lg" className="w-full" iconTrailing={chevron} asChild>
          <a href={guidebookHref} data-next-pointer-open="">
            {m.business.board.openGuidebook}
          </a>
        </Button>
      )}
    </div>
  );
}

/**
 * The side container: the column with its handle and the card in it, a dialog that is not modal and
 * is named by its title. The head has one control that closes the step.
 */
export function StepSide({
  shellRef,
  titleId,
  title,
  gateLine,
  stepNumber,
  contentWidth,
  onClose,
  children,
}: {
  shellRef: RefObject<HTMLDivElement | null>;
  titleId: string;
  title: string;
  gateLine: string | undefined;
  /** The step's place in the path of nine; a node outside the path has none. */
  stepNumber: number | undefined;
  contentWidth: number;
  onClose: () => void;
  /** The body and the foot. */
  children: ReactNode;
}) {
  const m = useMessages();
  return (
    <Resizable
      side="start"
      collapsible={false}
      label={m.business.panel.label}
      storageKey="business-step-panel"
      defaultSize={PANEL.first}
      minSize={PANEL.min}
      maxSize={panelMax(contentWidth)}
      className="h-[max(560px,calc(100dvh-216px))]"
    >
      <div ref={shellRef} className="flex min-h-0 flex-1 flex-col">
        <Card
          role="dialog"
          aria-labelledby={titleId}
          aria-describedby={gateLine === undefined ? undefined : `${titleId}-gate`}
          data-step-panel=""
          // The card's own recipe wins over a plain utility; the panel's 16 and 12 are its layout.
          className="min-h-0 flex-1 gap-3! p-4!"
        >
          <div className="flex shrink-0 flex-col gap-2" data-step-head="">
            <div className="flex items-center justify-between gap-3">
              <Button
                variant="ghost"
                size="sm"
                className="-ms-3"
                iconLeading={<ChevronLeftIcon />}
                data-step-close=""
                onClick={onClose}
              >
                {m.business.panel.allSteps}
              </Button>
              {stepNumber === undefined ? null : (
                <p className="text-body-sm text-text-secondary" data-step-count="">
                  {fill(m.business.panel.stepOf, {
                    n: String(stepNumber),
                    total: String(PATH_NODES.length),
                  })}
                </p>
              )}
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <h2 id={titleId} className="text-heading-md">
                {title}
              </h2>
              {gateLine === undefined ? null : (
                <p id={`${titleId}-gate`} className="text-body-sm text-text-secondary">
                  {gateLine}
                </p>
              )}
            </div>
          </div>
          {children}
        </Card>
      </div>
    </Resizable>
  );
}
