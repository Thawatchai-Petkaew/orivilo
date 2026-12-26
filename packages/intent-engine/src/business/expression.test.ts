import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { auditLineup, type Lineup } from "../color-audit";
import { STAND_IN_LINEUP } from "../color-fixtures";
import {
  buildColorPalette,
  COLOR_SWATCHES,
  PALETTE_CHECK_IDS,
  PALETTE_PAIRS,
  PALETTE_ROLES,
  surfaceCanvasOf,
  type ColorPaletteResult,
  type Swatches,
} from "../color-palette";
import { COLOR_RULES, decideColor } from "../color-rules";
import { PERSONALITY_AXES } from "../knowledge";
import { contrastRatio } from "../measures/page";
import { evaluateScope } from "../rules";
import { SUGGESTION_CANDIDATES } from "../suggest";
import {
  checkLineupRows,
  checkOwnHex,
  colorCandidates,
  colorOf,
  colourCarryOf,
  colorOutcome,
  expressionOf,
  isLongName,
  LINEUP_THIN_BELOW,
  logoTypeOf,
  LONG_NAME_OVER,
  meetsFloor,
  nameLength,
  OWN_CHECK_IDS,
  OWN_INKS,
  OWN_NOT_RUN,
  ownColourOf,
  sameLineup,
  TYPOGRAPHY_FAMILIES,
  typographyOf,
  type ColorAxes,
  type LineupRow,
  type LineupRowProblem,
  type OwnCheck,
} from "./expression";
import expressionSource from "./expression.ts?raw";
import { storedIntakeSchema } from "./intake";
import type { StoredChoice } from "./positioning";
import { toBusinessView, type SavedBusiness } from "./view";
import foundationSource from "./foundation.ts?raw";
import marksSource from "./foundation-marks.ts?raw";
import {
  newestByNode,
  storedEntrySchema,
  TYPOGRAPHY_SCRIPTS,
  type StoredEntry,
} from "./foundation";

// ORV-321 C2: every test sees the real contrast measure through the wrapper; the one test of a ratio
// that is not a number makes it return NaN.
vi.mock("../measures/page", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../measures/page")>();
  return { ...actual, contrastRatio: vi.fn(actual.contrastRatio) };
});

// ORV-320 row 17: every test sees the real palette through the wrapper; the one test that proves
// what `colorOf` passes reads the calls the wrapper recorded.
vi.mock("../color-palette", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../color-palette")>();
  return { ...actual, buildColorPalette: vi.fn(actual.buildColorPalette) };
});

// ORV-298 tech notes section 13, T4 to T8, T25, T26 and T34; spec rows 4, 5, 6 and 9 (the engine half),
// 16, 19, 22, 28, W3, W4, W5, W6 and W7.

const PID = "3f2b8c1e-0d4a-4b7e-9c55-1a2b3c4d5e6f";
const at = "2026-11-20T03:00:00.000Z";

/** A point 1 to 5 for every axis, or stored values for some axes (the rest at 50). */
const personality = (
  point: number | Partial<Record<(typeof PERSONALITY_AXES)[number], number>>,
) => {
  const value = (p: number) => (p - 1) * 25;
  const axes =
    typeof point === "number"
      ? Object.fromEntries(PERSONALITY_AXES.map((axis) => [axis, value(point)]))
      : { playful: 50, structured: 50, ...point };
  return storedEntrySchema.parse({
    id: "p1",
    node: "identity-frame",
    kind: "given",
    payload: { axes },
    createdAt: at,
  });
};
const skippedPersonality = () =>
  storedEntrySchema.parse({
    id: "p2",
    node: "identity-frame",
    kind: "skipped",
    payload: {},
    createdAt: at,
  });
const lineupEntry = (lineup: Lineup) =>
  storedEntrySchema.parse({
    id: "l1",
    node: "competitive-frame",
    kind: "lineup",
    payload: { lineup },
    createdAt: at,
  });
const colorFor = (entries: StoredEntry[]) => colorOf(newestByNode(entries));

const WITH_LIME: Lineup = [
  ...STAND_IN_LINEUP,
  { name: "lime-a", hex: "#C6F432" },
  { name: "lime-b", hex: "#B5E61D" },
];
const HEX = { lime: "#C6F432", cyan: "#00C8E0", magenta: "#D020B0" } as const;
const EVERY_CANDIDATE_CROWDED: Lineup = [
  { name: "lime-a", hex: "#C6F432" },
  { name: "lime-b", hex: "#B5E61D" },
  { name: "cyan-a", hex: "#00C8E0" },
  { name: "cyan-b", hex: "#10D0E8" },
  { name: "magenta-a", hex: "#D020B0" },
  { name: "magenta-b", hex: "#E030C0" },
  { name: "teal-a", hex: "#00C8A0" },
  { name: "teal-b", hex: "#10D0A8" },
];

describe("lineup rows", () => {
  const row = (name: string, hex: string): LineupRow => ({ name, hex });
  const EMPTY = row("", "");
  const problemsOf = (rows: LineupRow[]): LineupRowProblem[] => {
    const checked = checkLineupRows(rows, PID);
    if (checked.ok) throw new Error("expected problems");
    return checked.problems;
  };

  it("throws on a project id that is no UUID: a bug of the caller, not a problem of the person", () => {
    expect(() => checkLineupRows([row("Brand A", "#5B3FD9")], "not-a-uuid")).toThrow(
      "the project id is no UUID",
    );
  });

  it("a name that is only U+0000 is rowIncomplete on the name", () => {
    expect(problemsOf([row("Brand A", "#111111"), row("\u0000", "#5B3FD9")])).toEqual([
      { kind: "rowIncomplete", row: 1, field: "name" },
    ]);
  });

  it("lists the problems of one kind in the order of the rows", () => {
    expect(
      problemsOf([row("A", "red"), row("B", "#111111"), row("C", "blue"), row("D", "green")]),
    ).toEqual([
      { kind: "hexInvalid", row: 0 },
      { kind: "hexInvalid", row: 2 },
      { kind: "hexInvalid", row: 3 },
    ]);
  });

  it("with no row filled gives lineupRequired, and so for no row at all", () => {
    expect(problemsOf([EMPTY])).toEqual([{ kind: "lineupRequired" }]);
    expect(problemsOf([EMPTY, row("  ", "\t")])).toEqual([{ kind: "lineupRequired" }]);
    expect(problemsOf([])).toEqual([{ kind: "lineupRequired" }]);
  });

  it("a row with one empty field is rowIncomplete, naming the empty field and the row", () => {
    expect(problemsOf([row("Brand A", "")])).toEqual([
      { kind: "rowIncomplete", row: 0, field: "hex" },
    ]);
    expect(problemsOf([row("", "#5B3FD9")])).toEqual([
      { kind: "rowIncomplete", row: 0, field: "name" },
    ]);
    expect(problemsOf([row("   ", "#5B3FD9")])).toEqual([
      { kind: "rowIncomplete", row: 0, field: "name" },
    ]);
  });

  it("an incomplete row stops the check: no other problem is reported beside it", () => {
    expect(
      problemsOf([row("Brand A", "5B3FD9"), row("Brand B", ""), row("brand a", "#111111")]),
    ).toEqual([{ kind: "rowIncomplete", row: 1, field: "hex" }]);
  });

  it("a colour that is not # and six characters is hexInvalid at its row", () => {
    for (const hex of ["5B3FD9", "#12345", "red", "#FFF", "#5B3FD9F", "#GGGGGG"]) {
      expect(problemsOf([row("Brand A", hex)]), hex).toEqual([{ kind: "hexInvalid", row: 0 }]);
    }
  });

  it("a name already in the list, ignoring case, is nameRepeated at the later row", () => {
    expect(problemsOf([row("Brand A", "#111111"), row("brand a", "#222222")])).toEqual([
      { kind: "nameRepeated", row: 1 },
    ]);
  });

  it("a name over 60 characters is tooLong with the bound, and 60 is not", () => {
    expect(problemsOf([row("x".repeat(61), "#111111")])).toEqual([
      { kind: "tooLong", row: 0, max: 60 },
    ]);
    expect(checkLineupRows([row("x".repeat(60), "#111111")], PID).ok).toBe(true);
  });

  it("T4: each problem is at the person's row after the empty rows are dropped", () => {
    // Two empty rows come first: the lineup sent holds one entry, the person's row is 2.
    expect(problemsOf([EMPTY, EMPTY, row("Brand A", "5B3FD9")])).toEqual([
      { kind: "hexInvalid", row: 2 },
    ]);
    expect(
      problemsOf([EMPTY, row("Brand A", "#111111"), EMPTY, row("BRAND A", "#222222")]),
    ).toEqual([{ kind: "nameRepeated", row: 3 }]);
    expect(problemsOf([row("Brand A", "#111111"), EMPTY, row("x".repeat(61), "#222222")])).toEqual([
      { kind: "tooLong", row: 2, max: 60 },
    ]);
    expect(problemsOf([EMPTY, EMPTY, row("Brand B", "")])).toEqual([
      { kind: "rowIncomplete", row: 2, field: "hex" },
    ]);
  });

  it("lists the problems in the order of the view: hex, then repeat, then length", () => {
    expect(
      problemsOf([
        row("x".repeat(61), "#111111"),
        row("Brand B", "nope"),
        row("Brand C", "#222222"),
        row("brand c", "#333333"),
      ]),
    ).toEqual([
      { kind: "hexInvalid", row: 1 },
      { kind: "nameRepeated", row: 3 },
      { kind: "tooLong", row: 0, max: 60 },
    ]);
  });

  it("puts every kind in its place: incomplete, hex, repeat, then length", () => {
    const rows = Array.from({ length: 20 }, (_, i) => row(`Brand ${i}`, "#111111"));
    rows[2] = row("\u0000", "#111111");
    rows[4] = row("Brand 4", "nope");
    rows[6] = row("brand 5", "#111111");
    rows[8] = row("x".repeat(61), "#111111");
    expect(problemsOf(rows)).toEqual([
      { kind: "rowIncomplete", row: 2, field: "name" },
      { kind: "hexInvalid", row: 4 },
      { kind: "nameRepeated", row: 6 },
      { kind: "tooLong", row: 8, max: 60 },
    ]);
  });

  it("numbers the rows past nine with every digit", () => {
    const rows = Array.from({ length: 16 }, (_, i) => row(`Brand ${i}`, "#111111"));
    rows[11] = row("Brand 11", "nope");
    rows[12] = row("x".repeat(61), "#111111");
    rows[15] = row("brand 14", "#111111");
    expect(problemsOf(rows)).toEqual([
      { kind: "hexInvalid", row: 11 },
      { kind: "nameRepeated", row: 15 },
      { kind: "tooLong", row: 12, max: 60 },
    ]);
  });

  it("a valid lineup gives the request: names trimmed, colours upper case, the empty rows left out", () => {
    const checked = checkLineupRows(
      [EMPTY, row("  Brand A  ", " #5b3fd9 "), EMPTY, row("Brand B", "#6e4ae8")],
      PID,
    );
    expect(checked).toEqual({
      ok: true,
      request: {
        node: "competitive-frame",
        kind: "lineup",
        payload: {
          lineup: [
            { name: "Brand A", hex: "#5B3FD9" },
            { name: "Brand B", hex: "#6E4AE8" },
          ],
        },
      },
    });
  });

  it("holds twenty rows and says so at twenty-one, rather than answering with no problem", () => {
    const rows = (n: number) => Array.from({ length: n }, (_, i) => row(`Brand ${i}`, "#111111"));
    expect(checkLineupRows(rows(20), PID).ok).toBe(true);
    expect(problemsOf(rows(21))).toEqual([{ kind: "lineupMax" }]);
  });

  it("a problem holds a kind and a row, never a name or a colour", () => {
    const secret = "SECRET-COMPETITOR";
    const problems = [
      ...problemsOf([row(secret, "5B3FD9")]),
      ...problemsOf([row(secret, "#111111"), row(secret.toLowerCase(), "#222222")]),
      ...problemsOf([row(secret.repeat(5), "#111111")]),
    ];
    expect(problems).toHaveLength(3);
    expect(JSON.stringify(problems)).not.toContain(secret);
    expect(JSON.stringify(problems)).not.toContain("5B3FD9");
  });
});

describe("colour adapter", () => {
  const real = buildColorPalette({
    facts: {
      personality: { expressive: 75, warm: 75, premium: 75 },
      industry: null,
      audiences: [],
      avoid: [],
    },
    lineup: null,
  });
  const forced = (patch: Partial<ColorPaletteResult>): ColorPaletteResult => ({
    ...real,
    ...patch,
  });
  const AXES: ColorAxes = { expressive: 75, warm: 75, premium: 75 };

  it("shows no reason for an open signature without a lineup audit or a personality", () => {
    const open = (audit: ColorPaletteResult["audit"], axes: ColorAxes | null) =>
      colorOutcome(
        forced({
          status: "needs-input",
          questions: [],
          audit,
          evaluation: {
            ...real.evaluation,
            // The signature is left out: a decision that is not there is not a key with no value.
            decisions: Object.fromEntries(
              Object.entries(real.evaluation.decisions).filter(([key]) => key !== "signature"),
            ),
          },
        }),
        axes,
      ).signatureOpen;
    expect(open(auditLineup(STAND_IN_LINEUP), AXES)).toEqual({
      why: "bothCrowded",
      first: "lime",
      second: "cyan",
    });
    expect(open(null, AXES)).toBeNull();
    expect(open(auditLineup(STAND_IN_LINEUP), null)).toBeNull();
  });

  it("names the first winning rule of a decision when two rules win it", () => {
    const outcome = colorOutcome(
      forced({
        evaluation: {
          ...real.evaluation,
          decisions: {
            ...real.evaluation.decisions,
            neutral: {
              value: "warm",
              priority: 50,
              rules: ["color.neutral.first", "color.neutral.second"],
              because: [],
            },
          },
        },
      }),
      AXES,
    );
    expect(outcome.neutral).toEqual({ value: "warm", rule: "color.neutral.first" });
  });

  // T5, row 9.
  it("maps each question to its node, in ORV-126 number order, once", () => {
    const outcome = colorOutcome(
      forced({ questions: ["lineup", "personality.expressive", "personality.warm"] }),
      null,
    );
    expect(outcome.asks).toEqual(["competitive-frame", "identity-frame"]);
    expect(colorOutcome(forced({ questions: ["personality.premium"] }), null).asks).toEqual([
      "identity-frame",
    ]);
    expect(colorOutcome(forced({ questions: ["lineup"] }), null).asks).toEqual([
      "competitive-frame",
    ]);
    expect(colorOutcome(forced({ questions: [] }), AXES).asks).toEqual([]);
  });

  it("drops a question of another form", () => {
    expect(colorOutcome(forced({ questions: ["industry", "audience"] }), null).asks).toEqual([]);
  });

  it("shows no value on a conflicted or invalid result", () => {
    for (const status of ["conflicted", "invalid"] as const) {
      const outcome = colorOutcome(forced({ status }), AXES);
      expect(outcome.signature, status).toBeNull();
      expect(outcome.neutral, status).toBeNull();
      expect(outcome.canvas, status).toBeNull();
      expect(outcome.signatureOpen, status).toBeNull();
      expect(outcome.notDecided, status).toBe(true);
      expect(outcome.decided, status).toBe(0);
    }
    // The evaluation of a real result held values: none of them is shown.
    const withValues = buildColorPalette({
      facts: {
        personality: { expressive: 75, warm: 75, premium: 75 },
        industry: null,
        audiences: [],
        avoid: [],
      },
      lineup: STAND_IN_LINEUP,
    });
    expect(withValues.evaluation.decisions.signature?.value).toBe("lime");
    const outcome = colorOutcome({ ...withValues, status: "conflicted" }, AXES);
    expect(outcome.signature).toBeNull();
    expect(outcome.decided).toBe(0);
  });

  it("a resolved or needs-input result is not notDecided", () => {
    expect(colorOutcome(forced({ status: "needs-input" }), AXES).notDecided).toBe(false);
    expect(colorOutcome(forced({ status: "resolved" }), AXES).notDecided).toBe(false);
  });

  it("COLOR_RULES, with these facts, ask no question of another form, and one rule wins each key", () => {
    const values = [undefined, 0, 25, 50, 75, 100];
    for (const expressive of values) {
      for (const warm of values) {
        for (const premium of values) {
          for (const lineup of [null, STAND_IN_LINEUP, WITH_LIME, EVERY_CANDIDATE_CROWDED]) {
            const personality = Object.fromEntries(
              Object.entries({ expressive, warm, premium }).filter(([, v]) => v !== undefined),
            );
            const result = decideColor({
              facts: { personality, industry: null, audiences: [], avoid: [] },
              lineup,
            });
            for (const question of result.questions) {
              expect(question).toMatch(/^(lineup|personality\.(expressive|warm|premium))$/);
            }
            for (const decision of Object.values(result.evaluation.decisions)) {
              expect(decision.rules).toHaveLength(1);
            }
          }
        }
      }
    }
  });

  // T6, rows 2, 3, 5, 6, W4.
  describe("W4", () => {
    const line = (entries: StoredEntry[]) => {
      const o = colorFor(entries);
      const sig =
        o.signature !== null
          ? o.signature.value
          : o.signatureOpen?.why === "waitsForLineup"
            ? "open(lineup)"
            : o.signatureOpen?.why === "bothCrowded"
              ? "open(both-crowded)"
              : "open";
      return `${sig} ${o.neutral?.value} ${o.canvas?.value}`;
    };

    it("prints W4's six lines", () => {
      const lines = [
        line([personality(4), lineupEntry(STAND_IN_LINEUP)]),
        line([personality(4), lineupEntry(WITH_LIME)]),
        line([personality(4)]),
        line([personality(4), lineupEntry(EVERY_CANDIDATE_CROWDED)]),
        line([personality(2), lineupEntry(STAND_IN_LINEUP)]),
        line([personality(4), lineupEntry([{ name: "one", hex: "#C6F432" }])]),
      ];
      expect(lines.join(" | ")).toBe(
        "lime warm soft | cyan warm soft | open(lineup) warm soft | open(both-crowded) warm soft | magenta cool bright | lime warm soft",
      );
    });

    it("case 1: lime by the priority 80 rule, with every rule id and the audit", () => {
      const o = colorFor([personality(4), lineupEntry(STAND_IN_LINEUP)]);
      expect(o.status).toBe("resolved");
      expect(o.signature).toEqual({
        value: "lime",
        rule: "color.signature.lime-warm",
        because: "signature",
        preferred: null,
      });
      expect(o.neutral).toEqual({ value: "warm", rule: "color.neutral.warm" });
      expect(o.canvas).toEqual({ value: "soft", rule: "color.canvas.soft" });
      expect(o.decided).toBe(3);
      expect(o.signatureOpen).toBeNull();
      expect(o.notDecided).toBe(false);
      expect(o.asks).toEqual([]);
      expect(o.axes).toEqual({ expressive: 75, warm: 75, premium: 75 });
      expect(o.audit?.crowded).toEqual(["ink", "orange", "violet"]);
      expect(o.audit).toEqual(auditLineup(STAND_IN_LINEUP));
    });

    it("case 2: a crowded lime gives cyan by the fallback, preferring lime", () => {
      const o = colorFor([personality(4), lineupEntry(WITH_LIME)]);
      expect(o.signature).toEqual({
        value: "cyan",
        rule: "color.signature.cyan-warm-fallback",
        because: "fallback",
        preferred: "lime",
      });
      expect(o.audit?.crowded).toContain("lime");
      expect(o.decided).toBe(3);
    });

    it("case 3: no lineup decides greys and background, asks for the lineup, and waits for it", () => {
      const o = colorFor([personality(4)]);
      expect(o.status).toBe("needs-input");
      expect(o.signature).toBeNull();
      expect(o.neutral).toEqual({ value: "warm", rule: "color.neutral.warm" });
      expect(o.canvas).toEqual({ value: "soft", rule: "color.canvas.soft" });
      expect(o.signatureOpen).toEqual({ why: "waitsForLineup" });
      expect(o.asks).toEqual(["competitive-frame"]);
      expect(o.audit).toBeNull();
      expect(o.decided).toBe(2);
    });

    it("case 4: every candidate crowded leaves the signature open with both families", () => {
      const o = colorFor([personality(4), lineupEntry(EVERY_CANDIDATE_CROWDED)]);
      expect(o.status).toBe("needs-input");
      expect(o.signature).toBeNull();
      expect(o.signatureOpen).toEqual({ why: "bothCrowded", first: "lime", second: "cyan" });
      expect(o.neutral).toEqual({ value: "warm", rule: "color.neutral.warm" });
      expect(o.canvas?.value).toBe("soft");
      expect(o.asks).toEqual([]);
      expect(o.decided).toBe(2);
    });

    it("case 5: every axis at point 2 gives magenta, cool greys and a bright background", () => {
      const o = colorFor([personality(2), lineupEntry(STAND_IN_LINEUP)]);
      expect(o.signature).toMatchObject({
        value: "magenta",
        rule: "color.signature.magenta-cool",
        because: "signature",
      });
      expect(o.neutral).toEqual({ value: "cool", rule: "color.neutral.cool" });
      expect(o.canvas).toEqual({ value: "bright", rule: "color.canvas.bright" });
    });

    it("case 6: one lime entry is not crowded, so lime stands", () => {
      const o = colorFor([personality(4), lineupEntry([{ name: "one", hex: "#C6F432" }])]);
      expect(o.signature?.value).toBe("lime");
      expect(o.signature?.because).toBe("signature");
    });

    it("the signature's rule is the winning rule, not the first that fired", () => {
      // A crowded lime fires cyan-warm-fallback alone, so the winner is also fired[0] there: the
      // two differ on the neutral key, where the fired list holds the signature rule first by id.
      const o = colorFor([personality(4), lineupEntry(STAND_IN_LINEUP)]);
      const result = decideColor({
        facts: {
          personality: { playful: 75, expressive: 75, structured: 75, warm: 75, premium: 75 },
          industry: null,
          audiences: [],
          avoid: [],
        },
        lineup: STAND_IN_LINEUP,
      });
      expect(result.evaluation.fired[0]).not.toBe(o.neutral?.rule);
      expect(o.neutral?.rule).toBe("color.neutral.warm");
      expect(o.canvas?.rule).toBe("color.canvas.soft");
      expect(o.signature?.rule).toBe("color.signature.lime-warm");
    });

    it("with no personality nothing is decided, and the person is asked for it", () => {
      for (const entries of [[], [skippedPersonality()]]) {
        const o = colorFor(entries);
        expect(o.decided).toBe(0);
        expect(o.axes).toBeNull();
        expect(o.asks).toEqual(["competitive-frame", "identity-frame"]);
        expect(o.signatureOpen).toEqual({ why: "waitsForLineup" });
      }
      const withLineup = colorFor([lineupEntry(STAND_IN_LINEUP)]);
      expect(withLineup.asks).toEqual(["identity-frame"]);
      expect(withLineup.signatureOpen).toBeNull();
      expect(withLineup.audit?.crowded).toEqual(["ink", "orange", "violet"]);
      expect(withLineup.decided).toBe(0);
    });

    it("reads only the given personality: a skipped one gives no axis", () => {
      expect(colorFor([skippedPersonality(), lineupEntry(STAND_IN_LINEUP)]).axes).toBeNull();
    });
  });

  // T7, rows 5 and 6.
  describe("candidates", () => {
    it("gives the pair of each band and warmth, priority 80 first", () => {
      expect(colorCandidates({ expressive: 75, warm: 75 })).toEqual(["lime", "cyan"]);
      expect(colorCandidates({ expressive: 75, warm: 25 })).toEqual(["cyan", "lime"]);
      expect(colorCandidates({ expressive: 25, warm: 75 })).toEqual(["magenta", "lime"]);
      expect(colorCandidates({ expressive: 25, warm: 25 })).toEqual(["magenta", "cyan"]);
    });

    it("switches at the edges of the band and of the warmth", () => {
      expect(colorCandidates({ expressive: 55, warm: 50 })).toEqual(["lime", "cyan"]);
      expect(colorCandidates({ expressive: 54, warm: 50 })).toEqual(["magenta", "lime"]);
      expect(colorCandidates({ expressive: 55, warm: 49 })).toEqual(["cyan", "lime"]);
    });

    it("gives null when an axis the rules read is missing", () => {
      expect(colorCandidates({})).toBeNull();
      expect(colorCandidates({ expressive: 75 })).toBeNull();
      expect(colorCandidates({ warm: 75 })).toBeNull();
      expect(colorCandidates({ premium: 75 })).toBeNull();
    });

    it("a fallback's preferred is the first candidate, not the fallback's own family", () => {
      for (const [axes, first, second] of [
        [{ expressive: 75, warm: 75 }, "lime", "cyan"],
        [{ expressive: 75, warm: 25 }, "cyan", "lime"],
        [{ expressive: 25, warm: 75 }, "magenta", "lime"],
        [{ expressive: 25, warm: 25 }, "magenta", "cyan"],
      ] as const) {
        const crowdedFirst: Lineup = [
          { name: "a", hex: HEX[first] },
          { name: "b", hex: HEX[first] },
        ];
        const o = colorFor([personality({ ...axes, premium: 75 }), lineupEntry(crowdedFirst)]);
        expect(o.signature?.value, `${first}`).toBe(second);
        expect(o.signature?.because).toBe("fallback");
        expect(o.signature?.preferred).toBe(first);
      }
    });

    it("both crowded names the pair in order, in each band", () => {
      const o = colorFor([
        personality({ expressive: 25, warm: 25, premium: 75 }),
        lineupEntry(EVERY_CANDIDATE_CROWDED),
      ]);
      expect(o.signatureOpen).toEqual({ why: "bothCrowded", first: "magenta", second: "cyan" });
    });

    it("a lineup stored with one candidate crowded and the other free is not open", () => {
      const o = colorFor([
        personality({ expressive: 75, warm: 75, premium: 75 }),
        lineupEntry([
          { name: "a", hex: "#C6F432" },
          { name: "b", hex: "#B5E61D" },
          { name: "c", hex: "#00C8E0" },
        ]),
      ]);
      expect(o.signatureOpen).toBeNull();
      expect(o.signature?.value).toBe("cyan");
    });
  });

  it("gives a pair exactly when both rules of a band fire, over every axis from 0 to 100 in steps of 5", () => {
    const steps = Array.from({ length: 21 }, (_, i) => i * 5);
    const signature = COLOR_RULES.filter((r) => r.then.some((a) => a.set === "signature"));
    let pairs = 0;
    for (const expressive of steps) {
      for (const warm of steps) {
        for (const premium of steps) {
          const personality = { expressive, warm, premium };
          const fired = evaluateScope(
            signature,
            { personality, industry: null, audiences: [], avoid: [], crowded: [] },
            ["signature"],
          ).fired;
          // Never one rule alone: a band's rule and its fallback fire together or not at all.
          expect(fired.length === 0 || fired.length === 2).toBe(true);
          expect(colorCandidates(personality) !== null).toBe(fired.length === 2);
          pairs += fired.length === 2 ? 1 : 0;
        }
      }
    }
    expect(pairs).toBeGreaterThan(0);
  });

  it("the rules the candidates read are the signature rules of COLOR_RULES, two to a band", () => {
    const signature = COLOR_RULES.filter((r) => r.then.some((a) => a.set === "signature"));
    expect(signature).toHaveLength(8);
    expect(signature.filter((r) => r.priority === 80)).toHaveLength(4);
    expect(signature.filter((r) => r.priority === 70)).toHaveLength(4);
  });

  it("expressionOf holds the colour, typography and logo type outcomes of the same entries", () => {
    const newest = newestByNode([personality(4), lineupEntry(STAND_IN_LINEUP)]);
    expect(expressionOf(newest)).toEqual({
      color: colorOf(newest),
      typography: null,
      logoType: null,
    });
    const typed = newestByNode([typographyEntry("thai")]);
    expect(expressionOf(typed).typography).toEqual(typographyOf("thai"));
    expect(expressionOf(typed).typography).not.toBeNull();
    const logo = newestByNode([nameEntry("ORIVILO"), logoTypeEntry(false)]);
    expect(expressionOf(logo).logoType).toEqual(logoTypeOf("ORIVILO", false));
    expect(expressionOf(logo).logoType).not.toBeNull();
  });
});

// ORV-320 rows 12, 14, 15 and 17 (the engine half): the palette on the board (`palette-board-1`).
describe("the palette on the board", () => {
  const given = (entry: StoredEntry) => {
    if (entry.node !== "identity-frame" || entry.kind !== "given") throw new Error("not given");
    return entry.payload.axes;
  };
  const factsOf = (axes: Record<string, number>) => ({
    personality: axes,
    industry: null,
    audiences: [],
    avoid: [],
  });
  const withSwatch = (
    group: "signature" | "neutral",
    set: string,
    role: string,
    mode: "light" | "dark",
    hex: string,
  ): Swatches => {
    const copy = structuredClone(COLOR_SWATCHES) as unknown as Record<
      string,
      Record<string, Record<string, Record<"light" | "dark", string>>>
    >;
    const cell = copy[group]?.[set]?.[role];
    if (cell === undefined) throw new Error(`no cell ${group} ${set} ${role}`);
    cell[mode] = hex;
    return copy as unknown as Swatches;
  };
  const colorOfBody = (source: string) => {
    const start = source.indexOf("export function colorOf(");
    return source.slice(start, source.indexOf("\n}\n", start));
  };

  it("the colour node carries the gated palette", () => {
    const entry = personality(4);
    const o = colorFor([entry, lineupEntry(STAND_IN_LINEUP)]);
    const expected = buildColorPalette({
      facts: factsOf(given(entry)),
      lineup: STAND_IN_LINEUP,
    });
    expect(Object.keys(o.roles)).toHaveLength(35);
    expect(o.roles).toEqual(expected.roles);
    expect(o.checks.map((check) => check.id)).toEqual(["E1", "E2", "E3", "E4", "E5", "E7", "E8"]);
    expect(o.checks).toEqual(expected.checks);
    expect(o.failedChecks).toEqual([]);
    expect(o.gated).toBe(false);
    expect(o.notDecided).toBe(false);
    expect(o.status).toBe("resolved");
    // The decisions stay what they were before the palette was carried.
    expect(o.signature?.value).toBe("lime");
    // `colorOf` calls the palette and no longer decides the colour itself.
    const body = colorOfBody(expressionSource);
    expect(body).toContain("buildColorPalette(");
    expect(body).not.toContain("decideColor(");
    expect(expressionSource).not.toMatch(/import \{[^}]*\bdecideColor\b[^}]*\} from/);
  });

  it("a conflicted or invalid result drops every role the palette held", () => {
    // The roles are the palette's own; colorOutcome adds none and drops them on a result with no decision shown.
    const real = buildColorPalette({
      facts: factsOf(given(personality(4))),
      lineup: STAND_IN_LINEUP,
    });
    expect(Object.keys(colorOutcome({ ...real, status: "conflicted" }, null).roles)).toEqual([]);
    expect(Object.keys(colorOutcome({ ...real, status: "invalid" }, null).roles)).toEqual([]);
    expect(Object.keys(colorOutcome(real, null).roles)).toHaveLength(35);
  });

  describe("a failed palette check", () => {
    // ORV-125 row 30's E7 input: the near set's light `text.secondary` at #9A99A3, the decisions
    // lime, near and soft (expressive 4, warm 3, premium 4 and the stand-in lineup).
    const AXES: ColorAxes = { expressive: 75, warm: 50, premium: 75 };
    const gatedResult = (): ColorPaletteResult =>
      buildColorPalette({
        facts: factsOf({ playful: 50, structured: 50, ...AXES }),
        lineup: STAND_IN_LINEUP,
        swatches: withSwatch("neutral", "near", "text.secondary", "light", "#9A99A3"),
      });

    it("is the gated state: the decisions stay with their rules, no value and no notDecided", () => {
      const result = gatedResult();
      expect(result.failedChecks).toEqual(["E7"]);
      expect(result.roles).toEqual({});
      const o = colorOutcome(result, AXES);
      expect(o.status).toBe("invalid");
      expect(o.gated).toBe(true);
      expect(o.notDecided).toBe(false);
      expect(o.failedChecks).toEqual(["E7"]);
      expect(o.roles).toEqual({});
      expect(o.signature).toMatchObject({ value: "lime", rule: "color.signature.lime-warm" });
      expect(o.neutral).toEqual({ value: "near", rule: "color.neutral.near" });
      expect(o.canvas).toEqual({ value: "soft", rule: "color.canvas.soft" });
      expect(o.decided).toBe(3);
      expect(o.signatureOpen).toBeNull();
    });

    it("carries every failure of every failed check, from the palette's own result", () => {
      const result = gatedResult();
      const o = colorOutcome(result, AXES);
      expect(o.checks).toEqual(result.checks);
      for (const check of o.checks) {
        expect(check.result, check.id).toBe(check.id === "E7" ? "fail" : "pass");
      }
      const e7 = o.checks.find((check) => check.id === "E7");
      expect(e7?.failures).toHaveLength(6);
      expect(e7?.failures.every((f) => "fgHex" in f && f.fgHex === "#9A99A3")).toBe(true);
    });

    it("keeps an open signature open, with its reason, behind the gate", () => {
      const result = gatedResult();
      const noSignature = {
        ...result,
        evaluation: {
          ...result.evaluation,
          decisions: Object.fromEntries(
            Object.entries(result.evaluation.decisions).filter(([key]) => key !== "signature"),
          ),
        },
      };
      const o = colorOutcome(noSignature, AXES);
      expect(o.gated).toBe(true);
      expect(o.signature).toBeNull();
      expect(o.signatureOpen).toEqual({ why: "bothCrowded", first: "lime", second: "cyan" });
      expect(o.neutral).not.toBeNull();
      expect(o.decided).toBe(2);
    });
  });

  it("a conflicted or invalid rule set with no failed check keeps the not-decided state", () => {
    // A corpus without the ids the rules cite is an invalid rule set; no check fails on it.
    const result = buildColorPalette({
      facts: factsOf(given(personality(4))),
      lineup: STAND_IN_LINEUP,
      knowledgeIds: ["color.audit-the-category"],
    });
    expect(result.status).toBe("invalid");
    expect(result.failedChecks).toEqual([]);
    const o = colorOutcome(result, null);
    expect(o.notDecided).toBe(true);
    expect(o.gated).toBe(false);
    expect([o.signature, o.neutral, o.canvas]).toEqual([null, null, null]);
    expect(o.roles).toEqual({});
    const conflicted = colorOutcome({ ...result, status: "conflicted" }, null);
    expect(conflicted.notDecided).toBe(true);
    expect(conflicted.gated).toBe(false);
  });

  it("with no lineup the signature roles stay absent and the neutral and canvas roles show", () => {
    const o = colorFor([personality(4)]);
    expect(o.status).toBe("needs-input");
    expect(o.signature).toBeNull();
    expect(o.signatureOpen).toEqual({ why: "waitsForLineup" });
    const present = Object.keys(o.roles);
    const signatureRoles = PALETTE_ROLES.slice(0, 15);
    expect(present.filter((path) => signatureRoles.includes(path))).toEqual([]);
    expect(present).toEqual(PALETTE_ROLES.slice(15));
    expect(o.roles["surface.canvas"]?.decisions).toEqual(["canvas", "neutral"]);
    const check = (id: string) => o.checks.find((c) => c.id === id);
    for (const id of ["E1", "E5"]) expect(check(id)?.result, id).toBe("not-run");
    for (const id of ["E7", "E8"]) {
      expect(check(id)?.result, id).toBe("pass");
      expect(check(id)?.judged, id).toBeGreaterThan(0);
    }
    expect(o.checks.map((c) => c.id)).toEqual([...PALETTE_CHECK_IDS]);
    expect(o.failedChecks).toEqual([]);
    expect(o.gated).toBe(false);
  });

  describe("only a chosen scale point reaches the colour rules", () => {
    const calls = () => vi.mocked(buildColorPalette).mock;

    it("only a chosen scale point reaches the colour rules", () => {
      const entry = personality(4);
      for (const entries of [
        [skippedPersonality(), lineupEntry(STAND_IN_LINEUP)],
        [lineupEntry(STAND_IN_LINEUP)],
      ]) {
        calls().calls.length = 0;
        calls().results.length = 0;
        const o = colorFor(entries);
        expect(calls().calls).toHaveLength(1);
        expect(calls().calls[0]?.[0].facts.personality).toEqual({});
        const result = calls().results[0]?.value as ColorPaletteResult;
        expect(result.questions).toEqual([
          "personality.expressive",
          "personality.premium",
          "personality.warm",
        ]);
        expect(result.roles).toEqual({});
        expect(result.status).toBe("needs-input");
        expect(o.roles).toEqual({});
        expect(o.status).toBe("needs-input");
        expect(o.asks).toEqual(["identity-frame"]);
      }
      // A given personality reaches it as the stored axes, and nothing is added to them.
      calls().calls.length = 0;
      colorFor([entry, lineupEntry(STAND_IN_LINEUP)]);
      expect(calls().calls[0]?.[0].facts.personality).toEqual(given(entry));
    });

    // The guard of row 17's grep: one call of `buildColorPalette(` outside tests, in `colorOf`. It
    // blocks a second call in `colorOf`'s file, a call outside `colorOf` in that file, a call in
    // another file of `business` and a call in `apps/web`, in a .ts or a .tsx file. It does not
    // see an aliased import or a call through a namespace, as the spec's grep does not either.
    const CALL = /\bbuildColorPalette\(/g;
    const EXPRESSION = "packages/intent-engine/src/business/expression.ts";
    const calledOutsideTests = (files: Record<string, string>) =>
      Object.entries(files)
        .filter(([file]) => !/\.test\.tsx?$/.test(file))
        .flatMap(([file, source]) => [...source.matchAll(CALL)].map(() => file));
    const oneCallInColorOf = (files: Record<string, string>) => {
      const sites = calledOutsideTests(files);
      const body = colorOfBody(files[EXPRESSION] ?? "");
      return sites.length === 1 && sites[0] === EXPRESSION && (body.match(CALL) ?? []).length === 1;
    };
    const SKIP_DIRS = new Set(["node_modules", ".next", "dist", ".turbo", "coverage"]);
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory()
          ? SKIP_DIRS.has(e.name)
            ? []
            : walk(resolve(dir, e.name))
          : /\.tsx?$/.test(e.name)
            ? [resolve(dir, e.name)]
            : [],
      );
    const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
    const read = (): Record<string, string> =>
      Object.fromEntries(
        [resolve(root, "packages/intent-engine/src/business"), resolve(root, "apps/web")]
          .flatMap(walk)
          .map((file) => [relative(root, file), readFileSync(file, "utf8")]),
      );

    it("buildColorPalette( has one call outside tests, in colorOf, in business and apps/web", () => {
      const files = read();
      expect(Object.keys(files).length).toBeGreaterThan(30);
      expect(Object.keys(files)).toContain(EXPRESSION);
      expect(calledOutsideTests(files)).toEqual([EXPRESSION]);
      expect(oneCallInColorOf(files)).toBe(true);
    });

    it("the guard turns red on a second call, a call outside colorOf, and a call in another file", () => {
      const files = read();
      const withText = (file: string, extra: string) => ({
        ...files,
        [file]: `${files[file] ?? ""}\n${extra}\n`,
      });
      const call = "const p = buildColorPalette({ facts, lineup });";
      // A second call in colorOf's own file, outside colorOf.
      expect(oneCallInColorOf(withText(EXPRESSION, call))).toBe(false);
      // A second call inside colorOf.
      const doubled = (files[EXPRESSION] ?? "").replace(
        "  const outcome = colorOutcome(result, axes);",
        `  ${call}\n  const outcome = colorOutcome(result, axes);`,
      );
      expect(doubled).not.toBe(files[EXPRESSION]);
      expect(oneCallInColorOf({ ...files, [EXPRESSION]: doubled })).toBe(false);
      // A call in another file of `business`, in a .ts and in a .tsx file under apps/web.
      expect(oneCallInColorOf(withText("packages/intent-engine/src/business/view.ts", call))).toBe(
        false,
      );
      expect(oneCallInColorOf({ ...files, "apps/web/app/page.tsx": call })).toBe(false);
      expect(oneCallInColorOf({ ...files, "apps/web/server/colour.ts": call })).toBe(false);
      // A call in a test file is not a call of the product.
      expect(oneCallInColorOf({ ...files, "apps/web/server/colour.test.ts": call })).toBe(true);
    });
  });

  it("holds the thin-lineup size in one constant, a hypothesis of three", () => {
    expect(LINEUP_THIN_BELOW).toBe(3);
  });
});

const typographyEntry = (scripts: (typeof TYPOGRAPHY_SCRIPTS)[number]) =>
  storedEntrySchema.parse({
    id: "t1",
    node: "typography",
    kind: "answered",
    payload: { scripts },
    createdAt: at,
  });

// T25, row 19, W7.
// ORV-321 rows 19 (the form check of the field), 20 and 22 (the engine halves), W2 and W3, and the
// conditions C2 and C3 of ORV-314 comment 10919: `own-colour-1`, `own-colour-checks-1`.
describe("the owner's colour", () => {
  const ownEntry = (hex: string) =>
    storedEntrySchema.parse({
      id: "o1",
      node: "color",
      kind: "own",
      payload: { hex },
      createdAt: at,
    });
  // Row 20: points expressive 4, warm 3, premium 4 and the ORV-20 stand-in lineup.
  const ROW_20 = () => [
    personality({ expressive: 75, warm: 50, premium: 75 }),
    lineupEntry(STAND_IN_LINEUP),
  ];
  const factsRow20 = {
    personality: { playful: 50, structured: 50, expressive: 75, warm: 50, premium: 75 },
    industry: null,
    audiences: [],
    avoid: [],
  };
  // An outcome with the three members the checks read, for a check run on its own.
  const outcomeOf = (
    lineup: Lineup | null,
    neutral: "cool" | "near" | "warm" | null = null,
    canvas: "soft" | "bright" | null = null,
  ) => ({
    audit: lineup === null ? null : auditLineup(lineup),
    neutral: neutral === null ? null : { value: neutral, rule: "color.neutral.test" },
    canvas: canvas === null ? null : { value: canvas, rule: "color.canvas.test" },
  });
  const checkOf = <Id extends OwnCheck["id"]>(
    checks: OwnCheck[] | undefined,
    id: Id,
    mode?: "light" | "dark",
  ) =>
    checks?.find(
      (check): check is Extract<OwnCheck, { id: Id }> =>
        check.id === id && (mode === undefined || ("mode" in check && check.mode === mode)),
    );
  const HOSTILE = [
    "7A22C7",
    "#FFF",
    "#7A22C7FF",
    "#7A22C7;background:url(x)",
    "red",
    "url(javascript:alert(1))",
    "#7A22C7\n",
    " #7A22C7",
    "#7a22c7",
    "7938759",
    "",
    "#".padEnd(10_000, "A"),
  ];

  it("the owner's colour is checked and replaces nothing", () => {
    const withOwn = colorFor([...ROW_20(), ownEntry("#7A22C7")]);
    const without = colorFor(ROW_20());
    expect(without.own).toBeNull();
    expect(withOwn.own).toEqual({
      hex: "#7A22C7",
      family: "violet",
      label: "own",
      culture: [],
      checks: [
        { id: "crowd", result: "fail", family: "violet", entries: 3 },
        { id: "feedback", result: "pass", family: "violet" },
        { id: "text", result: "pass", ink: "light", inkHex: "#FFFFFF", ratio: 7.289, floor: 4.5 },
        {
          id: "page",
          mode: "light",
          result: "pass",
          canvasHex: "#F4F4F0",
          ratio: 6.611,
          floor: 3,
        },
        {
          id: "page",
          mode: "dark",
          result: "fail",
          canvasHex: "#16151D",
          ratio: 2.486,
          floor: 3,
        },
      ],
    });
    // The rules' palette is the one built with no own colour, fingerprint included.
    expect({ ...withOwn, own: null }).toEqual(without);
    const palette = buildColorPalette({ facts: factsRow20, lineup: STAND_IN_LINEUP });
    expect(withOwn.fingerprint).toBe(palette.fingerprint);
    expect(without.fingerprint).toBe(palette.fingerprint);
    expect(withOwn.roles).toEqual(palette.roles);
    expect(withOwn.checks).toEqual(palette.checks);
  });

  it("colorOf gives the palette facts and lineup only", () => {
    const calls = vi.mocked(buildColorPalette).mock;
    calls.calls.length = 0;
    colorFor([...ROW_20(), ownEntry("#7A22C7")]);
    expect(calls.calls).toHaveLength(1);
    const argument = calls.calls[0]?.[0];
    expect(Object.keys(argument ?? {}).sort()).toEqual(["facts", "lineup"]);
    expect(Object.keys(argument?.facts ?? {}).sort()).toEqual([
      "audiences",
      "avoid",
      "industry",
      "personality",
    ]);
    // Neither the colour nor any text of it reaches the palette.
    expect(JSON.stringify(argument)).not.toContain("7A22C7");
  });

  it("ownColourOf never builds a palette", () => {
    const calls = vi.mocked(buildColorPalette).mock;
    const outcome = colorFor(ROW_20());
    calls.calls.length = 0;
    ownColourOf("#7A22C7", outcome);
    expect(calls.calls).toHaveLength(0);
  });

  it("the owner's colour checks its form before any ratio, and a ratio that is not a number fails", () => {
    const outcome = outcomeOf(STAND_IN_LINEUP, "near", "soft");
    for (const text of HOSTILE) expect(ownColourOf(text, outcome), text).toBeNull();
    // A value of another type is no colour either; it never reaches a ratio, and nothing throws.
    // An object that reads as a colour once turned to text is no colour either.
    const reads = { toString: () => "#7A22C7" };
    for (const value of [7938759, {}, null, undefined, reads]) {
      expect(ownColourOf(value as unknown as string, outcome)).toBeNull();
    }
    expect(meetsFloor(Number.NaN, 3)).toBe(false);
    expect(meetsFloor(Number.POSITIVE_INFINITY, 3)).toBe(false);
    expect(meetsFloor(3, 3)).toBe(true);
    expect(meetsFloor(2.999, 3)).toBe(false);
    expect(meetsFloor(3.001, 3)).toBe(true);
  });

  it("a ratio that is not a number fails the text check and the page checks, and keeps the colour", () => {
    const outcome = outcomeOf(STAND_IN_LINEUP, "near", "soft");
    // Text takes two ratios (both inks), then page takes one per mode.
    vi.mocked(contrastRatio)
      .mockReturnValueOnce(Number.NaN)
      .mockReturnValueOnce(Number.NaN)
      .mockReturnValueOnce(Number.NaN)
      .mockReturnValueOnce(Number.NaN);
    const own = ownColourOf("#7A22C7", outcome);
    expect(own?.hex).toBe("#7A22C7");
    expect(checkOf(own?.checks, "text")).toMatchObject({ result: "fail", ink: "dark" });
    expect(checkOf(own?.checks, "page", "light")).toMatchObject({ result: "fail" });
    expect(checkOf(own?.checks, "page", "dark")).toMatchObject({ result: "fail" });
  });

  it("keeps the colour when a check fails: a failed check never hides it", () => {
    // #111111 is as dark as the dark canvas, so it fails the page check in dark and stays shown.
    const own = ownColourOf("#111111", outcomeOf(STAND_IN_LINEUP, "near", "soft"));
    expect(own?.hex).toBe("#111111");
    expect(checkOf(own?.checks, "page", "dark")?.result).toBe("fail");
    expect(own?.checks).toHaveLength(5);
  });

  describe("the five checks of own-colour-checks-1, in order", () => {
    it("run crowd, feedback, text, page in light, page in dark", () => {
      const own = ownColourOf("#7A22C7", outcomeOf(STAND_IN_LINEUP, "near", "soft"));
      expect(own?.checks.map((c) => c.id)).toEqual(["crowd", "feedback", "text", "page", "page"]);
      expect(own?.checks.filter((c) => c.id === "page").map((c) => "mode" in c && c.mode)).toEqual([
        "light",
        "dark",
      ]);
    });

    it("the crowd check passes when E1 would: fewer than two entries in the colour's family", () => {
      const violet = (n: number): Lineup => [
        ...Array.from({ length: n }, (_, i) => ({ name: `v${i}`, hex: "#7A22C7" })),
        { name: "ink-a", hex: "#111111" },
      ];
      const crowd = (n: number) =>
        checkOf(ownColourOf("#7A22C7", outcomeOf(violet(n)))?.checks, "crowd");
      expect(crowd(0)).toEqual({ id: "crowd", result: "pass", family: "violet", entries: 0 });
      expect(crowd(1)).toEqual({ id: "crowd", result: "pass", family: "violet", entries: 1 });
      expect(crowd(2)).toEqual({ id: "crowd", result: "fail", family: "violet", entries: 2 });
      expect(crowd(3)).toEqual({ id: "crowd", result: "fail", family: "violet", entries: 3 });
      // Only entries of the colour's own family count: ink holds one here.
      expect(checkOf(ownColourOf("#111111", outcomeOf(violet(3)))?.checks, "crowd")).toEqual({
        id: "crowd",
        result: "pass",
        family: "ink",
        entries: 1,
      });
    });

    it("the crowd check is not run with no lineup, and says why", () => {
      expect(checkOf(ownColourOf("#7A22C7", outcomeOf(null))?.checks, "crowd")).toEqual({
        id: "crowd",
        result: "not-run",
        why: "noLineup",
      });
    });

    it("the feedback check fails for red, orange, yellow, green and blue and passes for every other family", () => {
      const FAILS = {
        red: "#FF0000",
        orange: "#FF8000",
        yellow: "#FFFF00",
        green: "#00FF00",
        blue: "#0066FF",
      } as const;
      const PASSES = {
        lime: "#C6F432",
        teal: "#00C8A0",
        cyan: "#00C8E0",
        violet: "#7A22C7",
        magenta: "#D020B0",
        ink: "#111111",
        paper: "#F5F5F5",
      } as const;
      for (const [family, hex] of Object.entries(FAILS)) {
        const own = ownColourOf(hex, outcomeOf(null));
        expect(own?.family, hex).toBe(family);
        expect(checkOf(own?.checks, "feedback"), family).toEqual({
          id: "feedback",
          result: "fail",
          family,
        });
      }
      for (const [family, hex] of Object.entries(PASSES)) {
        const own = ownColourOf(hex, outcomeOf(null));
        expect(own?.family, hex).toBe(family);
        expect(checkOf(own?.checks, "feedback"), family).toEqual({
          id: "feedback",
          result: "pass",
          family,
        });
      }
    });

    it("the text check takes the better of the two inks, the dark one on a tie", () => {
      const text = (hex: string) => checkOf(ownColourOf(hex, outcomeOf(null))?.checks, "text");
      const digits = (hex: string) => hex.slice(1);
      // White is the better ink on a dark colour, near-black on a light one.
      expect(text("#7A22C7")).toMatchObject({ ink: "light", inkHex: "#FFFFFF", ratio: 7.289 });
      expect(text("#F4F4F0")).toMatchObject({ ink: "dark", inkHex: "#16151D" });
      // #008988 sits where both inks give 4.256: the tie keeps the near-black ink.
      expect(contrastRatio(digits("#008988"), "FFFFFF")).toBe(4.256);
      expect(contrastRatio(digits("#008988"), "16151D")).toBe(4.256);
      expect(text("#008988")).toEqual({
        id: "text",
        result: "fail",
        ink: "dark",
        inkHex: "#16151D",
        ratio: 4.256,
        floor: 4.5,
      });
    });

    it("the text check passes at its floor of 4.5 and fails under it, for either ink", () => {
      const floor = PALETTE_PAIRS.find((p) => p.fg === "brand.ink" && p.bg === "brand.signature");
      expect(floor?.floor).toBe(4.5);
      const text = (hex: string) => checkOf(ownColourOf(hex, outcomeOf(null))?.checks, "text");
      // #006FFB gives white exactly 4.5; #007DF2 gives the near-black ink exactly 4.5.
      expect(contrastRatio("006FFB", "FFFFFF")).toBe(4.5);
      expect(text("#006FFB")).toMatchObject({ ink: "light", ratio: 4.5, result: "pass" });
      expect(contrastRatio("007DF2", "16151D")).toBe(4.5);
      expect(text("#007DF2")).toMatchObject({ ink: "dark", ratio: 4.5, result: "pass" });
      expect(text("#008988")).toMatchObject({ result: "fail" });
    });

    it("the page check passes at its floor of 3 on each canvas and fails under it", () => {
      const floor = PALETTE_PAIRS.find(
        (p) => p.fg === "brand.dot-small" && p.bg === "surface.canvas",
      );
      expect(floor?.floor).toBe(3);
      const outcome = outcomeOf(null, "near", "soft");
      // #008FFD gives the near light canvas exactly 3; #004CFF gives the near dark canvas exactly 3.
      expect(contrastRatio("008FFD", "F4F4F0")).toBe(3);
      expect(contrastRatio("004CFF", "16151D")).toBe(3);
      const light = ownColourOf("#008FFD", outcome)?.checks;
      expect(checkOf(light, "page", "light")).toMatchObject({ ratio: 3, result: "pass" });
      expect(checkOf(light, "page", "dark")).toMatchObject({ result: "pass" });
      const dark = ownColourOf("#004CFF", outcome)?.checks;
      expect(checkOf(dark, "page", "dark")).toMatchObject({ ratio: 3, result: "pass" });
      expect(checkOf(dark, "page", "light")).toMatchObject({ result: "pass" });
      // One step under on each side.
      expect(contrastRatio("00A0FF", "F4F4F0")).toBeLessThan(3);
      expect(checkOf(ownColourOf("#00A0FF", outcome)?.checks, "page", "light")).toMatchObject({
        result: "fail",
      });
      expect(contrastRatio("003CFF", "16151D")).toBeLessThan(3);
      expect(checkOf(ownColourOf("#003CFF", outcome)?.checks, "page", "dark")).toMatchObject({
        result: "fail",
      });
    });

    it("the page check reads the curated canvas of the two decisions, the bright light value included", () => {
      const own = (neutral: "cool" | "near" | "warm", canvas: "soft" | "bright") =>
        ownColourOf("#7A22C7", outcomeOf(null, neutral, canvas))?.checks;
      expect(checkOf(own("near", "soft"), "page", "light")).toMatchObject({ canvasHex: "#F4F4F0" });
      expect(checkOf(own("near", "bright"), "page", "light")).toMatchObject({
        canvasHex: "#FFFFFF",
      });
      expect(checkOf(own("near", "bright"), "page", "dark")).toMatchObject({
        canvasHex: "#16151D",
      });
      expect(checkOf(own("cool", "soft"), "page", "dark")).toMatchObject({ canvasHex: "#111827" });
      expect(checkOf(own("warm", "soft"), "page", "light")).toMatchObject({ canvasHex: "#F6F3EE" });
      for (const neutral of ["cool", "near", "warm"] as const) {
        for (const canvas of ["soft", "bright"] as const) {
          const canvasSet = surfaceCanvasOf(neutral, canvas);
          const checks = own(neutral, canvas);
          expect(checkOf(checks, "page", "light")).toMatchObject({ canvasHex: canvasSet.light });
          expect(checkOf(checks, "page", "dark")).toMatchObject({ canvasHex: canvasSet.dark });
        }
      }
    });

    it("the page check is not run while the neutral or the canvas decision is open, in both modes", () => {
      for (const outcome of [
        outcomeOf(null, null, null),
        outcomeOf(null, "near", null),
        outcomeOf(null, null, "soft"),
      ]) {
        const checks = ownColourOf("#7A22C7", outcome)?.checks;
        expect(checkOf(checks, "page", "light")).toEqual({
          id: "page",
          mode: "light",
          result: "not-run",
          why: "noCanvas",
        });
        expect(checkOf(checks, "page", "dark")).toEqual({
          id: "page",
          mode: "dark",
          result: "not-run",
          why: "noCanvas",
        });
      }
    });

    it("the page check runs in the gated state too: both decisions are made, no role shows", () => {
      const factsGated = {
        ...factsRow20,
      };
      const swatches = structuredClone(COLOR_SWATCHES) as unknown as Record<
        string,
        Record<string, Record<string, Record<"light" | "dark", string>>>
      >;
      const cell = swatches.neutral?.near?.["text.secondary"];
      if (cell === undefined) throw new Error("no cell");
      cell.light = "#9A99A3";
      const gated = colorOutcome(
        buildColorPalette({
          facts: factsGated,
          lineup: STAND_IN_LINEUP,
          swatches: swatches as unknown as Swatches,
        }),
        { expressive: 75, warm: 50, premium: 75 },
      );
      expect(gated.gated).toBe(true);
      expect(gated.roles).toEqual({});
      const own = ownColourOf("#7A22C7", gated);
      expect(checkOf(own?.checks, "page", "light")).toMatchObject({
        result: "pass",
        canvasHex: "#F4F4F0",
        ratio: 6.611,
      });
      expect(checkOf(own?.checks, "page", "dark")).toMatchObject({
        result: "fail",
        canvasHex: "#16151D",
        ratio: 2.486,
      });
    });

    it("the colour's own culture flags come from cultureFlagsOf, in its order", () => {
      const own = ownColourOf("#785A00", outcomeOf(null));
      expect(own?.culture).toEqual(["culture.yellow", "culture.political"]);
      expect(ownColourOf("#FF8A8A", outcomeOf(null))?.culture).toEqual(["culture.political"]);
      expect(ownColourOf("#7A22C7", outcomeOf(null))?.culture).toEqual([]);
    });
  });

  it("the closed lists hold their members in order", () => {
    expect([...OWN_CHECK_IDS]).toEqual(["crowd", "feedback", "text", "page"]);
    expect([...OWN_NOT_RUN]).toEqual(["noLineup", "noCanvas"]);
    expect(Object.isFrozen(OWN_CHECK_IDS)).toBe(true);
    expect(Object.isFrozen(OWN_NOT_RUN)).toBe(true);
    expect(Object.isFrozen(OWN_INKS)).toBe(true);
    // Every check an outcome can hold, run or not, names a member of each list (C4).
    const outcomes = [
      outcomeOf(null),
      outcomeOf(STAND_IN_LINEUP, "near", "soft"),
      outcomeOf(null, "near", null),
    ];
    for (const outcome of outcomes) {
      for (const check of ownColourOf("#7A22C7", outcome)?.checks ?? []) {
        expect(OWN_CHECK_IDS).toContain(check.id);
        if (check.result === "not-run") expect(OWN_NOT_RUN).toContain(check.why);
      }
    }
  });

  it("the text check's two inks are the curated sets' brand.ink values", () => {
    const inks = new Set<string>();
    for (const set of Object.values(COLOR_SWATCHES.signature)) {
      inks.add(set["brand.ink"].light);
      inks.add(set["brand.ink"].dark);
    }
    expect([...inks].sort()).toEqual([OWN_INKS.dark, OWN_INKS.light].sort());
    expect(OWN_INKS).toEqual({ light: "#FFFFFF", dark: "#16151D" });
  });

  it("colorOutcome carries the palette's fingerprint, no own colour, and the signature's cautions", () => {
    const real = buildColorPalette({
      facts: factsRow20,
      lineup: STAND_IN_LINEUP,
    });
    const outcome = colorOutcome(real, { expressive: 75, warm: 50, premium: 75 });
    expect(outcome.fingerprint).toBe(real.fingerprint);
    expect(outcome.own).toBeNull();
    expect(outcome.signatureCulture).toEqual([]);
    // The light value of brand.signature is judged; the dark value is not.
    const role = real.roles["brand.signature"];
    if (role === undefined) throw new Error("no signature role");
    const forcedRoles = (light: string, dark: string) =>
      colorOutcome(
        { ...real, roles: { ...real.roles, "brand.signature": { ...role, light, dark } } },
        null,
      );
    expect(forcedRoles("#785A00", "#7A22C7").signatureCulture).toEqual([
      "culture.yellow",
      "culture.political",
    ]);
    expect(forcedRoles("#FF8A8A", "#7A22C7").signatureCulture).toEqual(["culture.political"]);
    expect(forcedRoles("#7A22C7", "#785A00").signatureCulture).toEqual([]);
    // No value shows: no caution. A gated or not decided result carries no role.
    expect(colorOutcome({ ...real, roles: {} }, null).signatureCulture).toEqual([]);
  });
});

describe("the owner's colour field", () => {
  it("gives the request for a colour in either case, the text trimmed, the colour upper case", () => {
    const request = { node: "color", kind: "own", payload: { hex: "#7A22C7" } };
    expect(checkOwnHex("#7a22c7", PID)).toEqual({ ok: true, request });
    expect(checkOwnHex("#7A22C7", PID)).toEqual({ ok: true, request });
    expect(checkOwnHex("  #7a22c7\n", PID)).toEqual({ ok: true, request });
  });

  it("answers hexInvalid for every other text, with no value in the answer", () => {
    for (const text of [
      "",
      "   ",
      "7A22C7",
      "#FFF",
      "#7A22C7FF",
      "#7A22C7;background:url(x)",
      "red",
      "url(javascript:alert(1))",
      "#7A22\nC7",
      "#GGGGGG",
      "#".padEnd(10_000, "A"),
    ]) {
      const result = checkOwnHex(text, PID);
      expect(result, text).toEqual({ ok: false, problem: "hexInvalid" });
      expect(JSON.stringify(result)).not.toContain(text.trim() || "\u0000");
    }
  });

  it("throws on a project id that is no UUID: a bug of the caller, not a problem of the person", () => {
    expect(() => checkOwnHex("#7A22C7", "not-a-uuid")).toThrow();
    expect(() => checkOwnHex("not a colour", "not-a-uuid")).toThrow();
  });
});

// ORV-321 (ADR 0023, tech notes sections 4.2, 6 and 10): a lineup saved again. The service hands the
// engine the newest lineup row only, so these tests give it the rows a read can return: the seven,
// then the five at a later time. `newestByNode` picks the later one, as the service's read would.
describe("a lineup saved again", () => {
  const LATER = "2026-12-02T05:00:00.000Z";
  const lineupAt = (id: string, lineup: Lineup, createdAt: string) =>
    storedEntrySchema.parse({
      id,
      node: "competitive-frame",
      kind: "lineup",
      payload: { lineup },
      createdAt,
    });
  const ownEntry = (hex: string) =>
    storedEntrySchema.parse({
      id: "o1",
      node: "color",
      kind: "own",
      payload: { hex },
      createdAt: at,
    });
  const FIVE: Lineup = STAND_IN_LINEUP.filter(
    (row) => row.name !== "stand-in-b" && row.name !== "stand-in-c",
  );
  const NEWEST = "intake-b";
  const agreed: StoredChoice = {
    id: "c",
    intakeId: NEWEST,
    createdAt: at,
    kind: "written",
    statement: "x",
    draftId: null,
    option: null,
  };
  const viewOf = (entries: StoredEntry[], choice: StoredChoice | null = agreed): SavedBusiness => ({
    project: { id: "p1", name: "p", createdAt: at },
    intake: storedIntakeSchema.parse({ version: "intake-1", idea: "i", value: "v" }),
    positioning: { intakeId: NEWEST, choice },
    foundation: entries,
  });
  const colorNodeOf = (saved: SavedBusiness) => {
    const node = toBusinessView(saved).foundation.find((n) => n.id === "color");
    if (node?.id !== "color") throw new Error("the node color");
    return node;
  };
  const ROW_20 = () => personality({ expressive: 75, warm: 50, premium: 75 });
  const factsOf = (axes: Record<string, number>) => ({
    personality: axes,
    industry: null,
    audiences: [],
    avoid: [],
  });

  describe("sameLineup", () => {
    const stored = STAND_IN_LINEUP;
    it("is true for the same entries in the same order, by value", () => {
      expect(sameLineup(structuredClone(stored), stored)).toBe(true);
      expect(sameLineup([{ name: "a", hex: "#5B3FD9" }], [{ name: "a", hex: "#5B3FD9" }])).toBe(
        true,
      );
    });

    it("is false for another order", () => {
      expect(sameLineup([...stored].reverse(), stored)).toBe(false);
      const swapped = [...stored];
      [swapped[0], swapped[1]] = [stored[1] as LineupRow, stored[0] as LineupRow];
      expect(sameLineup(swapped, stored)).toBe(false);
    });

    it("is false for one entry fewer, and for one entry more", () => {
      expect(sameLineup(stored.slice(0, -1), stored)).toBe(false);
      expect(sameLineup([...stored, { name: "more", hex: "#123456" }], stored)).toBe(false);
    });

    it("is false for a name that differs only in case: the change is a change", () => {
      const next = stored.map((row, i) =>
        i === 2 ? { ...row, name: row.name.toUpperCase() } : row,
      );
      expect(next[2]?.name).not.toBe(stored[2]?.name);
      expect(sameLineup(next, stored)).toBe(false);
    });

    it("is false for one colour that differs, with every name equal", () => {
      const next = stored.map((row, i) => (i === 4 ? { ...row, hex: "#0B0B0B" } : row));
      expect(sameLineup(next, stored)).toBe(false);
    });

    it("is false with no stored lineup", () => {
      expect(sameLineup(stored, null)).toBe(false);
      expect(sameLineup([], null)).toBe(false);
    });
  });

  // Row 40, W9: the seven, then the five at a later `createdAt`.
  it("a changed lineup is the one the rules read", () => {
    const entries = [
      ROW_20(),
      lineupAt("l-old", STAND_IN_LINEUP, at),
      ownEntry("#7A22C7"),
      lineupAt("l-new", FIVE, LATER),
    ];
    const node = colorNodeOf(viewOf(entries));
    const alone = colorFor([ROW_20(), lineupAt("l-new", FIVE, LATER), ownEntry("#7A22C7")]);
    // The view's lineup and crowded families come from the five.
    expect(node.lineup).toEqual(FIVE);
    expect(node.crowded).toEqual(["ink", "orange"]);
    expect(node.lineupThin).toBeNull();
    // The outcome equals the one built from the five alone, and from nothing of the seven.
    const outcome = colorFor(entries);
    expect(outcome).toEqual(alone);
    const palette = buildColorPalette({
      facts: factsOf({ playful: 50, structured: 50, expressive: 75, warm: 50, premium: 75 }),
      lineup: FIVE,
    });
    expect(outcome.fingerprint).toBe(palette.fingerprint);
    expect(outcome.roles).toEqual(palette.roles);
    expect(outcome.checks).toEqual(palette.checks);
    expect(outcome.audit?.crowded).toEqual(["ink", "orange"]);
    // The own colour is unchanged, and its crowd check now passes with one entry in violet.
    expect(outcome.own?.hex).toBe("#7A22C7");
    expect(outcome.own?.checks.find((check) => check.id === "crowd")).toEqual({
      id: "crowd",
      result: "pass",
      family: "violet",
      entries: 1,
    });
    // No name or hex of the two entries the change dropped is anywhere in the node.
    const text = JSON.stringify(node);
    for (const gone of ["stand-in-b", "stand-in-c", "#6E4AE8", "#7B5CF0"]) {
      expect(text, gone).not.toContain(gone);
    }
    // Before the change the seven stand: the same project reads violet as crowded.
    const before = colorNodeOf(
      viewOf([ROW_20(), lineupAt("l-old", STAND_IN_LINEUP, at), ownEntry("#7A22C7")]),
    );
    expect(before.crowded).toEqual(["ink", "orange", "violet"]);
  });

  // Row 41, W9: the seven, then the nine with two lime values added last.
  it("the signature follows a changed lineup", () => {
    const NINE: Lineup = [
      ...STAND_IN_LINEUP,
      { name: "lime-a", hex: "#84CC16" },
      { name: "lime-b", hex: "#A3E635" },
    ];
    const before = colorNodeOf(viewOf([personality(4), lineupAt("l-old", STAND_IN_LINEUP, at)]));
    expect(before.decisions?.signature).toMatchObject({ value: "lime", because: "signature" });
    const entries = [
      personality(4),
      lineupAt("l-old", STAND_IN_LINEUP, at),
      lineupAt("l-new", NINE, LATER),
    ];
    const node = colorNodeOf(viewOf(entries));
    const palette = buildColorPalette({
      facts: factsOf({ playful: 75, expressive: 75, structured: 75, warm: 75, premium: 75 }),
      lineup: NINE,
    });
    expect(node.lineup).toEqual(NINE);
    expect(node.crowded).toEqual(["ink", "lime", "orange", "violet"]);
    expect(node.decisions?.signature).toEqual({
      value: "cyan",
      rule: "color.signature.cyan-warm-fallback",
      because: "fallback",
      preferred: "lime",
    });
    const outcome = colorFor(entries);
    expect(outcome.fingerprint).toBe(palette.fingerprint);
    expect(outcome.roles).toEqual(palette.roles);
    expect(outcome.checks).toEqual(palette.checks);
    expect(outcome.checks.find((check) => check.id === "E1")?.result).toBe("pass");
  });

  // Row 45's engine half: the later row wins whatever the order the rows arrive in.
  it("reads the newest of two lineup rows, in either order of arrival", () => {
    const old = lineupAt("l-old", STAND_IN_LINEUP, at);
    const fresh = lineupAt("l-new", FIVE, LATER);
    for (const entries of [
      [old, fresh],
      [fresh, old],
    ]) {
      expect(colorNodeOf(viewOf([personality(4), ...entries])).lineup).toEqual(FIVE);
    }
  });

  // Row 38 (engine half), F11: the controls read the entries' rule and the stored lineup only,
  // never the rules' result. The three fixtures built as row 15's is patch the palette's result.
  describe("the lineup can be changed wherever one is stored", () => {
    const real = async () =>
      (await vi.importActual<typeof import("../color-palette")>("../color-palette"))
        .buildColorPalette;
    const withPalette = async <T>(
      patch: (result: ColorPaletteResult) => ColorPaletteResult,
      run: () => T,
    ): Promise<T> => {
      const actual = await real();
      vi.mocked(buildColorPalette).mockImplementation((input) => patch(actual(input)));
      try {
        return run();
      } finally {
        vi.mocked(buildColorPalette).mockImplementation(actual);
      }
    };
    const controlsOf = (saved: SavedBusiness) => colorNodeOf(saved).controls;
    const holdsChange = (controls: readonly string[]) => [
      controls.includes("change"),
      controls.includes("give"),
    ];

    it("holds change and not give for a decided, a thin, a both-crowded, a skipped, and a waiting view", () => {
      for (const [label, saved] of [
        ["decided", viewOf([personality(4), lineupAt("l", STAND_IN_LINEUP, at)])],
        ["thin lineup", viewOf([personality(4), lineupAt("l", STAND_IN_LINEUP.slice(0, 2), at)])],
        ["both crowded", viewOf([personality(4), lineupAt("l", EVERY_CANDIDATE_CROWDED, at)])],
        ["personality skipped", viewOf([skippedPersonality(), lineupAt("l", STAND_IN_LINEUP, at)])],
        ["positioning not agreed", viewOf([lineupAt("l", STAND_IN_LINEUP, at)], null)],
        [
          "a decided view with an own colour",
          viewOf([personality(4), lineupAt("l", STAND_IN_LINEUP, at), ownEntry("#7A22C7")]),
        ],
      ] as const) {
        expect(holdsChange(controlsOf(saved)), label).toEqual([true, false]);
      }
    });

    it("holds change and not give in the three views built from a patched rule result", async () => {
      const saved = viewOf([personality(4), lineupAt("l", STAND_IN_LINEUP, at)]);
      const results: Array<
        [
          string,
          (r: ColorPaletteResult) => ColorPaletteResult,
          (n: ReturnType<typeof colorNodeOf>) => void,
        ]
      > = [
        [
          "gated",
          (r) => ({ ...r, failedChecks: ["E7"], roles: {} }),
          (n) => expect(n.gated).toBe(true),
        ],
        [
          "partly, the canvas decision open",
          (r) => ({
            ...r,
            evaluation: {
              ...r.evaluation,
              decisions: Object.fromEntries(
                Object.entries(r.evaluation.decisions).filter(([key]) => key !== "canvas"),
              ),
            },
          }),
          (n) => expect(n.state).toBe("partly"),
        ],
        [
          "not decided",
          (r) => ({ ...r, status: "conflicted", failedChecks: [] }),
          (n) => expect(n.notDecided).toBe(true),
        ],
      ];
      for (const [label, patch, proves] of results) {
        const node = await withPalette(patch, () => colorNodeOf(saved));
        proves(node);
        expect(holdsChange(node.controls), label).toEqual([true, false]);
        // The give and change control is the one of the unpatched view of the same entries: the
        // rules' result decides none (`giveOwn` alone reads the decisions made, by its own rule).
        const lineupControl = (controls: readonly string[]) =>
          controls.filter((control) => control !== "giveOwn");
        expect(lineupControl(node.controls), label).toEqual(lineupControl(controlsOf(saved)));
      }
    });

    it("holds give and not change with no lineup stored", () => {
      for (const [label, saved] of [
        ["no lineup, personality given", viewOf([personality(4)])],
        ["no lineup, personality skipped", viewOf([skippedPersonality()])],
        ["no entry", viewOf([])],
        ["positioning open", viewOf([], null)],
      ] as const) {
        expect(holdsChange(controlsOf(saved)), label).toEqual([false, true]);
      }
    });

    it("puts give or change first and giveOwn after it", () => {
      expect(controlsOf(viewOf([personality(4)]))).toEqual(["give", "giveOwn"]);
      expect(controlsOf(viewOf([personality(4), lineupAt("l", STAND_IN_LINEUP, at)]))).toEqual([
        "change",
        "giveOwn",
      ]);
      expect(
        controlsOf(
          viewOf([personality(4), lineupAt("l", STAND_IN_LINEUP, at), ownEntry("#7A22C7")]),
        ),
      ).toEqual(["change"]);
    });
  });
});

describe("typography", () => {
  const names = (faces: ReadonlyArray<{ family: string }>) => faces.map((f) => f.family).join("+");
  const line = (scripts: (typeof TYPOGRAPHY_SCRIPTS)[number]) => {
    const decided = typographyOf(scripts);
    if (decided === null) throw new Error("expected a decision");
    return `${scripts} reading=${names(decided.reading)} display=${names(decided.display)}`;
  };

  it("families per script: prints W7's line, Thai first, then Latin", () => {
    expect(TYPOGRAPHY_SCRIPTS.map(line).join(" | ")).toBe(
      "thai-latin reading=Sarabun+Inter display=Anuphan+Inter | thai reading=Sarabun display=Anuphan | latin reading=Inter display=Inter",
    );
  });

  it("holds the three answers in the order of the entry contract", () => {
    expect([...TYPOGRAPHY_SCRIPTS]).toEqual(["thai-latin", "thai", "latin"]);
  });

  it("gives no decision for no answer", () => {
    expect(typographyOf(null)).toBeNull();
  });

  it("the pairing is true for Thai and Latin together, and for no other answer", () => {
    expect(typographyOf("thai-latin")?.pairing).toBe(true);
    expect(typographyOf("thai")?.pairing).toBe(false);
    expect(typographyOf("latin")?.pairing).toBe(false);
  });

  it("the reason of a role is on the Thai family only, never on Inter", () => {
    const both = typographyOf("thai-latin");
    expect(both?.reading.map((f) => [f.id, f.because])).toEqual([
      ["sarabun", "reading"],
      ["inter", null],
    ]);
    expect(both?.display.map((f) => [f.id, f.because])).toEqual([
      ["anuphan", "display"],
      ["inter", null],
    ]);
    expect(typographyOf("thai")?.reading.map((f) => f.because)).toEqual(["reading"]);
    expect(typographyOf("thai")?.display.map((f) => f.because)).toEqual(["display"]);
    expect(typographyOf("latin")?.reading.map((f) => f.because)).toEqual([null]);
    expect(typographyOf("latin")?.display.map((f) => f.because)).toEqual([null]);
  });

  it("each face carries its id, family, style key and licence name as data", () => {
    const decided = typographyOf("thai-latin");
    expect(decided?.reading).toEqual([
      {
        id: "sarabun",
        family: "Sarabun",
        style: "looped",
        licence: "SIL Open Font License 1.1",
        because: "reading",
      },
      {
        id: "inter",
        family: "Inter",
        style: "latinSans",
        licence: "SIL Open Font License 1.1",
        because: null,
      },
    ]);
    expect(decided?.display[0]).toMatchObject({ id: "anuphan", style: "loopless" });
  });

  it("is the same answer every time: no axis is read, so the personality changes nothing", () => {
    expect(typographyOf("thai-latin")).toEqual(typographyOf("thai-latin"));
    const newest = (entries: StoredEntry[]) => expressionOf(newestByNode(entries)).typography;
    expect(newest([typographyEntry("thai"), personality(1)])).toEqual(
      newest([typographyEntry("thai"), personality(5)]),
    );
    expect(newest([typographyEntry("thai"), skippedPersonality()])).toEqual(typographyOf("thai"));
  });
});

// T26, row 22. The licence files are read with node:fs from the repo root.
describe("typography families carry a recorded licence", () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");

  it("lists exactly sarabun, anuphan and inter, in that order", () => {
    expect(TYPOGRAPHY_FAMILIES.map((f) => f.id)).toEqual(["sarabun", "anuphan", "inter"]);
  });

  it("each has the licence OFL-1.1, a script, a style, a role and a licence file that exists", () => {
    for (const family of TYPOGRAPHY_FAMILIES) {
      expect(family.licence, family.id).toBe("OFL-1.1");
      expect(family.licenceName, family.id).toBe("SIL Open Font License 1.1");
      expect(["thai", "latin"], family.id).toContain(family.script);
      expect(["looped", "loopless", "latinSans"], family.id).toContain(family.style);
      expect(family.roles.length, family.id).toBeGreaterThan(0);
      const file = resolve(root, family.licenceFile);
      expect(existsSync(file), `${family.id}: ${family.licenceFile}`).toBe(true);
      expect(readFileSync(file, "utf8"), family.id).toMatch(/SIL OPEN FONT LICENSE/i);
    }
  });

  it("each licence file is the one beside the fonts, named for its family", () => {
    for (const family of TYPOGRAPHY_FAMILIES) {
      expect(family.licenceFile).toBe(
        `packages/design-system/src/tokens/fonts/LICENSE-${family.id}.txt`,
      );
    }
  });

  it("names no id of the suggestion candidates other than sarabun and anuphan", () => {
    const candidates = new Set(SUGGESTION_CANDIDATES.map((c) => c.id));
    const shared = TYPOGRAPHY_FAMILIES.map((f) => f.id as string).filter((id) =>
      candidates.has(id),
    );
    expect(shared).toEqual(["sarabun", "anuphan"]);
    const candidateNames = new Set(
      SUGGESTION_CANDIDATES.filter((c) => c.id !== "sarabun" && c.id !== "anuphan").map((c) =>
        c.name.toLowerCase(),
      ),
    );
    for (const family of TYPOGRAPHY_FAMILIES) {
      expect(candidateNames.has(family.family.toLowerCase()), family.family).toBe(false);
    }
  });

  it("the module imports nothing from suggest.ts, and no other candidate id is in its source", () => {
    expect(suggestImports(expressionSource)).toEqual([]);
    const others = SUGGESTION_CANDIDATES.map((c) => c.id).filter(
      (id) => id !== "sarabun" && id !== "anuphan",
    );
    const code = expressionSource.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    for (const id of others) expect(code, id).not.toContain(`"${id}"`);
  });
});

const nameEntry = (name: string) =>
  storedEntrySchema.parse({
    id: "n1",
    node: "name",
    kind: "given",
    payload: { name },
    createdAt: at,
  });
const logoTypeEntry = (appIcon: boolean) =>
  storedEntrySchema.parse({
    id: "g1",
    node: "logo-type",
    kind: "answered",
    payload: { appIcon },
    createdAt: at,
  });

// T34, row 28, W5: what counts as a long name (`name-length-1`).
describe("name length", () => {
  const W5: Array<[string, string, number, "short" | "long"]> = [
    ["ORIVILO", "ORIVILO", 7, "short"],
    ["Smithsonian", "Smithsonian", 11, "short"],
    ["Chase Manhattan Bank", "Chase Manhattan Bank", 18, "long"],
    ["ชื่อแบรนด์", "ชื่อแบรนด์", 7, "short"],
    ["ก*12", "ก".repeat(12), 12, "short"],
    ["ก*13", "ก".repeat(13), 13, "long"],
  ];
  const verdict = (name: string) => (isLongName(name) ? "long" : "short");

  it("prints W5's line: the counts and the verdicts", () => {
    expect(
      W5.map(([label, name]) => `${label}|${nameLength(name)}|${verdict(name)}`).join(" ; "),
    ).toBe(
      "ORIVILO|7|short ; Smithsonian|11|short ; Chase Manhattan Bank|18|long ; ชื่อแบรนด์|7|short ; ก*12|12|short ; ก*13|13|long",
    );
  });

  it.each(W5)("%s: its count and verdict", (_label, name, length, expected) => {
    expect(nameLength(name)).toBe(length);
    expect(verdict(name)).toBe(expected);
  });

  it("holds the bound at 12: twelve is short and thirteen is long", () => {
    expect(LONG_NAME_OVER).toBe(12);
    expect(isLongName("a".repeat(LONG_NAME_OVER))).toBe(false);
    expect(isLongName("a".repeat(LONG_NAME_OVER + 1))).toBe(true);
  });

  it("drops every white space character before it counts", () => {
    // A space, a tab, a line feed, a no-break space, an em space, an ideographic space and U+2028.
    expect(nameLength("a b\tc\nd e f　g h")).toBe(8);
    expect(nameLength("   ")).toBe(0);
    expect(nameLength("")).toBe(0);
    // Twelve letters among many spaces are short; thirteen are long however few the spaces.
    expect(isLongName("a ".repeat(12))).toBe(false);
    expect(isLongName("a ".repeat(13))).toBe(true);
  });

  it("counts a grapheme cluster once: a Thai consonant with its vowel and tone marks", () => {
    expect(nameLength("ที่")).toBe(1);
    expect(nameLength("น้ำ")).toBe(1);
    expect([..."ที่"].length).toBe(3);
    // Twelve such clusters are 36 UTF-16 units and still short; thirteen are long.
    expect(isLongName("ที่".repeat(12))).toBe(false);
    expect(isLongName("ที่".repeat(13))).toBe(true);
  });

  it("counts an emoji sequence, a flag and a combining accent once each", () => {
    const family = "\u{1F468}‍\u{1F469}‍\u{1F467}";
    expect(nameLength(family)).toBe(1);
    expect(nameLength("\u{1F1F9}\u{1F1ED}")).toBe(1);
    expect(nameLength("é")).toBe(1);
    expect(isLongName(family.repeat(12))).toBe(false);
    expect(isLongName(family.repeat(13))).toBe(true);
  });

  it("a name of 60 Thai characters with no spaces is long (row 36)", () => {
    expect(isLongName("ก".repeat(60))).toBe(true);
  });
});

// T34, row 28, W6: `logo-type-1`'s reasons, in order.
describe("logo type rule", () => {
  const SHORT = "ORIVILO";
  const LONG = "Chase Manhattan Bank";
  const line = (name: string | null, appIcon: boolean | null) => {
    const decided = logoTypeOf(name, appIcon);
    if (decided === null) return "open(logo-type.app-icon)";
    if (decided.type === "wordmark") return "wordmark";
    const words = {
      longName: "long-name",
      appIcon: "app-icon",
      book: "book",
      wordmark: "wordmark",
    } as const;
    return `symbol-plus-name(${decided.reasons.map((r) => words[r]).join(",")})`;
  };

  it("prints W6's line for the five cases", () => {
    expect(
      [
        line(SHORT, false),
        line(SHORT, true),
        line(LONG, null),
        line(LONG, true),
        line(SHORT, null),
      ].join(" "),
    ).toBe(
      "wordmark symbol-plus-name(app-icon) symbol-plus-name(long-name) symbol-plus-name(long-name,app-icon) open(logo-type.app-icon)",
    );
  });

  it("a short name and the answer no is a wordmark, for the one reason wordmark", () => {
    expect(logoTypeOf(SHORT, false)).toEqual({
      type: "wordmark",
      reasons: ["wordmark"],
      rule: "logo-type-1",
      name: SHORT,
      length: 7,
      max: 12,
    });
  });

  it("a short name and the answer yes is a symbol plus name, for the app icon", () => {
    expect(logoTypeOf(SHORT, true)).toEqual({
      type: "symbol-plus-name",
      reasons: ["appIcon"],
      rule: "logo-type-1",
      name: SHORT,
      length: 7,
      max: 12,
    });
  });

  it("a long name is a symbol plus name for its length, with no answer or with the answer no", () => {
    for (const answer of [null, false]) {
      expect(logoTypeOf(LONG, answer)).toEqual({
        type: "symbol-plus-name",
        reasons: ["longName"],
        rule: "logo-type-1",
        name: LONG,
        length: 18,
        max: 12,
      });
    }
  });

  it("a long name and the answer yes lists both reasons, the long name first", () => {
    expect(logoTypeOf(LONG, true)).toEqual({
      type: "symbol-plus-name",
      reasons: ["longName", "appIcon"],
      rule: "logo-type-1",
      name: LONG,
      length: 18,
      max: 12,
    });
  });

  it("the stand-in gives a symbol for the reason book, and a long name its own reason alone", () => {
    expect(logoTypeOf(SHORT, "book")).toMatchObject({
      type: "symbol-plus-name",
      reasons: ["book"],
    });
    expect(logoTypeOf(LONG, "book")).toMatchObject({
      type: "symbol-plus-name",
      reasons: ["longName"],
    });
    expect(logoTypeOf(null, "book")).toBeNull();
  });

  it("a short name with no answer is open: no decision", () => {
    expect(logoTypeOf(SHORT, null)).toBeNull();
  });

  it("no name is no decision, whatever the answer", () => {
    for (const answer of [null, true, false]) expect(logoTypeOf(null, answer)).toBeNull();
  });

  it("the name is quoted as stored and the length is the count of name-length-1", () => {
    const decided = logoTypeOf("ก".repeat(13), false);
    expect(decided?.name).toBe("ก".repeat(13));
    expect(decided?.length).toBe(13);
    expect(decided?.reasons).toEqual(["longName"]);
    // The bound itself: twelve is short.
    expect(logoTypeOf("ก".repeat(12), false)?.reasons).toEqual(["wordmark"]);
  });

  it("is the same decision every time and holds keys and values, no catalog text", () => {
    expect(logoTypeOf(LONG, true)).toEqual(logoTypeOf(LONG, true));
    expect(JSON.stringify(logoTypeOf(SHORT, true))).not.toMatch(/business\./);
  });
});

/**
 * The names of every module a source text imports, through each syntax form: a single-line import,
 * a multi-line import, a side-effect import, a dynamic `import()` and an `export ... from`.
 */
function importedModules(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const found: string[] = [];
  const forms = [
    /\b(?:import|export)\b[^;'"]*?\bfrom\s*["']([^"']+)["']/g, // single-line, multi-line, export from
    /\bimport\s*["']([^"']+)["']/g, // side-effect
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g, // dynamic
  ];
  for (const form of forms) for (const m of code.matchAll(form)) found.push(m[1] ?? "");
  return found;
}
const MODEL_MODULE = /(^|\/)(openrouter|llm-interpreter)(\.[cm]?[jt]s)?$/;
const SUGGEST_MODULE = /(^|\/)suggest(\.[cm]?[jt]s)?$/;
const modelImports = (source: string) =>
  importedModules(source).filter((m) => MODEL_MODULE.test(m));
const suggestImports = (source: string) =>
  importedModules(source).filter((m) => SUGGEST_MODULE.test(m));

// T8, row 16. Forms blocked: a single-line import, a multi-line import, a side-effect import, a
// dynamic import() and an export ... from, of openrouter, llm-interpreter and (for expression.ts) suggest.
describe("no model import", () => {
  const SAMPLES: Array<[string, string]> = [
    ["a single-line import", `import { AI_MODELS } from "../openrouter";`],
    ["a multi-line import", `import {\n  AI_MODELS,\n  type X,\n} from "../openrouter";`],
    ["a side-effect import", `import "../llm-interpreter";`],
    ["a dynamic import", `const m = await import("../openrouter");`],
    ["an export from", `export { AI_MODELS } from "../openrouter";`],
    ["an export star from", `export * from "../llm-interpreter";`],
    ["a type import", `import type { Complete } from "../llm-interpreter.ts";`],
  ];
  const SUGGEST_SAMPLES: Array<[string, string]> = [
    ["a single-line import", `import { SUGGESTION_CANDIDATES } from "../suggest";`],
    ["a multi-line import", `import {\n  SUGGESTION_CANDIDATES,\n} from "../suggest.ts";`],
    ["a side-effect import", `import "../suggest";`],
    ["a dynamic import", `const m = await import("../suggest");`],
    ["an export from", `export { SUGGESTION_CANDIDATES } from "../suggest";`],
  ];

  it.each(SAMPLES)("the model guard catches %s", (_name, source) => {
    expect(modelImports(source)).toHaveLength(1);
  });

  it.each(SUGGEST_SAMPLES)("the suggest guard catches %s", (_name, source) => {
    expect(suggestImports(source)).toHaveLength(1);
  });

  it("the guards let pass an import of another module and a comment that names one", () => {
    expect(modelImports(`import { z } from "zod";\nimport { A } from "./knowledge";`)).toEqual([]);
    expect(suggestImports(`import { A } from "../suggestions-of-others";`)).toEqual([]);
    expect(
      modelImports(
        `// import { AI_MODELS } from "../openrouter";\n/* import "../llm-interpreter"; */`,
      ),
    ).toEqual([]);
  });

  it("expression.ts, foundation.ts and foundation-marks.ts import neither openrouter nor llm-interpreter", () => {
    for (const source of [expressionSource, foundationSource, marksSource]) {
      expect(importedModules(source).length).toBeGreaterThan(0);
      expect(modelImports(source)).toEqual([]);
    }
  });

  it("expression.ts imports nothing from suggest.ts", () => {
    expect(suggestImports(expressionSource)).toEqual([]);
  });
});

// ORV-368 row 11: `colour-carry-1`, its four lines in order.
describe("the colour that goes on (colour-carry-1)", () => {
  const AXES_GIVEN = {
    playful: 75,
    expressive: 75,
    structured: 75,
    warm: 75,
    premium: 75,
  } as const;
  const PERSONAL = { node: "identity-frame", kind: "given", payload: { axes: AXES_GIVEN } };
  const OWN = { node: "color", kind: "own", payload: { hex: "#7A22C7" } };
  const lineupOf = (...hexes: string[]) => ({
    node: "competitive-frame",
    kind: "lineup",
    payload: { lineup: hexes.map((hex, at) => ({ name: `c${at}`, hex })) },
  });
  const carriedOf = (entries: Array<Record<string, unknown>>) =>
    colourCarryOf(
      colorOf(
        newestByNode(
          entries.map((e, at) =>
            storedEntrySchema.parse({ id: `e${at}`, createdAt: "2026-12-24T00:00:00.000Z", ...e }),
          ),
        ),
      ),
    );
  const [first, second] = colorCandidates(AXES_GIVEN) ?? ["lime", "cyan"];
  const swatch = (family: typeof first): string =>
    COLOR_SWATCHES.signature[family as "lime" | "cyan" | "magenta"]["brand.signature"]?.light ?? "";

  it("1: takes the person's own colour, and draws the picture in the rules' family", () => {
    expect(carriedOf([PERSONAL, OWN, lineupOf("#FF0000", "#FF1111", "#0000FF")])).toEqual({
      from: "own",
      family: "violet",
      hex: "#7A22C7",
      compared: true,
      picture: first,
    });
  });

  it("2: takes the signature the rules decided against the competitors' colours", () => {
    const carried = carriedOf([PERSONAL, lineupOf("#FF0000", "#FF1111", "#0000FF")]);
    expect(carried).toMatchObject({ from: "rules", family: first, compared: true, picture: first });
    expect(carried?.hex).toBe(swatch(first));
  });

  it("3: with no competitors' colours takes the first candidate, marked not compared", () => {
    expect(carriedOf([PERSONAL])).toEqual({
      from: "candidate",
      family: first,
      hex: swatch(first),
      compared: false,
      picture: first,
    });
  });

  it("4: gives none when both families are crowded, or with no personality", () => {
    const crowd = [first, first, second, second].map(swatch);
    expect(carriedOf([PERSONAL, lineupOf(...crowd)])).toBeNull();
    expect(carriedOf([])).toBeNull();
  });
});
