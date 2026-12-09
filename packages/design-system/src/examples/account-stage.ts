/**
 * The sign-in screen's composition of the stage (ORV-347 `signin-stage-1`, design B2, B7 and B8):
 * where each piece of the canvas example sits for a window, and which pictures that layout loads.
 * Pure TypeScript: no clock, no random value, no DOM read. Every number is the design's, with the
 * flow sizes of its piece table (measured on the round 8 render).
 */
import {
  STAGE_SAMPLES,
  type StageLayout,
  type StageNodeId,
  type StagePlace,
  type StageSampleRecord,
} from "./orivilo-canvas.data";

/** The stage's one zoom at 1024 and wider (design B7, "Why 0.70"). */
export const STAGE_ZOOM = 0.7;

/** Each piece's height in flow px, from the design's piece table. */
const FLOW_HEIGHT: Record<StageNodeId, number> = {
  "l-logo": 322,
  "c-pal": 144,
  "u-board": 392.1,
  "bb-logo": 193.5,
  "bb-colour": 193.5,
};
/** The width the book parts are drawn at, in flow px (the prototype's 360 widened, design B9). */
const BOOK_WIDTH = 440;
/** The space between two pieces of a column, in flow px (rule 1). */
const GAP = 56;
/** The column's top stays at this screen y or lower, under the language switch (rule 3, B4). */
const TOP_MIN = 80;
/** The caption's band at the window's foot that a column keeps clear, in px (rule 3). */
const BAND = 72;
const COLUMN_A: readonly StageNodeId[] = ["l-logo", "c-pal"];
const COLUMN_B: readonly StageNodeId[] = ["u-board", "bb-logo", "bb-colour"];

/** The B2 frame: column A's x and column B's x on screen, by the window's width from `from` up. */
const FRAMES = [
  { from: 1440, a: 600, b: 932 },
  { from: 1280, a: 528, b: 844 },
  { from: 1024, a: 480, b: 780 },
] as const;
/** Under 1024: the column's side inset, the width from which the column is the centred 25 rem one, and its width. */
const NARROW = { inset: 16, centredFrom: 640, centred: 400, flowWidth: 560, top: 40, depth: 393 };

const lengthOf = (ids: readonly StageNodeId[]): number =>
  ids.reduce((sum, id) => sum + FLOW_HEIGHT[id], 0) + GAP * (ids.length - 1);

/** One column: the last piece goes while the column does not fit (rule 3), never the first. */
function column(ids: readonly StageNodeId[], x: number, height: number): StagePlace[] {
  let kept = ids;
  const fits = (list: readonly StageNodeId[]) => {
    const screen = lengthOf(list) * STAGE_ZOOM;
    const top = (height - screen) / 2;
    return top >= TOP_MIN && top + screen <= height - BAND;
  };
  while (kept.length > 1 && !fits(kept)) kept = kept.slice(0, -1);
  const top = (height - lengthOf(kept) * STAGE_ZOOM) / 2;
  let at = top / STAGE_ZOOM;
  return kept.map((id): StagePlace => {
    const place: StagePlace = {
      id,
      x: x / STAGE_ZOOM,
      y: at,
      ...(id === "bb-logo" || id === "bb-colour" ? { w: BOOK_WIDTH } : {}),
    };
    at += FLOW_HEIGHT[id] + GAP;
    return place;
  });
}

/**
 * The stage's layout for a window of this size, in the form of its width (design B7, B8). The caller
 * may name the form instead: the screen measures a few px under the viewport when the window holds
 * a classic scrollbar, and the card's place follows the viewport, so the screen names the form from
 * the same breakpoint and the measured size still gives the places and rule 3 (ORV-350 S-3).
 */
export function stageLayout(
  size: { w: number; h: number },
  form: StageLayout["form"] = size.w < 1024 ? "narrow" : "wide",
): StageLayout {
  if (form === "narrow") {
    const width = size.w < NARROW.centredFrom ? size.w - 2 * NARROW.inset : NARROW.centred;
    const zoom = width / NARROW.flowWidth;
    return {
      form: "narrow",
      places: [{ id: "u-board", x: 0, y: NARROW.top }],
      view: { x: (size.w - width) / 2, y: 0, zoom },
      height: Math.ceil((NARROW.top + NARROW.depth) * zoom) + 2,
    };
  }
  const frame = FRAMES.find((f) => size.w >= f.from) ?? FRAMES[2];
  return {
    form: "wide",
    places: [...column(COLUMN_A, frame.a, size.h), ...column(COLUMN_B, frame.b, size.h)],
    view: { x: 0, y: 0, zoom: STAGE_ZOOM },
    height: null,
  };
}

/** The files the stage loads for a layout: the `STAGE_SAMPLES` of its placed nodes, in record order. */
export function stagePictures(layout: StageLayout): readonly StageSampleRecord[] {
  const placed = new Set<string>(layout.places.map((p) => p.id));
  return STAGE_SAMPLES.filter((s) => placed.has(s.node));
}
