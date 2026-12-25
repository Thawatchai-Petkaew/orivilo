import { describe, expect, it } from "vitest";
import { contrastRatio } from "../measures/page";
import { faceShades, repaintScene, SCENE_VIOLET } from "./scene-paint";
import type { Quad } from "./scene-place";

/** A flat violet face lands on the brand's colour to within this many levels of each channel. */
const FLAT_BOUND = 1;

const COLOURS = [
  "#5A7D61", // tea green
  "#FF6A00", // vivid orange
  "#BFDDF0", // pale blue
  "#FFF6CC", // near-white yellow
  "#1B2A4A", // navy
  "#E53935", // mid red
  "#000000",
  "#FFFFFF",
] as const;

/** What the scenes hold that is not violet: greys, the strap, skin, the station's yellow floor line. */
const KEPT = ["#141414", "#3A3A3A", "#C68863", "#8D5A3B", "#E5B800", "#2F6B45"] as const;

const bytes = (hex: string): [number, number, number] => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];
const picture = (...hexes: string[]) =>
  new Uint8ClampedArray(hexes.flatMap((h) => [...bytes(h), 255]));
const hexAt = (rgba: Uint8ClampedArray, i: number) =>
  `#${[0, 1, 2].map((c) => (rgba[i * 4 + c] ?? 0).toString(16).padStart(2, "0")).join("")}`;
const apart = (a: string, b: string) =>
  Math.max(...bytes(a).map((v, i) => Math.abs(v - (bytes(b)[i] ?? 0))));
const painted = (from: string, to: string) => hexAt(repaintScene(picture(from), to), 0);
/** Higher is lighter. */
const light = (hex: string) => contrastRatio(hex.slice(1), "000000");

const toLinear = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const toByte = (c: number) =>
  Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.min(c, 1) ** (1 / 2.4) - 0.055));
/** The scene's violet under `k` times its light, with a share of white light added: shadow and glow. */
const lit = (k: number, white = 0) =>
  `#${bytes(SCENE_VIOLET)
    .map((v) => toByte(Math.min(toLinear(v) * k, 1) * (1 - white) + white))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;

describe("repaintScene", () => {
  it.each(COLOURS)("lands a flat violet field on %s", (colour) => {
    const out = repaintScene(picture(SCENE_VIOLET, SCENE_VIOLET), colour);
    expect(apart(hexAt(out, 0), colour)).toBeLessThanOrEqual(FLAT_BOUND);
    expect(apart(hexAt(out, 1), colour)).toBeLessThanOrEqual(FLAT_BOUND);
  });

  it.each(COLOURS)("moves no grey, strap, skin or floor line pixel for %s", (colour) => {
    const greys = Array.from({ length: 256 }, (_, v) => {
      const h = v.toString(16).padStart(2, "0");
      return `#${h}${h}${h}`;
    });
    const rgba = picture(...greys, ...KEPT);
    expect(repaintScene(rgba, colour)).toEqual(rgba);
  });

  it.each(COLOURS)("barely moves the near-black wall, which leans violet, for %s", (colour) => {
    expect(apart(painted("#16151d", colour), "#16151d")).toBeLessThanOrEqual(4);
  });

  it.each(COLOURS)("keeps the order of shadow, face and glow on %s", (colour) => {
    const ramp = [lit(0.15), lit(0.4), lit(0.7), lit(1), lit(1.3), lit(1, 0.2), lit(1, 0.5)];
    const [a, b, c, face, over, glow, strong] = ramp.map((h) => light(painted(h, colour))) as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    expect(b).toBeGreaterThanOrEqual(a);
    expect(c).toBeGreaterThanOrEqual(b);
    expect(face).toBeGreaterThanOrEqual(c);
    expect(over).toBeGreaterThanOrEqual(face);
    expect(glow).toBeGreaterThanOrEqual(face);
    expect(strong).toBeGreaterThanOrEqual(glow);
    // Black has nothing darker, and white nothing lighter: every other side is still seen.
    // Black has nothing darker than itself, and white nothing lighter.
    if (colour !== "#000000") expect(face).toBeGreaterThan(c);
    if (!["#000000", "#FFFFFF", "#FFF6CC"].includes(colour)) expect(over).toBeGreaterThan(face);
  });

  it("keeps a glow on a black face", () => {
    expect(light(painted(lit(1, 0.2), "#000000"))).toBeGreaterThan(
      light(painted(lit(1), "#000000")),
    );
  });

  it("moves a violet lit a little differently from the flat one by about as much", () => {
    expect(apart(painted("#7826c2", "#5A7D61"), "#5a7d61")).toBeLessThanOrEqual(6);
  });

  it.each(COLOURS)("leaves no step where a greyed violet grows lighter, for %s", (colour) => {
    // The blend on a white card's edge: one level more light in, and the colour out moves a little.
    const ramp = Array.from({ length: 120 }, (_, i) =>
      [0, -15, 20].map((d) => (90 + i + d).toString(16).padStart(2, "0")).join(""),
    ).map((h) => painted(`#${h}`, colour));
    ramp.slice(1).forEach((hex, i) => expect(apart(hex, ramp[i] as string)).toBeLessThanOrEqual(8));
  });

  it("keeps the input and the alpha", () => {
    const rgba = new Uint8ClampedArray([...bytes(SCENE_VIOLET), 128]);
    const out = repaintScene(rgba, "#FF6A00");
    expect(out[3]).toBe(128);
    expect([...rgba]).toEqual([...bytes(SCENE_VIOLET), 128]);
  });

  it.each(["", "#fff", "5A7D61", "#5A7D6G", "#5A7D6100"])("refuses the colour %j", (hex) => {
    expect(() => repaintScene(picture(SCENE_VIOLET), hex)).toThrow(RangeError);
  });
});

describe("faceShades", () => {
  const image = { w: 20, h: 20 };
  const whole: Quad = [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
  ];
  /** A 20 x 20 picture, violet but for what `at` says. */
  const field = (at: (x: number, y: number) => string | null) =>
    picture(
      ...Array.from({ length: 400 }, (_, i) => at(i % 20, Math.floor(i / 20)) ?? SCENE_VIOLET),
    );

  it("gives the lightest and the darkest colour of the repainted face", () => {
    const rgba = field((_, y) => (y < 4 ? lit(0.5) : y > 15 ? lit(1, 0.15) : null));
    const shades = faceShades(rgba, image, whole, "#5A7D61");
    expect(shades).toEqual({
      lightest: painted(lit(1, 0.15), "#5A7D61"),
      darkest: painted(lit(0.5), "#5A7D61"),
    });
  });

  it("leaves out what is not violet on the face, and a stray pixel", () => {
    const rgba = field((x, y) =>
      y === 0 && x < 10
        ? "#000000"
        : y === 1 && x < 10
          ? "#ffffff"
          : x + y === 24 && x === 12
            ? lit(0.2)
            : null,
    );
    expect(faceShades(rgba, image, whole, "#FF6A00")).toEqual({
      lightest: "#ff6a00",
      darkest: "#ff6a00",
    });
  });

  it("reads only inside the face's four corners", () => {
    const diamond: Quad = [
      [50, 10],
      [90, 50],
      [50, 90],
      [10, 50],
    ];
    const rgba = field((x, y) => (Math.abs(x - 9.5) + Math.abs(y - 9.5) <= 8 ? null : lit(0.3)));
    expect(faceShades(rgba, image, diamond, "#1B2A4A")).toEqual({
      lightest: "#1b2a4a",
      darkest: "#1b2a4a",
    });
  });

  it("stops short of the rim, where a frame's shadow falls inside the measured corners", () => {
    const size = { w: 100, h: 100 };
    const rgba = picture(
      ...Array.from({ length: 10_000 }, (_, i) => {
        const [x, y] = [i % 100, Math.floor(i / 100)];
        return x === 0 || y === 0 || x === 99 || y === 99 ? lit(0.2) : SCENE_VIOLET;
      }),
    );
    expect(faceShades(rgba, size, whole, "#FF6A00")).toEqual({
      lightest: "#ff6a00",
      darkest: "#ff6a00",
    });
  });

  it("gives nothing for a face with no violet, such as the white card", () => {
    expect(
      faceShades(
        field(() => "#ffffff"),
        image,
        whole,
        "#FF6A00",
      ),
    ).toBeNull();
  });

  it("gives nothing for a white face with the violet only along its edge, where the two blend", () => {
    const rgba = field((x, y) => (x > 0 && x < 19 && y > 0 && y < 19 ? "#ffffff" : null));
    expect(faceShades(rgba, image, whole, "#FF6A00")).toBeNull();
  });

  it("refuses a picture that is not of the size it is said to be", () => {
    expect(() => faceShades(picture(SCENE_VIOLET), image, whole, "#FF6A00")).toThrow(RangeError);
  });
});
