import { describe, expect, it } from "vitest";
import {
  coverCrop,
  homography,
  phoneView,
  placeOnQuad,
  quadInTile,
  type Pt,
  type Quad,
} from "./scene-place";

const apply = (h: readonly number[], [x, y]: Pt): Pt => {
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, k = 0, one = 0] = h;
  const w = g * x + k * y + one;
  return [(a * x + b * y + c) / w, (d * x + e * y + f) / w];
};
const near = (a: Pt, b: Pt) => {
  expect(a[0]).toBeCloseTo(b[0], 6);
  expect(a[1]).toBeCloseTo(b[1], 6);
};

const trapezoid: Quad = [
  [20, 0],
  [80, 0],
  [100, 100],
  [0, 100],
];

describe("scene placement", () => {
  it("covers a tile with the larger scale, centred", () => {
    expect(coverCrop({ w: 200, h: 100 }, { w: 100, h: 100 })).toEqual({ s: 2, dx: 0, dy: -50 });
    expect(coverCrop({ w: 100, h: 200 }, { w: 100, h: 100 })).toEqual({ s: 2, dx: -50, dy: 0 });
  });

  it("takes a quad in percent of the image to px of the tile", () => {
    expect(quadInTile(trapezoid, { w: 100, h: 100 }, { w: 200, h: 100 })).toEqual([
      [-10, 0],
      [110, 0],
      [150, 100],
      [-50, 100],
    ]);
  });

  it("maps the face's corners onto the quad's corners", () => {
    const h = homography({ w: 300, h: 100 }, trapezoid);
    const corners: Pt[] = [
      [0, 0],
      [300, 0],
      [300, 100],
      [0, 100],
    ];
    corners.forEach((p, i) => near(apply(h, p), trapezoid[i] as Pt));
    near(apply(h, [150, 50]), [50, 37.5]);
  });

  it("gives the CSS matrix of the same mapping", () => {
    const css = placeOnQuad(trapezoid, { w: 100, h: 100 }, { w: 100, h: 100 }, { w: 100, h: 100 });
    const m = css.slice("matrix3d(".length, -1).split(",").map(Number);
    expect(m).toHaveLength(16);
    const [a, d, , g, b, e, , h, , , , , c, f] = m as number[];
    near(apply([a, b, c, d, e, f, g, h, 1] as number[], [100, 100]), [100, 100]);
  });

  it("places a phone's display by one scale and one translate", () => {
    const device = {
      body: { x: 10, y: 10, w: 80, h: 180 },
      screen: { x: 12, y: 12, w: 78, h: 176 },
      radius: 10,
      island: { x: 40, y: 14, w: 20, h: 4 },
    };
    const view = phoneView({ w: 200, h: 400 }, { w: 100, h: 200 }, device, "whole");
    expect(view.screen).toEqual({ x: 24, y: 24, w: 156, h: 352 });
    expect(view.radius).toBe(20);
    expect(view.k).toBeCloseTo(0.4, 9);
    expect(view.design.w).toBe(390);
    const inset = phoneView({ w: 100, h: 100 }, { w: 100, h: 200 }, device, { inset: 0.1 });
    expect(inset.s).toBe(1);
    expect(inset.picture).toEqual({ x: 0, y: 0, w: 100, h: 200 });
    const centred = phoneView({ w: 100, h: 90 }, { w: 100, h: 200 }, device, { centre: 1 });
    expect(centred.s).toBe(0.5);
    expect(centred.picture).toEqual({ x: 25, y: -5, w: 50, h: 100 });
  });
});
