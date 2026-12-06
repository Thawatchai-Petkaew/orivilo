import { afterEach, describe, expect, it, vi } from "vitest";
import { jumpBottomPadding, jumpRoom } from "./CanvasBoard";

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

/**
 * ORV-329 P1 and P2: `jumpRoom` says whether a jump finds the board too short for the node at the
 * zoom floor. The board is a plain object with the three reads the function makes: its box, its
 * bottom covers and its status line.
 */
describe("jumpRoom", () => {
  afterEach(() => vi.unstubAllGlobals());

  /** A board `width` by `height` at the page's top with the given covers: how far each reaches up from its foot. */
  const board = (
    width: number,
    height: number,
    covers: { bar?: number; pillBottom?: number },
  ): HTMLElement => {
    const box = (top: number, bottom: number) => ({ top, bottom, height: bottom - top, width });
    const { bar, pillBottom } = covers;
    const bars =
      bar === undefined ? [] : [{ getBoundingClientRect: () => box(height - bar, height) }];
    const pill =
      pillBottom === undefined
        ? null
        : { getBoundingClientRect: () => box(height - pillBottom - 20, height - pillBottom) };
    vi.stubGlobal("getComputedStyle", () => ({
      lineHeight: "22.1px",
      getPropertyValue: (name: string) => (name === "--ds-space-inset-sm" ? "8px" : ""),
    }));
    return {
      getBoundingClientRect: () => ({ ...box(0, height), left: 0, right: width }),
      querySelectorAll: () => bars,
      querySelector: () => pill,
    } as unknown as HTMLElement;
  };

  it("says short when the open list leaves the node no room at the floor", () => {
    // 420 high: top margin 70, the list covers 372, the node (184 high) needs 46 at the floor.
    expect(jumpRoom(board(1280, 420, { bar: 372 }), 184).short).toBe(true);
  });

  it("says not short on a board with room", () => {
    // 560 high: top margin 93, the list covers 300: 560 - 93 - 393 = 74 px for a 46 px node.
    expect(jumpRoom(board(1280, 560, { bar: 300 }), 184).short).toBe(false);
  });

  it("says short at the band's edge and not short a pixel above it", () => {
    // 200 high: margin 33; with a 60 px bar the band is 200 - 33 - 93 = 74. A node 296 high needs 74.
    expect(jumpRoom(board(1280, 200, { bar: 60 }), 296).short).toBe(false);
    expect(jumpRoom(board(1280, 200, { bar: 60 }), 297).short).toBe(true);
  });

  // The pill sits 300 px above the foot on a 600 px board; the node needs 200 px at the floor
  // (800 high). Without the pill the folded bar (50 px) leaves 600 - 100 - 150 = 350 px; with it
  // (one line 40.1 px) the cover is 341 px and 600 - 100 - 441 = 59 px are left.
  it("counts the status line as a cover on a board under 480 px wide", () => {
    expect(jumpRoom(board(360, 600, { bar: 50, pillBottom: 300 }), 800).short).toBe(true);
    expect(jumpRoom(board(479, 600, { bar: 50, pillBottom: 300 }), 800).short).toBe(true);
  });

  it("does not count the status line from 480 px wide", () => {
    expect(jumpRoom(board(480, 600, { bar: 50, pillBottom: 300 }), 800).short).toBe(false);
    expect(jumpRoom(board(1280, 600, { bar: 50, pillBottom: 300 }), 800).short).toBe(false);
  });

  it("counts an empty status line at its one-line height too", () => {
    // The empty pill has no padding or border: its box is 0 high, the cover still takes the line.
    const empty = board(360, 600, { bar: 50 });
    (empty as unknown as { querySelector: () => unknown }).querySelector = () => ({
      getBoundingClientRect: () => ({ top: 300, bottom: 300, height: 0, width: 0 }),
    });
    expect(jumpRoom(empty, 800).short).toBe(true);
  });
});
