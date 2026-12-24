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
  BOOK_BLACK,
  bookFieldsOf,
  bookGlowInkOf,
  bookInkOf,
  bookLargeOn,
  bookMixOf,
  bookRatioOverGlow,
  bookThemeOf,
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

// book-look-2 (spec v2, rows 1, 15 and 18): the ink, the large value, the theme, touching fields and
// the glow. The measured pairs are those of the look study for five hard colours.
describe("bookInkOf, the ink in three steps", () => {
  it.each([
    ["#BFDDF0", BOOK_NEAR_BLACK, 12.78],
    ["#FF6A00", BOOK_NEAR_BLACK, 6.31],
    ["#E53935", BOOK_BLACK, 4.96],
    ["#5A7D61", BOOK_WHITE, 4.62],
    ["#1B2A4A", BOOK_WHITE, 14.22],
  ])("%s takes %s at %s", (ground, ink, ratio) => {
    expect(bookInkOf(ground)).toBe(ink);
    expect(bookRatioOf(bookContrast(ink, ground))).toBe(ratio);
  });

  it("reaches 4.5 to 1 on every ground of a grid of 4,096 colours", () => {
    const steps = Array.from({ length: 16 }, (_, i) => (i * 17).toString(16).padStart(2, "0"));
    const under = steps.flatMap((r) =>
      steps.flatMap((g) =>
        steps
          .map((b) => `#${r}${g}${b}`.toUpperCase())
          .filter((hex) => bookContrast(bookInkOf(hex), hex) < 4.5),
      ),
    );
    expect(under).toEqual([]);
  });
});

describe("bookLargeOn, large type and shapes", () => {
  const navy = { light: "#1B2A4A", dark: "#4063AF" };
  it("takes the value for dark grounds on a dark ground", () => {
    expect(bookLargeOn("#16151D", { light: "#FF6A00", dark: "#FF8A33" })).toBe("#FF8A33");
  });
  it("takes the light value on a light ground", () => {
    expect(bookLargeOn("#F4F4F0", navy)).toBe(navy.light);
  });
  it("takes the other value when the first does not reach 3 to 1", () => {
    expect(bookLargeOn("#F4F4F0", { light: "#BFDDF0", dark: "#1B2A4A" })).toBe("#1B2A4A");
  });
  it("takes the ink when neither value reaches 3 to 1, and with no colour", () => {
    expect(bookLargeOn("#F4F4F0", { light: "#BFDDF0", dark: "#BFDDF0" })).toBe(BOOK_NEAR_BLACK);
    expect(bookLargeOn("#16151D", null)).toBe(BOOK_WHITE);
  });
});

describe("bookThemeOf, the colour map of the look", () => {
  it("maps violet, lilac, ink, deepest and paper to the brand's values", () => {
    const theme = bookThemeOf({ light: "#1B2A4A", dark: "#4063AF" }, "warm", "soft");
    expect(theme).toMatchObject({
      signature: "#1B2A4A",
      signatureDark: "#4063AF",
      ink: "#1C1915",
      deep: "#0A0806",
      canvas: "#F6F3EE",
    });
  });
  it("with no colour and no greys stands on the middle set, with no colour made up", () => {
    const theme = bookThemeOf(null, null, null);
    expect(theme).toMatchObject({
      signature: theme.dark,
      signatureDark: theme.onDark,
      ink: "#16151D",
      deep: "#060509",
      canvas: "#F4F4F0",
      colour: null,
    });
  });
});

describe("bookFieldsOf, fields that touch", () => {
  const paper = "#F4F4F0";
  const ink = "#16151D";
  it("keeps the order given while every pair stands 2 to 1 apart", () => {
    expect(bookFieldsOf(["#7A22C7", ink, paper])).toEqual({
      grounds: ["#7A22C7", ink, paper],
      lines: [false, false],
    });
  });
  it("puts the ground furthest from the other two in the middle of a pale colour's three", () => {
    expect(bookFieldsOf(["#BFDDF0", paper, ink]).grounds).toEqual(["#BFDDF0", ink, paper]);
  });
  it("puts the background between a dark colour and the dark ground", () => {
    expect(bookFieldsOf(["#1B2A4A", ink, paper]).grounds).toEqual(["#1B2A4A", paper, ink]);
  });
  it("asks for 2 to 1: 1.58 to 1 is moved, 2.48 to 1 stays", () => {
    // #D0D0D0 on white is 1.54 to 1; violet on the dark ground is 2.48 to 1.
    expect(bookFieldsOf(["#FFFFFF", "#D0D0D0", ink]).grounds).toEqual(["#FFFFFF", ink, "#D0D0D0"]);
    expect(bookFieldsOf(["#FFFFFF", "#7A22C7", ink]).grounds).toEqual(["#FFFFFF", "#7A22C7", ink]);
  });
  it("draws a line between two fields under 1.25 to 1", () => {
    expect(bookFieldsOf(["#FFFFFF", paper]).lines).toEqual([true]);
  });
});

describe("the glow", () => {
  it("mixes a colour over a ground at a share", () => {
    expect(bookMixOf("#FFFFFF", "#000000", 0.5)).toBe("#808080");
    expect(bookMixOf("#7A22C7", "#060509", 0)).toBe("#060509");
  });
  it("measures an ink against the worst part of the glow", () => {
    const glow = [{ hex: "#FFFFFF", share: 0.5 }];
    expect(bookRatioOverGlow(BOOK_WHITE, "#000000", glow)).toBe(
      bookContrast(BOOK_WHITE, "#808080"),
    );
    expect(bookRatioOverGlow(BOOK_BLACK, "#000000", glow)).toBe(1);
  });
  it("keeps the page's share where an ink reads over all of it", () => {
    expect(bookGlowInkOf("#060509", [{ hex: "#7A22C7", share: 0.75 }])).toEqual({
      ink: BOOK_WHITE,
      shares: [0.75],
    });
  });
  it("takes black over a glow where only black reads", () => {
    expect(bookGlowInkOf("#E53935", [{ hex: "#E53935", share: 0.5 }])).toEqual({
      ink: BOOK_BLACK,
      shares: [0.5],
    });
  });
  it("lowers the share until one ink reads over the lightest and darkest part", () => {
    const glow = [{ hex: "#BFDDF0", share: 0.75 }];
    const found = bookGlowInkOf("#060509", glow);
    const [share] = found.shares;
    expect(share).toBeLessThan(0.75);
    expect(share).toBeGreaterThan(0);
    const at = (s: number) =>
      bookRatioOverGlow(found.ink, "#060509", [{ hex: "#BFDDF0", share: s }]);
    expect(at(share ?? 0)).toBeGreaterThanOrEqual(4.5);
    expect(at((share ?? 0) + 0.02)).toBeLessThan(4.5);
  });
});
