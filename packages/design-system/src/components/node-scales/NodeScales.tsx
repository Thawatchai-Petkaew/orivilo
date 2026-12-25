"use client";

import { FillEmptyIcon } from "../icons";
import { Skeleton } from "../skeleton/Skeleton";
import { Tag } from "../tag/Tag";

export interface ScaleRow {
  id: string;
  /** The two ends, in words short enough for one column of a node. */
  low: string;
  high: string;
  /** The place between them; 3 is the middle, where neither end is heavier. */
  point: 1 | 2 | 3 | 4 | 5;
  /**
   * What a screen reader hears for the whole row: its axis first, then the point, so that a point
   * in the middle still says which scale it is ("From Serious to Playful: 3, in the middle").
   */
  label: string;
}

export interface NodeScalesProps {
  /** Up to five short words; texts of a person or a model. */
  traits: readonly string[];
  /** A whole sentence quoted in place of the words; `own` when the person wrote it. */
  said?: { text: string; own: boolean } | null | undefined;
  /** The name of the three words, shown where there are none. */
  wordsLabel: string;
  /** The feeling to avoid under its name; `text` is `null` where it was not given. */
  avoid: { label: string; text: string | null };
  /** What the three words or the feeling say where they were not given. */
  missing: string;
  /** `null` where there are no scales: no empty track is drawn. */
  scales: readonly ScaleRow[] | null;
  loading?: boolean | undefined;
}

const STOPS = [1, 2, 3, 4, 5] as const;

/**
 * A personality as words, the feeling to avoid and scales one reads and does not move (ORV-380
 * design 6.3). Not a control. A row is its `label` to a screen reader and its picture to the eye.
 */
export function NodeScales({
  traits,
  said,
  wordsLabel,
  avoid,
  missing,
  scales,
  loading = false,
}: NodeScalesProps) {
  // A node being drafted says so itself, so the grey shapes are silent.
  if (loading) {
    return (
      <div className="ds-node-scales">
        <div className="ds-node-scales__traits">
          <Skeleton shape="block" className="h-8 w-20" />
          <Skeleton shape="block" className="h-8 w-20" />
          <Skeleton shape="block" className="h-8 w-16" />
        </div>
        {STOPS.map((line) => (
          <Skeleton key={line} className="w-full" />
        ))}
      </div>
    );
  }
  const gap = (label: string) => (
    <p className="ds-node-scales__none">
      <span className="ds-node-scales__avoid-label">{label}</span>
      <span className="ds-node-scales__gap">
        <FillEmptyIcon />
        {missing}
      </span>
    </p>
  );
  return (
    <div className="ds-node-scales">
      {said ? (
        <div className="ds-node-scales__said" data-own={said.own ? "" : undefined}>
          <p className="ds-node-scales__said-text">
            <bdi>{said.text}</bdi>
          </p>
        </div>
      ) : traits.length > 0 ? (
        <div className="ds-node-scales__traits">
          {traits.map((trait, index) => (
            <bdi key={index} className="max-w-full min-w-0">
              <Tag label={trait} />
            </bdi>
          ))}
        </div>
      ) : (
        gap(wordsLabel)
      )}
      {avoid.text === null ? (
        gap(avoid.label)
      ) : (
        <p className="ds-node-scales__avoid">
          <span className="ds-node-scales__avoid-label">{avoid.label}</span>
          <bdi className="ds-node-scales__feel">{avoid.text}</bdi>
        </p>
      )}
      {scales ? (
        <ul className="ds-node-scales__rows">
          {scales.map(({ id, low, high, point, label }) => (
            <li key={id}>
              <span aria-hidden="true" data-on={point < 3 ? "" : undefined}>
                {low}
              </span>
              <i aria-hidden="true">
                {STOPS.map((stop) => (
                  <b key={stop} data-on={stop === point ? "" : undefined} />
                ))}
              </i>
              <span aria-hidden="true" data-on={point > 3 ? "" : undefined}>
                {high}
              </span>
              <span className="sr-only">{label}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
