import { describe, expect, it } from "vitest";
import type { StoredBrandDraft } from "./brand-draft";
import type { StoredColorDraft } from "./color-draft";
import {
  checkEntry,
  newestByNode,
  personalityNow,
  type StoredEntry,
  storedPayloadOf,
} from "./foundation";
import * as fx from "./guidebook-fixtures";
import { keepRequestOf } from "./keep";
import { logoFrameOf } from "./logo-image";
import { checkChoice, settleEdit, type StoredChoice, type StoredDraft } from "./positioning";
import type { RunNodeId } from "./run";
import { colourBasisNow, keptFrameOf } from "./standing";
import { type BusinessView, type SavedBusiness, toBusinessView } from "./view";

// ORV-381 row 13, `keep-1`: the request of the view goes through the checks and the stored form the
// server uses, and the node is no longer out of date. Stand-in words only.

const PROJECT = "3f1d6c2a-8f0b-4a53-9d86-0c1e2f3a4b5c";
const POSITIONING_ID = "0a000000-0000-4000-8000-000000000001";
const BRAND_ID = "0b000000-0000-4000-8000-000000000001";
const COLOUR_ID = "0c000000-0000-4000-8000-000000000001";
const LATER = "2026-12-01T00:00:00.000Z";
const made = {
  modelId: "stand-in/model",
  adapter: { id: "a", version: "1" },
  promptVersion: "p",
};
const positioningDraft: StoredDraft = {
  ...made,
  intakeId: fx.OLDER,
  id: POSITIONING_ID,
  job: "positioning-draft",
  options: [
    { statement: "A", quotes: [] },
    { statement: "B", quotes: [] },
  ],
};
const brandDraft: StoredBrandDraft = {
  ...made,
  intakeId: fx.NEWEST,
  id: BRAND_ID,
  job: "brand-draft",
  options: ["one", "two", "three"].map((statement) => ({ statement, quotes: [] })),
  brand: {
    personality: { words: ["calm", "clear", "warm"], never: "loud", axes: fx.AXES as never },
    on: { positioning: "A", personality: null },
  },
};
const colourDraft: StoredColorDraft = {
  ...made,
  intakeId: fx.OLDER,
  id: COLOUR_ID,
  job: "color-draft",
  options: ["#2F6B4F", "#2E3A87"].map((hex, at) => ({
    hex,
    name: `name ${at + 1}`,
    reason: "r",
    quote: { answer: "idea", start: 0, end: 1, text: "i" },
  })),
  brand: { on: { positioning: "A", personality: null, coreIdea: null } },
};

const chose = (over: Partial<StoredChoice> = {}): StoredChoice =>
  ({
    id: "c",
    intakeId: fx.NEWEST,
    createdAt: fx.at,
    kind: "picked",
    statement: "A",
    draftId: POSITIONING_ID,
    option: 1,
    ...over,
  }) as StoredChoice;
const personality = (positioning: string, draft?: object): StoredEntry =>
  fx.entry({
    id: "p",
    node: "identity-frame",
    kind: "given",
    createdAt: fx.at,
    payload: {
      axes: fx.AXES,
      person: "calm, clear, warm",
      never: "loud",
      ...(draft === undefined ? {} : { draft }),
      on: { positioning },
    },
  });
const ON = { axes: fx.AXES, person: "calm, clear, warm", never: "loud" };
const idea = (positioning: string, draft?: object, remember?: string): StoredEntry =>
  fx.entry({
    id: "i",
    node: "core-idea",
    kind: "written",
    createdAt: fx.at,
    payload: {
      statement: "one",
      ...(remember === undefined ? {} : { remember }),
      ...(draft === undefined ? {} : { draft }),
      on: { positioning, personality: ON },
    },
  });
const colour = (positioning: string): StoredEntry =>
  fx.entry({
    id: "k",
    node: "color",
    kind: "own",
    createdAt: fx.at,
    payload: {
      hex: "#2E3A87",
      name: "name 2",
      draft: { id: COLOUR_ID, option: 2, as: "picked" },
      on: { positioning, personality: ON, coreIdea: "one" },
    },
  });

const board = (choice: StoredChoice | null, entries: StoredEntry[]): SavedBusiness => ({
  ...fx.project("open", entries),
  positioning: { intakeId: fx.NEWEST, choice, draft: null },
  brandDraft,
  pickedColorDraft: colourDraft,
  draftModels: { [POSITIONING_ID]: "stand-in/model" },
});
const AS_PICKED = { id: BRAND_ID, as: "picked" };
const IDEA_PICKED = { id: BRAND_ID, option: 1, as: "picked" };
/** Everything theirs, and all of it made on another positioning than the one of now. */
const MOVED = board(chose({ statement: "B", option: 2 }), [
  personality("A", AS_PICKED),
  idea("A", IDEA_PICKED, "the smell of it"),
  colour("A"),
  ...fx.VISUAL,
]);

const is = (view: BusinessView, id: RunNodeId) =>
  id === "positioning"
    ? view.positioning.standing.is
    : view.foundation.find((n) => n.id === id)?.standing.is;
const controls = (view: BusinessView, id: RunNodeId): readonly string[] =>
  id === "positioning"
    ? view.positioning.controls
    : (view.foundation.find((n) => n.id === id)?.controls ?? []);
const nodeOf = (view: BusinessView, id: RunNodeId) => view.foundation.find((n) => n.id === id);

/** What the server does with the press: its checks, its stored form, then the board read again. */
function kept(saved: SavedBusiness, id: RunNodeId): SavedBusiness {
  const view = toBusinessView(saved);
  const request = keepRequestOf(view, id);
  if (request === null) throw new Error(`no request for ${id}`);
  if (request.to === "logo") {
    const picked = saved.logo?.picked ?? null;
    const frame = logoFrameOf(view);
    if (picked === null || frame.status !== "ready") throw new Error("no pick to keep");
    expect(request.draftId).toBe(picked.draftId);
    const against = keptFrameOf(picked.frame, frame);
    return {
      ...saved,
      logo: { newest: saved.logo?.newest ?? null, picked: { ...picked, against } },
    };
  }
  if (request.to === "positioning") {
    const checked = checkChoice({ projectId: PROJECT, ...request.choice });
    if (!checked.ok) throw new Error(JSON.stringify(checked.problems));
    const { choice } = checked;
    if (choice.kind !== "edited" && choice.kind !== "written") throw new Error(choice.kind);
    const from = choice.kind === "edited" ? positioningDraft.options[choice.option - 1] : undefined;
    const row = chose({
      createdAt: LATER,
      kind: from === undefined ? "written" : settleEdit(from.statement, choice.statement),
      statement: choice.statement,
      draftId: choice.kind === "edited" ? choice.draftId : null,
      option: choice.kind === "edited" ? choice.option : null,
    } as Partial<StoredChoice>);
    return { ...saved, positioning: { intakeId: fx.NEWEST, choice: row, draft: null } };
  }
  const checked = checkEntry({ projectId: PROJECT, ...request.entry });
  if (!checked.ok) throw new Error(JSON.stringify(checked.problems));
  const entries = saved.foundation ?? [];
  const newest = newestByNode(entries);
  const now = colourBasisNow(saved.positioning?.choice?.statement ?? null, newest, brandDraft);
  const payload = storedPayloadOf(checked.entry, {
    draft: brandDraft,
    named: null,
    positioning: now.positioning,
    personality: personalityNow(newest, brandDraft),
    newest,
    color: { atHand: null, saved: colourDraft, coreIdea: now.coreIdea },
  });
  if (payload === null) throw new Error("not-found");
  const { node, kind } = checked.entry;
  return {
    ...saved,
    foundation: [...entries, fx.entry({ id: `z-${node}`, node, kind, payload, createdAt: LATER })],
  };
}

describe("keepRequestOf (ORV-381 row 13)", () => {
  it("keeps a positioning of older answers with its words, label and model, and clears the board behind it", () => {
    for (const over of [
      {},
      { kind: "edited", statement: "A, in my words" },
      { kind: "written", statement: "Mine", draftId: null, option: null },
    ] as Partial<StoredChoice>[]) {
      const text = over.statement ?? "A";
      const before = board(chose({ intakeId: fx.OLDER, ...over }), [
        personality(text, AS_PICKED),
        idea(text, IDEA_PICKED),
      ]);
      expect(is(toBusinessView(before), "positioning")).toBe("changed");
      expect(is(toBusinessView(before), "core-idea")).toBe("changed");
      // While it is out of date its label says so, and no model is named under it.
      expect(toBusinessView(before).positioning.statement).toMatchObject({
        label: "business.positioning.stale",
        modelId: null,
      });
      const after = toBusinessView(kept(before, "positioning"));
      expect(after.positioning.statement).toMatchObject({
        text,
        label: `business.positioning.by.${over.kind === "written" ? "own" : (over.kind ?? "picked")}`,
        modelId: over.kind === "written" ? null : "stand-in/model",
      });
      expect(is(after, "positioning")).toBe("person");
      // One press clears what rested on the same words.
      expect(is(after, "identity-frame")).toBe("person");
      expect(is(after, "core-idea")).toBe("person");
      expect(keepRequestOf(after, "positioning")).toBeNull();
    }
  });

  it("keeps the personality, the core idea and the colour with their values, label and model", () => {
    const before = toBusinessView(MOVED);
    for (const id of ["identity-frame", "core-idea", "color"] as const) {
      expect(is(before, id), id).toBe("changed");
      const after = toBusinessView(kept(MOVED, id));
      expect(is(after, id), id).toBe("person");
      expect(controls(after, id)).not.toContain("keep");
      const [was, now] = [nodeOf(before, id), nodeOf(after, id)];
      if (was?.id === "identity-frame" && now?.id === "identity-frame") {
        expect([now.axes, now.person, now.never, now.by]).toEqual([
          was.axes,
          was.person,
          was.never,
          was.by,
        ]);
        expect(now.by).toEqual({
          label: "business.positioning.by.picked",
          modelId: "stand-in/model",
        });
      } else if (was?.id === "core-idea" && now?.id === "core-idea") {
        expect([now.statement, now.remember]).toEqual([was.statement, was.remember]);
        expect(now.remember).toBe("the smell of it");
      } else if (was?.id === "color" && now?.id === "color") {
        expect([now.carried?.hex, now.carried?.name, now.by]).toEqual([
          "#2E3A87",
          "name 2",
          was.by,
        ]);
        expect(now.carried?.from).toBe("picked");
      }
    }
  });

  it("names the draft and option the colour was picked from", () => {
    expect(keepRequestOf(toBusinessView(MOVED), "color")).toEqual({
      to: "foundation",
      entry: {
        node: "color",
        kind: "own",
        payload: { hex: "#2E3A87", draft: { id: COLOUR_ID, option: 2 } },
      },
    });
  });

  it("sends no empty person, never or remember where the answer has none", () => {
    const bare = fx.entry({
      id: "p",
      node: "identity-frame",
      kind: "given",
      createdAt: fx.at,
      payload: { axes: fx.AXES, on: { positioning: "A" } },
    });
    const view = toBusinessView(board(chose({ statement: "B", option: 2 }), [bare, idea("A")]));
    expect(keepRequestOf(view, "identity-frame")).toEqual({
      to: "foundation",
      entry: { node: "identity-frame", kind: "given", payload: { axes: fx.AXES } },
    });
    expect(keepRequestOf(view, "core-idea")).toEqual({
      to: "foundation",
      entry: { node: "core-idea", kind: "written", payload: { statement: "one" } },
    });
  });

  it("keeps a picked logo that was drawn from another name", () => {
    const frame = fx.readyFrameOf(fx.DONE);
    const round = fx.logoRound({ ...frame, name: "Old" });
    const before = fx.withLogo(fx.DONE, { newest: round, picked: fx.logoPick(round, 1) });
    expect(is(toBusinessView(before), "logo-mark")).toBe("changed");
    const after = toBusinessView(kept(before, "logo-mark"));
    expect(is(after, "logo-mark")).toBe("person");
    expect(keepRequestOf(after, "logo-mark")).toBeNull();
    // A picture nobody picked needs none: "Use this one" does it.
    const carried = toBusinessView(fx.withLogo(fx.DONE, { newest: round, picked: null }));
    expect(is(carried, "logo-mark")).toBe("changed");
    expect(controls(carried, "logo-mark")).not.toContain("keep");
    expect(keepRequestOf(carried, "logo-mark")).toBeNull();
  });

  it("offers nothing after the positioning while the positioning is out of date itself", () => {
    const view = toBusinessView(
      board(chose({ intakeId: fx.OLDER, statement: "B", option: 2 }), MOVED.foundation ?? []),
    );
    expect(controls(view, "positioning")).toContain("keep");
    for (const id of ["identity-frame", "core-idea", "color"] as const) {
      expect(is(view, id), id).toBe("changed");
      expect(controls(view, id), id).not.toContain("keep");
      expect(keepRequestOf(view, id), id).toBeNull();
    }
  });

  it("offers none for a drafted node, a current one, an own colour, or a pick whose draft is not read", () => {
    const drafted = toBusinessView(board(chose({ statement: "B", option: 2 }), []));
    expect(is(drafted, "core-idea")).toBe("changed");
    expect(controls(drafted, "core-idea")).not.toContain("keep");
    const current = toBusinessView(board(chose(), [personality("A"), idea("A"), colour("A")]));
    for (const id of ["positioning", "identity-frame", "core-idea", "color", "name"] as const) {
      expect(keepRequestOf(current, id), id).toBeNull();
    }
    const unread = toBusinessView({ ...MOVED, pickedColorDraft: null });
    expect(is(unread, "color")).toBe("changed");
    expect(controls(unread, "color")).not.toContain("keep");
  });
});
