import { describe, expect, it } from "vitest";
import { jumpBottomPadding } from "./CanvasBoard";

/** ORV-325 C1: a jump to one node keeps the node on the board when the free band is too short. */
describe("jumpBottomPadding", () => {
  // The short board of the OnShortBoard story: 420 px high, a 70 px top margin, the open list
  // covering 372 px at the bottom, and a node 184 px high at the 0.25 zoom floor (46 px on screen).
  it("cuts a band shorter than the node at the floor to the node's own height", () => {
    // The band is 420 - 70 - 372 = -22 px. The node (46 px) then sits at 70 to 116, on the board.
    expect(jumpBottomPadding(420, 70, 372, 184, 0.25)).toBe(304);
  });

  it("leaves the band of a board that holds the node as it is", () => {
    // 560 - 70 - 300 = 190 px, room for the 46 px node.
    expect(jumpBottomPadding(560, 70, 300, 184, 0.25)).toBe(300);
  });

  it("leaves a band exactly as tall as the node as it is", () => {
    expect(jumpBottomPadding(186, 70, 70, 184, 0.25)).toBe(70);
  });

  it("cuts a band one pixel short of the node", () => {
    expect(jumpBottomPadding(185, 70, 70, 184, 0.25)).toBe(69);
  });

  it("never gives a band shorter than the node after the cut", () => {
    const bottom = jumpBottomPadding(420.4, 70.3, 372, 184, 0.25);
    expect(420.4 - 70.3 - bottom).toBeGreaterThanOrEqual(46);
  });

  it("cuts the band of a board that holds the node with nothing to spare", () => {
    // 116 - 70 = 46 px under the top margin, exactly the node: no bottom padding is left.
    expect(jumpBottomPadding(116, 70, 60, 184, 0.25)).toBe(0);
  });

  it("keeps today's padding when the board cannot hold the node at the floor", () => {
    // 100 - 70 = 30 px under the top margin, less than the 46 px node.
    expect(jumpBottomPadding(100, 70, 60, 184, 0.25)).toBe(60);
  });
});
