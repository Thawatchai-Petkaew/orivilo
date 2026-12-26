import { describe, expect, it } from "vitest";
import { cutText, LINKED_TEXT_NODES, LINKED_TEXT_MAX, linkedTextsSchema } from "./linked-texts";

// ORV-364 tech notes section 3 and ORV-363 tech notes section 2, "Texts from other nodes".
const text = (from: string, value = "x") => ({ from, text: value });
const ok = (value: unknown) => linkedTextsSchema.safeParse(value).success;

describe("linked texts", () => {
  it("names the node ids a text can come from, without the competitive frame", () => {
    expect(LINKED_TEXT_NODES).toEqual([
      "situation",
      "business-core",
      "audience",
      "positioning",
      "identity-frame",
      "architecture",
      "name",
      "core-idea",
      "verbal",
      "logo-type",
      "logo-mark",
      "color",
      "typography",
      "look-feel",
    ]);
    for (const from of LINKED_TEXT_NODES) expect(ok([text(from)])).toBe(true);
    expect(ok([text("competitive-frame")])).toBe(false);
    expect(ok([text("guidebook")])).toBe(false);
  });

  it("holds one to four texts", () => {
    expect(ok([])).toBe(false);
    expect(ok([text("audience")])).toBe(true);
    const four = [text("audience"), text("name"), text("color"), text("look-feel")];
    expect(ok(four)).toBe(true);
    expect(ok([...four, text("situation")])).toBe(false);
  });

  it("holds each text of 1 to 300 characters", () => {
    expect(LINKED_TEXT_MAX).toBe(300);
    expect(ok([text("audience", "")])).toBe(false);
    expect(ok([text("audience", "a")])).toBe(true);
    expect(ok([text("audience", "ก".repeat(300))])).toBe(true);
    expect(ok([text("audience", "ก".repeat(301))])).toBe(false);
  });

  it("holds no node twice and no key beyond the two", () => {
    expect(ok([text("audience", "a"), text("audience", "b")])).toBe(false);
    expect(ok([{ ...text("audience"), extra: 1 }])).toBe(false);
  });
});

// ORV-389 point 7: a text too long for its place ends with an ellipsis after a whole word.
describe("cutText", () => {
  const cut = (text: string) => cutText(text, LINKED_TEXT_MAX);

  it("leaves a text of 300 units as it is", () => {
    expect(cut("a".repeat(300))).toBe("a".repeat(300));
  });

  it("ends after a whole word, with no space before the ellipsis", () => {
    expect(cut("leaves ".repeat(50))).toBe("leaves ".repeat(41) + "leaves\u2026");
    // The space before the word that does not fit goes too.
    expect(cut("a".repeat(295) + " leaves")).toBe("a".repeat(295) + "\u2026");
  });

  it("counts the ellipsis inside the bound", () => {
    expect(cut("tea ".repeat(100))).toBe("tea ".repeat(74) + "tea\u2026");
    expect(cut("tea ".repeat(100))).toHaveLength(300);
    expect(cut("a".repeat(296) + " tea more")).toBe("a".repeat(296) + "\u2026");
  });

  it("finds the words of a Thai text, which no space parts", () => {
    // "ใบชา" is two words, ใบ and ชา: the cut falls between words, never inside one.
    const out = cut("ใบชา".repeat(100));
    expect(out.endsWith("\u2026")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(300);
    expect("ใบชา".repeat(100).startsWith(out.slice(0, -1))).toBe(true);
    expect(out.slice(0, -1)).toMatch(/(ใบ|ชา)$/u);
  });

  it("cuts one word longer than the bound between characters as a reader sees them", () => {
    expect(cut("a".repeat(301))).toBe("a".repeat(299) + "\u2026");
    // The space in front is no word of its own to keep.
    expect(cut(" " + "a".repeat(400))).toBe(" " + "a".repeat(298) + "\u2026");
  });

  it("still holds something when one character is longer than the bound", () => {
    const out = cut("ก" + "\u0E34".repeat(400));
    expect(out.length).toBeGreaterThan(1);
    expect(out.length).toBeLessThanOrEqual(300);
    expect(out.endsWith("\u2026")).toBe(true);
    // A character of two units each (joined emoji): the bound counts units, not code points.
    const joined = cut("\u{1F468}" + "\u200D\u{1F468}".repeat(200));
    expect(joined.length).toBeGreaterThan(1);
    expect(joined.length).toBeLessThanOrEqual(300);
  });
});
