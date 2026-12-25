"use client";

import type { BusinessFieldLabelKey, FoundationNode } from "@orivilo/intent-engine";
import { Panel } from "../components/index";
import { useMessages } from "../i18n/LocaleProvider";
import type { Messages } from "../i18n/messages/index";
import { FIELD_NOTE, labelOfKey } from "./business-text";
import { Notice } from "./brand-report";

/** The person's words a drafted item starts from, each under the label of the answer they stand in. */
export function RestsOn({
  quotes,
}: {
  quotes: readonly { text: string; labelKey: BusinessFieldLabelKey }[];
}) {
  const m = useMessages();
  return (
    <div className="mt-2 flex min-w-0 flex-col gap-1">
      <p className={FIELD_NOTE}>{m.business.positioning.restsOn}</p>
      <ul className="flex flex-col gap-2">
        {quotes.map((quote, q) => (
          <li key={q} className="flex min-w-0 flex-col">
            <p className="whitespace-pre-wrap text-body-sm" data-quote="">
              <q>
                <bdi>{quote.text}</bdi>
              </q>
            </p>
            <p className={FIELD_NOTE}>{labelOfKey(m, quote.labelKey)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The pieces the foundation views share (ORV-291 design sections 4 and 5): the project id the client
 * check parses with, the failure region under a row of buttons, and the field that shows a proxy
 * answer in the person's own words.
 */

/**
 * The grid every view's `[data-fields]` container takes (ORV-322 round 3, design R3-F): two fields
 * up where the view is wider than two 17 rem columns, one up at 360, 12 px between. A field that
 * holds a list, the emphasis card and every child that is not a field take `FIELD_WIDE`.
 */
export const FIELD_GRID = "grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-3";
export const FIELD_WIDE = "col-span-full";
/**
 * A pair of tiles inside one Panel (design R3-I.4): two up where half the row, less the 12 px gap,
 * is at least 17 rem (the field grid's own minimum), one up where it is not, so a label's longest
 * phrase has its line. A track is never under half the row less the gap, so it is never three up.
 */
export const PAIR_GRID =
  "grid grid-cols-[repeat(auto-fit,minmax(max(min(100%,17rem),calc((100%_-_0.75rem)/2)),1fr))] gap-3";

/** The editor check needs a project id to parse; the screen does not know it. */
export const NO_PROJECT = "00000000-0000-4000-8000-000000000000";

/**
 * Marks the first radio of a question as the control the board's next step points at (ORV-346 row 3):
 * the radio is a Radix item of the shared `RadioGroup`, which takes no extra attribute, so the view
 * sets `data-next-action` on the element once it is drawn. For use as a `ref` of the box that holds the group.
 */
export function markFirstRadio(box: HTMLElement | null) {
  box?.querySelector<HTMLElement>('[role="radio"]')?.setAttribute("data-next-action", "");
}

/** A failed call's line under the controls: the live alert region is always there, so it is announced once. */
export function FailureRegion({ line }: { line: string | undefined }) {
  return (
    <div role="alert">
      {line === undefined ? null : (
        <div className="mt-3" data-step-failure="">
          <Notice variant="danger" text={line} live="off" />
        </div>
      )}
    </div>
  );
}

/**
 * The saved answer of a step that can be changed again, as one string; null before an answer. An editor
 * remembers the one it opened on, so a save that landed is told apart from a save that is allowed.
 */
export function savedAnswerOf(node: FoundationNode): string | null {
  if (node.id === "name") return node.name;
  if (node.id === "identity-frame")
    return node.axes === null
      ? null
      : JSON.stringify([node.person, node.never, node.axes, node.by?.label]);
  if (node.id === "core-idea")
    return node.statement === null
      ? null
      : JSON.stringify([node.statement.text, node.statement.label, node.remember]);
  return null;
}

/**
 * Whether an open editor has nothing left to do: its text was sent and the saved answer is another one
 * now, with no refusal. An answer that arrives any other way, as from another tab, leaves what was
 * typed on screen.
 */
export const editorDone = (
  editor: { from?: string | undefined; sent?: boolean | undefined },
  answer: string | null,
  failed: boolean,
) => editor.sent === true && !failed && (editor.from ?? null) !== answer;

/** A tab in pasted text becomes a space (ORV-362 comment 11502). */
export const untabbed = (text: string) => text.replaceAll("\t", " ");

/**
 * A proxy answer: the person's words as text with the label that says so, or the fallback line.
 * `by` replaces "your words" where the answer came from a draft.
 */
export function AnswerField({
  field,
  title,
  text,
  fallback,
  m,
  by,
}: {
  by?: string | undefined;
  field: "person" | "never" | "remember";
  title: string;
  text: string | null;
  fallback: string;
  m: Messages;
}) {
  return (
    <Panel data-field={field}>
      <h3 className={FIELD_NOTE}>{title}</h3>
      {text === null ? (
        <p className={FIELD_NOTE}>{fallback}</p>
      ) : (
        <>
          <p className="whitespace-pre-wrap">
            <bdi>{text}</bdi>
          </p>
          <p className={FIELD_NOTE}>{by ?? m.business.label.yourWords}</p>
        </>
      )}
    </Panel>
  );
}

/**
 * Gives the focus to what a draft filled, only when nobody is using it (ORV-373): it stands on
 * nothing, on a frame around the target (the page, the step's body or its dialog), or on the button
 * that asked. A card, a row or a text box keeps it.
 */
export function focusArrived(target: HTMLElement | null | undefined) {
  if (!target) return;
  const held = document.activeElement;
  if (
    held === null ||
    held.contains(target) ||
    held.matches('[data-choice="draft"], [data-choice="draw"], [data-slot-action]')
  )
    target.focus();
}
