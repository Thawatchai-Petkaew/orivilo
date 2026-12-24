/**
 * The six blank scenes of the product's in-use pages (ORV-371): our own pictures, each with its
 * prompt, tool, date and terms on record in the prototype's `IMAGES`, which reads these numbers.
 * The corners and the displays were measured on the made pictures. The files are the next PR's.
 */
import type { Device, Quad, Size } from "./scene-place";

export type BlankSceneId =
  "scene-two-phones" | "scene-poster" | "scene-panel" | "scene-card" | "scene-sign" | "scene-badge";

interface BlankScene<Id extends BlankSceneId> {
  id: Id;
  /** The Brand Book page the scene serves. */
  page: 41 | 43 | 44 | 46 | 48;
  /** Image px. */
  size: Size;
}
export interface FaceScene<Id extends BlankSceneId = BlankSceneId> extends BlankScene<Id> {
  /** The face's measured corners, percent of the image. */
  quad: Quad;
}
export interface PhonesScene extends BlankScene<"scene-two-phones"> {
  /** The two displays, image px: the left, then the right. */
  devices: readonly [Device, Device];
}

/**
 * The badge's face less the clip's hole and its slot, as `path()` data in face px from the face's
 * top start (design 15.2.2): the rounded rectangle 392 x 596 with 25 px corners grown by one px on
 * every side (ORV-329 S3-3, so no hairline of the scene's plate stays outside the art), then the
 * clip plate and the slot, cut out by the even-odd rule.
 */
const BADGE_CLIP =
  "M 25 -1 H 367 A 26 26 0 0 1 393 25 V 571 A 26 26 0 0 1 367 597 H 25 A 26 26 0 0 1 -1 571 V 25 A 26 26 0 0 1 25 -1 Z M 170 -1 V 28 H 165 Q 155 28 155 38 V 39 Q 155 49 165 49 H 227 Q 237 49 237 39 V 38 Q 237 28 227 28 H 222 V -1 Z";

const SQUARE: Size = { w: 1254, h: 1254 };
const WIDE: Size = { w: 1536, h: 1024 };

export const SCENE_BY_ID: {
  "scene-two-phones": PhonesScene;
  "scene-poster": FaceScene<"scene-poster">;
  "scene-panel": FaceScene<"scene-panel">;
  "scene-card": FaceScene<"scene-card">;
  "scene-sign": FaceScene<"scene-sign">;
  "scene-badge": FaceScene<"scene-badge"> & { clip: string };
} = {
  "scene-two-phones": {
    id: "scene-two-phones",
    page: 41,
    size: WIDE,
    devices: [
      {
        body: { x: 340, y: 168, w: 345, h: 684 },
        screen: { x: 353.9, y: 178.1, w: 317.2, h: 667.9 },
        radius: 40.6,
        island: { x: 477, y: 187.9, w: 71.1, h: 18.1 },
      },
      {
        body: { x: 852, y: 168, w: 346, h: 684 },
        screen: { x: 865.9, y: 178.1, w: 318.2, h: 667.9 },
        radius: 40.8,
        island: { x: 989.3, y: 187.9, w: 71.3, h: 18.2 },
      },
    ],
  },
  "scene-poster": {
    id: "scene-poster",
    page: 43,
    size: WIDE,
    quad: [
      [35.87, 16.21],
      [64.13, 16.21],
      [64.13, 77.15],
      [35.87, 77.15],
    ],
  },
  "scene-panel": {
    id: "scene-panel",
    page: 44,
    size: WIDE,
    quad: [
      [19.92, 30.47],
      [80.08, 30.47],
      [80.08, 68.07],
      [19.92, 68.07],
    ],
  },
  "scene-card": {
    id: "scene-card",
    page: 46,
    size: SQUARE,
    quad: [
      [21.7, 39.7],
      [72.7, 31.8],
      [78.7, 61.5],
      [27.4, 68.2],
    ],
  },
  "scene-sign": {
    id: "scene-sign",
    page: 46,
    size: SQUARE,
    quad: [
      [16.7, 32.3],
      [82.8, 24.1],
      [82.8, 71.2],
      [16.7, 64.8],
    ],
  },
  "scene-badge": {
    id: "scene-badge",
    page: 48,
    size: WIDE,
    quad: [
      [37.24, 28.03],
      [62.76, 28.03],
      [62.76, 86.23],
      [37.24, 86.23],
    ],
    clip: BADGE_CLIP,
  },
};

/** The one list the pictures come from, in the order of their pages: one more thing is one entry. */
export const SCENES = [
  SCENE_BY_ID["scene-two-phones"],
  SCENE_BY_ID["scene-poster"],
  SCENE_BY_ID["scene-panel"],
  SCENE_BY_ID["scene-card"],
  SCENE_BY_ID["scene-sign"],
  SCENE_BY_ID["scene-badge"],
] as const;
