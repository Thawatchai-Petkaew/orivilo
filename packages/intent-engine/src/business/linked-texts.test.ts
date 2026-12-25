import { describe, expect, it } from "vitest";
import { LINKED_TEXT_NODES, LINKED_TEXT_MAX, linkedTextsSchema } from "./linked-texts";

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
