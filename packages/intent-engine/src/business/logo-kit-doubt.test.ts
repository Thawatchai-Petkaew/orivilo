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
/** `count` letters, the last one wider: a row that does not read the same from both ends. */
const unlike = (count: number, x = 300) => [
  ...blocks(count - 1, x),
  draw.rect(x + (count - 1) * 54, BASE - X, 56, X),
];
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
      // The `o` at its end: a row that reads the same from both ends is not taken (point 9).
      const over = (y: number) => [
        draw.disc(512, 300, 60),
        draw.rect(487, y, 50, 90),
        ...draw.word("nnnno", 300, 640),
      ];
      split(cut(over(400), "nnnno"));
      notClear(cut(over(440), "nnnno"));
      // The same without a written name.
      notClear(cut(over(440)));
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps a part drawn inside another with it, however far apart their ink is",
    () => {
      // The disc stands 59 px from its ring, the ring 35 px from the letters.
      const other = draw.word("nnnno", 300, 640);
      const kit = split(cut([...draw.symbolAt(512, 390, 130), ...other], "nnnno"));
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
        // Beside the bar, so that the bar is nearer the symbol than the rest of it could be, and
        // higher than it: on one foot the two would be a row.
        ...draw.symbolAt(217, 545, 80),
        ...unlike(4, 400),
        draw.rect(400 - away * X - 24, BASE + 20 - tall * X, 24, tall * X),
      ];
      notClear(cut(bar(0.45, 2.2), "nnnnn"));
      split(cut(bar(0.8, 2.2), "nnnnn"));
      notClear(cut(bar(0.45, 2.8), "nnnnn"));
      split(cut(bar(0.45, 3.2), "nnnnn"));
      // With every letter found, the same bar is the symbol's.
      split(cut(bar(0.45, 2.2), "nnnn"));
      // A word of one letter stands a space away from the rest of the name.
      notClear(cut(bar(0.8, 2.2), "n nnnn"));
      notClear(cut(bar(0.8, 2.2), "nnnn n"));
      split(cut(bar(1.3, 2.2), "n nnnn"));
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
      split(cut([...drops(60, 110, 200), ...unlike(4)], "nnnn"));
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
    draw.rect(300 + 3 * 40 + 2 * space + gap, BASE - X, 56, X),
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

// Review R3: a split was given as sure while the symbol still held a line of the name, or the name.
describe("cutLogo: the last question, what may still be the name (point 9)", () => {
  /** The ring and disc far over two lines. */
  const top = draw.symbolAt(512, 240, 120);

  // R3-1: a short first line of three letters over a longer one.
  it.each([
    [3, 12],
    [3, 16],
    [2, 16],
  ])(
    "leaves no short first line in the symbol: %i letters over %i",
    (letters, count) => {
      const first = "ก".repeat(letters);
      // The tall L at its end: the line does not read the same from both ends.
      const second = `${"n".repeat(count - 1)}L`;
      const shapes = [
        ...top,
        ...draw.word(first, 370, 520, 1.2),
        ...draw.word(second, 512 - count * 24, 640, 0.55),
      ];
      notClear(cut(shapes, `${first} ${second}`));
    },
    HEAVY_TIMEOUT,
  );

  /** `nnn` over `กกกกก`, with `count` marks 32 px high under the second line. */
  const marked = (count: number) => [
    ...draw.symbolAt(512, 240, 110),
    ...draw.word("nnn", 350, 560, 1.3),
    ...draw.word("กกกกก", 290, 720),
    ...Array.from({ length: count }, (_, i) => draw.rect(330 + i * 95, 732, 14, 32)),
  ];

  // R3-2: like marks under the second line made a line of their own, and the first went out.
  it.each([
    [2, "nnn กุกุกกก"],
    [3, "nnn กุกุกุกก"],
  ])(
    "takes %i like marks under a line for no line of the name",
    (count, name) => {
      expect(loops(split(cut(marked(count), name)).symbol)).toBe(3);
    },
    HEAVY_TIMEOUT,
  );

  // R3-2: dots of the symbol filled the count, and the second line stayed in it.
  it(
    "takes a symbol of three dots for no line of a name",
    () => {
      const dots = [412, 512, 612].map((x) => draw.disc(x, 340, 26));
      const shapes = [
        draw.ring(512, 140, 80, 30),
        ...dots,
        ...draw.word("nnnnnn", 250, 460),
        ...draw.word("กกกก", 320, 590),
      ];
      const kit = cut(shapes, "nnnnnn กกกก");
      if (kit.status === "split") expect(loops(split(kit).symbol)).toBe(5);
      else notClear(kit);
    },
    HEAVY_TIMEOUT,
  );

  // The dots fill the count to the letter; the second line is what is left, a longer row than theirs.
  it(
    "takes no row of dots for a line while a row as long is left in the symbol",
    () => {
      const dots = [412, 512, 612].map((x) => draw.disc(x, 340, 26));
      const shapes = [
        ...dots,
        ...draw.word("nnnnnn", 250, 460),
        ...draw.word("กกก", 370, 590),
        // Close under the second line, so that the line stands nearer the ring than the name.
        draw.ring(512, 705, 80, 30),
      ];
      notClear(cut(shapes, "nnnnnn กกก"));
    },
    HEAVY_TIMEOUT,
  );

  /** `nnnn...` joined by one stroke along its foot: a name in one part. */
  const joinedWord = (count: number) => [
    ...draw.word("n".repeat(count), 512 - count * 45, 720),
    draw.stroke(521 - count * 45, 711, 512 + count * 45 - 38, 711, 18),
  ];

  // R3-3: a symbol of like parts was read as the name, and the word as the symbol.
  it.each([
    ["three dots over 4 letters", [392, 512, 632].map((x) => draw.disc(x, 460, 40)), 4],
    [
      "five petals over 6 letters",
      [272, 392, 512, 632, 752].map((x) => draw.stroke(x, 420, x, 490, 60)),
      6,
    ],
  ])(
    "gives no split for %s",
    (_, parts, count) => {
      notClear(cut([...parts, ...joinedWord(count)], "n".repeat(count)));
    },
    HEAVY_TIMEOUT,
  );

  // A word of joined letters in two parts, beside as many like parts as it has letters.
  it(
    "takes no row that reads the same from both ends, whatever stands beside it",
    () => {
      const dots = [392, 512, 632].map((x) => draw.disc(x, 420, 40));
      const word = [draw.rect(440, 600, 56, 150), draw.rect(512, 650, 80, 100)];
      notClear(cut([...dots, ...word], "nnn"));
      // Letters differ from end to end.
      split(cut([...dots.slice(0, 2), draw.disc(632, 420, 33), ...word], "nnn"));
      // As wide as each other, on one foot, and of two heights.
      const bars = [392, 512, 632].map((x, i) => {
        const tall = i === 2 ? 84 : 70;
        return draw.rect(x - 30, 460 - tall, 60, tall);
      });
      split(cut([...bars, ...word], "nnn"));
      const under = (text: string) => [
        ...draw.symbolAt(512, 250, 130),
        ...draw.word(text, 380, BASE),
      ];
      notClear(cut(under("nnn"), "nnn"));
      split(cut(under("nno"), "nno"));
    },
    HEAVY_TIMEOUT,
  );

  // R4-1: the same beside a short word in one stroke, which is neither wide nor in two parts. Each
  // split was given as sure, with the discs as the name and the word as the symbol.
  it.each([
    ["three discs of one size", [30, 30, 30]],
    ["a small, a large and a small disc", [30, 42, 30]],
  ])(
    "takes %s for no name of 3 letters beside a word in one stroke",
    (_, radii) => {
      const discs = radii.map((r, i) => draw.disc(180 + i * 90, 520, r));
      const word = [draw.stroke(480, 420, 480, 560, 24), draw.stroke(480, 560, 640, 470, 24)];
      notClear(cut([...discs, ...word], "Joy"));
    },
    HEAVY_TIMEOUT,
  );

  // R4-2: capitals over small letters are a little more than 4 times as high.
  it(
    "finds capitals left in the symbol over a small line",
    () => {
      const second = `${"n".repeat(11)}L`;
      const shapes = [
        ...draw.symbolAt(512, 240, 110),
        ...draw.word("กกก", 290, 560, 1.6),
        ...draw.word(second, 512 - 12 * 16, 660, 0.35),
      ];
      notClear(cut(shapes, `กกก ${second}`));
    },
    HEAVY_TIMEOUT,
  );

  // A row over 6 letter heights is the drawing's own: here two bars, while a letter is not found.
  it(
    "looks for a line among parts up to 6 times as high as the letters found",
    () => {
      const beside = (tall: number) => [
        ...[430, 550].map((x) => draw.rect(x, 580 - tall, 50, tall)),
        ...unlike(5, 380),
      ];
      notClear(cut(beside(370), "nnnnnn"));
      split(cut(beside(450), "nnnnnn"));
    },
    HEAVY_TIMEOUT,
  );

  // R4-1: the bars of a chart were read as a short name, and the joined word as the symbol.
  it(
    "takes no row for three letters or more that is under 1.6 letter heights wide",
    () => {
      const bars = (pitch: number, heights = [55, 80, 68]) =>
        heights.map((tall, i) => draw.rect(200 + i * pitch, 560 - tall, 24, tall));
      const word = [draw.stroke(480, 420, 480, 560, 24), draw.stroke(480, 560, 640, 470, 24)];
      notClear(cut([...bars(38), ...word], "Joy"));
      split(cut([...bars(46), ...word], "Joy"));
      // Two letters may be as narrow as that.
      split(cut([...bars(38, [68, 80]), ...word], "Jo"));
    },
    HEAVY_TIMEOUT,
  );

  // R4-1: the last letter of a joined word was given as the symbol.
  it(
    "takes nothing that lies wholly within the letters' line for the symbol",
    () => {
      const dot = (y: number) => [...unlike(4), draw.disc(850, y, 18)];
      notClear(cut(dot(BASE - 35), "nnnn"));
      split(cut(dot(BASE - 150), "nnnn"));
      // Up to 0.22 letter heights over the line or under it is still within it.
      notClear(cut(dot(BASE - X + 11), "nnnn"));
      split(cut(dot(BASE - X - 7), "nnnn"));
      notClear(cut(dot(BASE - 10), "nnnn"));
      split(cut(dot(BASE + 7), "nnnn"));
    },
    HEAVY_TIMEOUT,
  );

  // Dots of two sizes, so that the row does not read the same from both ends.
  it(
    "gives no split for a wide thing left in the symbol while a letter is not found",
    () => {
      const dots = [draw.disc(392, 460, 40), draw.disc(512, 460, 40), draw.disc(632, 460, 30)];
      notClear(cut([...dots, ...joinedWord(4)], "nnnn"));
      split(cut([...dots, ...joinedWord(4)], "nnn"));
    },
    HEAVY_TIMEOUT,
  );

  // A far larger drawing is no rival row, and must not hide the small line beside it.
  it(
    "finds the line in the symbol beside a far larger drawing",
    () => {
      const bars = [430, 550].map((x) => draw.rect(x, 90, 50, 330));
      const second = `${"n".repeat(9)}L`;
      const shapes = [
        ...bars,
        ...draw.word("กก", 420, 540, 1.2),
        ...draw.word(second, 290, 660, 0.55),
      ];
      notClear(cut(shapes, `กก ${second}`));
    },
    HEAVY_TIMEOUT,
  );

  /** Two letters far apart, `tall` high, from `y` under a line of five (x 290 to 730). */
  const under = (tall: number, y = 585, right = 640) => [
    ...draw.symbolAt(512, 250, 130),
    ...draw.word("nnnnn", 290, 560),
    draw.rect(330, y, 34, tall),
    draw.rect(right, y, 34, tall),
  ];

  it(
    "takes letters set far apart for a line: more of them than the name has marks, or as high",
    () => {
      // Two small parts, and a name with no mark: its second line.
      expect(loops(split(cut(under(40), "nnnnn nn")).symbol)).toBe(3);
      // Two marks written, and parts too high to be marks.
      expect(loops(split(cut(under(60), "nnnnn n่n่")).symbol)).toBe(3);
      // Small enough, but further under the line than a mark stands, or past its end.
      expect(loops(split(cut(under(40, 640), "nnnnn n่n่")).symbol)).toBe(3);
      expect(loops(split(cut(under(40, 585, 760), "nnnnn n่n่")).symbol)).toBe(3);
    },
    HEAVY_TIMEOUT,
  );

  // A split by the empty band: the first word of the name stood with the drawing under it.
  it(
    "gives no split by the band while a joined word is left in the symbol",
    () => {
      const first = [
        ...draw.word("nnnn", 120, 420),
        draw.stroke(129, 411, 448, 411, 18),
        ...draw.symbolAt(290, 560, 60),
      ];
      const second = [...draw.word("nn", 620, 420, 1.7), draw.stroke(635, 405, 800, 405, 30)];
      notClear(cut([...first, ...second], "nnnn nn"));
      // A part under two letter heights wide is no word.
      const bar = draw.rect(215, 340, 150, 60);
      split(cut([bar, ...draw.symbolAt(290, 560, 60), ...second], "nnnn nn"));
    },
    HEAVY_TIMEOUT,
  );

  // Read letter by letter, one wide part far from a row is the drawing's own.
  it(
    "asks for a wide part only of a split by the band",
    () => {
      const shapes = [
        draw.rect(142, 340, 150, 50),
        ...draw.symbolAt(217, 500, 80),
        ...unlike(5, 400),
      ];
      split(cut(shapes, "nnnn nn"));
    },
    HEAVY_TIMEOUT,
  );

  it(
    "reads a name of one word in one line only",
    () => {
      const shapes = [...top, ...draw.word("nnn", 380, 520), ...draw.word("nnn", 380, 630)];
      split(cut(shapes, "nnn nnn"));
      notClear(cut(shapes, "nnnnnn"));
    },
    HEAVY_TIMEOUT,
  );
});
