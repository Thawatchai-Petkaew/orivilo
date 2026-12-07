import { describe, expect, it } from "vitest";
import { classifyHex } from "../color-audit";
import {
  CLUSTERS_PER_SCOPE,
  colourAreasOf,
  component,
  declaredColoursOf,
  hueOf,
  ICON_FAMILY_SHARE,
  iconColourOf,
  linearChannel,
  oklchOf,
  paletteOf,
  RASTER_MAX_EDGE,
  rasterSizeOf,
  type ColourArea,
} from "./colour";

declare const performance: { now(): number }; // the engine tsconfig has no DOM lib; a timer for the time bounds
/** The framework timeout of a test that guards a time bound: above the bound, so vitest never pre-empts the guard. */
const HEAVY_TIMEOUT = 60_000;
/** The time bound of a number reader on one 1 MB token (SEC-3), sized for the CI runner under the parallel full suite (ORV-139): at least 10 times the slowest local time seen while `pnpm test` ran, and below the time the defect it guards takes. */
const TIME_BOUND_MS = 2000;
/** The time bound of a whole 1 MB sheet read by `declaredColoursOf` (SEC-3), sized the same way. */
const SHEET_BOUND_MS = 4000;
const MB = 1024 * 1024;

// ORV-128 tech notes section 8, "Colour": OKLCH, the colour areas of one raster, the palette and the
// declared colours of a stylesheet. The OKLCH numbers below come from Ottosson's published OKLab
// matrices, computed outside the repo (this task), not from the code under test.

/** A raster of `rows` rows of one colour each, 320 wide, every pixel opaque unless `alpha` says otherwise. */
function raster(rows: [hex: string, rows: number][], alpha = 255): Uint8Array {
  const total = rows.reduce((n, [, r]) => n + r, 0);
  const out = new Uint8Array(320 * total * 4);
  let at = 0;
  for (const [hex, count] of rows) {
    const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    for (let p = 0; p < 320 * count; p++) {
      out.set([rgb[0] ?? 0, rgb[1] ?? 0, rgb[2] ?? 0, alpha], at);
      at += 4;
    }
  }
  return out;
}

describe("linearChannel and oklchOf", () => {
  it("linearises an sRGB byte on both sides of the 0.04045 knee", () => {
    expect(linearChannel(0)).toBe(0);
    expect(linearChannel(255)).toBeCloseTo(1, 12);
    expect(linearChannel(10)).toBeCloseTo(10 / 255 / 12.92, 12); // 0.0392 is under the knee
    expect(linearChannel(11)).toBeCloseTo(((11 / 255 + 0.055) / 1.055) ** 2.4, 12); // 0.0431 is over it
  });

  it.each([
    ["red", [255, 0, 0], 0.628, 0.2577],
    ["blue", [0, 0, 255], 0.452, 0.3132],
    ["green", [0, 255, 0], 0.8664, 0.2948],
    ["orange", [255, 122, 0], 0.723, 0.1897],
    ["mid grey", [128, 128, 128], 0.5999, 0],
  ] as const)("%s gives its published lightness and chroma, to 4 decimals", (_n, rgb, l, c) => {
    const out = oklchOf(rgb[0], rgb[1], rgb[2]);
    expect(out.lightness).toBeCloseTo(l, 3);
    expect(out.chroma).toBeCloseTo(c, 3);
    expect(out.lightness).toBe(Math.round(out.lightness * 10000) / 10000);
    expect(out.chroma).toBe(Math.round(out.chroma * 10000) / 10000);
  });

  it("white is exactly 1 and 0, black exactly 0 and 0: the floating-point noise stays inside the bounds", () => {
    expect(oklchOf(255, 255, 255)).toEqual({ lightness: 1, chroma: 0 });
    expect(oklchOf(0, 0, 0)).toEqual({ lightness: 0, chroma: 0 });
  });
});

describe("colourAreasOf", () => {
  it("cuts at most CLUSTERS_PER_SCOPE (8) areas", () => {
    expect(CLUSTERS_PER_SCOPE).toBe(8);
    const many = raster(
      [
        "ff0000",
        "00ff00",
        "0000ff",
        "ffff00",
        "ff00ff",
        "00ffff",
        "000000",
        "ffffff",
        "808080",
        "ff7a00",
      ].map((h) => [h, 20] as [string, number]),
    );
    const areas = colourAreasOf(many);
    expect(areas.length).toBeGreaterThan(1);
    expect(areas.length).toBeLessThanOrEqual(CLUSTERS_PER_SCOPE);
  });

  it("gives each colour its pixel share, its band and its OKLCH numbers", () => {
    const areas = colourAreasOf(
      raster([
        ["ff7a00", 140],
        ["ffffff", 60],
      ]),
    );
    expect(areas).toHaveLength(2);
    const orange = areas.find((a) => a.hex === "ff7a00");
    const white = areas.find((a) => a.hex === "ffffff");
    expect(orange?.share).toBe(0.7);
    expect(white?.share).toBe(0.3);
    expect(orange?.band).toBe(classifyHex("#ff7a00"));
    expect(orange?.lightness).toBe(oklchOf(255, 122, 0).lightness);
    expect(orange?.chroma).toBe(oklchOf(255, 122, 0).chroma);
  });

  it("shares are over the opaque pixels, and sum to 1 within floating-point error", () => {
    const areas = colourAreasOf(
      raster([
        ["ff0000", 50],
        ["0000ff", 30],
        ["00ff00", 20],
      ]),
    );
    expect(areas.reduce((s, a) => s + a.share, 0)).toBeCloseTo(1, 12);
  });

  it("a transparent raster gives no area", () => {
    expect(colourAreasOf(raster([["ff0000", 10]], 0))).toEqual([]);
  });

  it("a pixel with alpha 254 is not counted", () => {
    const bytes = raster([["ff0000", 10]]);
    bytes[3] = 254; // the first pixel
    const areas = colourAreasOf(bytes);
    expect(areas[0]?.share).toBe(1);
    expect(areas).toHaveLength(1);
  });
});

describe("paletteOf", () => {
  const area = (hex: string, share: number, chroma: number): ColourArea => ({
    hex,
    share,
    band: classifyHex(`#${hex}`),
    lightness: 0.5,
    chroma,
  });

  it("the warm share is the share of the red, orange and yellow bands, and nothing else", () => {
    const palette = paletteOf([
      area("ff0000", 0.2, 0.2),
      area("ff7a00", 0.2, 0.2),
      area("ffd400", 0.1, 0.2),
      area("0000ff", 0.3, 0.2),
      area("ffffff", 0.2, 0),
    ]);
    expect(palette.warmShare).toBe(0.5);
  });

  it("the mean chroma is weighted by area share", () => {
    const palette = paletteOf([area("ff0000", 0.25, 0.2), area("ffffff", 0.75, 0)]);
    expect(palette.meanChroma).toBe(0.05);
  });

  it("keeps the warm share as computed and rounds the mean chroma to 4", () => {
    const palette = paletteOf([
      area("ff0000", 0.1234567, 0.12345678),
      area("0000ff", 0.8765433, 0),
    ]);
    expect(palette.warmShare).toBe(0.1234567);
    expect(palette.meanChroma).toBe(0.0152);
  });

  it("does not round the warm share to 6 decimals first (S-10): 2,497 of 4,999 stays under 0.4995", () => {
    const palette = paletteOf([area("ff0000", 2497 / 4999, 0.2), area("0000ff", 2502 / 4999, 0.2)]);
    expect(palette.warmShare).toBe(2497 / 4999);
    expect(Math.round(palette.warmShare * 1000)).toBe(499);
  });

  it("a sum of shares a hair over 1 still reads 1", () => {
    const palette = paletteOf([area("ff0000", 0.5, 0.5), area("ff7a00", 0.5000000000000002, 0.5)]);
    expect(palette.warmShare).toBe(1);
    expect(palette.meanChroma).toBe(0.5);
  });

  it("an empty list gives 0 and 0", () => {
    expect(paletteOf([])).toEqual({ warmShare: 0, meanChroma: 0 });
  });
});

describe("declaredColoursOf", () => {
  const hexes = (css: string) => declaredColoursOf(css).map((c) => c.hex);

  it.each([
    ["a 6-digit hex", "a{color:#ff7a00}", ["ff7a00"]],
    ["a 3-digit hex, doubled", "a{color:#f70}", ["ff7700"]],
    ["upper case, lowered", "a{color:#FF7A00}", ["ff7a00"]],
    ["rgb with commas", "a{color:rgb(255, 122, 0)}", ["ff7a00"]],
    ["rgb with spaces", "a{color:rgb(255 122 0)}", ["ff7a00"]],
    ["rgb with percentages", "a{color:rgb(100% 50% 0%)}", ["ff8000"]],
    ["rgb with an alpha of 1", "a{color:rgba(1, 2, 3, 1)}", ["010203"]],
    ["rgb with an alpha of 100 percent", "a{color:rgb(1 2 3 / 100%)}", ["010203"]],
    ["rgb out of range, held to 0 to 255", "a{color:rgb(300, -5, 0)}", ["ff0000"]],
    ["rgb fractions, rounded", "a{color:rgb(254.6, 0.4, 0)}", ["ff0000"]],
    ["an upper-case function name", "a{color:RGB(1, 2, 3)}", ["010203"]],
    ["hsl", "a{color:hsl(30, 100%, 50%)}", ["ff8000"]],
    ["hsl with a deg hue", "a{color:hsl(30deg 100% 50%)}", ["ff8000"]],
    ["hsl with a turn hue", "a{color:hsl(0.5turn 100% 50%)}", ["00ffff"]],
    ["hsl with a negative hue", "a{color:hsl(-120 100% 50%)}", ["0000ff"]],
    ["hsla with an alpha of 1", "a{color:hsla(0, 100%, 50%, 1)}", ["ff0000"]],
    ["hsl with a grad hue", "a{color:hsl(200grad 100% 50%)}", ["00ffff"]],
    ["hsl with a rad hue", "a{color:hsl(3.141592653589793rad 100% 50%)}", ["00ffff"]],
    ["hsl at hue 0", "a{color:hsl(0 100% 50%)}", ["ff0000"]],
    ["hsl at hue 60", "a{color:hsl(60 100% 50%)}", ["ffff00"]],
    ["hsl at hue 120", "a{color:hsl(120 100% 50%)}", ["00ff00"]],
    ["hsl at hue 240", "a{color:hsl(240 100% 50%)}", ["0000ff"]],
    ["hsl at hue 300", "a{color:hsl(300 100% 50%)}", ["ff00ff"]],
    ["hsl at lightness 75 percent", "a{color:hsl(0 100% 75%)}", ["ff8080"]],
    ["hsl at lightness 25 percent", "a{color:hsl(0 100% 25%)}", ["800000"]],
    [
      "hsl with a saturation over 100 percent, held to 100",
      "a{color:hsl(30 150% 50%)}",
      ["ff8000"],
    ],
    ["hsl at hue 180 and lightness 75 percent", "a{color:hsl(180 100% 75%)}", ["80ffff"]],
    [
      "hsl with a saturation over 100 percent at lightness 25, held to 100",
      "a{color:hsl(30 150% 25%)}",
      ["804000"],
    ],
    ["two functions on one line", "a{color:rgb(1,2,3);b:rgb(4,5,6)}", ["010203", "040506"]],
    ["a function before a hex", "a{color:rgb(1,2,3)}b{color:#ff7a00}", ["010203", "ff7a00"]],
    ["hsl with a negative saturation, held to 0", "a{color:hsl(30 -20% 50%)}", ["808080"]],
    [
      "hsl with a lightness over 100 percent, held to 100",
      "a{color:hsl(30 100% 120%)}",
      ["ffffff"],
    ],
    ["hsl with a negative lightness, held to 0", "a{color:hsl(30 100% -10%)}", ["000000"]],
    ["hsl with a hue past 360", "a{color:hsl(390 100% 50%)}", ["ff8000"]],
  ])("reads %s", (_name, css, expected) => {
    expect(hexes(css)).toEqual(expected);
  });

  it.each([
    ["an 8-digit hex", "a{color:#ff7a0080}"],
    ["a 4-digit hex", "a{color:#fff8}"],
    ["a 5-digit hex", "a{color:#fffff}"],
    ["a hex followed by a letter", "a{color:#abcdefg}"],
    ["a hex followed by a hyphen", "a{color:#ffffff-x}"],
    ["a hex followed by an underscore", "a{color:#ffffff_x}"],
    ["a hex followed by a digit past six", "a{color:#1234567}"],
    ["a hex followed by a non-ASCII letter", "a{color:#fffé}"],
    ["rgb with an alpha below 1", "a{color:rgba(1, 2, 3, 0.5)}"],
    ["rgb with a slash alpha below 1", "a{color:rgb(1 2 3 / 50%)}"],
    ["rgb with the none keyword", "a{color:rgb(none 2 3)}"],
    ["rgb with a calc()", "a{color:rgb(calc(1) 2 3)}"],
    ["rgb with two components", "a{color:rgb(1, 2)}"],
    ["hsl with a saturation that is no percentage", "a{color:hsl(30, 1, 50%)}"],
    ["hsl with a lightness that is no percentage", "a{color:hsl(30, 100%, 0.5)}"],
    ["a function name inside another word", "a{color:xrgb(1, 2, 3)}"],
    ["oklch", "a{color:oklch(0.7 0.2 30)}"],
  ])("skips %s", (_name, css) => {
    expect(hexes(css)).toEqual([]);
  });

  it("gives each colour once, at its first occurrence, in order of offset", () => {
    const css = "a{color:#00f}b{color:#FF7A00}c{color:rgb(255, 122, 0)}d{color:#0000ff}";
    expect(declaredColoursOf(css)).toEqual([
      { hex: "0000ff", offset: css.indexOf("#00f") },
      { hex: "ff7a00", offset: css.indexOf("#FF7A00") },
    ]);
  });

  it("takes the earlier of a hex and a function that give one colour", () => {
    const css = "a{color:rgb(255, 122, 0)}b{color:#ff7a00}";
    expect(declaredColoursOf(css)).toEqual([{ hex: "ff7a00", offset: css.indexOf("rgb(") }]);
  });

  describe("only in declaration values (S-7)", () => {
    it.each([
      ["an id selector of 6 letters", "#facade{color:red}"],
      ["an id selector of 3 letters", "#bad{color:red}"],
      ["a commented-out declaration", "a{/* color:#123456 */}"],
      ["a comment between declarations", "a{color:red;/* #123456 */margin:0}"],
      ["a comment outside every block", "/* #123456 */ a{margin:0}"],
      ["an svg reference in url()", "a{fill:url(#add)}"],
      ["a quoted svg reference in url()", 'a{fill:url("#add")}'],
      ["a string", 'a::after{content:"#123456"}'],
      ["a single-quoted string", "a::after{content:'#123456'}"],
      ["an upper-case URL(", "a{fill:URL(#add)}"],
      ["a nested selector", "a{#facade:hover{margin:0}}"],
      ["an at-rule prelude", "@media (min-width:600px) and (color:#123456){a{margin:0}}"],
      ["an unclosed comment", "a{color:red}/* #123456"],
      ["an unclosed comment inside a value", "a{color:/* #123456"],
      ["a nested selector with a colour after its colon", "a{&:is(#facade, .b){margin:0}}"],
      ["a nested selector cut by a string after a colour", 'a{&:is(#facade, [x="y"]){margin:0}}'],
      ["a condition of an @import", '@import "x.css" (color:#123456);'],
      ["a colour function in a comment", "a{/* rgb(1, 2, 3) */}"],
    ])("skips %s", (_name, css) => {
      expect(hexes(css)).toEqual([]);
    });

    it.each([
      ["a value ended by a brace with no semicolon", "a{color:#123456}", ["123456"]],
      ["a custom property", "a{--brand:#123456}", ["123456"]],
      ["a value after a comment inside it", "a{color:/* x */#123456}", ["123456"]],
      ["a value after a string inside it", 'a{background:"x" #123456}', ["123456"]],
      [
        "both colours of a gradient",
        "a{background:linear-gradient(#111, #222)}",
        ["111111", "222222"],
      ],
      ["a declaration inside @media", "@media print{a{color:#123456}}", ["123456"]],
      ["a declaration after a nested rule", "a{b{margin:0}color:#123456}", ["123456"]],
      ["a colour after a url() in one value", "a{background:url(x.png) #123456}", ["123456"]],
      [
        "a url() with a semicolon in it",
        "a{background:url(data:image/png;base64,AAA) #123456}",
        ["123456"],
      ],
      ["a function that only ends in url", "a{color:xurl(#123456)}", ["123456"]],
      ["a value cut off by the end of the sheet", "a{color:#123456", ["123456"]],
      ["a colour before a comment, in the same value", "a{color:#123456/* x */}", ["123456"]],
      ["a function after a url() on one line", "a{background:url(x) rgb(1, 2, 3)}", ["010203"]],
    ])("reads %s", (_name, css, expected) => {
      expect(hexes(css)).toEqual(expected);
    });

    it("gives the offset in the whole text for a colour after a comment", () => {
      const css = "a{/* c */color:#123456}";
      expect(declaredColoursOf(css)).toEqual([{ hex: "123456", offset: css.indexOf("#") }]);
    });

    it("a string with an escaped quote and a brace in it does not end the block", () => {
      expect(hexes('a{content:"\\"}";color:#123456}')).toEqual(["123456"]);
    });

    it.each(["\n", "\r", "\f"])(
      "a string ends before the line break %j, so an unclosed one does not swallow the sheet",
      (lineBreak) => {
        expect(hexes(`a{content:'oops${lineBreak}color:#123456}`)).toEqual(["123456"]);
      },
    );
  });

  describe("a colour function token over 64 characters (SEC-3)", () => {
    it("reads a token of 64 characters and skips one of 65", () => {
      const at = (n: number) => `a{color:rgb(${"0".repeat(n - 3)}255, 0, 0)}`;
      expect(hexes(at(64))).toEqual(["ff0000"]);
      expect(hexes(at(65))).toEqual([]);
    });

    it("applies to every token of rgb and hsl, the fourth one too", () => {
      const long = "0".repeat(70);
      expect(hexes(`a{color:rgb(1, ${long}1, 3)}`)).toEqual([]);
      expect(hexes(`a{color:rgb(1, 2, ${long}1)}`)).toEqual([]);
      expect(hexes(`a{color:rgba(1, 2, 3, ${long}1)}`)).toEqual([]);
      expect(hexes(`a{color:hsl(${long}30, 100%, 50%)}`)).toEqual([]);
      expect(hexes(`a{color:hsl(30, ${long}100%, 50%)}`)).toEqual([]);
      expect(hexes(`a{color:hsl(30, 100%, ${long}50%)}`)).toEqual([]);
    });
  });

  describe("one way to read a number (SEC-3)", () => {
    it.each([
      ["a leading dot", "a{color:rgb(.5e3, 0, 0)}", ["ff0000"]],
      ["a hue with a leading dot", "a{color:hsl(.5turn 100% 50%)}", ["00ffff"]],
      ["a trailing dot", "a{color:rgb(255., 0, 0)}", ["ff0000"]],
      ["a signed exponent", "a{color:rgb(2.55e+2, 0, 0)}", ["ff0000"]],
      ["a plus sign", "a{color:rgb(+255, 0, 0)}", ["ff0000"]],
      ["an upper-case exponent", "a{color:rgb(2.55E2, 0, 0)}", ["ff0000"]],
      ["a hue with a unit after an exponent", "a{color:hsl(1e1turn 100% 50%)}", ["ff0000"]],
    ])("reads %s", (_name, css, expected) => {
      expect(hexes(css)).toEqual(expected);
    });

    it.each([
      ["two dots", "a{color:rgb(1.5.5, 0, 0)}"],
      ["an exponent with no digits", "a{color:rgb(1e, 0, 0)}"],
      ["a sign alone", "a{color:rgb(+, 0, 0)}"],
      ["a dot alone", "a{color:rgb(., 0, 0)}"],
      ["a unit on an rgb number", "a{color:rgb(1px, 0, 0)}"],
      ["a hue with an unknown unit", "a{color:hsl(30px 100% 50%)}"],
    ])("skips %s", (_name, css) => {
      expect(hexes(css)).toEqual([]);
    });
  });

  describe("a number is read in linear time even when the cap on a token is not (SEC-3)", () => {
    // `declaredColoursOf` skips a token over 64 characters before it reads a number, so these call the
    // readers of one token directly: the number form alone must not backtrack on a long run.
    const timedToken = (read: () => number | null) => {
      const started = performance.now();
      const out = read();
      expect(performance.now() - started).toBeLessThan(TIME_BOUND_MS);
      return out;
    };

    it(
      "component() fails a 1 MB digit run with a bad tail at once, and reads a good one",
      () => {
        expect(timedToken(() => component(`${"1".repeat(MB - 64)}x`, 255))).toBeNull();
        expect(timedToken(() => component(`${"1".repeat(MB - 64)}.x`, 255))).toBeNull();
        expect(timedToken(() => component(`${"1".repeat(MB - 64)}e`, 255))).toBeNull();
        expect(timedToken(() => component(`${"0".repeat(MB - 64)}5%`, 1))).toBe(0.05);
      },
      HEAVY_TIMEOUT,
    );

    it(
      "hueOf() fails a 1 MB digit run with a bad tail at once, and reads a good one",
      () => {
        expect(timedToken(() => hueOf(`${"1".repeat(MB - 64)}x`))).toBeNull();
        expect(timedToken(() => hueOf(`${"1".repeat(MB - 64)}.x`))).toBeNull();
        expect(timedToken(() => hueOf(`${"0".repeat(MB - 64)}30deg`))).toBe(30);
      },
      HEAVY_TIMEOUT,
    );
  });

  describe("every route is linear in a 1 MB sheet (SEC-3)", () => {
    const timed = (css: string) => {
      expect(css.length).toBeLessThanOrEqual(MB);
      const started = performance.now();
      const out = declaredColoursOf(css);
      const elapsed = performance.now() - started;
      expect(elapsed).toBeLessThan(SHEET_BOUND_MS);
      return out;
    };

    it.each([
      [
        "rgb with a 1 MB digit run that fails at its tail",
        (n: number) => `a{color:rgb(${"1".repeat(n)}x,1,1)}`,
      ],
      [
        "hsl with a 1 MB digit run that fails at its tail",
        (n: number) => `a{color:hsl(${"1".repeat(n)}x 1% 1%)}`,
      ],
      ["a 1 MB run of digits and dots", (n: number) => `a{color:rgb(${"1.".repeat(n / 2)}x,1,1)}`],
      [
        "rgb with a 1 MB hue-like unit run",
        (n: number) => `a{color:hsl(${"1".repeat(n)}deg1 1% 1%)}`,
      ],
      ["a 1 MB run of spaces inside rgb", (n: number) => `a{color:rgb(1${" ".repeat(n)}x)}`],
      ["a 1 MB run of commas inside rgb", (n: number) => `a{color:rgb(1${", ".repeat(n / 2)}x)}`],
      ["a 1 MB run of rgb( with no end", (n: number) => `a{color:${"rgb(".repeat(n / 4)}`],
      ["a 1 MB run of hex-like text", (n: number) => `a{color:${"#abcdefg ".repeat(n / 9)}}`],
      ["1 MB of unclosed comments", (n: number) => `a{${"/*".repeat(n / 2)}}`],
      ["1 MB of unclosed strings", (n: number) => `a{${"'x\n".repeat(n / 4)}}`],
      ["1 MB of url( with no end", (n: number) => `a{${"url(".repeat(n / 4)}}`],
      ["1 MB of colons and open braces", (n: number) => `a{${":{".repeat(n / 2)}}`],
    ])(
      "%s",
      (_name, make) => {
        expect(timed(make(MB - 64))).toEqual([]);
      },
      HEAVY_TIMEOUT,
    );

    it(
      "1 MB of distinct hex colours is read once each, in order of offset",
      () => {
        const n = 131_000;
        const css = `a{b:${Array.from({ length: n }, (_, i) => `#${i.toString(16).padStart(6, "0")}`).join(" ")}}`;
        const out = timed(css);
        expect(out).toHaveLength(n);
        expect(out[0]?.hex).toBe("000000");
        expect(out.at(-1)?.hex).toBe((n - 1).toString(16).padStart(6, "0"));
      },
      HEAVY_TIMEOUT,
    );
  });

  it("an empty stylesheet gives none", () => {
    expect(declaredColoursOf("")).toEqual([]);
  });
});

// `icon-colour-1` (ORV-314 rows 24 and 29): one colour per icon from the colour areas of its image.
// The inputs of the first four are W1's family shares, copied from the know-how document's icon
// table (section 5 C, "ผลจากการรันจริงกับไอคอน 7 ราย"); each family is one area here, with a hex
// that `classifyHex` puts in the family, so the pick reads the band the engine gives it.
describe("one colour per icon", () => {
  const area = (hex: string, share: number): ColourArea => ({
    hex,
    share,
    band: classifyHex(`#${hex}`),
    lightness: 0.5,
    chroma: 0.1,
  });
  // One hex per family, checked against the classifier below.
  const HEX = {
    cyan: "00bcd4",
    violet: "7b3fd9",
    blue: "1f5fe0",
    orange: "ff7a00",
    magenta: "e0189c",
    red: "e02020",
    lime: "9fd400",
    ink: "101010",
    paper: "f4f4f4",
  } as const;
  const of = (...pairs: [keyof typeof HEX, number][]) => pairs.map(([f, s]) => area(HEX[f], s));

  /** Every order of a list, so "the same areas in any order" is every order and not a sample. */
  const orders = <T>(list: readonly T[]): T[][] =>
    list.length <= 1
      ? [[...list]]
      : list.flatMap((item, i) =>
          orders([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [item, ...rest]),
        );

  it("the fixture hexes sit in the families they stand for", () => {
    for (const [family, hex] of Object.entries(HEX)) expect(classifyHex(`#${hex}`)).toBe(family);
  });

  it.each([
    ["Canva", "cyan", of(["cyan", 0.53], ["violet", 0.22], ["blue", 0.16]), "#00BCD4"],
    [
      "Lovable",
      "orange",
      of(["orange", 0.26], ["violet", 0.2], ["magenta", 0.2], ["red", 0.09]),
      "#FF7A00",
    ],
    ["Relume", "magenta", of(["magenta", 1]), "#E0189C"],
    ["Framer", "ink", of(["ink", 1]), "#101010"],
  ] as const)("%s gives the %s family, in every order of its areas", (name, family, areas, hex) => {
    for (const order of orders(areas)) {
      const colour = iconColourOf(order);
      expect(colour?.family, name).toBe(family);
      expect(colour?.hex, name).toBe(hex);
    }
  });

  it("five families of a fifth each and no ink or paper give no colour", () => {
    const five = of(["red", 0.2], ["orange", 0.2], ["lime", 0.2], ["cyan", 0.2], ["violet", 0.2]);
    for (const order of orders(five)) expect(iconColourOf(order)).toBeNull();
  });

  it("an empty list gives no colour", () => {
    expect(iconColourOf([])).toBeNull();
  });

  it("the share of a family is the sum of its areas, so two small areas can make the colour", () => {
    const colour = iconColourOf([area("00bcd4", 0.14), area("00c8e0", 0.13), area("ff7a00", 0.2)]);
    expect(colour?.family).toBe("cyan");
    // The largest area of the family, not the first or the last.
    expect(colour?.hex).toBe("#00BCD4");
    expect(colour?.share).toBeCloseTo(0.27, 10);
  });

  it("the sum counts chromatic areas only: ink and paper do not add to a family or make one", () => {
    const colour = iconColourOf(of(["ink", 0.4], ["paper", 0.3], ["cyan", 0.2], ["orange", 0.1]));
    expect(colour).toMatchObject({ family: "ink", hex: "#101010", share: 0.4 });
  });

  it("a family at exactly the share is the colour, and one just under it is not", () => {
    expect(ICON_FAMILY_SHARE).toBe(0.25);
    expect(iconColourOf(of(["cyan", 0.25], ["ink", 0.5]))?.family).toBe("cyan");
    expect(iconColourOf(of(["cyan", 0.2499999], ["ink", 0.5]))?.family).toBe("ink");
  });

  it("below the share the largest ink or paper area is the colour, and a chromatic area never is", () => {
    expect(iconColourOf(of(["cyan", 0.2], ["ink", 0.1], ["paper", 0.3]))?.family).toBe("paper");
    expect(iconColourOf(of(["cyan", 0.2], ["ink", 0.3], ["paper", 0.1]))?.family).toBe("ink");
    expect(iconColourOf(of(["cyan", 0.2], ["orange", 0.2]))).toBeNull();
  });

  it("the ink or paper area is one area, not the sum of its family", () => {
    const colour = iconColourOf([area("101010", 0.15), area("1a1a1a", 0.15), area("f4f4f4", 0.2)]);
    // Ink sums to 0.3 but its largest area is 0.15; paper's one area, 0.2, is the largest.
    expect(colour).toMatchObject({ family: "paper", hex: "#F4F4F4", share: 0.2 });
  });

  it("an ink area that wins reports its own share, not the sum of the ink areas", () => {
    const colour = iconColourOf([area("101010", 0.15), area("1a1a1a", 0.12), area("f4f4f4", 0.1)]);
    expect(colour).toMatchObject({ family: "ink", hex: "#101010", share: 0.15 });
  });

  it("a tie between families goes to the family name, in either order", () => {
    const tie = of(["red", 0.3], ["blue", 0.3]);
    for (const order of orders(tie)) expect(iconColourOf(order)?.family).toBe("blue");
  });

  it("a tie between two areas of the family goes to the hex in text order", () => {
    const tie = [area("00c8e0", 0.3), area("00bcd4", 0.3)];
    for (const order of orders(tie)) expect(iconColourOf(order)?.hex).toBe("#00BCD4");
  });

  it("a tie between ink and paper goes to the family name", () => {
    const tie = of(["paper", 0.1], ["ink", 0.1]);
    for (const order of orders(tie)) expect(iconColourOf(order)?.family).toBe("ink");
  });

  it("a larger share beats the name: the larger family wins whatever its name", () => {
    expect(iconColourOf(of(["red", 0.3], ["blue", 0.31]))?.family).toBe("blue");
    expect(iconColourOf(of(["blue", 0.3], ["red", 0.31]))?.family).toBe("red");
  });

  it("a float sum that depends on its order never changes the result", () => {
    // 0.1 + 0.2 + 0.3 is 0.6000000000000001 in this order and 0.6 in the reverse one; the other
    // family is 0.6 exactly, so an order-dependent sum flips a tie into a win and back.
    const areas = [
      area("e02020", 0.1),
      area("e03030", 0.2),
      area("e04040", 0.3),
      area("ff7a00", 0.6),
    ];
    const results = new Set(orders(areas).map((order) => iconColourOf(order)?.family));
    expect(results.size).toBe(1);
  });

  it("the hex is # and six upper-case digits for the lineup", () => {
    expect(iconColourOf([area("00bcd4", 1)])?.hex).toMatch(/^#[0-9A-F]{6}$/);
  });

  it("lists every family with its share, largest first, then by name", () => {
    const colour = iconColourOf(of(["cyan", 0.5], ["violet", 0.2], ["blue", 0.2], ["ink", 0.1]));
    expect(colour?.families).toEqual([
      { family: "cyan", share: 0.5 },
      { family: "blue", share: 0.2 },
      { family: "violet", share: 0.2 },
      { family: "ink", share: 0.1 },
    ]);
  });

  it("does not change the list it is given", () => {
    const areas = of(["cyan", 0.4], ["red", 0.3]);
    const copy = structuredClone(areas);
    iconColourOf(areas);
    expect(areas).toEqual(copy);
  });
});

// `image-local-1` (ORV-314 row 25, W4): the raster one image is measured at.
describe("the raster of an image", () => {
  it("is at most 128 pixels on its long edge: 128 by 128 is 16,384 pixels, the most one measure reads (W4)", () => {
    expect(RASTER_MAX_EDGE).toBe(128);
    expect(RASTER_MAX_EDGE * RASTER_MAX_EDGE).toBe(16384);
  });

  it.each([
    [512, 512, 128, 128],
    [4000, 1000, 128, 32],
    [1000, 4000, 32, 128],
    [129, 129, 128, 128],
    [200, 100, 128, 64],
    [1000, 3, 128, 1],
    [300, 500, 77, 128],
    [3, 1000, 1, 128],
  ])("draws %i by %i at %i by %i", (width, height, w, h) => {
    expect(rasterSizeOf(width, height)).toEqual({ width: w, height: h });
  });

  it("never enlarges an image that is small already", () => {
    expect(rasterSizeOf(128, 128)).toEqual({ width: 128, height: 128 });
    expect(rasterSizeOf(127, 40)).toEqual({ width: 127, height: 40 });
    expect(rasterSizeOf(1, 1)).toEqual({ width: 1, height: 1 });
  });

  it("keeps the aspect to within a pixel and puts the long edge at the bound, whatever the size", () => {
    for (const [width, height] of [
      [4001, 3999],
      [777, 1301],
      [640, 480],
    ] as const) {
      const out = rasterSizeOf(width, height);
      expect(Math.max(out.width, out.height)).toBe(RASTER_MAX_EDGE);
      const short = Math.min(width, height) * (RASTER_MAX_EDGE / Math.max(width, height));
      expect(Math.abs(Math.min(out.width, out.height) - short)).toBeLessThanOrEqual(0.5);
    }
  });
});
