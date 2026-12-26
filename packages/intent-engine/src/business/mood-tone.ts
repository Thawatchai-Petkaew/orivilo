/**
 * `mood-tone-1` (ORV-370 tech notes section 10): a mood picture turned to one tone of the brand's
 * colour, so words can stand on it. Each pixel stands between a dark and a light end by its own
 * light, and the ink reads 4.5 to 1 on both ends, so on every pixel. Pure: bytes in, bytes out.
 */

import { hexSchema } from "../color-audit";
import { linearChannel } from "../measures/colour";
import { OWN_INKS } from "./expression";

const BLACK = "#000000";
const WHITE = "#FFFFFF";
/** The ink is the first of these that reads on the brand's colour, as in the Brand Book. */
export const MOOD_INKS = [OWN_INKS.light, OWN_INKS.dark, BLACK] as const;
const INK_FLOOR = 4.5;
/** How far the far end goes from the brand's colour. */
const FAR = 0.78;
/** The two ends stand at least this far apart, while the ink still reads. */
const APART = 3;

export type MoodTone = { ink: string; dark: string; light: string };

type Rgb = [number, number, number];
const rgbOf = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const hexOf = (rgb: number[]) =>
  `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
const mix = (from: string, to: string, share: number) => {
  const target = rgbOf(to);
  return hexOf(rgbOf(from).map((v, i) => Math.round(v + ((target[i] ?? v) - v) * share)));
};
const luminance = (hex: string) => {
  const [r, g, b] = rgbOf(hex);
  return 0.2126 * linearChannel(r) + 0.7152 * linearChannel(g) + 0.0722 * linearChannel(b);
};
/** The WCAG ratio, not rounded: 4.4996 does not read 4.5. */
const reads = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/** `null` is a brand with no colour yet: the dark ink's colour, which gives a grey picture. */
export function moodToneOf(hex: string | null): MoodTone {
  const brand = hexSchema.parse(hex ?? OWN_INKS.dark);
  const ink = MOOD_INKS.find((candidate) => reads(candidate, brand) >= INK_FLOOR) ?? BLACK;
  // A white ink reads on dark ends, so the far end goes to black; a dark ink's goes to white.
  const toward = ink === WHITE ? BLACK : WHITE;
  const back = ink === WHITE ? WHITE : BLACK;
  const far = mix(brand, toward, FAR);
  let near = brand;
  for (let step = 1; step <= 100 && reads(far, near) < APART; step++) {
    const next = mix(brand, back, step / 100);
    if (reads(ink, next) < INK_FLOOR) break;
    near = next;
  }
  return ink === WHITE ? { ink, dark: far, light: near } : { ink, dark: near, light: far };
}

/** A new array: every pixel between `dark` and `light` by its own light; alpha stays. */
export function paintOneTone(rgba: Uint8ClampedArray, tone: MoodTone): Uint8ClampedArray {
  const dark = rgbOf(tone.dark);
  const light = rgbOf(tone.light);
  const out = new Uint8ClampedArray(rgba);
  for (let at = 0; at + 3 < out.length; at += 4) {
    const [r = 0, g = 0, b = 0] = rgba.subarray(at, at + 3);
    const share = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    dark.forEach((end, c) => {
      out[at + c] = Math.round(end + ((light[c] ?? end) - end) * share);
    });
  }
  return out;
}
