import { describe, expect, it } from "vitest";
import { statTileFixtures } from "./fixtures";

describe("statTileFixtures", () => {
  it("the Thai tile cut into parts is the label, joined with no space (ORV-329 P4)", () => {
    const [, , , long] = statTileFixtures.th.tiles;
    expect(long.parts.join("")).toBe(long.label);
    for (const phrase of long.parts) expect(phrase).not.toMatch(/\s/);
  });
});
