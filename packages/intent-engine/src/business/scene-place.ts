/**
 * Placing a piece on a scene: a quad by a homography, a phone's display by a scale and a translate
 * (ORV-274, moved here by ORV-371 so the product and the prototype read one copy). Pure numbers.
 */

export interface Size {
  w: number;
  h: number;
}
export interface Box extends Size {
  x: number;
  y: number;
}
export type Pt = readonly [x: number, y: number];
/** Top start, top end, bottom end, bottom start: percent of the image in a record, px of a tile after quadInTile. */
export type Quad = readonly [Pt, Pt, Pt, Pt];

/** A phone in a picture, measured in image px: the frame, the display, its corner and the camera pill. */
export interface Device {
  body: Box;
  screen: Box;
  radius: number;
  island: Box;
}

function at<T>(items: readonly T[], i: number): T {
  const item = items[i];
  if (item === undefined) throw new RangeError(`scene-place: no item ${i}`);
  return item;
}

/** The cover crop of an image in a tile: scale s and offset (dx, dy) in tile px. */
export function coverCrop(tile: Size, image: Size): { s: number; dx: number; dy: number } {
  const s = Math.max(tile.w / image.w, tile.h / image.h);
  return { s, dx: (tile.w - image.w * s) / 2, dy: (tile.h - image.h * s) / 2 };
}

/** A record's quad, percent of the image, in tile px through the cover crop. */
export function quadInTile(quad: Quad, tile: Size, image: Size): Quad {
  const { s, dx, dy } = coverCrop(tile, image);
  const map = ([x, y]: Pt): Pt => [dx + (x / 100) * image.w * s, dy + (y / 100) * image.h * s];
  return [map(at(quad, 0)), map(at(quad, 1)), map(at(quad, 2)), map(at(quad, 3))];
}

/**
 * The homography H = [[a, b, c], [d, e, f], [g, h, 1]] (row major, 9 values) that takes the face
 * rectangle (0, 0) to (w, h) onto `to`, corners in Quad order. Solved as an 8 x 8 system.
 */
export function homography(face: Size, to: Quad): readonly number[] {
  const from: readonly Pt[] = [
    [0, 0],
    [face.w, 0],
    [face.w, face.h],
    [0, face.h],
  ];
  // Each corner gives two rows of: a x + b y + c - g x u - h y u = u, and the same for d, e, f, v.
  const m: number[][] = [];
  from.forEach(([x, y], i) => {
    const [u, v] = at(to, i);
    m.push([x, y, 1, 0, 0, 0, -x * u, -y * u, u], [0, 0, 0, x, y, 1, -x * v, -y * v, v]);
  });
  // Gauss-Jordan with partial pivoting.
  for (let col = 0; col < 8; col++) {
    let best = col;
    for (let r = col + 1; r < 8; r++) {
      if (Math.abs(at(at(m, r), col)) > Math.abs(at(at(m, best), col))) best = r;
    }
    const swap = at(m, col);
    m[col] = at(m, best);
    m[best] = swap;
    const pivotRow = at(m, col);
    const pivot = at(pivotRow, col);
    for (let k = col; k < 9; k++) pivotRow[k] = at(pivotRow, k) / pivot;
    for (let r = 0; r < 8; r++) {
      if (r === col) continue;
      const row = at(m, r);
      const factor = at(row, col);
      if (factor === 0) continue;
      for (let k = col; k < 9; k++) row[k] = at(row, k) - factor * at(pivotRow, k);
    }
  }
  return [...m.map((row) => at(row, 8)), 1];
}

/**
 * The CSS transform of a face-sized box with transform-origin 0 0 in the tile:
 * `matrix3d(a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, 1)` (CSS lists columns).
 */
export function placeOnQuad(quad: Quad, face: Size, tile: Size, image: Size): string {
  const [a, b, cc, dd, e, f, g, h] = homography(face, quadInTile(quad, tile, image));
  return `matrix3d(${[a, dd, 0, g, b, e, 0, h, 0, 0, 1, 0, cc, f, 0, 1].join(", ")})`;
}

/**
 * The numbers of a slanted face (ORV-371 design section 2): one CSS transform that holds at any
 * width, `translate(c, f) perspective(1000) matrix3d(...)`, where `c`, `f` and the perspective are
 * lengths in units of the canvas and the matrix holds no length. `quad` is percent of the canvas.
 */
export function slantOf(
  face: Size,
  quad: Quad,
  canvas: Size,
): { c: number; f: number; matrix: number[] } {
  const corner = ([x, y]: Pt): Pt => [(x / 100) * canvas.w, (y / 100) * canvas.h];
  const to: Quad = [
    corner(at(quad, 0)),
    corner(at(quad, 1)),
    corner(at(quad, 2)),
    corner(at(quad, 3)),
  ];
  const [a, b, c, d, e, f, g, h] = homography(face, to) as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const p = SLANT_PERSPECTIVE;
  return {
    c,
    f,
    matrix: [
      a - c * g,
      d - f * g,
      -p * g,
      0,
      b - c * h,
      e - f * h,
      -p * h,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1,
    ],
  };
}

/** The `perspective()` of that transform, in units of the canvas. */
export const SLANT_PERSPECTIVE = 1000;

// ---- the phone picture (design rows 4.1 and 4.2)

/** How the phone picture sits in a tile: the whole picture covering it, or the upper part of the phone. */
export type PhoneCrop = "whole" | { inset: number } | { centre: number };
export interface PhoneView {
  s: number; // tile px per image px
  picture: Box; // the picture in the tile
  screen: Box; // the display in the tile
  radius: number; // the display's corner in tile px
  k: number; // tile px per design px of the 390 wide screen
  design: Size; // the screen's own box in design px, 390 wide
  island: Box; // the camera pill in design px of the screen
}

/**
 * Where the phone picture and its display sit in a tile (row 4.2). `whole` covers the tile, centred.
 * `{ inset }` puts the body's start, end and top edges at `inset` of the tile width from the tile's
 * edges and lets the phone run off the bottom. `{ centre }` centres the body in the tile at that share of its height. Only a scale and a translate: the picture is a
 * straight-on view, so no quad is needed.
 */
export function phoneView(tile: Size, image: Size, device: Device, crop: PhoneCrop): PhoneView {
  const { body, screen, radius, island } = device;
  let s: number;
  let dx: number;
  let dy: number;
  if (crop === "whole") {
    ({ s, dx, dy } = coverCrop(tile, image));
  } else if ("centre" in crop) {
    // The body centred in the tile, its height this share of the tile's (page 36's phone tile, design 15.2.5).
    s = (tile.h * crop.centre) / body.h;
    dx = tile.w / 2 - (body.x + body.w / 2) * s;
    dy = tile.h / 2 - (body.y + body.h / 2) * s;
  } else {
    const m = tile.w * crop.inset;
    s = (tile.w - 2 * m) / body.w;
    dx = m - body.x * s;
    dy = m - body.y * s;
  }
  const k = (screen.w * s) / 390;
  const per = screen.w / 390; // image px per design px
  return {
    s,
    picture: { x: dx, y: dy, w: image.w * s, h: image.h * s },
    screen: { x: dx + screen.x * s, y: dy + screen.y * s, w: screen.w * s, h: screen.h * s },
    radius: radius * s,
    k,
    design: { w: 390, h: screen.h / per },
    island: {
      x: (island.x - screen.x) / per,
      y: (island.y - screen.y) / per,
      w: island.w / per,
      h: island.h / per,
    },
  };
}
