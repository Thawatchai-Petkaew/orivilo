import { describe, expect, it } from "vitest";
import { cutLogo, type LogoBox, type LogoKit, type LogoLetters, type LogoPiece } from "./logo-kit";
import * as draw from "./logo-kit-fixtures";

/** A test that draws and cuts 1024 px pictures. */
const HEAVY_TIMEOUT = 60_000;

type About = NonNullable<Parameters<typeof cutLogo>[3]>;

const pictures = new Map<string, draw.Picture>();
function cut(name: string, make: () => draw.Picture, about?: About): LogoKit {
  let picture = pictures.get(name);
  if (!picture) pictures.set(name, (picture = make()));
  return cutLogo(picture.data, picture.width, picture.height, about);
}
function split(kit: LogoKit) {
  if (kit.status !== "split") throw new Error(JSON.stringify(kit).slice(0, 80));
  // A split read letter by letter has letters; only one by the empty band has none.
  return kit as typeof kit & { letters: LogoLetters };
}
function whole(kit: LogoKit) {
  if (kit.status !== "whole") throw new Error(kit.status);
  return kit;
}

const right = (b: LogoBox) => b.x + b.width;
const bottom = (b: LogoBox) => b.y + b.height;
const loops = (piece: LogoPiece) => piece.path.match(/M/g)?.length ?? 0;
/** A place of the picture, down, in the units of the logo. */
const unitsDown = (kit: ReturnType<typeof whole | typeof split>, py: number) =>
  (py - kit.source.y) * kit.source.unitsPerPixel;
const inPx = (kit: ReturnType<typeof whole | typeof split>, units: number) =>
  units / kit.source.unitsPerPixel;

const black = (...shapes: draw.Shape[]) => draw.paint(draw.blank(), draw.BLACK, ...shapes);
/** A word with its middle on the picture's middle. */
const centred = (text: string, base: number, scale = 1) =>
  draw.word(text, 512 - (draw.advanceOf(text) * scale) / 2, base, scale);

/** A drawing as big as two letters stands inside the name. */
const drawingInLetter = () =>
  black(...draw.word("nLo", 220, 560), draw.disc(575, 525, 70), ...draw.word("n", 660, 560));
/** A stroke runs under the name and joins its first letter to its fourth. */
const longStroke = () =>
  black(
    ...draw.word("noLon", 300, 560),
    draw.stroke(309, 551, 309, 630, 16),
    draw.stroke(309, 630, 640, 630, 16),
    draw.stroke(640, 630, 615, 545, 16),
  );
const lineUnder = () => black(...draw.word("noLon", 300, 560), draw.stroke(310, 620, 730, 620, 14));

/** Three Thai letters with a tone mark, over a smaller Latin line, under a symbol. */
const thaiOverLatin = () =>
  black(
    ...draw.symbolAt(512, 300, 150),
    ...centred("กกก", 650),
    draw.stroke(505, 550, 512, 570, 14),
    ...centred("noLon", 755, 0.7),
  );
/** The other way round, with a vowel under the Thai line. */
const latinOverThai = () =>
  black(
    ...draw.symbolAt(512, 300, 150),
    ...centred("noLon", 640),
    ...centred("กกก", 752, 0.7),
    draw.stroke(505, 764, 505, 778, 12),
  );
/** Large Thai letters over a small Latin line whose tallest letter is well over its middle one. */
const largeThaiOverMixedCase = () =>
  black(
    ...draw.symbolAt(512, 250, 150),
    ...centred("กกก", 600, 1.5),
    ...centred("noLon", 700, 0.5),
  );
const twoLinesBeside = () =>
  black(
    ...draw.symbolAt(210, 512, 130),
    ...draw.word("กกก", 440, 500),
    ...draw.word("noLon", 440, 605, 0.7),
  );
/** A ring symbol over one line; the first two letters touch. */
const joinedLetters = () =>
  black(
    ...draw.symbolAt(512, 330, 170),
    ...draw.word("nnon", 320, 720),
    draw.stroke(330, 711, 460, 711, 18),
  );
/** Three like shapes in a row over a name whose letters all join. */
const rowOverJoined = () =>
  black(
    draw.disc(380, 500, 45),
    draw.disc(512, 500, 45),
    draw.disc(644, 500, 45),
    ...draw.word("nnnn", 330, 660),
    draw.stroke(330, 651, 690, 651, 18),
  );

/** Two like discs close over a line of letters: a row that reads as a line of the name. */
const discsOver = (letters: string, radius = 45, x = 512, gap = 30) => {
  // Far enough apart to stay two parts.
  const half = Math.max(60, radius + 15);
  return black(
    ...draw.symbolAt(512, 80, 50),
    draw.disc(x - half, 690 - gap - radius, radius),
    draw.disc(x + half, 690 - gap - radius, radius),
    ...draw.word(letters, 300, 760),
  );
};
/** Whether the two discs joined the name, and left the ring and disc as the symbol. */
const tookDiscs = (kit: LogoKit) => kit.status === "split" && loops(kit.symbol) === 3;

describe("cutLogo: a logo asked for as the name alone (spec v4, point 1)", () => {
  it.each([
    ["a drawing inside a letter", drawingInLetter, "whole"],
    ["a long stroke that joins two letters", longStroke, "whole"],
    ["a line drawn under the name", lineUnder, "split"],
  ])(
    "is never split: %s",
    (what, make, without) => {
      const plain = cut(what, make);
      // Without the flag a drawing across the name makes the two pieces overlap: no split either.
      expect(plain.status).toBe(without);
      const kit = whole(cut(what, make, { nameAlone: true }));
      expect(kit.reason).toBe("name-alone");
      expect(kit).not.toHaveProperty("symbol");
      expect(kit).not.toHaveProperty("lockup");
      expect(kit.smallest.symbol).toBeNull();
      // The measures of the line of letters.
      expect(inPx(kit, kit.letters?.height ?? 0)).toBeGreaterThan(65);
      expect(inPx(kit, kit.letters?.height ?? 0)).toBeLessThan(75);
      expect(kit.clearSpace).toBe(kit.letters?.height);
      expect(kit.smallest.logo?.px).toBe(
        Math.ceil((kit.whole.box.width * 10) / (kit.letters?.height ?? 0)),
      );
      // The pieces of the whole logo are the same as without it.
      expect(plain.status !== "none" && kit.whole).toEqual(plain.status !== "none" && plain.whole);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "stays a name alone where the picture would read as a badge",
    () => {
      expect(cut("badge", draw.badge, { nameAlone: true })).toMatchObject({
        status: "whole",
        reason: "name-alone",
      });
    },
    HEAVY_TIMEOUT,
  );

  it(
    "guesses no letters where no line is found",
    () => {
      const kit = whole(cut("symbolAlone", draw.symbolAlone, { nameAlone: true }));
      expect(kit.reason).toBe("name-alone");
      expect(kit.letters).toBeNull();
      expect(kit.smallest).toEqual({ logo: null, symbol: null });
      const band = whole(cut("touching", draw.touchingLetters, { nameAlone: true }));
      expect(band.letters).toBeNull();
    },
    HEAVY_TIMEOUT,
  );

  it(
    "gives the smallest size by the lowest letters of its two lines",
    () => {
      const make = () => black(...centred("กกก", 500), ...centred("noLon", 605, 0.7));
      const kit = whole(cut("aloneTwoLines", make, { nameAlone: true, name: "กกก noLon" }));
      // The longer line is the lower one here: its letters are the measure.
      expect(inPx(kit, kit.letters?.height ?? 0)).toBeCloseTo(48, -1);
      const three = whole(
        cut(
          "aloneTallerFirst",
          () => black(...centred("noLon", 500), ...centred("กกก", 610, 0.7)),
          {
            nameAlone: true,
            name: "noLon กกก",
          },
        ),
      );
      const lowest = 48;
      expect(inPx(three, three.letters?.height ?? 0)).toBeGreaterThan(65);
      expect(Math.abs(inPx(three, three.whole.box.width) * (2 / lowest))).toBeCloseTo(
        three.smallest.logo?.mm ?? 0,
        0,
      );
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: a name in two lines (spec v4, points 2 and 3)", () => {
  it.each([
    // By the picture alone the upper line goes to the symbol, and under it the two then overlap.
    ["a Thai line over a Latin line", thaiOverLatin, "กก่ก noLon", 571, 755, "split"],
    ["a Latin line over a Thai line", latinOverThai, "noLon กกุก", 540, 784, "whole"],
  ])(
    "stays one name: %s",
    (what, make, name, top, foot, without) => {
      const plain = cut(what, make);
      expect(plain.status).toBe(without);
      if (plain.status === "split") expect(loops(plain.symbol)).toBeGreaterThan(3);
      const kit = split(cut(what, make, { name }));
      expect(kit.layout).toBe("stacked");
      expect(loops(kit.symbol)).toBe(3);
      expect(loops(kit.whole)).toBe(loops(kit.symbol) + loops(kit.name));
      // Both lines and the marks are in the name.
      expect(inPx(kit, kit.name.box.y) + kit.source.y).toBeLessThan(top + 15);
      expect(inPx(kit, bottom(kit.name.box)) + kit.source.y).toBeGreaterThan(foot - 12);
      expect(kit.proportions.nameToSymbolWidth).toBeCloseTo(
        kit.name.box.width / kit.symbol.box.width,
        2,
      );
    },
    HEAVY_TIMEOUT,
  );

  it(
    "holds a further line against the first line's tallest letter, not its middle height",
    () => {
      // The Thai letters are 105 px: 3 times the Latin line's small letters, 2.1 times its L.
      const make = largeThaiOverMixedCase;
      const kit = split(cut("largeThai", make, { name: "กกก noLon" }));
      expect(loops(kit.symbol)).toBe(3);
      expect(loops(kit.whole)).toBe(loops(kit.symbol) + loops(kit.name));
      expect(inPx(kit, kit.name.box.y) + kit.source.y).toBeCloseTo(495, -1);
      expect(inPx(kit, bottom(kit.name.box)) + kit.source.y).toBeCloseTo(700, -1);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "keeps the letters of the longer line, measures the gap to the nearer line, and sizes by the lowest letters",
    () => {
      const kit = split(
        cut("a Thai line over a Latin line", thaiOverLatin, { name: "กก่ก noLon" }),
      );
      // The Latin line has the most letters.
      expect(kit.letters.baseline).toBeCloseTo(unitsDown(kit, 755), -1);
      expect(inPx(kit, kit.letters.height)).toBeCloseTo(48, -1);
      expect(kit.proportions.gap.from).toBe(bottom(kit.symbol.box));
      // The Thai line's top, at y 580.
      expect(kit.proportions.gap.to).toBeCloseTo(unitsDown(kit, 580), -1);
      expect(kit.proportions.gap.to).toBeLessThan(kit.letters.top - 50);

      const other = split(
        cut("a Latin line over a Thai line", latinOverThai, { name: "noLon กกุก" }),
      );
      expect(inPx(other, other.letters.height)).toBeGreaterThan(65);
      const lowest = 48;
      expect(other.smallest.logo?.mm).toBeCloseTo(
        inPx(other, other.whole.box.width) * (2 / lowest),
        0,
      );
    },
    HEAVY_TIMEOUT,
  );

  it(
    "measures a name above its symbol from the lower line's foot",
    () => {
      const make = () =>
        black(
          ...centred("noLon", 250),
          ...centred("กกก", 362, 0.7),
          ...draw.symbolAt(512, 700, 150),
        );
      const kit = split(cut("twoAbove", make, { name: "noLon กกก" }));
      expect(kit.proportions.gap.from).toBeCloseTo(unitsDown(kit, 362), -1);
      expect(kit.proportions.gap.from).toBeGreaterThan(kit.letters.baseline + 50);
      expect(kit.proportions.gap.to).toBe(kit.symbol.box.y);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "takes both lines beside a symbol",
    () => {
      const kit = split(cut("beside2", twoLinesBeside, { name: "กกก noLon" }));
      expect(kit.layout).toBe("beside");
      expect(loops(kit.symbol)).toBe(3);
      expect(right(kit.symbol.box)).toBeLessThan(kit.name.box.x);
      expect(inPx(kit, kit.name.box.height)).toBeGreaterThan(170);
      expect(kit.lockup.layout).toBe("stacked");
      expect(kit.lockup.height).toBeGreaterThan(kit.name.box.height * kit.lockup.name.scale);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "leaves a name of one line whose letters join as it was",
    () => {
      const plain = cut("joined", joinedLetters);
      expect(split(plain).layout).toBe("stacked");
      expect(cut("joined", joinedLetters, { name: "nnon" })).toEqual(plain);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "gives no split for a row of like shapes over a joined name, once the name is written",
    () => {
      expect(cut("row", rowOverJoined, { name: "nnnn" })).toMatchObject({
        status: "whole",
        reason: "not-clear",
      });
      // With no name there is nothing to count: the discs are still read as the name.
      const kit = split(cut("row", rowOverJoined));
      expect(loops(kit.name)).toBe(3);
      expect(kit.name.box.y).toBe(0);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "changes nothing for the written name of a logo in one line, or one with no letters",
    () => {
      // The fixture `beside` draws "noLon", which reads the same from both ends in size.
      const sideways = () =>
        draw.paint(
          draw.blank(),
          draw.BLACK,
          ...draw.symbolAt(230, 512, 130),
          ...draw.word("Lijyn", 440, 600),
        );
      for (const make of [draw.stacked, sideways, draw.thai]) {
        const plain = cut(make.name, make);
        // A name of the letters and marks each picture draws.
        const name = make === draw.thai ? "กก่กุ" : "Lijyn";
        for (const about of [{}, { name: "" }, { name }, { nameAlone: false }]) {
          expect(cut(make.name, make, about)).toEqual(plain);
        }
      }
    },
    HEAVY_TIMEOUT,
  );

  it(
    "counts no space, sign, tone mark, or vowel over or under a letter",
    () => {
      // The line holds 4 letters. A name of 5 is enough; one of 6 looks for the two discs. Each
      // name has two words: one word is never read in two lines.
      const at = (name: string) => tookDiscs(cut("discsNear", () => discsOver("noLo"), { name }));
      expect(at("noL on")).toBe(false);
      expect(at("noL onn")).toBe(true);
      expect(at("n o L o n")).toBe(false);
      expect(at("n.o-L ,o'n!&+")).toBe(false);
      expect(at("กกก กก่้๊๋์")).toBe(false);
      expect(at("กิกีกุ กูกั")).toBe(false);
      // Under 0.8 is the line: 5 letters are enough for a name of 6, not for one of 7.
      const five = (name: string) =>
        tookDiscs(cut("discsFive", () => discsOver("noLon"), { name }));
      expect(five("noL onn")).toBe(false);
      expect(five("noLon nn")).toBe(true);
      // Vowels that stand beside a letter and digits do count.
      expect(at("กกก เเา")).toBe(true);
      expect(at("noLo 99")).toBe(true);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "takes a line only when its letters are 0.4 to 2.5 times as high, across it and near",
    () => {
      const name = "noLon nnnn";
      const at = (key: string, make: () => draw.Picture) => tookDiscs(cut(key, make, { name }));
      // The line's tallest letter, the L, is 100 px high; its middle letter 70.
      // Far enough that the rule of marks does not take them: 44 px is 0.44, 36 px is 0.36.
      expect(at("discs44", () => discsOver("noLon", 22, 512, 66))).toBe(true);
      expect(at("discs36", () => discsOver("noLon", 18, 512, 66))).toBe(false);
      expect(at("discs240", () => discsOver("noLon", 120))).toBe(true);
      expect(at("discs260", () => discsOver("noLon", 130))).toBe(false);
      // Past the line's end on the right.
      expect(at("discsAside", () => discsOver("noLon", 45, 900))).toBe(false);
      // The gap is under 2.5 times the height of the taller letters, here the discs' 90.
      expect(at("discsGap200", () => discsOver("noLon", 45, 512, 200))).toBe(true);
      expect(at("discsGap250", () => discsOver("noLon", 45, 512, 250))).toBe(false);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "takes no line of one part",
    () => {
      const one = () =>
        black(
          ...draw.symbolAt(512, 150, 100),
          draw.disc(512, 615, 45),
          ...draw.word("noLon", 300, 760),
        );
      // Five letters of seven are too few, and six would be enough: the disc is not one of them.
      expect(cut("oneDisc", one, { name: "noLonnn" }).status).toBe("whole");
    },
    HEAVY_TIMEOUT,
  );

  it(
    "takes the nearest line first, and stops when it has enough letters",
    () => {
      // Two rows of two discs: one over the letters, one under them and further off.
      const make = () =>
        black(
          draw.disc(452, 615, 45),
          draw.disc(572, 615, 45),
          ...draw.word("noLon", 300, 760),
          draw.disc(452, 865, 45),
          draw.disc(572, 865, 45),
        );
      // 5 of 8 letters: the row over (gap 30) is enough, the row under stays the symbol.
      const one = split(cut("tworows", make, { name: "noLo nnn" }));
      expect(bottom(one.symbol.box)).toBeGreaterThan(one.letters.baseline);
      // 12 letters need both, and then nothing is left.
      expect(cut("tworows", make, { name: "noLon nnnn nnn" })).toMatchObject({
        status: "whole",
        reason: "not-clear",
      });
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: the other lockup beside a name of two lines (spec v4, point 4)", () => {
  it(
    "is as high as the name's box, level with it",
    () => {
      const kit = split(
        cut("a Thai line over a Latin line", thaiOverLatin, { name: "กก่ก noLon" }),
      );
      const { lockup, symbol, name, letters } = kit;
      expect(lockup.layout).toBe("beside");
      const high = symbol.box.height * lockup.symbol.scale;
      expect(name.box.height).toBeGreaterThan(2 * letters.height);
      expect(high).toBeCloseTo(name.box.height * lockup.name.scale, 0);
      expect(lockup.symbol.y).toBeCloseTo(0, 1);
      expect(lockup.name.y).toBeCloseTo(0, 1);
      expect(
        lockup.name.x - (lockup.symbol.x + symbol.box.width * lockup.symbol.scale),
      ).toBeCloseTo(0.75 * letters.height * lockup.name.scale, 0);
      expect(Math.max(lockup.width, lockup.height)).toBe(1000);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "stays two letters high where two letters are more than the name's box",
    () => {
      // Two lines of small letters close together under one tall measure.
      const make = () =>
        black(
          ...draw.symbolAt(512, 250, 150),
          ...draw.word("LLL", 380, 590),
          ...draw.word("ii", 450, 660, 0.6),
        );
      const kit = split(cut("shortSecond", make, { name: "LLL ii" }));
      const high = kit.symbol.box.height * kit.lockup.symbol.scale;
      const nameHigh = kit.name.box.height * kit.lockup.name.scale;
      const two = 2 * kit.letters.height * kit.lockup.name.scale;
      expect(nameHigh).toBeLessThan(two);
      expect(high).toBeCloseTo(two, 0);
    },
    HEAVY_TIMEOUT,
  );
});
