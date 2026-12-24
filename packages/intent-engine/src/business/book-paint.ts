/**
 * `book-paint-1` (ORV-361 design section 6): what a customer's colour may do on a page of the Brand
 * Book. The colour is used as it is and is never lightened, darkened or mixed. Pure: hex values in,
 * hex values out.
 */

import type { HueFamily } from "../color-audit";
import { COLOR_SWATCHES, surfaceCanvasOf } from "../color-palette";
import { contrastRatio } from "../measures/page";
import type { ColorDecisionValue } from "../rules";

export const BOOK_WHITE = "#FFFFFF";
export const BOOK_NEAR_BLACK = "#16151D";
/** What large type needs, and so what a colour needs to be used as type or as a page code. */
export const BOOK_LARGE_MIN = 3;
export const BOOK_SMALL_MIN = 4.5;
/** Two grounds side by side under this ratio take a line between them. */
export const BOOK_EDGE_UNDER = 1.25;

/**
 * The carried colour of the view's colour node, as far as the book reads it. The last four fields
 * are what ORV-363 adds there: the palette's signature in light and dark, the offer's name and its
 * one reason, and the model that offered it. Without them the value stands the same on both sides, or takes the rules' set's.
 */
export type BookCarried = {
  from: string;
  family: HueFamily;
  /** The light value; null while a failed palette check keeps it back. */
  hex: string | null;
  palette?: { signature: { light: string; dark: string } } | null;
  name?: string | null;
  reason?: string | null;
  modelId?: string | null;
};

export type BookColour = {
  light: string;
  dark: string;
  name: string | null;
  reason: string | null;
};

/** The one place the book's colour comes from. */
export function bookColourOf(carried: BookCarried | null | undefined): BookColour | null {
  if (!carried || carried.hex === null) return null;
  const light = carried.hex;
  const signatures: Partial<Record<string, Record<string, { dark: string }>>> =
    COLOR_SWATCHES.signature;
  // A rule-made colour is one of the curated sets, which holds its own value for dark.
  const curated =
    carried.from === "rules" || carried.from === "candidate"
      ? signatures[carried.family]?.["brand.signature"]?.dark
      : undefined;
  return {
    light,
    dark: carried.palette?.signature.dark ?? curated ?? light,
    name: carried.name ?? null,
    reason: carried.reason ?? null,
  };
}

/** The brand's greys, background and dark ground. */
export type BookNeutral = {
  ink: string;
  grey: string;
  /** The middle grey of a line between two grounds. */
  line: string;
  canvas: string;
  dark: string;
  onDark: string;
  greyOnDark: string;
};

/** With no greys decided the book uses the middle set, `near`. */
export function bookNeutralOf(
  neutral: ColorDecisionValue<"neutral"> | null,
  canvas: ColorDecisionValue<"canvas"> | null,
): BookNeutral {
  const set = neutral ?? "near";
  const roles = COLOR_SWATCHES.neutral[set];
  const ground = surfaceCanvasOf(set, canvas ?? "soft");
  return {
    ink: roles["text.primary"].light,
    grey: roles["text.secondary"].light,
    line: roles["border.control"].light,
    canvas: ground.light,
    dark: ground.dark,
    onDark: roles["text.primary"].dark,
    greyOnDark: roles["text.secondary"].dark,
  };
}

/** The contrast of two `#RRGGBB` values. */
export const bookContrast = (a: string, b: string): number => contrastRatio(a.slice(1), b.slice(1));

/** White or near-black, the one that reads better on the ground. */
export const bookInkOn = (ground: string): string =>
  bookContrast(BOOK_WHITE, ground) > bookContrast(BOOK_NEAR_BLACK, ground)
    ? BOOK_WHITE
    : BOOK_NEAR_BLACK;

export const bookNeedsEdge = (a: string, b: string): boolean =>
  bookContrast(a, b) < BOOK_EDGE_UNDER;

/** A ratio with two decimals, cut and not rounded, as the board shows it. */
export const bookRatioOf = (ratio: number): number => Math.floor(ratio * 100 + 1e-9) / 100;

export type BookVerdict = "all" | "large" | "none";

export const bookVerdictOf = (ratio: number): BookVerdict =>
  ratio >= BOOK_SMALL_MIN ? "all" : ratio >= BOOK_LARGE_MIN ? "large" : "none";

export type BookPaint = BookNeutral & {
  colour: { light: string; dark: string } | null;
  /** The colour as a ground, or the dark ground while there is none. */
  flood: string;
  /** Type on the flood: 44 units or more. */
  onFlood: string;
  /** Large type and page codes on white: the colour when it reaches 3 to 1, else near-black. */
  accent: string;
  /** The same on the background. */
  accentOnCanvas: string;
  /** A line between the flood and white. */
  floodEdge: boolean;
};

export function bookPaintOf(colour: BookColour | null, neutral: BookNeutral): BookPaint {
  const light = colour?.light ?? null;
  const reads = (ground: string) =>
    light !== null && bookContrast(light, ground) >= BOOK_LARGE_MIN ? light : neutral.ink;
  return {
    ...neutral,
    colour: colour === null ? null : { light: colour.light, dark: colour.dark },
    flood: light ?? neutral.dark,
    onFlood: light === null ? BOOK_WHITE : bookInkOn(light),
    accent: reads(BOOK_WHITE),
    accentOnCanvas: reads(neutral.canvas),
    floodEdge: light !== null && bookNeedsEdge(light, BOOK_WHITE),
  };
}

/*
 * `book-look-2` (spec v2 of ORV-361), for the 1280 by 800 pages. It stands beside `book-paint-1`
 * above, which the screens of today use until they move over. Pure; hex values in and out. A glow
 * is the only mix made here: every ground and ink is a value the colour or the greys hold.
 */

export const BOOK_BLACK = "#000000";
export type BookInk = typeof BOOK_WHITE | typeof BOOK_NEAR_BLACK | typeof BOOK_BLACK;
const INK_STEPS: readonly BookInk[] = [BOOK_WHITE, BOOK_NEAR_BLACK, BOOK_BLACK];

/**
 * The ink of running text on any ground: white, else near-black, else black, the first at 4.5 to 1.
 * Black is over 4.6 wherever white is under 4.5, so one of them always reads. Black is the book's
 * own ink and never a value of the brand.
 */
export const bookInkOf = (ground: string): BookInk =>
  INK_STEPS.find((ink) => bookContrast(ink, ground) >= BOOK_SMALL_MIN) ?? BOOK_BLACK;

/**
 * The colour of large type and shapes on a ground: the value for dark grounds where the ground
 * takes a white ink, else the light value; the other one when the first is under 3 to 1; the ink
 * when both are, or with no colour.
 */
export function bookLargeOn(
  ground: string,
  colour: { light: string; dark: string } | null,
): string {
  const ink = bookInkOf(ground);
  if (colour === null) return ink;
  const order = ink === BOOK_WHITE ? [colour.dark, colour.light] : [colour.light, colour.dark];
  return order.find((value) => bookContrast(value, ground) >= BOOK_LARGE_MIN) ?? ink;
}

/**
 * What a page is dressed in: the look's violet, lilac, ink, deepest ground and paper as the
 * brand's own values. The text on the two colour grounds is `bookInkOf` of each.
 */
export type BookTheme = BookNeutral & {
  colour: { light: string; dark: string } | null;
  /** The violet ground; the dark ground with no colour. */
  signature: string;
  /** The lilac: the colour's value for dark grounds; the light text of dark grounds with none. */
  signatureDark: string;
  /** One step darker than the text colour, for the deepest grounds. */
  deep: string;
};

export function bookThemeOf(
  colour: { light: string; dark: string } | null,
  neutral: ColorDecisionValue<"neutral"> | null,
  canvas: ColorDecisionValue<"canvas"> | null,
): BookTheme {
  const greys = bookNeutralOf(neutral, canvas);
  return {
    ...greys,
    colour: colour === null ? null : { light: colour.light, dark: colour.dark },
    signature: colour?.light ?? greys.dark,
    signatureDark: colour?.dark ?? greys.onDark,
    deep: COLOR_SWATCHES.neutral[neutral ?? "near"]["surface.sunken"].dark,
  };
}

/** Two fields that touch stand this far apart or more, where an order of them allows it. */
export const BOOK_APART = 2;

function ordersOf(values: readonly string[]): string[][] {
  if (values.length < 2) return [[...values]];
  return values.flatMap((value, at) =>
    ordersOf(values.filter((_, i) => i !== at)).map((rest) => [value, ...rest]),
  );
}

/**
 * The grounds of a row of fields, two to four, and where a thin line parts two of them. The order
 * given stays while every touching pair is `BOOK_APART` apart; else the first order whose closest
 * pair is furthest apart. The caller keeps its words in place: only the grounds move.
 */
export function bookFieldsOf(grounds: readonly string[]): { grounds: string[]; lines: boolean[] } {
  const closest = (order: readonly string[]) =>
    Math.min(...order.slice(1).map((ground, i) => bookContrast(order[i] as string, ground)));
  let best = [...grounds];
  if (closest(best) < BOOK_APART) {
    for (const order of ordersOf(grounds)) if (closest(order) > closest(best)) best = order;
  }
  return {
    grounds: best,
    lines: best.slice(1).map((ground, i) => bookNeedsEdge(best[i] as string, ground)),
  };
}

/** A colour over an opaque ground at a share of 0 to 1, as a screen mixes them. */
export function bookMixOf(over: string, under: string, share: number): string {
  const channel = (at: number) => {
    const from = parseInt(under.slice(at, at + 2), 16);
    const to = parseInt(over.slice(at, at + 2), 16);
    return Math.round(from + (to - from) * share)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`.toUpperCase();
}

/** One layer of a glow: its colour and its share where it is strongest. */
export type BookGlow = { hex: string; share: number };

/** Each layer is tried from none of it to its whole share in this many steps. */
const GLOW_STEPS = 16;

/** The ratio of an ink over the worst part of a ground with its glows, later layers on top. */
export function bookRatioOverGlow(ink: string, flood: string, glows: readonly BookGlow[]): number {
  let parts = [flood];
  for (const { hex, share } of glows) {
    parts = parts.flatMap((under) =>
      Array.from({ length: GLOW_STEPS + 1 }, (_, i) =>
        bookMixOf(hex, under, (share * i) / GLOW_STEPS),
      ),
    );
  }
  return Math.min(...parts.map((part) => bookContrast(ink, part)));
}

/**
 * The ink over a glow and the shares it reads at: the page's own shares where one ink reaches
 * 4.5 to 1 over the lightest and the darkest part, else every share lowered by the same hundredths
 * until one does. With no glow left it is the flood, where `bookInkOf` always reads.
 */
export function bookGlowInkOf(
  flood: string,
  glows: readonly BookGlow[],
): { ink: BookInk; shares: number[] } {
  for (let left = 100; left > 0; left -= 1) {
    const layers = glows.map(({ hex, share }) => ({ hex, share: (share * left) / 100 }));
    const ink = INK_STEPS.find((i) => bookRatioOverGlow(i, flood, layers) >= BOOK_SMALL_MIN);
    if (ink !== undefined) return { ink, shares: layers.map((layer) => layer.share) };
  }
  return { ink: bookInkOf(flood), shares: glows.map(() => 0) };
}
