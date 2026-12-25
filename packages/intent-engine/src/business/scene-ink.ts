/**
 * The colour a thing with the brand on it takes, its ink, and `scene-ink-1`, the shade under words
 * on a photograph (ORV-371 design sections 3, 6 and 7). Pure: hex values and RGBA bytes in,
 * numbers out. The shade is worked out with the painting, never typed.
 */
import {
  BOOK_BLACK,
  BOOK_NEAR_BLACK,
  BOOK_SMALL_MIN,
  BOOK_WHITE,
  bookContrast,
  bookMixOf,
  bookNeedsEdge,
  type BookGlow,
  type BookTheme,
} from "./book-paint";
import type { Size } from "./scene-place";
import type { BlankSceneId } from "./scenes";

/** The wall of the scenes. A colour under `SCENE_WALL_UNDER` on it takes its value for dark. */
export const SCENE_WALL = BOOK_NEAR_BLACK;
export const SCENE_WALL_UNDER = 1.25;
/** The white card keeps its line under this ratio on the desk, also on the photograph. */
export const SCENE_CARD_UNDER = 1.25;
/** Hundredths over the least share: the painted scene is saved as JPEG, which moves a level or two. */
export const SCENE_SHADE_SPARE = 2;

export type SceneFill = { hex: string; ink: string };

export type SceneColours = {
  /** Poster, large sign, shop sign, badge and the left screen. */
  thing: SceneFill;
  /** The backdrop of the phones, the desk of the card, the app icon and the flat fields. */
  desk: SceneFill;
  /** The right screen; `shape` is the colour of the quiet symbol on it. */
  screen: SceneFill & { shape: string };
  /** The card, the letter paper, the bill and the back of the card. */
  card: SceneFill;
};

/**
 * The colours of the things. With `whole`, a logo that could not be cut: the thing that carries the
 * picture turns white, and the backdrop and the desk keep the brand's colour.
 */
export function sceneColoursOf(theme: BookTheme, whole = false): SceneColours {
  const desk = { hex: theme.signature, ink: theme.onSignature };
  if (whole) {
    const white = { hex: BOOK_WHITE, ink: theme.ink };
    return { thing: white, desk, screen: { ...white, shape: theme.hair }, card: white };
  }
  const sunk = bookContrast(theme.signature, SCENE_WALL) < SCENE_WALL_UNDER;
  const apart = !bookNeedsEdge(theme.signature, theme.canvas);
  return {
    thing: sunk ? { hex: theme.signatureDark, ink: theme.onSignatureDark } : desk,
    desk,
    screen: apart
      ? { hex: theme.canvas, ink: theme.ink, shape: theme.hair }
      : { hex: theme.dark, ink: theme.onDark, shape: theme.hairOnDark },
    card: { hex: BOOK_WHITE, ink: theme.logo },
  };
}

/** A thin line where a flat thing is alike its ground; `always` where its shadow is not enough. */
export type SceneLine = "flat" | "always" | null;

export function sceneLinesOf(
  theme: BookTheme,
  colours: SceneColours,
): { thing: SceneLine; card: SceneLine } {
  const card = bookContrast(colours.card.hex, colours.desk.hex);
  return {
    thing: bookNeedsEdge(colours.thing.hex, theme.deep) ? "flat" : null,
    card:
      card < SCENE_CARD_UNDER
        ? "always"
        : bookNeedsEdge(colours.card.hex, colours.desk.hex)
          ? "flat"
          : null,
  };
}

const isLight = (ink: string): boolean =>
  bookContrast(ink, BOOK_BLACK) > bookContrast(ink, BOOK_WHITE);

/** The quiet shape behind words on a face: white, more of it under a dark ink, as on the cover. */
export const sceneQuietOf = (ink: string): BookGlow => ({
  hex: BOOK_WHITE,
  share: isLight(ink) ? 0.17 : 0.24,
});

/** What the shade is made of: the brand's deepest ground under a light ink, white under a dark one. */
export const sceneShadeOverOf = (theme: BookTheme, ink: string): string =>
  isLight(ink) ? theme.deep : BOOK_WHITE;

/**
 * `scene-ink-1`: the share of the shade in hundredths. The least at which the ink reads 4.5 to 1 on
 * every pixel given (the lightest and the darkest of the place), then `SCENE_SHADE_SPARE` more; 0
 * where the ink reads with no shade.
 */
export function sceneShadeOf(ink: string, over: string, pixels: readonly string[]): number {
  let least = 0;
  while (
    least < 100 &&
    pixels.some((pixel) => bookContrast(ink, bookMixOf(over, pixel, least / 100)) < BOOK_SMALL_MIN)
  ) {
    least += 1;
  }
  return least === 0 ? 0 : Math.min(100, least + SCENE_SHADE_SPARE);
}

/** A rectangle of a canvas in shares of it, 0 to 1. */
export type SceneArea = { x: number; y: number; w: number; h: number };

const holds = ({ x, y, w, h }: SceneArea, px: number, py: number): boolean =>
  px >= x && px < x + w && py >= y && py < y + h;

const LINEAR = Float64Array.from({ length: 256 }, (_, v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

/**
 * The lightest and the darkest pixel of an area of a painted scene, less its holes. Every pixel
 * counts. Null when the area holds none.
 */
export function sceneExtremesOf(
  rgba: Uint8ClampedArray,
  image: Size,
  area: SceneArea,
  holes: readonly SceneArea[] = [],
): { lightest: string; darkest: string } | null {
  if (rgba.length !== image.w * image.h * 4) {
    throw new RangeError("scene-ink: the picture is not of the size given");
  }
  const hexAt = (i: number): string =>
    `#${[0, 1, 2].map((c) => (rgba[i + c] ?? 0).toString(16).padStart(2, "0")).join("")}`;
  let low = { light: Infinity, at: -1 };
  let high = { light: -Infinity, at: -1 };
  for (let y = 0; y < image.h; y += 1) {
    const py = (y + 0.5) / image.h;
    for (let x = 0; x < image.w; x += 1) {
      const px = (x + 0.5) / image.w;
      if (!holds(area, px, py) || holes.some((hole) => holds(hole, px, py))) continue;
      const i = (y * image.w + x) * 4;
      // The relative luminance without a string for each pixel: there are a million of them.
      // A byte always has its entry in the table.
      const light =
        0.2126 * (LINEAR[rgba[i] ?? 0] as number) +
        0.7152 * (LINEAR[rgba[i + 1] ?? 0] as number) +
        0.0722 * (LINEAR[rgba[i + 2] ?? 0] as number);
      if (light < low.light) low = { light, at: i };
      if (light > high.light) high = { light, at: i };
    }
  }
  return low.at < 0 ? null : { darkest: hexAt(low.at), lightest: hexAt(high.at) };
}

export type ScenePlaceId =
  | "posterFace"
  | "panelFace"
  | "signFace"
  | "badgeFace"
  | "phonesBackdrop"
  | "cardTop"
  | "cardFoot"
  | "panelFoot"
  | "posterFoot";

export type ScenePlacePage = "phones" | "poster" | "panel" | "cardSign" | "badge";

/**
 * A place of words on a picture. A face is measured with `faceShades`; an area with
 * `sceneExtremesOf`, and its shade is whole from the edge to `from` and gone at `gone` (shares of
 * the canvas's height; both null where it covers all).
 */
export type ScenePlace = {
  id: ScenePlaceId;
  page: ScenePlacePage;
  scene: BlankSceneId;
  ink: string;
  over: string;
} & (
  | { kind: "face" }
  | {
      kind: "area";
      area: SceneArea;
      holes: SceneArea[];
      from: number | null;
      gone: number | null;
    }
);

/** The page's window on the wide canvas, 1280 by 853.33, in shares of it. */
const WIDE_WINDOW: SceneArea = { x: 0, y: 26.67 / 853.33, w: 1, h: 800 / 853.33 };
/** The two phones on that canvas: no word lies on them. */
const PHONE_BODIES: SceneArea[] = [
  { x: 283.3 / 1280, y: 140 / 853.33, w: 287.5 / 1280, h: 570 / 853.33 },
  { x: 710 / 1280, y: 140 / 853.33, w: 288.3 / 1280, h: 570 / 853.33 },
];

/** The card's window on its square canvas: closer under a dark ink, past the black pencil. */
export const SCENE_CARD_WINDOW = {
  light: [80, 0, 640, 800],
  dark: [110.5, 0, 527.8, 659.8],
} as const;

/** The places of words of every page, with the ink each takes. */
export function scenePlacesOf(theme: BookTheme): ScenePlace[] {
  const colours = sceneColoursOf(theme);
  const inked = (ink: string) => ({ ink, over: sceneShadeOverOf(theme, ink) });
  const face = (id: ScenePlaceId, page: ScenePlacePage, scene: BlankSceneId): ScenePlace => ({
    id,
    page,
    scene,
    kind: "face",
    ...inked(colours.thing.ink),
  });
  const desk = inked(colours.desk.ink);
  const book = inked(theme.onDark);
  const dark = !isLight(colours.desk.ink);
  const [x, y, w, h] = SCENE_CARD_WINDOW[dark ? "dark" : "light"].map((n) => n / 800) as [
    number,
    number,
    number,
    number,
  ];
  const foot = dark ? { from: 0.73, gone: 0.63 } : { from: 0.84, gone: 0.74 };
  const floor = (
    id: ScenePlaceId,
    page: "panel" | "poster",
    from: number,
    gone: number,
  ): ScenePlace => ({
    id,
    page,
    scene: `scene-${page}`,
    kind: "area",
    area: { ...WIDE_WINDOW, y: from, h: WIDE_WINDOW.y + WIDE_WINDOW.h - from },
    holes: [],
    from,
    gone,
    ...book,
  });
  return [
    face("posterFace", "poster", "scene-poster"),
    face("panelFace", "panel", "scene-panel"),
    face("signFace", "cardSign", "scene-sign"),
    face("badgeFace", "badge", "scene-badge"),
    {
      id: "phonesBackdrop",
      page: "phones",
      scene: "scene-two-phones",
      kind: "area",
      area: WIDE_WINDOW,
      holes: PHONE_BODIES,
      from: null,
      gone: null,
      ...desk,
    },
    {
      id: "cardTop",
      page: "cardSign",
      scene: "scene-card",
      kind: "area",
      area: { x, y, w, h: 0.24 - y },
      holes: [],
      from: 0.24,
      gone: 0.44,
      ...desk,
    },
    {
      id: "cardFoot",
      page: "cardSign",
      scene: "scene-card",
      kind: "area",
      area: { x, y: foot.from, w, h: y + h - foot.from },
      holes: [],
      ...foot,
      ...desk,
    },
    floor("panelFoot", "panel", 0.859, 0.852),
    floor("posterFoot", "poster", 0.906, 0.88),
  ];
}
