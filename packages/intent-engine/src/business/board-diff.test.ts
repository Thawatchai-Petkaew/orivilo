import { describe, expect, it } from "vitest";
import { AI_IMAGE_PRICES, AI_MODELS } from "../openrouter";
import { type BoardChange, boardDiff, previewOf, shownOf } from "./board-diff";
import { type ChangeValue, changeValueOf } from "./change";
import * as cx from "./change-fixtures";
import { CHAT_NODE_IDS } from "./chat-board";
import type { PersonalityOn } from "./foundation";
import * as fx from "./guidebook-fixtures";
import { estimateRound } from "./logo-image";
import {
  RUN_NODES,
  RUN_STEPS,
  RUN_TEXT_ESTIMATES,
  type RunEvent,
  type RunNodeId,
  type RunStepId,
} from "./run";
import { toBusinessView, type SavedBusiness } from "./view";

// ORV-388 A4, tech notes section 8: rows 1, 5 and 11 of the spec at the engine, and what ORV-381
// needs for its rows 2 and 9. Stand-in words only.

const view = toBusinessView;
const OTHER_SCALES: PersonalityOn = {
  axes: fx.AXES as PersonalityOn["axes"],
  person: "bold, loud, playful",
  never: "quiet",
};
const OTHER_WORD: PersonalityOn = { ...cx.DRAFT_PERSONALITY, person: "calm, clear, brave" };

const POSITIONING: ChangeValue = { node: "positioning", statement: "N" };
const IDEA: ChangeValue = { node: "core-idea", statement: "four" };
const SCALES: ChangeValue = { node: "identity-frame", ...OTHER_SCALES };
const WORD: ChangeValue = { node: "identity-frame", ...OTHER_WORD };
const { axes: DRAFTED, person: DRAFTED_PERSON, never: DRAFTED_NEVER } = cx.DRAFT_PERSONALITY;
const NO_PERSON: ChangeValue = {
  node: "identity-frame",
  axes: DRAFTED,
  never: DRAFTED_NEVER ?? "",
};
const NO_NEVER: ChangeValue = {
  node: "identity-frame",
  axes: DRAFTED,
  person: DRAFTED_PERSON ?? "",
};
const to = (value: ChangeValue): BoardChange => ({ node: value.node, value });
const unseen = (...nodes: RunNodeId[]): BoardChange[] =>
  nodes.map((node) => ({ node, value: null }));

const LOGO = (() => {
  const round = estimateRound("logo-image", 4);
  if (!round.ok) throw new Error("the logo has no price");
  return round.microUsd;
})();
const BRAND = RUN_TEXT_ESTIMATES.brand.microUsd;

/** The board after a real save of the same value. */
const saveOf = (saved: SavedBusiness, value: ChangeValue): SavedBusiness => {
  if (value.node === "positioning") return cx.chosen(saved, value.statement);
  if ("statement" in value) return cx.withIdea(saved, value.statement);
  const { axes, person, never } = value;
  // A part that is taken out is not sent at all.
  return cx.withPersonality(saved, {
    axes,
    ...(person === undefined ? {} : { person }),
    ...(never === undefined ? {} : { never }),
  });
};
const isChanged = (saved: SavedBusiness) => {
  const v = view(saved);
  return RUN_NODES.filter((id) => {
    const node = id === "positioning" ? v.positioning : v.foundation.find((n) => n.id === id);
    return node?.standing.is === "changed";
  });
};

describe("what a change of words does", () => {
  const BOARDS = {
    "texts and no picture yet": cx.TEXTS,
    "right after a run": cx.AFTER_RUN,
    "every node answered": cx.ALL_ANSWERED,
  };
  const VALUES = {
    "a new positioning": POSITIONING,
    "a new core idea": IDEA,
    "a personality on other scales": SCALES,
    "one other word in the personality": WORD,
    "the personality's person taken out": NO_PERSON,
    "the personality's never taken out": NO_NEVER,
  };
  const CASES = Object.entries(BOARDS).flatMap(([board, saved]) =>
    Object.entries(VALUES).map(([name, value]) => [`${name}, ${board}`, saved, value] as const),
  );

  it.each(CASES)("names what says out of date after a real save: %s", (_name, saved, value) => {
    const preview = previewOf(saved, [to(value)]);
    const after = saveOf(saved, value);
    expect(isChanged(saved)).toEqual([]);
    expect(preview.outOfDate).toEqual(isChanged(after));
    expect(boardDiff(view(saved), view(after))).toEqual({
      changed: preview.changed,
      outOfDate: preview.outOfDate,
    });
    expect(preview.changed).toContain(value.node);
  });

  it("right after a run: a new positioning", () => {
    expect(previewOf(cx.AFTER_RUN, [to(POSITIONING)])).toEqual({
      changed: ["positioning"],
      outOfDate: ["identity-frame", "core-idea"],
      again: { steps: ["brand"], microUsd: BRAND },
    });
  });

  it("right after a run: a new core idea puts the logo out of date and does not change it", () => {
    expect(previewOf(cx.AFTER_RUN, [to(IDEA)])).toEqual({
      changed: ["core-idea"],
      outOfDate: ["logo-mark"],
      again: { steps: ["logo"], microUsd: LOGO },
    });
  });

  it("right after a run: other scales move the colour at once, and the logo's round is counted", () => {
    expect(previewOf(cx.AFTER_RUN, [to(SCALES)])).toEqual({
      changed: ["identity-frame", "color"],
      outOfDate: ["core-idea", "logo-mark"],
      // The logo waits for the core idea, so its node names no step until that one is made.
      again: { steps: ["brand", "logo"], microUsd: BRAND + LOGO },
    });
  });

  it("right after a run: one other word in the personality changes no other node", () => {
    expect(previewOf(cx.AFTER_RUN, [to(WORD)])).toEqual({
      changed: ["identity-frame"],
      outOfDate: ["core-idea"],
      again: { steps: ["brand"], microUsd: BRAND },
    });
  });

  it("right after a run: a part taken out of the personality is a change like any other word", () => {
    for (const value of [NO_PERSON, NO_NEVER]) {
      expect(previewOf(cx.AFTER_RUN, [to(value)])).toEqual({
        changed: ["identity-frame"],
        outOfDate: ["core-idea"],
        again: { steps: ["brand"], microUsd: BRAND },
      });
    }
  });

  it("finds a part that stays out the same as it was", () => {
    for (const value of [NO_PERSON, NO_NEVER]) {
      const without = saveOf(cx.ALL_ANSWERED, value);
      expect(changeValueOf(view(without), "identity-frame")).toStrictEqual(value);
      expect(previewOf(without, [to(value)]).changed).toEqual([]);
    }
  });

  it("names no node and no cost when nothing rests on the change (spec row 5)", () => {
    expect(previewOf(cx.TEXTS, [to(IDEA)])).toEqual({
      changed: ["core-idea"],
      outOfDate: [],
      again: { steps: [], microUsd: 0 },
    });
  });

  it("finds nothing in the value that is there", () => {
    for (const value of [
      { node: "positioning", statement: "A" },
      { node: "core-idea", statement: "one" },
      { node: "identity-frame", ...cx.DRAFT_PERSONALITY },
    ] as ChangeValue[]) {
      const none = { changed: [], outOfDate: [], again: { steps: [], microUsd: 0 } };
      expect(previewOf(cx.AFTER_RUN, [to(value)]), value.node).toEqual(none);
      expect(previewOf(cx.ALL_ANSWERED, [to(value)]), value.node).toEqual(none);
    }
  });

  it("takes several changes in the order of the board, whatever order they came in", () => {
    // The core idea is saved after the positioning, so it rests on the new one.
    const preview = previewOf(cx.AFTER_RUN, [to(IDEA), to(POSITIONING)]);
    expect(preview.changed).toEqual(["positioning", "core-idea"]);
    expect(preview.outOfDate).toEqual(["identity-frame", "logo-mark"]);
  });

  it("does not name a node again that was out of date before", () => {
    const moved = cx.chosen(cx.AFTER_RUN, "N");
    expect(isChanged(moved)).toEqual(["identity-frame", "core-idea"]);
    expect(previewOf(moved, [to({ node: "positioning", statement: "M" })])).toEqual({
      changed: ["positioning"],
      outOfDate: [],
      again: { steps: [], microUsd: 0 },
    });
  });

  it("counts the step of a node that holds a marked one, out of date before as well", () => {
    const moved = cx.chosen(cx.AFTER_RUN, "N");
    const preview = previewOf(moved, [to(SCALES)]);
    expect(preview.outOfDate).toEqual(["logo-mark"]);
    // The core idea was out of date already and holds the logo, so its draft is paid for too.
    expect(preview.again).toEqual({ steps: ["brand", "logo"], microUsd: BRAND + LOGO });
    expect(preview.again).toEqual(previewOf(cx.AFTER_RUN, [to(SCALES)]).again);
  });

  it("does not count the step of the person's own answer, which holds nothing back", () => {
    const own = cx.drawn(cx.withIdea(cx.TEXTS, "mine"));
    const moved = cx.chosen(own, "N");
    expect(isChanged(moved)).toContain("core-idea");
    const preview = previewOf(moved, [to(SCALES)]);
    expect(preview.outOfDate).toEqual(["logo-mark"]);
    expect(preview.again).toEqual({ steps: ["logo"], microUsd: LOGO });
  });

  it("works on a project that holds no positioning and no entry at all", () => {
    const bare: SavedBusiness = { ...fx.OPEN_FIRST };
    delete bare.positioning;
    delete bare.foundation;
    expect(previewOf(bare, [to(POSITIONING)]).changed).toContain("positioning");
    expect(previewOf(bare, [to(IDEA)]).changed).toContain("core-idea");
  });

  it("reads no draft of older answers, as the board does", () => {
    const older = {
      ...cx.TEXTS,
      brandDraft: { ...cx.BRAND_DRAFT, intakeId: fx.OLDER },
    };
    const preview = previewOf(older, [to(IDEA)]);
    expect(preview.outOfDate).toEqual(
      isChanged(cx.withIdea({ ...older, brandDraft: null }, "four")),
    );
  });

  it("leaves the saved project as it was", () => {
    const before = structuredClone(cx.AFTER_RUN);
    previewOf(cx.AFTER_RUN, [to(POSITIONING), ...unseen("core-idea", "logo-mark")]);
    expect(cx.AFTER_RUN).toEqual(before);
  });
});

describe("what making the marked nodes again would cost", () => {
  it("adds nothing for a node whose new draft is there already", () => {
    // Drawn from the new core idea before it is saved: only the pick is left to make.
    const next = cx.drawn(cx.withIdea(cx.ALL_ANSWERED, "four"));
    const picked = cx.ALL_ANSWERED.logo?.picked ?? null;
    const saved = fx.withLogo(cx.ALL_ANSWERED, { newest: next.logo?.newest ?? null, picked });
    expect(previewOf(saved, [to(IDEA)])).toEqual({
      changed: ["core-idea"],
      outOfDate: ["logo-mark"],
      again: { steps: [], microUsd: 0 },
    });
  });

  it("does not depend on a step that is under way", () => {
    const events: RunEvent[] = [
      { kind: "started", steps: ["positioning", "brand", "logo"], at: 1000 },
      { kind: "claimed", id: "x", step: "logo", by: "person", at: 2000 },
    ];
    const running = { ...cx.AFTER_RUN, run: { events, now: 3000 } };
    expect(previewOf(running, [to(IDEA)])).toEqual(previewOf(cx.AFTER_RUN, [to(IDEA)]));
  });

  it("is null when a price is missing, and takes the prices it is given", () => {
    const logo = { ...AI_IMAGE_PRICES["logo-image"], tokensPerImage: 1000 };
    const at = (prices: Parameters<typeof previewOf>[2]) =>
      previewOf(cx.AFTER_RUN, [to(SCALES)], prices).again;
    expect(at({})).toEqual({ steps: ["brand", "logo"], microUsd: null });
    expect(logo.model).toBe(AI_MODELS["logo-image"]);
    expect(at({ "logo-image": logo }).microUsd).toBe(BRAND + 4 * 1000 * 30);
  });
});

describe("a draft nobody has seen yet", () => {
  it("changes the nodes its step fills, and puts out of date what rests on them", () => {
    expect(previewOf(cx.AFTER_RUN, unseen("positioning"))).toEqual({
      changed: ["positioning"],
      outOfDate: ["identity-frame", "core-idea"],
      again: { steps: ["brand"], microUsd: BRAND },
    });
    for (const node of ["identity-frame", "core-idea"] as const) {
      expect(previewOf(cx.AFTER_RUN, unseen(node))).toEqual({
        changed: ["identity-frame", "core-idea"],
        outOfDate: ["logo-mark"],
        again: { steps: ["logo"], microUsd: LOGO },
      });
    }
    expect(previewOf(cx.AFTER_RUN, unseen("logo-mark"))).toEqual({
      changed: ["logo-mark"],
      outOfDate: [],
      again: { steps: [], microUsd: 0 },
    });
  });

  it("changes nothing on a node that is answered or skipped, or that no step makes", () => {
    const nothing = { changed: [], outOfDate: [], again: { steps: [], microUsd: 0 } };
    expect(previewOf(cx.ALL_ANSWERED, unseen(...RUN_NODES))).toEqual(nothing);
    const byRule = unseen("architecture", "name", "logo-type", "color", "typography");
    expect(previewOf(cx.AFTER_RUN, byRule)).toEqual(nothing);
    const skipped = cx.skippedPositioning(cx.TEXTS);
    expect(previewOf(skipped, unseen("positioning"))).toEqual(nothing);
    // One draft fills both, and only the open one may take it.
    const half = cx.withPersonality(cx.AFTER_RUN, cx.DRAFT_PERSONALITY);
    expect(previewOf(half, unseen("identity-frame"))).toEqual(nothing);
    expect(previewOf(half, unseen("core-idea")).changed).toEqual(["core-idea"]);
    // A picked logo is out of date until another one is picked.
    expect(previewOf(cx.ALL_ANSWERED, [to(IDEA), ...unseen("logo-mark")]).again).toEqual({
      steps: ["logo"],
      microUsd: LOGO,
    });
    // No type of logo with sub-brands, so no picture can be drawn.
    const subBrands = cx.answered(cx.TEXTS, {
      node: "architecture",
      kind: "answered",
      payload: { subBrands: true },
    });
    expect(previewOf(subBrands, unseen("logo-mark"))).toEqual(nothing);
  });

  it("fills an empty board, and keeps the scales that are there", () => {
    const empty = previewOf(fx.OPEN_FIRST, unseen("positioning", "identity-frame", "logo-mark"));
    expect(empty.changed).toEqual(
      expect.arrayContaining(["positioning", "identity-frame", "core-idea", "logo-mark"]),
    );
    // Other scales would move the colour, and which ones nobody knows.
    expect(previewOf(cx.AFTER_RUN, unseen("identity-frame")).changed).not.toContain("color");
  });

  it("replaces the draft beside a positioning that was agreed on older answers", () => {
    const stale = cx.chosen(cx.AFTER_RUN, "old", fx.OLDER);
    expect(previewOf(stale, unseen("positioning")).changed).toEqual(["positioning"]);
  });

  /** The loop of ORV-381 row 9: every node of the steps found gets a new draft, until none is new. */
  const chain = (saved: SavedBusiness, first: RunStepId) => {
    const nodes = new Set<RunNodeId>(RUN_STEPS[first].fills);
    const steps = new Set<RunStepId>([first]);
    for (let size = 0; size !== steps.size;) {
      size = steps.size;
      const { again } = previewOf(saved, unseen(...nodes));
      for (const step of again.steps) {
        steps.add(step);
        for (const node of RUN_STEPS[step].fills) nodes.add(node);
      }
    }
    return [...steps];
  };

  it("finds the chain behind a new draft, step by step", () => {
    expect(chain(cx.AFTER_RUN, "positioning")).toEqual(["positioning", "brand", "logo"]);
    expect(chain(cx.AFTER_RUN, "brand")).toEqual(["brand", "logo"]);
    expect(chain(cx.AFTER_RUN, "logo")).toEqual(["logo"]);
    expect(chain(cx.ALL_ANSWERED, "positioning")).toEqual(["positioning"]);
  });
});

describe("shownOf", () => {
  const shows = (saved: SavedBusiness) => {
    const v = view(saved);
    return Object.fromEntries(CHAT_NODE_IDS.map((id) => [id, shownOf(v, id)]));
  };
  const changedBy = (before: SavedBusiness, after: SavedBusiness) =>
    boardDiff(view(before), view(after)).changed;

  it("is each node's value, from the draft and from the answer", () => {
    const own = cx.answered(cx.withPersonality(cx.ALL_ANSWERED, OTHER_SCALES), {
      node: "color",
      kind: "own",
      payload: { hex: "#C2410C" },
    });
    const personality = (of: PersonalityOn) => {
      const { axes, person, never } = of;
      return { node: "identity-frame", axes, person, never };
    };
    const read = (saved: SavedBusiness) =>
      Object.fromEntries(
        Object.entries(shows(saved)).map(([id, text]) => [id, JSON.parse(text ?? "null")]),
      );
    const faces = [
      ["sarabun", "inter"],
      ["anuphan", "inter"],
    ];
    const form = {
      situation: null,
      "business-core": ["i", null],
      audience: null,
      "competitive-frame": null,
      positioning: [{ node: "positioning", statement: "A" }, "v"],
      architecture: "business.architecture.single",
      "core-idea": { node: "core-idea", statement: "one" },
      typography: faces,
    };
    expect(read(cx.AFTER_RUN)).toEqual({
      ...form,
      "identity-frame": personality(cx.DRAFT_PERSONALITY),
      name: "คลินิกฟัน",
      "logo-type": ["symbol-plus-name", "คลินิกฟัน"],
      "logo-mark": "round-1-draft-0",
      color: [null, null, "warm", "bright", "magenta", "#B0247E"],
    });
    const answered = {
      ...form,
      name: "ORIVILO",
      "logo-type": ["wordmark", "ORIVILO"],
      "logo-mark": "round-1-draft-1",
    };
    expect(read(cx.ALL_ANSWERED)).toEqual({
      ...answered,
      "identity-frame": personality(cx.DRAFT_PERSONALITY),
      color: [null, "magenta", "warm", "bright", "magenta", "#B0247E"],
    });
    expect(read(own)).toEqual({
      ...answered,
      "identity-frame": personality(OTHER_SCALES),
      color: ["#C2410C", "lime", "warm", "soft", "orange", "#C2410C"],
    });
  });

  it("is null for a node that shows nothing", () => {
    const bare = shows(fx.EMPTY_VALUE);
    expect(bare["business-core"]).not.toBeNull();
    for (const id of ["audience", "positioning", "identity-frame", "core-idea", "logo-mark"]) {
      expect(bare[id], id).toBeNull();
    }
    expect(shows(fx.OPEN_FIRST).color).toBeNull();
  });

  it("holds no rule id and no reason", () => {
    for (const saved of [cx.AFTER_RUN, cx.ALL_ANSWERED]) {
      const all = Object.values(shows(saved)).join(" ");
      expect(all).not.toMatch(/derive-1|logo-type-1|color\.|rule|reason|because/);
    }
  });

  it("keeps the statement the board still shows when the form's answers changed", () => {
    const agreed = cx.chosen(cx.AFTER_RUN, "same words");
    const older = cx.chosen(cx.AFTER_RUN, "same words", fx.OLDER);
    const choice = older.positioning?.choice ?? null;
    const stale = { ...older, positioning: { intakeId: fx.NEWEST, choice, draft: null } };
    expect(view(stale).positioning.statement?.text).toBe("same words");
    const diff = boardDiff(view(agreed), view(stale));
    expect(diff.outOfDate).toContain("positioning");
    expect(diff.changed).not.toContain("positioning");
  });

  it("does not tell a draft from the same value agreed", () => {
    // Picking what stands there changes whose it is, and not what the board shows.
    const agreed = cx.withIdea(
      cx.withPersonality(cx.chosen(cx.AFTER_RUN, "A"), cx.DRAFT_PERSONALITY),
      "one",
    );
    expect(changedBy(cx.AFTER_RUN, agreed)).toEqual([]);
    const first = cx.AFTER_RUN.logo?.newest;
    if (!first) throw new Error("no round");
    const pick = (n: 0 | 1) =>
      fx.withLogo(cx.AFTER_RUN, { newest: first, picked: fx.logoPick(first, n) });
    expect(changedBy(cx.AFTER_RUN, pick(0))).toEqual([]);
    expect(changedBy(cx.AFTER_RUN, pick(1))).toEqual(["logo-mark"]);
  });

  it("sees an answer of the form, on its own node and beside the positioning", () => {
    const form = (intake: Record<string, string>): SavedBusiness => ({
      ...cx.AFTER_RUN,
      intake: { ...cx.AFTER_RUN.intake, ...intake },
    });
    expect(changedBy(cx.AFTER_RUN, form({ idea: "other" }))).toEqual(["business-core"]);
    expect(changedBy(cx.AFTER_RUN, form({ value: "other" }))).toEqual(["positioning"]);
    expect(changedBy(cx.AFTER_RUN, form({ problem: "other" }))).toEqual(["audience"]);
  });

  it("sees what AI read for a field only while the person gave no answer there", () => {
    const v = view(cx.AFTER_RUN);
    const read = (field: string, value: string) => ({
      ...v,
      nodes: v.nodes.map((node) => ({
        ...node,
        fields: node.fields.map((f) =>
          f.field === field ? { ...f, readings: [{ value } as (typeof f.readings)[number]] } : f,
        ),
      })),
    });
    expect(boardDiff(v, read("business-core.why", "a reason")).changed).toEqual(["business-core"]);
    expect(boardDiff(v, read("business-core.offer", "a reading")).changed).toEqual([]);
  });

  it("sees each value a rule made, drafted or decided", () => {
    const answer = (node: "architecture" | "typography" | "logo-type", payload: object) =>
      cx.answered(cx.AFTER_RUN, { node, kind: "answered", payload });
    expect(changedBy(cx.AFTER_RUN, answer("architecture", { subBrands: false }))).toEqual([]);
    expect(changedBy(cx.AFTER_RUN, answer("architecture", { subBrands: true }))).toEqual([
      "architecture",
      "logo-type",
    ]);
    expect(changedBy(cx.AFTER_RUN, answer("logo-type", { appIcon: true }))).toEqual([]);
    expect(changedBy(cx.AFTER_RUN, answer("logo-type", { appIcon: false }))).toEqual(["logo-type"]);
    expect(changedBy(cx.AFTER_RUN, answer("typography", { scripts: "thai-latin" }))).toEqual([]);
    expect(changedBy(cx.AFTER_RUN, answer("typography", { scripts: "latin" }))).toEqual([
      "typography",
    ]);
    const named = cx.answered(cx.AFTER_RUN, {
      node: "name",
      kind: "given",
      payload: { name: "O" },
    });
    expect(changedBy(cx.AFTER_RUN, named)).toEqual(["name", "logo-type"]);
  });

  it("sees the person's own colour, and not that a drafted colour became a decided one", () => {
    const own = cx.answered(cx.AFTER_RUN, {
      node: "color",
      kind: "own",
      payload: { hex: "#C2410C" },
    });
    expect(changedBy(cx.AFTER_RUN, own)).toEqual(["color"]);
    const given = cx.withPersonality(cx.AFTER_RUN, cx.DRAFT_PERSONALITY);
    const color = (saved: SavedBusiness) => view(saved).foundation.find((n) => n.id === "color");
    expect(color(cx.AFTER_RUN)).toMatchObject({ decisions: null });
    expect(color(given)).toMatchObject({ drafted: null });
    expect(changedBy(cx.AFTER_RUN, given)).toEqual([]);
  });
});
