/**
 * How the canvas moves (ORV-379 design section 5, ORV-385 design section 2 and V9). Pure: cards and
 * the free part in, a view out, or null where nothing moves. A card's size and the name over it are
 * read from the drawn board by the caller, so no rule here knows a node.
 */

import type { Box } from "./board-places";
import { PART_ROUND } from "./next-step";

/** Where the board stands: the pan in screen px and the zoom. */
export interface View {
  x: number;
  y: number;
  zoom: number;
}

/** A card in board px. */
export interface Card extends Box {
  id: string;
}

/** The screen px that a card's name takes over it at a zoom. */
export type NameOver = (zoom: number) => number;

const noName: NameOver = () => 0;

/** The least and the most the board zooms (`CanvasBoard`). */
const BOARD_ZOOM = { min: 0.25, max: 2 } as const;
/** A view that asks the person to read: never under `read` (D9), never over `max`. */
const READ = { min: 0.7, max: 1 } as const;
/** A view of the brand or the board as a whole. */
const WHOLE = { min: 0.3, max: 1 } as const;
/** The end of a run takes every card from this zoom up: names read there, cards do not. */
const ALL_AT_END = 0.25;
/** From this zoom a view of all the cards reads: a run that goes on is not followed (ORV-368). */
export const ALL_READ = 0.6;
/** What stands under a floating part of the foot: 12 beside it and 4 over it (ORV-394 design 1.5). */
const GUARD = { beside: 12, over: 4 } as const;
/** With the chat's box, the most the end view goes up into the room under the line at the top: the
 * 12 under the line and the 6 between a part's name and a card's (ORV-394 design 1.8). */
const LIFT = 18;
/** The lift that costs no part's name: it stands 16 under the line at the top and keeps 12. */
const NAMES_KEEP = 4;
/** The zoom an opened node is read at, where it fits. */
const OPEN = { min: 0.8, max: 1 } as const;
/** Float noise from a zoom times a position never fails a fit. */
const EPSILON = 1e-6;

const hasRoom = (free: Box) => free.w > 0 && free.h > 0;

/** The box round a set of cards, in board px. */
function hullOf(cards: readonly Box[]): Box {
  const x = Math.min(...cards.map((c) => c.x));
  const y = Math.min(...cards.map((c) => c.y));
  return {
    x,
    y,
    w: Math.max(...cards.map((c) => c.x + c.w)) - x,
    h: Math.max(...cards.map((c) => c.y + c.h)) - y,
  };
}

/** The largest zoom from `max` down, in hundredths, at which the cards fit whole; null under `min`. */
function fitZoom(
  cards: readonly Card[],
  free: Box,
  { min, max }: { min: number; max: number },
  name: NameOver,
): number | null {
  const hull = hullOf(cards);
  for (let hundredths = Math.round(max * 100); hundredths >= Math.round(min * 100); hundredths--) {
    const zoom = hundredths / 100;
    if (hull.w * zoom <= free.w + EPSILON && hull.h * zoom + name(zoom) <= free.h + EPSILON) {
      return zoom;
    }
  }
  return null;
}

/** The cards in the middle of the free part; a side too long for it shows its start. */
function centred(cards: readonly Card[], free: Box, zoom: number, name: NameOver): View {
  const hull = hullOf(cards);
  const over = name(zoom);
  const spareX = Math.max(0, free.w - hull.w * zoom);
  const spareY = Math.max(0, free.h - hull.h * zoom - over);
  return {
    x: free.x + spareX / 2 - hull.x * zoom,
    y: free.y + spareY / 2 + over - hull.y * zoom,
    zoom,
  };
}

/** The least move along one axis that puts `[start, end]` inside; too long a span shows its start. */
const slide = (start: number, end: number, low: number, high: number) =>
  start < low || end - start > high - low ? low - start : end > high ? high - end : 0;

/** V1, V4 and V5: the zoom stays, and the card moves the least that brings it whole into `free`. */
export function leastMove(card: Card, view: View, free: Box, name: NameOver = noName): View {
  if (!hasRoom(free)) return view;
  const left = card.x * view.zoom + view.x;
  const top = card.y * view.zoom + view.y - name(view.zoom);
  const right = left + card.w * view.zoom;
  const bottom = (card.y + card.h) * view.zoom + view.y;
  const dx = slide(left, right, free.x, free.x + free.w);
  const dy = slide(top, bottom, free.y, free.y + free.h);
  return dx === 0 && dy === 0 ? view : { x: view.x + dx, y: view.y + dy, zoom: view.zoom };
}

/** V2: the card to the middle, at the present zoom held between 0.8 and 1, less only to fit. */
export function openView(card: Card, view: View, free: Box, name: NameOver = noName): View {
  if (!hasRoom(free)) return view;
  const held = Math.max(OPEN.min, Math.min(OPEN.max, view.zoom));
  const fits = fitZoom([card], free, { min: BOARD_ZOOM.min, max: held }, name);
  return centred([card], free, fits ?? BOARD_ZOOM.min, name);
}

/** The whole board on a press. */
export function wholeView(cards: readonly Card[], free: Box, name: NameOver = noName): View | null {
  if (cards.length === 0 || !hasRoom(free)) return null;
  return centred(cards, free, fitZoom(cards, free, WHOLE, name) ?? WHOLE.min, name);
}

/** A zoom button: round the middle of the free part, inside the board's limits. */
export function zoomRound(view: View, factor: number, free: Box): View {
  const zoom = Math.max(BOARD_ZOOM.min, Math.min(BOARD_ZOOM.max, view.zoom * factor));
  const x = free.x + free.w / 2;
  const y = free.y + free.h / 2;
  const by = zoom / view.zoom;
  return { x: x - (x - view.x) * by, y: y - (y - view.y) * by, zoom };
}

/** Where the cards of the whole brand may stand under the free part (`placesOf`). */
export interface Overview {
  /** The lowest a card may reach. */
  foot: number;
  /** The floating parts of the foot: no card stands under one, or under what is below it. */
  under: readonly Box[];
  /** The chat's box, in the middle of the foot: no card stands under it. */
  box?: Box | undefined;
}

/**
 * Every card at the end of a run, with the frames of the parts beside them: in the middle of the free
 * part where there is room, else from its top down to the foot, and moved left as far as the frames
 * allow where a card would stand under a floating part. With the chat's box it may also move right,
 * past the box, and up by `LIFT`; more than `NAMES_KEEP` only where no zoom from 0.25 up clears them
 * without it. Null where no zoom from 0.25 up keeps them all clear.
 */
function overviewOf(
  cards: readonly Card[],
  free: Box,
  { foot, under, box }: Overview,
  name: NameOver,
): View | null {
  const hull = hullOf(cards);
  // The lifts that are tried over all the zooms, each round only where the one before finds no view.
  const rounds = box
    ? [
        [0, NAMES_KEEP],
        [NAMES_KEEP + 1, LIFT],
      ]
    : [[0, 0]];
  for (const [least, most] of rounds as [number, number][]) {
    for (let hundredths = READ.max * 100; hundredths >= ALL_AT_END * 100; hundredths--) {
      const zoom = hundredths / 100;
      if ((hull.w + 2 * PART_ROUND) * zoom > free.w + EPSILON) continue;
      const view = centred(cards, free, zoom, name);
      const onScreen = cards.map((card) => ({
        left: card.x * zoom + view.x,
        right: (card.x + card.w) * zoom + view.x,
        bottom: (card.y + card.h) * zoom + view.y,
      }));
      const standsUnder = (card: (typeof onScreen)[number], part: Box) =>
        card.bottom > part.y - GUARD.over + EPSILON &&
        card.right > part.x - GUARD.beside + EPSILON &&
        card.left < part.x + part.w + GUARD.beside - EPSILON;
      const parts = box ? [...under, box] : under;
      const clear = (dx: number, lift: number) =>
        onScreen.every((card) => {
          const moved = {
            left: card.left + dx,
            right: card.right + dx,
            bottom: card.bottom - lift,
          };
          return moved.bottom <= foot + EPSILON && parts.every((part) => !standsUnder(moved, part));
        });
      // The frames keep off the start of the free part, where the list may stand, and off its end.
      const spare = {
        start: view.x + (hull.x - PART_ROUND) * zoom - free.x,
        end: free.x + free.w - view.x - (hull.x + hull.w + PART_ROUND) * zoom,
      };
      const left = Math.max(
        0,
        ...under.flatMap((part) =>
          onScreen
            .filter((card) => standsUnder(card, part))
            .map((card) => card.right - (part.x - GUARD.beside)),
        ),
      );
      const moves = left <= spare.start + EPSILON ? [-left] : [];
      // Past the box the other way: every card as low as it stands after its end.
      const right = box
        ? Math.max(
            0,
            ...onScreen
              .filter((card) => card.bottom > box.y - GUARD.over + EPSILON)
              .map((card) => box.x + box.w + GUARD.beside - card.left),
          )
        : 0;
      if (right > 0 && right <= spare.end + EPSILON) moves.push(right);
      // Where the height is a few px short, the parts' names come nearer to what stands over them.
      for (let up = least; up <= most; up++) {
        const dx = moves.find((move) => clear(move, up));
        if (dx !== undefined) return { zoom, x: view.x + dx, y: view.y - up };
      }
    }
  }
  return null;
}

export interface FirstViewInput {
  cards: readonly Card[];
  /** The ids of the framed set, the named card first, then what feeds it. */
  framed: readonly string[];
  free: Box;
  name?: NameOver;
  /** False where only the framed set is meant, as for a part of the board. */
  all?: boolean;
  /** The end of a run: the brand is seen as a whole, and nothing asks to be read. */
  end?: boolean;
  /** Where the cards may stand at the end; absent, the free part alone. */
  overview?: Overview | undefined;
}

/**
 * The first view: every card where they all fit, else the framed set, in the middle of the free part.
 * A view that asks to be read holds fewer cards before it goes under 0.7; a named card too large for
 * that shows its top start corner.
 */
export function firstView({
  cards,
  framed,
  free,
  name = noName,
  all = true,
  end = false,
  overview = { foot: free.y + free.h, under: [] },
}: FirstViewInput): View | null {
  if (cards.length === 0 || !hasRoom(free)) return null;
  if (all && end) {
    const view = overviewOf(cards, free, overview, name);
    if (view !== null) return view;
  } else if (all) {
    const zoom = fitZoom(cards, free, READ, name);
    if (zoom !== null) return centred(cards, free, zoom, name);
  }
  const set = framed.flatMap((id) => cards.find((c) => c.id === id) ?? []);
  const [named] = set;
  if (named === undefined) return null;
  if (end && !all) return centred(set, free, fitZoom(set, free, WHOLE, name) ?? WHOLE.min, name);
  if (end) {
    // The frames start at the board's highest card, so the set's height is counted from there.
    const reach = [...set, { ...named, y: hullOf(cards).y, w: 0, h: 0 }];
    return (
      overviewOf(reach, free, overview, name) ??
      centred(reach, free, fitZoom(reach, free, WHOLE, name) ?? WHOLE.min, name)
    );
  }
  const held = [named];
  for (const card of set.slice(1)) {
    if (fitZoom([...held, card], free, READ, name) !== null) held.push(card);
  }
  return centred(held, free, fitZoom(held, free, READ, name) ?? READ.min, name);
}

export interface BoardState {
  view: View;
  /** What no part covers, and the same as if the conversation were folded (`placesOf`). */
  free: Box;
  still: Box;
  cards: readonly Card[];
  name?: NameOver;
}

export type BoardEvent =
  /** V1: a card is pressed. V2: opened from the list, the line or the panel. */
  | { kind: "press" | "open"; card: Card }
  /** V3: the panel or the list closes. */
  | { kind: "close" }
  /** V4: with a node open the list opens or the panel was made wider. V5: a card takes focus. */
  | { kind: "room" | "focus"; card: Card }
  /** V6: a part of the board is pressed. */
  | { kind: "part"; framed: readonly string[] }
  /** V7: a save, a draft, a line, a theme or a language. V9: the chat. */
  | { kind: "redraw" | "chat" }
  /** V8: the window changes size. */
  | {
      kind: "resize";
      theirs: boolean;
      open: Card | null;
      framed: readonly string[];
      end?: boolean;
    };

/** What the board does in V1 to V9; null where nothing moves. */
export function boardMove(event: BoardEvent, state: BoardState): View | null {
  const { view, free, still, cards, name = noName } = state;
  const moved = (to: View) => (to === view ? null : to);
  switch (event.kind) {
    case "press":
    case "room":
    case "focus":
      return moved(leastMove(event.card, view, free, name));
    case "open":
      return moved(openView(event.card, view, free, name));
    case "part":
      return firstView({ cards, framed: event.framed, free: still, name, all: false });
    case "resize":
      if (!event.theirs) {
        const { framed, end = false } = event;
        return firstView({ cards, framed, free: still, name, end });
      }
      return event.open ? moved(leastMove(event.open, view, free, name)) : null;
    case "close":
    case "redraw":
    case "chat":
      return null;
  }
}
