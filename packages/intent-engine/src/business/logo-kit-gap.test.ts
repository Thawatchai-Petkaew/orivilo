/**
 * The gap where two colours touch never costs a shape, and no picture gives a broken kit (tech.md
 * version 4). Edges are read from the path data, in picture pixels.
 */
import { describe, expect, it } from "vitest";
import { cutLogo, LOGO_COLOUR_GAP, type LogoKit } from "./logo-kit";
import * as draw from "./logo-kit-fixtures";

/** A test that draws and cuts 1024 px pictures. */
const HEAVY_TIMEOUT = 60_000;
/** How far an edge of a gap may stand from where it belongs, in picture pixels, as every edge. */
const EDGE_BOUND_PX = 0.5;
const WHITE: draw.Colour = [255, 255, 255];

type Cut = Extract<LogoKit, { status: "whole" | "split" }>;

function cut({ data, width, height }: draw.Picture): Cut {
  const kit = cutLogo(data, width, height);
  if (kit.status === "none") throw new Error(kit.reason);
  return kit;
}

/** The loops of the whole logo as points in picture pixels. */
function loopsOf(kit: Cut): Array<Array<[number, number]>> {
  const { x, y, unitsPerPixel } = kit.source;
  return kit.whole.path
    .split("Z")
    .filter(Boolean)
    .map((loop) => {
      const out: Array<[number, number]> = [];
      let at = [0, 0];
      for (const [command] of loop.matchAll(/[MLC][^MLC]*/g)) {
        const n = command.slice(1).trim().split(" ").map(Number);
        const to = n.slice(-2);
        for (let k = 1; k <= (command[0] === "M" ? 1 : 24); k += 1) {
          const t = command[0] === "M" ? 1 : k / 24;
          const u = 1 - t;
          const [px, py] = [0, 1].map((i) =>
            command[0] === "C"
              ? u * u * u * (at[i] as number) +
                3 * u * u * t * (n[i] as number) +
                3 * u * t * t * (n[2 + i] as number) +
                t * t * t * (to[i] as number)
              : u * (at[i] as number) + t * (to[i] as number),
          ) as [number, number];
          out.push([px / unitsPerPixel + x, py / unitsPerPixel + y]);
        }
        at = to;
      }
      return out;
    });
}

/** Where the outlines cross the level line at `y`, from the left. */
const edgesAt = (kit: Cut, y: number) =>
  loopsOf(kit)
    .flatMap((loop) =>
      loop.flatMap(([ax, ay], i) => {
        const [bx, by] = loop[(i + 1) % loop.length] as [number, number];
        return ay > y !== by > y ? [ax + ((y - ay) / (by - ay)) * (bx - ax)] : [];
      }),
    )
    .sort((a, b) => a - b);

/** Columns 624 px high from x 200, so the gap is 7.8 px. */
const columns = (...parts: Array<[draw.Colour, number]>) => {
  const picture = draw.blank();
  let x = 200;
  for (const [colour, width] of parts) {
    draw.paint(picture, colour, draw.rect(x, 200, width, 624));
    x += width;
  }
  return picture;
};
const GAP = 624 * LOGO_COLOUR_GAP.share;

const expectEdges = (kit: Cut, expected: number[]) => {
  const found = edgesAt(kit, 500);
  expect(found).toHaveLength(expected.length);
  found.forEach((x, i) =>
    expect(Math.abs(x - (expected[i] as number))).toBeLessThan(EDGE_BOUND_PX),
  );
};

describe("cutLogo: a gap never costs a shape", () => {
  it(
    "keeps a thin stroke whole and takes the gap from the colours beside it",
    () => {
      const kit = cut(columns([draw.YELLOW, 300], [draw.BLACK, 7], [draw.YELLOW, 317]));
      expect(kit.colourGap).toBe(true);
      expectEdges(kit, [200, 500 - GAP, 500, 507, 507 + GAP, 824]);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "opens none where neither colour is two gaps wide",
    () => {
      const w = 1.7 * GAP;
      const kit = cut(columns([draw.BLACK, w], [draw.ORANGE, w]));
      expect(kit.colourGap).toBe(false);
      expectEdges(kit, [200, 200 + 2 * w]);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "takes half from each where both are two gaps wide",
    () => {
      const w = 2.4 * GAP;
      const kit = cut(columns([draw.BLACK, w], [draw.ORANGE, w]));
      expect(kit.colourGap).toBe(true);
      expectEdges(kit, [200, 200 + w - GAP / 2, 200 + w + GAP / 2, 200 + 2 * w]);
    },
    HEAVY_TIMEOUT,
  );

  it.each([
    ["that falls 60 px in 624", 60],
    ["that falls 300 px in 624", 300],
  ])(
    "keeps the edges of a gap even along a slope %s",
    (_, fall) => {
      const picture = draw.paint(
        draw.blank(),
        draw.BLACK,
        draw.polygon([150, 200], [400, 200], [400 + fall, 824], [150, 824]),
      );
      draw.paint(
        picture,
        draw.ORANGE,
        draw.polygon([400, 200], [900, 200], [900, 824], [400 + fall, 824]),
      );
      const kit = cut(picture);
      const half = Math.max(LOGO_COLOUR_GAP.leastPx, (750 * LOGO_COLOUR_GAP.share) / 1) / 2;
      const length = Math.hypot(fall, 624);
      const offs = loopsOf(kit)
        .flat()
        .filter(([, y]) => y > 230 && y < 794)
        .map(([x, y]) => ((x - 400) * 624 - (y - 200) * fall) / length)
        .filter((d) => Math.abs(d) < 20);
      expect(offs.length).toBeGreaterThan(40);
      for (const side of [-1, 1]) expect(offs.some((d) => d * side > 0)).toBe(true);
      for (const d of offs) expect(Math.abs(Math.abs(d) - half)).toBeLessThan(EDGE_BOUND_PX);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps the edges of a gap even round a circle",
    () => {
      const kit = cut(draw.dotInRing());
      const half = (480 * LOGO_COLOUR_GAP.share) / 2;
      const offs = loopsOf(kit)
        .flat()
        .map(([x, y]) => Math.hypot(x - 512, y - 512) - 160)
        .filter((d) => Math.abs(d) < 20);
      // Each side of the gap is an even circle, half a gap from the drawn line.
      for (const side of [offs.filter((d) => d < 0), offs.filter((d) => d > 0)]) {
        expect(side.length).toBeGreaterThan(100);
        const mean = side.reduce((sum, d) => sum + d, 0) / side.length;
        expect(Math.abs(Math.abs(mean) - half)).toBeLessThan(EDGE_BOUND_PX);
        for (const d of side) expect(Math.abs(d - mean)).toBeLessThan(EDGE_BOUND_PX);
      }
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: the edges of a gap where the room changes", () => {
  it(
    "go over from one share to the other without a step",
    () => {
      // Black is narrow for 100 rows, then wide: the gap moves from the orange side to the middle.
      const picture = columns([draw.ORANGE, 300]);
      draw.paint(picture, draw.BLACK, draw.rect(500, 200, 7, 624), draw.rect(500, 500, 40, 324));
      const kit = cut(picture);
      const edge = (y: number) =>
        edgesAt(kit, y).filter((x) => x > 470 && x < 500 + 1)[0] as number;
      expect(500 - edge(350)).toBeCloseTo(GAP, 0);
      expect(500 - edge(700)).toBeCloseTo(GAP / 2, 0);
      for (let y = 480; y < 520; y += 1) {
        expect(Math.abs(edge(y + 1) - edge(y))).toBeLessThan(2);
      }
    },
    HEAVY_TIMEOUT,
  );

  it(
    "stay even where the room comes and goes every few pixels",
    () => {
      const picture = columns([draw.ORANGE, 300]);
      const teeth = Array.from({ length: 50 }, (_, i) => draw.rect(500, 300 + i * 8, 40, 4));
      draw.paint(picture, draw.BLACK, draw.rect(500, 200, 7, 624), ...teeth);
      const kit = cut(picture);
      // Both edges of the gap: the orange one, and the black one beside the narrow stroke.
      for (const [from, to] of [
        [470, 499.9],
        [499.9, 506],
      ] as const) {
        const edges = Array.from(
          { length: 320 },
          (_, i) => edgesAt(kit, 330 + i).filter((x) => x > from && x < to)[0] as number,
        );
        expect(Math.max(...edges) - Math.min(...edges)).toBeLessThan(2 * EDGE_BOUND_PX);
      }
    },
    HEAVY_TIMEOUT,
  );

  it.each([
    ["rising", -1],
    ["falling", 1],
  ])(
    "keeps a thin slanted stroke whole, %s",
    (_, way) => {
      const at = (y: number) => 512 + way * 0.5 * (y - 512);
      const slanted = (from: number, to: number) =>
        draw.polygon(
          [at(200) + from, 200],
          [at(200) + to, 200],
          [at(824) + to, 824],
          [at(824) + from, 824],
        );
      const picture = draw.paint(draw.blank(), draw.YELLOW, slanted(-200, 0));
      draw.paint(picture, draw.YELLOW, slanted(8, 208));
      draw.paint(picture, draw.BLACK, slanted(0, 8));
      const kit = cut(picture);
      for (let y = 300; y < 720; y += 7) {
        const inner = edgesAt(kit, y).filter((x) => Math.abs(x - at(y) - 4) < 8);
        expect(inner).toHaveLength(2);
        expect((inner[1] as number) - (inner[0] as number)).toBeGreaterThan(7);
      }
    },
    HEAVY_TIMEOUT,
  );

  it(
    "leaves nothing under the dirt size once a gap is open",
    () => {
      // A part of 21 px: not dirt by its pixels, under the dirt size by its outline.
      const speck = draw.rect(100, 100, 3, 7);
      const alone = draw.paint(columns([draw.ORANGE, 300]), draw.ORANGE, speck);
      expect(loopsOf(cut(alone))).toHaveLength(2);
      const gapped = draw.paint(columns([draw.ORANGE, 300], [draw.BLACK, 300]), draw.BLACK, speck);
      expect(loopsOf(cut(gapped))).toHaveLength(2);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "gives no split when nothing is left of the symbol",
    () => {
      const picture = draw.paint(draw.blank(), draw.BLACK, ...draw.word("noLon", 300, 720));
      draw.paint(picture, draw.BLACK, draw.rect(510, 300, 3, 7));
      const { data } = picture;
      expect(cutLogo(data, 1024, 1024).status).toBe("split");
      // Half of the L's stem in another colour: a gap opens, far from the symbol.
      draw.paint(picture, draw.ORANGE, draw.rect(490, 660, 18, 40));
      const kit = cutLogo(data, 1024, 1024);
      expect(kit.status).toBe("whole");
      unbroken(kit);
    },
    HEAVY_TIMEOUT,
  );
});

/** Every number of a kit, wherever it stands. */
const numbers = (value: unknown): number[] =>
  typeof value === "number"
    ? [value]
    : value && typeof value === "object"
      ? Object.values(value).flatMap(numbers)
      : [];

function unbroken(kit: LogoKit) {
  expect(numbers(kit).every(Number.isFinite)).toBe(true);
  if (kit.status === "none") return;
  const pieces = kit.status === "split" ? [kit.whole, kit.symbol, kit.name] : [kit.whole];
  for (const { path, box } of pieces) {
    expect(path).toMatch(/^M[MLCZ0-9 .-]+Z$/);
    expect(box.width).toBeGreaterThan(0);
    expect(box.height).toBeGreaterThan(0);
  }
}

/** A picture of `width` by 60 px with boxes of one colour, every `step`th column painted. */
function strip(
  width: number,
  ...boxes: Array<[number, number, number, number, draw.Colour, number?]>
) {
  const picture = draw.blank(width, 60);
  for (const [x0, y0, w, h, colour, step = 1] of boxes) {
    for (let y = y0; y < y0 + h; y += 1) {
      for (let x = x0; x < x0 + w; x += step) picture.data.set(colour, (y * width + x) * 4);
    }
  }
  return picture;
}

/** A name, and an icon of even bands of two colours 4 px high. */
function banded(nameX: number, x: number, y: number) {
  const picture = draw.paint(draw.blank(), draw.BLACK, ...draw.word("noLonnoL", nameX, 720));
  for (let i = 0; i < 20; i += 1) {
    draw.paint(picture, i % 2 ? draw.BLUE : draw.RED, draw.rect(x, y + 4 * i, 80, 4));
  }
  return picture;
}

describe("cutLogo: no picture gives a broken kit", () => {
  const rule: Array<[number, number, number, number, draw.Colour]> = [
    [20, 10, 560, 3, draw.RED],
    [20, 13, 560, 3, draw.BLUE],
  ];
  it.each([
    ["an icon of fine bands over a name", () => banded(160, 460, 480)],
    ["an icon of fine bands beside a name", () => banded(180, 60, 632)],
    ["two fine rules of two colours", () => strip(620, ...rule)],
    [
      "one pixel left at the edge value",
      () =>
        strip(
          620,
          ...rule,
          [97, 27, 13, 13, draw.BLUE],
          [97, 27, 1, 1, WHITE],
          [109, 27, 1, 1, WHITE],
          [97, 39, 1, 1, WHITE],
          [109, 39, 1, 1, WHITE],
          [100, 30, 7, 7, draw.RED],
        ),
    ],
    [
      "a hairline with no height",
      () => strip(1024, [100, 30, 800, 1, [155, 155, 155]], [100, 28, 800, 1, [55, 55, 55], 5]),
    ],
    [
      "stripes of 4 px in two colours",
      () =>
        strip(
          600,
          ...Array.from({ length: 70 }, (_, i): [number, number, number, number, draw.Colour] => [
            20 + 8 * i,
            10,
            4,
            40,
            draw.RED,
          ]),
          ...Array.from({ length: 70 }, (_, i): [number, number, number, number, draw.Colour] => [
            24 + 8 * i,
            10,
            4,
            40,
            draw.BLUE,
          ]),
        ),
    ],
  ])(
    "%s",
    (_, make) => {
      const { data, width, height } = make();
      unbroken(cutLogo(data, width, height));
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps the icon of fine bands in the whole logo",
    () => {
      const kit = cut(banded(180, 60, 632));
      expect(kit.source.x).toBeCloseTo(60, 0);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "gives source and the lockup's scales to six decimals",
    () => {
      const kit = cut(draw.stacked());
      if (kit.status !== "split") throw new Error(kit.status);
      const { symbol, name } = kit.lockup;
      for (const value of [...Object.values(kit.source), symbol.scale, name.scale]) {
        expect(value).toBe(Math.round(value * 1e6) / 1e6);
      }
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps a flat symbol no wider than the name, side by side too",
    () => {
      const kit = cut(
        draw.paint(
          draw.blank(),
          draw.BLACK,
          ...draw.word("noLon", 300, 560),
          draw.stroke(310, 620, 730, 620, 6),
        ),
      );
      if (kit.status !== "split") throw new Error(kit.status);
      expect(kit.lockup.layout).toBe("beside");
      const { symbol, name } = kit.lockup;
      expect(kit.symbol.box.width * symbol.scale).toBeLessThanOrEqual(
        kit.name.box.width * name.scale + 0.1,
      );
    },
    HEAVY_TIMEOUT,
  );
});
