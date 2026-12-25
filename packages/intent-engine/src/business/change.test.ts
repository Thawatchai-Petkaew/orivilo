import { describe, expect, it } from "vitest";
import {
  CHANGE_NODES,
  CHANGE_TEXT_NODES,
  changeInputSchema,
  changeKindOf,
  changeValueOf,
  changeValueSchema,
  pictureHoldOf,
  pictureWishOf,
  type TakeNamesOut,
} from "./change";
import * as cx from "./change-fixtures";
import { CHAT_NODE_IDS } from "./chat-board";
import type { PersonalityOn } from "./foundation";
import * as fx from "./guidebook-fixtures";
import { RUN_STEPS, type RunEvent } from "./run";
import { stepOffered } from "./standing";
import { toBusinessView, type SavedBusiness } from "./view";

// ORV-388 A1, tech notes section 3 and the question of section 10. Stand-in words only.

const view = toBusinessView;
const OWN: PersonalityOn = {
  axes: fx.AXES as PersonalityOn["axes"],
  person: "bold",
  never: "dull",
};

describe("the nodes AI can change", () => {
  it("are the three texts and the logo's pictures", () => {
    expect(CHANGE_NODES).toEqual({
      positioning: "text",
      "identity-frame": "text",
      "core-idea": "text",
      "logo-mark": "pictures",
    });
  });

  it("lists every text node for the door", () => {
    const texts = Object.entries(CHANGE_NODES).flatMap(([id, kind]) => (kind === "text" ? id : []));
    expect([...CHANGE_TEXT_NODES]).toEqual(texts);
  });
});

describe("changeValueOf: what a node says now", () => {
  const of = (saved: SavedBusiness, node: (typeof CHANGE_TEXT_NODES)[number]) =>
    changeValueOf(view(saved), node);

  it("is the first draft on a board nobody has answered", () => {
    expect(of(cx.TEXTS, "positioning")).toStrictEqual({ node: "positioning", statement: "A" });
    expect(of(cx.TEXTS, "core-idea")).toStrictEqual({ node: "core-idea", statement: "one" });
    expect(of(cx.TEXTS, "identity-frame")).toStrictEqual({
      node: "identity-frame",
      ...cx.DRAFT_PERSONALITY,
    });
  });

  it("is the person's own value once there is one, whatever the draft says", () => {
    const own = cx.withIdea(cx.withPersonality(cx.chosen(cx.TEXTS, "P"), OWN), "mine");
    expect(of(own, "positioning")).toStrictEqual({ node: "positioning", statement: "P" });
    expect(of(own, "core-idea")).toStrictEqual({ node: "core-idea", statement: "mine" });
    expect(of(own, "identity-frame")).toStrictEqual({ node: "identity-frame", ...OWN });
  });

  it("leaves out the words a person did not give", () => {
    const scales = cx.withPersonality(cx.TEXTS, { axes: OWN.axes });
    expect(of(scales, "identity-frame")).toStrictEqual({ node: "identity-frame", axes: OWN.axes });
  });

  it("is null on a node that holds nothing", () => {
    for (const node of CHANGE_TEXT_NODES) expect(of(fx.OPEN_FIRST, node), node).toBeNull();
  });

  it("is null after a skip, also while the stored draft could still be picked", () => {
    expect(of(cx.skippedPositioning(cx.TEXTS), "positioning")).toBeNull();
    expect(of(cx.skippedNode(cx.TEXTS, "identity-frame"), "identity-frame")).toBeNull();
    expect(of(cx.skippedNode(cx.TEXTS, "core-idea"), "core-idea")).toBeNull();
  });

  it("does not take a positioning that was agreed on older answers", () => {
    const stale = cx.chosen(cx.TEXTS, "old", fx.OLDER);
    expect(view(stale).positioning.statement?.text).toBe("old");
    expect(of(stale, "positioning")).toStrictEqual({ node: "positioning", statement: "A" });
    expect(of(fx.STALE, "positioning")).toBeNull();
  });
});

describe("changeKindOf: whether AI can change a node now", () => {
  const kinds = (saved: SavedBusiness) =>
    Object.fromEntries(
      CHAT_NODE_IDS.flatMap((id) => {
        const kind = changeKindOf(view(saved), id);
        return kind === null ? [] : [[id, kind]];
      }),
    );

  it("names the four nodes on a board of drafts, and on one that is answered", () => {
    expect(kinds(cx.AFTER_RUN)).toEqual(CHANGE_NODES);
    expect(kinds(cx.ALL_ANSWERED)).toEqual(CHANGE_NODES);
  });

  it("gives no pictures before there is one, nor for a round that brought none", () => {
    const texts = { positioning: "text", "identity-frame": "text", "core-idea": "text" };
    expect(kinds(cx.TEXTS)).toEqual(texts);
    const none = fx.logoRound(fx.readyFrameOf(cx.TEXTS), 0);
    expect(kinds(fx.withLogo(cx.TEXTS, { newest: none, picked: null }))).toEqual(texts);
  });

  it("gives nothing for an empty board, and nothing for a skipped node", () => {
    expect(kinds(fx.OPEN_FIRST)).toEqual({});
    expect(kinds(cx.skippedNode(cx.TEXTS, "identity-frame"))).not.toHaveProperty("identity-frame");
  });
});

describe("pictureHoldOf: why a new set cannot be drawn", () => {
  const hold = (saved: SavedBusiness) => pictureHoldOf(view(saved), "logo-mark");
  const run = (saved: SavedBusiness, now: number): SavedBusiness => {
    const events: RunEvent[] = [
      { kind: "started", steps: ["positioning", "brand", "logo"], at: 1000 },
      { kind: "claimed", id: "x", step: "logo", by: "person", at: 2000 },
    ];
    return { ...saved, run: { events, now } };
  };
  const otherScales = cx.withPersonality(cx.AFTER_RUN, OWN);

  it("is null while a set can be drawn", () => {
    expect(hold(cx.AFTER_RUN)).toBeNull();
    expect(hold(cx.ALL_ANSWERED)).toBeNull();
    expect(hold(cx.withIdea(cx.AFTER_RUN, "four"))).toBeNull();
  });

  it("names the core idea right after a new positioning or personality on a board of drafts", () => {
    expect(hold(cx.chosen(cx.AFTER_RUN, "N"))).toEqual({ why: "first", node: "core-idea" });
    expect(hold(otherScales)).toEqual({ why: "first", node: "core-idea" });
    // Also when a node after it is empty: a project name too long for a working name.
    const long = { ...otherScales, project: { ...otherScales.project, name: "n".repeat(61) } };
    expect(hold(long)).toEqual({ why: "first", node: "core-idea" });
  });

  it("lets the person's own core idea stand, though it is out of date", () => {
    const moved = cx.chosen(cx.ALL_ANSWERED, "N");
    const idea = view(moved).foundation.find((n) => n.id === "core-idea");
    expect(idea?.standing).toMatchObject({ is: "changed", by: "person" });
    expect(hold(moved)).toBeNull();
  });

  it("names the first node that is empty", () => {
    expect(hold(fx.OPEN_FIRST)).toEqual({ why: "first", node: "core-idea" });
    // Sub-brands give no type of logo, and nothing else is missing.
    const subBrands = cx.answered(cx.TEXTS, {
      node: "architecture",
      kind: "answered",
      payload: { subBrands: true },
    });
    expect(hold(subBrands)).toEqual({ why: "first", node: "logo-type" });
  });

  it("says that a set is being drawn, and not once that claim went silent", () => {
    expect(hold(run(cx.AFTER_RUN, 3000))).toEqual({ why: "running" });
    // Being drawn comes before what the board still lacks.
    expect(hold(run(cx.chosen(cx.AFTER_RUN, "N"), 3000))).toEqual({ why: "running" });
    expect(hold(run(cx.AFTER_RUN, 3_000_000))).toBeNull();
  });

  it("is null exactly when the step is offered, and else names a node that holds it back", () => {
    const longName = (s: SavedBusiness) => ({
      ...s,
      project: { ...s.project, name: "n".repeat(61) },
    });
    const boards = [
      ...[cx.AFTER_RUN, cx.ALL_ANSWERED, fx.OPEN_FIRST].flatMap((s) => [
        s,
        cx.chosen(s, "N"),
        cx.skippedPositioning(s),
        longName(s),
      ]),
      cx.TEXTS,
      fx.STALE,
      fx.EMPTY_VALUE,
    ].flatMap((s) => [
      s,
      run(s, 3000),
      cx.withPersonality(s, OWN),
      cx.skippedNode(s, "identity-frame"),
      cx.withIdea(s, "four"),
      cx.skippedNode(s, "core-idea"),
      cx.answered(s, { node: "architecture", kind: "answered", payload: { subBrands: true } }),
    ]);
    const seen = new Set<string>();
    for (const saved of boards) {
      const v = view(saved);
      const held = pictureHoldOf(v, "logo-mark");
      expect(held === null).toBe(stepOffered(v, "logo"));
      seen.add(held === null ? "null" : held.why === "first" ? held.node : held.why);
      if (held?.why !== "first") continue;
      const standing = v.foundation.find((n) => n.id === held.node)?.standing;
      expect(RUN_STEPS.logo.restsOn).toContain(held.node);
      expect(["none", "changed"]).toContain(standing?.is);
      if (standing?.is === "changed") expect(standing.by).not.toBe("person");
    }
    expect([...seen].sort()).toEqual(["core-idea", "logo-type", "name", "null", "running"]);
  });
});

describe("pictureWishOf: the person's words for a picture", () => {
  const nothing: TakeNamesOut = (text) => ({ text, found: false });
  const lychee: TakeNamesOut = (text) => ({
    text: text.replaceAll("Lychee", " "),
    found: text.includes("Lychee"),
  });

  it("is the question whole, on one line", () => {
    expect(pictureWishOf("  เรียบกว่านี้\n\nและ\tหนาขึ้น  ", nothing)).toEqual({
      words: "เรียบกว่านี้ และ หนาขึ้น",
      namesOut: false,
    });
  });

  it("drops control characters and halves of a letter", () => {
    expect(pictureWishOf("a\u0000b \u0007 c\ud83d", nothing)).toEqual({
      words: "ab c",
      namesOut: false,
    });
  });

  it("takes other brands' names out and says so", () => {
    expect(pictureWishOf("simple like Lychee please", lychee)).toEqual({
      words: "simple like please",
      namesOut: true,
    });
  });

  it("is empty with nothing left, before the names go out or after", () => {
    expect(pictureWishOf(" \n\u0000 ", nothing)).toEqual({ problem: "empty" });
    expect(pictureWishOf("Lychee", lychee)).toEqual({ problem: "empty" });
  });

  it("is too long over 300 characters, as asked or as it would be sent", () => {
    expect(pictureWishOf("ก".repeat(300), nothing)).toEqual({
      words: "ก".repeat(300),
      namesOut: false,
    });
    expect(pictureWishOf("ก".repeat(301), nothing)).toEqual({ problem: "long" });
    // Counted after the spaces around it went.
    expect(pictureWishOf(` ${"ก".repeat(300)} `, nothing)).toMatchObject({ namesOut: false });
    expect(pictureWishOf(`Lychee ${"ก".repeat(295)}`, lychee)).toEqual({ problem: "long" });
    const longer: TakeNamesOut = (text) => ({ text: `${text}fashion`, found: true });
    expect(pictureWishOf("ก".repeat(295), longer)).toEqual({ problem: "long" });
  });

  it("gives the same words when it is asked of its own answer", () => {
    for (const asked of ["a \u0001 b\n c", "simple Lychee \u0007 Lychee mark", " ก  ข "]) {
      const once = pictureWishOf(asked, lychee);
      expect("words" in once && pictureWishOf(once.words, lychee)).toEqual({
        ...once,
        namesOut: false,
      });
    }
  });
});

describe("the schemas", () => {
  const PROJECT = "00000000-0000-4000-8000-000000000001";
  const FROM = "00000000-0000-4000-8000-000000000002";
  const INPUT = { projectId: PROJECT, node: "core-idea", wish: "shorter", from: null };
  const takes = (over: object) => changeInputSchema.safeParse({ ...INPUT, ...over }).success;

  it("takes a request for each text node, with a proposal to go on from or none", () => {
    for (const node of CHANGE_TEXT_NODES) expect(takes({ node }), node).toBe(true);
    expect(takes({ from: FROM })).toBe(true);
  });

  it("refuses another node, another id, a missing `from` and any other key", () => {
    expect(takes({ node: "logo-mark" })).toBe(false);
    expect(takes({ node: "name" })).toBe(false);
    expect(takes({ projectId: "p1" })).toBe(false);
    expect(takes({ from: "p1" })).toBe(false);
    expect(takes({ from: undefined })).toBe(false);
    expect(takes({ now: "a text from the browser" })).toBe(false);
  });

  it("holds a wish of 1 to 600 UTF-16 units, cleaned before it is counted", () => {
    expect(takes({ wish: "ก".repeat(600) })).toBe(true);
    expect(takes({ wish: "ก".repeat(601) })).toBe(false);
    expect(takes({ wish: "😀".repeat(301) })).toBe(false);
    expect(takes({ wish: ` ${"ก".repeat(600)}\u0000 ` })).toBe(true);
    expect(takes({ wish: " \u0000 " })).toBe(false);
    expect(changeInputSchema.parse({ ...INPUT, wish: " a\u0000b " }).wish).toBe("ab");
  });

  const holds = (value: unknown) => changeValueSchema.safeParse(value).success;
  it("reads back what a node says, and nothing else", () => {
    for (const saved of [cx.TEXTS, cx.ALL_ANSWERED]) {
      for (const node of CHANGE_TEXT_NODES) {
        const value = changeValueOf(view(saved), node);
        expect(changeValueSchema.parse(value)).toStrictEqual(value);
      }
    }
    expect(holds({ node: "identity-frame", axes: OWN.axes })).toBe(true);
    expect(holds({ node: "logo-mark", statement: "x" })).toBe(false);
    for (const node of ["positioning", "core-idea"]) {
      expect(holds({ node, statement: "x", extra: 1 }), node).toBe(false);
      expect(holds({ node, statement: "" }), node).toBe(false);
      expect(holds({ node, statement: "ก".repeat(300) }), node).toBe(true);
      expect(holds({ node, statement: "ก".repeat(301) }), node).toBe(false);
    }
    expect(holds({ node: "identity-frame", ...OWN, extra: 1 })).toBe(false);
    expect(holds({ node: "identity-frame", person: "x" })).toBe(false);
  });

  it("counts a statement as its own answer is counted", () => {
    // A saved choice counts letters, a saved core idea UTF-16 units.
    expect(holds({ node: "positioning", statement: "😀".repeat(300) })).toBe(true);
    expect(holds({ node: "core-idea", statement: "😀".repeat(150) })).toBe(true);
    expect(holds({ node: "core-idea", statement: "😀".repeat(151) })).toBe(false);
  });
});
