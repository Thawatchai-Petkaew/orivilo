import {
  contoursOf,
  fitContour,
  ISO,
  pathOf,
  type Fitted,
  type Point,
  type Contour,
} from "./logo-trace";

/**
 * The logo in pieces (ORV-375): from the RGBA bytes of the picked picture, on white, to the whole
 * logo, the symbol and the name as outlines, the other lockup and the logo's proportions. Rule-based,
 * not AI, and pure: no library, no canvas, no random, no date. The contract is
 * `docs/specs/ORV-375/tech.md`. It begins from the trial of branch `claude/project-thread-8zg9vo`.
 */

/** The whole logo is this many units on its longer side. */
export const LOGO_UNITS = 1000;
/** The fill rule of every piece's path. */
export const LOGO_FILL_RULE = "evenodd";

export const LOGO_BOUNDS = {
  /** The caller scales a larger picture down before the call. */
  longSidePx: 1024,
  /** Parts of the ink, dirt not counted. */
  parts: 300,
  /** Points of all outlines together, before they become curves. */
  outlinePoints: 80_000,
} as const;

/** Clear space on every side, in letter heights (row 5). */
export const LOGO_CLEAR_SPACE_LETTERS = 1;
/** The smallest size (row 5): the letters' height for the logo, the longer side for the symbol. */
export const LOGO_SMALLEST = { letterMm: 2, letterPx: 10, symbolMm: 5, symbolPx: 16 } as const;

/** The other lockup, in letter heights. */
export const LOCKUP_RULE = {
  besideSymbolLetters: 2,
  stackedSymbolLetters: 3,
  gapLetters: 0.75,
} as const;

/**
 * The gap where two flat colours touch, so that they stay two forms in one colour. Its width is
 * `share` of the logo's longer side (0.75 px when a square logo stands 60 px high), `leastPx` picture
 * pixels at least. Two flat colours are two from `apart` (distance in RGB), and each reaches
 * `reachPx` over the soft pixels between them, so a wider blend is a gradient and gets no gap.
 */
export const LOGO_COLOUR_GAP = { share: 1 / 80, leastPx: 3, apart: 96, reachPx: 4 } as const;

/**
 * A colour with less ink than this is not told from the white. JPEG and WebP noise on the white
 * stays under half of it, so it never reaches an outline.
 */
const PALE_INK = 0.15;
/** A pixel is flat colour when its 3 by 3 neighbourhood varies this little. */
const FLAT = 0.08;
/** How far a pixel looks for the flat colour its edge belongs to. */
const EDGE_REACH = 3;
/** A part smaller than this share of the picture is dirt. */
const DIRT = 0.00002;
/**
 * What a letter is, in heights of the line's letters (the middle one). A part under `SMALL_PART` high
 * is a mark, a dot or a sign. A part that stands on the line's foot, beside or between its letters,
 * is a letter up to `LETTER_TALLEST` high: the Thai ใ ไ โ stand 1.58 to 1.76 high in ordinary fonts.
 * `ON_FOOT` is how far a foot or a top may stand off and still be the line's.
 */
const SMALL_PART = 0.65;
const LETTER_TALLEST = 1.9;
const ON_FOOT = 0.22;
/**
 * The written name against the parts found. Of its letters this share may be joined to a neighbour,
 * and none may be too many, nor may a mark, a dot or a sign (`MARKS_OVER`). A row read as the name
 * alone, which is not split, is still measured when it holds between `FAR_UNDER` and `FAR_OVER` of
 * the letters.
 */
const LETTERS_JOINED = 0.25;
const MARKS_OVER = 0;
const FAR_UNDER = 0.4;
const FAR_OVER = 1.5;
/** A further line of a name, or a second row that could be it: its letters against the first's. */
const LINE_HEIGHTS = { least: 0.4, most: 2.5 } as const;
/** Two lines of one name stand less than this many letter heights apart. */
const LINE_APART = 2.5;
/**
 * A row left in the symbol could be the name while its letters are this high against the name's row:
 * further apart than two lines of one name, since here either row may be the wrong one.
 */
const RIVAL_HEIGHTS = { least: 0.25, most: 6 } as const;
/**
 * A name short of its marks, with a part of the symbol no higher than a mark within this many letter
 * heights over or under it: that part may be the mark.
 */
const MARK_AWAY = 1.5;
/** A part joins a line as a mark, over or under its letters, up to this many letter heights. */
const MARK_TALLEST = 1.1;
/** A part counts as a letter only when this share of the line's letter height lies within the line. */
const IN_LINE = 0.5;
/**
 * A name short of a letter, with a part of the symbol that covers its line this near: that part is
 * the letter (a Q or a J reaches over the line and past its foot). Both in letter heights.
 */
const LOST_NEAR = 0.6;
/** The same when the name begins or ends with a word of one letter: a space stands between. */
const LOST_NEAR_WORD = 1.2;
const LOST_TALLEST = 3;
/** Two parts have one size when their widths and their heights differ by this share at most. */
const SAME_SIZE = 0.08;
/** A name is this many times as wide as high, at least. */
const NAME_WIDE = 1.6;
/** A part this many letter heights wide, and wide as a name is, may be a word of joined letters. */
const WORD_WIDE = 2;
/** A part stands on the wrong side when the other side is this much nearer than its own. */
const NEARER = 1.3;
/**
 * A gap between two letters of a line is wide, the gap of a space, past `GAP_WIDE` letter heights
 * and `GAP_OUTSTANDING` times the line's middle gap.
 */
const GAP_WIDE = 0.55;
const GAP_OUTSTANDING = 2.5;
/** A second empty band this wide against the widest leaves a doubt. */
const BAND_RIVAL = 0.6;
/** A colour lies inside another when this share of its edge meets that one. */
const INSIDE = 0.95;
/** What a colour gives to a gap changes by this much at most per pixel along the line. */
const GAP_SLOPE = 0.2;
/** More ink than this share on the outer two pixels: the ground is not white. */
const BORDER_INK_SHARE = 0.02;
/** A picture is a photo when this share of its deep ink is not flat, given enough deep ink. */
const ROUGH_SHARE = 0.35;
const DEEP_PIXELS = 500;

export type LogoBox = { x: number; y: number; width: number; height: number };
/** One piece: its path data and its own box, both in the units of the whole logo. */
export type LogoPiece = { path: string; box: LogoBox };
/**
 * The line the name's letters stand on, the one with the most letters: `top` to `baseline`, `share`
 * of the whole height.
 */
export type LogoLetters = { height: number; top: number; baseline: number; share: number };
export type LogoSize = { mm: number; px: number };
export type LogoPlace = { x: number; y: number; scale: number };
/**
 * The two pieces in the other arrangement. A point `p` of a piece stands at
 * `place + (p - piece.box) * place.scale`.
 */
export type LogoLockup = {
  layout: "stacked" | "beside";
  width: number;
  height: number;
  symbol: LogoPlace;
  name: LogoPlace;
};
export type LogoProportions = {
  symbolShare: { value: number; top: number; bottom: number };
  /**
   * Between the two edges that face each other, the upper or left one first (`from`). Stacked, the
   * name's edge is its line of letters nearest the symbol, marks not counted.
   */
  gap: { value: number; share: number; axis: "x" | "y"; from: number; to: number };
  nameToSymbolWidth: number;
  centred: boolean;
  symbolCentreX: number;
  nameCentreX: number;
};

type Measured = {
  whole: LogoPiece;
  /** Where the units lie on the picture: `pixel = unit / unitsPerPixel + (x, y)`. */
  source: { x: number; y: number; unitsPerPixel: number };
  widthToHeight: number;
  /** Whether a gap parts two colours of the picture somewhere in the pieces. */
  colourGap: boolean;
  /** Null when no line of letters is found; then clear space and the logo's size are null too. */
  letters: LogoLetters | null;
  /** In units, on all sides. */
  clearSpace: number | null;
  /** `logo` is the width of the whole logo, `symbol` the longer side of the symbol alone. */
  smallest: { logo: LogoSize | null; symbol: LogoSize | null };
};

export type LogoNoneReason =
  "bad-input" | "too-large" | "no-ink" | "not-on-white" | "photo" | "too-detailed";
export type LogoWholeReason = "name-alone" | "badge" | "not-clear";

export type LogoKit =
  | { status: "none"; reason: LogoNoneReason }
  | (Measured & { status: "whole"; reason: LogoWholeReason })
  | (Measured & {
      status: "split";
      layout: "stacked" | "beside";
      symbol: LogoPiece;
      name: LogoPiece;
      lockup: LogoLockup;
      proportions: LogoProportions;
    });

/** How far each pixel is from white, 0 to 1; a clear pixel is laid on white first. */
function inkOf(rgba: Uint8Array | Uint8ClampedArray, size: number): Float32Array {
  const ink = new Float32Array(size);
  for (let p = 0, i = 0; p < size; p += 1, i += 4) {
    const darkest = Math.min(rgba[i] as number, rgba[i + 1] as number, rgba[i + 2] as number);
    ink[p] = ((1 - darkest / 255) * (rgba[i + 3] as number)) / 255;
  }
  return ink;
}

/**
 * The smallest of `low` and the largest of `high` within `EDGE_REACH`, one axis after the other.
 * Both in one walk and with the comparisons in line: this is where the cut's time goes.
 */
function spread(low: Float32Array, high: Float32Array, width: number, height: number) {
  const pass = (
    low: Float32Array,
    high: Float32Array,
    stride: number,
    along: number,
    across: number,
    jump: number,
  ) => {
    const least = new Float32Array(low.length);
    const most = new Float32Array(high.length);
    for (let line = 0; line < across; line += 1) {
      for (let i = 0; i < along; i += 1) {
        const p = line * jump + i * stride;
        const end = p + Math.min(EDGE_REACH, along - 1 - i) * stride;
        let a = low[p] as number;
        let b = high[p] as number;
        for (let q = p - Math.min(EDGE_REACH, i) * stride; q <= end; q += stride) {
          const u = low[q] as number;
          const v = high[q] as number;
          if (u < a) a = u;
          if (v > b) b = v;
        }
        least[p] = a;
        most[p] = b;
      }
    }
    return [least, most] as const;
  };
  const [least, most] = pass(low, high, 1, width, height, width);
  return pass(least, most, width, height, width, 1);
}

/**
 * The ink of each pixel against the flat colour its edge belongs to, so 0.5 is the edge for a dark
 * and a pale colour alike. Where two colours touch, the paler one is the measure, so it keeps its
 * whole form; where no flat colour is near (a hairline), the strongest pixel near is.
 */
function fieldOf(ink: Float32Array, width: number, height: number) {
  const flat = new Uint8Array(ink.length);
  const core = new Float32Array(ink.length).fill(Infinity);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = y * width + x;
      let low = ink[p] as number;
      let high = low;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny += 1) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx += 1) {
          const v = ink[ny * width + nx] as number;
          if (v < low) low = v;
          if (v > high) high = v;
        }
      }
      if (high - low <= FLAT) {
        flat[p] = 1;
        if ((ink[p] as number) >= PALE_INK) core[p] = ink[p] as number;
      }
    }
  }
  const [paled, strongest] = spread(core, ink, width, height);
  const field = new Float32Array(ink.length);
  for (let p = 0; p < ink.length; p += 1) {
    const level = paled[p] === Infinity ? (strongest[p] as number) : (paled[p] as number);
    if (level >= PALE_INK) field[p] = Math.min(1, (ink[p] as number) / level);
  }
  return { field, flat };
}

/** The colour of each pixel laid on white, three bytes each. */
function coloursOf(rgba: Uint8Array | Uint8ClampedArray, size: number): Uint8ClampedArray {
  const colours = new Uint8ClampedArray(size * 3);
  for (let p = 0; p < size; p += 1) {
    const alpha = (rgba[p * 4 + 3] as number) / 255;
    for (let c = 0; c < 3; c += 1) {
      colours[p * 3 + c] = 255 - (255 - (rgba[p * 4 + c] as number)) * alpha;
    }
  }
  return colours;
}

/**
 * A meeting of two flat colours: a place on the line between them, the direction across the line
 * from the first colour to the second, and one flat pixel of each.
 */
type Meet = { x: number; y: number; nx: number; ny: number; a: number; b: number };

function colourDistance(colours: Uint8ClampedArray, a: number, b: number): number {
  let sum = 0;
  for (let c = 0; c < 3; c += 1) {
    sum += ((colours[a * 3 + c] as number) - (colours[b * 3 + c] as number)) ** 2;
  }
  return sum;
}

/**
 * Where two flat colours meet. Each inked pixel takes the colour of the nearest flat one within
 * `reachPx`; two neighbours of two colours are a meeting. The line itself is placed between the
 * pixels where the blend is half of each, so it is as smooth as the outlines. The white is no colour
 * here, so an edge to the ground never is one. Null past the bound of points.
 */
function meetsOf(colours: Uint8ClampedArray, ink: Float32Array, width: number, height: number) {
  const inked = (p: number) => (ink[p] as number) >= PALE_INK;
  const around = (p: number, each: (n: number) => void) => {
    const x = p % width;
    const y = (p - x) / width;
    for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny += 1) {
      for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx += 1) {
        each(ny * width + nx);
      }
    }
  };
  /** The flat pixel whose colour a pixel takes, or -1. */
  const from = new Int32Array(ink.length).fill(-1);
  let edge: number[] = [];
  for (let p = 0; p < ink.length; p += 1) {
    if (!inked(p)) continue;
    let flat = true;
    around(p, (n) => {
      for (let c = 0; c < 3 && flat; c += 1) {
        flat =
          Math.abs((colours[n * 3 + c] as number) - (colours[p * 3 + c] as number)) <= FLAT * 255;
      }
    });
    if (flat) {
      from[p] = p;
      edge.push(p);
    }
  }
  for (let step = 0; step < LOGO_COLOUR_GAP.reachPx; step += 1) {
    const next: number[] = [];
    for (const p of edge) {
      around(p, (n) => {
        if (from[n] !== -1 || !inked(n)) return;
        from[n] = from[p] as number;
        next.push(n);
      });
    }
    edge = next;
  }
  const meets: Meet[] = [];
  /** The meeting of the colours `a` and `b` found between pixel `p` and `p + step`. */
  const meet = (p: number, step: number, a: number, b: number) => {
    const across = colourDistance(colours, a, b);
    /** 0 at the first colour, 1 at the second. */
    const mix = (q: number) => {
      let dot = 0;
      for (let c = 0; c < 3; c += 1) {
        const at = colours[a * 3 + c] as number;
        dot += ((colours[q * 3 + c] as number) - at) * ((colours[b * 3 + c] as number) - at);
      }
      return Math.max(0, Math.min(1, dot / across));
    };
    const x = p % width;
    const y = (p - x) / width;
    const along = step === 1 ? x : y;
    const length = step === 1 ? width : height;
    let at = 0.5;
    let first = p;
    for (let k = 0; k <= 2 * LOGO_COLOUR_GAP.reachPx; k += 1) {
      // Outwards from the pair: 0, -1, 1, -2, 2 ...
      const off = k % 2 === 0 ? k / 2 : -(k + 1) / 2;
      if (along + off < 0 || along + off + 1 >= length) continue;
      const q = p + off * step;
      if (!inked(q) || !inked(q + step)) continue;
      const low = mix(q);
      const high = mix(q + step);
      if (low < 0.5 && high >= 0.5) {
        first = q;
        at = (0.5 - low) / (high - low);
        break;
      }
    }
    const slope = (q: number, by: number, has: boolean, hasNot: boolean) =>
      mix(has && inked(q + by) ? q + by : q) - mix(hasNot && inked(q - by) ? q - by : q);
    let nx = 0;
    let ny = 0;
    for (const q of [first, first + step]) {
      const qx = q % width;
      const qy = (q - qx) / width;
      nx += slope(q, 1, qx + 1 < width, qx > 0);
      ny += slope(q, width, qy + 1 < height, qy > 0);
    }
    const size = Math.hypot(nx, ny);
    meets.push({
      x: (first % width) + (step === 1 ? at : 0),
      y: Math.floor(first / width) + (step === 1 ? 0 : at),
      nx: size === 0 ? (step === 1 ? 1 : 0) : nx / size,
      ny: size === 0 ? (step === 1 ? 0 : 1) : ny / size,
      a,
      b,
    });
  };
  const two = (a: number, b: number) => colourDistance(colours, a, b) >= LOGO_COLOUR_GAP.apart ** 2;
  for (let p = 0; p < ink.length; p += 1) {
    const own = from[p] as number;
    if (own === -1) continue;
    const x = p % width;
    const y = (p - x) / width;
    const right = x + 1 < width ? (from[p + 1] as number) : -1;
    const under = y + 1 < height ? (from[p + width] as number) : -1;
    if (right !== -1 && two(own, right)) meet(p, 1, own, right);
    if (under !== -1 && two(own, under)) meet(p, width, own, under);
    if (meets.length > LOGO_BOUNDS.outlinePoints) return null;
  }
  return { meets, from };
}

/**
 * Each meeting's two numbers taken together with those of the meetings within `near`, by `pick` or
 * else by their mean. A meeting that looks the other way has its two sides the other way round.
 */
function evened(
  meets: Meet[],
  values: Float32Array,
  near: number,
  pick?: (a: number, b: number) => number,
): Float32Array {
  const cellOf = (x: number, y: number) => Math.floor(y / near) * 4096 + Math.floor(x / near);
  const cells = new Map<number, number[]>();
  meets.forEach((m, i) => {
    const cell = cellOf(m.x, m.y);
    const list = cells.get(cell);
    if (list) list.push(i);
    else cells.set(cell, [i]);
  });
  const out = new Float32Array(values.length);
  meets.forEach((m, i) => {
    let a = values[i * 2] as number;
    let b = values[i * 2 + 1] as number;
    let count = 1;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        for (const j of cells.get(cellOf(m.x + dx * near, m.y + dy * near)) ?? []) {
          const o = meets[j] as Meet;
          if (j === i || (o.x - m.x) ** 2 + (o.y - m.y) ** 2 > near * near) continue;
          const turned = m.nx * o.nx + m.ny * o.ny < 0 ? 1 : 0;
          // A mean is of one line only: what stands off across it is the far edge of a narrow shape.
          if (!pick && Math.abs((o.x - m.x) * m.nx + (o.y - m.y) * m.ny) > 2) continue;
          const u = values[j * 2 + turned] as number;
          const v = values[j * 2 + 1 - turned] as number;
          a = pick ? pick(a, u) : a + u;
          b = pick ? pick(b, v) : b + v;
          count += 1;
        }
      }
    }
    out[i * 2] = pick ? a : a / count;
    out[i * 2 + 1] = pick ? b : b / count;
  });
  return out;
}

/**
 * The regions of one flat colour: neighbouring inked pixels whose colours are less than `apart`
 * from each other. `of` holds each pixel's region, -1 for none.
 */
function regionsOf(colours: Uint8ClampedArray, from: Int32Array, width: number) {
  const parent = new Int32Array(from.length).map((_, p) => p);
  const root = (p: number) => {
    while (parent[p] !== p) p = parent[p] = parent[parent[p] as number] as number;
    return p;
  };
  const join = (p: number, own: number, n: number) => {
    const other = from[n] as number;
    if (other === -1) return;
    if (other !== own && colourDistance(colours, own, other) >= LOGO_COLOUR_GAP.apart ** 2) return;
    const a = root(p);
    const b = root(n);
    if (a !== b) parent[a] = b;
  };
  // Each pixel with the four neighbours already walked.
  for (let p = 0; p < from.length; p += 1) {
    const own = from[p] as number;
    if (own === -1) continue;
    const x = p % width;
    if (x > 0) join(p, own, p - 1);
    if (p < width) continue;
    join(p, own, p - width);
    if (x > 0) join(p, own, p - width - 1);
    if (x + 1 < width) join(p, own, p - width + 1);
  }
  const ids = new Map<number, number>();
  const sizes: number[] = [];
  const of = new Int32Array(from.length).fill(-1);
  for (let p = 0; p < from.length; p += 1) {
    if (from[p] === -1) continue;
    const at = root(p);
    let id = ids.get(at);
    if (id === undefined) {
      id = sizes.length;
      ids.set(at, id);
      sizes.push(0);
    }
    of[p] = id;
    sizes[id] = (sizes[id] as number) + 1;
  }
  return { of, sizes };
}

/**
 * Which regions lie wholly inside another an odd number of times, and so are left open. A region is
 * inside another when `INSIDE` of its edge meets it, what already lies inside the region not
 * counted: a flower's petals inside its black lines, a star on a disc. What lies inside an opened
 * region is ink again. A region under the dirt size has no say.
 */
function openRegions(of: Int32Array, sizes: number[], width: number): boolean[] {
  const least = of.length * DIRT;
  /** For each region, how much of its edge meets each other region; -1 is the ground. */
  const edges = sizes.map(() => new Map<number, number>());
  const touch = (a: number, b: number) => {
    if (a < 0 || (sizes[a] as number) < least) return;
    if (b >= 0 && (sizes[b] as number) < least) return;
    const list = edges[a] as Map<number, number>;
    list.set(b, (list.get(b) ?? 0) + 1);
  };
  const border = (a: number, b: number) => {
    if (a === b) return;
    touch(a, b);
    touch(b, a);
  };
  for (let p = 0; p < of.length; p += 1) {
    if ((p + 1) % width !== 0) border(of[p] as number, of[p + 1] as number);
    if (p + width < of.length) border(of[p] as number, of[p + width] as number);
  }
  const holder = sizes.map(() => -1);
  const order = sizes
    .map((_, id) => id)
    .sort((a, b) => (sizes[a] as number) - (sizes[b] as number));
  const within = (id: number, other: number) => {
    for (let at = holder[id] as number; at !== -1; at = holder[at] as number) {
      if (at === other) return true;
    }
    return false;
  };
  for (let found = true; found;) {
    found = false;
    for (const id of order) {
      if (holder[id] !== -1) continue;
      let total = 0;
      let most = 0;
      let other = -1;
      for (const [n, length] of edges[id] as Map<number, number>) {
        if (n >= 0 && within(n, id)) continue;
        total += length;
        if (n >= 0 && length > most) {
          most = length;
          other = n;
        }
      }
      if (other === -1 || most < total * INSIDE || within(other, id)) continue;
      holder[id] = other;
      found = true;
    }
  }
  return sizes.map((_, id) => {
    let depth = 0;
    for (let at = holder[id] as number; at !== -1; at = holder[at] as number) depth += 1;
    return depth % 2 === 1;
  });
}

/**
 * Makes ground of the colours that lie inside another, with the edge where the drawing's own is:
 * half way between the two colours. Gives back the meetings that are left for a gap, those of two
 * inked colours, and whether anything was opened.
 */
function openInside(
  field: Float32Array,
  width: number,
  height: number,
  colours: Uint8ClampedArray,
  { meets, from }: { meets: Meet[]; from: Int32Array },
) {
  // One colour, or colours that never touch: nothing lies inside another.
  if (meets.length === 0) return { meets, opened: false };
  const { of, sizes } = regionsOf(colours, from, width);
  const open = openRegions(of, sizes, width);
  if (!open.includes(true)) return { meets, opened: false };
  const isOpen = (p: number) => open[of[p] as number] === true;
  const nearest = new Float32Array(field.length).fill(Infinity);
  const mine = new Int32Array(field.length).fill(-1);
  const gapped: Meet[] = [];
  meets.forEach((m, i) => {
    if (!isOpen(m.a) && !isOpen(m.b)) gapped.push(m);
    if (isOpen(m.a) === isOpen(m.b)) return;
    for (let y = Math.max(0, Math.ceil(m.y - 3)); y <= Math.min(height - 1, m.y + 3); y += 1) {
      for (let x = Math.max(0, Math.ceil(m.x - 3)); x <= Math.min(width - 1, m.x + 3); x += 1) {
        const p = y * width + x;
        const d = (x - m.x) ** 2 + (y - m.y) ** 2;
        if (d >= (nearest[p] as number)) continue;
        nearest[p] = d;
        mine[p] = i;
      }
    }
  });
  for (let p = 0; p < field.length; p += 1) {
    const i = mine[p] as number;
    if (i !== -1) {
      const m = meets[i] as Meet;
      const [hole, ink] = isOpen(m.a) ? [m.a, m.b] : [m.b, m.a];
      // How far the pixel's colour is from the opened one towards the ink's, 0 to 1.
      let dot = 0;
      for (let c = 0; c < 3; c += 1) {
        const at = colours[hole * 3 + c] as number;
        dot += ((colours[p * 3 + c] as number) - at) * ((colours[ink * 3 + c] as number) - at);
      }
      const mix = Math.max(0, dot / colourDistance(colours, hole, ink));
      if (mix < (field[p] as number)) field[p] = mix;
    } else if (of[p] !== -1 && isOpen(p)) {
      // Not a thin line of another colour that has no flat pixel of its own.
      if (colourDistance(colours, p, from[p] as number) < LOGO_COLOUR_GAP.apart ** 2) field[p] = 0;
    }
  }
  return { meets: gapped, opened: true };
}

/**
 * Lowers each meeting's two numbers until none is more than `GAP_SLOPE` per pixel above that of a
 * meeting beside it, so a number changes only slowly along the line, also where the room jumps.
 */
function tapered(meets: Meet[], values: Float32Array): Float32Array {
  const near = 2;
  const cellOf = (x: number, y: number) => Math.floor(y / near) * 4096 + Math.floor(x / near);
  const cells = new Map<number, number[]>();
  meets.forEach((m, i) => {
    const cell = cellOf(m.x, m.y);
    const list = cells.get(cell);
    if (list) list.push(i);
    else cells.set(cell, [i]);
  });
  const out = values.slice();
  // Lowest first, in steps of a tenth of a pixel, so that a number is passed on once or twice.
  const steps: number[][] = [];
  const queue = (at: number) => (steps[Math.floor((out[at] as number) * 10)] ??= []).push(at);
  for (let at = 0; at < out.length; at += 1) queue(at);
  for (let step = 0; step < steps.length; step += 1) {
    const list = steps[step] ?? [];
    for (let k = 0; k < list.length; k += 1) {
      const at = list[k] as number;
      const value = out[at] as number;
      if (Math.floor(value * 10) !== step) continue;
      const m = meets[at >> 1] as Meet;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          for (const j of cells.get(cellOf(m.x + dx * near, m.y + dy * near)) ?? []) {
            const o = meets[j] as Meet;
            const distance = (o.x - m.x) ** 2 + (o.y - m.y) ** 2;
            if (distance > near * near) continue;
            const turned = m.nx * o.nx + m.ny * o.ny < 0 ? 1 : 0;
            const next = j * 2 + ((at & 1) ^ turned);
            const bound = value + GAP_SLOPE * Math.sqrt(distance);
            if ((out[next] as number) <= bound + 1e-3) continue;
            out[next] = bound;
            queue(next);
          }
        }
      }
    }
  }
  return out;
}

/**
 * Takes a gap out of the field at each meeting. A colour's room is half of what it has over one gap.
 * Each gives up to half a gap, as far as it has the room, and the other gives what is then missing,
 * as far as it has it, so a narrow colour keeps its width; where neither has room the gap runs out.
 */
function openGaps(
  field: Float32Array,
  width: number,
  height: number,
  colours: Uint8ClampedArray,
  { meets, from }: { meets: Meet[]; from: Int32Array },
  gap: number,
): boolean {
  /** How far the colour of `own` goes from the meeting, one way, up to three gaps. */
  const reach = (m: Meet, way: 1 | -1, own: number) => {
    let d = 2;
    // In quarters of a pixel, so that a room that grows slowly does not grow in steps.
    for (; d < 3 * gap; d += 0.25) {
      const x = Math.round(m.x + way * m.nx * d);
      const y = Math.round(m.y + way * m.ny * d);
      if (x < 0 || y < 0 || x >= width || y >= height) break;
      const flat = from[y * width + x] as number;
      if (flat === -1 || colourDistance(colours, flat, own) >= LOGO_COLOUR_GAP.apart ** 2) break;
    }
    return d - 0.125;
  };
  const spares = new Float32Array(meets.length * 2);
  meets.forEach((m, i) => {
    spares[i * 2] = Math.min(gap, Math.max(0, (reach(m, -1, m.a) - gap) / 2));
    spares[i * 2 + 1] = Math.min(gap, Math.max(0, (reach(m, 1, m.b) - gap) / 2));
  });
  // Evened over the meetings within a gap: first the least, so no narrow place is cut, then held to
  // a slope along the line and taken as a mean, so an edge neither steps nor jumps.
  const held = tapered(meets, evened(meets, spares, 2, Math.min));
  const even = evened(meets, held, gap);
  const nearest = new Float32Array(field.length).fill(Infinity);
  const mine = new Int32Array(field.length).fill(-1);
  const gives = new Float32Array(meets.length * 2);
  meets.forEach((m, i) => {
    const spareA = even[i * 2] as number;
    const spareB = even[i * 2 + 1] as number;
    const a = Math.min(spareA, gap - Math.min(spareB, gap / 2));
    const b = Math.min(spareB, gap - Math.min(spareA, gap / 2));
    if (a <= 0 && b <= 0) return;
    gives[i * 2] = a;
    gives[i * 2 + 1] = b;
    const far = Math.max(a, b) + 1.5;
    for (let y = Math.max(0, Math.ceil(m.y - far)); y <= Math.min(height - 1, m.y + far); y += 1) {
      for (let x = Math.max(0, Math.ceil(m.x - far)); x <= Math.min(width - 1, m.x + far); x += 1) {
        const p = y * width + x;
        const d = (x - m.x) ** 2 + (y - m.y) ** 2;
        if (d >= (nearest[p] as number)) continue;
        nearest[p] = d;
        mine[p] = i;
      }
    }
  });
  let opened = false;
  for (let p = 0; p < field.length; p += 1) {
    const i = mine[p] as number;
    if (i === -1) continue;
    const m = meets[i] as Meet;
    const x = (p % width) - m.x;
    const y = Math.floor(p / width) - m.y;
    // How far the pixel stands across the line: below 0 on the first colour's side.
    const across = x * m.nx + y * m.ny;
    const past = Math.max(0, (nearest[p] as number) - across * across - 0.25);
    const s = (across < 0 ? -1 : 1) * Math.sqrt(across * across + past);
    // The outline is drawn where the field is `ISO`: at `a` before the line and `b` past it.
    const most = Math.max(
      0,
      ISO + Math.max(-(gives[i * 2] as number) - s, s - (gives[i * 2 + 1] as number)),
    );
    if ((field[p] as number) <= most) continue;
    if ((field[p] as number) >= ISO && most < ISO) opened = true;
    field[p] = most;
  }
  return opened;
}

/**
 * A connected part of the ink: its box in pixels, both ends inside it, and `edge`, some pixels of
 * its outline as x, y, x, y, to measure how far parts stand from each other.
 */
type Part = {
  id: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  area: number;
  edge: number[];
};
/**
 * How many pixels of its outline a part is measured by, at most, and about how many all parts have
 * together: a picture of many parts is measured by fewer each, so the work stays bounded.
 */
const EDGE_POINTS = 96;
const EDGE_POINTS_ALL = 3000;

/** The connected parts (8 neighbours); dirt is taken out of the field. Null past the bound. */
function partsOf(field: Float32Array, width: number, height: number) {
  const label = new Int32Array(field.length);
  const stack = new Int32Array(field.length);
  const parts: Part[] = [];
  const outlines: number[][] = [];
  let id = 0;
  for (let start = 0; start < field.length; start += 1) {
    if (label[start] !== 0 || (field[start] as number) < 0.5) continue;
    id += 1;
    let top = 0;
    stack[top++] = start;
    label[start] = id;
    const part = { id, x0: width, y0: height, x1: 0, y1: 0, area: 0, edge: [] as number[] };
    const edge: number[] = [];
    while (top > 0) {
      const p = stack[--top] as number;
      const x = p % width;
      const y = (p - x) / width;
      part.area += 1;
      if (x < part.x0) part.x0 = x;
      if (x > part.x1) part.x1 = x;
      if (y < part.y0) part.y0 = y;
      if (y > part.y1) part.y1 = y;
      const inner =
        x > 0 &&
        x < width - 1 &&
        y > 0 &&
        y < height - 1 &&
        (field[p - 1] as number) >= 0.5 &&
        (field[p + 1] as number) >= 0.5 &&
        (field[p - width] as number) >= 0.5 &&
        (field[p + width] as number) >= 0.5;
      if (!inner) edge.push(p);
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny += 1) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx += 1) {
          const n = ny * width + nx;
          if (label[n] !== 0 || (field[n] as number) < 0.5) continue;
          label[n] = id;
          stack[top++] = n;
        }
      }
    }
    if (part.area >= field.length * DIRT) {
      parts.push(part);
      outlines.push(edge);
      if (parts.length > LOGO_BOUNDS.parts) return null;
    }
  }
  const points = Math.min(EDGE_POINTS, Math.ceil(EDGE_POINTS_ALL / parts.length));
  parts.forEach((part, i) => {
    const edge = outlines[i] as number[];
    const step = Math.max(1, edge.length / points);
    for (let k = 0; k < edge.length; k += step) {
      const q = edge[Math.floor(k)] as number;
      part.edge.push(q % width, Math.floor(q / width));
    }
  });
  const kept = new Set(parts.map((p) => p.id));
  for (let p = 0; p < field.length; p += 1) {
    if (label[p] !== 0 && !kept.has(label[p] as number)) field[p] = 0;
  }
  return { parts, label };
}

function onWhite(ink: Float32Array, width: number, height: number): boolean {
  let edge = 0;
  let inked = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (x > 1 && x < width - 2 && y > 1 && y < height - 2) continue;
      edge += 1;
      if ((ink[y * width + x] as number) >= PALE_INK) inked += 1;
    }
  }
  return inked <= edge * BORDER_INK_SHARE;
}

/** A photo's ink is rough deep inside its shapes; a logo's is flat there. */
function isPhoto(field: Float32Array, flat: Uint8Array, width: number): boolean {
  let deep = 0;
  let rough = 0;
  const around = [-2, 2, -2 * width, 2 * width];
  for (let p = 2 * width; p < field.length - 2 * width; p += 1) {
    if ((field[p] as number) < 0.5 || around.some((step) => !((field[p + step] as number) >= 0.5)))
      continue;
    deep += 1;
    if (flat[p] === 0) rough += 1;
  }
  return deep >= DEEP_PIXELS && rough > deep * ROUGH_SHARE;
}

const middle = (values: number[]) =>
  [...values].sort((a, b) => a - b)[values.length >> 1] as number;

function boundsOf(parts: Part[]) {
  return {
    x0: Math.min(...parts.map((p) => p.x0)),
    y0: Math.min(...parts.map((p) => p.y0)),
    x1: Math.max(...parts.map((p) => p.x1)),
    y1: Math.max(...parts.map((p) => p.y1)),
  };
}

type Line = { top: number; base: number };

/**
 * The split, or why there is none. `name` is the parts read as the name (none for a whole), `line`
 * the line of letters the measures come from, `lines` every line of the name.
 */
type Reading = { line: Line | null; lines: Line[] } &
  /** `joined`: all letters touch, so the line is the whole word's and measures no letter. */
  (
    | { symbol: Part[]; name: Part[]; rows: Part[][]; joined?: boolean; reason?: undefined }
    | { reason: LogoWholeReason }
  );

const notClear: Reading = { reason: "not-clear", line: null, lines: [] };

/** The longest line of parts of like height and foot (the trial's test). */
function longestLine(parts: Part[]): Part[] {
  let best: Part[] = [];
  for (const seed of parts) {
    const h = seed.y1 - seed.y0;
    const line = parts.filter((p) => {
      const ph = p.y1 - p.y0;
      return ph > h * SMALL_PART && ph < h * 1.5 && Math.abs(p.y1 - seed.y1) < h * ON_FOOT;
    });
    if (line.length > best.length) best = line;
  }
  return best;
}

/** Where the letters of a line stand, by the middle height and foot of its parts. */
function measureOf(line: Part[]) {
  const height = middle(line.map((p) => p.y1 - p.y0));
  const base = middle(line.map((p) => p.y1));
  return {
    height,
    width: middle(line.map((p) => p.x1 - p.x0)),
    top: base - height,
    base,
    x0: Math.min(...line.map((p) => p.x0)),
    x1: Math.max(...line.map((p) => p.x1)),
  };
}

/** How many letters a written name shows on its lines: no marks over or under, no sign, no space. */
const lettersIn = (name: string) => name.match(/[\p{L}\p{N}]/gu)?.length ?? 0;

/**
 * The parts a written name is drawn with: `letters` as high as a letter, `marks` smaller ones. ะ is
 * two small parts and แ two letters; ำ ญ ฐ and the dots of i and j bring a small one each, as every
 * tone mark, vowel over or under a letter and sign does.
 */
function writtenOf(name: string) {
  const text = name.normalize("NFD");
  const count = (form: RegExp) => text.match(form)?.length ?? 0;
  const letters = count(/[\p{L}\p{N}&]/gu) - count(/ะ/g) + count(/แ/g);
  const marks =
    count(/\p{M}/gu) + count(/[ijำญฐ]/g) + count(/[^\p{L}\p{M}\p{N}\s&]/gu) + 2 * count(/ะ/g);
  const words = name.trim().split(/\s+/);
  const loneWord =
    words.length > 1 && [words[0], words.at(-1)].some((w) => lettersIn(w as string) === 1);
  return letters > 0 ? { letters, marks, loneWord } : null;
}
type Written = NonNullable<ReturnType<typeof writtenOf>>;

/**
 * Whether the parts of a row are marks of a line: each small enough, and so placed, that it can be
 * one over or under its letters, and no two as close as letters stand, within their own height.
 */
function areMarksOf(row: Part[], { height, top, base, x0, x1 }: ReturnType<typeof measureOf>) {
  const own = measureOf(row).height;
  const apart = [...row].sort(byLeft).every((p, i, all) => {
    const before = all[i - 1];
    return !before || p.x0 - before.x1 > own;
  });
  return (
    apart &&
    row.every(
      (p) =>
        p.y1 - p.y0 < height * SMALL_PART &&
        p.x1 > x0 &&
        p.x0 < x1 &&
        p.y1 > top - height * 0.9 &&
        p.y0 < base + height * 0.7,
    )
  );
}

/**
 * The other lines of a name, when its longest line holds under 0.8 of the written name's letters:
 * the nearest line that fits, one at a time, until enough letters are found or none fits. What can
 * all be the marks of a line already found, no more of them than the name has `marks`, is no line.
 */
function otherLines(parts: Part[], first: Part[], expected: number, marks: number): Part[][] {
  const enough = expected * 0.8;
  if (first.length >= enough) return [];
  const main = measureOf(first);
  // Not the middle height: in a mixed-case line that is a small letter.
  const tallest = Math.max(...first.map((p) => p.y1 - p.y0));
  const candidates: Part[][] = [];
  let rest = parts.filter((p) => !first.includes(p));
  for (;;) {
    const line = longestLine(rest);
    if (line.length < 2) break;
    candidates.push(line);
    rest = rest.filter((p) => !line.includes(p));
  }
  const lines: Part[][] = [];
  const found = [main];
  let letters = first.length;
  while (letters < enough) {
    let nearest = -1;
    let least = Infinity;
    candidates.forEach((line, i) => {
      const m = measureOf(line);
      const { least: low, most: high } = LINE_HEIGHTS;
      if (m.height < tallest * low || m.height > tallest * high) return;
      if (m.x0 > main.x1 || m.x1 < main.x0) return;
      if (line.length <= marks && found.some((f) => areMarksOf(line, f))) return;
      const centre = (m.top + m.base) / 2;
      for (const f of found) {
        // Another line: its middle stands over or under the line it is near.
        const gap = Math.max(m.top - f.base, f.top - m.base);
        const apart = centre < f.top || centre > f.base;
        if (apart && gap < LINE_APART * Math.max(m.height, f.height) && gap < least) {
          nearest = i;
          least = gap;
        }
      }
    });
    if (nearest < 0) break;
    const [line] = candidates.splice(nearest, 1) as [Part[]];
    lines.push(line);
    found.push(measureOf(line));
    letters += line.length;
  }
  return lines;
}

/**
 * Adds to `named` the marks, vowels, dots and tails near one line of letters, and the letters that
 * stand on its foot but are no part of the line: a tall one, a wide one, one with a tail.
 */
function joinMarks(named: Set<Part>, line: Part[], parts: Part[]): void {
  const { height, width, top, base, ...across } = measureOf(line);
  let { x0, x1 } = across;
  for (let grown = true; grown;) {
    grown = false;
    for (const p of parts) {
      if (named.has(p)) continue;
      const h = p.y1 - p.y0;
      const narrow = p.x1 - p.x0 <= width * 1.35;
      const over = p.x0 > x0 - width * 0.3 && p.x1 < x1 + width * 0.3;
      const next = p.x1 > x0 - width && p.x0 < x1 + width;
      const mark = p.y1 > top - height * 0.9 && p.y0 < base + height * 0.7;
      const inBand = Math.min(p.y1, base) - Math.max(p.y0, top) > h * 0.5;
      const onFoot = Math.abs(p.y1 - base) < height * ON_FOOT;
      const tail = Math.abs(p.y0 - top) < height * ON_FOOT && p.y1 > base;
      const letter = next && h < height * LETTER_TALLEST && (onFoot || tail || (narrow && inBand));
      if (letter || (narrow && over && mark && h < height * MARK_TALLEST)) {
        named.add(p);
        x0 = Math.min(x0, p.x0);
        x1 = Math.max(x1, p.x1);
        grown = true;
      }
    }
  }
}

/**
 * The line of a name's letters in pixels: the median top and foot of the tall ones. Where tails are
 * the most, the foot is that of the letters without them: the highest foot that two letters share,
 * or one letter whose top the letters with tails share.
 */
function lineOfLetters(parts: Part[]): Line {
  const tallest = Math.max(...parts.map((p) => p.y1 - p.y0));
  // A letter far over the others, such as ใ, must not leave them out.
  const usual = middle(parts.map((p) => p.y1 - p.y0).filter((h) => h >= tallest * 0.4));
  const tall = parts.filter((p) => p.y1 - p.y0 >= Math.min(tallest, usual * 1.5) * 0.6);
  const top = middle(tall.map((p) => p.y0));
  const base = middle(tall.map((p) => p.y1));
  const near = (base - top) * ON_FOOT;
  // A drawing inside a letter stands on no foot of its own.
  const own = tall.filter((p) => tall.every((q) => q === p || q.x1 < p.x0 || q.x0 > p.x1));
  for (const p of own.sort((a, b) => a.y1 - b.y1)) {
    if (p.y1 >= base - near) break;
    const stand = tall.filter((q) => Math.abs(q.y1 - p.y1) < near / 2);
    const tails = tall.filter((q) => q.y1 > p.y1 + near && Math.abs(q.y0 - p.y0) < near);
    if (stand.length > 1 || tails.length > 0)
      return { top, base: middle(stand.map((q) => q.y1)) + 1 };
  }
  return { top, base: base + 1 };
}

/** How many of a name's parts are letters; the others are its marks, dots and signs. */
function lettersAmong(named: Part[], lines: Line[]): number {
  return named.filter((p) => {
    const centre = (p.y0 + p.y1) / 2;
    const from = ({ top, base }: Line) => Math.abs(centre - (top + base) / 2);
    const own = lines.reduce((best, line) => (from(line) < from(best) ? line : best));
    const height = own.base - own.top;
    // A letter stands in its line: what stands over or under it is a mark, whatever its size.
    const within = Math.min(p.y1, own.base) - Math.max(p.y0, own.top);
    return p.y1 - p.y0 >= height * SMALL_PART && within >= height * IN_LINE;
  }).length;
}

/**
 * Whether the parts read as the name are those the written name is drawn with. `joined` allows
 * letters that touch: false for the trial's band, which is there for them.
 */
function isWritten(
  named: Part[],
  rest: Part[],
  lines: Part[][],
  written: Written,
  joined: boolean,
): boolean {
  const measured = lines.map((line) => {
    const { top, base } = lineOfLetters(line);
    return { top, base, height: base - top };
  });
  const letters = lettersAmong(named, measured);
  const marks = named.length - letters;
  if (marks < written.marks) {
    const n = boundsOf(named);
    const strayed = rest.some((p) => {
      const away = (line: (typeof measured)[number]) =>
        p.y1 - p.y0 < line.height * MARK_TALLEST &&
        Math.max(line.top - p.y1, p.y0 - line.base) < line.height * MARK_AWAY;
      return p.x1 > n.x0 && p.x0 < n.x1 && measured.some(away);
    });
    if (strayed) return false;
  }
  if (joined && letters < written.letters) {
    const n = boundsOf(named);
    const near = written.loneWord ? LOST_NEAR_WORD : LOST_NEAR;
    const lost = rest.some((p) =>
      measured.some(
        ({ top, base, height }) =>
          p.y0 <= top + height * ON_FOOT &&
          p.y1 >= base - height * ON_FOOT &&
          p.y1 - p.y0 < height * LOST_TALLEST &&
          p.x1 > n.x0 - height * near &&
          p.x0 < n.x1 + height * near,
      ),
    );
    if (lost) return false;
  }
  const least = joined ? written.letters * (1 - LETTERS_JOINED) : 0;
  return letters >= least && letters <= written.letters && marks <= written.marks + MARKS_OVER;
}

/** Whether another row of the parts could be a line of letters, at least `least` long. */
function otherRow(rest: Part[], row: Part[], least: number): boolean {
  const second = longestLine(rest);
  if (second.length < least) return false;
  const ratio = measureOf(second).height / measureOf(row).height;
  return ratio >= RIVAL_HEIGHTS.least && ratio <= RIVAL_HEIGHTS.most;
}

/** Whether `count` parts of the symbol stand side by side, as the letters of a second row would. */
function sideBySide(rest: Part[], count: number, height: number): boolean {
  const sized = rest.filter((p) => {
    const ratio = (p.y1 - p.y0) / height;
    return ratio >= RIVAL_HEIGHTS.least && ratio <= RIVAL_HEIGHTS.most;
  });
  return sized.some((seed) => {
    const middleY = (seed.y0 + seed.y1) / 2;
    let end = -Infinity;
    let found = 0;
    for (const p of sized.filter((q) => q.y0 <= middleY && q.y1 >= middleY).sort(byLeft)) {
      if (p.x0 <= end) continue;
      found += 1;
      end = p.x1;
    }
    return found >= count;
  });
}
const byLeft = (a: Part, b: Part) => a.x0 - b.x0;

/** Whether the nearest part to `p`, ink to ink, is one of `other` and not one of `one`. */
function nearerAcross(p: Part, one: Part[], other: Part[]): boolean {
  // A part drawn inside another of its side, a dot in its ring, belongs to it however far it is.
  const inside = (a: Part, b: Part) => a.x0 >= b.x0 && a.x1 <= b.x1 && a.y0 >= b.y0 && a.y1 <= b.y1;
  if (one.some((q) => q !== p && (inside(p, q) || inside(q, p)))) return false;
  let best = Infinity;
  let across = false;
  /** The empty distance between two boxes, squared: no two pixels of the parts are nearer. */
  const least = (q: Part) =>
    Math.max(0, q.x0 - p.x1, p.x0 - q.x1) ** 2 + Math.max(0, q.y0 - p.y1, p.y0 - q.y1) ** 2;
  for (const [side, isAcross] of [
    [one, false],
    [other, true],
  ] as const) {
    for (const q of side) {
      if (q === p || least(q) * (isAcross ? NEARER * NEARER : 1) >= best) continue;
      for (let i = 0; i < p.edge.length; i += 2) {
        for (let j = 0; j < q.edge.length; j += 2) {
          const dx = (p.edge[i] as number) - (q.edge[j] as number);
          const dy = (p.edge[i + 1] as number) - (q.edge[j + 1] as number);
          const d = (dx * dx + dy * dy) * (isAcross ? NEARER * NEARER : 1);
          if (d < best) {
            best = d;
            across = isAcross;
          }
        }
      }
    }
  }
  return across;
}

/**
 * Whether some part stands nearer the other side than the rest of its own: then counting has filled
 * a place with a part that does not belong there. A side of one part has no rest to measure.
 */
function strays(one: Part[], other: Part[]): boolean {
  return one.length > 1 && one.some((p) => nearerAcross(p, one, other));
}

/** How many gaps of a line are as wide as a space between words. */
function wideGaps(line: Part[]): number {
  const { height } = measureOf(line);
  const gaps: number[] = [];
  let end = -Infinity;
  for (const p of [...line].sort(byLeft)) {
    if (end > -Infinity && p.x0 > end) gaps.push(p.x0 - end);
    end = Math.max(end, p.x1);
  }
  if (gaps.length < 2) return 0;
  const usual = middle(gaps);
  return gaps.filter((g) => g > height * GAP_WIDE && g > usual * GAP_OUTSTANDING).length;
}

/**
 * Whether a row of three parts or more reads the same from both ends, in the sizes of its parts:
 * dots, drops, petals and the pieces of a croissant do, the letters of a name seldom.
 */
function mirrored(row: Part[]): boolean {
  const sorted = [...row].sort(byLeft);
  const same = (a: number, b: number) => Math.abs(a - b) <= SAME_SIZE * Math.max(a, b) + 2;
  return (
    sorted.length >= 3 &&
    sorted.every((p, i) => {
      const q = sorted[sorted.length - 1 - i] as Part;
      return same(p.x1 - p.x0, q.x1 - q.x0) && same(p.y1 - p.y0, q.y1 - q.y0);
    })
  );
}

/**
 * The last question before a split is sure: may what is left in the symbol, or what is taken as
 * letters, be the name or a line of it? A name is read in no more lines than it has words. While
 * letters of it are not found (a joined word is one part), the symbol must hold no row of parts
 * and be no wide thing, as a name is. And where parts fill the count of a name read in
 * several lines, the symbol must hold no row as long as the shortest of them: that row may be the
 * line, and the parts in its place the drawing's. A line that reads the same from both ends may be
 * the drawing's and the symbol the name, and so may one too narrow for its letters. Last, a symbol
 * wholly within a line of the letters may be one of them.
 */
function mayHoldName(read: Extract<Reading, { symbol: Part[] }>, name: string): boolean {
  const written = writtenOf(name);
  if (written === null) return false;
  const words = name.trim().split(/\s+/).length;
  if (read.rows.length > words) return true;
  if (read.rows.length === 1 && mirrored(read.name)) return true;
  // A far larger drawing beside the line must not hide it: only what is sized like it is looked at.
  const row = read.rows[0] as Part[];
  const { height } = measureOf(row);
  // Three letters side by side are a wide thing: the bars of a chart are not.
  const across = boundsOf(read.name);
  if (written.letters >= 3 && across.x1 - across.x0 < height * NAME_WIDE) return true;
  // What lies wholly within a line of the letters may be one of them, as a last "o".
  const drawn = boundsOf(read.symbol);
  const off = height * ON_FOOT;
  if (read.lines.some((l) => drawn.y0 >= l.top - off && drawn.y1 <= l.base + off)) return true;
  const sized = read.symbol.filter((p) => {
    const ratio = (p.y1 - p.y0) / height;
    return ratio >= RIVAL_HEIGHTS.least && ratio <= RIVAL_HEIGHTS.most;
  });
  if (lettersAmong(read.name, read.lines) < written.letters) {
    // A split by the empty band has no rows to go by: for a name of several words, one part as
    // wide as a word is enough.
    const word = (p: Part) => isWide([p]) && p.x1 - p.x0 >= height * WORD_WIDE;
    const left = !!read.joined && words > 1 && sized.some(word);
    return isWide(read.symbol) || otherRow(sized, row, 2) || left;
  }
  const shortest = Math.min(...read.rows.map((r) => r.length));
  return read.rows.length > 1 && otherRow(sized, row, Math.max(3, shortest));
}

/**
 * A split that the parts themselves or the written name speak against (tech.md, points 6, 7 and 9).
 * Every split the cut gives passes here.
 */
function doubtful(read: Reading, name: string): boolean {
  if (read.reason !== undefined) return false;
  if (strays(read.name, read.symbol) || strays(read.symbol, read.name)) return true;
  if (mayHoldName(read, name)) return true;
  if (name.trim() === "") return false;
  const spaces = name.trim().split(/\s+/).length - 1;
  return read.rows.reduce((sum, row) => sum + wideGaps(row), 0) > spaces;
}

/**
 * Letters stand on one line and have about one height. Thai marks and vowels, the dot of an i and
 * the tail of a j stand over, under or through that line and are no wider than a letter. What is
 * left is the symbol; none is left for a name alone. Null when no line is found. The trial's rule,
 * with more lines when the written name asks for them, and no split where the reading does not agree
 * with itself or with that name.
 */
function byLetters(parts: Part[], name: string, alone = false): Reading | null {
  const best = longestLine(parts);
  if (best.length < 2) return null;
  const marks = writtenOf(name)?.marks ?? 0;
  const all = [best, ...otherLines(parts, best, lettersIn(name), marks)];
  const named = new Set(all.flat());
  // Each line with the marks and letters that join it.
  const groups = all.map((line) => {
    const before = named.size;
    joinMarks(named, line, parts);
    return [...line, ...[...named].slice(before)];
  });
  const lines = groups.map(lineOfLetters);
  const line = lines[0] as Line;
  const symbol = parts.filter((p) => !named.has(p));
  const written = writtenOf(name);
  // A name inside its symbol is one badge: the empty frame alone is not a symbol.
  const inside = () => {
    const s = boundsOf(symbol);
    const n = boundsOf([...named]);
    return n.x0 >= s.x0 && n.x1 <= s.x1 && n.y0 >= s.y0 && n.y1 <= s.y1;
  };
  if (symbol.length === 0 || (alone && !inside())) {
    const count = named.size;
    const far =
      written !== null &&
      (count < written.letters * FAR_UNDER || count > (written.letters + written.marks) * FAR_OVER);
    return far
      ? { reason: "name-alone", line: null, lines: [] }
      : { reason: "name-alone", line, lines };
  }
  if (inside()) {
    // The row may be the symbol's own, or the holes of white letters: then it measures no letters.
    const own = written
      ? isWritten([...named], symbol, groups, written, true)
      : !otherRow(symbol, best, 2);
    return own ? { reason: "badge", line, lines } : { reason: "badge", line: null, lines: [] };
  }
  // Two rows that match as well: either could be the name.
  if (otherRow(symbol, best, best.length)) return notClear;
  if (written && !isWritten([...named], symbol, groups, written, true)) return notClear;
  if (
    written &&
    written.letters >= 3 &&
    sideBySide(symbol, written.letters, measureOf(best).height)
  )
    return notClear;
  return { symbol, name: [...named], line, lines, rows: groups };
}

/**
 * The widest empty band across one axis: the parts before and after it, and how wide the next
 * widest is against it. Null when no band is wider than 3% of the drawing.
 */
function bandOf(parts: Part[], from: "x0" | "y0", to: "x1" | "y1") {
  const whole = boundsOf(parts);
  const sorted = [...parts].sort((a, b) => a[from] - b[from]);
  let cut = 0;
  let widest = (whole[to] - whole[from]) * 0.03;
  let next = 0;
  let end = (sorted[0] as Part)[to];
  for (let i = 1; i < sorted.length; i += 1) {
    const band = (sorted[i] as Part)[from] - end;
    if (band > widest) {
      if (cut > 0) next = widest;
      widest = band;
      cut = i;
    } else if (band > next) next = band;
    end = Math.max(end, (sorted[i] as Part)[to]);
  }
  if (cut === 0) return null;
  return { before: sorted.slice(0, cut), after: sorted.slice(cut), rival: next / widest };
}

/** A name is a wide thing: at least `NAME_WIDE` times as wide as high. */
const isWide = (parts: Part[]) => {
  const box = boundsOf(parts);
  return (box.x1 - box.x0) / (box.y1 - box.y0) >= NAME_WIDE;
};

/**
 * For letters that touch: one empty band between a symbol and a wide name, under or after it. No
 * letter can be counted here, so it is taken only without doubt (tech.md, point 8): the other side
 * cannot be the name, and no second band is about as wide.
 */
function bySpace(parts: Part[], written: Written | null = null): Reading | null {
  for (const [from, to] of [
    ["y0", "y1"],
    ["x0", "x1"],
  ] as const) {
    const band = bandOf(parts, from, to);
    if (band === null || !isWide(band.after)) continue;
    const { before: symbol, after: name, rival } = band;
    if (written) {
      if (isWide(symbol) || rival >= BAND_RIVAL) return notClear;
      if (!isWritten(name, symbol, [name], written, false)) return notClear;
    }
    const line = lineOfLetters(name);
    return { symbol, name, line, lines: [line], rows: [name], joined: true };
  }
  return null;
}

/** Points along the drawn lines and curves of one loop, in pixels. */
function samplesOf({ start, segments }: Fitted): Point[] {
  const out: Point[] = [start];
  let from = start;
  for (const s of segments) {
    if (s.type === "C") {
      for (let k = 1; k < 16; k += 1) {
        const t = k / 16;
        const u = 1 - t;
        const on = (i: 0 | 1) =>
          u * u * u * from[i] +
          3 * u * u * t * s.c1[i] +
          3 * u * t * t * s.c2[i] +
          t * t * t * s.to[i];
        out.push([on(0), on(1)]);
      }
    }
    out.push(s.to);
    from = s.to;
  }
  return out;
}

/** The box of the drawn lines and curves, in pixels. */
function boxOfShapes(shapes: Fitted[]): LogoBox {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const shape of shapes) {
    for (const [x, y] of samplesOf(shape)) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

const two = (v: number) => Math.round(v * 100) / 100;
/** A browser and a server differ in the last digits of a sum; six decimals are the same in both. */
const six = (v: number) => Math.round(v * 1e6) / 1e6;
const rounded = (b: LogoBox): LogoBox => ({
  x: two(b.x),
  y: two(b.y),
  width: two(b.width),
  height: two(b.height),
});
/** Under this a loop of the outline has no area. */
const AREA_NONE = 1e-6;
/** The area inside a closed line of points. */
function areaOf(points: Point[]): number {
  let sum = 0;
  points.forEach(([x, y], i) => {
    const [u, v] = points[(i + 1) % points.length] as Point;
    sum += x * v - u * y;
  });
  return Math.abs(sum) / 2;
}
/** A piece that draws something: a path, and a box with a width and a height. */
const isDrawn = ({ path, box }: LogoPiece) =>
  path !== "" && Object.values(box).every(Number.isFinite) && box.width > 0 && box.height > 0;

/** Rounded up, so a printed size is never under the rule. */
const up = (v: number, step: number) => Math.ceil(v / step - 1e-9) * step;

function smallestLogo(width: number, letterHeight: number): LogoSize {
  return {
    mm: two(up((width * LOGO_SMALLEST.letterMm) / letterHeight, 0.1)),
    px: up((width * LOGO_SMALLEST.letterPx) / letterHeight, 1),
  };
}

/** The other arrangement of the two pieces, by one fixed rule in letter heights. */
function lockupOf(
  layout: "stacked" | "beside",
  symbol: LogoBox,
  name: LogoBox,
  letters: LogoLetters,
  twoLines: boolean,
): LogoLockup {
  const gap = LOCKUP_RULE.gapLetters * letters.height;
  let width: number;
  let height: number;
  let symbolAt: LogoPlace;
  let nameAt: LogoPlace;
  if (layout === "beside") {
    const low = LOCKUP_RULE.besideSymbolLetters * letters.height;
    // Beside two lines the symbol is as high as the name's box, and level with it.
    const tall = twoLines && name.height > low;
    // Never wider than the name: a flat symbol would be all there is to see.
    const scale = Math.min((tall ? name.height : low) / symbol.height, name.width / symbol.width);
    // Beside one line: the middle of the letters, marks not counted, on the middle of the symbol.
    const lineInName = tall ? name.height / 2 : letters.top + letters.height / 2 - name.y;
    const symbolMiddle = (symbol.height * scale) / 2;
    const top = Math.min(0, symbolMiddle - lineInName);
    symbolAt = { x: 0, y: -top, scale };
    nameAt = { x: symbol.width * scale + gap, y: symbolMiddle - lineInName - top, scale: 1 };
    width = nameAt.x + name.width;
    height = Math.max(symbolAt.y + symbol.height * scale, nameAt.y + name.height);
  } else {
    const scale = Math.min(
      (LOCKUP_RULE.stackedSymbolLetters * letters.height) / symbol.height,
      name.width / symbol.width,
    );
    width = name.width;
    symbolAt = { x: (width - symbol.width * scale) / 2, y: 0, scale };
    nameAt = { x: 0, y: symbol.height * scale + gap, scale: 1 };
    height = nameAt.y + name.height;
  }
  const fit = LOGO_UNITS / Math.max(width, height);
  const place = (p: LogoPlace): LogoPlace => ({
    x: two(p.x * fit),
    y: two(p.y * fit),
    scale: six(p.scale * fit),
  });
  return {
    layout,
    width: two(width * fit),
    height: two(height * fit),
    symbol: place(symbolAt),
    name: place(nameAt),
  };
}

export function cutLogo(
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  /** What the board knows of the picked draft: its logo type and the written name. */
  about?: { nameAlone?: boolean; name?: string },
): LogoKit {
  const none = (reason: LogoNoneReason): LogoKit => ({ status: "none", reason });
  const whole = (v: number) => Number.isInteger(v) && v > 0;
  if (!whole(width) || !whole(height)) return none("bad-input");
  if (Math.max(width, height) > LOGO_BOUNDS.longSidePx) return none("too-large");
  if (rgba.length !== width * height * 4) return none("bad-input");

  const ink = inkOf(rgba, width * height);
  if (!onWhite(ink, width, height)) return none("not-on-white");
  const { field, flat } = fieldOf(ink, width, height);
  if (isPhoto(field, flat, width)) return none("photo");
  const found = partsOf(field, width, height);
  if (found === null) return none("too-detailed");
  const { parts, label } = found;
  if (parts.length === 0) return none("no-ink");
  // After the parts are read, so the gap makes no second part for the split.
  const colours = coloursOf(rgba, width * height);
  const meeting = meetsOf(colours, ink, width, height);
  if (meeting === null) return none("too-detailed");
  const inked = boundsOf(parts);
  const longSide = Math.max(inked.x1 - inked.x0, inked.y1 - inked.y0) + 1;
  const gapPx = Math.max(LOGO_COLOUR_GAP.leastPx, longSide * LOGO_COLOUR_GAP.share);
  const inside = openInside(field, width, height, colours, meeting);
  const left = { meets: inside.meets, from: meeting.from };
  const colourGap = openGaps(field, width, height, colours, left, gapPx);
  const contours: Contour[] | null = contoursOf(field, width, height, LOGO_BOUNDS.outlinePoints);
  if (contours === null) return none("too-detailed");
  // A loop with no area draws nothing, and what a gap or an opening leaves under the dirt size is dirt.
  const smallest = colourGap || inside.opened ? width * height * DIRT : AREA_NONE;
  const shapes = contours
    .map((c) => ({ part: label[c.pixel] as number, shape: fitContour(c.points) }))
    .filter((s) => areaOf(samplesOf(s.shape)) >= smallest);
  if (shapes.length === 0) return none("no-ink");

  const name = about?.name ?? "";
  const written = writtenOf(name);
  // What the picture alone says, then what the written name adds: it never turns a whole into a split.
  let plain: Reading;
  let reading: Reading;
  if (about?.nameAlone) {
    // Never split: the name's lines are only measured.
    const read = byLetters(parts, name, true);
    reading = { reason: "name-alone", line: read?.line ?? null, lines: read?.lines ?? [] };
    plain = reading;
  } else {
    plain = byLetters(parts, "") ?? bySpace(parts) ?? notClear;
    reading = written ? (byLetters(parts, name) ?? bySpace(parts, written) ?? notClear) : plain;
    if (doubtful(reading, name)) reading = notClear;
  }
  const frame = boxOfShapes(shapes.map((s) => s.shape));
  const scale = LOGO_UNITS / Math.max(frame.width, frame.height);
  const toUnits = ([x, y]: Point): Point => [(x - frame.x) * scale, (y - frame.y) * scale];
  const piece = (mine: Array<{ shape: Fitted }>): LogoPiece => {
    const box = boxOfShapes(mine.map((s) => s.shape));
    const [x, y] = toUnits([box.x, box.y]);
    return {
      path: mine.map((s) => pathOf(s.shape, toUnits)).join(""),
      box: rounded({ x, y, width: box.width * scale, height: box.height * scale }),
    };
  };
  const all = piece(shapes);

  const measure = (line: Line | null, lines: Line[]): Measured => {
    /** The height of the lowest letters of all lines of the name, in units: they are lost first. */
    const lowest = Math.min(...lines.map((l) => two((l.base - l.top) * scale)));
    let letters: LogoLetters | null = null;
    if (line !== null && lowest > 0) {
      const top = (line.top - frame.y) * scale;
      const baseline = (line.base - frame.y) * scale;
      letters = {
        height: two(baseline - top),
        top: two(top),
        baseline: two(baseline),
        share: two((baseline - top) / all.box.height),
      };
    }
    return {
      whole: all,
      source: { x: six(frame.x), y: six(frame.y), unitsPerPixel: six(scale) },
      widthToHeight: two(all.box.width / all.box.height),
      colourGap,
      letters,
      clearSpace: letters && two(letters.height * LOGO_CLEAR_SPACE_LETTERS),
      smallest: { logo: letters && smallestLogo(all.box.width, lowest), symbol: null },
    };
  };

  /** The kit of a reading's two pieces, or null: no pieces to give, or they overlap. */
  const splitOf = (read: Reading): LogoKit | null => {
    if (read.reason !== undefined) return null;
    const of = (group: Part[]) => {
      const ids = new Set(group.map((p) => p.id));
      return piece(shapes.filter((s) => ids.has(s.part)));
    };
    const symbol = of(read.symbol);
    const name = of(read.name);
    const measured = measure(read.line, read.lines);
    const { letters } = measured;
    if (!isDrawn(symbol) || !isDrawn(name) || letters === null) return null;
    const s = symbol.box;
    const n = name.box;
    // Stacked when the two centres are further apart down than across, each against the two sizes.
    const apart = (at: "x" | "y", size: "width" | "height") =>
      Math.abs(s[at] + s[size] / 2 - n[at] - n[size] / 2) / (s[size] + n[size]);
    const layout = apart("y", "height") > apart("x", "width") ? "stacked" : "beside";
    const axis = layout === "stacked" ? "y" : "x";
    // The two edges that face each other, the upper or left one first. Stacked, the name's edge is
    // that of its line of letters nearest the symbol.
    const lineEdge = (pick: (...v: number[]) => number, at: "top" | "base") =>
      two((pick(...read.lines.map((l) => l[at])) - frame.y) * scale);
    const [from, to] =
      layout === "stacked"
        ? s.y < n.y
          ? [s.y + s.height, lineEdge(Math.min, "top")]
          : [lineEdge(Math.max, "base"), s.y]
        : s.x < n.x
          ? [s.x + s.width, n.x]
          : [n.x + n.width, s.x];
    const symbolCentreX = two(s.x + s.width / 2);
    const nameCentreX = two(n.x + n.width / 2);
    if (to - from < 0) return null;
    return {
      ...measured,
      // No letter of a joined word can be seen: what was read is the word, only the lockup's measure.
      ...(read.joined && { letters: null, clearSpace: null }),
      status: "split",
      layout,
      smallest: {
        logo: read.joined ? null : measured.smallest.logo,
        symbol: { mm: LOGO_SMALLEST.symbolMm, px: LOGO_SMALLEST.symbolPx },
      },
      symbol,
      name,
      lockup: lockupOf(
        layout === "stacked" ? "beside" : "stacked",
        s,
        n,
        letters,
        read.lines.length > 1,
      ),
      proportions: {
        symbolShare: {
          value: two(s.height / all.box.height),
          top: s.y,
          bottom: two(s.y + s.height),
        },
        gap: {
          value: two(to - from),
          share: two((to - from) / (axis === "y" ? all.box.height : all.box.width)),
          axis,
          from: two(from),
          to: two(to),
        },
        nameToSymbolWidth: two(n.width / s.width),
        centred: Math.abs(symbolCentreX - nameCentreX) < all.box.width * 0.02,
        symbolCentreX,
        nameCentreX,
      },
    };
  };

  // A reading that is whole by the picture alone stays whole. Pieces that cannot be given may still
  // be found with the further line the name asks for.
  const answer = plain.reason === undefined ? splitOf(reading) : null;
  if (answer !== null) return answer;
  let told = reading.reason !== undefined ? reading : plain;
  if (told.reason === undefined) told = notClear;
  // `name-alone` is said of a logo asked for so, or of one the caller knows nothing about.
  if (told.reason === "name-alone" && about && !about.nameAlone) told = notClear;
  return {
    ...measure(told.line, told.lines),
    status: "whole",
    reason: told.reason as LogoWholeReason,
  };
}
