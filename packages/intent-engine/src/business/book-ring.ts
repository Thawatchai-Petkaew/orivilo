/**
 * The ring of page 6 of the Brand Book (ORV-361 design section 7): the brand's colour in the middle
 * with a hand to its place, the other brands as dots on the ring with their names outside, and the
 * near-black and near-white ones under it. Places are units of the ring's own 640 by 539 box.
 * Pure: hex values and the person's names in, places out.
 */

import {
  CHROMATIC_FAMILIES,
  type ChromaticFamily,
  classifyHex,
  HUE_BANDS,
  hueOfHex,
  type HueFamily,
} from "../color-audit";
import { bookWidthOf } from "./book-fit";

export const BOOK_RING_BOX = { x: -70, y: 8, width: 640, height: 559 } as const;
const CENTRE = { x: 250, y: 277 };
/** The radius of the ring, of the families' names inside it and of the brands' names outside. */
const RADIUS = 190;
const FAMILY_RADIUS = 150;
/** "เขียวมะนาว" is wide and stands where the hand points, so it stands further out. */
const LIME_RADIUS = 160;
/** The two names at the foot of the ring each stand this far further out to their side. */
const ASIDE: Partial<Record<ChromaticFamily, number>> = { teal: 4, cyan: -4 };
const LABEL_RADIUS = 224;
const OWN_RADIUS = 66;
const HAND = { from: 70, to: 84 };
/** Dots nearer than this many degrees share a label. */
const SHARE_UNDER = 8;
/** A name of more letters is shortened on the ring. */
const NAME_MAX = 16;
/** The brand's own name stands in its dot up to this many letters. */
const OWN_NAME_MAX = 11;
const THIN_UNDER = 3;
const NAME_UNITS = 14.4;
/** A label names two at most; the rest are counted. */
const LABEL_NAMES = 2;
const LINE = 17;
/**
 * Two lines of which one is Thai stand as far apart as the marks of Sarabun ask. The line that counts
 * the rest is one: on a Thai page it is Thai, whatever the names, and the record knows no language.
 */
const THAI_LINE = 26;
const THAI = /[\u0E00-\u0E7F]/;
/** A system may draw a name this much wider than the font says; its room is counted shorter. */
const WIDER = 1.05;
/** A label this far to the top or the bottom (the cosine of its hue) grows away from the ring. */
const AWAY = 0.5;
const GREY_Y = 524;
const GREY_STEP = 150;
/** The near-black and near-white brands named in their row; the rest are counted. */
const GREYS_NAMED = 3;
/** The room of a name in that row: its step, less its dot and a gap. */
const GREY_ROOM = 108;
/** Room kept for "and {n} more", a sentence of ours. */
const MORE_WIDTH = 80;

const letters = new Intl.Segmenter("th", { granularity: "grapheme" });
const lettersOf = (text: string) => [...letters.segment(text)].map((s) => s.segment);
const shortened = (name: string) => {
  const held = lettersOf(name);
  return held.length <= NAME_MAX
    ? name
    : `${held
        .slice(0, NAME_MAX - 1)
        .join("")
        .trimEnd()}…`;
};

const widthOf = (text: string) => bookWidthOf(text, "reading") * NAME_UNITS;
/** A name shortened further until it has its room. */
const fitted = (name: string, room: number) => {
  let held = lettersOf(shortened(name).replace(/…$/, ""));
  let text = shortened(name);
  while (widthOf(text) > room && held.length > 1) {
    held = held.slice(0, -1);
    text = `${held.join("").trimEnd()}…`;
  }
  return text;
};

export type BookAnchor = "start" | "middle" | "end";
type Point = { x: number; y: number };
const round = (n: number) => Math.round(n * 100) / 100;
const placeOf = (hue: number, radius: number): Point => ({
  x: round(CENTRE.x + radius * Math.sin((hue * Math.PI) / 180)),
  y: round(CENTRE.y - radius * Math.cos((hue * Math.PI) / 180)),
});
/** Which side of its point a name stands, outward from the ring or inward. */
const sideOf = (x: number, right: BookAnchor, left: BookAnchor): BookAnchor =>
  Math.abs(x - CENTRE.x) < 40 ? "middle" : x > CENTRE.x ? right : left;

/** A family's band on the ring, in degrees; red runs over the top. */
function bandOf(family: ChromaticFamily): { from: number; to: number } {
  const at = HUE_BANDS.findIndex((band) => band.family === family);
  const from = HUE_BANDS[at]?.from ?? 0;
  const next = HUE_BANDS[(at + 1) % HUE_BANDS.length]?.from ?? 0;
  return { from, to: next > from ? next : next + 360 };
}

export type BookRing = {
  /** The families' names inside the ring. */
  families: Array<Point & { family: ChromaticFamily; anchor: BookAnchor }>;
  /** A family two or more use is a lighter part of the ring: an arc on the ring's radius. */
  bands: Array<{ family: ChromaticFamily; radius: number; start: Point; end: Point }>;
  dots: Array<Point & { hex: string }>;
  /**
   * The names of the dots, outside the ring: two at most in one label, each on its own line from
   * `y` down, `line` apart, then `more` counted. A name over 16 letters, or over its room, is
   * shortened.
   */
  labels: Array<Point & { anchor: BookAnchor; names: string[]; more: number; line: number }>;
  /** The brands with no hue, under the ring, three at most. */
  greys: Array<Point & { hex: string; name: string; textX: number }>;
  /** Where the rest of the brands with no hue are counted. */
  greysMore: (Point & { n: number }) | null;
  own: Point & {
    radius: number;
    hex: string;
    /** Points to the colour's place; null for a colour with no hue. */
    hand: { start: Point; end: Point } | null;
    /** The brand's name in the dot; null when it is too long and "main colour" stands there. */
    short: string | null;
  };
  /** The same colours as words, every name whole: for a screen reader and the phone form. */
  list: Array<{ name: string; hex: string; family: HueFamily }>;
  /** The families several brands, one brand or none of them use. */
  uses: { many: HueFamily[]; one: HueFamily[]; none: HueFamily[] };
  /** How many of the others share the brand's family, of how many. */
  share: { n: number; count: number };
  /** Too few colours to say more than roughly. */
  thin: boolean;
};

type Placed = { hue: number; name: string };
type Span = { left: number; right: number; top: number; bottom: number };
const meets = (a: Span, b: Span) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** The label of a group of dots at its first hue, and the room it takes. */
function labelOf(group: readonly Placed[]) {
  const hue = group[0]?.hue ?? 0;
  const point = placeOf(hue, LABEL_RADIUS);
  const anchor = sideOf(point.x, "start", "end");
  const before = point.x - BOOK_RING_BOX.x;
  const after = BOOK_RING_BOX.x + BOOK_RING_BOX.width - point.x;
  const room = anchor === "start" ? after : anchor === "end" ? before : 2 * Math.min(before, after);
  const up = Math.cos((hue * Math.PI) / 180);
  const stacked = (shown: number) => {
    const names = group.slice(0, shown).map((o) => fitted(o.name, room / WIDER));
    const more = group.length - names.length;
    const lines = names.length + (more > 0 ? 1 : 0);
    const line = more > 0 || names.some((name) => THAI.test(name)) ? THAI_LINE : LINE;
    const rise = up > AWAY ? lines - 1 : up < -AWAY ? 0 : (lines - 1) / 2;
    const y = round(point.y - rise * line);
    return { names, more, line, y, bottom: y + (lines - 1) * line + LINE / 2 };
  };
  const full = stacked(LABEL_NAMES);
  // Thai lines stand further apart. A label they would carry over the top of the ring's box, or so
  // far down that the row under it leaves the box, names one and counts one more.
  const out =
    full.y - LINE / 2 < BOOK_RING_BOX.y ||
    full.bottom > BOOK_RING_BOX.y + BOOK_RING_BOX.height - LINE - 1;
  const { names, more, line, y, bottom } = full.line === THAI_LINE && out ? stacked(1) : full;
  const wide = Math.max(...names.map(widthOf), more > 0 ? MORE_WIDTH : 0);
  const left =
    anchor === "start" ? point.x : anchor === "end" ? point.x - wide : point.x - wide / 2;
  const span: Span = {
    left,
    right: left + wide,
    top: y - LINE / 2,
    bottom,
  };
  return { label: { x: point.x, y, anchor, names, more, line }, span };
}

/** The labels of the groups; two that would stand on each other become one. */
function labelsOf(groups: Placed[][]) {
  const held = groups.map((group) => ({ group, ...labelOf(group) }));
  for (let i = 0; i < held.length; i += 1) {
    for (let j = i + 1; j < held.length; j += 1) {
      const a = held[i];
      const b = held[j];
      if (a === undefined || b === undefined || !meets(a.span, b.span)) continue;
      const group = [...a.group, ...b.group];
      held[i] = { group, ...labelOf(group) };
      held.splice(j, 1);
      // The joined label is larger, so every pair is asked again.
      i = -1;
      break;
    }
  }
  return held;
}

/** The row of the brands with no hue, moved down where a label reaches into it. */
function greysOf(
  greys: ReadonlyArray<{ name: string; hex: string }>,
  taken: readonly Span[],
): Pick<BookRing, "greys" | "greysMore"> {
  const shown = greys.slice(0, GREYS_NAMED);
  const more = greys.length - shown.length;
  const slots = shown.length + (more > 0 ? 1 : 0);
  const at = (i: number) => CENTRE.x + (i - (slots - 1) / 2) * GREY_STEP;
  const row = shown.map((o, i) => {
    const name = fitted(o.name, GREY_ROOM);
    const half = widthOf(name) / 2;
    return { hex: o.hex, name, x: round(at(i) - half - 4), textX: round(at(i) - half + 14) };
  });
  const rest = more > 0 ? { n: more, x: round(at(shown.length) - MORE_WIDTH / 2) } : null;
  const spans = [
    ...row.map((g) => ({ left: g.x - 8, right: g.textX + widthOf(g.name) })),
    ...(rest === null ? [] : [{ left: rest.x, right: rest.x + MORE_WIDTH }]),
  ];
  const y = Math.max(
    GREY_Y,
    ...taken
      .filter((box) =>
        spans.some((s) => meets(box, { ...s, top: GREY_Y - LINE / 2, bottom: Infinity })),
      )
      .map((box) => round(box.bottom + LINE / 2 + 1)),
  );
  return {
    greys: row.map((g) => ({ ...g, y })),
    greysMore: rest === null ? null : { ...rest, y },
  };
}

export function bookRingOf(
  name: string,
  hex: string,
  lineup: ReadonlyArray<{ name: string; hex: string }>,
): BookRing {
  const others = lineup.map((o) => ({
    ...o,
    family: classifyHex(o.hex),
    hue: hueOfHex(o.hex),
  }));
  const family = classifyHex(hex);
  const hue = hueOfHex(hex);
  const all: HueFamily[] = [...CHROMATIC_FAMILIES, "ink", "paper"];
  const count = (of: HueFamily) => others.filter((o) => o.family === of).length;

  const onRing = others
    .flatMap((o) => (o.hue === null ? [] : [{ ...o, hue: o.hue }]))
    .sort((a, b) => a.hue - b.hue);
  const groups: Array<typeof onRing> = [];
  for (const o of onRing) {
    const last = groups.at(-1);
    if (last?.[0] !== undefined && o.hue - last[0].hue < SHARE_UNDER) last.push(o);
    else groups.push([o]);
  }
  // The ring closes: the last group may sit beside the first one over the top.
  const [first] = groups;
  const tail = groups.at(-1);
  if (
    groups.length > 1 &&
    first?.[0] &&
    tail?.[0] &&
    first[0].hue + 360 - tail[0].hue < SHARE_UNDER
  ) {
    groups.shift();
    tail.push(...first);
  }

  const labels = labelsOf(groups);
  const greys = others.filter((o) => o.hue === null);
  return {
    families: CHROMATIC_FAMILIES.map((of) => {
      const { from, to } = bandOf(of);
      const point = placeOf((from + to) / 2, of === "lime" ? LIME_RADIUS : FAMILY_RADIUS);
      const x = point.x + (ASIDE[of] ?? 0);
      return { family: of, x, y: point.y, anchor: sideOf(point.x, "end", "start") };
    }),
    bands: CHROMATIC_FAMILIES.filter((of) => count(of) > 1).map((of) => {
      const { from, to } = bandOf(of);
      return {
        family: of,
        radius: RADIUS,
        start: placeOf(from, RADIUS),
        end: placeOf(to, RADIUS),
      };
    }),
    dots: onRing.map((o) => ({ hex: o.hex, ...placeOf(o.hue, RADIUS) })),
    labels: labels.map((held) => held.label),
    ...greysOf(
      greys,
      labels.map((held) => held.span),
    ),
    own: {
      ...CENTRE,
      radius: OWN_RADIUS,
      hex,
      hand: hue === null ? null : { start: placeOf(hue, HAND.from), end: placeOf(hue, HAND.to) },
      short: lettersOf(name).length > OWN_NAME_MAX ? null : name,
    },
    list: others.map(({ name: brand, hex: value, family: of }) => ({
      name: brand,
      hex: value,
      family: of,
    })),
    uses: {
      many: all.filter((of) => count(of) > 1),
      one: all.filter((of) => count(of) === 1),
      none: all.filter((of) => count(of) === 0 && of !== "ink" && of !== "paper"),
    },
    share: { n: count(family), count: others.length },
    thin: others.length < THIN_UNDER,
  };
}
