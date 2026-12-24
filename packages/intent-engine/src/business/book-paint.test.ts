import { describe, expect, it } from "vitest";
import { COLOR_SWATCHES } from "../color-palette";
import {
  BOOK_NEAR_BLACK,
  BOOK_WHITE,
  bookColourOf,
  bookContrast,
  bookInkOn,
  bookNeedsEdge,
  bookNeutralOf,
  bookPaintOf,
  bookRatioOf,
  bookVerdictOf,
} from "./book-paint";

// ORV-361 design section 6, `book-paint-1`. The six colours of the table, with the greys each
// stands in there, read from its numbers.
const TABLE = [
  // hex, neutral, canvas, ink on it, white, black, onWhite, onBackground, onDark, codes in colour
  ["#5A7D61", "warm", "soft", BOOK_WHITE, "4.62", "3.91", "4.17", "3.78", true],
  // The table says 6.30; the ratio is 6.3098, which the board's own measure shows as 6.31.
  ["#FF6A00", "near", "bright", BOOK_NEAR_BLACK, "2.87", "6.31", "2.87", "6.31", false],
  ["#BFDDF0", "cool", "soft", BOOK_NEAR_BLACK, "1.41", "12.78", "1.29", "12.51", false],
  ["#E53935", "near", "soft", BOOK_NEAR_BLACK, "4.22", "4.28", "3.83", "4.28", true],
  ["#1B2A4A", "cool", "soft", BOOK_WHITE, "14.22", "1.27", "13.02", "1.24", true],
  ["#FFF6CC", "warm", "soft", BOOK_NEAR_BLACK, "1.08", "16.65", "1.01", "16.09", false],
] as const;

const same = (hex: string) => ({ light: hex, dark: hex, name: null, reason: null });
const two = (value: number) => bookRatioOf(value).toFixed(2);

describe("book-paint-1, the six colours of section 6", () => {
  it.each(TABLE)("%s", (hex, neutral, canvas, ink, white, black, onBackground, onDark, codes) => {
    const paint = bookPaintOf(same(hex), bookNeutralOf(neutral, canvas));
    expect(paint.flood).toBe(hex);
    expect(paint.onFlood).toBe(ink);
    expect(two(bookContrast(BOOK_WHITE, hex))).toBe(white);
    expect(two(bookContrast(BOOK_NEAR_BLACK, hex))).toBe(black);
    expect(two(bookContrast(hex, paint.canvas))).toBe(onBackground);
    expect(two(bookContrast(hex, paint.dark))).toBe(onDark);
    expect(paint.accent).toBe(codes ? hex : paint.ink);
  });

  it("never changes the colour, on light or on dark", () => {
    const paint = bookPaintOf(same("#BFDDF0"), bookNeutralOf("cool", "soft"));
    expect(paint.colour).toEqual({ light: "#BFDDF0", dark: "#BFDDF0" });
  });

  it("reads the better ink at 4.25 to 1 or more over every luminance", () => {
    const hexes: string[] = [];
    for (let v = 0; v < 256; v += 1) hexes.push(`#${v.toString(16).padStart(2, "0").repeat(3)}`);
    for (let r = 0; r < 256; r += 15)
      for (let g = 0; g < 256; g += 15)
        for (let b = 0; b < 256; b += 15)
          hexes.push(`#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`);
    const worst = Math.min(...hexes.map((hex) => bookContrast(bookInkOn(hex), hex)));
    expect(worst).toBeGreaterThanOrEqual(4.25);
  });

  it("takes the better of white and near-black, not the worse", () => {
    expect(bookInkOn("#000000")).toBe(BOOK_WHITE);
    expect(bookInkOn("#FFFFFF")).toBe(BOOK_NEAR_BLACK);
  });

  it("gives large accent type on the background its own answer, apart from white", () => {
    // 3 or more on white, under 3 on the warm background.
    const paint = bookPaintOf(same("#8F9191"), bookNeutralOf("warm", "soft"));
    expect(bookContrast("#8F9191", BOOK_WHITE)).toBeGreaterThanOrEqual(3);
    expect(bookContrast("#8F9191", paint.canvas)).toBeLessThan(3);
    expect(paint.accent).toBe("#8F9191");
    expect(paint.accentOnCanvas).toBe(paint.ink);
  });

  it("asks for a line under 1.25 to 1 and not from 1.25", () => {
    expect(bookContrast("#E5E5E5", BOOK_WHITE)).toBeGreaterThanOrEqual(1.25);
    expect(bookNeedsEdge("#E5E5E5", BOOK_WHITE)).toBe(false);
    expect(bookNeedsEdge("#E8E8E8", BOOK_WHITE)).toBe(true);
    expect(bookPaintOf(same("#FFF6CC"), bookNeutralOf(null, null)).floodEdge).toBe(true);
    expect(bookPaintOf(same("#5A7D61"), bookNeutralOf(null, null)).floodEdge).toBe(false);
  });

  it("stands on the dark ground with white type while there is no colour", () => {
    const neutral = bookNeutralOf("cool", "soft");
    const paint = bookPaintOf(null, neutral);
    expect(paint).toMatchObject({
      colour: null,
      flood: neutral.dark,
      onFlood: BOOK_WHITE,
      accent: neutral.ink,
      accentOnCanvas: neutral.ink,
      floodEdge: false,
    });
  });
});

describe("the greys of the book", () => {
  it("are the middle set with none decided", () => {
    expect(bookNeutralOf(null, null)).toMatchObject({
      ink: "#16151D",
      grey: "#5B5A66",
      canvas: "#F4F4F0",
    });
  });

  it.each(["cool", "near", "warm"] as const)("reads the curated %s set", (set) => {
    const roles = COLOR_SWATCHES.neutral[set];
    expect(bookNeutralOf(set, "soft")).toEqual({
      ink: roles["text.primary"].light,
      grey: roles["text.secondary"].light,
      line: roles["border.control"].light,
      canvas: roles["surface.canvas"].light,
      dark: roles["surface.canvas"].dark,
      onDark: roles["text.primary"].dark,
      greyOnDark: roles["text.secondary"].dark,
    });
    expect(bookNeutralOf(set, "bright").canvas).toBe(BOOK_WHITE);
    // Small type: 6.1 or more on white, background and dark.
    const n = bookNeutralOf(set, "soft");
    for (const [fg, bg] of [
      [n.ink, n.canvas],
      [n.grey, n.canvas],
      [n.grey, BOOK_WHITE],
      [n.onDark, n.dark],
      [n.greyOnDark, n.dark],
    ] as const) {
      expect(bookContrast(fg, bg)).toBeGreaterThanOrEqual(6.1);
    }
  });
});

describe("the ratio and what it can carry (page 3.2)", () => {
  it("cuts to two decimals and does not round", () => {
    expect(bookRatioOf(4.499)).toBe(4.49);
    expect(bookRatioOf(2.999)).toBe(2.99);
    expect(bookRatioOf(4.5)).toBe(4.5);
    expect(bookRatioOf(1.15)).toBe(1.15);
  });

  it.each([
    [21, "all"],
    [4.5, "all"],
    [4.49, "large"],
    [3, "large"],
    [2.99, "none"],
    [1, "none"],
  ] as const)("%s is %s", (ratio, verdict) => {
    expect(bookVerdictOf(ratio)).toBe(verdict);
  });
});

describe("the one place the colour comes from", () => {
  const carried = { from: "own", family: "green", hex: "#2F6B4F" } as const;

  it("is none with no carried colour, or one whose value is held back", () => {
    expect(bookColourOf(null)).toBeNull();
    expect(bookColourOf({ from: "rules", family: "lime", hex: null })).toBeNull();
  });

  it("stands the same on both sides for an own colour", () => {
    expect(bookColourOf(carried)).toEqual({
      light: "#2F6B4F",
      dark: "#2F6B4F",
      name: null,
      reason: null,
    });
  });

  it("stands the same for an own colour whose family is a signature one", () => {
    expect(bookColourOf({ ...carried, family: "cyan" })?.dark).toBe("#2F6B4F");
  });

  it.each(["rules", "candidate"] as const)("takes the set's dark value for %s", (from) => {
    const set = COLOR_SWATCHES.signature.magenta["brand.signature"];
    expect(bookColourOf({ from, family: "magenta", hex: set.light })).toMatchObject(set);
  });

  // ORV-363 gives a palette in light and dark, a name and a reason on the carried colour.
  it("takes a palette's two values, the name and the reason when the board holds them", () => {
    const picked = {
      from: "picked",
      family: "green" as const,
      hex: "#2F6B4F",
      palette: { signature: { light: "#2F6B4F", dark: "#327254" } },
      name: "Leaf",
      reason: "Stand-in reason",
    };
    expect(bookColourOf(picked)).toEqual({
      light: "#2F6B4F",
      dark: "#327254",
      name: "Leaf",
      reason: "Stand-in reason",
    });
  });
});
