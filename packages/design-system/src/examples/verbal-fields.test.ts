import { describe, expect, it } from "vitest";
import {
  fieldsOf,
  savedSignature,
  saveRefused,
  verbalHeld,
  type VerbalEditor,
  type VerbalNode,
  type VerbalPart,
} from "./verbal-fields";

/** ORV-376 design 3.3: typed text is dropped only when a save of that part landed. Typed by hand. */
const PICKED = { label: "business.positioning.by.picked", modelId: "m" } as VerbalPart["label"];
const part = (
  is: VerbalPart["is"],
  by: VerbalPart["by"],
  vision: string | null,
  drafted: VerbalPart["drafted"] = null,
): VerbalPart => ({
  id: "vision",
  is,
  by,
  label: by === "person" ? PICKED : null,
  words: vision === null ? null : { vision },
  drafted,
});
const nodeOf = (one: VerbalPart) => ({ id: "verbal", parts: [one] }) as unknown as VerbalNode;
const editorOf = (before: VerbalPart, typed: string): VerbalEditor => ({
  node: "verbal",
  active: "vision",
  parts: {
    vision: {
      fields: { part: "vision", vision: typed, mission: "" },
      from: savedSignature(before),
      sent: true,
    },
  },
});
const held = (after: VerbalPart, editor: VerbalEditor) =>
  verbalHeld(nodeOf(after), editor, () => false);

describe("the typed text of a part after a save", () => {
  it.each<[string, VerbalPart, VerbalPart]>([
    // The save was refused, the failure was dropped, and then something else changed.
    ["a source changed", part("person", "person", "Saved"), part("changed", "person", "Saved")],
    ["a new AI draft arrived", part("draft", "ai", "Draft one"), part("draft", "ai", "Draft two")],
    ["an AI draft went out of date", part("draft", "ai", "Draft"), part("changed", "ai", "Draft")],
    ["a draft was offered", part("none", null, null), part("draft", "ai", "Draft")],
    [
      "the source changed back",
      part("changed", "person", "Saved"),
      part("person", "person", "Saved"),
    ],
    [
      "a new draft stands beside the person's words",
      part("changed", "person", "Saved"),
      part("changed", "person", "Saved", { vision: "Draft" }),
    ],
  ])("is kept when %s", (_, before, after) => {
    const editor = editorOf(before, "My typed text");
    expect(held(after, editor)).toBe(editor);
  });

  it.each<[string, VerbalPart, VerbalPart, string]>([
    [
      "new words were stored",
      part("person", "person", "Old"),
      part("person", "person", "New"),
      "New",
    ],
    ["a draft was edited", part("draft", "ai", "Draft"), part("person", "person", "Mine"), "Mine"],
    [
      "a draft was saved as it was",
      part("draft", "ai", "Draft"),
      part("person", "person", "Draft"),
      "Draft",
    ],
    [
      "unchanged words were said to be right",
      part("changed", "person", "Saved"),
      part("person", "person", "Saved"),
      "Saved",
    ],
    [
      "the same, typed with a space",
      part("changed", "person", "Saved"),
      part("person", "person", "Saved"),
      "Saved ",
    ],
  ])("is dropped when %s", (_, before, after, typed) => {
    expect(held(after, editorOf(before, typed))).toBeNull();
  });
});

// ORV-376 review U1b-1: a refused save is no longer on its way.
describe("the typed text of a part after a refused save", () => {
  it("is kept when the same part is saved later from elsewhere", () => {
    const before = part("person", "person", "Old");
    const refused = verbalHeld(nodeOf(before), editorOf(before, "My typed text"), () => true);
    if (refused === null) throw new Error("a refused save dropped the text");
    expect(refused.parts.vision?.fields).toMatchObject({ vision: "My typed text" });
    const later = part("person", "person", "From the other tab");
    expect(held(later, refused)).toBe(refused);
  });
});

describe("a save that came back refused", () => {
  const problems = [{ path: "payload.vision", kind: "too-long" as const }];
  it.each<[string, Parameters<typeof saveRefused>[0], boolean]>([
    ["a failure", { failure: "offline" }, true],
    ["problems of its fields", { problems }, true],
    ["no problem in the list", { problems: [] }, false],
    ["nothing", {}, false],
  ])("is told by %s", (_, outcome, refused) => {
    expect(saveRefused(outcome, "vision", "vision")).toBe(refused);
  });

  it("is of the part that was asked only", () => {
    expect(saveRefused({ problems }, "values", "vision")).toBe(false);
    expect(saveRefused({ failure: "offline" }, null, "vision")).toBe(false);
  });
});

describe("the fields of the voice", () => {
  const sounds = (word: string) => ({ word, sounds: `${word} sounds`, avoid: "" });

  it("stand under each word of the personality as it is now, saved text kept", () => {
    const words = { samples: {}, lines: ["Old", "Gone", "Kept"].map(sounds) };
    const fields = fieldsOf("voice", words as never, ["New", "Kept", "Fresh"]);
    expect(fields.part === "voice" && fields.lines).toEqual([
      { word: "New", sounds: "", avoid: "" },
      sounds("Kept"),
      { word: "Fresh", sounds: "", avoid: "" },
    ]);
  });
});
