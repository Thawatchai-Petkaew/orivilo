import { describe, expect, it } from "vitest";
import { thaiSpanOf, thaiSpelled } from "./thai-spelling";

// Two ways of typing that look the same on screen (ORV-376 and ORV-370 tech notes section 3).

/** น้ำ typed with its tone mark between the two parts of ำ. */
const SPLIT = "น\u0e4d\u0e49\u0e32";

describe("Thai spellings that look the same", () => {
  it.each([
    ["เ typed twice", "เเก้ว", "แก้ว"],
    ["ำ in two parts", "ค\u0e4d\u0e32", "คำ"],
    ["ำ in two parts around its tone mark", SPLIT, "น้ำ"],
  ])("reads %s", (_name, typed, read) => {
    expect(thaiSpelled(typed)).toBe(read);
  });

  it.each([
    ["the whole word", "น้ำ", 0, 4],
    ["what stands after it", "ใส", 4, 6],
    ["ำ alone", "ำ", 3, 4],
  ])("finds %s in the text as typed", (_name, part, start, end) => {
    const text = `${SPLIT}ใส`;
    const span = thaiSpanOf(text, part);
    expect(span).toEqual({ start, end });
  });
});
