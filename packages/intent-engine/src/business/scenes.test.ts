import { describe, expect, it } from "vitest";
import { homography, quadInTile, type Pt } from "./scene-place";
import { SCENE_BY_ID, SCENES } from "./scenes";

const apply = (h: readonly number[], [x, y]: Pt): Pt => {
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, k = 0, one = 0] = h;
  const w = g * x + k * y + one;
  return [(a * x + b * y + c) / w, (d * x + e * y + f) / w];
};
/** Inside a convex quad given clockwise on screen: on the right of every edge. */
const inside = (quad: readonly Pt[], [x, y]: Pt): boolean =>
  quad.every(([ax, ay], i) => {
    const [bx, by] = quad[(i + 1) % quad.length] as Pt;
    return (bx - ax) * (y - ay) - (by - ay) * (x - ax) > 0;
  });

describe("the six scenes", () => {
  it("are one record each, in the order of their pages", () => {
    expect(SCENES.map((s) => [s.id, s.page])).toEqual([
      ["scene-two-phones", 41],
      ["scene-poster", 43],
      ["scene-panel", 44],
      ["scene-card", 46],
      ["scene-sign", 46],
      ["scene-badge", 48],
    ]);
    for (const scene of SCENES) expect(SCENE_BY_ID[scene.id]).toBe(scene);
  });

  it("give the two phones two displays, every other scene four corners, and the badge its clip", () => {
    expect(SCENES.filter((s) => "devices" in s).map((s) => s.id)).toEqual(["scene-two-phones"]);
    expect(SCENES.filter((s) => "quad" in s).map((s) => s.id)).toEqual(
      SCENES.slice(1).map((s) => s.id),
    );
    expect(SCENES.filter((s) => "clip" in s).map((s) => s.id)).toEqual(["scene-badge"]);
  });

  it("keep every corner of a logo laid on a face inside that face", () => {
    const face = { w: 400, h: 300 };
    for (const scene of SCENES) {
      if (!("quad" in scene)) continue;
      const corners = quadInTile(scene.quad, scene.size, scene.size);
      for (const [x, y] of corners) {
        expect(x > 0 && x < scene.size.w && y > 0 && y < scene.size.h, scene.id).toBe(true);
      }
      const h = homography(face, corners);
      // A logo's box, a little inside the face's edges, clockwise from its top start.
      for (const p of [
        [4, 4],
        [396, 4],
        [396, 296],
        [4, 296],
      ] as const) {
        expect(inside(corners, apply(h, p)), `${scene.id} ${p}`).toBe(true);
      }
    }
  });

  it("keep each phone's display inside its picture", () => {
    for (const { screen } of SCENE_BY_ID["scene-two-phones"].devices) {
      const { w, h } = SCENE_BY_ID["scene-two-phones"].size;
      expect(screen.x + screen.w).toBeLessThan(w);
      expect(screen.y + screen.h).toBeLessThan(h);
    }
  });
});
