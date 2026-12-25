"use client";

import type { ReactNode } from "react";
import { Skeleton, SkeletonGroup } from "../skeleton/Skeleton";
import { graphemes, statementFit } from "./fit";

/** A run that stays on one line is this long at most, in graphemes. */
const WHOLE_RUN = 14;

interface NodeStatementText {
  /** A text of a person or a model: drawn as text, never as markup. */
  text: string;
  /** The most lines of a long sentence: 7, or 5 for the core idea. */
  lines?: 5 | 7 | undefined;
  loading?: boolean | undefined;
}

export type NodeStatementProps = NodeStatementText &
  (
    | {
        /** Runs of the text that are the person's own, in order, as UTF-16 offsets. */
        own: readonly { start: number; end: number }[];
        /** The legend and the lead of the hidden line, "From your answers". */
        ownLabel: string;
      }
    | { own?: undefined; ownLabel?: string | undefined }
  );

/**
 * The thing itself as one large sentence (ORV-380 design 6.2). The person's own words carry a
 * dotted underline, the legend is its own example, and a screen reader hears them named after the
 * sentence, because `mark` alone is not announced. Not a control. The sentence is cut with an
 * ellipsis; the whole of it is in the panel.
 */
export function NodeStatement({
  text,
  own,
  ownLabel,
  lines = 7,
  loading = false,
}: NodeStatementProps) {
  if (loading) {
    return (
      <SkeletonGroup className="ds-node-statement">
        <Skeleton className="w-full" />
        <Skeleton className="w-full" />
        <Skeleton className="w-3/5" />
      </SkeletonGroup>
    );
  }
  const parts: ReactNode[] = [];
  const runs: string[] = [];
  let at = 0;
  for (const { start, end } of own ?? []) {
    const run = text.slice(start, end);
    runs.push(run);
    parts.push(
      text.slice(at, start),
      <mark key={start} data-whole={graphemes(run) <= WHOLE_RUN ? "" : undefined}>
        {run}
      </mark>,
    );
    at = end;
  }
  parts.push(text.slice(at));
  return (
    <div className="ds-node-statement" data-fit={statementFit(text)} data-lines={lines}>
      <p className="ds-node-statement__text">
        <bdi>{parts}</bdi>
      </p>
      {runs.length > 0 ? (
        <>
          <p className="ds-node-statement__legend" aria-hidden="true">
            <mark>{ownLabel}</mark>
          </p>
          <p className="sr-only">
            {ownLabel}: <bdi>{runs.join(", ")}</bdi>
          </p>
        </>
      ) : null}
    </div>
  );
}
