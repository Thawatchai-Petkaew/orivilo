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

export const BOOK_RING_BOX = { x: -70, y: 8, width: 640, height: 539 } as const;
const CENTRE = { x: 250, y: 277 };
/** The radius of the ring, of the families' names inside it and of the brands' names outside. */
const RADIUS = 190;
const FAMILY_RADIUS = 150;
const LABEL_RADIUS = 224;
const OWN_RADIUS = 66;
const HAND = { from: 70, to: 98 };
/** Dots nearer than this many degrees share a label. */
const SHARE_UNDER = 8;
/** A name of more letters is shortened on the ring. */
const NAME_MAX = 16;
/** The brand's own name stands in its dot up to this many letters. */
const OWN_NAME_MAX = 11;
const THIN_UNDER = 3;
const NAME_UNITS = 14.4;
const GREY_Y = 524;
const GREY_STEP = 150;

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
  /** The names of the dots, outside the ring, a name over 16 letters shortened. */
  labels: Array<Point & { anchor: BookAnchor; names: string[] }>;
  /** The brands with no hue, under the ring. */
  greys: Array<Point & { hex: string; name: string; textX: number }>;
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

  const greys = others.filter((o) => o.hue === null);
  return {
    families: CHROMATIC_FAMILIES.map((of) => {
      const { from, to } = bandOf(of);
      const point = placeOf((from + to) / 2, FAMILY_RADIUS);
      return { family: of, ...point, anchor: sideOf(point.x, "end", "start") };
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
    labels: groups.map((group) => {
      const point = placeOf(group[0]?.hue ?? 0, LABEL_RADIUS);
      return {
        ...point,
        anchor: sideOf(point.x, "start", "end"),
        names: group.map((o) => shortened(o.name)),
      };
    }),
    greys: greys.map((o, i) => {
      const x = CENTRE.x + (i - (greys.length - 1) / 2) * GREY_STEP;
      const half = (bookWidthOf(shortened(o.name), "reading") * NAME_UNITS) / 2;
      return {
        hex: o.hex,
        name: shortened(o.name),
        x: round(x - half - 4),
        y: GREY_Y,
        textX: round(x - half + 14),
      };
    }),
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
