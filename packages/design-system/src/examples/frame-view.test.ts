import { describe, expect, it } from "vitest";
import { cameByKey, type Press } from "./frame-view";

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
