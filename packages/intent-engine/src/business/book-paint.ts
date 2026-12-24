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
export const BOOK_EDGE_UNDER = 1.5;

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
  /** The cautions of ORV-363, told on the page of colour rules. */
  status?: boolean;
  culture?: readonly string[];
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

/** A colour laid over a ground at a share, for what is drawn over a glow. */
export type BookGlow = { hex: string; share: number };

/** The grounds a page or a field of one is painted in, each a value of the theme. */
export type BookGroundName = "canvas" | "white" | "dark" | "deep" | "signature" | "signatureDark";

/**
 * What a page is dressed in: the look's violet, lilac, ink, deepest ground and paper as the
 * brand's own values, and the mixes of the same values (design section 3), each worked out once.
 */
export type BookTheme = BookNeutral & {
  colour: { light: string; dark: string } | null;
  /** The violet ground; the dark ground with no colour. */
  signature: string;
  /** The lilac: the colour's value for dark grounds; the light text of dark grounds with none. */
  signatureDark: string;
  onSignature: BookInk;
  onSignatureDark: string;
  /** A rule on each of the two colour grounds. */
  signatureRule: string;
  signatureDarkRule: string;
  /** One step darker than the text colour, for the deepest grounds. */
  deep: string;
  /** The thin lines on a light and on a dark ground. */
  hair: string;
  hairOnDark: string;
  /** The strongest point of the glow of pages 3, 4 and 26, and of pages 7 and 14. */
  open: string;
  open1: string;
  /** Where those glows have run down to, before grey type. */
  low: string;
  /** The strongest point of the faint glow. */
  faint: string;
  /** The light and the darker part of the cover. */
  lit: string;
  shade: string;
  /** The colour as words and as a logo on the background, else the ink. */
  accent: string;
  logo: string;
  /** The big shape, on dark grounds and on the cover. */
  shape: BookGlow;
  shapeOnSignature: BookGlow;
  /** The opposite hue, for the page of what not to do. */
  wrong: string;
};

/** The share of each glow, and of a colour that is near the deepest ground: it glows at full. */
const NEAR_DEEP_UNDER = 2;
const GLOWS = {
  open: { share: 0.6, near: 1 },
  open1: { share: 0.75, near: 1 },
  low: { share: 0.15, near: 0.4 },
  faint: { share: 0.28, near: 0.8 },
} as const;
const SHAPE_SHARE = 0.12;
const SHAPE_ON_WHITE_INK = 0.17;
const SHAPE_ON_DARK_INK = 0.24;
const RULE_SHARE = 0.4;
/** The cover: of the value for dark, of white, and of the dark ground. */
const LIT_SHARE = 0.85;
const LIT_WHITE_SHARE = 0.3;
const SHADE_SHARE = 0.38;

/** The opposite hue of a colour, held clear enough to be seen as another one. */
function oppositeOf(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const light = (max + min) / 2;
  let sixth = 0;
  if (delta !== 0) {
    if (max === r) sixth = (g - b) / delta;
    else if (max === g) sixth = (b - r) / delta + 2;
    else sixth = (r - g) / delta + 4;
  }
  const saturation = Math.max(0.45, delta === 0 ? 0 : delta / (1 - Math.abs(2 * light - 1)));
  const lightness = Math.min(0.5, Math.max(0.36, light));
  const reach = saturation * Math.min(lightness, 1 - lightness);
  const channel = (offset: number) => {
    // Half the circle on, in steps of 30 degrees.
    const k = (offset + sixth * 2 + 6 + 24) % 12;
    const value = lightness - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
}

export function bookThemeOf(
  colour: { light: string; dark: string } | null,
  neutral: ColorDecisionValue<"neutral"> | null,
  canvas: ColorDecisionValue<"canvas"> | null,
): BookTheme {
  const greys = bookNeutralOf(neutral, canvas);
  const set = COLOR_SWATCHES.neutral[neutral ?? "near"];
  const deep = set["surface.sunken"].dark;
  const signature = colour?.light ?? greys.dark;
  const signatureDark = colour?.dark ?? greys.onDark;
  const onSignature = bookInkOf(signature);
  const whiteInk = onSignature === BOOK_WHITE;
  const onSignatureDark = colour === null ? greys.ink : bookInkOf(signatureDark);
  const symbol = { hex: greys.onDark, share: SHAPE_SHARE };
  const near = bookContrast(signature, deep) < NEAR_DEEP_UNDER;
  /** The strongest point of a glow, lowered until the page's light ink reads on it. */
  const glow = (
    id: keyof typeof GLOWS,
    ground: string,
    ink: string,
    over: BookGlow | undefined,
  ): string => {
    if (colour === null) return ground;
    const share = GLOWS[id][near ? "near" : "share"];
    const { shares } = bookGlowInkOf(ground, [{ hex: signature, share }], ink, over);
    return bookMixOf(signature, ground, shares[0] ?? 0);
  };
  const reads = (min: number) =>
    colour !== null && bookContrast(signature, greys.canvas) >= min ? signature : greys.ink;
  return {
    ...greys,
    colour: colour === null ? null : { light: colour.light, dark: colour.dark },
    signature,
    signatureDark,
    onSignature,
    onSignatureDark,
    signatureRule: colour === null ? greys.line : bookMixOf(onSignature, signature, RULE_SHARE),
    signatureDarkRule:
      colour === null ? greys.line : bookMixOf(onSignatureDark, signatureDark, RULE_SHARE),
    deep,
    hair: set["border.subtle"].light,
    hairOnDark: set["border.subtle"].dark,
    open: glow("open", deep, greys.onDark, symbol),
    open1: glow("open1", deep, greys.onDark, symbol),
    // Grey type stands where these two have run down.
    low: glow("low", deep, greys.greyOnDark, symbol),
    faint: colour === null ? greys.dark : glow("faint", greys.dark, greys.greyOnDark, undefined),
    lit:
      colour === null
        ? greys.dark
        : whiteInk
          ? bookMixOf(signatureDark, signature, LIT_SHARE)
          : bookMixOf(BOOK_WHITE, signature, LIT_WHITE_SHARE),
    shade: colour !== null && whiteInk ? bookMixOf(greys.dark, signature, SHADE_SHARE) : signature,
    accent: reads(BOOK_SMALL_MIN),
    logo: reads(BOOK_LARGE_MIN),
    shape: symbol,
    shapeOnSignature: {
      hex: BOOK_WHITE,
      share: whiteInk ? SHAPE_ON_WHITE_INK : SHAPE_ON_DARK_INK,
    },
    wrong: colour === null ? greys.line : oppositeOf(signature),
  };
}

/** The hex of a ground of the theme. */
export const bookGroundOf = (theme: BookTheme, name: BookGroundName): string =>
  name === "white" ? BOOK_WHITE : theme[name];

/** Two fields that touch stand this far apart or more, where an order of them allows it. */
export const BOOK_APART = 2;

function ordersOf<T>(values: readonly T[]): T[][] {
  if (values.length < 2) return [[...values]];
  return values.flatMap((value, at) =>
    ordersOf(values.filter((_, i) => i !== at)).map((rest) => [value, ...rest]),
  );
}

/**
 * The order of the grounds of a row of fields, two to four, as places in the list given. The order
 * given stays while every touching pair is `BOOK_APART` apart; else the first order whose closest
 * pair is furthest apart.
 */
function orderOf(grounds: readonly string[]): number[] {
  const closest = (order: readonly number[]) =>
    Math.min(
      ...order
        .slice(1)
        .map((at, i) => bookContrast(grounds[order[i] as number] as string, grounds[at] as string)),
    );
  const given = grounds.map((_, i) => i);
  let best = given;
  if (closest(best) < BOOK_APART) {
    for (const order of ordersOf(given)) if (closest(order) > closest(best)) best = order;
  }
  return best;
}

/**
 * The grounds of a row of fields and where a thin line parts two of them. The caller keeps its
 * words in place: only the grounds move.
 */
export function bookFieldsOf(grounds: readonly string[]): { grounds: string[]; lines: boolean[] } {
  const best = orderOf(grounds).map((at) => grounds[at] as string);
  return {
    grounds: best,
    lines: best.slice(1).map((ground, i) => bookNeedsEdge(best[i] as string, ground)),
  };
}

/** A field of a page: its ground, and whether a thin line stands at its start edge. */
export type BookField = { ground: BookGroundName; line: boolean };

/** `bookFieldsOf` over the grounds of a theme, by name. */
export function bookFieldsIn(theme: BookTheme, names: readonly BookGroundName[]): BookField[] {
  const hexes = names.map((name) => bookGroundOf(theme, name));
  const { grounds, lines } = bookFieldsOf(hexes);
  return orderOf(hexes).map((at, i) => ({
    ground: names[at] as BookGroundName,
    line: i > 0 && (lines[i - 1] as boolean) && grounds[i] === hexes[at],
  }));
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
 * The shares a glow keeps under the page's own ink: every share lowered by the same hundredths
 * until the ink reaches 4.5 to 1 over the lightest and the darkest part, also with the symbol on
 * top, which is never lowered. With none left the page is its flood.
 */
export function bookGlowInkOf(
  flood: string,
  glows: readonly BookGlow[],
  ink: string,
  symbol?: BookGlow,
): { ink: string; shares: number[] } {
  for (let lowered = 0; lowered <= 100; lowered += 1) {
    const layers = glows.map(({ hex, share }) => ({
      hex,
      share: Math.max(0, Math.round(share * 100) - lowered) / 100,
    }));
    const all = symbol === undefined ? layers : [...layers, symbol];
    if (bookRatioOverGlow(ink, flood, all) >= BOOK_SMALL_MIN) {
      return { ink, shares: layers.map((layer) => layer.share) };
    }
  }
  return { ink, shares: glows.map(() => 0) };
}
