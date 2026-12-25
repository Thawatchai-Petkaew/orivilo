"use client";

import { FillEmptyIcon } from "../icons";
import { Skeleton } from "../skeleton/Skeleton";

export interface NodeQuote {
  id: string;
  /** The field's name. */
  label: string;
  /** The person's answer, drawn as text; `null` where there is none yet. */
  text: string | null;
}

export interface NodeQuotesProps {
  fields: readonly NodeQuote[];
  /** The words of a field with no answer. */
  missing: string;
  loading?: boolean | undefined;
}

/**
 * The person's own answers, field by field (ORV-380 design 6.1). A missing answer keeps its field's
 * name, with a dashed bar, a dashed circle and words. Not a control. A long answer is cut at three
 * lines with an ellipsis; the whole of it is in the panel.
 */
export function NodeQuotes({ fields, missing, loading = false }: NodeQuotesProps) {
  // A node being drafted says so itself, so the grey lines are silent.
  if (loading) {
    return (
      <div className="ds-node-quotes">
        <Skeleton className="w-full" />
        <Skeleton className="w-full" />
        <Skeleton className="w-3/5" />
      </div>
    );
  }
  return (
    <dl className="ds-node-quotes">
      {fields.map(({ id, label, text }) => (
        <div
          key={id}
          className="ds-node-quotes__field"
          data-missing={text === null ? "" : undefined}
        >
          <dt>{label}</dt>
          <dd>
            {text === null ? (
              <>
                <FillEmptyIcon />
                {missing}
              </>
            ) : (
              <span className="ds-node-quotes__text">
                <bdi>{text}</bdi>
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
