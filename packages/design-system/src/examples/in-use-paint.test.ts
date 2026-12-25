import type { ScenePlace } from "@orivilo/intent-engine";
import { describe, expect, it } from "vitest";
import { paintScene } from "./in-use-paint";

// ORV-371 design section 3, `scene-ink-1`: the painting and the shade each place of words needs.

const VIOLET = [130, 32, 201];
const image = { w: 100, h: 100 };
/** A field of the blank scene's violet, with one patch of another colour. */
function scene(patch?: { x: number; y: number; size: number; rgb: number[] }) {
  const rgba = new Uint8ClampedArray(image.w * image.h * 4);
  for (let y = 0; y < image.h; y += 1) {
    for (let x = 0; x < image.w; x += 1) {
      const inside =
        patch !== undefined &&
        x >= patch.x &&
        x < patch.x + patch.size &&
        y >= patch.y &&
        y < patch.y + patch.size;
      rgba.set([...(inside ? patch.rgb : VIOLET), 255], (y * image.w + x) * 4);
    }
  }
  return rgba;
}
const area = (over: Partial<Extract<ScenePlace, { kind: "area" }>> = {}): ScenePlace => ({
  id: "phonesBackdrop",
  page: "phones",
  scene: "scene-two-phones",
  ink: "#FFFFFF",
  over: "#0A0806",
  kind: "area",
  area: { x: 0, y: 0, w: 1, h: 1 },
  holes: [],
  from: null,
  gone: null,
  ...over,
});
const paint = (
  rgba: Uint8ClampedArray,
  hex: string,
  places: ScenePlace[],
  id: "scene-two-phones" | "scene-poster" | "scene-badge" = "scene-two-phones",
) => paintScene(rgba, image, { scene: id, hex, places });

describe("paintScene", () => {
  it("paints the violet in the colour and leaves the picture it was given", () => {
    const blank = scene();
    const { rgba } = paint(blank, "#1C2B4B", []);
    expect([...blank.slice(0, 3)]).toEqual(VIOLET);
    [0x1c, 0x2b, 0x4b].forEach((channel, i) => {
      expect(Math.abs((rgba[i] ?? 0) - channel)).toBeLessThan(8);
    });
  });

  it("needs no shade where the ink reads, and one where a light spot takes it away", () => {
    const place = area();
    expect(paint(scene(), "#1C2B4B", [place]).shades).toEqual({ phonesBackdrop: 0 });
    const lit = scene({ x: 40, y: 40, size: 4, rgb: [230, 230, 230] });
    expect(paint(lit, "#1C2B4B", [place]).shades.phonesBackdrop).toBeGreaterThan(30);
  });

  it("measures the painted scene and not the blank one", () => {
    // White reads on the violet and not on this pale green.
    expect(paint(scene(), "#9FB8A5", [area()]).shades.phonesBackdrop).toBeGreaterThan(0);
  });

  it("does not count what lies in a hole or outside the place", () => {
    const lit = scene({ x: 40, y: 40, size: 4, rgb: [230, 230, 230] });
    const holes = [{ x: 0.35, y: 0.35, w: 0.15, h: 0.15 }];
    expect(paint(lit, "#1C2B4B", [area({ holes })]).shades.phonesBackdrop).toBe(0);
    const top = { x: 0, y: 0, w: 1, h: 0.3 };
    expect(paint(lit, "#1C2B4B", [area({ area: top })]).shades.phonesBackdrop).toBe(0);
  });

  it("measures a face on the thing itself", () => {
    const face: ScenePlace = {
      id: "posterFace",
      page: "poster",
      scene: "scene-poster",
      kind: "face",
      ink: "#FFFFFF",
      over: "#0A0806",
    };
    const pale = paint(scene(), "#9FB8A5", [face], "scene-poster").shades.posterFace ?? 0;
    expect(pale).toBeGreaterThan(0);
    expect(paint(scene(), "#1C2B4B", [face], "scene-poster").shades.posterFace).toBe(0);
  });
});
