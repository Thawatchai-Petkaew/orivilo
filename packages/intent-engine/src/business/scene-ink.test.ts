import { describe, expect, it } from "vitest";
import { BOOK_SMALL_MIN, BOOK_WHITE, bookContrast, bookMixOf, bookThemeOf } from "./book-paint";
import {
  SCENE_SHADE_SPARE,
  SCENE_WALL,
  sceneColoursOf,
  sceneExtremesOf,
  sceneLinesOf,
  scenePlacesOf,
  sceneQuietOf,
  sceneShadeOf,
  sceneShadeOverOf,
} from "./scene-ink";
import { faceShades, repaintScene, SCENE_VIOLET } from "./scene-paint";
import type { Quad } from "./scene-place";

// ORV-371 design sections 3, 4, 6 and 7: test 1 of section 14.

/** The eight colours of the table of section 3, the white thing being the ninth column. */
const EIGHT = {
  tea: "#5A7D61",
  stall: "#FF6A00",
  clinic: "#BFDDF0",
  navy: "#1B2A4A",
  white: "#FFFFFF",
  red: "#D32F2F",
  blue: "#1E63D6",
  yellow: "#FFF6CC",
  black: "#000000",
};
const HEXES = Array.from({ length: 27 }, (_, i) => {
  const step = (n: number) => ["00", "80", "FF"][n] as string;
  return `#${step(Math.floor(i / 9))}${step(Math.floor(i / 3) % 3)}${step(i % 3)}`;
});
const GRID = [...Object.values(EIGHT), ...HEXES];

/** A theme works out its glows, which takes a while on a busy machine; a test makes many. */
const HEAVY_TIMEOUT = 60_000;
const themeOf = (hex: string, dark = hex) => bookThemeOf({ light: hex, dark }, "near", "soft");

/** A blank scene in one row: the flat violet in light and shadow, a glow, the wall and white. */
const PIXELS = ["#7A22C7", "#8E3BDB", "#5E1A99", "#16141B", "#F4F2F8"];
const blank = new Uint8ClampedArray(
  PIXELS.flatMap((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(255)),
);
const rgbOf = (...hexes: string[]) =>
  new Uint8ClampedArray(
    hexes.flatMap((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(255)),
  );
const FULL: Quad = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
];
/** A face of violet: lit, flat and shaded. */
const faceOf = () => {
  const row = ["#7A22C7", "#8E3BDB", "#5E1A99", "#7A22C7"];
  return { rgba: rgbOf(...row, ...row, ...row, ...row), image: { w: 4, h: 4 } };
};

const reads = (ink: string, over: string, share: number, pixel: string) =>
  bookContrast(ink, bookMixOf(over, pixel, share / 100)) >= BOOK_SMALL_MIN;

/** The ink reads on every pixel after the shade, and no share of one spare less would. */
function expectLeast(ink: string, over: string, pixels: string[], note: string) {
  const share = sceneShadeOf(ink, over, pixels);
  for (const pixel of pixels) expect(reads(ink, over, share, pixel), note).toBe(true);
  if (share === 0) return;
  const least = share - SCENE_SHADE_SPARE;
  expect(
    pixels.every((pixel) => reads(ink, over, least, pixel)),
    note,
  ).toBe(true);
  expect(
    pixels.every((pixel) => reads(ink, over, least - 1, pixel)),
    note,
  ).toBe(false);
}

describe("scene-ink-1, the shade", () => {
  it(
    "reads 4.5 to 1 on the lightest and darkest pixel of every place, at the least share",
    { timeout: HEAVY_TIMEOUT },
    () => {
      const { rgba, image } = faceOf();
      for (const hex of GRID) {
        const theme = themeOf(hex);
        const painted = repaintScene(blank, hex);
        const around = sceneExtremesOf(
          painted,
          { w: 5, h: 1 },
          { x: 0, y: 0, w: 1, h: 1 },
          // The black wall and the white are no part of a backdrop.
          [{ x: 0.6, y: 0, w: 0.4, h: 1 }],
        );
        for (const place of scenePlacesOf(theme)) {
          const found =
            place.kind === "face"
              ? faceShades(rgba, image, FULL, sceneColoursOf(theme).thing.hex)
              : around;
          if (found === null) throw new Error("no pixels");
          expectLeast(place.ink, place.over, [found.lightest, found.darkest], `${hex} ${place.id}`);
        }
      }
    },
  );

  it("adds no shade where the ink reads, and the spare where it does not", () => {
    expect(sceneShadeOf(BOOK_WHITE, "#000000", ["#000000"])).toBe(0);
    expect(SCENE_SHADE_SPARE).toBe(2);
    // White on #777777 reads 4.47: one hundredth of black is enough, and two are spare.
    expect(sceneShadeOf(BOOK_WHITE, "#000000", ["#777777"])).toBe(3);
    // The harder of the two pixels decides.
    expect(sceneShadeOf(BOOK_WHITE, "#000000", ["#000000", "#FFFFFF"])).toBeGreaterThan(50);
    // Nothing reads: the whole of it.
    expect(sceneShadeOf(BOOK_WHITE, "#FFFFFF", ["#FFFFFF"])).toBe(100);
  });

  it("is the deepest ground under a light ink and white under a dark one", () => {
    const theme = themeOf("#5A7D61");
    expect(sceneShadeOverOf(theme, BOOK_WHITE)).toBe(theme.deep);
    expect(sceneShadeOverOf(theme, theme.onDark)).toBe(theme.deep);
    expect(sceneShadeOverOf(theme, "#16151D")).toBe(BOOK_WHITE);
    expect(sceneShadeOverOf(theme, "#000000")).toBe(BOOK_WHITE);
  });

  it("takes white .17 for the quiet shape under a white ink, .24 under a dark one", () => {
    expect(sceneQuietOf(BOOK_WHITE)).toEqual({ hex: BOOK_WHITE, share: 0.17 });
    expect(sceneQuietOf("#16151D")).toEqual({ hex: BOOK_WHITE, share: 0.24 });
  });
});

describe("the places of words", () => {
  const byId = (hex: string) =>
    Object.fromEntries(scenePlacesOf(themeOf(hex)).map((place) => [place.id, place]));

  it("are the nine of the table of section 3, with their page and scene", () => {
    expect(scenePlacesOf(themeOf("#5A7D61")).map((p) => [p.id, p.page, p.scene, p.kind])).toEqual([
      ["posterFace", "poster", "scene-poster", "face"],
      ["panelFace", "panel", "scene-panel", "face"],
      ["signFace", "cardSign", "scene-sign", "face"],
      ["badgeFace", "badge", "scene-badge", "face"],
      ["phonesBackdrop", "phones", "scene-two-phones", "area"],
      ["cardTop", "cardSign", "scene-card", "area"],
      ["cardFoot", "cardSign", "scene-card", "area"],
      ["panelFoot", "panel", "scene-panel", "area"],
      ["posterFoot", "poster", "scene-poster", "area"],
    ]);
  });

  it("hold the heights of the table, the card's foot higher under a dark ink", () => {
    const tea = byId("#5A7D61");
    expect(tea.cardTop).toMatchObject({ from: 0.24, gone: 0.44 });
    expect(tea.cardFoot).toMatchObject({ from: 0.84, gone: 0.74 });
    expect(tea.panelFoot).toMatchObject({ from: 0.859 });
    expect(tea.posterFoot).toMatchObject({ from: 0.906 });
    expect(tea.phonesBackdrop).toMatchObject({ from: null, gone: null });
    const stall = byId("#FF6A00");
    expect(stall.cardFoot).toMatchObject({ from: 0.73, gone: 0.63 });
    // The closer window starts 110.5 into the canvas of 800.
    expect(stall.cardTop).toMatchObject({ area: { x: 110.5 / 800, w: 527.8 / 800 } });
    expect(tea.cardTop).toMatchObject({ area: { x: 0.1, w: 0.8 } });
  });

  it("takes the desk's ink on the desk and the near-white of the book on a photograph", () => {
    const theme = themeOf("#FF6A00");
    const places = scenePlacesOf(theme);
    const ink = (id: string) => places.find((p) => p.id === id)?.ink;
    expect(ink("phonesBackdrop")).toBe(theme.onSignature);
    expect(ink("cardTop")).toBe(theme.onSignature);
    expect(ink("cardFoot")).toBe(theme.onSignature);
    expect(ink("panelFoot")).toBe(theme.onDark);
    expect(ink("posterFoot")).toBe(theme.onDark);
    expect(ink("posterFace")).toBe(theme.onSignature);
  });

  it("measures no pixel of the two phones for the backdrop", () => {
    const backdrop = byId("#5A7D61").phonesBackdrop;
    if (backdrop?.kind !== "area") throw new Error("not an area");
    expect(backdrop.holes).toHaveLength(2);
  });
});

describe("the colour a thing takes", () => {
  const onWall = (hex: string) => bookContrast(hex, SCENE_WALL);

  it(
    "is the main colour, its value for dark where it is under 1.25 on the wall",
    { timeout: HEAVY_TIMEOUT },
    () => {
      for (const hex of GRID) {
        const theme = themeOf(hex, "#EEEEEE");
        const colours = sceneColoursOf(theme);
        const sunk = onWall(hex) < 1.25;
        expect(colours.thing.hex, hex).toBe(sunk ? "#EEEEEE" : hex);
        expect(colours.thing.ink, hex).toBe(sunk ? theme.onSignatureDark : theme.onSignature);
        // It changes on the things on a dark wall and nowhere else.
        expect(colours.desk, hex).toEqual({ hex, ink: theme.onSignature });
        expect(colours.card, hex).toEqual({ hex: BOOK_WHITE, ink: theme.logo });
      }
      expect(onWall("#000000")).toBeLessThan(1.25);
      expect(sceneColoursOf(themeOf("#000000", "#EEEEEE")).thing.hex).toBe("#EEEEEE");
      // Navy at 1.27 keeps its own.
      expect(sceneColoursOf(themeOf("#1B2A4A", "#EEEEEE")).thing.hex).toBe("#1B2A4A");
      // Just under: 1.243.
      expect(onWall("#1A2848")).toBeGreaterThan(1.24);
      expect(onWall("#1A2848")).toBeLessThan(1.25);
      expect(sceneColoursOf(themeOf("#1A2848", "#EEEEEE")).thing.hex).toBe("#EEEEEE");
    },
  );

  it("puts the right screen on the background, or the dark ground where the colour is alike", () => {
    const tea = themeOf("#5A7D61");
    expect(sceneColoursOf(tea).screen).toEqual({ hex: tea.canvas, ink: tea.ink, shape: tea.hair });
    const yellow = themeOf("#FFF6CC");
    expect(sceneColoursOf(yellow).screen).toEqual({
      hex: yellow.dark,
      ink: yellow.onDark,
      shape: yellow.hairOnDark,
    });
  });

  it("turns the things white for a logo that could not be cut, the desk not", () => {
    const theme = themeOf("#5A7D61");
    const white = { hex: BOOK_WHITE, ink: theme.ink };
    expect(sceneColoursOf(theme, true)).toEqual({
      thing: white,
      desk: { hex: "#5A7D61", ink: theme.onSignature },
      screen: { ...white, shape: theme.hair },
      card: white,
    });
  });

  it("lines a flat thing alike its ground, and the white card on a nearly white desk always", () => {
    const linesOf = (hex: string) => {
      const theme = themeOf(hex);
      return sceneLinesOf(theme, sceneColoursOf(theme));
    };
    expect(linesOf("#5A7D61")).toEqual({ thing: null, card: null });
    expect(linesOf("#FFFFFF").card).toBe("always");
    // 1.35 to white: under 1.5 and over 1.25.
    expect(bookContrast("#DEDEDE", BOOK_WHITE)).toBeGreaterThan(1.25);
    expect(linesOf("#DEDEDE").card).toBe("flat");
    const theme = themeOf("#5A7D61");
    const near = themeOf("#1B1A22");
    expect(sceneLinesOf(theme, sceneColoursOf(theme)).thing).toBeNull();
    expect(
      sceneLinesOf(near, { ...sceneColoursOf(near), thing: { hex: near.deep, ink: BOOK_WHITE } }),
    ).toMatchObject({ thing: "flat" });
    expect(SCENE_VIOLET).not.toBe(SCENE_WALL);
  });
});

describe("the lightest and darkest pixel of an area", () => {
  const image = { w: 3, h: 1 };
  const rgba = rgbOf("#000000", "#808080", "#FFFFFF");
  const all = { x: 0, y: 0, w: 1, h: 1 };

  it("reads the area less its holes", () => {
    expect(sceneExtremesOf(rgba, image, all)).toEqual({ darkest: "#000000", lightest: "#ffffff" });
    expect(sceneExtremesOf(rgba, image, { x: 0.3, y: 0, w: 0.7, h: 1 })).toEqual({
      darkest: "#808080",
      lightest: "#ffffff",
    });
    expect(sceneExtremesOf(rgba, image, all, [{ x: 0.6, y: 0, w: 0.4, h: 1 }])).toEqual({
      darkest: "#000000",
      lightest: "#808080",
    });
    expect(sceneExtremesOf(rgba, image, { x: 0, y: 0, w: 0, h: 0 })).toBeNull();
  });

  it("refuses a picture that is not of the size given", () => {
    expect(() => sceneExtremesOf(rgba, { w: 2, h: 1 }, all)).toThrow(RangeError);
  });
});
