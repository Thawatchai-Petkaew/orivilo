import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { newestByNode, storedEntrySchema, type StoredEntry } from "./business/foundation";
import { colorOf, ownColourOf } from "./business/expression";
import {
  auditLineup,
  classifyHex,
  CULTURE_FLAGS,
  cultureFlagsOf,
  lineupInputSchema,
  lineupSchema,
} from "./color-audit";
import { buildColorPalette } from "./color-palette";
import { COLOR_PALETTE_INPUTS, STAND_IN_LINEUP } from "./color-fixtures";
import { FLAG_KEYS } from "./evidence";

// ORV-321 row 22: the culture check is a caution only. The wrapper records every call so one test
// can make the check give no flag and see that no result of the owner's colour reads it.
vi.mock("./color-audit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./color-audit")>();
  return { ...actual, cultureFlagsOf: vi.fn(actual.cultureFlagsOf) };
});

describe("category audit", () => {
  it("classifies the ORIVILO stand-in lineup", () => {
    const audit = auditLineup(STAND_IN_LINEUP);
    const family = (hex: string) => audit.entries.find((e) => e.hex === hex)?.family;
    for (const hex of ["#5B3FD9", "#6E4AE8", "#7B5CF0"]) expect(family(hex)).toBe("violet");
    for (const hex of ["#111111", "#0A0A0A"]) expect(family(hex)).toBe("ink");
    for (const hex of ["#D2691E", "#C8743F"]) expect(family(hex)).toBe("orange");
    expect(audit.crowded).toEqual(["ink", "orange", "violet"]);
    expect(audit.gaps).toEqual([
      "blue",
      "cyan",
      "green",
      "lime",
      "magenta",
      "red",
      "teal",
      "yellow",
    ]);
  });

  // [edge, hex just below the edge, family below, hex exactly on the edge, family from the edge]
  const edges = [
    [10, "#FD2A00", "red", "#781400", "orange"],
    [45, "#FFBF00", "orange", "#785A00", "yellow"],
    [65, "#E8FD00", "yellow", "#6E7800", "lime"],
    [95, "#67F700", "lime", "#327800", "green"],
    [150, "#00FF7F", "green", "#00783C", "teal"],
    [185, "#00E8FD", "teal", "#006E78", "cyan"],
    [205, "#008FF5", "cyan", "#004678", "blue"],
    [240, "#0001FF", "blue", "#000078", "violet"],
    [290, "#D100FB", "violet", "#640078", "magenta"],
    [345, "#FF0040", "magenta", "#78001E", "red"],
  ] as const;

  it.each(edges)("band edges: hue %i", (_edge, below, belowFamily, on, onFamily) => {
    expect(classifyHex(below)).toBe(belowFamily);
    expect(classifyHex(on)).toBe(onFamily);
  });

  it("band edges: chroma 0.11 and 0.12, lightness either side of 0.5", () => {
    // 28/255 = 0.110 is achromatic, 31/255 = 0.122 has a hue (red here).
    expect(classifyHex("#8C7070")).toBe("ink");
    expect(classifyHex("#907474")).toBe("paper");
    expect(classifyHex("#8F7070")).toBe("red");
    expect(classifyHex("#7F7F7F")).toBe("ink");
    expect(classifyHex("#808080")).toBe("paper");
  });

  it("order never matters", () => {
    const reversed = [...STAND_IN_LINEUP].reverse();
    expect(auditLineup(reversed)).toEqual(auditLineup(STAND_IN_LINEUP));
  });
});

describe("lineup bounds", () => {
  const entry = (i: number) => ({ name: `n${i}`, hex: "#112233" });
  const pathOf = (lineup: unknown) => {
    const parsed = lineupInputSchema.safeParse({ lineup });
    return parsed.success ? null : parsed.error.issues[0]?.path.join(".");
  };

  it("fails with the path of the bad field", () => {
    expect(pathOf([])).toBe("lineup");
    expect(pathOf(Array.from({ length: 21 }, (_, i) => entry(i)))).toBe("lineup");
    expect(pathOf([entry(0), entry(1), entry(2), { name: "N0", hex: "#112233" }])).toBe(
      "lineup.3.name",
    );
    expect(pathOf([{ name: "x".repeat(61), hex: "#112233" }])).toBe("lineup.0.name");
    for (const hex of ["#12345", "red", "#GGGGGG", "#FFF"]) {
      expect(pathOf([{ name: "a", hex }])).toBe("lineup.0.hex");
    }
  });

  it("accepts null as not given, and stores hex uppercase", () => {
    expect(lineupInputSchema.parse({ lineup: null })).toEqual({ lineup: null });
    expect(lineupSchema.parse([{ name: " a ", hex: "#abcdef" }])).toEqual([
      { name: "a", hex: "#ABCDEF" },
    ]);
    expect(lineupSchema.safeParse(Array.from({ length: 20 }, (_, i) => entry(i))).success).toBe(
      true,
    );
  });
});

// ORV-321 row 22 (the engine half of row 23), W3: `color-culture-1`.
describe("Thai culture flags are cautions", () => {
  it("the culture flags are the evidence contract's flag keys", () => {
    // The list is closed and ordered: yellow first, then political.
    expect([...CULTURE_FLAGS]).toEqual(["culture.yellow", "culture.political"]);
    for (const flag of CULTURE_FLAGS) expect(FLAG_KEYS).toContain(flag);
    expect(Object.isFrozen(CULTURE_FLAGS)).toBe(true);
  });

  it("W3: #785A00 gives both flags, #FF8A8A the political one, #7A22C7 none", () => {
    expect(cultureFlagsOf("#785A00")).toEqual(["culture.yellow", "culture.political"]);
    expect(cultureFlagsOf("#FF8A8A")).toEqual(["culture.political"]);
    expect(cultureFlagsOf("#7A22C7")).toEqual([]);
    // Either case reads the same, as classifyHex does.
    expect(cultureFlagsOf("#785a00")).toEqual(["culture.yellow", "culture.political"]);
  });

  it("yellow and red give flags from their band edges and no other family does", () => {
    // Each edge is the hex of a band edge in the band table above: yellow is 45 up to 65, red 345 up to 10.
    expect(cultureFlagsOf("#FFBF00")).toEqual([]); // hue 44, orange
    expect(cultureFlagsOf("#785A00")).toEqual(["culture.yellow", "culture.political"]); // hue 45
    expect(cultureFlagsOf("#E8FD00")).toEqual(["culture.yellow", "culture.political"]); // hue 64
    expect(cultureFlagsOf("#6E7800")).toEqual([]); // hue 65, lime
    expect(cultureFlagsOf("#78001E")).toEqual(["culture.political"]); // hue 345, red
    expect(cultureFlagsOf("#FD2A00")).toEqual(["culture.political"]); // hue just under 10, red
    expect(cultureFlagsOf("#781400")).toEqual([]); // hue 10, orange
    expect(cultureFlagsOf("#FF0040")).toEqual([]); // magenta
    for (const hex of ["#111111", "#F5F5F5", "#5B3FD9", "#00C8E0", "#C6F432", "#D2691E"]) {
      expect(cultureFlagsOf(hex), hex).toEqual([]);
    }
  });

  it("throws a ZodError on a value hexSchema refuses, never a flag", () => {
    for (const hex of ["785A00", "#FFF", "red", "#785A00FF", "#785A00\n", ""]) {
      expect(() => cultureFlagsOf(hex), hex).toThrow(ZodError);
    }
  });

  it("every light brand.signature of the 18 palettes gives none", () => {
    expect(COLOR_PALETTE_INPUTS).toHaveLength(18);
    for (const input of COLOR_PALETTE_INPUTS) {
      const light = buildColorPalette(input).roles["brand.signature"]?.light;
      expect(light).toMatch(/^#[0-9A-F]{6}$/);
      expect(cultureFlagsOf(light ?? ""), light).toEqual([]);
    }
  });

  const AT = "2026-11-20T03:00:00.000Z";
  const entries = (own: string | null): StoredEntry[] =>
    [
      {
        id: "p1",
        node: "identity-frame",
        kind: "given",
        payload: {
          axes: { playful: 50, expressive: 75, structured: 50, warm: 50, premium: 75 },
        },
        createdAt: AT,
      },
      {
        id: "l1",
        node: "competitive-frame",
        kind: "lineup",
        payload: { lineup: STAND_IN_LINEUP },
        createdAt: AT,
      },
      ...(own === null
        ? []
        : [{ id: "o1", node: "color", kind: "own", payload: { hex: own }, createdAt: AT }]),
    ].map((entry) => storedEntrySchema.parse(entry));

  it("no check result, status or value changes because of a flag", () => {
    const without = colorOf(newestByNode(entries(null)));
    const withOwn = colorOf(newestByNode(entries("#785A00")));
    const { own, ...rest } = withOwn;
    const { own: none, ...restWithout } = without;
    expect(none).toBeNull();
    expect(own?.culture).toEqual(["culture.yellow", "culture.political"]);
    // Every other member of the outcome, the palette's roles, checks and status included.
    expect(rest).toEqual(restWithout);
    expect(rest.signatureCulture).toEqual([]);
  });

  it("with the culture check giving no flag, the owner's colour keeps its hex, family and checks", () => {
    const outcome = colorOf(newestByNode(entries(null)));
    const flagged = ownColourOf("#785A00", outcome);
    vi.mocked(cultureFlagsOf).mockReturnValueOnce([]);
    const unflagged = ownColourOf("#785A00", outcome);
    expect(flagged?.culture).toEqual(["culture.yellow", "culture.political"]);
    expect(unflagged?.culture).toEqual([]);
    expect(unflagged).toMatchObject({ hex: "#785A00", family: flagged?.family });
    expect(unflagged?.checks).toEqual(flagged?.checks);
    expect({ ...unflagged, culture: flagged?.culture }).toEqual(flagged);
  });
});
