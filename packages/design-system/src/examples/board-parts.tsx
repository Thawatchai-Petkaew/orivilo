"use client";

import {
  type ReactNode,
  type RefCallback,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Badge,
  Button,
  Card,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Logo,
  Tooltip,
} from "../components/index";
import {
  BrandBookIcon,
  ChevronDownIcon,
  DarkModeIcon,
  LightModeIcon,
  StepsIcon,
} from "../components/icons";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { isLocale, type Locale, LOCALE_NAMES, LOCALES } from "../i18n/locale";
import { fill } from "../i18n/messages/index";
import { useChatSize } from "./board-chat";
import type { ListStage } from "./board-list";
import { type Box, mapFits, type Places, placesOf } from "./board-places";
import { formatSavedAt } from "./business-text";

/**
 * The floating parts of the canvas screen (ORV-379 design sections 2, 9 and 12): the top row and
 * the case that puts every part at its place by `placesOf`. Everything comes in as props; nothing
 * here reads a project. Parts of the board screen, not components of the library.
 */

export interface BrandLink {
  id: string;
  name: string;
  href: string;
}

export interface BoardBrandProps {
  name: string;
  /** When the project was saved, as an ISO time. */
  savedAt: string;
  /** The person's other brands, newest first; five are shown. */
  brands?: readonly BrandLink[] | undefined;
  /** The list of every brand. */
  allHref: string;
  /** "Your answers from the form". Absent, the item is not drawn. */
  onAnswers?: (() => void) | undefined;
  /** Absent, the menu has no language group. */
  onLanguage?: ((locale: Locale) => void) | undefined;
}

const OTHER_BRANDS = 5;

/** The brand's button, which is the page's `h1`, and its menu. */
export function BoardBrand({
  name,
  savedAt,
  brands = [],
  allHref,
  onAnswers,
  onLanguage,
}: BoardBrandProps) {
  const m = useMessages();
  const locale = useLocale();
  // The answers move the focus to the board, so the menu must not take it back.
  const toBoard = useRef(false);
  return (
    <Card variant="float" shape="bar" className="w-fit max-w-full min-w-24" data-board-brand="">
      <h1 className="flex min-w-0 flex-1">
        <DropdownMenu>
          <DropdownMenuTrigger>
            <Button variant="ghost" className="min-w-0 flex-1">
              <Logo kind="mark" decorative />
              <span className="min-w-0">
                {/* The name is the box that is cut, so nothing in it reaches past the button. */}
                <bdi className="block truncate" data-brand-name="">
                  {name}
                </bdi>
              </span>
              <ChevronDownIcon className="size-4 shrink-0" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            width="panel"
            // As near the window's edge as any floating part; a longer menu scrolls.
            collisionPadding={12}
            onCloseAutoFocus={(event) => {
              if (!toBoard.current) return;
              toBoard.current = false;
              event.preventDefault();
              onAnswers?.();
            }}
          >
            <DropdownMenuLabel>
              <span className="block wrap-anywhere text-text-primary">
                <bdi>{name}</bdi>
              </span>
              <span className="block">
                {fill(m.business.board.savedAt, { date: formatSavedAt(savedAt, locale) })}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {brands.length > 0 ? (
              <DropdownMenuLabel>{m.business.frame.otherBrands}</DropdownMenuLabel>
            ) : null}
            {brands.slice(0, OTHER_BRANDS).map((brand) => (
              <DropdownMenuItem key={brand.id} href={brand.href}>
                <bdi>{brand.name}</bdi>
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem href={allHref}>{m.business.frame.allBrands}</DropdownMenuItem>
            {onAnswers === undefined ? null : (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => {
                    toBoard.current = true;
                  }}
                >
                  {m.business.frame.answers}
                </DropdownMenuItem>
              </>
            )}
            {onLanguage === undefined ? null : (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>{m.business.frame.language}</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={locale}
                  onValueChange={(next) => {
                    if (isLocale(next)) onLanguage(next);
                  }}
                >
                  {LOCALES.map((id) => (
                    <DropdownMenuRadioItem key={id} value={id}>
                      <span lang={id}>{LOCALE_NAMES[id]}</span>
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </h1>
    </Card>
  );
}

export interface BoardPart {
  id: ListStage;
  /** How many of its cards hold something. */
  filled: number;
  total: number;
  /** The person settled every card of the part: only then is the count green. */
  settled: boolean;
}

export interface BoardPartsProps {
  parts: readonly BoardPart[];
  /** The part with the step under way, else the next step. */
  current?: ListStage | undefined;
  listOpen: boolean;
  onList: () => void;
  onPart: (id: ListStage) => void;
}

const PART_NUMBER: Record<ListStage, string> = { told: "01", strategy: "02", identity: "03" };

/**
 * The list button and the parts of the board. Its holder is a container as wide as the room it has:
 * under 616 px the names go, under 312 px the parts (design section 3, step 7).
 */
export function BoardParts({ parts, current, listOpen, onList, onPart }: BoardPartsProps) {
  const m = useMessages();
  return (
    <Card variant="float" shape="bar" className="w-fit" data-board-parts="">
      <Tooltip content={m.business.panel.allSteps} side="bottom">
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label={m.business.panel.allSteps}
          aria-expanded={listOpen}
          onClick={onList}
        >
          <StepsIcon className="size-4" />
        </Button>
      </Tooltip>
      {parts.map(({ id, filled, total, settled }) => (
        <Button
          key={id}
          variant="ghost"
          size="sm"
          className="hidden! whitespace-nowrap @min-[312px]:inline-flex!"
          aria-current={id === current ? "true" : undefined}
          aria-label={fill(m.business.frame.part, {
            number: PART_NUMBER[id],
            part: m.business.board.stage[id],
            filled: String(filled),
            total: String(total),
          })}
          data-board-part={id}
          onClick={() => onPart(id)}
        >
          {/* The spaces make the words a person sees the start of the button's name. */}
          <span>{PART_NUMBER[id]}</span>{" "}
          <span className="hidden @min-[616px]:inline">{m.business.board.stage[id]}</span>{" "}
          <Badge size="sm" variant={settled ? "success" : "neutral"}>
            {`${filled}/${total}`}
          </Badge>
        </Button>
      ))}
    </Card>
  );
}

/** The theme button shows where it leads: a sun in the dark, a moon in the light. */
export function BoardTheme({ mode, onToggle }: { mode: "dark" | "light"; onToggle: () => void }) {
  const m = useMessages();
  const name = mode === "dark" ? m.business.frame.toLight : m.business.frame.toDark;
  return (
    <Card variant="float" shape="bar" className="w-fit" data-board-theme="">
      <Tooltip content={name} side="bottom">
        <Button variant="ghost" iconOnly aria-label={name} onClick={onToggle}>
          {mode === "dark" ? (
            <LightModeIcon className="size-4" />
          ) : (
            <DarkModeIcon className="size-4" />
          )}
        </Button>
      </Tooltip>
    </Card>
  );
}

/**
 * Brand Book, a pill of its own outside every bar, in ink in every state. Its nearest container
 * under 440 px leaves it its icon alone, with the same name for a screen reader.
 */
export function BoardBook({ href }: { href: string }) {
  const m = useMessages();
  return (
    <Tooltip content={m.business.frame.book} side="bottom">
      <Button
        asChild
        variant="primary"
        className="min-h-11! min-w-11 px-0! whitespace-nowrap @min-[440px]:px-4!"
        iconLeading={<BrandBookIcon />}
      >
        <a href={href} data-board-book="">
          {/* `not-sr-only` lets words wrap again. */}
          <span className="sr-only @min-[440px]:not-sr-only @min-[440px]:whitespace-nowrap">
            {m.business.frame.book}
          </span>
        </a>
      </Button>
    </Tooltip>
  );
}

/** Reads a number or a line of numbers off an element, after every render and on every resize. */
function useMeasured<T extends string | number>(
  read: (el: HTMLElement) => T,
): [RefCallback<HTMLElement>, T | undefined] {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [value, setValue] = useState<T>();
  const reader = useRef(read);
  const take = useCallback(() => {
    if (el) setValue(reader.current(el));
  }, [el]);
  useLayoutEffect(() => {
    reader.current = read;
    take();
  });
  useLayoutEffect(() => {
    if (!el) return;
    const watch = new ResizeObserver(take);
    for (const seen of [el, ...el.children]) watch.observe(seen);
    return () => watch.disconnect();
  }, [el, take]);
  return [setEl, value];
}

const at = ({ x, y, w, h }: Box) => ({ insetInlineStart: x, top: y, width: w, height: h });

export interface BoardFrameProps {
  brand: ReactNode;
  parts: ReactNode;
  theme?: ReactNode | undefined;
  book?: ReactNode | undefined;
  /**
   * The lines that say where the work stands, one or two. A `quiet` one has nothing to say: it
   * stays in the page, so that its next words are read out, and takes no room.
   */
  lines?: readonly { key: string; node: ReactNode; quiet?: boolean | undefined }[] | undefined;
  /** The list of steps, while it is open. */
  list?: ReactNode | undefined;
  /** The panel of a node, while one is open; it is as wide as what it holds. */
  panel?: ReactNode | undefined;
  /** The person wants the small map. */
  map?: boolean | undefined;
  /**
   * The zoom bar, where it is not the one of four commands and a fine pointer: its size, or how to
   * tell it from whether the window has room for the map's button.
   */
  bar?: { w: number; h: number } | ((mapButton: boolean) => { w: number; h: number }) | undefined;
  /**
   * The chat's box and what opens over it (ORV-385). Absent, the place is empty: the board shows
   * through and takes the pointer.
   */
  chat?:
    | {
        /** The person has the conversation open. */
        open: boolean;
        /** What a phone's keyboard takes from the foot, and how far the phone shows below the top. */
        keys: number;
        scrolled: number;
        render: (places: Places) => ReactNode;
      }
    | undefined;
  /** The canvas, which fills the frame; `places` says what of it is free. */
  children: (places: Places, size: { w: number; h: number }) => ReactNode;
}

const FLOAT = "pointer-events-none absolute z-(--ds-layer-float) flex *:pointer-events-auto";

/**
 * The screen as the box it is given: the canvas fills it and every part floats over it at the place
 * the sums give it (design section 2). Sizes are layout px, read with `offsetWidth`, never a
 * bounding box: two other screens draw this one scaled down. The order in the page is the order of
 * Tab (design section 12).
 */
export function BoardFrame({
  brand,
  parts,
  theme,
  book,
  lines = [],
  list,
  panel,
  map = true,
  bar,
  chat,
  children,
}: BoardFrameProps) {
  const m = useMessages();
  const [frame, size] = useMeasured((el) => `${el.offsetWidth} ${el.offsetHeight}`);
  // The brand as wide as its words, also while it is cut: what is hidden is added back, and 1 px
  // for the part of one that `offsetWidth` rounds away.
  const [brandRef, brandW] = useMeasured((el) => {
    const card = el.firstElementChild as HTMLElement | null;
    const name = el.querySelector<HTMLElement>("[data-brand-name]");
    return card ? card.offsetWidth + (name ? name.scrollWidth - name.clientWidth : 0) + 1 : 0;
  });
  const [bookRef, bookW] = useMeasured(
    (el) => (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0,
  );
  const [linesRef, heights] = useMeasured((el) =>
    [...el.children]
      .filter((child) => !child.hasAttribute("data-quiet"))
      .map((child) => (child as HTMLElement).offsetHeight)
      .join(" "),
  );
  const counted = lines.filter((line) => !line.quiet);
  const [panelRef, panelW] = useMeasured(
    (el) => (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0,
  );

  const [chatRef, chatSize] = useChatSize();

  const [w = 0, h = 0] = (size ?? "").split(" ").map(Number);
  const high = (heights ?? "").split(" ").map(Number);
  const places =
    w === 0 || h === 0
      ? null
      : placesOf({
          w,
          h,
          list: Boolean(list),
          panel: Boolean(panel),
          map,
          lines: counted.map((_, i) => high[i] || 44),
          ...(bar ? { bar: typeof bar === "function" ? bar(mapFits(w, h)) : bar } : {}),
          ...(brandW ? { brand: brandW } : {}),
          // Under 440 px the sums know its width: what is measured there is the icon alone.
          ...(bookW && w >= 440 ? { book: bookW } : {}),
          ...(panelW ? { panelW } : {}),
          ...(chat
            ? {
                chat: {
                  talk: chat.open,
                  keys: chat.keys,
                  scrolled: chat.scrolled,
                  box: chatSize?.box ?? 86,
                  rest: chatSize?.rest ?? 86,
                  starters: chatSize?.starters ?? null,
                },
              }
            : {}),
        });
  const line = places?.lines[0];

  return (
    <div
      ref={frame}
      className="@container relative isolate size-full overflow-hidden"
      data-board-frame=""
    >
      {places === null ? (
        // Before the screen is measured, also in the page as the server sends it: its ground and
        // the top row (design section 14, loading).
        <div className="absolute inset-x-3 top-3 flex items-start gap-2">
          {brand}
          <div className="@container min-w-0 flex-1">{parts}</div>
          {theme}
          {book}
        </div>
      ) : (
        <>
          {places.brand && places.strip ? (
            <nav
              aria-label={m.business.frame.top}
              className={`${FLOAT} gap-2`}
              style={{
                insetInlineStart: places.brand.x,
                top: places.brand.y,
                height: places.brand.h,
              }}
            >
              <div ref={brandRef} className="flex flex-none" style={{ width: places.brand.w }}>
                {brand}
              </div>
              <div className="@container flex-none" style={{ width: places.partsRoom }}>
                {parts}
              </div>
            </nav>
          ) : null}
          {places.theme && places.book ? (
            <section
              aria-label={m.business.frame.tools}
              className={`${FLOAT} justify-end gap-2`}
              style={at({
                x: places.theme.x,
                y: places.theme.y,
                w: places.book.x + places.book.w - places.theme.x,
                h: places.theme.h,
              })}
            >
              {theme}
              <div ref={bookRef} className="flex">
                {book}
              </div>
            </section>
          ) : null}
          {/* It stays in the page while it is empty, or its next words are not read out. */}
          <section
            ref={linesRef}
            data-board-line=""
            aria-label={counted.length > 0 ? m.business.frame.line : undefined}
            className="pointer-events-none absolute z-(--ds-layer-float) flex flex-col gap-2"
            style={line ? { insetInlineStart: line.x, top: line.y, width: line.w } : undefined}
          >
            {places.aside
              ? null
              : lines.map(({ key, node, quiet }) => (
                  <div
                    key={key}
                    className={
                      quiet ? "absolute" : "@container flex justify-center *:pointer-events-auto"
                    }
                    {...(quiet ? { "data-quiet": "" } : {})}
                  >
                    {node}
                  </div>
                ))}
          </section>
          {places.list ? (
            <div
              className="pointer-events-none absolute z-(--ds-layer-float) grid grid-rows-[minmax(0,1fr)] content-start *:pointer-events-auto"
              style={{
                insetInlineStart: places.list.x,
                top: places.list.y,
                width: places.list.w,
                maxHeight: places.list.h,
              }}
              data-board-place="list"
            >
              {list}
            </div>
          ) : null}
          <div className="absolute inset-0 z-0">{children(places, { w, h })}</div>
          {places.panel ? (
            <div
              ref={panelRef}
              className={`${FLOAT} justify-end`}
              style={{
                insetInlineEnd: w - places.panel.x - places.panel.w,
                top: places.panel.y,
                height: places.panel.h,
              }}
              data-board-place="panel"
            >
              {panel}
            </div>
          ) : null}
          {/* Presses go through it: only the chat's cards take them (`recipes.css`). */}
          <div
            ref={chatRef}
            className="pointer-events-none absolute z-(--ds-layer-float) flex flex-col justify-end"
            style={at(
              places.talk
                ? {
                    ...places.place,
                    y: places.talk.y,
                    h: places.place.y + places.place.h - places.talk.y,
                  }
                : places.place,
            )}
            // Still measured while unseen, so they come back when the window has room again.
            data-starters={chatSize?.starters && !places.starters ? "none" : undefined}
            aria-hidden={chat ? undefined : true}
            data-board-place="chat"
          >
            {chat?.render(places)}
          </div>
        </>
      )}
    </div>
  );
}
