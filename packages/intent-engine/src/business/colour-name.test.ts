import { describe, expect, it } from "vitest";
import { logoColourNameOf } from "./logo-prompt";

// `colour-name-1` (ORV-364 tech notes section 2, review R1-1): the word a person would use for a
// hex. The expected words are ours, judged by eye.

/** The CSS named colours, then ten colours the review asked about or that brands often use. */
const NAMED: ReadonlyArray<readonly [string, string, string]> = [
  ["aliceblue", "#F0F8FF", "white"],
  ["antiquewhite", "#FAEBD7", "beige"],
  ["aqua", "#00FFFF", "cyan blue"],
  ["aquamarine", "#7FFFD4", "light green"],
  ["azure", "#F0FFFF", "white"],
  ["beige", "#F5F5DC", "cream"],
  ["bisque", "#FFE4C4", "beige"],
  ["black", "#000000", "black"],
  ["blanchedalmond", "#FFEBCD", "beige"],
  ["blue", "#0000FF", "blue"],
  ["blueviolet", "#8A2BE2", "purple"],
  ["brown", "#A52A2A", "red"],
  ["burlywood", "#DEB887", "beige"],
  ["cadetblue", "#5F9EA0", "muted cyan blue"],
  ["chartreuse", "#7FFF00", "yellow green"],
  ["chocolate", "#D2691E", "orange"],
  ["coral", "#FF7F50", "orange"],
  ["cornflowerblue", "#6495ED", "light blue"],
  ["cornsilk", "#FFF8DC", "beige"],
  ["crimson", "#DC143C", "red"],
  ["cyan", "#00FFFF", "cyan blue"],
  ["darkblue", "#00008B", "dark blue"],
  ["darkcyan", "#008B8B", "dark teal"],
  ["darkgoldenrod", "#B8860B", "gold"],
  ["darkgray", "#A9A9A9", "light grey"],
  ["darkgreen", "#006400", "dark green"],
  ["darkkhaki", "#BDB76B", "muted yellow"],
  ["darkmagenta", "#8B008B", "dark purple"],
  ["darkolivegreen", "#556B2F", "dark yellow green"],
  ["darkorange", "#FF8C00", "orange"],
  ["darkorchid", "#9932CC", "purple"],
  ["darkred", "#8B0000", "dark red"],
  ["darksalmon", "#E9967A", "light orange"],
  ["darkseagreen", "#8FBC8F", "muted green"],
  ["darkslateblue", "#483D8B", "muted blue"],
  ["darkslategray", "#2F4F4F", "dark teal"],
  ["darkturquoise", "#00CED1", "cyan blue"],
  ["darkviolet", "#9400D3", "purple"],
  ["deeppink", "#FF1493", "pink"],
  ["deepskyblue", "#00BFFF", "cyan blue"],
  ["dimgray", "#696969", "dark grey"],
  ["dodgerblue", "#1E90FF", "blue"],
  ["firebrick", "#B22222", "red"],
  ["floralwhite", "#FFFAF0", "cream"],
  ["forestgreen", "#228B22", "dark green"],
  ["fuchsia", "#FF00FF", "magenta"],
  ["gainsboro", "#DCDCDC", "light grey"],
  ["ghostwhite", "#F8F8FF", "white"],
  ["gold", "#FFD700", "yellow"],
  ["goldenrod", "#DAA520", "gold"],
  ["gray", "#808080", "light grey"],
  ["green", "#008000", "dark green"],
  ["greenyellow", "#ADFF2F", "yellow green"],
  ["honeydew", "#F0FFF0", "white"],
  ["hotpink", "#FF69B4", "pink"],
  ["indianred", "#CD5C5C", "red"],
  ["indigo", "#4B0082", "dark purple"],
  ["ivory", "#FFFFF0", "cream"],
  ["khaki", "#F0E68C", "light yellow"],
  ["lavender", "#E6E6FA", "white"],
  ["lavenderblush", "#FFF0F5", "white"],
  ["lawngreen", "#7CFC00", "yellow green"],
  ["lemonchiffon", "#FFFACD", "light yellow"],
  ["lightblue", "#ADD8E6", "light blue"],
  ["lightcoral", "#F08080", "light red"],
  ["lightcyan", "#E0FFFF", "light teal"],
  ["lightgoldenrodyellow", "#FAFAD2", "light yellow"],
  ["lightgray", "#D3D3D3", "light grey"],
  ["lightgreen", "#90EE90", "light green"],
  ["lightpink", "#FFB6C1", "pink"],
  ["lightsalmon", "#FFA07A", "light orange"],
  ["lightseagreen", "#20B2AA", "teal"],
  ["lightskyblue", "#87CEFA", "light blue"],
  ["lightslategray", "#778899", "muted blue"],
  ["lightsteelblue", "#B0C4DE", "light blue"],
  ["lightyellow", "#FFFFE0", "light yellow"],
  ["lime", "#00FF00", "green"],
  ["limegreen", "#32CD32", "green"],
  ["linen", "#FAF0E6", "cream"],
  ["magenta", "#FF00FF", "magenta"],
  ["maroon", "#800000", "dark red"],
  ["mediumaquamarine", "#66CDAA", "green"],
  ["mediumblue", "#0000CD", "blue"],
  ["mediumorchid", "#BA55D3", "purple"],
  ["mediumpurple", "#9370DB", "purple"],
  ["mediumseagreen", "#3CB371", "green"],
  ["mediumslateblue", "#7B68EE", "light blue"],
  ["mediumspringgreen", "#00FA9A", "green"],
  ["mediumturquoise", "#48D1CC", "teal"],
  ["mediumvioletred", "#C71585", "magenta"],
  ["midnightblue", "#191970", "dark blue"],
  ["mintcream", "#F5FFFA", "white"],
  ["mistyrose", "#FFE4E1", "white"],
  ["moccasin", "#FFE4B5", "beige"],
  ["navajowhite", "#FFDEAD", "beige"],
  ["navy", "#000080", "dark blue"],
  ["oldlace", "#FDF5E6", "cream"],
  ["olive", "#808000", "olive"],
  ["olivedrab", "#6B8E23", "dark yellow green"],
  ["orange", "#FFA500", "orange"],
  ["orangered", "#FF4500", "orange"],
  ["orchid", "#DA70D6", "purple"],
  ["palegoldenrod", "#EEE8AA", "light yellow"],
  ["palegreen", "#98FB98", "light green"],
  ["paleturquoise", "#AFEEEE", "light teal"],
  ["palevioletred", "#DB7093", "pink"],
  ["papayawhip", "#FFEFD5", "beige"],
  ["peachpuff", "#FFDAB9", "beige"],
  ["peru", "#CD853F", "orange"],
  ["pink", "#FFC0CB", "pink"],
  ["plum", "#DDA0DD", "light purple"],
  ["powderblue", "#B0E0E6", "light blue"],
  ["purple", "#800080", "dark purple"],
  ["rebeccapurple", "#663399", "purple"],
  ["red", "#FF0000", "red"],
  ["rosybrown", "#BC8F8F", "muted red"],
  ["royalblue", "#4169E1", "blue"],
  ["saddlebrown", "#8B4513", "brown"],
  ["salmon", "#FA8072", "light red"],
  ["sandybrown", "#F4A460", "light orange"],
  ["seagreen", "#2E8B57", "green"],
  ["seashell", "#FFF5EE", "cream"],
  ["sienna", "#A0522D", "brown"],
  ["silver", "#C0C0C0", "light grey"],
  ["skyblue", "#87CEEB", "light blue"],
  ["slateblue", "#6A5ACD", "blue"],
  ["slategray", "#708090", "muted blue"],
  ["snow", "#FFFAFA", "white"],
  ["springgreen", "#00FF7F", "green"],
  ["steelblue", "#4682B4", "blue"],
  ["tan", "#D2B48C", "beige"],
  ["teal", "#008080", "dark teal"],
  ["thistle", "#D8BFD8", "light grey"],
  ["tomato", "#FF6347", "red"],
  ["turquoise", "#40E0D0", "teal"],
  ["violet", "#EE82EE", "light purple"],
  ["wheat", "#F5DEB3", "beige"],
  ["white", "#FFFFFF", "white"],
  ["whitesmoke", "#F5F5F5", "white"],
  ["yellow", "#FFFF00", "yellow"],
  ["yellowgreen", "#9ACD32", "yellow green"],
  ["bottle-green", "#006A4E", "dark green"],
  ["dark-green-00704A", "#00704A", "dark green"],
  ["jade", "#00A86B", "dark green"],
  ["muted-gold", "#C5A059", "gold"],
  ["metallic-gold", "#D4AF37", "gold"],
  ["cream", "#FFFDD0", "light yellow"],
  ["amber", "#FFC107", "gold"],
  ["emerald", "#047857", "dark green"],
  ["tailwind-blue-600", "#2563EB", "blue"],
  ["tailwind-indigo-600", "#4F46E5", "blue"],
];

describe("the word of a named colour", () => {
  it("is tried on at least 80 names", () => {
    expect(new Set(NAMED.map(([name]) => name)).size).toBeGreaterThanOrEqual(80);
  });

  it.each(NAMED)("%s %s reads %s", (_name, hex, word) => {
    expect(logoColourNameOf(hex)).toBe(word);
  });

  it.each([
    ["#0000FF", "blue"],
    ["#000080", "dark blue"],
    ["#00704A", "dark green"],
    ["#C5A059", "gold"],
    ["#5E7A0C", "dark yellow green"],
    ["#6B4226", "brown"],
    ["#FFD60A", "yellow"],
  ])("keeps the word of the review or the recorded run for %s, %s", (hex, word) => {
    expect(logoColourNameOf(hex)).toBe(word);
  });
});

// Common brand colours that read as another colour before (review 2, R1-1).
describe("the word of a common brand colour", () => {
  it.each([
    ["#D4600F", "orange"],
    ["#C8561A", "orange"],
    ["#D35400", "orange"],
    ["#D97706", "orange"],
    ["#FF5722", "orange"],
    ["#5D4037", "brown"],
    ["#4E342E", "brown"],
    ["#351C15", "brown"],
    ["#9C27B0", "purple"],
    ["#AB47BC", "purple"],
    ["#993399", "purple"],
    ["#8C1D40", "dark red"],
    ["#881337", "dark red"],
    ["#9F1239", "dark red"],
    ["#7F1734", "dark red"],
    ["#5F021F", "dark red"],
    ["#C70039", "red"],
  ])("reads %s as %s", (hex, word) => {
    expect(logoColourNameOf(hex)).toBe(word);
  });
});

// The two sides of the bounds that no named colour sits on.
describe("the bounds of the words", () => {
  it.each([
    ["#FF0096", "magenta"], // hue 324.7
    ["#FF0094", "pink"], // hue 325.2
    ["#FF0040", "pink"], // hue 344.9
    ["#FF003F", "red"], // hue 345.2
    ["#A08C60", "brown"], // a muted gold
    ["#FF2A00", "red"], // hue 9.9
    ["#FF2B00", "orange"], // hue 10.1
    ["#C80049", "red"], // hue 338.1, lightness 0.39
    ["#C8004A", "magenta"], // hue 337.8, lightness 0.39
    ["#E5004C", "red"], // hue 340.1, lightness 0.449
    ["#E6004D", "pink"], // hue 339.9, lightness 0.451
    ["#E51AE5", "purple"], // hue 300, mid, chroma 0.796
    ["#E61AE6", "magenta"], // hue 300, mid, chroma 0.800
    ["#BD4A10", "brown"], // hue 20, lightness 0.40, chroma 0.678
    ["#BE4A10", "orange"], // hue 20, lightness 0.40, chroma 0.682
    ["#BF6627", "orange"], // hue 24.9, lightness 0.451
    ["#BE6627", "brown"], // hue 25.0, lightness 0.449
    ["#C700F0", "purple"], // hue 289.75, mid, vivid
    ["#C900F0", "magenta"], // hue 290.25, mid, vivid
    ["#C832B0", "purple"], // hue 309.6, mid
    ["#C832AE", "magenta"], // hue 310.4, mid
  ])("reads %s as %s", (hex, word) => {
    expect(logoColourNameOf(hex)).toBe(word);
  });
});

/** A fully saturated `#RRGGBB` at a hue in degrees and an HSL lightness. */
function hexAt(hue: number, lightness: number): string {
  const a = Math.min(lightness, 1 - lightness);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const value = lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
}

/** The words of hues 0 to 359 in order, a run of one word written once. */
const walk = (lightness: number): string[] =>
  Array.from({ length: 360 }, (_, hue) => logoColourNameOf(hexAt(hue, lightness))).filter(
    (word, at, all) => word !== all[at - 1],
  );

// The order of the colour wheel at each depth: a word missing, doubled or out of place fails.
describe("round the hue wheel", () => {
  it.each([
    [
      "dark",
      0.25,
      "dark red, brown, dark gold, olive, dark yellow green, dark green, dark teal, dark cyan blue, dark blue, dark purple, dark magenta, dark red",
    ],
    [
      "mid",
      0.5,
      "red, orange, gold, yellow, yellow green, green, teal, cyan blue, blue, purple, magenta, pink, red",
    ],
    [
      "light",
      0.8,
      "pink, light orange, light gold, light yellow, light yellow green, light green, light teal, light blue, light purple, light magenta, pink",
    ],
  ])("says each word once, in order, at the %s depth", (_depth, lightness, words) => {
    expect(walk(lightness)).toEqual(words.split(", "));
  });
});

/** The words that take a tone in front: dark, light or muted. */
const TONED = [
  "red",
  "orange",
  "gold",
  "yellow",
  "yellow green",
  "green",
  "teal",
  "cyan blue",
  "blue",
  "purple",
  "magenta",
];
const WORDS = new Set([
  ...TONED.flatMap((word) => [word, `dark ${word}`, `light ${word}`, `muted ${word}`]),
  "brown",
  "olive",
  "pink",
  "beige",
  "cream",
  "black",
  "dark grey",
  "light grey",
  "white",
]);

describe("the closed list", () => {
  it("holds the word of every colour on a grid of 35,937", () => {
    const steps = Array.from({ length: 33 }, (_, i) =>
      Math.min(255, i * 8)
        .toString(16)
        .padStart(2, "0"),
    );
    const found = new Set(
      steps.flatMap((r) =>
        steps.flatMap((g) => steps.map((b) => logoColourNameOf(`#${r}${g}${b}`))),
      ),
    );
    expect([...found].filter((word) => !WORDS.has(word))).toEqual([]);
  });
});
