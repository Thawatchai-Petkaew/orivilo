import { describe, expect, it } from "vitest";
import { fitsAsTags, ownWordsOf, tagsOf } from "./own-words";

const marked = (sentence: string, answers: string[], locale: "th" | "en") =>
  ownWordsOf(sentence, answers, locale).map(({ start, end }) => sentence.slice(start, end));

describe("ownWordsOf (ORV-380 design 6.2)", () => {
  it("marks runs of whole words that stand in an answer, in English and in Thai", () => {
    expect(
      marked("A quiet table by the canal for office people", ["office people by the canal"], "en"),
    ).toEqual(["by the canal", "office people"]);
    expect(marked("ร้านกาแฟริมคลองสำหรับคนทำงาน", ["คนทำงานแถวร้านกาแฟริมคลอง"], "th")).toEqual([
      "ร้านกาแฟริมคลอง",
      "คนทำงาน",
    ]);
  });

  it("claims nothing for words that only look alike", () => {
    // "cat food" stands inside "bobcat foods", letter for letter, but not as whole words.
    expect(marked("We sell cat food", ["bobcat foods"], "en")).toEqual([]);
    expect(marked("We sell Cat food", ["cat food"], "en")).toEqual([]);
    expect(marked("ร้านกาแฟริมคลอง", ["ร้านกาแฟในสวน"], "th")).not.toContain("ร้านกาแฟริมคลอง");
  });

  it("needs two words and six letters together", () => {
    expect(marked("the canal", ["canal"], "en")).toEqual([]);
    // Seven letters, but one word.
    expect(marked("by harbour", ["harbour"], "en")).toEqual([]);
    expect(marked("go to it", ["go to"], "en")).toEqual([]);
    expect(marked("go to the sea", ["to the"], "en")).toEqual([]);
    expect(marked("go to theatre", ["to theatre"], "en")).toEqual(["to theatre"]);
  });
});

describe("tagsOf (ORV-380 design 6.3)", () => {
  it("splits a few short words, listed with commas, with and, or with Thai spaces", () => {
    expect(tagsOf("calm, honest and kind")).toEqual(["calm", "honest", "kind"]);
    expect(tagsOf("อบอุ่น เรียบง่าย และใส่ใจ")).toEqual(["อบอุ่น", "เรียบง่าย", "ใส่ใจ"]);
  });

  it("keeps the Thai repetition mark with its word, spaced or listed with commas", () => {
    const words = ["สบาย ๆ", "จริงใจ", "อบอุ่น"];
    expect(tagsOf("สบาย ๆ จริงใจ อบอุ่น")).toEqual(words);
    expect(tagsOf("สบาย ๆ, จริงใจ, อบอุ่น")).toEqual(words);
    expect(tagsOf("สบาย  ๆ จริงใจ อบอุ่น")).toEqual(["สบาย  ๆ", "จริงใจ", "อบอุ่น"]);
  });

  it("quotes a sentence, a sixth word and words that need a third row", () => {
    expect(tagsOf("Like a neighbour who remembers your name")).toBeNull();
    expect(tagsOf("a, b, c, d, e, f")).toBeNull();
    expect(fitsAsTags(["x".repeat(24), "y".repeat(24), "z".repeat(24)])).toBe(false);
    expect(fitsAsTags(["x".repeat(24), "y".repeat(24)])).toBe(true);
    expect(fitsAsTags(["x".repeat(25)])).toBe(false);
    expect(fitsAsTags([])).toBe(false);
  });
});
