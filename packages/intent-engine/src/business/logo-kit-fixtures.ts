/**
 * Test pictures of ORV-375, drawn in code at 1024 px with a soft edge one pixel wide. Letters are
 * built from strokes: they stand for a name's shapes, not for a typeface.
 */

export type Picture = { width: number; height: number; data: Uint8ClampedArray };
export type Colour = readonly [number, number, number];
/** A signed distance in pixels: below 0 inside. */
export type Shape = (x: number, y: number) => number;

export const BLACK: Colour = [17, 17, 17];
export const NAVY: Colour = [20, 34, 90];
export const PALE: Colour = [250, 190, 120];

export function blank(width = 1024, height = 1024): Picture {
  return { width, height, data: new Uint8ClampedArray(width * height * 4).fill(255) };
}

export const disc =
  (cx: number, cy: number, r: number): Shape =>
  (x, y) =>
    Math.hypot(x - cx, y - cy) - r;

export const ring =
  (cx: number, cy: number, r: number, w: number): Shape =>
  (x, y) =>
    Math.abs(Math.hypot(x - cx, y - cy) - r) - w / 2;

export const rect =
  (x0: number, y0: number, w: number, h: number): Shape =>
  (x, y) => {
    const dx = Math.max(x0 - x, x - x0 - w);
    const dy = Math.max(y0 - y, y - y0 - h);
    return Math.max(dx, dy) > 0 ? Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) : Math.max(dx, dy);
  };

/** A stroke with round ends. */
export const stroke =
  (ax: number, ay: number, bx: number, by: number, w: number): Shape =>
  (x, y) => {
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - ax - t * dx, y - ay - t * dy) - w / 2;
  };

/** Paints shapes over the picture in one colour. */
export function paint(picture: Picture, colour: Colour, ...shapes: Shape[]): Picture {
  const { width, height, data } = picture;
  const near = (x: number, y: number) => Math.min(...shapes.map((shape) => shape(x, y)));
  // A distance changes by 1 per pixel at most: a block whose middle is far off holds no ink.
  const skip = new Set<number>();
  for (let y = 0; y < height; y += 16) {
    for (let x = 0; x < width; x += 16) {
      if (near(x + 8, y + 8) > 13) skip.add((y / 16) * width + x / 16);
    }
  }
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (skip.has(Math.floor(y / 16) * width + Math.floor(x / 16))) continue;
      const d = near(x + 0.5, y + 0.5);
      const cover = Math.max(0, Math.min(1, 0.5 - d));
      if (cover === 0) continue;
      const o = (y * width + x) * 4;
      for (let c = 0; c < 3; c += 1) {
        data[o + c] = (data[o + c] ?? 255) * (1 - cover) + (colour[c] ?? 0) * cover;
      }
    }
  }
  return picture;
}

const W = 18;
type Glyph = { advance: number; shapes: (x: number, base: number) => Shape[] };

/** Letters of 70 to 100 px on the baseline; strokes of 18 px. */
const GLYPHS: Record<string, Glyph> = {
  L: {
    advance: 90,
    shapes: (x, b) => [
      stroke(x + 9, b - 91, x + 9, b - 9, W),
      stroke(x + 9, b - 9, x + 55, b - 9, W),
    ],
  },
  o: { advance: 100, shapes: (x, b) => [ring(x + 35, b - 35, 27, 16)] },
  i: {
    advance: 40,
    shapes: (x, b) => [stroke(x + 9, b - 61, x + 9, b - 9, W), disc(x + 9, b - 92, 10)],
  },
  j: {
    advance: 45,
    shapes: (x, b) => [
      stroke(x + 14, b - 61, x + 14, b + 25, W),
      stroke(x + 14, b + 25, x - 2, b + 35, W),
      disc(x + 14, b - 92, 10),
    ],
  },
  n: {
    advance: 90,
    shapes: (x, b) => [
      stroke(x + 9, b - 61, x + 9, b - 9, W),
      stroke(x + 9, b - 58, x + 52, b - 58, W),
      stroke(x + 52, b - 58, x + 52, b - 9, W),
    ],
  },
  y: {
    advance: 90,
    shapes: (x, b) => [
      stroke(x + 9, b - 61, x + 32, b - 9, W),
      stroke(x + 57, b - 61, x + 18, b + 33, W),
    ],
  },
  /** Stands for a Thai consonant. */
  ก: {
    advance: 95,
    shapes: (x, b) => [
      stroke(x + 9, b - 9, x + 9, b - 50, W),
      stroke(x + 9, b - 50, x + 35, b - 61, W),
      stroke(x + 35, b - 61, x + 61, b - 50, W),
      stroke(x + 61, b - 50, x + 61, b - 9, W),
    ],
  },
};

export function advanceOf(text: string): number {
  return [...text].reduce((sum, c) => sum + (GLYPHS[c]?.advance ?? 0), 0);
}

/** `scale` 1 gives letters of 70 px on the baseline, with an `L` of 100. */
export function word(text: string, x: number, base: number, scale = 1): Shape[] {
  const shapes: Shape[] = [];
  let at = x;
  for (const c of text) {
    const glyph = GLYPHS[c];
    if (!glyph) continue;
    shapes.push(...glyph.shapes(at, base));
    at += glyph.advance;
  }
  if (scale === 1) return shapes;
  // Shrunk or grown about the start of the baseline.
  return shapes.map(
    (shape): Shape =>
      (px, py) =>
        shape(x + (px - x) / scale, base + (py - base) / scale) * scale,
  );
}

/** A symbol of two parts: a ring with a disc at its heart, 2r + 30 px wide. */
export const symbolAt = (cx: number, cy: number, r: number): Shape[] => [
  ring(cx, cy, r, 30),
  disc(cx, cy, r / 3),
];

export function stacked(name = "Lijyn", colour: Colour = NAVY): Picture {
  // Centred by its ink: the last letter's advance ends 29 px past it.
  const x = 512 - (advanceOf(name) - 29) / 2;
  return paint(blank(), colour, ...symbolAt(512, 330, 170), ...word(name, x, 720));
}

export function beside(): Picture {
  return paint(blank(), BLACK, ...symbolAt(230, 512, 130), ...word("noLon", 440, 600));
}

/** Thai letters with a tone mark over (top at y 497, above the symbol's foot at 515) and a vowel under. */
export function thai(): Picture {
  return paint(
    blank(),
    BLACK,
    ...symbolAt(330, 330, 170),
    ...word("กกก", 370, 650),
    stroke(520, 506, 530, 540, 18),
    stroke(420, 684, 420, 704, 18),
  );
}

export function paleSymbol(): Picture {
  return paint(paint(blank(), PALE, ...symbolAt(512, 330, 170)), NAVY, ...word("noLon", 300, 720));
}

/** A pale square and a dark square that share an edge at x 512, over a name. */
export function touchingColours(): Picture {
  const picture = paint(blank(), PALE, rect(312, 200, 200, 260));
  paint(picture, NAVY, rect(512, 200, 200, 260));
  return paint(picture, BLACK, ...word("noLon", 300, 720));
}

export function touchingLetters(): Picture {
  return paint(
    blank(),
    BLACK,
    ...symbolAt(512, 330, 170),
    ...word("nnnn", 330, 720),
    stroke(330, 711, 690, 711, 18),
  );
}

export function nameAlone(): Picture {
  return paint(blank(), BLACK, ...word("noLon", 300, 560));
}

export function badge(): Picture {
  return paint(blank(), BLACK, ring(512, 512, 330, 30), ...word("noLon", 300, 560));
}

export function symbolAlone(): Picture {
  return paint(blank(), BLACK, disc(512, 512, 300));
}

function random(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** JPEG-like noise: each 8 by 8 block and each channel a few levels off. */
export function noisy(picture: Picture): Picture {
  const next = random(7);
  const { width, height, data } = picture;
  const columns = Math.ceil(width / 8);
  const blocks = Array.from({ length: columns * Math.ceil(height / 8) }, () => next() * 8 - 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const block = blocks[Math.floor(y / 8) * columns + Math.floor(x / 8)] ?? 0;
      for (let c = 0; c < 3; c += 1) {
        const o = (y * width + x) * 4 + c;
        data[o] = (data[o] ?? 255) + block + next() * 8 - 6;
      }
    }
  }
  return picture;
}

function grain(picture: Picture, inside: (x: number, y: number) => boolean): Picture {
  const next = random(11);
  const { width, height, data } = picture;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!inside(x, y)) continue;
      const tone = 40 + (x / width) * 110 + next() * 80;
      data.set([tone, tone * 0.8, tone * 0.6], (y * width + x) * 4);
    }
  }
  return picture;
}

/** A textured picture to its edges. */
export const photo = (): Picture => grain(blank(), () => true);

/** A textured thing on a white ground, like a product photograph. */
export const photoOnWhite = (): Picture =>
  grain(blank(), (x, y) => Math.hypot(x - 512, y - 512) < 320);

/** Dots of `side` px every 12 px, inside a white frame. */
export function specks(side: number): Picture {
  const picture = blank();
  for (let y = 24; y < 1000; y += 12) {
    for (let x = 24; x < 1000; x += 12) {
      for (let dy = 0; dy < side; dy += 1) {
        for (let dx = 0; dx < side; dx += 1) {
          picture.data.set([0, 0, 0], ((y + dy) * 1024 + x + dx) * 4);
        }
      }
    }
  }
  return picture;
}

/** Stripes 3 px wide inside a white frame: flat ink with more outline than the bound holds. */
export function stripes(): Picture {
  const picture = blank();
  for (let y = 16; y < 1008; y += 1) {
    for (let x = 16; x < 1008; x += 1) {
      if (x % 6 < 3) picture.data.set([0, 0, 0], (y * 1024 + x) * 4);
    }
  }
  return picture;
}

/** `count` dots of 10 px: parts of one size, far under the outline bound. */
export function dots(count: number): Picture {
  const picture = blank();
  for (let i = 0; i < count; i += 1) {
    const x0 = 24 + (i % 40) * 24;
    const y0 = 24 + Math.floor(i / 40) * 24;
    for (let y = y0; y < y0 + 10; y += 1) {
      for (let x = x0; x < x0 + 10; x += 1) picture.data.set([0, 0, 0], (y * 1024 + x) * 4);
    }
  }
  return picture;
}

/** Two discs, one under the other: parts, but no line and no wide name. */
export function twoBlobs(): Picture {
  return paint(blank(), BLACK, disc(512, 300, 150), disc(512, 750, 80));
}

/** A small square of two tones: every pixel deep inside it is rough, and there are few. */
export function roughChip(): Picture {
  const picture = blank(64, 64);
  for (let y = 20; y < 40; y += 1) {
    for (let x = 20; x < 40; x += 1) {
      picture.data.set((x + y) % 2 === 0 ? [0, 0, 0] : [60, 60, 60], (y * 64 + x) * 4);
    }
  }
  return picture;
}

export const ORANGE: Colour = [240, 140, 30];
export const YELLOW: Colour = [255, 232, 140];
export const RED: Colour = [220, 30, 30];
export const BLUE: Colour = [30, 50, 220];

/** A convex shape from corners in clockwise order, y down. */
export const polygon =
  (...corners: Array<[number, number]>): Shape =>
  (x, y) =>
    Math.max(
      ...corners.map(([ax, ay], i) => {
        const [bx, by] = corners[(i + 1) % corners.length] as [number, number];
        return ((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / Math.hypot(bx - ax, by - ay);
      }),
    );

/** An orange sun behind black hills that cover its lower part, over a name. */
export function sunOnHills(): Picture {
  const picture = paint(blank(), ORANGE, disc(512, 330, 150));
  paint(
    picture,
    BLACK,
    polygon([230, 500], [400, 330], [570, 500]),
    polygon([430, 500], [620, 300], [810, 500]),
  );
  return paint(picture, BLACK, ...word("noLon", 300, 720));
}

/** An orange dot that fills a black ring, with no space between them. */
export function dotInRing(): Picture {
  const picture = paint(blank(), BLACK, ring(512, 512, 200, 80));
  return paint(picture, ORANGE, disc(512, 512, 160));
}

/** A pale yellow bowl standing on a black line. */
export function bowlOnLine(): Picture {
  const bowl: Shape = (x, y) => Math.max(disc(512, 420, 220)(x, y), 420 - y);
  const picture = paint(blank(), YELLOW, bowl);
  return paint(picture, BLACK, rect(232, 640, 560, 40));
}

/** A name under a symbol; the arch of the Thai-like letter's top is drawn in orange. */
export function accentLetter(accent: Colour = ORANGE): Picture {
  const picture = paint(blank(), BLACK, ...symbolAt(512, 330, 170), ...word("nกn", 380, 720));
  const x = 380 + advanceOf("n");
  return paint(picture, accent, rect(x + 24, 648, 22, 24));
}

/** Two squares that share the edge at x 512. */
export function halves(left: Colour, right: Colour): Picture {
  const picture = paint(blank(), left, rect(212, 312, 300, 400));
  return paint(picture, right, rect(512, 312, 300, 400));
}

/** A square that turns from one colour into the other over `over` px around x 512. */
export function blend(left: Colour, right: Colour, over: number): Picture {
  const picture = halves(left, right);
  for (let y = 312; y < 712; y += 1) {
    for (let x = 212; x < 812; x += 1) {
      const t = Math.max(0, Math.min(1, (x + 0.5 - 512) / over + 0.5));
      picture.data.set(
        left.map((v, c) => v * (1 - t) + (right[c] as number) * t),
        (y * 1024 + x) * 4,
      );
    }
  }
  return picture;
}

/** A dark square whose edge fades to the white over 120 px. */
export function softEdge(): Picture {
  return blend(BLACK, [255, 255, 255], 120);
}

/** Squares of 16 px in two colours: more meeting line than any logo has. */
export function checkers(): Picture {
  const picture = blank();
  for (let y = 16; y < 1008; y += 1) {
    for (let x = 16; x < 1008; x += 1) {
      const odd = (Math.floor(x / 6) + Math.floor(y / 6)) % 2;
      picture.data.set(odd ? RED : BLUE, (y * 1024 + x) * 4);
    }
  }
  return picture;
}

/**
 * One stroke wound into a spiral inside a white frame: a single smooth outline of nearly as many
 * points as the bound holds, for the curve fit.
 */
export function spiral(period = 20): Picture {
  const picture = blank();
  for (let y = 16; y < 1008; y += 1) {
    for (let x = 16; x < 1008; x += 1) {
      const r = Math.hypot(x - 511.5, y - 511.5);
      const turn = r / period - (Math.atan2(y - 511.5, x - 511.5) / (2 * Math.PI) + 0.5);
      if (r < 490 && turn - Math.floor(turn) < 0.5) picture.data.set(BLACK, (y * 1024 + x) * 4);
    }
  }
  return picture;
}

/** Squares of 30 px in two colours: nearly as many meeting places as the bound holds, each a gap. */
export function squares(side = 30): Picture {
  const picture = blank();
  for (let y = 16; y < 16 + 33 * side; y += 1) {
    for (let x = 16; x < 16 + 33 * side; x += 1) {
      const odd = (Math.floor((x - 16) / side) + Math.floor((y - 16) / side)) % 2;
      picture.data.set(odd ? RED : BLUE, (y * 1024 + x) * 4);
    }
  }
  return picture;
}
