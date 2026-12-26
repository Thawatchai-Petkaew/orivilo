"use client";

import type { BusinessView } from "@orivilo/intent-engine";
import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import { Button, Card, Resizable, ScrollArea } from "../components/index";
import { ChevronLeftIcon, ChevronRightIcon } from "../components/icons";
import { useMessages } from "../i18n/LocaleProvider";
import { fill } from "../i18n/messages/index";
import { nodeTitle } from "./business-text";
import {
  type DraftedNextStep,
  PATH_NODES,
  type PathNodeId,
  pathStateOf,
  outOfDateOf,
} from "./next-step";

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

/** An element's edges in the body's own px from the top of the part in view. */
function inBody(region: HTMLElement, el: Element) {
  const box = region.getBoundingClientRect();
  // The viewer opens with a scale, so screen px are read back into the body's own.
  const scale = region.offsetHeight === 0 ? 1 : box.height / region.offsetHeight || 1;
  const at = el.getBoundingClientRect();
  // In a short window the body's foot can stand under the window's edge: that part is not in view.
  const under = Math.max(0, box.bottom - window.innerHeight);
  return {
    top: (at.top - box.top) / scale,
    bottom: (at.bottom - box.top) / scale,
    height: region.clientHeight - under / scale,
  };
}

/**
 * The scroll rule of every step: it moves the body and never the window, and it is applied once the
 * body has its final width. What an action acts on stands at the body's top, so it is read from its
 * first line.
 */
export function revealSubject(region: HTMLElement, subject: Element) {
  region.scrollTop += Math.floor(inBody(region, subject).top);
}

/**
 * A failure or stop line and the button it answers: the least scroll that shows both, and where the
 * two are taller than the body, the whole line. The button is the pressed one while it has focus,
 * else the last one before the line; a line inside a drafted option answers that option's buttons.
 */
export function revealFailure(region: HTMLElement, line: Element) {
  const scope = line.closest("[data-next-subject]") ?? region;
  const active = document.activeElement;
  const button =
    active instanceof HTMLButtonElement && scope.contains(active)
      ? active
      : [...scope.querySelectorAll("button")]
          .filter((b) => line.compareDocumentPosition(b) === Node.DOCUMENT_POSITION_PRECEDING)
          .at(-1);
  const said = inBody(region, line);
  const { height } = said;
  let { top, bottom } = said;
  if (button !== undefined) {
    const pressed = inBody(region, button);
    const from = Math.min(top, pressed.top);
    const to = Math.max(bottom, pressed.bottom);
    if (to - from <= height) [top, bottom] = [from, to];
  }
  if (top < 0 || bottom - top > height) scrollBody(region, Math.floor(top));
  else if (bottom > height) scrollBody(region, Math.ceil(bottom - height));
}

/**
 * Moves the body by `by`. Where its foot stands under the window, the content can end too soon for a
 * last line to be scrolled up into view, so the content gets the missing room under it first.
 */
function scrollBody(region: HTMLElement, by: number) {
  const to = region.scrollTop + by;
  const content = region.querySelector<HTMLElement>("[data-step-content]");
  if (content) {
    content.style.paddingBottom = "";
    const short = to + region.clientHeight - content.offsetHeight;
    if (by > 0 && short > 0) {
      const own = parseFloat(getComputedStyle(content).paddingBottom) || 0;
      content.style.paddingBottom = `${Math.ceil(own + short)}px`;
    }
  }
  region.scrollTop = to;
}

/** The whole of `el` stands in the part of the body that is in view. */
export function standsInView(region: HTMLElement, el: Element) {
  const at = inBody(region, el);
  return at.top >= -1 && at.bottom <= at.height + 1;
}

/** Marks a failure or stop line that is to be brought into view, for `revealFailure`. */
const FAILURE_ATTRIBUTE = "data-step-failure";
const FAILURE = `[${FAILURE_ATTRIBUTE}]`;

/**
 * The scrolling part, named by the node. The 4 px at the start and the foot keep a field's focus
 * halo and a message box's edge whole, and the end gutter leaves the bar its room.
 */
export function StepBody({ label, children }: { label: string; children: ReactNode }) {
  const content = useRef<HTMLDivElement>(null);
  // A line that arrives is brought into view; one already there on opening is the opener's to show.
  useEffect(() => {
    const root = content.current;
    const region = root?.closest<HTMLElement>('[role="region"]');
    if (!root || !region) return;
    const watch = new MutationObserver((changes) => {
      const added = changes
        .flatMap((change) =>
          change.type === "attributes" ? [change.target] : [...change.addedNodes],
        )
        .filter((node) => node instanceof Element);
      const line = added
        .map((node) => (node.matches(FAILURE) ? node : node.querySelector(FAILURE)))
        .find((found) => found !== null);
      if (!line) return;
      revealFailure(region, line);
      // A button the scroll took out of view gives up the focus, so no Enter presses it unseen.
      const active = document.activeElement;
      if (
        active instanceof HTMLButtonElement &&
        region.contains(active) &&
        !standsInView(region, active)
      )
        region.focus({ preventScroll: true });
    });
    // A stored line becomes this visit's by gaining the mark, with no new element.
    watch.observe(root, { childList: true, subtree: true, attributeFilter: [FAILURE_ATTRIBUTE] });
    return () => watch.disconnect();
  }, []);
  // A body read to its end stays there when what is over or under it takes some of its room, so the
  // button at its end does not leave the view (design section 11).
  useEffect(() => {
    const root = content.current;
    const region = root?.closest<HTMLElement>('[role="region"]');
    if (!root || !region) return;
    let height = region.clientHeight;
    let atEnd = false;
    const read = () => {
      atEnd =
        region.scrollTop > 0 && region.scrollHeight - region.scrollTop - region.clientHeight <= 1;
    };
    const resized = new ResizeObserver(() => {
      if (atEnd && region.clientHeight < height) region.scrollTop = region.scrollHeight;
      height = region.clientHeight;
      read();
    });
    resized.observe(region);
    resized.observe(root);
    const scrolled = new AbortController();
    region.addEventListener("scroll", read, { passive: true, signal: scrolled.signal });
    return () => {
      resized.disconnect();
      scrolled.abort();
    };
  }, []);
  return (
    <ScrollArea label={label} className="-ms-1 min-h-0 flex-1">
      <div ref={content} className="ps-1 pe-3 pb-1" data-step-content="">
        {children}
      </div>
    </ScrollArea>
  );
}

/**
 * The one control under the body (design section 3): the way to the next step, to the first other
 * step that is out of date where there is no next one, or to the guidebook. None while the shown
 * step is the next one: its action is in the body.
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
  step: DraftedNextStep;
  view: BusinessView;
  shown: string;
  editing: boolean;
  guidebookHref: string | undefined;
  onNext: (id: string) => void;
}) {
  const m = useMessages();
  if (step.kind === "next" && step.node === shown) return null;
  // Settled, but not all of it stands: the guidebook is not yet the next thing.
  const old = step.kind === "next" ? undefined : outOfDateOf(view).find((id) => id !== shown);
  const to = step.kind === "next" ? step.node : old;
  if (to === undefined && guidebookHref === undefined) return null;
  if (editing) return null;
  const done =
    (PATH_NODES as readonly string[]).includes(shown) &&
    pathStateOf(view, step, shown as PathNodeId) === "done";
  // A step that is out of date does not hand on as settled work does (ORV-368 design section 5).
  const variant =
    done && !editing && !outOfDateOf(view).some((id) => id === shown) ? "primary" : "secondary";
  const chevron = <ChevronRightIcon />;
  return (
    <div className="shrink-0" data-next-step-pointer="">
      {to !== undefined ? (
        <Button
          variant={variant}
          size="lg"
          className="w-full"
          iconTrailing={chevron}
          data-next-pointer-open=""
          onClick={() => onNext(to)}
        >
          {fill(m.business.next.inView, { node: nodeTitle(m, to) })}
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
