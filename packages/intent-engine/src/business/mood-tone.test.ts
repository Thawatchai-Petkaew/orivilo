import { describe, expect, it } from "vitest";
import { linearChannel } from "../measures/colour";
import { MOOD_INKS, moodToneOf, paintOneTone, type MoodTone } from "./mood-tone";

// `mood-tone-1` (ORV-370 tech notes section 10): two ends in the brand's colour, and every pixel
// between them by its own light, so the ink reads 4.5 to 1 on any picture.

const hexOf = (rgb: number[]) =>
  `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) =>
    linearChannel(parseInt(hex.slice(i, i + 2), 16)),
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** The WCAG ratio, not rounded. */
const ratio = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
/** A grid of 5,832 colours, sized for a loaded runner under the parallel suite. */
const HEAVY_TIMEOUT = 60_000;
const STEPS = Array.from({ length: 18 }, (_, i) => i * 15);
const GRID = STEPS.flatMap((r) => STEPS.flatMap((g) => STEPS.map((b) => hexOf([r, g, b]))));

/** Black, white, greys and full colours, each with an alpha of its own. */
const PIXELS = [
  [0, 0, 0],
  [255, 255, 255],
  [64, 64, 64],
  [128, 128, 128],
  [200, 200, 200],
  [255, 0, 0],
  [0, 255, 0],
  [0, 0, 255],
  [255, 255, 0],
  [0, 255, 255],
  [255, 0, 255],
];
const PICTURE = new Uint8ClampedArray(PIXELS.flatMap((p, i) => [...p, 255 - i]));
const paintedHexes = (tone: MoodTone) => {
  const out = paintOneTone(PICTURE, tone);
  return PIXELS.map((_, i) => hexOf([...out.subarray(4 * i, 4 * i + 3)]));
};

describe("the two ends", () => {
  it.each([
    ["#5A7D61", { ink: "#FFFFFF", dark: "#141C15", light: "#5A7D61" }],
    ["#BFDDF0", { ink: "#16151D", dark: "#7E929E", light: "#F1F8FC" }],
    ["#1B2A4A", { ink: "#FFFFFF", dark: "#060910", light: "#525D75" }],
  ])("gives %s as written in the tech notes", (hex, tone) => {
    expect(moodToneOf(hex)).toEqual(tone);
  });

  // No colour reads both white and the dark ink at 4.5, so their order shows on the list alone.
  it("tries white, then the dark ink, then black", () => {
    expect(MOOD_INKS).toEqual(["#FFFFFF", "#16151D", "#000000"]);
  });

  it("takes black where neither white nor the dark ink reads 4.5", () => {
    expect(moodToneOf("#777777").ink).toBe("#000000");
  });

  it("makes a grey picture from the dark ink's colour with no colour yet", () => {
    expect(moodToneOf(null)).toEqual(moodToneOf("#16151D"));
    expect(moodToneOf(null).ink).toBe("#FFFFFF");
  });

  it("takes a colour in small letters and refuses anything else", () => {
    expect(moodToneOf("#5a7d61")).toEqual(moodToneOf("#5A7D61"));
    expect(() => moodToneOf("green")).toThrow();
  });

  it(
    "reads 4.5 on both ends over a grid of 5,832 colours, 3 apart but for 181",
    () => {
      expect(GRID).toHaveLength(5832);
      let under3 = 0;
      let least = 21;
      let worstInk = 21;
      for (const hex of GRID) {
        const { ink, dark, light } = moodToneOf(hex);
        worstInk = Math.min(worstInk, ratio(ink, dark), ratio(ink, light));
        const apart = ratio(dark, light);
        if (apart < 3) under3 += 1;
        least = Math.min(least, apart);
      }
      expect(worstInk).toBeGreaterThanOrEqual(4.5);
      expect(under3).toBe(181);
      expect(Math.round(least * 10) / 10).toBe(2.7);
    },
    HEAVY_TIMEOUT,
  );
});

describe("painting a picture", () => {
  it(
    "reads the ink 4.5 on every pixel, whatever the colour",
    () => {
      let worst = 21;
      for (const hex of [...GRID.filter((_, i) => i % 7 === 0), "#FF0000", "#FFFFFF", "#000000"]) {
        const tone = moodToneOf(hex);
        for (const pixel of paintedHexes(tone)) worst = Math.min(worst, ratio(tone.ink, pixel));
      }
      expect(worst).toBeGreaterThanOrEqual(4.5);
    },
    HEAVY_TIMEOUT,
  );

  it("puts black on the dark end, white on the light end and a grey by its own light", () => {
    const tone = { ink: "#FFFFFF", dark: "#000000", light: "#C86432" };
    const painted = paintedHexes(tone);
    expect(painted.slice(0, 2)).toEqual(["#000000", "#C86432"]);
    // 128 of 255 of the way.
    expect(painted[3]).toBe("#643219");
    // Green weighs more than red, and red more than blue: .7152, .2126, .0722.
    expect(painted.slice(5, 8)).toEqual(["#2B150B", "#8F4824", "#0E0704"]);
  });

  it("keeps alpha, gives the same bytes again and does not change its input", () => {
    const before = [...PICTURE];
    const tone = moodToneOf("#5A7D61");
    const out = paintOneTone(PICTURE, tone);
    expect(out).not.toBe(PICTURE);
    expect([...PICTURE]).toEqual(before);
    expect([...paintOneTone(PICTURE, tone)]).toEqual([...out]);
    expect(PIXELS.map((_, i) => out[4 * i + 3])).toEqual(PIXELS.map((_, i) => 255 - i));
  });
});
