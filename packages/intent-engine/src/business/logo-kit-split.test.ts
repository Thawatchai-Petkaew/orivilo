/**
 * "When a split is given" (tech.md version 4). A wrong piece given as sure is the defect, so every
 * number that says what a letter is has a picture on each side of it. The letters are those of
 * `logo-kit-fixtures`: `n`, `o` and `ก` stand 70 px high, `L` 100, and `y` has a tail of 42.
 */
import { describe, expect, it } from "vitest";
import { cutLogo, type LogoKit, type LogoLetters, type LogoPiece } from "./logo-kit";
import * as draw from "./logo-kit-fixtures";

/** A test that draws and cuts 1024 px pictures. */
const HEAVY_TIMEOUT = 60_000;

type About = NonNullable<Parameters<typeof cutLogo>[3]>;

const BASE = 720;
const X = 70;

const black = (...shapes: draw.Shape[]) => draw.paint(draw.blank(), draw.BLACK, ...shapes);
const cut = ({ data, width, height }: draw.Picture, about?: About) =>
  cutLogo(data, width, height, about);
/** The ring and disc over a line of letters at `BASE`, with whatever else the case draws. */
const logo = (text: string, ...more: draw.Shape[]) =>
  black(...draw.symbolAt(512, 250, 130), ...draw.word(text, 300, BASE), ...more);
/** A shape that stands on the line after `text`, `wide` by `tall`, `below` under the foot. */
const after = (text: string, wide: number, tall: number, below = 0) =>
  draw.rect(300 + draw.advanceOf(text) + 8, BASE + below - tall, wide, tall);
const loops = (piece: LogoPiece) => piece.path.match(/M/g)?.length ?? 0;

function split(kit: LogoKit) {
  if (kit.status !== "split") throw new Error(JSON.stringify(kit).slice(0, 80));
  // A split read letter by letter has letters; only one by the empty band has none.
  return kit as typeof kit & { letters: LogoLetters };
}
function whole(kit: LogoKit) {
  if (kit.status !== "whole") throw new Error(JSON.stringify(kit).slice(0, 80));
  return kit;
}
const notClear = (kit: LogoKit) => {
  expect(whole(kit).reason).toBe("not-clear");
  expect(whole(kit).letters).toBeNull();
  expect(whole(kit).clearSpace).toBeNull();
  expect(whole(kit).smallest).toEqual({ logo: null, symbol: null });
};
const inPx = (kit: ReturnType<typeof whole | typeof split>, units: number) =>
  units / kit.source.unitsPerPixel;
/** The foot of the letters in picture pixels. */
const footPx = (kit: ReturnType<typeof whole | typeof split>) =>
  inPx(kit, kit.letters?.baseline ?? 0) + kit.source.y;

describe("cutLogo: the two pieces do not overlap (point 1)", () => {
  it.each([
    [
      "a ring that the name crosses",
      () => black(draw.ring(512, 512, 260, 30), ...draw.word("noLonnoLon", 90, 560)),
    ],
    [
      "a dot of the symbol between the name and a part under it",
      () => logo("noLon", draw.disc(420, 800, 30), draw.disc(512, 560, 15)),
    ],
  ])(
    "gives whole, not-clear, and no measure: %s",
    (_, make) => notClear(cut(make())),
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: the letters are the written ones (point 2)", () => {
  it(
    "takes no letter too many, and a quarter joined but no more",
    () => {
      const picture = logo("noLonn");
      for (const name of ["noLonn", "noLonnnn"]) {
        expect(loops(split(cut(picture, { name })).symbol)).toBe(3);
      }
      notClear(cut(picture, { name: "noLon" }));
      // 6 of 9 letters is under three quarters.
      notClear(cut(picture, { name: "noLonnnnn" }));
    },
    HEAVY_TIMEOUT,
  );

  it(
    "takes no more marks than the name has",
    () => {
      // A tone mark over the letters and a vowel under.
      const picture = logo("กกก", draw.disc(420, BASE - X - 30, 12), draw.disc(420, BASE + 24, 12));
      expect(split(cut(picture, { name: "กก่กุ" })).status).toBe("split");
      expect(split(cut(picture, { name: "กิก่ก" })).status).toBe("split");
      notClear(cut(picture, { name: "กก่ก" }));
      notClear(cut(picture, { name: "กกก" }));
    },
    HEAVY_TIMEOUT,
  );

  it.each([
    ["the dot of an i", "noi", "noi", "nol"],
    ["the dot of a j", "noj", "noj", "nol"],
  ])(
    "counts %s as a mark",
    (_, drawn, written, without) => {
      const picture = logo(drawn);
      split(cut(picture, { name: written }));
      notClear(cut(picture, { name: without }));
    },
    HEAVY_TIMEOUT,
  );

  it.each([
    ["a sign", "non.", "non"],
    ["ำ", "กกกำ", "กกกก"],
    ["ญ", "กกญ", "กกก"],
    ["ฐ", "กกฐ", "กกก"],
  ])(
    "counts the small part of %s",
    (_, written, without) => {
      const drawn = written === "กกกำ" ? "กกกก" : "กกก";
      const picture = logo(drawn, after(drawn, 20, 20));
      split(cut(picture, { name: written }));
      notClear(cut(picture, { name: without }));
    },
    HEAVY_TIMEOUT,
  );

  it(
    "counts ะ as two small parts and แ as two letters",
    () => {
      const two = [after("กกก", 24, 24), after("กกก", 24, 24, -40)];
      split(cut(logo("กกก", ...two), { name: "กกกะ" }));
      notClear(cut(logo("กกก", ...two), { name: "กกก." }));
      split(cut(logo("กกกn"), { name: "แกก" }));
      notClear(cut(logo("กกกn"), { name: "เกก" }));
    },
    HEAVY_TIMEOUT,
  );

  it(
    "calls a part under 0.65 letters high a mark, and a higher one a letter",
    () => {
      // With the name "non." there is room for one mark and for no fourth letter.
      const at = (tall: number) => cut(logo("non", after("non", 30, tall)), { name: "non." });
      split(at(0.6 * X));
      notClear(at(0.7 * X));
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: no letter is left in the symbol (point 3)", () => {
  /**
   * A shape after three letters, and whether the picture alone puts it in the name. Left out, it
   * reaches across the line from the symbol, and there is no split.
   */
  const inName = (shape: draw.Shape) => {
    const kit = cut(logo("กกก", shape));
    if (kit.status !== "split") notClear(kit);
    return kit.status === "split" && loops(kit.name) === 4;
  };

  it(
    "takes a part on the foot up to 1.9 letters high",
    () => {
      expect(inName(after("กกก", 20, 1.85 * X))).toBe(true);
      expect(inName(after("กกก", 20, 1.97 * X))).toBe(false);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "takes a wide capital on the foot, and no part that stands off it",
    () => {
      expect(inName(after("กกก", 120, 1.6 * X))).toBe(true);
      expect(inName(after("กกก", 120, 1.6 * X, 0.18 * X))).toBe(true);
      expect(inName(after("กกก", 120, 1.6 * X, 0.28 * X))).toBe(false);
      expect(inName(after("กกก", 120, 1.6 * X, -0.28 * X))).toBe(false);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "takes a wide letter with a tail: its top on the letters' top",
    () => {
      // From the letters' top down to a tail, `drop` under the top.
      const tailed = (drop: number) =>
        inName(draw.rect(300 + draw.advanceOf("กกก") + 8, BASE - X + drop, 120, X + 40 - drop));
      expect(tailed(0)).toBe(true);
      expect(tailed(0.18 * X)).toBe(true);
      expect(tailed(0.28 * X)).toBe(false);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "takes it only beside the letters",
    () => {
      const at = (gap: number) =>
        inName(draw.rect(300 + draw.advanceOf("กกก") - 24 + gap, BASE - 112, 120, 112));
      expect(at(60)).toBe(true);
      expect(at(80)).toBe(false);
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: one row only can be the name (point 4)", () => {
  /** Two like discs far over a line of letters. */
  const rows = (text: string, d = X, y = 250) =>
    black(draw.disc(300, y, d / 2), draw.disc(700, y, d / 2), ...draw.word(text, 300, BASE));

  it(
    "takes none when two rows hold as many",
    () => {
      notClear(cut(rows("nn")));
      notClear(cut(rows("nn"), { name: "nn" }));
      // Not three letters alike: such a row, beside two like discs, may be the drawing's (point 9).
      split(cut(rows("nno"), { name: "nno" }));
    },
    HEAVY_TIMEOUT,
  );

  it(
    "counts a row 0.25 to 6 times as high as a rival",
    () => {
      // Under the name, so that the letters' row is read first.
      const under = (d: number) => {
        // Close beside each other, so that each disc is nearer the other than the name.
        const from = d / 2 + 30;
        const discs = [-from, from].map((x) => draw.disc(512 + x, 700, d / 2));
        return black(...discs, ...draw.word("nn", 400, 300));
      };
      notClear(cut(under(0.3 * X)));
      split(cut(under(0.2 * X)));
      notClear(cut(under(5.8 * X)));
      split(cut(under(6.3 * X)));
    },
    HEAVY_TIMEOUT,
  );

  // Review R1-3: small parts of a symbol close over a name read as its marks.
  it(
    "gives no split when two low walls or a dot of the symbol join the name",
    () => {
      // Not "noLon": its letters read the same from both ends in size (point 9).
      const walls = logo(
        "noLnn",
        draw.rect(300, 585, 20, 50),
        draw.rect(300 + draw.advanceOf("noLnn") - 40, 585, 20, 50),
      );
      notClear(cut(walls, { name: "noLnn" }));
      notClear(cut(logo("noLnn", draw.disc(440, 600, 14)), { name: "noLnn" }));
      split(cut(logo("noLnn"), { name: "noLnn" }));
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: a mark that strayed", () => {
  /** A part of the symbol `away` over the letters, `tall` high, its left edge at `x`. */
  const stray = (away: number, tall: number, x = 380) =>
    black(
      // Low enough that the part is nearer the symbol than the name.
      ...draw.symbolAt(512, 330, 130),
      ...draw.word("กกn", 300, BASE),
      draw.rect(x, BASE - X - away - tall, 24, tall),
    );

  it(
    "gives no split when the name is short of a mark and a mark-sized part is near",
    () => {
      notClear(cut(stray(1.3 * X, 30), { name: "กก่n" }));
      split(cut(stray(1.3 * X, 30), { name: "กกn" }));
      split(cut(stray(1.7 * X, 30), { name: "กก่n" }));
      split(cut(stray(1.3 * X, 30, 800), { name: "กก่n" }));
      notClear(cut(stray(1.3 * X, 1.0 * X), { name: "กก่n" }));
      split(cut(stray(1.3 * X, 1.25 * X), { name: "กก่n" }));
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: the written name is surer or safer, never bolder (point 5)", () => {
  it(
    "never turns a whole into a split",
    () => {
      // Two rows that match as well; with the upper one as a further line a split would be left.
      const picture = black(
        ...draw.symbolAt(512, 150, 100),
        draw.disc(380, 420, 45),
        draw.disc(644, 420, 45),
        ...draw.word("nn", 330, 660),
      );
      notClear(cut(picture));
      for (const name of ["nn", "nnnn", "nn oo"])
        expect(cut(picture, { name }).status).toBe("whole");
    },
    HEAVY_TIMEOUT,
  );

  it(
    "says name-alone only of a logo asked for so, or of one it knows nothing about",
    () => {
      const picture = black(...draw.word("noLon", 300, 560));
      for (const about of [undefined, { nameAlone: true }]) {
        expect(whole(cut(picture, about)).reason).toBe("name-alone");
      }
      for (const about of [{}, { name: "noLon" }, { nameAlone: false, name: "noLon" }]) {
        notClear(cut(picture, about));
      }
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: the measures are the letters' own", () => {
  it.each([
    ["more letters with tails than without", "noyyy"],
    ["one letter without a tail", "yyny"],
  ])(
    "stands them on the foot without tails: %s",
    (_, text) => {
      const kit = split(cut(logo(text), { name: text }));
      expect(footPx(kit)).toBeCloseTo(BASE, -0.5);
      expect(inPx(kit, kit.letters.height)).toBeGreaterThan(X - 4);
      expect(inPx(kit, kit.letters.height)).toBeLessThan(X + 4);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "does not stand them on a drawing inside a letter",
    () => {
      // The disc in the ring is as high as a letter and tops out where the letters do.
      const picture = black(
        draw.ring(340, 500, 105, 14),
        draw.disc(340, 485, 68),
        ...draw.word("LLLL", 470, 590, 1.6),
      );
      const kit = whole(cut(picture, { nameAlone: true }));
      expect(footPx(kit)).toBeCloseTo(590, -0.5);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "measures the others beside a letter far over them",
    () => {
      const kit = split(cut(logo("กก", after("กก", 20, 1.75 * X)), { name: "ใกก" }));
      expect(inPx(kit, kit.letters.height)).toBeGreaterThan(X - 4);
      expect(inPx(kit, kit.letters.height)).toBeLessThan(X + 4);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "gives none for a badge whose row is not the written name's",
    () => {
      const bars = black(
        draw.ring(512, 512, 420, 24),
        ...[0, 1, 2, 3, 4].map((i) => draw.rect(330 + i * 80, 260, 40, 140)),
        ...draw.word("noon", 330, 640),
      );
      for (const about of [undefined, { name: "noon" }]) {
        const kit = whole(cut(bars, about));
        expect(kit.reason).toBe("badge");
        expect(kit.letters).toBeNull();
        expect(kit.smallest.logo).toBeNull();
      }
      const own = draw.badge();
      expect(whole(cut(own, { name: "noLon" })).letters).not.toBeNull();
      expect(whole(cut(own, { name: "noLonnoLon" })).letters).toBeNull();
    },
    HEAVY_TIMEOUT,
  );

  it(
    "gives none for the holes of white letters",
    () => {
      const picture = black(draw.rect(200, 440, 620, 200));
      draw.paint(picture, [255, 255, 255], ...draw.word("noon", 320, 580));
      const kit = whole(cut(picture, { name: "noon" }));
      expect(kit.reason).toBe("badge");
      expect(kit.letters).toBeNull();
    },
    HEAVY_TIMEOUT,
  );

  it(
    "measures a name alone from 0.4 of its letters to half as many parts again",
    () => {
      const picture = black(...draw.word("nnnnn", 250, 560));
      const at = (name: string) => whole(cut(picture, { nameAlone: true, name })).letters;
      expect(at("n".repeat(12))).not.toBeNull();
      expect(at("n".repeat(13))).toBeNull();
      expect(at("nnnn")).not.toBeNull();
      expect(at("nnn")).toBeNull();
    },
    HEAVY_TIMEOUT,
  );
});

describe("cutLogo: a further line stands under 2.5 letter heights away", () => {
  it(
    "takes it at 2.4 and not at 2.6",
    () => {
      // The Latin letters' tallest is the L of 100 px; the lines are both 70 px in the middle.
      const at = (away: number) =>
        cut(
          black(
            ...draw.symbolAt(512, 150, 100),
            ...draw.word("กกก", 370, 420),
            ...draw.word("noLon", 300, 420 + away + X),
          ),
          { name: "กกก noLon" },
        );
      expect(loops(split(at(2.4 * X)).symbol)).toBe(3);
      expect(at(2.6 * X)).toMatchObject({ status: "whole" });
    },
    HEAVY_TIMEOUT,
  );
});
