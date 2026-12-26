import { describe, expect, it } from "vitest";
import {
  boardMove,
  type BoardState,
  type Card,
  type FirstViewInput,
  firstView as viewOrNone,
  leastMove,
  openView,
  type View,
  wholeView as wholeOrNone,
  zoomRound,
} from "./board-view";

/** ORV-379 design section 5 and ORV-385 design section 2 ("The free part") and V9. */

function there<T>(value: T | null): T {
  if (value === null) throw new Error("no view");
  return value;
}
const firstView = (input: FirstViewInput) => there(viewOrNone(input));
const wholeView = (cards: readonly Card[], free: BoardState["free"]) =>
  there(wholeOrNone(cards, free));

const FREE = { x: 100, y: 68, w: 600, h: 500 };
const card = (id: string, x: number, y: number, w = 320, h = 200): Card => ({ id, x, y, w, h });
const AT: View = { x: 0, y: 0, zoom: 1 };

/** Where a card stands on the screen under a view, its name included. */
const on = (c: Card, v: View, name = 0) => ({
  left: c.x * v.zoom + v.x,
  top: c.y * v.zoom + v.y - name,
  right: (c.x + c.w) * v.zoom + v.x,
  bottom: (c.y + c.h) * v.zoom + v.y,
});
const whole = (c: Card, v: View, free = FREE, name = 0) => {
  const b = on(c, v, name);
  return (
    b.left >= free.x - 1e-6 &&
    b.top >= free.y - 1e-6 &&
    b.right <= free.x + free.w + 1e-6 &&
    b.bottom <= free.y + free.h + 1e-6
  );
};

describe("the first view", () => {
  const pair = [card("named", 0, 0), card("feeder", 400, 0)];

  it("fits the framed set whole, in the middle, at zoom 1 at most", () => {
    const v = firstView({ cards: [card("a", 1000, 1000)], framed: ["a"], free: FREE });
    expect(v.zoom).toBe(1);
    expect(on(card("a", 1000, 1000), v)).toEqual({ left: 240, top: 218, right: 560, bottom: 418 });
  });

  it("takes all the cards where they fit at the floor", () => {
    const v = firstView({ cards: pair, framed: ["named"], free: FREE });
    expect(v.zoom).toBe(0.83);
    expect(pair.every((c) => whole(c, v))).toBe(true);
  });

  // Two cards 320 wide in 600 px: 600 / 857 = 0.700 holds, 600 / 858 does not.
  it.each<[number, number, boolean]>([
    [537, 0.7, true],
    [538, 0.7, false],
  ])("never asks to be read under 0.7: a feeder at %i", (x, zoom, holds) => {
    const [named, feeder] = [card("named", 0, 0), card("feeder", x, 0)];
    const v = firstView({
      cards: [named, feeder],
      framed: ["named", "feeder"],
      free: FREE,
      all: false,
    });
    expect(v.zoom).toBe(holds ? zoom : 1);
    expect(whole(feeder, v)).toBe(holds);
    expect(whole(named, v)).toBe(true);
  });

  it("holds fewer cards, the named one first, then what feeds it", () => {
    const cards = [card("named", 0, 0), card("far", 3000, 0), card("near", 400, 0)];
    const v = firstView({ cards, framed: ["named", "far", "near"], free: FREE });
    expect(cards.map((c) => whole(c, v))).toEqual([true, false, true]);
  });

  it("shows the top start corner of a card too large to read whole", () => {
    const big = card("a", 0, 0, 2000, 200);
    const v = firstView({ cards: [big], framed: ["a"], free: FREE });
    expect(v.zoom).toBe(0.7);
    expect(on(big, v)).toMatchObject({ left: 100 });
  });

  it("keeps room for the name a card has over it", () => {
    const tall = card("a", 0, 0, 320, 600);
    const name = (zoom: number) => (zoom < 0.9 ? 24 : 12);
    const v = firstView({ cards: [tall], framed: ["a"], free: FREE, name });
    // (500 - 24) / 600
    expect(v.zoom).toBe(0.79);
    expect(whole(tall, v, FREE, 24)).toBe(true);
  });

  // ORV-394 1.5: the end shows every card down to 0.25, with a part's frame of 40 at each side.
  it.each<[number, number, boolean]>([
    [2000, 0.25, true],
    [2001, 0.3, false],
  ])("takes all cards at the end of a run from 0.25: a far card at %i", (x, zoom, all) => {
    const cards = [card("a", 0, 0), card("b", x, 0)];
    const v = firstView({ cards, framed: ["a", "b"], free: FREE, end: true });
    expect(v.zoom).toBe(zoom);
    expect(cards.every((c) => whole(c, v))).toBe(all);
  });

  // Where they do not all fit, the framed set from 0.3, as before.
  it("goes down to 0.3 for the framed set and on the whole board", () => {
    const cards = [card("a", 0, 0), card("b", 1400, 0), card("c", 9000, 0)];
    // At the end the set keeps the frames of its parts off the start too: 0.33 for the press's 0.34.
    expect(firstView({ cards, framed: ["a", "b"], free: FREE, end: true }).zoom).toBe(0.33);
    expect(wholeView(cards.slice(0, 2), FREE).zoom).toBe(0.34);
    expect(wholeView([card("a", 0, 0), card("b", 9000, 0)], FREE).zoom).toBe(0.3);
  });

  // The foot may stand lower than the free part, and nothing stands under the small map: it is
  // guarded 4 over its top and 12 beside its start, and every px under that.
  const MAP = { x: 500, y: 600, w: 200, h: 124 };
  const column = (h: number) => [card("a", 0, 0, 320, h), card("b", 1000, 0, 320, 200)];
  const OVERVIEW = { foot: 776, under: [MAP] };

  it("starts at the top where the middle of the free part has no room", () => {
    const cards = column(2400);
    const v = firstView({ cards, framed: ["a"], free: FREE, end: true, overview: OVERVIEW });
    expect(v.zoom).toBe(0.29);
    expect(on(cards[0] as Card, v).top).toBeCloseTo(FREE.y, 6);
    expect(on(cards[0] as Card, v).bottom).toBeLessThanOrEqual(OVERVIEW.foot);
  });

  it("stands in the middle of the free part where it has room", () => {
    const cards = column(200);
    const v = firstView({ cards, framed: ["a"], free: FREE, end: true, overview: OVERVIEW });
    const box = on(cards[0] as Card, v);
    expect(box.top - FREE.y).toBeCloseTo(FREE.y + FREE.h - box.bottom, 6);
  });

  it.each<[string, readonly (typeof MAP)[], number]>([
    ["with no map", [], 0.35],
    ["with the map", [MAP], 0.27],
  ])("keeps a card out from under the small map: %s", (_, under, zoom) => {
    const cards = [card("a", 0, 0), card("b", 1280, 0, 320, 1900)];
    const overview = { foot: 776, under };
    const v = firstView({ cards, framed: ["a"], free: FREE, end: true, overview });
    expect(v.zoom).toBe(zoom);
  });

  // ORV-394 design 1.5: the middle first, then moved left until the small map is clear.
  it("moves left to clear the small map, never past the start of the free part", () => {
    const free = { x: 100, y: 0, w: 700, h: 700 };
    const map = { x: 600, y: 500, w: 200, h: 124 };
    const cards = [card("a", 0, 0, 320, 200), card("b", 1280, 0, 320, 1900)];
    const overview = { foot: 700, under: [map] };
    const v = firstView({ cards, framed: ["a"], free, end: true, overview });
    const [a, b] = cards as [Card, Card];
    expect(v.zoom).toBe(0.29);
    expect(on(b, v).right).toBeCloseTo(map.x - 12, 6);
    expect(on(a, v).left - 40 * v.zoom).toBeGreaterThanOrEqual(free.x - 1e-6);
  });

  // ORV-394 design 1.6: where the fourteen do not fit, the framed set goes down to 0.25, clear of
  // the map, its height counted from the board's highest card.
  it("takes the framed set down to 0.25 clear of the map, under the board's highest card", () => {
    const cards = [
      card("top", 0, 0),
      card("a", 0, 600),
      card("b", 1280, 600, 320, 1500),
      card("c", 9000, 0),
    ];
    const map = { x: 500, y: 450, w: 300, h: 250 };
    const overview = { foot: 700, under: [map] };
    const free = { x: 0, y: 100, w: 800, h: 600 };
    const v = firstView({ cards, framed: ["a", "b"], free, end: true, overview });
    expect(v.zoom).toBeGreaterThanOrEqual(0.25);
    expect(v.zoom).toBeLessThan(0.3);
    expect(on(cards[2] as Card, v).right).toBeLessThanOrEqual(map.x - 12 + 1e-6);
    expect(on(cards[0] as Card, v).top).toBeGreaterThanOrEqual(free.y - 1e-6);
  });

  it("has nothing to frame without cards or room", () => {
    expect(viewOrNone({ cards: [], framed: [], free: FREE })).toBeNull();
    expect(viewOrNone({ cards: pair, framed: ["named"], free: { ...FREE, h: 0 } })).toBeNull();
    expect(wholeOrNone([], FREE)).toBeNull();
  });
});

describe("the least move", () => {
  it.each<[string, Card, number, number]>([
    ["stays where it is whole", card("a", 200, 100), 0, 0],
    ["comes from the start", card("a", 0, 100), 100, 0],
    ["comes from the end", card("a", 500, 100), -120, 0],
    ["comes from above", card("a", 200, 0), 0, 68],
    ["comes from under", card("a", 200, 500), 0, -132],
    ["too large, shows its top start corner", card("a", 400, 300, 900, 900), -300, -232],
  ])("a card that %s", (_, c, dx, dy) => {
    expect(leastMove(c, AT, FREE)).toEqual({ x: dx, y: dy, zoom: 1 });
  });

  it("keeps the zoom and takes the name with the card", () => {
    const c = card("a", 400, 200);
    const v = leastMove(c, { x: 0, y: 0, zoom: 0.5 }, FREE, () => 24);
    expect(v.zoom).toBe(0.5);
    expect(on(c, v, 24).top).toBeGreaterThanOrEqual(FREE.y);
    expect(leastMove(card("a", 200, 68), AT, FREE, () => 24).y).toBe(24);
  });

  it("moves nothing when no part of the board is free", () => {
    expect(leastMove(card("a", 0, 0), AT, { ...FREE, h: 0 })).toBe(AT);
  });
});

describe("a node to the middle", () => {
  it.each<[number, number]>([
    [0.4, 0.8],
    [0.9, 0.9],
    [1.6, 1],
  ])("holds the zoom %f between 0.8 and 1", (now, zoom) => {
    const c = card("a", 1000, 1000);
    const v = openView(c, { ...AT, zoom: now }, FREE);
    expect(v.zoom).toBe(zoom);
    const b = on(c, v);
    expect((b.left + b.right) / 2).toBeCloseTo(400);
    expect((b.top + b.bottom) / 2).toBeCloseTo(318);
  });

  // ORV-385 section 10: the 268 x 214 part of 1280 by 800 with the list holds a card at 0.76.
  it("goes under 0.8 only when the card would not fit", () => {
    const c = card("a", 0, 0, 352, 240);
    const free = { x: 356, y: 68, w: 268, h: 214 };
    const v = openView(c, AT, free);
    expect(v.zoom).toBeCloseTo(0.76, 2);
    expect(whole(c, v, free)).toBe(true);
    expect(
      whole(
        c,
        openView(c, AT, free, () => 24),
        free,
        24,
      ),
    ).toBe(true);
  });
});

describe("a button of the zoom bar", () => {
  it("zooms round the middle of the free part, inside the board's limits", () => {
    expect(zoomRound(AT, 2, FREE)).toEqual({ x: -400, y: -318, zoom: 2 });
    expect(zoomRound(AT, 10, FREE).zoom).toBe(2);
    expect(zoomRound(AT, 0.01, FREE).zoom).toBe(0.25);
  });
});

describe("what the board does, V1 to V9", () => {
  const open = card("a", 0, 100);
  const other = card("b", 2000, 100);
  const state: BoardState = {
    view: AT,
    free: FREE,
    still: { ...FREE, h: 700 },
    cards: [open, other],
  };
  const first = firstView({ cards: state.cards, framed: ["a"], free: state.still });

  it.each([
    ["V1 a card pressed", { kind: "press", card: open }, leastMove(open, AT, FREE)],
    ["V2 opened from the list", { kind: "open", card: open }, openView(open, AT, FREE)],
    ["V3 a panel or the list closes", { kind: "close" }, null],
    ["V4 the free part got smaller", { kind: "room", card: open }, leastMove(open, AT, FREE)],
    ["V5 a card takes focus", { kind: "focus", card: open }, leastMove(open, AT, FREE)],
    ["V7 a save, a line, a theme", { kind: "redraw" }, null],
    ["V9 the chat", { kind: "chat" }, null],
  ] as const)("%s", (_, event, view) => {
    expect(boardMove(event, state)).toEqual(view);
  });

  // Both cards would fit, and the folded chat's part is higher: only the part's own card, in `still`.
  it("V6: a part is framed as a first view of its own cards", () => {
    const near = { ...state, cards: [open, card("b", 400, 100)] };
    expect(boardMove({ kind: "part", framed: ["b"] }, near)).toEqual({ x: -160, y: 218, zoom: 1 });
  });

  it("V8: a first view is framed again, in the free part of a folded chat", () => {
    const resize = { kind: "resize", theirs: false, open: null, framed: ["a"] } as const;
    expect(boardMove(resize, state)).toEqual(first);
  });

  it("V8: the person's view stays, and an open card moves by the least", () => {
    const theirs = { kind: "resize", theirs: true, framed: ["a"] } as const;
    expect(boardMove({ ...theirs, open: null }, state)).toBeNull();
    expect(boardMove({ ...theirs, open }, state)).toEqual(leastMove(open, AT, FREE));
  });

  it("says nothing moves when the card is whole already", () => {
    expect(boardMove({ kind: "press", card: card("c", 200, 100) }, state)).toBeNull();
  });
});

// ORV-394 design 1.8: the chat's box is a part of the foot with its own width.
describe("the end view with the chat's box", () => {
  const free = { x: 0, y: 0, w: 1000, h: 500 };
  const box = { x: 300, y: 500, w: 400, h: 86 };
  const end = (cards: readonly Card[], overview: { foot: number; box?: typeof box }) =>
    firstView({ cards, framed: ["a"], free, end: true, overview: { under: [], ...overview } });

  it("lets a card stand beside the box, lower than the box's top", () => {
    const cards = [card("a", 0, 0, 320, 2200), card("b", 2880, 0, 320, 200)];
    const v = end(cards, { foot: 676, box });
    expect(v.zoom).toBe(0.3);
    const tall = on(cards[0] as Card, v);
    expect(tall.bottom).toBeGreaterThan(box.y);
    expect(tall.right).toBeLessThanOrEqual(box.x - 12 + 1e-6);
  });

  it("moves right past the box, never past the end of the free part", () => {
    // Centred, the low card `b` would stand under the box's end.
    const cards = [card("a", 0, 0, 320, 200), card("b", 1000, 0, 320, 2200)];
    const wide = { ...box, w: 300 };
    const v = end(cards, { foot: 676, box: wide });
    const [a, b] = cards as [Card, Card];
    expect(v.zoom).toBeGreaterThanOrEqual(0.25);
    expect(on(b, v).bottom).toBeGreaterThan(wide.y);
    expect(on(b, v).left).toBeCloseTo(wide.x + wide.w + 12, 6);
    expect(on(a, v).right + (b.x + b.w - a.x - a.w) * v.zoom + 40 * v.zoom).toBeLessThanOrEqual(
      free.x + free.w + 1e-6,
    );
  });

  // Under the box at 0.25 and no way past it: 18 px up is the most, 19 is not taken.
  it.each<[number, number]>([
    [18, -18],
    [19, 0],
  ])("goes up by what is short, %i px", (short, moved) => {
    const cards = [card("a", 0, 0, 1600, 2000)];
    const overview = { foot: 676, box: { ...box, x: 0, w: 1000, y: 500 + 4 - short } };
    const v = viewOrNone({
      cards,
      framed: ["a"],
      free,
      end: true,
      overview: { under: [], ...overview },
    });
    expect((v?.zoom ?? 0) === 0.25 ? (v?.y ?? 0) : 0).toBeCloseTo(moved, 6);
  });

  // A lift of 4 px costs no part's name. For more, a smaller zoom that clears without one is taken.
  it.each<[number, number, number]>([
    [4, 0.3, 6],
    [5, 0.29, 18],
  ])("is %i px short at 0.3: the zoom is %f", (short, zoom, y) => {
    const overview = { foot: 676, box: { ...box, x: 0, w: 1000, y: 490 - short + 4 } };
    const v = end([card("a", 0, 0, 1600, 1600)], overview);
    expect(v.zoom).toBe(zoom);
    expect(v.y).toBeCloseTo(y, 6);
  });
});
