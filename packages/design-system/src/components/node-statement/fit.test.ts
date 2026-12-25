import { describe, expect, it } from "vitest";
import { statementFit } from "./fit";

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
