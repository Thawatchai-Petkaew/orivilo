/**
 * Paints a blank scene in a brand's colour (ORV-371). The scenes were made with one flat violet.
 * Only the violet moves, in OKLab with its lightness, so the black phone, the white card, the wall
 * and the light stay as they are. Bytes are RGBA, as `ImageData.data` holds them.
 */
import { contrastRatio } from "../measures/page";
import type { Quad, Size } from "./scene-place";

/** The violet the six scenes were made with. */
export const SCENE_VIOLET = "#7A22C7";

/** A hue this near the violet, in degrees, is painted whole; the weight ends this much further on. */
const HUE_WHOLE = 35;
const HUE_FADE = 20;
/**
 * Up to this chroma a pixel is grey and stays; from the second on it is painted whole. The scenes'
 * near-black walls lean violet, and a ramp from nothing would move them.
 */
const GREY_CHROMA = 0.012;
const HUED_CHROMA = 0.04;
/** A pixel moved at least this much is part of the face's colour, and no edge or faint tint. */
const FACE_PIXEL = 0.25;
/** How far in from each corner the face is read: the rim holds the frame's shadow and the blend. */
const FACE_INSET = 0.03;
/** Under this share of such pixels the face is not a repainted one: the white card's blended edge. */
const FACE_SHARE = 0.5;
/** The share of the face's pixels left out at each end, so one stray pixel decides no ink. */
const TRIM = 0.01;

type Lab = [l: number, a: number, b: number];

const LINEAR = Float64Array.from({ length: 256 }, (_, v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

const toByte = (c: number): number =>
  255 * (c <= 0.0031308 ? 12.92 * Math.max(c, 0) : 1.055 * Math.min(c, 1) ** (1 / 2.4) - 0.055);

const clamp = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));

/** The bytes of a colour to OKLab. */
function oklab(r: number, g: number, b: number): Lab {
  // A byte always has its entry in the table.
  const R = LINEAR[r] as number;
  const G = LINEAR[g] as number;
  const B = LINEAR[b] as number;
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** OKLab to bytes, written at `at`; a colour out of the screen's range is cut to it. */
function writeRgb(out: Uint8ClampedArray, at: number, [L, a, b]: Lab): void {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  out[at] = toByte(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  out[at + 1] = toByte(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  out[at + 2] = toByte(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
}

function hexToLab(hex: string): Lab {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new RangeError(`scene-paint: not a colour: ${hex}`);
  const n = Number.parseInt(hex.slice(1), 16);
  return oklab(n >> 16, (n >> 8) & 255, n & 255);
}

/**
 * The painter of one colour: for the pixel at `i`, how far it moves (0 to 1) and where to. A pixel
 * with nothing of the violet in it gives 0.
 */
function painter(hex: string): (rgba: Uint8ClampedArray, i: number) => [number, Lab | null] {
  const [vL, vA, vB] = hexToLab(SCENE_VIOLET);
  const [tL, tA, tB] = hexToLab(hex);
  const vChroma = Math.hypot(vA, vB);
  const vHue = Math.atan2(vB, vA);
  const lift = Math.max(0, (tL - vL) / (1 - vL));
  return (rgba, i) => {
    const [L, a, b] = oklab(rgba[i] ?? 0, rgba[i + 1] ?? 0, rgba[i + 2] ?? 0);
    const chroma = Math.hypot(a, b);
    let off = Math.abs(Math.atan2(b, a) - vHue) * (180 / Math.PI);
    if (off > 180) off = 360 - off;
    const violet =
      clamp((HUE_WHOLE + HUE_FADE - off) / HUE_FADE, 0, 1) *
      clamp((chroma - GREY_CHROMA) / (HUED_CHROMA - GREY_CHROMA), 0, 1);
    if (violet === 0) return [0, null];
    // How much of the flat violet the pixel holds: 1 on the lit face, less in shadow and in glow. A
    // shaded face so lands at the same share of the colour, and a glow stays that much above it.
    const share = clamp(chroma / vChroma, 0, 1.2);
    // For a colour lighter than the violet, a glow above the flat lightness would fall under the
    // face without this lift. It starts from nothing there, so no step is left across that line.
    const glow = lift * Math.max(0, L - vL);
    const lightness = L + share * (tL - vL + glow);
    return [
      violet * Math.min(share, 1),
      [
        L + violet * (lightness - L),
        a * (1 - violet) + share * tA * violet,
        b * (1 - violet) + share * tB * violet,
      ],
    ];
  };
}

/** A copy of the picture with its violet in `hex`, "#rrggbb". Alpha stays. */
export function repaintScene(rgba: Uint8ClampedArray, hex: string): Uint8ClampedArray<ArrayBuffer> {
  const paint = painter(hex);
  const out = new Uint8ClampedArray(rgba);
  for (let i = 0; i < rgba.length; i += 4) {
    const [, lab] = paint(rgba, i);
    if (lab) writeRgb(out, i, lab);
  }
  return out;
}

/** Whether the point is inside the convex quad whose corners run clockwise on screen. */
const inside = (corners: readonly (readonly [number, number])[], x: number, y: number): boolean =>
  corners.every(([ax, ay], i) => {
    const [bx, by] = corners[(i + 1) % corners.length] as readonly [number, number];
    return (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= 0;
  });

/**
 * The lightest and the darkest colour of a face after repainting, so the ink of a word on it is
 * chosen by measuring. `rgba` is the blank scene, `quad` the face's corners in percent of it. Only
 * the violet of the face counts: the badge's clip and slot do not. Null where the face is mostly
 * not violet, such as the white card.
 */
export function faceShades(
  rgba: Uint8ClampedArray,
  image: Size,
  quad: Quad,
  hex: string,
): { lightest: string; darkest: string } | null {
  if (rgba.length !== image.w * image.h * 4) {
    throw new RangeError("scene-paint: the picture is not of the size given");
  }
  const paint = painter(hex);
  const measured = quad.map(([x, y]) => [(x / 100) * image.w, (y / 100) * image.h] as const);
  const cx = measured.reduce((sum, [x]) => sum + x, 0) / measured.length;
  const cy = measured.reduce((sum, [, y]) => sum + y, 0) / measured.length;
  const kept = 1 - FACE_INSET;
  const corners = measured.map(([x, y]) => [cx + (x - cx) * kept, cy + (y - cy) * kept] as const);
  const xs = corners.map(([x]) => x);
  const ys = corners.map(([, y]) => y);
  const found: string[] = [];
  const pixel = new Uint8ClampedArray(3);
  let area = 0;
  for (
    let y = Math.floor(Math.min(...ys));
    y < Math.min(Math.ceil(Math.max(...ys)), image.h);
    y++
  ) {
    for (
      let x = Math.floor(Math.min(...xs));
      x < Math.min(Math.ceil(Math.max(...xs)), image.w);
      x++
    ) {
      if (!inside(corners, x + 0.5, y + 0.5)) continue;
      area++;
      const [moved, lab] = paint(rgba, (y * image.w + x) * 4);
      if (!lab || moved < FACE_PIXEL) continue;
      writeRgb(pixel, 0, lab);
      found.push(`#${Array.from(pixel, (v) => v.toString(16).padStart(2, "0")).join("")}`);
    }
  }
  if (found.length <= area * FACE_SHARE) return null;
  const sorted = found
    .map((colour) => ({ colour, light: contrastRatio(colour.slice(1), "000000") }))
    .sort((a, b) => a.light - b.light);
  const skip = Math.floor(sorted.length * TRIM);
  return {
    darkest: (sorted[skip] as { colour: string }).colour,
    lightest: (sorted[sorted.length - 1 - skip] as { colour: string }).colour,
  };
}
