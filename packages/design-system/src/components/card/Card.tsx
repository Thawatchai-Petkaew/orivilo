"use client";

import {
  createContext,
  createElement,
  useContext,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { useInBackdrop } from "../backdrop/BackdropContext";
import { cx } from "../cx";
import { LadderProvider } from "../panel/PanelLadder";

export type CardStaticTag = "div" | "article" | "section" | "li";

/**
 * `default` is a card on the page; `panel` is a top panel on a `Backdrop`; `float` is a solid part
 * over a canvas; the planes are `CardPlaneProps`.
 */
export type CardSurface = "default" | "panel" | "float";
export type CardPlane = "emphasis" | "inverse";

export interface CardStaticProps extends ComponentPropsWithoutRef<"div"> {
  /** `panel` is a top panel: glass over the `Backdrop`, which it must sit on (`uil-glass-1`). */
  variant?: CardSurface | undefined;
  /** The element; `div` by default, `li` inside a list, `article` for a self-contained unit. */
  as?: CardStaticTag | undefined;
  interactive?: false | undefined;
  href?: undefined;
  /** Shows `surface.selected` and a `selection.fg` edge; the consumer labels what it means. */
  selected?: boolean | undefined;
  /**
   * With `variant="float"`: a bar, a row at least `size.touch` high whose labels are one line in
   * `font.chrome`. Text to read inside it takes `font-body` (ORV-379 D8).
   */
  shape?: "bar" | undefined;
  /** With `shape="bar"`: the edge runs from `ai.gradient-start` to `ai.gradient-end`, standing still. */
  live?: boolean | undefined;
}

/**
 * A plane (`uil-emphasis-1`): the view's one decided statement on the emphasis plane, or one
 * message on the inverse ground. Static only: it is never interactive, linked or selected, and an
 * emphasis card holds text only (no control, link, badge or coloured text; the project `afterEach`
 * reads it). At most one of each per view.
 */
export interface CardPlaneProps extends ComponentPropsWithoutRef<"div"> {
  variant: CardPlane;
  as?: CardStaticTag | undefined;
  interactive?: false | undefined;
  href?: undefined;
  selected?: undefined;
}

export interface CardButtonProps extends Omit<ComponentPropsWithoutRef<"button">, "type"> {
  variant?: CardSurface | undefined;
  /** The whole card is one button; it must contain no other control (catalog rule). */
  interactive: true;
  href?: undefined;
  as?: undefined;
  /** Rendered as `aria-pressed`. */
  selected?: boolean | undefined;
}

export interface CardLinkProps extends ComponentPropsWithoutRef<"a"> {
  variant?: CardSurface | undefined;
  /** The whole card is one link; it must contain no other control (catalog rule). */
  interactive: true;
  href: string;
  as?: undefined;
  /** Rendered as `aria-current="true"`. */
  selected?: boolean | undefined;
}

export type CardProps = CardStaticProps | CardPlaneProps | CardButtonProps | CardLinkProps;

const CardContext = createContext<{ interactive: boolean }>({ interactive: false });

const OWN_KEYS = [
  "as",
  "interactive",
  "selected",
  "className",
  "variant",
  "shape",
  "live",
] as const;

const NO_BACKDROP = "Card: a top panel sits on the Backdrop (uil-glass-1)";

/** The element's own props: everything the card does not consume itself. */
function elementProps(props: CardProps, drop: readonly string[] = OWN_KEYS) {
  return Object.fromEntries(Object.entries(props).filter(([key]) => !drop.includes(key)));
}

/**
 * A self-contained unit the user acts on or compares with its siblings (DESIGN.md §6). A card has
 * no edge in either mode since ORV-322 (`border.card` is transparent): the card value on the page
 * is one step of the surface ladder, 1.10 in light and 1.09 in dark. Hover on an interactive card
 * shows the light hairline, never a tint alone; selected shows `surface.selected` and a
 * `selection.fg` edge, distinct from the focus ring. `variant` adds the emphasis and inverse planes
 * and the top panel on a `Backdrop` (ORV-325); no `variant` is today's card. `float` (ORV-379) is a
 * solid card with the float rim and shadow; `shape="bar"` lays it out as a bar.
 */
export function Card(props: CardProps) {
  const selected = props.selected ?? false;
  const variant = props.variant ?? "default";
  const inBackdrop = useInBackdrop();
  if (variant === "panel" && !inBackdrop) throw new Error(NO_BACKDROP);
  const className = cx("ds-card", props.className);
  const dataVariant = variant === "default" ? undefined : variant;
  const shape = !props.interactive && "shape" in props ? props.shape : undefined;
  const live = !props.interactive && "live" in props && props.live;
  // A top panel holds tiles and row tiles, never a nested `Panel`: its children read this level.
  const level = (node: ReactNode) =>
    variant === "panel" ? <LadderProvider value="top-panel">{node}</LadderProvider> : node;
  if (props.interactive && typeof props.href === "string") {
    return level(
      <CardContext.Provider value={{ interactive: true }}>
        <a
          {...(elementProps(props) as ComponentPropsWithoutRef<"a">)}
          className={className}
          data-variant={dataVariant}
          data-interactive=""
          data-selected={selected ? "" : undefined}
          aria-current={selected ? "true" : undefined}
        />
      </CardContext.Provider>,
    );
  }
  if (props.interactive) {
    return level(
      <CardContext.Provider value={{ interactive: true }}>
        <button
          {...(elementProps(props, [...OWN_KEYS, "href"]) as ComponentPropsWithoutRef<"button">)}
          type="button"
          className={className}
          data-variant={dataVariant}
          data-interactive=""
          data-selected={selected ? "" : undefined}
          aria-pressed={selected}
        />
      </CardContext.Provider>,
    );
  }
  // `createElement` because a union of tag names does not type-check as a JSX element under
  // exactOptionalPropertyTypes.
  return level(
    <CardContext.Provider value={{ interactive: false }}>
      {createElement(props.as ?? "div", {
        ...elementProps(props, [...OWN_KEYS, "href"]),
        className,
        ...(dataVariant ? { "data-variant": dataVariant } : {}),
        ...(selected ? { "data-selected": "" } : {}),
        ...(shape ? { "data-shape": shape } : {}),
        ...(live ? { "data-live": "" } : {}),
      })}
    </CardContext.Provider>,
  );
}

export type CardTitleTag = "h2" | "h3" | "h4" | "p" | "span";

export interface CardTitleProps extends ComponentPropsWithoutRef<"h3"> {
  /** Heading level from the page outline; `h3` by default. Inside an interactive card it is a `span`, because a heading cannot sit inside a button or link. */
  as?: CardTitleTag | undefined;
}

export function CardTitle({ as, className, ...rest }: CardTitleProps) {
  const { interactive } = useContext(CardContext);
  const Tag = as ?? (interactive ? "span" : "h3");
  return <Tag {...rest} className={cx("ds-card__title", className)} />;
}

export interface CardValueProps extends ComponentPropsWithoutRef<"p"> {
  /** Digits, a unit and a sign only; the numeral tracking is never applied to Thai text (DESIGN.md §3.3). */
  children: ReactNode;
}

/** The big figure of a bento tile: body face at weight 500, tight tracking on digits. */
export function CardValue({ className, ...rest }: CardValueProps) {
  const { interactive } = useContext(CardContext);
  const Tag = interactive ? "span" : "p";
  return <Tag {...rest} className={cx("ds-card__value", className)} />;
}

/** Actions or meta at the bottom of a static card; never inside an interactive card. */
export function CardFooter({ className, ...rest }: ComponentPropsWithoutRef<"div">) {
  return <div {...rest} className={cx("ds-card__footer", className)} />;
}
