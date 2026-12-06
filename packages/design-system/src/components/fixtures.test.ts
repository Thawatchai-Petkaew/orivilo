import { describe, expect, it } from "vitest";
import { fixtures, statTileFixtures } from "./fixtures";

describe("statTileFixtures", () => {
  it("the Thai tile cut into parts is the label, joined with no space (ORV-329 P4)", () => {
    const [, , , long] = statTileFixtures.th.tiles;
    expect(long.parts.join("")).toBe(long.label);
    for (const phrase of long.parts) expect(phrase).not.toMatch(/\s/);
  });
});

describe("fixtures.longThaiParts", () => {
  it("the long name in phrases, joined with no space, is longThai, and no phrase holds white space (ORV-329 R1-F2)", () => {
    expect(fixtures.longThaiParts.join("")).toBe(fixtures.longThai);
    for (const phrase of fixtures.longThaiParts) expect(phrase).not.toMatch(/\s/);
  });
});
