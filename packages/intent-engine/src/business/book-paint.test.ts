import { readFileSync } from "node:fs";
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
  bookFieldsIn,
  bookGlowInkOf,
  bookInkOf,
  bookLargeOn,
  bookMixOf,
  bookRatioOverGlow,
  bookThemeOf,
} from "./book-paint";

const HEAVY_TIMEOUT = 60_000;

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

  it("asks for a line under 1.5 to 1 and not from 1.5", () => {
    expect(bookContrast("#D0D0D0", BOOK_WHITE)).toBeGreaterThanOrEqual(1.5);
    expect(bookNeedsEdge("#D0D0D0", BOOK_WHITE)).toBe(false);
    expect(bookContrast("#D4D4D4", BOOK_WHITE)).toBeLessThan(1.5);
    expect(bookNeedsEdge("#D4D4D4", BOOK_WHITE)).toBe(true);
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
  it("draws a line between two fields under 1.5 to 1", () => {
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
  it("keeps the page's share where the ink reads over all of it", () => {
    expect(bookGlowInkOf("#060509", [{ hex: "#7A22C7", share: 0.75 }], BOOK_WHITE)).toEqual({
      ink: BOOK_WHITE,
      shares: [0.75],
    });
  });

  it("lowers the share by hundredths until the ink reads, with the symbol on top", () => {
    const glow = [{ hex: "#FF6A00", share: 0.75 }];
    const symbol = { hex: "#F2F1EC", share: 0.12 };
    const at = (share: number) =>
      bookRatioOverGlow("#F2F1EC", "#060509", [{ hex: "#FF6A00", share }, symbol]);
    const [share = 0] = bookGlowInkOf("#060509", glow, "#F2F1EC", symbol).shares;
    expect(share).toBe(0.61);
    expect(at(share)).toBeGreaterThanOrEqual(4.5);
    expect(at(0.62)).toBeLessThan(4.5);
    // Without the symbol the same ink reads over more of the colour.
    expect(bookGlowInkOf("#060509", glow, "#F2F1EC").shares[0]).toBeGreaterThan(share);
  });

  it("keeps no glow where the ink cannot read even on the flood", () => {
    expect(bookGlowInkOf("#777777", [{ hex: "#FFFFFF", share: 0.5 }], BOOK_WHITE).shares).toEqual([
      0,
    ]);
  });
});

// ORV-361 design section 3 and the mock's style block 2: the mixes of the four made-up brands.
describe("the mixes of the theme, against the mock", () => {
  const mock = readFileSync(
    new URL("../../../../docs/specs/ORV-361/mock/book.html", import.meta.url),
    "utf8",
  );
  const BRANDS = {
    tea: ["warm", "soft"],
    stall: ["near", "bright"],
    clinic: ["cool", "soft"],
    night: ["cool", "soft"],
  } as const;
  const NAMES = {
    signature: "signature",
    onSignature: "on-signature",
    signatureRule: "signature-rule",
    signatureDark: "signature-dark",
    onSignatureDark: "on-signature-dark",
    signatureDarkRule: "signature-dark-rule",
    canvas: "canvas",
    ink: "ink",
    grey: "grey",
    line: "line",
    hair: "hair",
    dark: "dark",
    onDark: "on-dark",
    greyOnDark: "grey-on-dark",
    hairOnDark: "hair-on-dark",
    deep: "deep",
    accent: "accent",
    logo: "logo",
    open: "open",
    open1: "open-1",
    low: "low",
    faint: "faint",
    lit: "lit",
    shade: "shade",
    wrong: "wrong",
  } as const;

  const cssOf = (brand: string): Record<string, string> => {
    const block = mock.split(`[data-brand="${brand}"] {`)[1]?.split("}")[0] ?? "";
    return Object.fromEntries(
      [...block.matchAll(/--bk-([\w-]+): ([^;]+);/g)].map((m) => [m[1], m[2]?.toUpperCase()]),
    );
  };
  /** A mix may round the other way by one step of one channel. */
  const apart = (a: string, b: string) =>
    Math.max(
      ...[1, 3, 5].map((i) =>
        Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)),
      ),
    );

  it.each(Object.entries(BRANDS))("%s", (brand, [neutral, canvas]) => {
    const css = cssOf(brand);
    const theme = bookThemeOf(
      { light: css.signature ?? "", dark: css["signature-dark"] ?? "" },
      neutral,
      canvas,
    );
    for (const [field, name] of Object.entries(NAMES)) {
      const held = theme[field as keyof typeof NAMES];
      expect(apart(held, css[name] ?? ""), `${name} ${held} ${css[name]}`).toBeLessThanOrEqual(1);
    }
    expect(theme.shape.share).toBe(0.12);
    expect(theme.shapeOnSignature.share).toBe(brand === "tea" || brand === "night" ? 0.17 : 0.24);
  });

  const cut = (n: number) => Math.floor(n * 100) / 100;
  // The table of section 3: the two lightest points under near-white with the symbol, and grey on
  // the faint glow.
  it.each([
    ["#5A7D61", "#8CAC92", "warm", "soft", 5.83, 4.66, 5.21],
    ["#FF6A00", "#FFA96B", "near", "bright", 4.66, 4.54, 4.94],
    ["#BFDDF0", "#BFDDF0", "cool", "soft", 4.55, 4.55, 4.55],
    ["#1B2A4A", "#8EA5D6", "cool", "soft", 9.01, 9.01, 6.41],
    ["#E53935", "#EF8986", "near", "soft", 6.05, 4.8, 5.67],
  ] as const)("%s reads over its glows", (light, dark, neutral, canvas, open, open1, faint) => {
    const theme = bookThemeOf({ light, dark }, neutral, canvas);
    const lit = (ground: string) =>
      cut(bookContrast(theme.onDark, bookMixOf(theme.onDark, ground, 0.12)));
    expect([lit(theme.open), lit(theme.open1)]).toEqual([open, open1]);
    expect(cut(bookContrast(theme.greyOnDark, theme.faint))).toBe(faint);
  });

  it(
    "reads on every glow and on the cover, over a grid of colours",
    () => {
      const steps = ["00", "40", "80", "BF", "FF"];
      const failures: string[] = [];
      for (const r of steps)
        for (const g of steps)
          for (const b of steps) {
            const light = `#${r}${g}${b}`;
            const theme = bookThemeOf({ light, dark: light }, "warm", "soft");
            const over = (ground: string) => bookMixOf(theme.onDark, ground, 0.12);
            for (const [ink, ground] of [
              [theme.onDark, over(theme.open)],
              [theme.onDark, over(theme.open1)],
              [theme.greyOnDark, over(theme.low)],
              [theme.greyOnDark, theme.faint],
              [theme.onSignature, theme.signature],
              [theme.onSignature, theme.shade],
              [theme.onSignatureDark, theme.signatureDark],
            ] as const) {
              if (bookContrast(ink, ground) < 4.5) failures.push(`${light}: ${ink} on ${ground}`);
            }
          }
      expect(failures).toEqual([]);
    },
    HEAVY_TIMEOUT,
  );

  it("is black and white with no colour, and no page glows", () => {
    const theme = bookThemeOf(null, "warm", "soft");
    expect(theme).toMatchObject({
      signature: theme.dark,
      signatureDark: theme.onDark,
      onSignature: BOOK_WHITE,
      onSignatureDark: theme.ink,
      open: theme.deep,
      open1: theme.deep,
      low: theme.deep,
      faint: theme.dark,
      lit: theme.dark,
      shade: theme.dark,
      accent: theme.ink,
      logo: theme.ink,
    });
  });
});

describe("fields by name", () => {
  it("keeps names apart when two grounds hold one value", () => {
    const theme = bookThemeOf({ light: "#BFDDF0", dark: "#BFDDF0" }, "cool", "soft");
    const fields = bookFieldsIn(theme, ["canvas", "signature", "dark"]);
    // The clinic's page 5: background, dark, blue.
    expect(fields.map((f) => f.ground)).toEqual(["canvas", "dark", "signature"]);
    expect(fields.map((f) => f.line)).toEqual([false, false, false]);
    const four = bookFieldsIn(theme, ["signature", "dark", "signatureDark", "canvas"]);
    expect(four.map((f) => f.ground).sort()).toEqual(
      ["canvas", "dark", "signature", "signatureDark"].sort(),
    );
  });

  it("parts the navy and the near-black wherever they touch", () => {
    const theme = bookThemeOf({ light: "#1B2A4A", dark: "#8EA5D6" }, "cool", "soft");
    const fields = bookFieldsIn(theme, ["signature", "dark", "canvas"]);
    expect(fields.map((f) => f.ground)).toEqual(["signature", "canvas", "dark"]);
    const side = bookFieldsIn(theme, ["signature", "dark"]);
    expect(side.map((f) => f.line)).toEqual([false, true]);
  });
});
