import { describe, expect, it } from "vitest";
import { mergeRuns, statementFit } from "./fit";

/** One Thai grapheme of three code units: a consonant, a vowel over it and a tone mark. */
const marked = "ที่";

describe("statementFit (ORV-380 design 6.2)", () => {
  it.each([
    [1, "short"],
    [24, "short"],
    [25, "mid"],
    [90, "mid"],
    [91, "long"],
    [300, "long"],
  ])("%i graphemes are %s, in Thai marks as in Latin", (count, fit) => {
    expect(statementFit("a".repeat(count))).toBe(fit);
    expect(statementFit(marked.repeat(count))).toBe(fit);
  });
});

describe("mergeRuns (ORV-380 design 15.10)", () => {
  const run = (start: number, end: number) => ({ start, end });

  it("joins two runs that share words, so none is printed twice", () => {
    expect(mergeRuns([run(8, 36), run(14, 58)])).toEqual([run(8, 58)]);
    expect(mergeRuns([run(8, 36), run(14, 20)])).toEqual([run(8, 36)]);
  });

  it("leaves runs that only touch or stand apart", () => {
    expect(mergeRuns([run(0, 4), run(4, 8), run(10, 12)])).toEqual([
      run(0, 4),
      run(4, 8),
      run(10, 12),
    ]);
  });
});
