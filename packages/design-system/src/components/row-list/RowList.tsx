"use client";

import {
  createContext,
  createElement,
  useContext,
  type ComponentPropsWithoutRef,
  type MouseEventHandler,
  type ReactNode,
} from "react";
import { cx } from "../cx";

export type RowListTag = "ul" | "ol" | "dl" | "div";
export type RowListDensity = "comfortable" | "compact";

export interface RowListProps extends ComponentPropsWithoutRef<"ul"> {
  /** The list element; a view passes the element it renders today, so no list role or count changes. */
  as?: RowListTag | undefined;
  /** `compact`: gap 4 and a row block of 8. */
  density?: RowListDensity | undefined;
  /** `Row` elements. */
  children: ReactNode;
}

/** The list element a `Row` sits in; outside a `RowList` a row is a `div`. */
const RowListContext = createContext<RowListTag>("div");

/**
 * A list of records read one by one, each one a tile with a gap and no divider (`uil-row-1`,
 * design R3-A.3). Columns compared across rows are a Table. The tile's ground comes from its
 * parent, so the list takes no ground of its own.
 */
export function RowList({ as = "ul", density = "comfortable", className, ...rest }: RowListProps) {
  return (
    <RowListContext.Provider value={as}>
      {createElement(as, {
        ...rest,
        className: cx("ds-row-list", className),
        "data-density": density,
      })}
    </RowListContext.Provider>
  );
}

interface RowBaseProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "title" | "children" | "onClick" | "href"
> {
  /** The main line, in the row's ink; block content is allowed. In a `dl` it is the `dt`. */
  title: ReactNode;
  /** Under the title, in the meta ink. In a `dl` it sits with `end` in the `dd`. */
  meta?: ReactNode | undefined;
  /** A checkbox, an avatar, a mark or a swatch at the start; never shrinks. In a `dl` it sits in the `dt`, before the title. */
  lead?: ReactNode | undefined;
  /** A badge, a value, a kbd or an action at the end; never shrinks; centred on the row. */
  end?: ReactNode | undefined;
}

/** `selected` and `current` never come together: a row is picked, or it is the one happening now. */
type RowState =
  | { selected?: boolean | undefined; current?: false | undefined }
  | { selected?: false | undefined; current?: boolean | undefined };

/** The tile is a static row, a link (`href`) or a button (`onClick`); a link is never disabled. */
type RowKind =
  | { href?: undefined; onClick?: undefined; disabled?: boolean | undefined }
  | { href: string; onClick?: undefined; disabled?: false | undefined }
  | {
      href?: undefined;
      onClick: MouseEventHandler<HTMLButtonElement>;
      disabled?: boolean | undefined;
    };

export type RowProps = RowBaseProps & RowState & RowKind;

const NO_INTERACTIVE_DL = "Row: a row in a dl is not a link or a button (uil-row-1)";

/**
 * One record as a tile (`uil-row-1`): lead, main (title and meta) and end slots on the ground of
 * its parent, the container rim at rest, the hairline on hover and the border form of focus on a
 * row that acts. The one current row says it is current in its own words (`meta`); the ground
 * alone never does. An interactive row holds no other control, which a catalog rule and the plays
 * hold, because slot content is opaque here.
 */
export function Row(props: RowProps) {
  const list = useContext(RowListContext);
  const {
    title,
    meta,
    lead,
    end,
    selected = false,
    current = false,
    disabled = false,
    href,
    onClick,
    className,
    ...rest
  } = props;
  const interactive = href !== undefined || onClick !== undefined;
  const hasMeta = meta !== undefined && meta !== null && meta !== false && meta !== "";
  const hasEnd = end !== undefined && end !== null && end !== false;
  const hasLead = lead !== undefined && lead !== null && lead !== false;
  const marks: Record<string, string> = {
    ...(selected ? { "data-selected": "" } : {}),
    ...(current ? { "data-current": "" } : {}),
    ...(disabled ? { "data-disabled": "" } : {}),
    ...(interactive ? { "data-interactive": "" } : {}),
  };
  const cls = cx("ds-row", className);

  if (list === "dl") {
    if (interactive) throw new Error(NO_INTERACTIVE_DL);
    return (
      <div {...rest} {...marks} className={cls}>
        <dt className="ds-row__main">
          {hasLead ? <span className="ds-row__lead">{lead}</span> : null}
          {title}
        </dt>
        {hasMeta || hasEnd ? (
          <dd className="ds-row__end">
            {hasMeta ? <span className="ds-row__meta">{meta}</span> : null}
            {hasEnd ? end : null}
          </dd>
        ) : null}
      </div>
    );
  }

  // A link or a button holds phrasing content only, so its slots are spans; a static row's slots
  // are divs, so a view may pass block content (its paragraphs) as the title.
  const slot = interactive ? "span" : "div";
  const content = (
    <>
      {hasLead ? createElement(slot, { className: "ds-row__lead" }, lead) : null}
      {createElement(
        slot,
        { className: "ds-row__main" },
        title,
        hasMeta ? createElement(slot, { className: "ds-row__meta" }, meta) : null,
      )}
      {hasEnd ? createElement(slot, { className: "ds-row__end" }, end) : null}
    </>
  );
  // In a ul or an ol every row is a list item; the interactive element sits inside it.
  const item = (node: ReactNode) => (list === "ul" || list === "ol" ? <li>{node}</li> : node);

  if (href !== undefined) {
    return item(
      <a
        {...(rest as ComponentPropsWithoutRef<"a">)}
        {...marks}
        href={href}
        className={cls}
        aria-current={selected ? "true" : undefined}
      >
        {content}
      </a>,
    );
  }
  if (onClick !== undefined) {
    return item(
      <button
        {...(rest as ComponentPropsWithoutRef<"button">)}
        {...marks}
        type="button"
        className={cls}
        disabled={disabled}
        aria-pressed={selected}
        onClick={onClick}
      >
        {content}
      </button>,
    );
  }
  return createElement(
    list === "div" ? "div" : "li",
    { ...rest, ...marks, className: cls },
    content,
  );
}
