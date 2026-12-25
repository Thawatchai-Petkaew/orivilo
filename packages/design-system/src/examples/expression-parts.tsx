import type { FoundationFieldKey } from "@orivilo/intent-engine";
import type { ReactNode } from "react";
import { Panel } from "../components/index";
import { useMessages } from "../i18n/LocaleProvider";
import { FIELD_NOTE, foundationFieldLabel } from "./business-text";

/**
 * The two parts the brand expression views share (ORV-298 design section 4.1). Words only: no badge,
 * chip, swatch or icon carries a value, and the brand accent marks nothing. Every string reaches
 * these parts already resolved from the catalog; a value is a word the engine's key gave.
 */

/**
 * One decision as text: the field name, the value word in the primary ink, each reason and the rule
 * line in the secondary note. The decision reads first and the why under it. `reasons` is a list
 * because Logo type can show two (design section 7). `children` are further lines of the decision
 * between its reasons and its rule: Logo type's name length line (design 7.2).
 *
 * Two optional slots carry the palette of the Colour view (ORV-320 design A3); a view that passes
 * neither is drawn exactly as before. `sample` is the decision's colour, in a block of its own right
 * under the value word and above the reasons, so the colours are read next to the words that name
 * them. `after` follows the rule line: what the rules' answer brings with it, which explains the
 * decision and so comes after the reason and the rule it rests on.
 */
export function DecisionLine({
  field,
  value,
  reasons,
  rule,
  children,
  sample,
  after,
  className,
}: {
  field: FoundationFieldKey;
  value: string;
  reasons: readonly string[];
  rule: string;
  children?: ReactNode;
  sample?: ReactNode;
  after?: ReactNode;
  /** Layout only: the view's field grid passes the span of a field that holds a list. */
  className?: string;
}) {
  const m = useMessages();
  return (
    <Panel className={className} data-field={field}>
      <h3 className={FIELD_NOTE}>{foundationFieldLabel(m, field)}</h3>
      <p data-value>{value}</p>
      {sample === undefined || sample === null ? null : <div data-sample>{sample}</div>}
      {reasons.map((reason) => (
        <p key={reason} className={FIELD_NOTE}>
          {reason}
        </p>
      ))}
      {children}
      <p className={FIELD_NOTE} data-rule>
        {rule}
      </p>
      {after}
    </Panel>
  );
}

/**
 * What stands in the place of the reason under a value the rules drafted (ORV-374, ORV-368 design
 * section 7). With the node's question open it is set for now, and the answer settles it; with the
 * question answered the value still waits for an earlier step. `ofColour` is the Colour view's line,
 * which has no question of its own to answer.
 */
export function AssumedNote({
  answered,
  ofColour,
}: {
  answered: boolean;
  /** The Colour view's line; `own` where the personality is the person's own already. */
  ofColour?: "drafted" | "own" | undefined;
}) {
  const m = useMessages();
  return (
    <p className={`${FIELD_NOTE} text-pretty`} data-assumed>
      {answered
        ? m.business.mark.before
        : ofColour === "own"
          ? m.business.mark.assumedColorOwn
          : ofColour === "drafted"
            ? m.business.mark.assumedColor
            : m.business.mark.assumed}
    </p>
  );
}

/**
 * A drafted value where the settled one stands: the field name, the value word and `AssumedNote`.
 * `note` is the Colour view's, which says its set-for-now line once: `colour` under the first box,
 * `none` under the others.
 */
export function DraftedLine({
  field,
  value,
  answered,
  note,
  children,
  className,
}: {
  field: FoundationFieldKey;
  value: string;
  answered: boolean;
  note?: "colour" | "colourOwn" | "none" | undefined;
  /** Further lines of the field, after the note. */
  children?: ReactNode;
  /** Layout only, as `DecisionLine`'s. */
  className?: string;
}) {
  const m = useMessages();
  return (
    <Panel className={className} data-field={field} data-drafted="">
      <h3 className={FIELD_NOTE}>{foundationFieldLabel(m, field)}</h3>
      <p data-value>{value}</p>
      {note === "none" ? null : (
        <AssumedNote
          answered={answered}
          ofColour={note === "colour" ? "drafted" : note === "colourOwn" ? "own" : undefined}
        />
      )}
      {children}
    </Panel>
  );
}

/**
 * `business.label.byRule`: the decisions above were worked out by fixed rules, not by AI. Once per
 * view with a decision (`expression-honest-1`); the caller places it first in the labels block.
 */
export function ByRuleLabel() {
  const m = useMessages();
  return <p className={FIELD_NOTE}>{m.business.label.byRule}</p>;
}
