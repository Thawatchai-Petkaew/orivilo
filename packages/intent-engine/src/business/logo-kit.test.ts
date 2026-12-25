import { describe, expect, it } from "vitest";
import {
  cutLogo,
  LOGO_BOUNDS,
  LOGO_COLOUR_GAP,
  LOGO_CLEAR_SPACE_LETTERS,
  LOGO_FILL_RULE,
  LOGO_SMALLEST,
  LOGO_UNITS,
  type LogoBox,
  type LogoKit,
  type LogoLetters,
  type LogoSize,
  type LogoPiece,
} from "./logo-kit";
import * as draw from "./logo-kit-fixtures";

/** A test that draws and cuts 1024 px pictures. */
const HEAVY_TIMEOUT = 60_000;
/**
 * How far a traced edge may stand from the drawn one, in pixels of the picture. A crop drawn six
 * times larger then shows an error under 3 px.
 */
const EDGE_BOUND_PX = 0.5;

const cache = new Map<string, LogoKit>();
function cut(name: string, make: () => draw.Picture): LogoKit {
  let kit = cache.get(name);
  if (!kit) {
    const { data, width, height } = make();
    kit = cutLogo(data, width, height);
    cache.set(name, kit);
  }
  return kit;
}
function splitOf(name: string, make: () => draw.Picture) {
  const kit = cut(name, make);
  if (kit.status !== "split") throw new Error(`${name}: ${JSON.stringify(kit).slice(0, 80)}`);
  // A split read letter by letter has letters; only one by the empty band has none.
  return kit as typeof kit & { letters: LogoLetters };
}
function wholeOf(name: string, make: () => draw.Picture) {
  const kit = cut(name, make);
  if (kit.status !== "whole") throw new Error(`${name}: ${kit.status}`);
  return kit;
}

const right = (b: LogoBox) => b.x + b.width;
const bottom = (b: LogoBox) => b.y + b.height;
/** One `M ... Z` per loop. */
const loops = (piece: LogoPiece) => piece.path.match(/M/g)?.length ?? 0;

/** Points along a path, in units. */
function samples(path: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  let at: [number, number] = [0, 0];
  let first: [number, number] = at;
  for (const [, letter, rest] of path.matchAll(/([MLCZ])([^MLCZ]*)/g)) {
    const n = (rest ?? "").trim().split(" ").map(Number);
    const to: [number, number] =
      letter === "Z" ? first : [n[n.length - 2] ?? 0, n[n.length - 1] ?? 0];
    if (letter === "M") first = to;
    else {
      for (let k = 1; k <= 24; k += 1) {
        const t = k / 24;
        const u = 1 - t;
        out.push(
          letter === "C"
            ? [
                u * u * u * at[0] +
                  3 * u * u * t * (n[0] as number) +
                  3 * u * t * t * (n[2] as number) +
                  t * t * t * to[0],
                u * u * u * at[1] +
                  3 * u * u * t * (n[1] as number) +
                  3 * u * t * t * (n[3] as number) +
                  t * t * t * to[1],
              ]
            : [u * at[0] + t * to[0], u * at[1] + t * to[1]],
        );
      }
    }
    at = to;
  }
  return out;
}

/** The farthest any point of the piece stands from the drawn shapes' edge, in picture pixels. */
function worstPx(
  kit: Extract<LogoKit, { status: "whole" | "split" }>,
  piece: LogoPiece,
  shapes: draw.Shape[],
) {
  const { x, y, unitsPerPixel } = kit.source;
  return Math.max(
    ...samples(piece.path).map(([px, py]) =>
      Math.abs(Math.min(...shapes.map((s) => s(px / unitsPerPixel + x, py / unitsPerPixel + y)))),
    ),
  );
}

type Cut = Extract<LogoKit, { status: "whole" | "split" }>;
function inkedOf(name: string, make: () => draw.Picture): Cut {
  const kit = cut(name, make);
  if (kit.status === "none") throw new Error(`${name}: ${kit.reason}`);
  return kit;
}
/** The gap's width in picture pixels, from the whole logo's longer side. */
const gapPx = (kit: Cut) =>
  Math.max(
    LOGO_COLOUR_GAP.leastPx,
    (LOGO_UNITS / kit.source.unitsPerPixel) * LOGO_COLOUR_GAP.share,
  );
/** Whether the whole logo has ink at this place of the picture, filled evenodd. */
function inkAt(kit: Cut): (px: number, py: number) => boolean {
  const { x, y, unitsPerPixel } = kit.source;
  const rings = kit.whole.path.split("Z").filter(Boolean).map(samples);
  return (px, py) => {
    const u = (px - x) * unitsPerPixel;
    const v = (py - y) * unitsPerPixel;
    let inside = false;
    for (const points of rings) {
      points.forEach(([ax, ay], i) => {
        const [bx, by] = points[(i + 1) % points.length] as [number, number];
        if (ay > v !== by > v && u < ax + ((v - ay) / (by - ay)) * (bx - ax)) inside = !inside;
      });
    }
    return inside;
  };
}
/** The empty runs on a straight walk, in picture pixels, as [middle, width]. */
function emptyRuns(kit: Cut, from: [number, number], to: [number, number]) {
  const ink = inkAt(kit);
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const runs: Array<[number, number]> = [];
  let start: number | null = null;
  for (let s = 0; s <= length; s += 0.25) {
    const t = s / length;
    const inked = ink(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t);
    if (!inked && start === null) start = s;
    if (inked && start !== null) {
      runs.push([(start + s) / 2, s - start]);
      start = null;
    }
  }
  return runs;
}
/** One gap on the walk, its middle on `meet` px from the start, as wide as the rule says. */
function expectGap(kit: Cut, from: [number, number], to: [number, number], meet: number) {
  const runs = emptyRuns(kit, from, to);
  expect(runs).toHaveLength(1);
  const [at, wide] = runs[0] as [number, number];
  expect(Math.abs(at - meet)).toBeLessThan(1.5);
  expect(Math.abs(wide - gapPx(kit))).toBeLessThan(1.5);
}

describe("cutLogo: two colours that touch (spec v3)", () => {
  it("names the rule of the gap", () => {
    expect(LOGO_COLOUR_GAP).toEqual({ share: 1 / 80, leastPx: 3, apart: 96, reachPx: 4 });
  });

  it(
    "parts two squares by an even gap on their shared edge",
    () => {
      const kit = inkedOf("halves", () => draw.halves(draw.ORANGE, draw.BLACK));
      expect(kit.colourGap).toBe(true);
      // An eightieth of the 600 px the two squares are wide.
      expect(gapPx(kit)).toBeCloseTo(7.5, 1);
      for (const y of [316, 420, 512, 640, 708]) expectGap(kit, [480, y], [544, y], 32);
      expect(loops(kit.whole)).toBe(2);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "tells two colours of the same ink apart by their colour",
    () => {
      const kit = inkedOf("redBlue", () => draw.halves(draw.RED, draw.BLUE));
      expect(kit.colourGap).toBe(true);
      expectGap(kit, [480, 512], [544, 512], 32);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "counts two colours a little further apart than the bound as two",
    () => {
      // 99 apart in RGB.
      const kit = inkedOf("justApart", () => draw.halves(draw.ORANGE, [200, 50, 40]));
      expect(kit.colourGap).toBe(true);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "reads a clear colour as it looks on white",
    () => {
      // Black at this clearness looks like the grey beside it.
      const picture = draw.halves([130, 130, 130], [0, 0, 0]);
      for (let i = 0; i < picture.data.length; i += 4) {
        if (picture.data[i] === 0) picture.data[i + 3] = 125;
      }
      expect(cutLogo(picture.data, 1024, 1024)).toMatchObject({ colourGap: false });
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps the least width in pixels on a small logo",
    () => {
      const kit = inkedOf("small", () => {
        const picture = draw.paint(draw.blank(), draw.ORANGE, draw.rect(402, 450, 60, 100));
        return draw.paint(picture, draw.BLACK, draw.rect(462, 450, 60, 100));
      });
      expect(gapPx(kit)).toBe(LOGO_COLOUR_GAP.leastPx);
      expectGap(kit, [446, 500], [478, 500], 16);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps a sun apart from the black hills",
    () => {
      const kit = splitOf("sun", draw.sunOnHills);
      expect(kit.colourGap).toBe(true);
      // Down the sun's axis: sun, gap, hill. The left hill's ridge crosses it at y 424.
      const runs = emptyRuns(kit, [470, 340], [470, 480]);
      expect(runs).toHaveLength(1);
      expect((runs[0] as [number, number])[1]).toBeGreaterThan(gapPx(kit) - 1.5);
      expect(loops(kit.symbol)).toBe(2);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "leaves a colour that lies wholly inside another open, with no gap",
    () => {
      const kit = inkedOf("dotInRing", draw.dotInRing);
      expect(kit.colourGap).toBe(false);
      // The ring alone, its inner edge where the drawing has it.
      expect(loops(kit.whole)).toBe(2);
      for (const to of [
        [700, 512],
        [512 - 141, 512 - 141],
      ] as const) {
        const runs = emptyRuns(kit, [512, 512], [...to]);
        expect(runs).toHaveLength(1);
        const [at, wide] = runs[0] as [number, number];
        expect(at + wide / 2).toBeCloseTo(160, -0.5);
      }
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps a pale bowl apart from its black line",
    () => {
      const kit = inkedOf("bowl", draw.bowlOnLine);
      expect(kit.colourGap).toBe(true);
      expectGap(kit, [512, 600], [512, 670], 40);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps an accent stroke of a letter without a second part for the split",
    () => {
      const kit = splitOf("accent", () => draw.accentLetter());
      const plain = splitOf("noAccent", () => draw.accentLetter(draw.BLACK));
      expect([kit.colourGap, plain.colourGap]).toEqual([true, false]);
      // The accent and each rest of the arch beside it are whole; no other letter is touched.
      expect(loops(kit.symbol)).toBe(loops(plain.symbol));
      expect(loops(kit.name)).toBeGreaterThan(loops(plain.name));
      expect(loops(kit.name)).toBeLessThanOrEqual(loops(plain.name) + 2);
      expect(kit.letters).toEqual(plain.letters);
      expect(kit.layout).toBe(plain.layout);
    },
    HEAVY_TIMEOUT,
  );

  it.each([
    ["two near colours", () => draw.halves(draw.ORANGE, [225, 110, 40])],
    ["black beside a dark navy", () => draw.halves(draw.BLACK, draw.NAVY)],
    ["a gradient", () => draw.blend(draw.ORANGE, draw.BLUE, 600)],
    ["a short gradient", () => draw.blend(draw.ORANGE, draw.BLACK, 60)],
    ["a blend too wide to be an edge", () => draw.blend(draw.ORANGE, draw.BLACK, 10)],
    ["a soft edge to the white", draw.softEdge],
    ["noise over one colour", () => draw.noisy(draw.halves(draw.ORANGE, draw.ORANGE))],
    ["noise over one black logo", () => draw.noisy(draw.stacked("noLon", draw.BLACK))],
    ["two colours that stand apart", draw.paleSymbol],
  ])(
    "makes no gap for %s",
    (name, make) => {
      const kit = inkedOf(name, make);
      expect(kit.colourGap).toBe(false);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "opens the gap through noise, and at a boundary a few pixels soft",
    () => {
      for (const [name, make] of [
        ["noisyHalves", () => draw.noisy(draw.halves(draw.ORANGE, draw.BLACK))],
        ["softMeet", () => draw.blend(draw.ORANGE, draw.BLACK, 8)],
      ] as const) {
        const kit = inkedOf(name, make);
        expect(kit.colourGap).toBe(true);
        expectGap(kit, [480, 512], [544, 512], 32);
      }
    },
    HEAVY_TIMEOUT,
  );

  it(
    "falls back when the meeting lines pass the bound",
    () => {
      const { data } = draw.checkers();
      expect(cutLogo(data, 1024, 1024)).toEqual({ status: "none", reason: "too-detailed" });
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: the pieces (rows 1, 2, 7)", () => {
  it(
    "splits a stacked logo into symbol and name",
    () => {
      const kit = splitOf("stacked", draw.stacked);
      expect(kit.layout).toBe("stacked");
      expect(loops(kit.symbol)).toBe(3); // ring outside, ring inside, disc
      expect(loops(kit.name)).toBe(7); // L, i and its dot, j and its dot, y, n
      expect(loops(kit.whole)).toBe(loops(kit.symbol) + loops(kit.name));
      expect(bottom(kit.symbol.box)).toBeLessThan(kit.name.box.y);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "splits a side by side logo",
    () => {
      const kit = splitOf("beside", draw.beside);
      expect(kit.layout).toBe("beside");
      expect(loops(kit.symbol)).toBe(3);
      expect(right(kit.symbol.box)).toBeLessThan(kit.name.box.x);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps Thai marks over and under with the name, also one above the symbol's foot",
    () => {
      const kit = splitOf("thai", draw.thai);
      expect(loops(kit.symbol)).toBe(3);
      expect(loops(kit.name)).toBe(5);
      // The tone mark starts above the symbol's lower edge.
      expect(kit.name.box.y).toBeLessThan(bottom(kit.symbol.box));
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps the dot of i and j and the tails of j and y with the name",
    () => {
      const kit = splitOf("stacked", draw.stacked);
      const { unitsPerPixel, y } = kit.source;
      expect(kit.name.box.y / unitsPerPixel + y).toBeCloseTo(618, -1);
      expect(bottom(kit.name.box) / unitsPerPixel + y).toBeCloseTo(764, -1);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps a tall letter past the end of the line with the name",
    () => {
      const kit = splitOf("tallEnd", () => draw.stacked("noj"));
      expect(loops(kit.symbol)).toBe(3);
      expect(loops(kit.name)).toBe(5); // n, o and its hole, j and its dot
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps a pale colour whole, alone and beside a dark one",
    () => {
      const pale = splitOf("pale", draw.paleSymbol);
      expect(loops(pale.symbol)).toBe(3);
      expect(worstPx(pale, pale.symbol, draw.symbolAt(512, 330, 170))).toBeLessThan(EDGE_BOUND_PX);

      // The two squares stand apart by the gap, each whole up to it.
      const touching = splitOf("touching", draw.touchingColours);
      expect(loops(touching.symbol)).toBe(2);
      const half = gapPx(touching) / 2;
      const squares = [
        draw.rect(312, 200, 200 - half, 260),
        draw.rect(512 + half, 200, 200 - half, 260),
      ];
      expect(worstPx(touching, touching.symbol, squares)).toBeLessThan(2);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps a very pale colour, alone and touching a dark one",
    () => {
      const veryPale: draw.Colour = [255, 220, 175];
      const kit = splitOf("veryPale", () => {
        const picture = draw.paint(draw.blank(), veryPale, draw.rect(312, 200, 200, 260));
        draw.paint(picture, draw.NAVY, draw.rect(512, 200, 200, 260));
        return draw.paint(picture, draw.BLACK, ...draw.word("noLon", 300, 720));
      });
      expect(loops(kit.symbol)).toBe(2);
      expect(kit.symbol.box.x / kit.source.unitsPerPixel + kit.source.x).toBeCloseTo(312, 0);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "splits a name whose letters touch by the empty band",
    () => {
      const kit = splitOf("touchingLetters", draw.touchingLetters);
      expect(loops(kit.symbol)).toBe(3);
      expect(kit.layout).toBe("stacked");
    },
    HEAVY_TIMEOUT,
  );

  it(
    "reads through JPEG-like noise on the white",
    () => {
      const kit = splitOf("noisy", () => draw.noisy(draw.stacked()));
      expect(loops(kit.symbol)).toBe(3);
      expect(loops(kit.name)).toBe(7);
      expect(worstPx(kit, kit.symbol, draw.symbolAt(512, 330, 170))).toBeLessThan(1);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "gives the same pieces for the same bytes, leaves the bytes as they were, and follows new ones",
    () => {
      const picture = draw.beside();
      const before = picture.data.slice();
      const first = cutLogo(picture.data, 1024, 1024);
      expect(first).toEqual(cut("beside", draw.beside));
      expect(picture.data.every((v, i) => v === before[i])).toBe(true);
      expect(first).not.toEqual(cut("stacked", draw.stacked));
    },
    HEAVY_TIMEOUT,
  );

  it(
    "reads a transparent pixel as white ground",
    () => {
      const picture = draw.beside();
      for (let i = 0; i < picture.data.length; i += 4) {
        if (picture.data[i] === 255) picture.data.set([0, 0, 0, 0], i);
      }
      expect(cutLogo(picture.data, 1024, 1024).status).toBe("split");
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: the path data", () => {
  it("counts 1000 units", () => {
    expect(LOGO_UNITS).toBe(1000);
  });

  const made = () => [
    splitOf("stacked", draw.stacked),
    splitOf("thai", draw.thai),
    splitOf("beside", draw.beside),
    wholeOf("badge", draw.badge),
  ];

  it(
    "holds M, L, Q, C, Z and finite numbers only, filled evenodd",
    () => {
      expect(LOGO_FILL_RULE).toBe("evenodd");
      for (const kit of made()) {
        const pieces = kit.status === "split" ? [kit.whole, kit.symbol, kit.name] : [kit.whole];
        for (const { path } of pieces) {
          expect(path).toMatch(/^[MLQCZ0-9 .-]+$/);
          for (const token of path.split(/[MLQCZ ]+/).filter(Boolean)) {
            expect(Number.isFinite(Number(token))).toBe(true);
          }
        }
      }
    },
    HEAVY_TIMEOUT,
  );

  it(
    "makes the whole logo 1000 units on its longer side, each piece with its own box in it",
    () => {
      for (const kit of made()) {
        const { box } = kit.whole;
        expect([box.x, box.y]).toEqual([0, 0]);
        expect(Math.max(box.width, box.height)).toBe(LOGO_UNITS);
        const pieces = kit.status === "split" ? [kit.whole, kit.symbol, kit.name] : [kit.whole];
        for (const piece of pieces) {
          for (const [x, y] of samples(piece.path)) {
            expect(x).toBeGreaterThanOrEqual(piece.box.x - 0.05);
            expect(x).toBeLessThanOrEqual(right(piece.box) + 0.05);
            expect(y).toBeGreaterThanOrEqual(piece.box.y - 0.05);
            expect(y).toBeLessThanOrEqual(bottom(piece.box) + 0.05);
          }
        }
      }
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: smooth edges (row 6)", () => {
  it(
    "keeps a circle within the bound",
    () => {
      const kit = wholeOf("symbolAlone", draw.symbolAlone);
      expect(worstPx(kit, kit.whole, [draw.disc(512, 512, 300)])).toBeLessThan(EDGE_BOUND_PX);
      expect(kit.whole.path.match(/C/g)?.length ?? 0).toBeLessThanOrEqual(24);
      expect(kit.whole.path).not.toContain("L");
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps the letters within the bound",
    () => {
      const kit = wholeOf("nameAlone", draw.nameAlone);
      expect(worstPx(kit, kit.whole, draw.word("noLon", 300, 560))).toBeLessThan(EDGE_BOUND_PX);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps a slanted straight edge within the bound, as one line",
    () => {
      const corners: Array<[number, number]> = [
        [212, 300],
        [812, 390],
        [760, 740],
        [160, 650],
      ];
      const quad: draw.Shape = (x, y) =>
        Math.max(
          ...corners.map(([ax, ay], i) => {
            const [bx, by] = corners[(i + 1) % 4] as [number, number];
            return ((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / Math.hypot(bx - ax, by - ay);
          }),
        );
      const kit = wholeOf("quad", () => draw.paint(draw.blank(), draw.BLACK, quad));
      expect(worstPx(kit, kit.whole, [quad])).toBeLessThan(EDGE_BOUND_PX);
      expect(kit.whole.path.match(/[LC]/g)).toEqual(["L", "L", "L", "L"]);
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: the whole logo and the reason (row 3)", () => {
  it.each([
    ["name-alone", draw.nameAlone],
    ["badge", draw.badge],
    ["not-clear", draw.symbolAlone],
    ["not-clear", draw.twoBlobs],
  ] as const)(
    "%s",
    (reason, make) => {
      const kit = cut(make.name, make);
      expect(kit).toMatchObject({ status: "whole", reason });
      expect(kit).not.toHaveProperty("symbol");
      expect(kit).not.toHaveProperty("name");
      expect(kit).not.toHaveProperty("lockup");
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: the other lockup", () => {
  const placed = (piece: LogoPiece, at: { x: number; y: number; scale: number }): LogoBox => ({
    x: at.x,
    y: at.y,
    width: piece.box.width * at.scale,
    height: piece.box.height * at.scale,
  });

  it(
    "is side by side for a stacked picture: symbol two letters high, one gap, letters centred",
    () => {
      const kit = splitOf("stacked", draw.stacked);
      const { lockup, letters } = kit;
      expect(lockup.layout).toBe("beside");
      const symbol = placed(kit.symbol, lockup.symbol);
      const name = placed(kit.name, lockup.name);
      const letter = letters.height * lockup.name.scale;
      expect(symbol.height).toBeCloseTo(2 * letter, 0);
      expect(name.x - right(symbol)).toBeCloseTo(0.75 * letter, 0);
      const middle =
        name.y + (letters.top + letters.height / 2 - kit.name.box.y) * lockup.name.scale;
      expect(symbol.y + symbol.height / 2).toBeCloseTo(middle, 0);
      expect(Math.max(lockup.width, lockup.height)).toBe(LOGO_UNITS);
      expect(Math.min(symbol.x, name.x)).toBeCloseTo(0, 0);
      expect(Math.min(symbol.y, name.y)).toBeCloseTo(0, 0);
      expect(Math.max(right(symbol), right(name))).toBeCloseTo(lockup.width, 0);
      expect(Math.max(bottom(symbol), bottom(name))).toBeCloseTo(lockup.height, 0);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "is stacked for a side by side picture: symbol three letters high at most, both centred",
    () => {
      const kit = splitOf("beside", draw.beside);
      const { lockup, letters } = kit;
      expect(lockup.layout).toBe("stacked");
      const symbol = placed(kit.symbol, lockup.symbol);
      const name = placed(kit.name, lockup.name);
      const letter = letters.height * lockup.name.scale;
      expect(symbol.height).toBeCloseTo(
        Math.min(3 * letter, (name.width * symbol.height) / symbol.width),
        0,
      );
      expect(name.y - bottom(symbol)).toBeCloseTo(0.75 * letter, 0);
      expect(symbol.x + symbol.width / 2).toBeCloseTo(name.x + name.width / 2, 0);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "never makes a stacked symbol wider than the name",
    () => {
      const kit = splitOf("wide", () =>
        draw.paint(
          draw.blank(),
          draw.BLACK,
          draw.rect(60, 450, 640, 200),
          ...draw.word("on", 760, 600),
        ),
      );
      expect(kit.lockup.layout).toBe("stacked");
      expect(kit.symbol.box.width * kit.lockup.symbol.scale).toBeCloseTo(
        kit.name.box.width * kit.lockup.name.scale,
        0,
      );
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: proportions and sizes (rows 4 and 5)", () => {
  it(
    "measures a stacked logo and places each guide line",
    () => {
      const kit = splitOf("stacked", draw.stacked);
      const { proportions: p, letters, whole, symbol, name } = kit;
      const { unitsPerPixel, y } = kit.source;
      const px = (units: number) => units / unitsPerPixel + y;
      expect(kit.widthToHeight).toBeCloseTo(whole.box.width / whole.box.height, 2);
      // Letters of 100 px on the baseline at 720; the ring runs from 145 to 515.
      expect(px(letters.baseline)).toBeCloseTo(720, -1);
      expect(letters.height * (1 / unitsPerPixel)).toBeGreaterThan(65);
      expect(letters.height * (1 / unitsPerPixel)).toBeLessThan(75);
      expect(letters.top + letters.height).toBeCloseTo(letters.baseline, 1);
      expect(letters.share).toBeCloseTo(letters.height / whole.box.height, 2);
      expect(p.symbolShare).toMatchObject({ top: symbol.box.y, bottom: bottom(symbol.box) });
      expect(p.symbolShare.value).toBeCloseTo(symbol.box.height / whole.box.height, 2);
      expect(p.gap).toMatchObject({ axis: "y", from: bottom(symbol.box), to: letters.top });
      expect(p.gap.value).toBeCloseTo(letters.top - bottom(symbol.box), 1);
      expect(p.gap.share).toBeCloseTo(p.gap.value / whole.box.height, 2);
      expect(p.nameToSymbolWidth).toBeCloseTo(name.box.width / symbol.box.width, 2);
      expect(p.centred).toBe(true);
      expect(p.symbolCentreX).toBeCloseTo(symbol.box.x + symbol.box.width / 2, 1);
      expect(p.nameCentreX).toBeCloseTo(name.box.x + name.box.width / 2, 1);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "measures the gap of a side by side logo across, and says it is not centred",
    () => {
      const { proportions: p, symbol, name, whole } = splitOf("beside", draw.beside);
      expect(p.gap).toMatchObject({ axis: "x", from: right(symbol.box), to: name.box.x });
      expect(p.gap.share).toBeCloseTo(p.gap.value / whole.box.width, 2);
      expect(p.centred).toBe(false);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "says a stacked logo off its centre is not centred",
    () => {
      const kit = splitOf("offCentre", () =>
        draw.paint(
          draw.blank(),
          draw.BLACK,
          ...draw.symbolAt(482, 330, 170),
          ...draw.word("noLon", 300, 720),
        ),
      );
      expect(kit.proportions.centred).toBe(false);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "measures a name above its symbol, the gap from the letters' foot down",
    () => {
      const kit = splitOf("nameAbove", () =>
        draw.paint(
          draw.blank(),
          draw.BLACK,
          ...draw.word("noLon", 300, 260),
          ...draw.symbolAt(512, 640, 170),
        ),
      );
      expect(kit.layout).toBe("stacked");
      expect(kit.lockup.layout).toBe("beside");
      expect(kit.proportions.gap).toMatchObject({
        axis: "y",
        from: kit.letters.baseline,
        to: kit.symbol.box.y,
      });
      expect(kit.proportions.gap.value).toBeGreaterThan(0);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "measures a name left of its symbol, the gap from the name across",
    () => {
      const kit = splitOf("nameLeftOfSymbol", () =>
        draw.paint(
          draw.blank(),
          draw.BLACK,
          ...draw.word("noLon", 120, 540),
          ...draw.symbolAt(780, 470, 130),
        ),
      );
      expect(kit.layout).toBe("beside");
      expect(kit.proportions.gap).toMatchObject({
        axis: "x",
        from: right(kit.name.box),
        to: kit.symbol.box.x,
      });
    },
    HEAVY_TIMEOUT,
  );

  it(
    "names the rule of row 5",
    () => {
      expect(LOGO_CLEAR_SPACE_LETTERS).toBe(1);
      expect(LOGO_SMALLEST).toEqual({ letterMm: 2, letterPx: 10, symbolMm: 5, symbolPx: 16 });
    },
    HEAVY_TIMEOUT,
  );

  it(
    "gives clear space of one letter and the smallest sizes, never below the rule",
    () => {
      for (const kit of [splitOf("stacked", draw.stacked), wholeOf("nameAlone", draw.nameAlone)]) {
        const height = (kit.letters as LogoLetters).height;
        expect(kit.clearSpace).toBe(height);
        const { logo } = kit.smallest;
        expect((logo as LogoSize).mm).toBeGreaterThanOrEqual((kit.whole.box.width * 2) / height);
        expect((logo as LogoSize).mm).toBeLessThan((kit.whole.box.width * 2) / height + 0.1);
        expect((logo as LogoSize).px).toBe(Math.ceil((kit.whole.box.width * 10) / height));
      }
      expect(splitOf("stacked", draw.stacked).smallest.symbol).toEqual({ mm: 5, px: 16 });
      expect(wholeOf("nameAlone", draw.nameAlone).smallest.symbol).toBeNull();
    },
    HEAVY_TIMEOUT,
  );

  it(
    "reads the letters of a badge, and gives no letter measure when no line is found",
    () => {
      expect(wholeOf("badge", draw.badge).letters?.height).toBeGreaterThan(0);
      const none = wholeOf("symbolAlone", draw.symbolAlone);
      expect(none.letters).toBeNull();
      expect(none.clearSpace).toBeNull();
      expect(none.smallest).toEqual({ logo: null, symbol: null });
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: no pieces (row 9) and bounds", () => {
  it.each([
    ["a blank picture", "no-ink", () => draw.blank()],
    ["a blank picture with noise", "no-ink", () => draw.noisy(draw.blank())],
    ["specks under the dirt size", "no-ink", () => draw.specks(2)],
    ["thousands of specks", "too-detailed", () => draw.specks(6)],
    ["thin stripes to the frame", "too-detailed", draw.stripes],
    ["a picture to its edges", "not-on-white", draw.photo],
    ["a textured thing on white", "photo", draw.photoOnWhite],
  ])(
    "%s gives %s",
    (_, reason, make) => {
      const { data, width, height } = make();
      expect(cutLogo(data, width, height)).toEqual({ status: "none", reason });
    },
    HEAVY_TIMEOUT,
  );

  it(
    "holds the named bounds",
    () => {
      expect(LOGO_BOUNDS).toEqual({ longSidePx: 1024, parts: 300, outlinePoints: 80_000 });
    },
    HEAVY_TIMEOUT,
  );

  it(
    "takes 300 parts and not one more",
    () => {
      const at = (count: number) => cutLogo(draw.dots(count).data, 1024, 1024);
      expect(at(300).status).not.toBe("none");
      expect(at(301)).toEqual({ status: "none", reason: "too-detailed" });
    },
    HEAVY_TIMEOUT,
  );

  it(
    "drops a part of 16 px as dirt and keeps one of 25",
    () => {
      const at = (side: number) => cutLogo(draw.specks(side).data, 1024, 1024);
      expect(at(4)).toEqual({ status: "none", reason: "no-ink" });
      expect(at(5)).toEqual({ status: "none", reason: "too-detailed" });
    },
    HEAVY_TIMEOUT,
  );

  it(
    "leaves dirt beside a logo out of the pieces",
    () => {
      const dirty = splitOf("dirty", () =>
        draw.paint(draw.beside(), draw.BLACK, draw.rect(20, 20, 4, 4)),
      );
      expect(dirty.whole).toEqual(splitOf("beside", draw.beside).whole);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "takes a little ink on the outer two pixels, and no more than a fiftieth",
    () => {
      const at = (length: number) => {
        const { data } = draw.paint(draw.nameAlone(), draw.BLACK, draw.rect(100, 0, length, 2));
        return cutLogo(data, 1024, 1024);
      };
      expect(at(70).status).not.toBe("none");
      expect(at(100)).toEqual({ status: "none", reason: "not-on-white" });
    },
    HEAVY_TIMEOUT,
  );

  it("does not call a few rough pixels a photo", () => {
    const { data, width, height } = draw.roughChip();
    expect(cutLogo(data, width, height).status).toBe("whole");
  });

  it(
    "reads 1024 px at most on each side",
    () => {
      for (const [width, height] of [
        [1025, 4],
        [4, 1025],
      ] as const) {
        const { data } = draw.blank(width, height);
        expect(cutLogo(data, width, height)).toEqual({ status: "none", reason: "too-large" });
      }
      expect(cutLogo(draw.blank(1024, 4).data, 1024, 4)).toMatchObject({ reason: "no-ink" });
    },
    HEAVY_TIMEOUT,
  );

  it.each([
    [0, 4],
    [4, 0],
    [-4, -4],
    [2.5, 4],
    [Number.NaN, 4],
    [Infinity, 4],
    [8, 8],
  ])(
    "gives bad-input for a size of %s by %s over 64 bytes",
    (width, height) => {
      expect(cutLogo(new Uint8Array(64), width, height)).toEqual({
        status: "none",
        reason: "bad-input",
      });
    },
    HEAVY_TIMEOUT,
  );

  it(
    "never throws on any bytes, and every number it gives is finite",
    () => {
      let seed = 1;
      const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24;
      const numbers = (value: unknown): number[] =>
        typeof value === "number"
          ? [value]
          : value && typeof value === "object"
            ? Object.values(value).flatMap(numbers)
            : [];
      const seen = new Set<string>();
      for (let round = 0; round < 400; round += 1) {
        const width = 8 + (next() % 40);
        const height = 8 + (next() % 40);
        const data = new Uint8Array(width * height * 4).fill(255);
        if (round % 4 === 0) {
          data.forEach((_, i) => (data[i] = next()));
        } else {
          // Blocks of any colour and clearness inside a white frame, so the outlines are reached.
          for (let block = next() % 6; block >= 0; block -= 1) {
            const x0 = 3 + (next() % width);
            const y0 = 3 + (next() % height);
            const colour = [next(), next(), next(), round % 4 === 3 ? next() : 255];
            const size = 1 + (next() % 12);
            for (let y = y0; y < Math.min(height - 3, y0 + size); y += 1) {
              for (let x = x0; x < Math.min(width - 3, x0 + size); x += 1) {
                data.set(colour, (y * width + x) * 4);
              }
            }
          }
        }
        const kit = cutLogo(data, width, height);
        seen.add(kit.status);
        expect(numbers(kit).every(Number.isFinite)).toBe(true);
        if (kit.status !== "none") expect(kit.whole.path).toMatch(/^[MLQCZ0-9 .-]+$/);
      }
      expect([...seen].sort()).toEqual(["none", "split", "whole"]);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "cuts a 1024 px picture and the worst ones in bounded time",
    () => {
      // Sized for CI: see .claude/rules/testing.md. The local times are in the report.
      for (const make of [
        draw.thai,
        draw.stripes,
        draw.checkers,
        () => draw.specks(6),
        () => draw.specks(2),
      ]) {
        const { data, width, height } = make();
        const start = performance.now();
        cutLogo(data, width, height);
        expect(performance.now() - start).toBeLessThan(15_000);
      }
      // Two that go all the way: just inside the bound of outline points, one smooth outline for
      // the curve fit, and of meeting places, a gap at each. A fit that grows with the square of an
      // outline takes minutes here.
      for (const make of [() => draw.spiral(27), () => draw.squares()]) {
        const { data, width, height } = make();
        const start = performance.now();
        expect(cutLogo(data, width, height).status).toBe("whole");
        expect(performance.now() - start).toBeLessThan(15_000);
      }
    },
    HEAVY_TIMEOUT,
  );
});
