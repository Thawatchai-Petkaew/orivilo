import { describe, expect, it } from "vitest";
import { cameByKey, findView, type Press } from "./frame-view";

/** ORV-380 N1, ORV-379 design section 5: whether key focus on a card counts. */

const key = (name: string, more: Partial<Press> = {}): Press => ({
  type: "keydown",
  key: name,
  ...more,
});

describe("how the person came to the card", () => {
  it.each(["Tab", "Enter", " ", "ArrowDown", "F10", "a"])("the key %j is by key", (name) => {
    expect(cameByKey(false, key(name))).toBe(true);
  });

  it("a press of a mouse, a finger or a pen is not", () => {
    expect(cameByKey(true, { type: "pointerdown" })).toBe(false);
  });

  it.each(["Escape", "Shift", "Control", "Alt", "Meta", "CapsLock"])(
    "%s brings nobody to a card: what was so stays",
    (name) => {
      expect(cameByKey(false, key(name))).toBe(false);
      expect(cameByKey(true, key(name))).toBe(true);
    },
  );

  it.each([{ ctrlKey: true }, { metaKey: true }])("nor does a shortcut (%o)", (chord) => {
    expect(cameByKey(false, key("c", chord))).toBe(false);
  });

  it("nor a key used inside an open menu", () => {
    expect(cameByKey(false, key("ArrowDown", { inMenu: true }))).toBe(false);
    expect(cameByKey(true, key("Enter", { inMenu: true }))).toBe(true);
  });
});

/** A store as far as `findView` reads it: the pane's width and the measured cards. */
const storeOf = (width: number, cards: readonly [string, number, number][]) =>
  ({
    getState: () => ({
      width,
      nodeLookup: new Map(
        cards.map(([id, x, y]) => [
          id,
          { id, internals: { positionAbsolute: { x, y } }, measured: { width: 320, height: 200 } },
        ]),
      ),
    }),
  }) as unknown as Parameters<typeof findView>[0]["store"];

describe("the view of the board as it is measured (ORV-394)", () => {
  const free = { x: 0, y: 0, w: 1000, h: 700 };
  const find = (width: number, cards: readonly [string, number, number][], end = true) =>
    findView({
      store: storeOf(width, cards),
      free,
      ids: ["a", "b"],
      end,
      overview: { foot: 700, under: [] },
    });

  // All cards in view ends the run's glides only where the view reads (R1-1).
  it.each<[string, number, boolean]>([
    ["at 0.6 or more", 1000, true],
    ["under 0.6", 3000, false],
  ])("says all cards are in view %s", (_, x, all) => {
    const found = find(1280, [
      ["a", 0, 0],
      ["b", x, 0],
    ]);
    expect(found?.all).toBe(all);
    expect(found?.count).toBe(2);
  });

  // "Whole board" says the number it frames (R1-3).
  it("counts the cards in view where they do not all fit", () => {
    const found = find(1280, [
      ["a", 0, 0],
      ["b", 1000, 0],
      ["c", 9000, 0],
    ]);
    expect(found?.count).toBe(2);
  });

  it("counts no card under the small map", () => {
    const store = storeOf(1280, [
      ["a", 0, 0],
      ["b", 1000, 0],
    ]);
    const under = [{ x: 700, y: 0, w: 300, h: 700 }];
    const found = findView({ store, free, ids: ["a"], overview: { foot: 700, under } });
    expect(found?.count).toBe(1);
  });

  // The names of the parts take no room on a phone, which shows one card (R1-6).
  it("counts no name of a part over the one card of a phone", () => {
    const found = find(390, [["a", 0, 0]]);
    expect(found?.view.y).toBe((free.h - 200) / 2);
  });
});
