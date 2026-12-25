/**
 * Outlines of an ink field (ORV-375, `docs/specs/ORV-375/tech.md`): marching squares between the
 * pixels with sub-pixel places, then straight lines and cubic curves with the true corners kept.
 * Rule-based and pure. Places are in pixels of the picture; pixel (x, y) is sampled at its centre.
 */

export type Point = [number, number];
/** A closed loop. `pixel` is one inked pixel on it, as `y * width + x`. */
export type Contour = { points: Point[]; pixel: number };
export type Segment = { type: "L"; to: Point } | { type: "C"; c1: Point; c2: Point; to: Point };
export type Fitted = { start: Point; segments: Segment[] };

/** At this ink or more a pixel is inside the outline. */
export const ISO = 0.5;
/** A point is a corner when the line turns this much within `CORNER_REACH` points on each side. */
export const CORNER_TURN_DEG = 40;
export const CORNER_REACH = 3;
/** A corner keeps its turn when the reach doubles (a circle's doubles): at least this share of it. */
export const CORNER_SHARPNESS = 0.7;
/** How far a drawn line or curve may stand from the traced points, in pixels. */
export const FIT_TOLERANCE_PX = 0.35;

/** Segments of a cell by its inside corners (1 tl, 2 tr, 4 br, 8 bl): edge pairs, inside at right. */
const TOP = 0;
const RIGHT = 1;
const BOTTOM = 2;
const LEFT = 3;
const CASES: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [],
  [[TOP, LEFT]],
  [[RIGHT, TOP]],
  [[RIGHT, LEFT]],
  [[BOTTOM, RIGHT]],
  // Two inside corners across a cell are joined, as the parts are (8 neighbours).
  [
    [TOP, RIGHT],
    [BOTTOM, LEFT],
  ],
  [[BOTTOM, TOP]],
  [[BOTTOM, LEFT]],
  [[LEFT, BOTTOM]],
  [[TOP, BOTTOM]],
  [
    [LEFT, TOP],
    [RIGHT, BOTTOM],
  ],
  [[RIGHT, BOTTOM]],
  [[LEFT, RIGHT]],
  [[TOP, RIGHT]],
  [[LEFT, TOP]],
  [],
];

/**
 * The loops where the field crosses `ISO`, or null past `maxPoints` points in all. Outside the
 * picture counts as empty, so every loop closes.
 */
export function contoursOf(
  field: Float32Array,
  width: number,
  height: number,
  maxPoints: number,
): Contour[] | null {
  // A grid of samples with one empty sample on every side.
  const W = width + 2;
  const H = height + 2;
  const at = (x: number, y: number) =>
    x === 0 || y === 0 || x === W - 1 || y === H - 1
      ? 0
      : (field[(y - 1) * width + x - 1] as number);
  // Each crossed grid edge is one point: 2 * sample for the edge to the right, + 1 for the edge down.
  const next = new Int32Array(2 * W * H).fill(-1);
  const starts: number[] = [];
  for (let y = 0; y < H - 1; y += 1) {
    for (let x = 0; x < W - 1; x += 1) {
      const code =
        (at(x, y) >= ISO ? 1 : 0) |
        (at(x + 1, y) >= ISO ? 2 : 0) |
        (at(x + 1, y + 1) >= ISO ? 4 : 0) |
        (at(x, y + 1) >= ISO ? 8 : 0);
      if (code === 0 || code === 15) continue;
      const sample = y * W + x;
      const ids = [2 * sample, 2 * (sample + 1) + 1, 2 * (sample + W), 2 * sample + 1];
      for (const [from, to] of CASES[code] as readonly (readonly [number, number])[]) {
        next[ids[from] as number] = ids[to] as number;
        starts.push(ids[from] as number);
        if (starts.length > maxPoints) return null;
      }
    }
  }
  const contours: Contour[] = [];
  for (const start of starts) {
    if (next[start] === -1) continue;
    const points: Point[] = [];
    let pixel = 0;
    for (let id = start; next[id] !== -1;) {
      const sample = id >> 1;
      const x = sample % W;
      const y = (sample - x) / W;
      const bx = x + (id & 1 ? 0 : 1);
      const by = y + (id & 1 ? 1 : 0);
      const a = at(x, y);
      const b = at(bx, by);
      const t = (ISO - a) / (b - a);
      points.push([x + (bx - x) * t - 0.5, y + (by - y) * t - 0.5]);
      pixel = a >= ISO ? (y - 1) * width + x - 1 : (by - 1) * width + bx - 1;
      const following = next[id] as number;
      next[id] = -1;
      id = following;
    }
    contours.push({ points, pixel });
  }
  return contours;
}

const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const add = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]];
const times = (a: Point, k: number): Point => [a[0] * k, a[1] * k];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1];
const cross = (a: Point, b: Point) => a[0] * b[1] - a[1] * b[0];
const unit = (a: Point): Point => {
  const length = Math.hypot(a[0], a[1]);
  return length === 0 ? [0, 0] : [a[0] / length, a[1] / length];
};

function cornersOf(points: Point[]): number[] {
  const n = points.length;
  const p = (i: number) => points[((i % n) + n) % n] as Point;
  const turn = (i: number, reach: number) => {
    const a = sub(p(i), p(i - reach));
    const b = sub(p(i + reach), p(i));
    return Math.abs(Math.atan2(cross(a, b), dot(a, b)));
  };
  const turns = points.map((_, i) => turn(i, CORNER_REACH));
  const corners: number[] = [];
  const least = (CORNER_TURN_DEG * Math.PI) / 180;
  for (let i = 0; i < n; i += 1) {
    const own = turns[i] as number;
    if (own < least || own < CORNER_SHARPNESS * turn(i, 2 * CORNER_REACH)) continue;
    let strongest = true;
    for (let k = 1; k <= CORNER_REACH && strongest; k += 1) {
      strongest = own > (turns[(i - k + n) % n] as number) && own >= (turns[(i + k) % n] as number);
    }
    if (strongest) corners.push(i);
  }
  return corners;
}

/** The line through the points as a point and a direction (total least squares). */
function lineOf(points: Point[]): { through: Point; along: Point } {
  const through = times(points.reduce(add, [0, 0]), 1 / points.length);
  let xx = 0;
  let xy = 0;
  let yy = 0;
  for (const q of points) {
    const [x, y] = sub(q, through);
    xx += x * x;
    xy += x * y;
    yy += y * y;
  }
  const angle = Math.atan2(2 * xy, xx - yy) / 2;
  return { through, along: [Math.cos(angle), Math.sin(angle)] };
}

/** Where the two sides of a corner meet: the pixels round a sharp corner off, the sides do not. */
function sharpen(points: Point[], i: number): Point {
  const n = points.length;
  const side = (step: number) =>
    [2, 3, 4, 5, 6].map((k) => points[(((i + step * k) % n) + n) % n] as Point);
  const before = lineOf(side(-1));
  const after = lineOf(side(1));
  const bend = cross(before.along, after.along);
  const corner = points[i] as Point;
  if (Math.abs(bend) < 0.2) return corner;
  const t = cross(sub(after.through, before.through), after.along) / bend;
  const met = add(before.through, times(before.along, t));
  return Math.hypot(...sub(met, corner)) <= 2 ? met : corner;
}

type Curve = readonly [Point, Point, Point, Point];

function bezier([a, b, c, d]: Curve, t: number): Point {
  const u = 1 - t;
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] as const;
  return [
    w[0] * a[0] + w[1] * b[0] + w[2] * c[0] + w[3] * d[0],
    w[0] * a[1] + w[1] * b[1] + w[2] * c[1] + w[3] * d[1],
  ];
}

/** The least squares cubic with the given ends and end directions (Schneider, Graphics Gems 1990). */
function cubic(points: Point[], at: number[], out: Point, back: Point): Curve {
  const first = points[0] as Point;
  const last = points[points.length - 1] as Point;
  let c00 = 0;
  let c01 = 0;
  let c11 = 0;
  let x0 = 0;
  let x1 = 0;
  points.forEach((point, i) => {
    const t = at[i] as number;
    const u = 1 - t;
    const a = times(out, 3 * u * u * t);
    const b = times(back, 3 * u * t * t);
    const rest = sub(point, bezier([first, first, last, last], t));
    c00 += dot(a, a);
    c01 += dot(a, b);
    c11 += dot(b, b);
    x0 += dot(a, rest);
    x1 += dot(b, rest);
  });
  const det = c00 * c11 - c01 * c01;
  const chord = Math.hypot(...sub(last, first));
  let left = det === 0 ? 0 : (x0 * c11 - x1 * c01) / det;
  let right = det === 0 ? 0 : (c00 * x1 - c01 * x0) / det;
  // A handle that points backwards or far past the run would draw a loop.
  const most = chord * 2;
  if (left < chord * 1e-3 || right < chord * 1e-3 || left > most || right > most) {
    left = chord / 3;
    right = chord / 3;
  }
  return [first, add(first, times(out, left)), add(last, times(back, right)), last];
}

/** One Newton step of each point's place on the curve. */
function refine(curve: Curve, points: Point[], at: number[]): number[] {
  const [a, b, c, d] = curve;
  const d1: [Point, Point, Point] = [times(sub(b, a), 3), times(sub(c, b), 3), times(sub(d, c), 3)];
  const d2: [Point, Point] = [times(sub(d1[1], d1[0]), 2), times(sub(d1[2], d1[1]), 2)];
  return at.map((t, i) => {
    const u = 1 - t;
    const off = sub(bezier(curve, t), points[i] as Point);
    const v = add(add(times(d1[0], u * u), times(d1[1], 2 * u * t)), times(d1[2], t * t));
    const w = add(times(d2[0], u), times(d2[1], t));
    const under = dot(v, v) + dot(off, w);
    return under === 0 ? t : Math.max(0, Math.min(1, t - dot(off, v) / under));
  });
}

function worst(points: Point[], distance: (point: Point, i: number) => number) {
  let far = 0;
  let index = 0;
  points.forEach((point, i) => {
    const d = distance(point, i);
    if (d > far) {
      far = d;
      index = i;
    }
  });
  return { far, index };
}

/** Lines and curves along one run of points from corner or break to the next. */
function fitRun(points: Point[], out: Point, back: Point, into: Segment[]): void {
  const first = points[0] as Point;
  const last = points[points.length - 1] as Point;
  const chord = sub(last, first);
  const along = unit(chord);
  const off = worst(points, (p) => Math.abs(cross(along, sub(p, first))));
  if (points.length <= 2 || off.far <= FIT_TOLERANCE_PX) {
    into.push({ type: "L", to: last });
    return;
  }
  let at = [0];
  for (let i = 1; i < points.length; i += 1) {
    at.push((at[i - 1] as number) + Math.hypot(...sub(points[i] as Point, points[i - 1] as Point)));
  }
  const length = at[at.length - 1] as number;
  at = at.map((s) => s / length);
  let split = 0;
  for (let round = 0; round < 4; round += 1) {
    const curve = cubic(points, at, out, back);
    const error = worst(points, (p, i) => Math.hypot(...sub(bezier(curve, at[i] as number), p)));
    if (error.far <= FIT_TOLERANCE_PX) {
      into.push({ type: "C", c1: curve[1], c2: curve[2], to: curve[3] });
      return;
    }
    split = error.index;
    if (error.far > FIT_TOLERANCE_PX * 4) break;
    at = refine(curve, points, at);
  }
  // Never near an end, so the work stays in proportion to n log n.
  const quarter = Math.max(1, points.length >> 2);
  const mid = Math.max(quarter, Math.min(points.length - 1 - quarter, split));
  const reach = Math.min(CORNER_REACH, mid, points.length - 1 - mid);
  const through = unit(sub(points[mid + reach] as Point, points[mid - reach] as Point));
  fitRun(points.slice(0, mid + 1), out, times(through, -1), into);
  fitRun(points.slice(mid), through, back, into);
}

/** One loop as lines and curves. A loop too short to fit stays the polygon it is. */
export function fitContour(raw: Point[]): Fitted {
  const n = raw.length;
  if (n < 4 * CORNER_REACH) {
    return { start: raw[0] as Point, segments: raw.slice(1).map((to) => ({ type: "L", to })) };
  }
  const corners = cornersOf(raw);
  const isCorner = new Set(corners);
  // Two passes of a small average take the pixels' jitter out; corners stay where they are.
  let points = raw;
  for (let pass = 0; pass < 2; pass += 1) {
    const from = points;
    points = from.map((p, i) => {
      if (isCorner.has(i)) return p;
      const sum = add(add(from[(i - 1 + n) % n] as Point, from[(i + 1) % n] as Point), times(p, 2));
      return times(sum, 0.25);
    });
  }
  const sharp = new Map(corners.map((i) => [i, sharpen(raw, i)]));
  const breaks = [...corners];
  if (breaks.length === 0) breaks.push(0, Math.floor(n / 3), Math.floor((2 * n) / 3));
  if (breaks.length === 1) breaks.push(((breaks[0] as number) + (n >> 1)) % n);
  breaks.sort((a, b) => a - b);

  const segments: Segment[] = [];
  const place = (i: number) => sharp.get(i) ?? (points[i] as Point);
  breaks.forEach((from, k) => {
    const to = breaks[(k + 1) % breaks.length] as number;
    const steps = (to - from + n) % n;
    const run: Point[] = [place(from)];
    for (let s = 1; s < steps; s += 1) {
      const i = (from + s) % n;
      // The points next to a corner lie on the rounding the pixels made.
      if ((s === 1 && sharp.has(from)) || (s === steps - 1 && sharp.has(to))) continue;
      run.push(points[i] as Point);
    }
    run.push(place(to));
    /** The direction the line leaves `i` in, looking `step` ways. */
    const tangent = (i: number, step: 1 | -1): Point => {
      if (!sharp.has(i)) {
        const through = sub(
          points[(i + CORNER_REACH) % n] as Point,
          points[(i - CORNER_REACH + n) % n] as Point,
        );
        return unit(times(through, step));
      }
      const near = run.length - 1;
      const reach = Math.min(CORNER_REACH + 1, near);
      return unit(sub(run[step === 1 ? reach : near - reach] as Point, place(i)));
    };
    fitRun(run, tangent(from, 1), tangent(to, -1), segments);
  });
  return { start: place(breaks[0] as number), segments };
}

/** Path data of one loop: M, L, C and Z, two decimals at most. */
export function pathOf({ start, segments }: Fitted, map: (p: Point) => Point): string {
  const text = (p: Point) =>
    map(p)
      .map((v) => Math.round(v * 100) / 100)
      .join(" ");
  const body = segments.map((s) =>
    s.type === "L" ? `L${text(s.to)}` : `C${text(s.c1)} ${text(s.c2)} ${text(s.to)}`,
  );
  return `M${text(start)}${body.join("")}Z`;
}
