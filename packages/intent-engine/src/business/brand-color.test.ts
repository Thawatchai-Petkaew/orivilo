import { describe, expect, it } from "vitest";
import { auditLineup, classifyHex, type HueFamily } from "../color-audit";
import { COLOR_SWATCHES } from "../color-palette";
import { contrastRatio } from "../measures/page";
import {
  brandPaletteOf,
  cautionsOf,
  colourCarryOf,
  keptOffers,
  STATUS_FAMILIES,
  swatchInkOf,
} from "./brand-color";
import { ownColourOf } from "./expression";

// ORV-363 tech notes sections 3 and 4: `colour-offer-1`, the cautions and `brand-palette-1`.

const offers = (...hexes: string[]) => hexes.map((hex, at) => ({ hex, at }));
const hexesOf = (list: { hex: string }[]) => list.map((o) => o.hex);
const none = { text: 0, page: 0, family: 0 };
const ratio = (a: string, b: string) => contrastRatio(a.slice(1), b.slice(1));

/** The darkest light canvas and the lightest dark one (the tech notes' `#F6F3EE` and `#1C1915`). */
const LIGHT = "#F6F3EE";
const DARK = "#1C1915";

const RED = "#B3261E";
const GREEN = "#2F6B4F";
const BLUE = "#2E3A87";
const BROWN = "#A65A3A";

/** For a test that walks the whole grid: sized for the CI runner under the parallel full suite. */
const HEAVY_TIMEOUT = 30_000;

/** A coarse grid over every channel. */
const STEPS = Array.from({ length: 16 }, (_, i) => (i * 17).toString(16).padStart(2, "0"));
const GRID = STEPS.flatMap((r) =>
  STEPS.flatMap((g) => STEPS.map((b) => `#${r}${g}${b}`.toUpperCase())),
);

describe("colour-offer-1", () => {
  it("keeps the first three that pass, in the model's order", () => {
    const result = keptOffers(offers(BLUE, GREEN, RED, BROWN, "#6A1B9A"));
    expect(hexesOf(result.kept)).toEqual([BLUE, GREEN, RED]);
    expect(result.dropped).toEqual(none);
  });

  it("drops an offer no ink can be read on", () => {
    // 4.23 on white and 4.3 on near black; it stands out on the light canvas.
    const result = keptOffers(offers("#E53935", GREEN));
    expect(hexesOf(result.kept)).toEqual([GREEN]);
    expect(result.dropped).toEqual({ ...none, text: 1 });
  });

  it("drops an offer that does not stand out on the darkest light background", () => {
    const result = keptOffers(offers("#FF6F61", GREEN));
    expect(hexesOf(result.kept)).toEqual([GREEN]);
    expect(result.dropped).toEqual({ ...none, page: 1 });
  });

  it("judges the page on the darkest light background, not on white", () => {
    // Over 3 to 1 on white, under it on the warm canvas.
    const between = GRID.find((hex) => ratio(hex, "#FFFFFF") >= 3 && ratio(hex, LIGHT) < 3);
    expect(between).toBeDefined();
    expect(keptOffers(offers(between as string)).kept).toEqual([]);
  });

  it("keeps the first of two offers of one family", () => {
    expect(classifyHex("#8A1C1C")).toBe(classifyHex(RED));
    const result = keptOffers(offers(RED, "#8A1C1C", GREEN));
    expect(hexesOf(result.kept)).toEqual([RED, GREEN]);
    expect(result.dropped).toEqual({ ...none, family: 1 });
  });

  it("does not let a dropped offer hold its family", () => {
    expect(classifyHex("#FF6F61")).toBe(classifyHex(RED));
    expect(hexesOf(keptOffers(offers("#FF6F61", RED)).kept)).toEqual([RED]);
  });

  it("counts the faults of the offers after the third too, and drops no passing one as a fault", () => {
    const result = keptOffers(offers(BLUE, GREEN, RED, "#FF6F61", "#1B4F9C", BROWN));
    expect(hexesOf(result.kept)).toEqual([BLUE, GREEN, RED]);
    expect(result.dropped).toEqual({ ...none, page: 1, family: 1 });
  });
});

describe("the cautions", () => {
  const BY_FAMILY: [HueFamily, string, boolean][] = [
    ["red", "#B3261E", true],
    ["orange", "#A65A3A", true],
    ["yellow", "#8A6D00", true],
    ["lime", "#5E7A0C", false],
    ["green", "#2E7D32", true],
    ["teal", "#2F6B4F", true],
    ["cyan", "#0A627F", false],
    ["blue", "#2E3A87", true],
    ["violet", "#6A1B9A", false],
    ["magenta", "#B0247E", false],
    ["ink", "#222222", false],
    ["paper", "#EEEEEE", false],
  ];

  it("name the families of the status colours", () => {
    expect([...STATUS_FAMILIES]).toEqual(["red", "orange", "yellow", "green", "blue", "teal"]);
  });

  it.each(BY_FAMILY)("for %s (%s): close to status colours is %s", (family, hex, status) => {
    expect(classifyHex(hex)).toBe(family);
    expect(cautionsOf(hex, null).status).toBe(status);
  });

  it("carry the Thai culture lines of yellow and red", () => {
    expect(cautionsOf("#8A6D00", null).culture).toEqual(["culture.yellow", "culture.political"]);
    expect(cautionsOf(RED, null).culture).toEqual(["culture.political"]);
    expect(cautionsOf(GREEN, null).culture).toEqual([]);
  });

  it("read the crowd among the competitors, not run with none given", () => {
    expect(cautionsOf(RED, null).crowd).toEqual({
      id: "crowd",
      result: "not-run",
      why: "noLineup",
    });
    const audit = auditLineup([
      { name: "a", hex: "#CC0000" },
      { name: "b", hex: "#DD1111" },
    ]);
    expect(cautionsOf(RED, audit).crowd).toMatchObject({ result: "fail", entries: 2 });
    expect(cautionsOf(GREEN, audit).crowd).toMatchObject({ result: "pass", entries: 0 });
  });

  it("drop nothing: a cautioned offer is kept", () => {
    expect(cautionsOf(RED, null).status).toBe(true);
    expect(hexesOf(keptOffers(offers(RED, "#8A6D00")).kept)).toEqual([RED, "#8A6D00"]);
  });
});

describe("brand-palette-1", () => {
  it("holds the six parts of a green: its own dark value and the greys of the personality", () => {
    expect(brandPaletteOf(GREEN, "warm", "soft")).toEqual({
      signature: { light: GREEN, dark: "#59B68B" },
      onSignature: { light: "#FFFFFF", dark: "#16151D" },
      greys: {
        primary: { light: "#1C1915", dark: "#F4F0EA" },
        secondary: { light: "#5E5850", dark: "#ADA59A" },
        border: { light: "#E5DED3", dark: "#332E27" },
      },
      background: { light: "#F6F3EE", dark: "#1C1915" },
    });
  });

  // ORV-361 design section 3, the value for dark grounds: its table.
  it.each([
    ["#5A7D61", "#8CAC92", "#1C1915", 7.03],
    ["#FF6A00", "#FFA96B", "#16151D", 9.61],
    ["#BFDDF0", "#BFDDF0", "#111827", 12.51],
    ["#1B2A4A", "#8EA5D6", "#111827", 7.18],
    ["#E53935", "#EF8986", "#16151D", 7.41],
  ])("gives %s the value %s for dark grounds", (hex, dark, ground, onGround) => {
    expect(brandPaletteOf(hex, "warm", "soft").signature).toEqual({ light: hex, dark });
    // The table's ratio is on the brand's own dark ground; the rule's is on the lightest one.
    expect(Math.floor(ratio(dark, ground) * 100) / 100).toBe(onGround);
    expect(ratio(dark, DARK)).toBeGreaterThanOrEqual(7);
  });

  it("takes the background of the canvas decision", () => {
    expect(brandPaletteOf(GREEN, "cool", "bright").background).toEqual({
      light: "#FFFFFF",
      dark: "#111827",
    });
  });

  it("holds no grey and no background without the two decisions, and fills no default", () => {
    for (const [neutral, canvas] of [
      [null, null],
      [null, "soft"],
      ["warm", null],
    ] as const) {
      const palette = brandPaletteOf(GREEN, neutral, canvas);
      expect(palette.background, `${neutral} ${canvas}`).toBeNull();
      expect(palette.greys === null).toBe(neutral === null);
      expect(palette.signature.light).toBe(GREEN);
    }
  });

  it("gives the same answer twice", () => {
    const run = () => {
      const { kept } = keptOffers(offers(BLUE, "#FF6F61", GREEN, BROWN));
      return { kept, palettes: kept.map((o) => brandPaletteOf(o.hex, "near", "soft")) };
    };
    expect(run()).toEqual(run());
  });

  it("measures on the least favourable backgrounds of the curated sets", () => {
    const canvases = Object.values(COLOR_SWATCHES.neutral).map((set) => set["surface.canvas"]);
    const lights = [
      ...canvases.map((c) => c.light),
      COLOR_SWATCHES.canvas.bright["surface.canvas"].light,
    ];
    const lum = (hex: string) => ratio(hex, "#000000");
    expect(Math.min(...lights.map(lum))).toBe(lum(LIGHT));
    expect(Math.max(...canvases.map((c) => lum(c.dark)))).toBe(lum(DARK));
  });

  it(
    "on a grid: keeps the chosen hex in light, passes in dark, and an offer's text passes too",
    () => {
      const failures: string[] = [];
      let passing = 0;
      for (const hex of GRID) {
        const palette = brandPaletteOf(hex, "warm", "soft");
        if (palette.signature.light !== hex) failures.push(`${hex}: light`);
        const { dark } = palette.signature;
        if (ratio(dark, DARK) < 7) failures.push(`${hex}: dark`);
        // A colour under 7 to 1 is lifted until it stands apart from itself too.
        if (ratio(hex, DARK) >= 7 ? dark !== hex : ratio(dark, hex) < 1.5) {
          failures.push(`${hex}: beside`);
        }
        if (keptOffers(offers(hex)).kept.length === 0) continue;
        passing += 1;
        for (const mode of ["light", "dark"] as const) {
          if (ratio(palette.onSignature[mode], palette.signature[mode]) < 4.5) {
            failures.push(`${hex}: text ${mode}`);
          }
        }
      }
      expect(passing).toBeGreaterThan(0);
      expect(failures).toEqual([]);
    },
    HEAVY_TIMEOUT,
  );

  it.each([
    ["#E53935", "text"],
    ["#FF6F61", "page"],
  ])("keeps an own colour %s that fails %s as given, with its caution", (hex, failed) => {
    expect(brandPaletteOf(hex, "warm", "soft").signature.light).toBe(hex);
    const checks = ownColourOf(hex, {
      audit: null,
      neutral: { value: "warm", rule: "" },
      canvas: { value: "soft", rule: "" },
    })?.checks;
    expect(
      checks?.some(
        (c) => c.id === failed && c.result === "fail" && (!("mode" in c) || c.mode === "light"),
      ),
    ).toBe(true);
  });
});

// ORV-363 S2: `colour-carry-2`, what stands on the node and the palette beside it.
const DECIDED = {
  neutral: { value: "warm" as const, rule: "n" },
  canvas: { value: "soft" as const, rule: "c" },
};
const outcomeOf = (over: Partial<Parameters<typeof colourCarryOf>[0]> = {}) => ({
  own: null,
  signature: null,
  roles: {},
  audit: null,
  ...DECIDED,
  ...over,
});
const DRAFT = {
  modelId: "stand-in/model",
  options: [
    { hex: "#2F6B4F", name: "Tea green", reason: "From the hills." },
    { hex: "#2E3A87", name: "Indigo", reason: "From the night." },
  ],
};
const ownOf = (hex: string) =>
  ownColourOf(hex, { ...DECIDED, audit: null }) as NonNullable<ReturnType<typeof ownColourOf>>;

describe("colour-carry-2", () => {
  const PICK = {
    name: "Indigo",
    reason: "From the night.",
    modelId: "stand-in/model",
    quote: null,
    draft: null,
  };

  it("1: the person's own colour comes before the draft, with no name and no model", () => {
    expect(colourCarryOf(outcomeOf({ own: ownOf("#7A22C7") }), null, DRAFT)).toMatchObject({
      from: "own",
      hex: "#7A22C7",
      family: "violet",
      name: null,
      reason: null,
      modelId: null,
      draft: null,
      quote: null,
      palette: brandPaletteOf("#7A22C7", "warm", "soft"),
    });
  });

  it("1: a picked offer carries its name, reason and model", () => {
    expect(colourCarryOf(outcomeOf({ own: ownOf("#2E3A87") }), PICK, DRAFT)).toMatchObject({
      from: "picked",
      hex: "#2E3A87",
      ...PICK,
    });
  });

  it("2: offer 1 of the draft comes before the rules' colour", () => {
    expect(colourCarryOf(outcomeOf(), null, DRAFT)).toMatchObject({
      from: "draft",
      hex: "#2F6B4F",
      name: "Tea green",
      reason: "From the hills.",
      modelId: "stand-in/model",
      family: classifyHex("#2F6B4F"),
      status: true,
      crowd: { id: "crowd", result: "not-run", why: "noLineup" },
    });
  });

  it("2: with a skipped personality the draft's greys and background are null", () => {
    const carried = colourCarryOf(outcomeOf({ neutral: null, canvas: null }), null, DRAFT);
    expect(carried?.palette).toMatchObject({ greys: null, background: null });
  });

  it("3: the signature the rules decided, and none with no competitors' colours", () => {
    const signature = { value: "lime", rule: "r", because: "signature" } as never;
    expect(colourCarryOf(outcomeOf({ signature }))).toMatchObject({ from: "rules" });
    expect(colourCarryOf(outcomeOf())).toBeNull();
  });

  it("holds the words an offer rests on, from the draft and from a pick", () => {
    const quote = { labelKey: "business.field.offer" as const, text: "from the hills" };
    const draft = { ...DRAFT, options: DRAFT.options.map((o) => ({ ...o, quote })) };
    expect(colourCarryOf(outcomeOf(), null, draft)).toMatchObject({ quote, draft: null });
    const pick = { ...PICK, quote, draft: { id: "d", option: 2 as const } };
    expect(colourCarryOf(outcomeOf({ own: ownOf("#2E3A87") }), pick, null)).toMatchObject({
      quote,
      draft: { id: "d", option: 2 },
    });
  });

  it("4: none", () => {
    expect(colourCarryOf(outcomeOf())).toBeNull();
  });

  // Determinism: the same answer gives the same kept offers and palette twice.
  it("gives the same offers, palette and carried colour twice", () => {
    const offers = DRAFT.options;
    expect(keptOffers(offers)).toEqual(keptOffers(offers));
    expect(brandPaletteOf("#2F6B4F", "cool", "bright")).toEqual(
      brandPaletteOf("#2F6B4F", "cool", "bright"),
    );
    expect(colourCarryOf(outcomeOf(), null, DRAFT)).toEqual(
      colourCarryOf(outcomeOf(), null, DRAFT),
    );
  });

  // Conflicts: a colour of the person's that fails a check stays as given, with its caution.
  it.each([
    ["#E53935", "text"],
    ["#FF6F61", "page"],
  ])("keeps the person's %s, which fails %s", (hex) => {
    const carried = colourCarryOf(outcomeOf({ own: ownOf(hex) }), null, null);
    expect(carried?.hex).toBe(hex);
    expect(carried?.palette?.signature.light).toBe(hex);
  });
});

// Early review C4: a typed colour that fails a check says so, whatever the personality is.
describe("hardToRead and faint", () => {
  it.each([
    ["#E53935", { hardToRead: true, faint: false }],
    ["#FF6F61", { hardToRead: false, faint: true }],
    ["#FFFFFF", { hardToRead: false, faint: true }],
    ["#2F6B4F", { hardToRead: false, faint: false }],
  ])("cautions %s", (hex, expected) => {
    expect(cautionsOf(hex, null)).toMatchObject(expected);
    const carried = colourCarryOf(
      outcomeOf({ own: ownOf(hex), neutral: null, canvas: null }),
      null,
      null,
    );
    expect(carried).toMatchObject(expected);
  });

  it(
    "is false for every offer that is kept",
    () => {
      for (const hex of GRID.filter((hex) => keptOffers(offers(hex)).kept.length > 0)) {
        expect(cautionsOf(hex, null), hex).toMatchObject({ hardToRead: false, faint: false });
      }
    },
    HEAVY_TIMEOUT,
  );
});

// ORV-363 design N7: small text on a brand colour, black or white.
describe("swatchInkOf", () => {
  it(
    "is black or white, whichever reads better, never under 4.5 to 1 on the grid",
    () => {
      const failures = GRID.filter((hex) => {
        const ink = swatchInkOf(hex);
        const other = ink === "#000000" ? "#FFFFFF" : "#000000";
        return (
          !["#000000", "#FFFFFF"].includes(ink) ||
          ratio(ink, hex) < 4.5 ||
          ratio(ink, hex) < ratio(other, hex)
        );
      });
      expect(failures).toEqual([]);
    },
    HEAVY_TIMEOUT,
  );
});

// The value for dark grounds of a colour with no hue worth naming (`ink`, `paper`) has none either.
describe("the dark value of an ink and a paper colour", () => {
  const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  it.each(["#0D0208", "#001219", "#0A0A0A", "#1A1C22", "#7A8898"])("lifts %s to a grey", (hex) => {
    const { dark } = brandPaletteOf(hex, "warm", "soft").signature;
    expect(new Set(channels(dark)).size, dark).toBe(1);
    expect(contrastRatio(dark.slice(1), "1C1915")).toBeGreaterThanOrEqual(7);
  });

  it.each(["#F5F6F8", "#FDFCF8"])("keeps the hex of the paper %s", (hex) => {
    expect(brandPaletteOf(hex, "warm", "soft").signature.dark).toBe(hex);
  });
});
