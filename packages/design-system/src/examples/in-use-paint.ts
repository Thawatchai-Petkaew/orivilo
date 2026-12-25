import {
  faceShades,
  repaintScene,
  SCENE_BY_ID,
  sceneExtremesOf,
  sceneShadeOf,
  type BlankSceneId,
  type ScenePlace,
  type ScenePlaceId,
} from "@orivilo/intent-engine";

/**
 * One blank scene in the colour of a brand, and the shade each place of words on it needs
 * (ORV-371 design section 3, `scene-ink-1`). Pure: bytes in, bytes out, so the worker that runs it
 * and the test that proves it read the same code.
 */
export type SceneAsk = {
  /** The address of the blank scene. */
  src: string;
  scene: BlankSceneId;
  /** The colour its violet takes. */
  hex: string;
  /** The places of words on it, with the ink that must read there. */
  places: ScenePlace[];
};

/** The share of the shade of each place, in hundredths. */
export type SceneShades = Partial<Record<ScenePlaceId, number>>;

export function paintScene(
  rgba: Uint8ClampedArray,
  image: { w: number; h: number },
  { scene, hex, places }: Pick<SceneAsk, "scene" | "hex" | "places">,
): { rgba: Uint8ClampedArray<ArrayBuffer>; shades: SceneShades } {
  const painted = repaintScene(rgba, hex);
  const record = SCENE_BY_ID[scene];
  const measured = (place: ScenePlace) => {
    if (place.kind === "area") return sceneExtremesOf(painted, image, place.area, place.holes);
    return "quad" in record ? faceShades(rgba, image, record.quad, hex) : null;
  };
  const shades = Object.fromEntries(
    places.map((place) => {
      const found = measured(place);
      const pixels = found === null ? [] : [found.lightest, found.darkest];
      return [place.id, sceneShadeOf(place.ink, place.over, pixels)];
    }),
  );
  return { rgba: painted, shades };
}
