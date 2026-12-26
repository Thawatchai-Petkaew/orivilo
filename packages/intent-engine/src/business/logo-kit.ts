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
      letters: LogoLetters;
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
 * Where two flat colours meet, as places between pixels (x, y, x, y ...). Each inked pixel takes the
 * colour of the nearest flat one within `reachPx`; two neighbours of two colours are a meeting. The
 * white is no colour here, so an edge to the ground never is one. Null past the bound of points.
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
  const two = (a: number, b: number) => {
    let sum = 0;
    for (let c = 0; c < 3; c += 1) {
      sum += ((colours[a * 3 + c] as number) - (colours[b * 3 + c] as number)) ** 2;
    }
    return sum >= LOGO_COLOUR_GAP.apart ** 2;
  };
  const meets: number[] = [];
  for (let p = 0; p < ink.length; p += 1) {
    const own = from[p] as number;
    if (own === -1) continue;
    const x = p % width;
    const y = (p - x) / width;
    const right = x + 1 < width ? (from[p + 1] as number) : -1;
    const under = y + 1 < height ? (from[p + width] as number) : -1;
    if (right !== -1 && two(own, right)) meets.push(x + 0.5, y);
    if (under !== -1 && two(own, under)) meets.push(x, y + 0.5);
    if (meets.length > LOGO_BOUNDS.outlinePoints * 2) return null;
  }
  return meets;
}

/** Takes the ink within half a gap of each meeting place out of the field. True when it did. */
function openGaps(
  field: Float32Array,
  width: number,
  height: number,
  meets: number[],
  gap: number,
): boolean {
  const half = gap / 2;
  let opened = false;
  for (let i = 0; i < meets.length; i += 2) {
    const mx = meets[i] as number;
    const my = meets[i + 1] as number;
    for (
      let y = Math.max(0, Math.ceil(my - half - 1));
      y <= Math.min(height - 1, my + half + 1);
      y += 1
    ) {
      for (
        let x = Math.max(0, Math.ceil(mx - half - 1));
        x <= Math.min(width - 1, mx + half + 1);
        x += 1
      ) {
        const p = y * width + x;
        // The outline is drawn where the field is `ISO`: half a gap from the meeting line.
        const most = Math.max(0, ISO + Math.hypot(x - mx, y - my) - half);
        if ((field[p] as number) <= most) continue;
        if ((field[p] as number) >= ISO && most < ISO) opened = true;
        field[p] = most;
      }
    }
  }
  return opened;
}

/** A connected part of the ink: its box in pixels, both ends inside it. */
type Part = { id: number; x0: number; y0: number; x1: number; y1: number; area: number };

/** The connected parts (8 neighbours); dirt is taken out of the field. Null past the bound. */
function partsOf(field: Float32Array, width: number, height: number) {
  const label = new Int32Array(field.length);
  const stack = new Int32Array(field.length);
  const parts: Part[] = [];
  let id = 0;
  for (let start = 0; start < field.length; start += 1) {
    if (label[start] !== 0 || (field[start] as number) < 0.5) continue;
    id += 1;
    let top = 0;
    stack[top++] = start;
    label[start] = id;
    const part = { id, x0: width, y0: height, x1: 0, y1: 0, area: 0 };
    while (top > 0) {
      const p = stack[--top] as number;
      const x = p % width;
      const y = (p - x) / width;
      part.area += 1;
      if (x < part.x0) part.x0 = x;
      if (x > part.x1) part.x1 = x;
      if (y < part.y0) part.y0 = y;
      if (y > part.y1) part.y1 = y;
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
      if (parts.length > LOGO_BOUNDS.parts) return null;
    }
  }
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

/** The line of the given letters in pixels: the median top and foot of the tall ones. */
function lineOfLetters(parts: Part[]) {
  const tallest = Math.max(...parts.map((p) => p.y1 - p.y0));
  const line = parts.filter((p) => p.y1 - p.y0 >= tallest * 0.6);
  return { top: middle(line.map((p) => p.y0)), base: middle(line.map((p) => p.y1)) + 1 };
}

type Line = { top: number; base: number };

type Reading =
  | { symbol: Part[]; name: Part[]; line: Line; lines: Line[] }
  | { reason: LogoWholeReason; line: Line | null; lines: Line[] };

/** The longest line of parts of like height and foot (the trial's test). */
function longestLine(parts: Part[]): Part[] {
  let best: Part[] = [];
  for (const seed of parts) {
    const h = seed.y1 - seed.y0;
    const line = parts.filter((p) => {
      const ph = p.y1 - p.y0;
      return ph > h * 0.65 && ph < h * 1.5 && Math.abs(p.y1 - seed.y1) < h * 0.22;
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
 * The other lines of a name, when its longest line holds under 0.8 of the written name's letters:
 * the nearest line that fits, one at a time, until enough letters are found or none fits.
 */
function otherLines(parts: Part[], first: Part[], expected: number): Part[][] {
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
      if (m.height < tallest * 0.4 || m.height > tallest * 2.5) return;
      if (m.x0 > main.x1 || m.x1 < main.x0) return;
      const centre = (m.top + m.base) / 2;
      for (const f of found) {
        // Another line: its middle stands over or under the line it is near.
        const gap = Math.max(m.top - f.base, f.top - m.base);
        const apart = centre < f.top || centre > f.base;
        if (apart && gap < Math.max(m.height, f.height) && gap < least) {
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

/** Adds to `named` the marks, vowels, dots and tails near one line of letters. */
function joinMarks(named: Set<Part>, line: Part[], parts: Part[]): void {
  const { height, width, top, base, ...across } = measureOf(line);
  let { x0, x1 } = across;
  for (let grown = true; grown;) {
    grown = false;
    for (const p of parts) {
      if (named.has(p) || p.x1 - p.x0 > width * 1.35) continue;
      const h = p.y1 - p.y0;
      const over = p.x0 > x0 - width * 0.3 && p.x1 < x1 + width * 0.3;
      const next = p.x1 > x0 - width && p.x0 < x1 + width;
      const mark = p.y1 > top - height * 0.9 && p.y0 < base + height * 0.7;
      const inBand = Math.min(p.y1, base) - Math.max(p.y0, top) > h * 0.5;
      if ((over && mark && h < height * 1.1) || (next && inBand && h < height * 1.7)) {
        named.add(p);
        x0 = Math.min(x0, p.x0);
        x1 = Math.max(x1, p.x1);
        grown = true;
      }
    }
  }
}

/**
 * Letters stand on one line and have about one height. Thai marks and vowels, the dot of an i and
 * the tail of a j stand over, under or through that line and are no wider than a letter. What is
 * left is the symbol; none is left for a name alone. Null when no line is found. The trial's rule,
 * with more lines when the written name (`expected` letters) asks for them.
 */
function byLetters(parts: Part[], expected: number): Reading | null {
  const best = longestLine(parts);
  if (best.length < 2) return null;
  const all = [best, ...otherLines(parts, best, expected)];
  const named = new Set(all.flat());
  for (const one of all) joinMarks(named, one, parts);
  const lines = all.map(lineOfLetters);
  const line = lines[0] as Line;
  const symbol = parts.filter((p) => !named.has(p));
  if (symbol.length === 0) return { reason: "name-alone", line, lines };
  // A name inside its symbol is one badge: the empty frame alone is not a symbol.
  const s = boundsOf(symbol);
  const n = boundsOf([...named]);
  if (n.x0 >= s.x0 && n.x1 <= s.x1 && n.y0 >= s.y0 && n.y1 <= s.y1) {
    return { reason: "badge", line, lines };
  }
  return { symbol, name: [...named], line, lines };
}

/** For letters that touch: one empty band between a symbol and a wide name, under or after it. */
function bySpace(parts: Part[]): Reading | null {
  const whole = boundsOf(parts);
  for (const [from, to] of [
    ["y0", "y1"],
    ["x0", "x1"],
  ] as const) {
    const sorted = [...parts].sort((a, b) => a[from] - b[from]);
    let cut = 0;
    let widest = (whole[to] - whole[from]) * 0.03;
    let end = (sorted[0] as Part)[to];
    for (let i = 1; i < sorted.length; i += 1) {
      if ((sorted[i] as Part)[from] - end > widest) {
        widest = (sorted[i] as Part)[from] - end;
        cut = i;
      }
      end = Math.max(end, (sorted[i] as Part)[to]);
    }
    if (cut === 0) continue;
    const name = sorted.slice(cut);
    const box = boundsOf(name);
    if ((box.x1 - box.x0) / (box.y1 - box.y0) < 1.6) continue;
    const line = lineOfLetters(name);
    return { symbol: sorted.slice(0, cut), name, line, lines: [line] };
  }
  return null;
}

/** The box of the drawn lines and curves, in pixels. */
function boxOfShapes(shapes: Fitted[]): LogoBox {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const take = ([x, y]: Point) => {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  };
  for (const { start, segments } of shapes) {
    let from = start;
    take(from);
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
          take([on(0), on(1)]);
        }
      }
      take(s.to);
      from = s.to;
    }
  }
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

const two = (v: number) => Math.round(v * 100) / 100;
const rounded = (b: LogoBox): LogoBox => ({
  x: two(b.x),
  y: two(b.y),
  width: two(b.width),
  height: two(b.height),
});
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
    const scale = (tall ? name.height : low) / symbol.height;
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
    scale: p.scale * fit,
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
  const meets = meetsOf(coloursOf(rgba, width * height), ink, width, height);
  if (meets === null) return none("too-detailed");
  const inked = boundsOf(parts);
  const longSide = Math.max(inked.x1 - inked.x0, inked.y1 - inked.y0) + 1;
  const gapPx = Math.max(LOGO_COLOUR_GAP.leastPx, longSide * LOGO_COLOUR_GAP.share);
  const colourGap = openGaps(field, width, height, meets, gapPx);
  const contours: Contour[] | null = contoursOf(field, width, height, LOGO_BOUNDS.outlinePoints);
  if (contours === null) return none("too-detailed");

  const lettersRead = byLetters(parts, lettersIn(about?.name ?? ""));
  // Asked for as the name alone: never split, whatever drawing stands in its letters.
  const reading: Reading = about?.nameAlone
    ? { reason: "name-alone", line: lettersRead?.line ?? null, lines: lettersRead?.lines ?? [] }
    : (lettersRead ?? bySpace(parts) ?? { reason: "not-clear", line: null, lines: [] });
  const shapes = contours.map((c) => ({
    part: label[c.pixel] as number,
    shape: fitContour(c.points),
  }));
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

  /** The height of the lowest letters of all lines of the name, in units: they are lost first. */
  const lowest = Math.min(...reading.lines.map((l) => two((l.base - l.top) * scale)));
  let letters: LogoLetters | null = null;
  if (reading.line !== null) {
    const top = (reading.line.top - frame.y) * scale;
    const baseline = (reading.line.base - frame.y) * scale;
    letters = {
      height: two(baseline - top),
      top: two(top),
      baseline: two(baseline),
      share: two((baseline - top) / all.box.height),
    };
  }
  const measured: Measured = {
    whole: all,
    source: { x: frame.x, y: frame.y, unitsPerPixel: scale },
    widthToHeight: two(all.box.width / all.box.height),
    colourGap,
    letters,
    clearSpace: letters && two(letters.height * LOGO_CLEAR_SPACE_LETTERS),
    smallest: { logo: letters && smallestLogo(all.box.width, lowest), symbol: null },
  };
  if ("reason" in reading) return { ...measured, status: "whole", reason: reading.reason };

  const of = (group: Part[]) => {
    const ids = new Set(group.map((p) => p.id));
    return piece(shapes.filter((s) => ids.has(s.part)));
  };
  const symbol = of(reading.symbol);
  const name = of(reading.name);
  const lettersFound = letters as LogoLetters;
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
    two((pick(...reading.lines.map((l) => l[at])) - frame.y) * scale);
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
  return {
    ...measured,
    status: "split",
    layout,
    letters: lettersFound,
    smallest: {
      logo: measured.smallest.logo,
      symbol: { mm: LOGO_SMALLEST.symbolMm, px: LOGO_SMALLEST.symbolPx },
    },
    symbol,
    name,
    lockup: lockupOf(
      layout === "stacked" ? "beside" : "stacked",
      s,
      n,
      lettersFound,
      reading.lines.length > 1,
    ),
    proportions: {
      symbolShare: { value: two(s.height / all.box.height), top: s.y, bottom: two(s.y + s.height) },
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
}
