/**
 * Trial for ORV-375, not product code. Turns one picked logo draft (a picture on a white
 * ground) into the pieces a Brand Book needs: the whole logo, the symbol and the name as masks that
 * take any colour, and the logo's own proportions.
 *
 * Input is RGBA bytes, as `ImageData.data` holds them. No library.
 */

/** Below this ink the pixel is ground: JPEG and WebP noise on the white. */
const NOISE = 0.08;
/** At this ink or more a pixel belongs to a part. */
const INK = 0.35;
/** A part smaller than this share of the picture is dirt. */
const DIRT = 0.00002;

/** @typedef {{ id: number, x0: number, y0: number, x1: number, y1: number, area: number }} Part */

/** The ink of each pixel, 0 to 255, and the connected parts it falls into. */
export function cutOut(rgba, width, height) {
  const size = width * height;
  const ink = new Float32Array(size);
  for (let p = 0, i = 0; p < size; p += 1, i += 4) {
    ink[p] = 1 - Math.min(rgba[i], rgba[i + 1], rgba[i + 2]) / 255;
  }
  const label = new Int32Array(size);
  const stack = new Int32Array(size);
  /** @type {Part[]} */
  const parts = [];
  const peaks = [0];
  let id = 0;
  for (let start = 0; start < size; start += 1) {
    if (label[start] !== 0 || ink[start] < INK) continue;
    id += 1;
    let top = 0;
    stack[top++] = start;
    label[start] = id;
    const part = { id, x0: width, y0: height, x1: 0, y1: 0, area: 0 };
    let peak = 0;
    while (top > 0) {
      const p = stack[--top];
      const x = p % width;
      const y = (p - x) / width;
      part.area += 1;
      if (x < part.x0) part.x0 = x;
      if (x > part.x1) part.x1 = x;
      if (y < part.y0) part.y0 = y;
      if (y > part.y1) part.y1 = y;
      if (ink[p] > peak) peak = ink[p];
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const n = ny * width + nx;
          if (label[n] !== 0 || ink[n] < INK) continue;
          label[n] = id;
          stack[top++] = n;
        }
      }
    }
    peaks[id] = peak;
    if (part.area >= size * DIRT) parts.push(part);
  }
  // The soft edge belongs to the nearest part, so a cut never leaves a hard rim or a stray halo.
  for (let round = 0; round < 3; round += 1) {
    const before = label.slice();
    for (let p = width + 1; p < size - width - 1; p += 1) {
      if (before[p] !== 0 || ink[p] < NOISE) continue;
      label[p] = before[p - 1] || before[p + 1] || before[p - width] || before[p + width] || 0;
    }
  }
  const alpha = new Uint8ClampedArray(size);
  for (let p = 0; p < size; p += 1) {
    if (label[p] === 0) continue;
    // A light brand colour has little ink; nine tenths of its own strongest pixel counts as full.
    alpha[p] = (255 * (ink[p] / (peaks[label[p]] * 0.9) - NOISE)) / (1 - 2 * NOISE);
  }
  return { width, height, alpha, label, parts };
}

const middle = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];

/**
 * Which parts are the symbol and which are the name, or null when nobody can tell from the picture
 * (a name alone, a name inside its symbol). The caller then shows the whole logo and says why.
 */
export function split(parts) {
  const pieces = byLetters(parts) ?? bySpace(parts);
  return pieces && pieces.symbol.length > 0 ? pieces : null;
}

/**
 * Letters stand on one line and have about one height. Thai marks and vowels, the dot of an i and the
 * tail of a j stand over, under or through that line and are no wider than a letter. What is left is
 * the symbol; it is empty for a name alone and for a name inside a badge. Null when no line is found.
 */
function byLetters(parts) {
  let best = [];
  for (const seed of parts) {
    const h = seed.y1 - seed.y0;
    const line = parts.filter((p) => {
      const ph = p.y1 - p.y0;
      return ph > h * 0.65 && ph < h * 1.5 && Math.abs(p.y1 - seed.y1) < h * 0.22;
    });
    if (line.length > best.length) best = line;
  }
  if (best.length < 2) return null;
  const letterHeight = middle(best.map((p) => p.y1 - p.y0));
  const letterWidth = middle(best.map((p) => p.x1 - p.x0));
  const base = middle(best.map((p) => p.y1));
  const top = base - letterHeight;
  const named = new Set(best.map((p) => p.id));
  let x0 = Math.min(...best.map((p) => p.x0));
  let x1 = Math.max(...best.map((p) => p.x1));
  for (let grown = true; grown;) {
    grown = false;
    for (const p of parts) {
      if (named.has(p.id) || p.x1 - p.x0 > letterWidth * 1.35) continue;
      const h = p.y1 - p.y0;
      const over = p.x0 > x0 - letterWidth * 0.3 && p.x1 < x1 + letterWidth * 0.3;
      const next = p.x1 > x0 - letterWidth && p.x0 < x1 + letterWidth;
      const mark = p.y1 > top - letterHeight * 0.9 && p.y0 < base + letterHeight * 0.7;
      const inBand = Math.min(p.y1, base) - Math.max(p.y0, top) > h * 0.5;
      if ((over && mark && h < letterHeight * 1.1) || (next && inBand && h < letterHeight * 1.7)) {
        named.add(p.id);
        x0 = Math.min(x0, p.x0);
        x1 = Math.max(x1, p.x1);
        grown = true;
      }
    }
  }
  const pieces = {
    symbol: parts.filter((p) => !named.has(p.id)).map((p) => p.id),
    name: [...named],
  };
  if (pieces.symbol.length === 0) return pieces;
  // A name inside its symbol is one badge: the empty frame alone is not a symbol.
  const s = boxOf(parts, pieces.symbol);
  const n = boxOf(parts, pieces.name);
  const inside = n.x0 >= s.x0 && n.x1 <= s.x1 && n.y0 >= s.y0 && n.y1 <= s.y1;
  return inside ? { symbol: [], name: [] } : pieces;
}

/**
 * For letters that touch each other: one empty band between a symbol and a wide name, under it or
 * after it.
 */
function bySpace(parts) {
  const whole = boxOf(
    parts,
    parts.map((p) => p.id),
  );
  for (const [from, to] of [
    ["y0", "y1"],
    ["x0", "x1"],
  ]) {
    const sorted = [...parts].sort((a, b) => a[from] - b[from]);
    let cut = 0;
    let widest = (whole[to] - whole[from]) * 0.03;
    let end = sorted[0]?.[to] ?? 0;
    for (let i = 1; i < sorted.length; i += 1) {
      if (sorted[i][from] - end > widest) {
        widest = sorted[i][from] - end;
        cut = i;
      }
      end = Math.max(end, sorted[i][to]);
    }
    if (cut === 0) continue;
    const name = sorted.slice(cut).map((p) => p.id);
    const box = boxOf(parts, name);
    if ((box.x1 - box.x0) / (box.y1 - box.y0) < 1.6) continue;
    return { symbol: sorted.slice(0, cut).map((p) => p.id), name };
  }
  return null;
}

export function boxOf(parts, ids) {
  const mine = parts.filter((p) => ids.includes(p.id));
  return {
    x0: Math.min(...mine.map((p) => p.x0)),
    y0: Math.min(...mine.map((p) => p.y0)),
    x1: Math.max(...mine.map((p) => p.x1)),
    y1: Math.max(...mine.map((p) => p.y1)),
  };
}

/** The chosen parts alone, trimmed, in one colour, as RGBA bytes. */
export function paint(cut, ids, hex) {
  const { width, height, alpha, label, parts } = cut;
  const box = boxOf(parts, ids);
  const pad = 3;
  const x0 = Math.max(0, box.x0 - pad);
  const y0 = Math.max(0, box.y0 - pad);
  const w = Math.min(width - 1, box.x1 + pad) - x0 + 1;
  const h = Math.min(height - 1, box.y1 + pad) - y0 + 1;
  const n = Number.parseInt(hex.slice(1), 16);
  const keep = new Set(ids);
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const p = (y + y0) * width + (x + x0);
      if (!keep.has(label[p])) continue;
      const o = (y * w + x) * 4;
      data[o] = n >> 16;
      data[o + 1] = (n >> 8) & 255;
      data[o + 2] = n & 255;
      data[o + 3] = alpha[p];
    }
  }
  return { data, width: w, height: h };
}

/** The logo's own proportions for the page that replaces "Construction": shares, never pixels. */
export function measure(parts, pieces) {
  const all = boxOf(parts, [...pieces.symbol, ...pieces.name]);
  const symbol = boxOf(parts, pieces.symbol);
  const letters = parts.filter((p) => pieces.name.includes(p.id));
  const tallest = Math.max(...letters.map((p) => p.y1 - p.y0));
  const line = letters.filter((p) => p.y1 - p.y0 > tallest * 0.6);
  const name = boxOf(parts, pieces.name);
  const lineTop = middle(line.map((p) => p.y0));
  const lineBase = middle(line.map((p) => p.y1));
  const stacked = symbol.y1 < (name.y0 + name.y1) / 2;
  const W = all.x1 - all.x0;
  const H = all.y1 - all.y0;
  const round = (x) => Math.round(x * 100) / 100;
  return {
    layout: stacked ? "stacked" : "beside",
    widthToHeight: round(W / H),
    symbolHeight: round((symbol.y1 - symbol.y0) / H),
    letterHeight: round((lineBase - lineTop) / H),
    gap: round(stacked ? (lineTop - symbol.y1) / H : (name.x0 - symbol.x1) / W),
    nameToSymbolWidth: round((name.x1 - name.x0) / (symbol.x1 - symbol.x0)),
    centred: stacked && Math.abs(symbol.x0 + symbol.x1 - name.x0 - name.x1) / 2 < W * 0.02,
  };
}
