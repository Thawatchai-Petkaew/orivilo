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
