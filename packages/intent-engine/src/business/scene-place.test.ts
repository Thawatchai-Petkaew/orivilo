import { describe, expect, it } from "vitest";
import {
  coverCrop,
  homography,
  phoneView,
  placeOnQuad,
  quadInTile,
  SLANT_PERSPECTIVE,
  slantOf,
  type Pt,
  type Quad,
} from "./scene-place";
import { SCENE_BY_ID } from "./scenes";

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

// ORV-371 design section 2: the two slanted faces, test 2 of section 14.
describe("a slanted face", () => {
  const CANVAS = { w: 800, h: 800 };
  const FACES = [
    { face: { w: 413, h: 236 }, scene: SCENE_BY_ID["scene-card"] },
    { face: { w: 540, h: 300 }, scene: SCENE_BY_ID["scene-sign"] },
  ];

  /** What a browser does with the CSS at `width` px for the window of 640 units of the canvas. */
  const drawn = ({ c, f, matrix }: ReturnType<typeof slantOf>, [x, y]: Pt, u: number): Pt => {
    const m = matrix as number[];
    // Column major: the lengths are x and y in px, the matrix holds no length.
    const [px, py] = [x * u, y * u];
    const X = (m[0] as number) * px + (m[4] as number) * py;
    const Y = (m[1] as number) * px + (m[5] as number) * py;
    const Z = (m[2] as number) * px + (m[6] as number) * py;
    const w = 1 - Z / (SLANT_PERSPECTIVE * u);
    return [c * u + X / w, f * u + Y / w];
  };

  it.each([1280, 640, 320])("lands on the four measured corners at %i px", (width) => {
    const u = width / 640;
    for (const { face, scene } of FACES) {
      const slant = slantOf(face, scene.quad, CANVAS);
      const corners: Pt[] = [
        [0, 0],
        [face.w, 0],
        [face.w, face.h],
        [0, face.h],
      ];
      corners.forEach((corner, i) => {
        const [x, y] = drawn(slant, corner, u);
        const [qx, qy] = scene.quad[i] as Pt;
        // Within one unit of the page.
        expect(Math.abs(x - (qx / 100) * CANVAS.w * u)).toBeLessThanOrEqual(u);
        expect(Math.abs(y - (qy / 100) * CANVAS.h * u)).toBeLessThanOrEqual(u);
      });
    }
  });

  it("gives the numbers of the mock", () => {
    const [card, sign] = FACES.map(({ face, scene }) => slantOf(face, scene.quad, CANVAS));
    expect(
      [card?.c, card?.f, sign?.c, sign?.f].map((n) => Math.round((n as number) * 10) / 10),
    ).toEqual([173.6, 317.6, 133.6, 258.4]);
    expect(card?.matrix.map((n) => Math.round(n * 1e5) / 1e5)).toEqual([
      0.94773, -0.14681, 0.09843, 0, 0.19301, 0.96505, 0.00463, 0, 0, 0, 1, 0, 0, 0, 0, 1,
    ]);
    expect(sign?.matrix.map((n) => Math.round(n * 1e5) / 1e5 + 0)).toEqual([
      0.67571, -0.08382, 0.57403, 0, 0, 0.86667, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1,
    ]);
  });
});
