"use client";

import { createElement, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { formatNumber } from "../../i18n/format";
import { useLocale, useMessages } from "../../i18n/LocaleProvider";
import { cx } from "../cx";
import { Skeleton } from "../skeleton/Skeleton";

export type StatTileAs = "div" | "li" | "dl-group";
export type StatTileSize = "md" | "lg";

export interface StatTileProps extends Omit<ComponentPropsWithoutRef<"div">, "children"> {
  /** What the number counts; at the top, wraps anywhere. */
  label: ReactNode;
  /** The figure, formatted in the locale; `null` shows the missing words. Digits only: never a word or a sign. */
  value: number | null;
  /** After the numeral on its baseline; may wrap under it. */
  unit?: ReactNode | undefined;
  /** One line under the value row. Every tile of a row carries a foot or none does. */
  foot?: ReactNode | undefined;
  /** `lg` (40) is for the one lead stat on a top panel. */
  size?: StatTileSize | undefined;
  /** The value row holds a Skeleton one numeral high and a status; the Skeleton wins over `value`. */
  loading?: boolean | undefined;
  /** The status words; the catalog's `statTile.loading` by default. */
  loadingLabel?: string | undefined;
  /** The missing words; the catalog's `statTile.missing` by default. */
  missingLabel?: string | undefined;
  /** Hides the numeral from a reader, for a tile whose `unit` says the number in words. */
  numeralDecorative?: boolean | undefined;
  /**
   * `li` inside a list of tiles; `dl-group` renders a `div` whose label is a `dt` and whose value
   * row and foot are `dd`s, for a tile inside a `dl`.
   */
  as?: StatTileAs | undefined;
}

/**
 * One figure that leads its tile (`uil-numeral-1`, design R3-A.1): the label at the top, the
 * numeral pinned to the bottom so the numerals of a row share one line at every label length, an
 * optional unit and foot. Its ground is the next step under its parent (`uil-layer-1`) and it draws
 * the container rim. It is not interactive: a stat that opens something sits inside an interactive
 * Card. It has no trend, change indicator, chart or icon: none of the screens holds data for one.
 */
export function StatTile({
  label,
  value,
  unit,
  foot,
  size = "md",
  loading = false,
  loadingLabel,
  missingLabel,
  numeralDecorative = false,
  as = "div",
  className,
  ...rest
}: StatTileProps) {
  const m = useMessages();
  const locale = useLocale();
  const grouped = as === "dl-group";
  const hasUnit = unit !== undefined && unit !== null && unit !== false && unit !== "";
  const hasFoot = foot !== undefined && foot !== null && foot !== false && foot !== "";
  const valueRow = loading ? (
    <>
      <Skeleton className="w-24" />
      <span role="status" className="sr-only">
        {loadingLabel ?? m.statTile.loading}
      </span>
    </>
  ) : value === null ? (
    <span className="ds-stat-tile__missing">{missingLabel ?? m.statTile.missing}</span>
  ) : (
    <>
      <span
        className="ds-stat-tile__numeral"
        data-size={size === "lg" ? "lg" : undefined}
        aria-hidden={numeralDecorative ? "true" : undefined}
      >
        {formatNumber(value, locale)}
      </span>
      {hasUnit ? <span className="ds-stat-tile__unit">{unit}</span> : null}
    </>
  );
  return createElement(
    as === "li" ? "li" : "div",
    {
      ...rest,
      className: cx("ds-stat-tile", className),
      "data-size": size === "lg" ? "lg" : undefined,
    },
    createElement(grouped ? "dt" : "p", { className: "ds-stat-tile__label" }, label),
    createElement(grouped ? "dd" : "div", { className: "ds-stat-tile__value" }, valueRow),
    hasFoot ? createElement(grouped ? "dd" : "p", { className: "ds-stat-tile__foot" }, foot) : null,
  );
}
