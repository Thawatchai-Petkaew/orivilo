import type { LogoKit, LogoPiece } from "@orivilo/intent-engine";
import { describe, expect, it } from "vitest";
import type { MeasuredKit } from "./brand-book-art";
import { logoArtIn, pictureOfArt } from "./in-use-art";

// ORV-371 design section 4: which arrangement of the logo stands on a thing.

const piece = (path: string, x: number, y: number, width: number, height: number): LogoPiece =>
  ({ path, box: { x, y, width, height } }) as LogoPiece;
const SYMBOL = piece("M1", 300, 100, 400, 400);
const NAME = piece("M2", 100, 600, 800, 200);

/** Drawn as a symbol over its name, 800 by 700; the lockup sets them side by side, 1200 by 300. */
const kit = (nameScale = 1): MeasuredKit =>
  ({
    status: "split",
    whole: piece("M0", 100, 100, 800, 700),
    symbol: SYMBOL,
    name: NAME,
    letters: { height: 100 },
    lockup: {
      layout: "beside",
      width: 1200,
      height: 300,
      symbol: { x: 0, y: 0, scale: 0.75 },
      name: { x: 400, y: 50, scale: nameScale },
    },
  }) as unknown as Extract<LogoKit, { status: "split" }>;

describe("the logo in a box", () => {
  it("stands as it was drawn where that is nearly as large", () => {
    const { art, reads } = logoArtIn(kit(), SYMBOL, 800, 700);
    expect(art).toEqual({ box: kit().whole.box, parts: [{ path: "M0" }] });
    expect(reads).toBe(true);
  });

  it("takes the other arrangement from where its letters stand a quarter larger", () => {
    // In 1200 by 300 the drawn letters stand 42.86 high; a quarter more is 53.57.
    const parts = (scale: number) => logoArtIn(kit(scale), SYMBOL, 1200, 300).art.parts.length;
    expect(parts(0.535)).toBe(1);
    expect(parts(0.536)).toBe(2);
  });

  it("puts both pieces in their places in the other arrangement", () => {
    const { art, reads } = logoArtIn(kit(), SYMBOL, 1200, 300);
    expect(reads).toBe(true);
    expect(art.box).toEqual({ x: 0, y: 0, width: 1200, height: 300 });
    expect(art.parts).toEqual([
      { path: "M1", transform: "translate(-225 -75) scale(0.75)" },
      { path: "M2", transform: "translate(300 -550) scale(1)" },
    ]);
  });

  it("counts the letters of the arrangement it took", () => {
    // Drawn 8.6 high, in the other arrangement 20.
    const { art, reads } = logoArtIn(kit(), SYMBOL, 240, 60);
    expect([art.parts.length, reads]).toEqual([2, true]);
  });

  it("is the symbol alone where the letters would stand under 10 units of the page", () => {
    // Drawn at a tenth, the letters are 10 high.
    expect(logoArtIn(kit(), SYMBOL, 80, 70).reads).toBe(true);
    const small = logoArtIn(kit(), SYMBOL, 80, 70, 0.99);
    expect(small).toEqual({ reads: false, art: { box: SYMBOL.box, parts: [{ path: "M1" }] } });
  });

  it("stays whole at any size with no symbol, no letters or no cut", () => {
    const whole = { art: { box: kit().whole.box, parts: [{ path: "M0" }] }, reads: true };
    expect(logoArtIn(kit(), null, 8, 7)).toEqual(whole);
    expect(logoArtIn({ ...kit(), letters: null } as unknown as MeasuredKit, SYMBOL, 8, 7)).toEqual(
      whole,
    );
    const uncut = { ...kit(), status: "whole" } as unknown as MeasuredKit;
    expect(logoArtIn(uncut, SYMBOL, 8, 7)).toEqual(whole);
  });
});

describe("the picture of a logo", () => {
  it("is an SVG of the box, in one ink, with every path in its place", () => {
    const art = logoArtIn(kit(), SYMBOL, 1200, 300).art;
    const svg = decodeURIComponent(pictureOfArt(art, "#FFFFFF").split(",").slice(1).join(","));
    expect(svg).toContain('viewBox="0 0 1200 300" width="1200" height="300" fill="#FFFFFF"');
    expect(svg.match(/<path /g)).toHaveLength(2);
    expect(svg).toContain('d="M2" transform="translate(300 -550) scale(1)"');
    expect(pictureOfArt(art, "#FFFFFF")).toMatch(/^data:image\/svg\+xml;charset=utf-8,%3Csvg/);
  });
});
