"use client";

import { createElement, useId, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { cx } from "../cx";
import { LadderProvider, useLadder } from "./PanelLadder";

export type PanelTitleTag = "h2" | "h3" | "h4" | "p";

interface PanelBaseProps extends Omit<ComponentPropsWithoutRef<"div">, "title"> {
  /** The title's element, from the page outline; `h3` by default. */
  titleAs?: PanelTitleTag | undefined;
  /** The quiet part of the head (a count), after the title on its baseline. */
  meta?: ReactNode | undefined;
  /** A mark or a badge at the end of the head, centred on it. Never a control. */
  end?: ReactNode | undefined;
  /** Tiles, row tiles, controls or text; each is a full line. */
  children: ReactNode;
}

export interface PanelDivProps extends PanelBaseProps {
  as?: "div" | undefined;
  /** The panel's title, a direct child of the root. */
  title?: ReactNode | undefined;
}

export interface PanelSectionProps extends PanelBaseProps {
  /** A `section` is labelled by its title, so it needs one. */
  as: "section";
  title: ReactNode;
}

export type PanelProps = PanelDivProps | PanelSectionProps;

const NESTED =
  "Panel: a nested panel never holds a nested panel, and a top panel holds tiles, never a panel (uil-layer-1)";

/**
 * A recess inside a card or a view (`uil-layer-1`, design R3-A.2): one step under its parent, no
 * rim and no border, the media radius. It sets the white ground of the tiles and row tiles inside
 * it and the card value as the fill of the controls inside it, through its recipe. It refuses to
 * sit inside another `Panel`, a `Card variant="panel"` or a `Table surface="panel"`: the ladder
 * goes page, top panel, nested panel, tile and no deeper.
 */
export function Panel({
  title,
  titleAs = "h3",
  meta,
  end,
  as = "div",
  className,
  children,
  ...rest
}: PanelProps) {
  const titleId = useId();
  if (useLadder() !== "page") throw new Error(NESTED);
  const hasTitle = title !== undefined && title !== null && title !== "" && title !== false;
  return (
    <LadderProvider value="panel">
      {createElement(
        as,
        {
          ...(as === "section" ? { "aria-labelledby": titleId } : {}),
          ...rest,
          className: cx("ds-panel", className),
        },
        hasTitle
          ? createElement(titleAs, { id: titleId, className: "ds-panel__title" }, title)
          : null,
        meta === undefined || meta === null || meta === false ? null : (
          <span className="ds-panel__meta">{meta}</span>
        ),
        end === undefined || end === null || end === false ? null : (
          <span className="ds-panel__end">{end}</span>
        ),
        children,
      )}
    </LadderProvider>
  );
}
