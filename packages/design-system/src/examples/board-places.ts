/**
 * Where every floating part of the canvas screen stands (ORV-379 design sections 2 and 3, ORV-385
 * design sections 2, 7, 11 and 12). Pure sums of sizes in and places out, in layout px of the
 * screen's own box: no DOM and no measuring here, so the screen and a test read the same numbers.
 * Without `chat` the sums are those of ORV-379 alone.
 */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The chat's box and what opens over it (ORV-385). */
export interface ChatInput {
  /** The box's measured height. */
  box: number;
  /** Its height with one line typed, which the conversation's top is worked out from; `box` if not given. */
  rest?: number;
  /** The person has the conversation open. */
  talk: boolean;
  /** The starters' measured size, while they are asked for. */
  starters?: { w: number; h: number } | null;
  /** What a phone's keyboard takes from the foot, counted while the chat's field has the focus. */
  keys?: number;
  /** How far the phone shows below the top of the window (`visualViewport.offsetTop`). */
  scrolled?: number;
}

export interface PlacesInput {
  w: number;
  h: number;
  /** The list of steps is open. */
  list: boolean;
  /** A node is open. */
  panel: boolean;
  /** The width the person gave the panel. */
  panelW?: number;
  /** The person wants the small map. */
  map?: boolean;
  /** The brand button as wide as its words. */
  brand?: number;
  /** The parts of the board in their three forms, measured. */
  parts?: { names: number; numbers: number; button: number };
  /** "Brand Book" with its word. */
  book?: number;
  /** The zoom bar, measured: wider with undo and redo, higher under a finger. */
  bar?: { w: number; h: number };
  /** The name "React Flow". */
  credit?: number;
  /** The height of each line that says where the work stands: one, or two. */
  lines?: readonly number[];
  /** The list as high as its rows. */
  listHeight?: number;
  /** The room a rail takes from the start edge, the gap after it included. */
  rail?: number;
  chat?: ChatInput;
}

export interface Places {
  /** Under 1024 px an open list or node covers the board. */
  covered: boolean;
  /** A phone's keyboard leaves no room for the conversation: the top row and the line are gone. */
  aside: boolean;
  /** How the chat's place stands at the foot. */
  bottom: "beside" | "under" | "raised";
  brand: Box | null;
  strip: Box | null;
  partsShow: "names" | "numbers" | "button";
  /** The room the parts of the board have, which a container query of that width reads. */
  partsRoom: number;
  theme: Box | null;
  book: Box | null;
  lines: Box[];
  list: Box | null;
  panel: Box | null;
  panelMax: number;
  bar: Box;
  place: Box;
  map: Box | null;
  credit: Box;
  talk: Box | null;
  starters: Box | null;
  /** How wide the starters may be. */
  hint: number;
  /** How many lines the field may grow to; null without the chat. */
  rows: number | null;
  /** The line at the top speaks for the run only. */
  runOnly: boolean;
  /** What no part covers: a move that brings one card into view reads this. */
  free: Box;
  /** The free part as if the conversation were folded: a view of many cards reads this. */
  still: Box;
  /** Where the view of the whole brand may reach under the free part (ORV-394 design 1.5). */
  overview: { foot: number; under: Box[]; box?: Box };
}

/** The parts by their layer (section 2): the board's own stack, and `layer.float` over it. */
export const PART_LAYERS = {
  board: ["bar", "map", "credit"],
  float: ["brand", "strip", "theme", "book", "lines", "list", "panel", "place", "talk", "starters"],
} as const satisfies Record<string, readonly (keyof Places)[]>;

const EDGE = 12;
const GAP = 8;
const ROW = 44;
/** The top edge of everything under the top row. */
const TOP = EDGE + ROW + EDGE;
const BRAND = { min: 96, max: 232 } as const;
/** The least room of the parts of the board that shows their names, and their numbers. */
const PARTS_ROOM = { names: 616, numbers: 312 } as const;
/** Under this window "Brand Book" is its icon alone. */
const BOOK_ICON_UNDER = 440;
const LINE_MAX = 720;
const LIST_W = 332;
const PANEL = { first: 420, min: 400, max: 640 } as const;
/** The chat's place, and the room beside the board's own parts that it needs. */
const PLACE = { min: 400, max: 640, h: 86 } as const;
const MAP = { w: 200, h: 124 } as const;
const CREDIT = { w: 80, h: 22, gap: 4 } as const;
const COVER_UNDER = 1024;
/** From this window the list and a node stand together. */
const BOTH_FROM = 1240;
const MAP_FROM = { w: 1180, h: 720 } as const;
/** The conversation: its most (more where a node covers the board too), its least by the room kept
 * for a card, the least that is drawn at all, and the room for a card. */
const TALK = { max: 400, cover: 480, min: 240, least: 120, card: 200 } as const;
/** A smaller height is the browser's own bars, not a keyboard. */
const KEYS_OVER = 120;
/** The view of the whole brand ends this far over the window's foot. */
const OVERVIEW_FOOT = 24;
/** One line of the field, and where the field is 16 px on a phone. */
const LINE_H = 23.8;
const TOUCH_LINE_H = 27.2;
const MAX_ROWS = 5;

/** A window that has room for the small map and its button. */
export const mapFits = (w: number, h: number) => w >= MAP_FROM.w && h >= MAP_FROM.h;

const keysOf = (chat: ChatInput | undefined) =>
  chat?.keys !== undefined && chat.keys > KEYS_OVER ? chat.keys : 0;

export function placesOf(input: PlacesInput): Places {
  const { chat } = input;
  // A whole view reads the free part with the conversation folded and one line typed.
  const calm = chat
    ? { ...input, chat: { ...chat, talk: false, box: chat.rest ?? chat.box, starters: null } }
    : input;
  const folded = lay(calm, true).places;
  let laid = lay(input, true);
  const { map, bottom } = laid.places;
  if (map !== null && bottom === "under") {
    // The map gives way where it would leave the conversation less than its least, and where a
    // keyboard would not hide all of it.
    const cramped = chat?.talk === true && laid.talkRoom < TALK.min;
    const inSight = keysOf(chat) > 0 && map.y < input.h - keysOf(chat);
    if (cramped || inSight) laid = lay(input, false);
  }
  return { ...laid.places, still: folded.free, overview: folded.overview };
}

function topRow(input: PlacesInput) {
  const { w } = input;
  const button = input.parts?.button ?? ROW;
  const names = input.parts?.names ?? 542;
  const numbers = input.parts?.numbers ?? 311;
  const bookW = w < BOOK_ICON_UNDER ? ROW : (input.book ?? 139);
  const book: Box = { x: w - EDGE - bookW, y: EDGE, w: bookW, h: ROW };
  const theme: Box = { x: book.x - GAP - ROW, y: EDGE, w: ROW, h: ROW };
  const brandMax = Math.min(BRAND.max, theme.x - GAP - button - GAP - EDGE);
  const brandW = Math.max(BRAND.min, Math.min(input.brand ?? BRAND.max, brandMax));
  const brand: Box = { x: EDGE, y: EDGE, w: brandW, h: ROW };
  const from = brand.x + brand.w + GAP;
  const room = theme.x - GAP - from;
  const partsShow: Places["partsShow"] =
    room >= PARTS_ROOM.names ? "names" : room >= PARTS_ROOM.numbers ? "numbers" : "button";
  const stripW = { names, numbers, button }[partsShow];
  const strip: Box = { x: from, y: EDGE, w: stripW, h: ROW };
  return { brand, strip, partsShow, partsRoom: room, theme, book };
}

function lay(input: PlacesInput, mapWanted: boolean): { places: Places; talkRoom: number } {
  const { w, h, chat } = input;
  const keys = keysOf(chat);
  const scrolled = chat?.scrolled ?? 0;
  const cover = w < COVER_UNDER;
  const rail = input.rail ?? 0;

  const barSize = input.bar ?? { w: mapFits(w, h) ? 216 : 180, h: 50 };
  const bar: Box = { x: EDGE, y: h - EDGE - barSize.h, ...barSize };
  const panelOn = input.panel && !cover;
  const listOn = input.list && !cover && !(panelOn && w < BOTH_FROM);
  const listRoom = bar.y - EDGE - TOP;
  const list: Box | null = listOn
    ? { x: EDGE + rail, y: TOP, w: LIST_W, h: Math.min(input.listHeight ?? listRoom, listRoom) }
    : null;
  const start = list ? list.x + list.w + EDGE : EDGE + rail;
  const panelMax = Math.max(PANEL.min, Math.min(PANEL.max, w - EDGE - start - PLACE.min - EDGE));
  const panelW = Math.min(Math.max(input.panelW ?? PANEL.first, PANEL.min), panelMax);
  const panel: Box | null = panelOn
    ? { x: w - EDGE - panelW, y: TOP, w: panelW, h: h - EDGE - TOP }
    : null;
  const end = panel ? panel.x - EDGE : w - EDGE;

  // The foot: beside the map, else under it, else raised over the zoom bar.
  const from = Math.max(start, bar.x + bar.w + EDGE);
  const creditW = input.credit ?? CREDIT.w;
  const mapOn = mapWanted && (input.map ?? true) && mapFits(w, h) && end - from >= PLACE.min;
  const corner = mapOn ? MAP.w : creditW;
  const bottom: Places["bottom"] =
    end - corner - EDGE - from >= PLACE.min
      ? "beside"
      : end - from >= PLACE.min
        ? "under"
        : "raised";
  const [a, b] =
    bottom === "beside"
      ? [from, end - corner - EDGE]
      : bottom === "under"
        ? [from, end]
        : [start, end];
  const placeW = Math.min(PLACE.max, b - a);
  // Over a phone's keyboard the box stands on it; the zoom bar and the name lie behind.
  const base = keys > 0 ? h - keys - GAP : bottom === "raised" ? bar.y - GAP : h - EDGE;
  const placeH = chat?.box ?? PLACE.h;
  const restH = chat?.rest ?? placeH;
  // With the chat, a box at its full width stands where it would beside the small map, also in a
  // window too low for one: the end view then has room to pass it (ORV-394 design 1.8).
  const mapRoom = end - MAP.w - EDGE;
  const along = chat && bottom === "beside" && mapRoom - from >= PLACE.max ? mapRoom : b;
  const place: Box = {
    x: Math.round(a + (along - a - placeW) / 2),
    y: base - placeH,
    w: placeW,
    h: placeH,
  };

  const restTop = base - restH;
  const shownTop = scrolled + EDGE;
  const aside = keys > 0 && restTop - GAP - Math.max(TOP, shownTop) < TALK.least;
  const lineW = Math.min(LINE_MAX, end - start);
  let lineY = TOP;
  const lines: Box[] = (aside ? [] : (input.lines ?? [])).map((high) => {
    const line = { x: start + (end - start - lineW) / 2, y: lineY, w: lineW, h: high };
    lineY += high + GAP;
    return line;
  });
  const last = lines.at(-1);
  const freeTop = aside ? shownTop : last ? last.y + last.h + EDGE : TOP;

  // The conversation is as high as leaves a card its room under the top row. A line that comes or
  // goes changes nothing here, or the words being read would move; only a line it would meet does.
  const kept = cover ? 0 : EDGE + TALK.card;
  const wish = Math.min(
    cover ? TALK.cover : TALK.max,
    Math.max(TALK.min, restTop - GAP - TOP - kept),
  );
  // The name, and the map with it, rides on the conversation and keeps its own room over it.
  const rides = bottom === "under" && keys === 0;
  const lid = rides ? GAP + CREDIT.h + (mapOn ? CREDIT.gap + MAP.h : 0) : 0;
  const talkRoom = Math.min(wish, restTop - GAP - Math.max(freeTop, shownTop) - lid);
  const talkTop = restTop - GAP - talkRoom;
  const talk: Box | null =
    chat?.talk && !aside && talkRoom >= TALK.least
      ? { x: place.x, y: talkTop, w: placeW, h: place.y - GAP - talkTop }
      : null;
  const head = talk ?? place;

  // Only the chat moves for a keyboard: the map and the name keep their place.
  const creditFoot =
    bottom !== "under" ? h - EDGE : keys > 0 ? h - EDGE - restH - GAP : head.y - GAP;
  const credit: Box = { x: end - creditW, y: creditFoot - CREDIT.h, w: creditW, h: CREDIT.h };
  const map: Box | null = mapOn
    ? { x: end - MAP.w, y: credit.y - CREDIT.gap - MAP.h, ...MAP }
    : null;

  // The free part ends 12 over the highest of the map, the chat and a lifted name.
  const freeFoot =
    Math.min(head.y, map?.y ?? head.y, bottom === "under" ? credit.y : head.y) - EDGE;
  const over: Box = { x: start, y: freeTop, w: end - start, h: Math.max(0, freeFoot - freeTop) };
  // Where the map or the name rides on the conversation, the room before it may be the larger one.
  const beside: Box = {
    x: start,
    y: freeTop,
    w: end - start - corner - EDGE,
    h: Math.max(0, head.y - EDGE - freeTop),
  };
  const free = talk && bottom === "under" && beside.w * beside.h > over.w * over.h ? beside : over;

  const hint = bottom === "under" ? placeW - corner - EDGE : placeW;
  const asked = chat?.starters;
  const starters: Box | null =
    asked && !talk && place.y - GAP - asked.h >= Math.max(freeTop, shownTop)
      ? { x: place.x, y: place.y - GAP - asked.h, w: Math.min(asked.w, hint), h: asked.h }
      : null;

  // With the conversation open the field leaves it its least; else it stays under the top.
  const growth = talk ? talkRoom - TALK.least - GAP : restTop - GAP - freeTop;
  const rows = chat
    ? Math.max(
        talk ? 2 : 1,
        Math.min(MAX_ROWS, Math.floor(growth / (keys > 0 ? TOUCH_LINE_H : LINE_H))),
      )
    : null;

  const top = topRow(input);
  return {
    talkRoom,
    places: {
      covered: cover && (input.list || input.panel),
      aside,
      bottom,
      ...(aside ? { ...top, brand: null, strip: null, theme: null, book: null } : top),
      lines,
      list,
      panel,
      panelMax,
      bar,
      place,
      map,
      credit,
      talk,
      starters,
      hint,
      rows,
      runOnly: input.panel || (cover && (talk !== null || keys > 0)),
      free,
      still: free,
      // The box is a part of the foot with its own width: cards may stand beside it. Over a phone's
      // keyboard nothing under the box is seen.
      overview: {
        foot: keys > 0 ? place.y - EDGE : h - OVERVIEW_FOOT,
        under: map ? [bar, map] : [bar],
        ...(chat ? { box: place } : {}),
      },
    },
  };
}
