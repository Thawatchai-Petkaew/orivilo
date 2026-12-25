/**
 * What makes a split unsure (tech.md version 7, points 2 to 4 and 6 to 8). The letters are those of
 * `logo-kit-fixtures`: `n` and `o` stand 70 px high and `L` 100. A `block` stands for a letter where
 * the space between letters matters.
 */
import { describe, expect, it } from "vitest";
import { cutLogo, type LogoKit, type LogoPiece } from "./logo-kit";
import * as draw from "./logo-kit-fixtures";

/** A test that draws and cuts 1024 px pictures. */
const HEAVY_TIMEOUT = 60_000;
/** A letter's height, and the foot of the letters. */
const X = 70;
const BASE = 720;

type About = NonNullable<Parameters<typeof cutLogo>[3]>;

const black = (...shapes: draw.Shape[]) => draw.paint(draw.blank(), draw.BLACK, ...shapes);
const cut = (shapes: draw.Shape[], name?: string) => {
  const { data, width, height } = black(...shapes);
  const about: About | undefined = name === undefined ? undefined : { name };
  return cutLogo(data, width, height, about);
};
const loops = (piece: LogoPiece) => piece.path.match(/M/g)?.length ?? 0;

function split(kit: LogoKit) {
  if (kit.status !== "split") throw new Error(JSON.stringify(kit).slice(0, 80));
  return kit;
}
const notClear = (kit: LogoKit) => {
  expect(kit).toMatchObject({ status: "whole", reason: "not-clear", letters: null });
};

/** The ring and disc far over the letters. */
const symbol = draw.symbolAt(512, 250, 130);
/** `count` letters as blocks, `space` apart, from `x`. */
const blocks = (count: number, x = 300, space = 14) =>
  Array.from({ length: count }, (_, i) => draw.rect(x + i * (40 + space), BASE - X, 40, X));
/** Joins the first two letters of `nnnnn` at (300, `base`), so that one place in the count is free. */
const touch = (base: number) => draw.stroke(352, base - 9, 400, base - 9, 18);

/** Two leaves over a stem, or what is named instead of the stem. */
const leaves = [draw.stroke(470, 430, 420, 390, 50), draw.stroke(554, 430, 604, 390, 50)];

describe("cutLogo: a part of the symbol takes no letter's place (points 2 and 6)", () => {
  const word = draw.word("nnnnn", 300, 640);

  // Review R1-3: each split was given as sure, with the part in the name.
  it.each([
    ["a stem over the line", [...leaves, draw.rect(505, 470, 14, 60)]],
    ["a cup in the letters' row", [draw.rect(150, 565, 90, 75), draw.rect(120, 662, 150, 10)]],
    ["a dot over the name", [...leaves, draw.disc(512, 530, 24)]],
  ])(
    "gives no split when two letters touch and %s stands by",
    (_, part) => {
      notClear(cut([...part, ...word, touch(640)], "nnnnn"));
    },
    HEAVY_TIMEOUT,
  );

  it(
    "gives no split when a part of the symbol stands nearer the name than the rest of it",
    () => {
      // A body far under its flame, as a candle's: nearer the name than the flame.
      const over = (y: number) => [draw.disc(512, 300, 60), draw.rect(487, y, 50, 90), ...word];
      split(cut(over(400), "nnnnn"));
      notClear(cut(over(440), "nnnnn"));
      // The same without a written name.
      notClear(cut(over(440)));
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps a part drawn inside another with it, however far apart their ink is",
    () => {
      // The disc stands 59 px from its ring, the ring 35 px from the letters.
      const kit = split(cut([...draw.symbolAt(512, 390, 130), ...word], "nnnnn"));
      expect(loops(kit.symbol)).toBe(3);
    },
    HEAVY_TIMEOUT,
  );

  // The part counts as a letter by its height; only how much of it stands in the line says not.
  it(
    "counts as a letter only what stands half a letter or more within the line",
    () => {
      // A bar between the second and the third letter, `inLine` of a letter's height in the line.
      const bar = (inLine: number) => [
        ...symbol,
        ...blocks(2),
        draw.rect(400, BASE - X - 60 + inLine * X, 24, 60),
        ...blocks(1, 430),
      ];
      split(cut(bar(0.6), "nnnn"));
      notClear(cut(bar(0.35), "nnnn"));
    },
    HEAVY_TIMEOUT,
  );

  it(
    "joins a mark over the letters up to 1.1 letters high",
    () => {
      const mark = (tall: number) => [
        ...symbol,
        ...blocks(3),
        draw.rect(380, BASE - X - 8 - tall * X, 24, tall * X),
      ];
      const joined = split(cut(mark(1.0), "nn่n"));
      expect(loops(joined.name)).toBe(4);
      notClear(cut(mark(1.2), "nn่n"));
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: no letter is left in the symbol (point 3)", () => {
  const house = draw.symbolAt(200, 520, 120);
  const onno = draw.word("onno", 500, 600);

  // Review R1-1: each was split with the letter in the symbol.
  it.each([
    [
      "a Q, from over the line to under its foot",
      "Qonno",
      [draw.ring(440, 550, 41, 18), draw.stroke(445, 575, 478, 621, 18)],
    ],
    [
      "a J, two letters high",
      "Jonno",
      [draw.stroke(470, 509, 470, 620, 18), draw.stroke(470, 620, 448, 631, 18)],
    ],
  ])(
    "gives no split for %s",
    (_, name, letter) => {
      notClear(cut([...house, ...letter, ...onno], name));
    },
    HEAVY_TIMEOUT,
  );

  it(
    "takes a tall part for the lost letter up to 0.6 letters from the name and 3 letters high",
    () => {
      // Five letters written, four drawn: a bar over the line's top and past its foot.
      const bar = (away: number, tall: number) => [
        // Beside the bar, so that the bar is nearer the symbol than the rest of it could be.
        ...draw.symbolAt(217, 600, 80),
        ...blocks(4, 400),
        draw.rect(400 - away * X - 24, BASE + 20 - tall * X, 24, tall * X),
      ];
      notClear(cut(bar(0.45, 2.2), "nnnnn"));
      split(cut(bar(0.8, 2.2), "nnnnn"));
      notClear(cut(bar(0.45, 2.8), "nnnnn"));
      split(cut(bar(0.45, 3.2), "nnnnn"));
      // With every letter found, the same bar is the symbol's.
      split(cut(bar(0.45, 2.2), "nnnn"));
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: a row told by its count (point 4)", () => {
  /** Drops of three heights side by side, far over the letters. */
  const drops = (...heights: number[]) =>
    heights.map((h, i) => draw.rect(330 + i * 100, 300, 40, h));

  it(
    "gives no split for as many parts side by side as the name has letters, three or more",
    () => {
      notClear(cut([...drops(60, 110, 200), ...blocks(3)], "nnn"));
      split(cut([...drops(60, 110, 200), ...blocks(4)], "nnnn"));
      split(cut([...drops(60, 200), ...blocks(2)], "nn"));
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: no more wide gaps in a line than the name has spaces (point 7)", () => {
  /** Letters `space` apart, and one more after a gap of `gap` px. */
  const line = (space: number, gap: number) => [
    ...symbol,
    ...blocks(3, 300, space),
    draw.rect(300 + 3 * 40 + 2 * space + gap, BASE - X, 40, X),
  ];

  it(
    "counts a gap over 2.5 times the line's middle one",
    () => {
      split(cut(line(29, 62), "nnnn"));
      notClear(cut(line(29, 84), "nnnn"));
      // The written name's space allows it.
      split(cut(line(29, 84), "nnn n"));
    },
    HEAVY_TIMEOUT,
  );

  it(
    "counts a gap only past 0.55 letter heights",
    () => {
      split(cut(line(8, 33), "nnnn"));
      notClear(cut(line(8, 45), "nnnn"));
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: an empty band only without doubt (point 8)", () => {
  /** `nnnn` joined by one stroke along its foot. */
  const joined = (x: number, base: number) => [
    ...draw.word("nnnn", x, base),
    draw.stroke(x + 9, base - 9, x + 331, base - 9, 18),
  ];
  const waves = [494, 524, 554].map((y) => draw.stroke(528, y, 732, y, 16));
  const hill = draw.polygon([512, 360], [700, 460], [324, 460]);

  // Review R2-1: each was split, two of them with the name and the symbol changed over.
  it.each([
    ["a joined name left of a wide symbol", [...joined(100, 560), ...waves]],
    ["a wide symbol over a joined name", [hill, ...joined(342, 600)]],
    ["a symbol with a wide band inside it", [draw.disc(512, 210, 60), hill, ...joined(342, 590)]],
    ["two bands about as wide", [draw.disc(512, 250, 60), hill, ...joined(342, 600)]],
  ])(
    "gives no split for %s",
    (_, shapes) => {
      notClear(cut(shapes, "nnnn"));
    },
    HEAVY_TIMEOUT,
  );

  it(
    "takes a second band for a rival from 0.6 of the widest",
    () => {
      // The sun `high` px over the hill, the name 100 px under it.
      const two = (high: number) => [draw.disc(512, 300 - high, 60), hill, ...joined(342, 630)];
      split(cut(two(45), "nnnn"));
      notClear(cut(two(75), "nnnn"));
    },
    HEAVY_TIMEOUT,
  );

  it(
    "checks the written name against the band's parts",
    () => {
      const shapes = [...draw.symbolAt(512, 300, 130), ...joined(342, 590), draw.disc(690, 590, 8)];
      split(cut(shapes, "nnnn."));
      // A dot the written name does not have.
      notClear(cut(shapes, "nnnn"));
    },
    HEAVY_TIMEOUT,
  );

  // Review R1-8: what a joined word's box measures is no letter.
  it(
    "gives no letter measures for a split by the band, and still the other lockup",
    () => {
      // A capital and a tail on the joined word.
      const word = [...draw.word("Lnny", 340, 680), draw.stroke(349, 671, 628, 671, 18)];
      const kit = split(cut([...draw.symbolAt(512, 300, 130), ...word], "Lnny"));
      expect(kit.letters).toBeNull();
      expect(kit.clearSpace).toBeNull();
      expect(kit.smallest).toEqual({ logo: null, symbol: { mm: 5, px: 16 } });
      expect(kit.lockup.layout).toBe("beside");
      expect(kit.lockup.width).toBeGreaterThan(0);
      expect(kit.lockup.symbol.scale).toBeGreaterThan(0);
    },
    HEAVY_TIMEOUT,
  );
});
