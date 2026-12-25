import { describe, expect, it } from "vitest";
import type { StoredColorDraft } from "./color-draft";
import type { StoredBrandDraft } from "./brand-draft";
import {
  brandDraftRestsOn,
  draftedPersonality,
  samePersonality,
  type StoredEntry,
} from "./foundation";
import * as fx from "./guidebook-fixtures";
import { guidebookOf } from "./guidebook";
import { logoFrameOf, type LogoFrameReady } from "./logo-image";
import type { StoredChoice, StoredDraft } from "./positioning";
import { RUN_STEP_IDS, type RunEvent, type RunNodeId, type RunStepId } from "./run";
import { colourMoved, keptFrameOf, scriptsDraftOf, stepOffered } from "./standing";
import {
  toBusinessView,
  type BusinessView,
  type FoundationNode,
  type SavedBusiness,
  type StoredLogoPick,
  type StoredLogoRound,
} from "./view";

// ORV-368 T1, tech notes section 13: rows 2, 3, 7, 8, 10, 11 and 12 at the engine. Stand-in words
// only; none is a real brand.

const NOW = 1_000_000_000;
const made = {
  intakeId: fx.NEWEST,
  modelId: "stand-in/model",
  adapter: { id: "a", version: "1" },
  promptVersion: "p",
};
const positioningDraft: StoredDraft = {
  ...made,
  id: "pd",
  job: "positioning-draft",
  options: [
    { statement: "A", quotes: [] },
    { statement: "B", quotes: [] },
  ],
};
const brandDraft = (
  on: StoredBrandDraft["brand"]["on"] = { positioning: "A", personality: null },
): StoredBrandDraft => ({
  ...made,
  id: "bd",
  job: "brand-draft",
  options: ["one", "two", "three"].map((statement) => ({ statement, quotes: [] })),
  brand: {
    personality: {
      words: ["calm", "clear", "warm"],
      never: "loud",
      axes: fx.AXES as StoredBrandDraft["brand"]["personality"]["axes"],
    },
    on,
  },
});

const agreedOn = (statement: string): StoredChoice => ({
  id: "c",
  intakeId: fx.NEWEST,
  createdAt: fx.at,
  kind: "written",
  statement,
  draftId: null,
  option: null,
});

type Over = {
  choice?: StoredChoice | null;
  positioning?: boolean;
  brand?: StoredBrandDraft | null;
  entries?: StoredEntry[];
  intake?: Record<string, string>;
  name?: string;
  logo?: SavedBusiness["logo"];
  events?: RunEvent[];
};
const saved = (over: Over = {}): SavedBusiness => {
  const base = fx.project("open", over.entries ?? [], over.intake);
  return {
    ...base,
    project: { ...base.project, name: over.name ?? base.project.name },
    positioning: {
      intakeId: fx.NEWEST,
      choice: over.choice ?? null,
      draft: over.positioning === true ? positioningDraft : null,
    },
    brandDraft: over.brand ?? null,
    ...(over.logo === undefined ? {} : { logo: over.logo }),
    ...(over.events === undefined ? {} : { run: { events: over.events, now: NOW } }),
  };
};

const nodeOf = <I extends FoundationNode["id"]>(view: BusinessView, id: I) => {
  const node = view.foundation.find((n): n is Extract<FoundationNode, { id: I }> => n.id === id);
  if (node === undefined) throw new Error(`the view has no ${id}`);
  return node;
};
const standingOf = (view: BusinessView, id: RunNodeId) =>
  id === "positioning" ? view.positioning.standing : nodeOf(view, id).standing;
const IDS: RunNodeId[] = [
  "positioning",
  "identity-frame",
  "architecture",
  "name",
  "core-idea",
  "logo-type",
  "logo-mark",
  "color",
  "typography",
];
const table = (view: BusinessView) =>
  Object.fromEntries(
    IDS.map((id) => [id, `${standingOf(view, id).is} ${standingOf(view, id).by ?? "-"}`]),
  );

const DRAFTED: Over = { positioning: true, brand: brandDraft() };
const readyFrame = (over: Over): LogoFrameReady => {
  const frame = logoFrameOf(toBusinessView(saved(over)));
  if (frame.status !== "ready") throw new Error("the fixture frame is waiting");
  return frame;
};
const roundOf = (frame: LogoFrameReady): StoredLogoRound => fx.logoRound(frame);

const NONE_ALL = Object.fromEntries(IDS.map((id) => [id, "none -"]));
const AFTER_POSITIONING = {
  ...NONE_ALL,
  positioning: "draft ai",
  architecture: "draft rules",
  name: "draft form",
  "logo-type": "draft rules",
};
const AFTER_BRAND = {
  ...AFTER_POSITIONING,
  "identity-frame": "draft ai",
  "core-idea": "draft ai",
  typography: "draft rules",
};

describe("which nodes hold a value after each step (rows 2 and 3)", () => {
  it("holds nothing before a draft, then fills from left to right", () => {
    expect(table(toBusinessView(saved()))).toEqual(NONE_ALL);
    expect(table(toBusinessView(saved({ positioning: true })))).toEqual(AFTER_POSITIONING);
    expect(table(toBusinessView(saved(DRAFTED)))).toEqual(AFTER_BRAND);
    const drawn = saved({
      ...DRAFTED,
      logo: { newest: roundOf(readyFrame(DRAFTED)), picked: null },
    });
    expect(table(toBusinessView(drawn))).toEqual({ ...AFTER_BRAND, "logo-mark": "draft ai" });
  });

  it("counts the nodes of the run from the same standings", () => {
    const filled = (over: Over) => toBusinessView(saved({ ...over, events: [] })).run?.filled;
    expect(filled({})).toBe(0);
    expect(filled({ positioning: true })).toBe(4);
    expect(filled(DRAFTED)).toBe(7);
    const logo = { newest: roundOf(readyFrame(DRAFTED)), picked: null };
    expect(filled({ ...DRAFTED, logo })).toBe(8);
  });

  it("says person for what the person answered, and rules for what follows from it", () => {
    const view = toBusinessView(
      saved({ choice: agreedOn("A"), entries: [...fx.FOUNDATION_A, ...fx.VISUAL] }),
    );
    expect(table(view)).toEqual({
      positioning: "person person",
      "identity-frame": "person person",
      architecture: "person rules",
      name: "person person",
      "core-idea": "person person",
      "logo-type": "person rules",
      "logo-mark": "none -",
      color: "person rules",
      typography: "person rules",
    });
  });

  it("puts no drafted value in a field a person's answer lives in, and no done item in the book", () => {
    const view = toBusinessView(saved(DRAFTED));
    expect(view.positioning.statement).toBeNull();
    expect(nodeOf(view, "identity-frame")).toMatchObject({ person: null, axes: null, by: null });
    expect(nodeOf(view, "architecture")).toMatchObject({ value: null, subBrands: null });
    expect(nodeOf(view, "name").name).toBeNull();
    expect(nodeOf(view, "core-idea").statement).toBeNull();
    expect(nodeOf(view, "logo-type")).toMatchObject({ decision: null, appIcon: null });
    expect(nodeOf(view, "color").decisions).toBeNull();
    expect(nodeOf(view, "typography")).toMatchObject({ faces: null, scripts: null });
    expect(nodeOf(view, "architecture").drafted?.rule).toBe("architecture-derive-1");
    expect(nodeOf(view, "name").drafted).toBe("คลินิกฟัน");
    expect(nodeOf(view, "logo-type").drafted?.type).toBe("symbol-plus-name");
    expect(nodeOf(view, "color").drafted?.signature).toBeNull();
    expect(nodeOf(view, "typography").drafted?.pairing).toBe(true);
    const book = guidebookOf(view);
    for (const item of [...book.foundation, ...book.visual]) expect(item.status).toBe("open");
  });

  it("nulls the drafted value once it comes from answers alone", () => {
    const view = toBusinessView(
      saved({ choice: agreedOn("A"), entries: [...fx.FOUNDATION_A, ...fx.VISUAL] }),
    );
    for (const id of ["architecture", "name", "logo-type", "color", "typography"] as const) {
      expect(nodeOf(view, id).drafted, id).toBeNull();
    }
  });

  it("drafts a rule-made value over an answer that waits on a drafted node", () => {
    const view = toBusinessView(saved({ positioning: true, entries: [fx.ARCHITECTURE(false)] }));
    expect(nodeOf(view, "architecture").value).toBeNull();
    expect(nodeOf(view, "architecture").drafted).not.toBeNull();
    expect(standingOf(view, "architecture")).toMatchObject({ is: "draft", by: "rules" });
  });
});

describe("greys alone are no colour (colour-carry-2)", () => {
  const color = (entries: StoredEntry[]) =>
    standingOf(toBusinessView(saved({ choice: agreedOn("A"), entries })), "color");
  const OWN = fx.entry({
    id: "o",
    node: "color",
    kind: "own",
    payload: { hex: "#7A22C7" },
    createdAt: fx.at,
  });

  it("holds nothing until competitors' colours or an own colour are given", () => {
    expect(color([fx.PERSONALITY()])).toMatchObject({ is: "none", by: null });
    expect(color([fx.PERSONALITY(), fx.LINEUP()])).toMatchObject({ is: "person", by: "rules" });
    expect(color([fx.PERSONALITY(), OWN])).toMatchObject({ is: "person", by: "person" });
  });

  // ORV-364 draws in the brand's colour and names it while it is a draft. An own colour is the
  // person's and no draft, whatever the rules have decided (ORV-363 tech notes sections 5 and 8).
  const framed = (entries: StoredEntry[]) =>
    readyFrame({ choice: agreedOn("A"), entries: [...fx.FOUNDATION_A, ...entries] });

  it("draws in the own colour, no draft, though the rules decide no signature", () => {
    const frame = framed([OWN]);
    expect(frame).toMatchObject({ colour: "#7A22C7", signature: null });
    expect(frame.drafts ?? []).not.toContain("color");
  });

  it("guesses no colour from the personality alone", () => {
    const frame = framed([]);
    expect(frame.signature).toBeNull();
    expect(frame.colour).toBeUndefined();
    expect(frame.madeWithout).toContain("color");
    expect(frame.drafts ?? []).not.toContain("color");
  });

  it.each([
    ["competitors' colours", [fx.LINEUP()]],
    ["competitors' colours and an own colour", [fx.LINEUP(), OWN]],
  ])("names no color in the drafts once the rules decide it, with %s", (_name, entries) => {
    const frame = framed(entries);
    expect(frame.colour).toMatch(/^#[0-9A-F]{6}$/);
    expect(frame.drafts ?? []).not.toContain("color");
  });

  it("names no color in the drafts of a frame drawn black on white, which holds no family", () => {
    const entries = [
      fx.PERSONALITY_SKIPPED(),
      fx.ARCHITECTURE(false),
      fx.NAME(),
      fx.IDEA("written"),
    ];
    const frame = readyFrame({ choice: agreedOn("A"), entries });
    expect(frame.signature).toBeNull();
    expect(frame.madeWithout).toContain("color");
    expect(frame.drafts ?? []).not.toContain("color");
  });
});

describe("a stand-in never replaces an answer or a skip", () => {
  it("leaves every answered node with the person's own value in both readings", () => {
    const entries = [
      fx.PERSONALITY(),
      fx.NAME("Other"),
      fx.LOGO_TYPE(true),
      fx.TYPOGRAPHY("latin"),
    ];
    const view = toBusinessView(saved({ ...DRAFTED, entries }));
    expect(nodeOf(view, "logo-type").drafted?.reasons).toContain("appIcon");
    expect(nodeOf(view, "typography").faces?.pairing).toBe(false);
    expect(nodeOf(view, "typography").drafted).toBeNull();
    expect(logoFrameOf(view)).toMatchObject({ name: "Other", logoType: "symbol-plus-name" });
  });

  it("leaves a skipped personality and core idea as the person's", () => {
    const view = toBusinessView(
      saved({ ...DRAFTED, entries: [fx.PERSONALITY_SKIPPED(), fx.IDEA("skipped")] }),
    );
    expect(standingOf(view, "identity-frame")).toMatchObject({ is: "person", by: "person" });
    expect(standingOf(view, "core-idea")).toMatchObject({ is: "person", by: "person" });
    expect(logoFrameOf(view)).toMatchObject({ coreIdea: { skipped: true }, signature: null });
  });

  it("holds the logo type and an undrawn logo with sub-brands, and says the person answered", () => {
    const view = toBusinessView(saved({ ...DRAFTED, entries: [fx.ARCHITECTURE(true)] }));
    expect(standingOf(view, "architecture")).toMatchObject({ is: "person", by: "person" });
    expect(standingOf(view, "name")).toMatchObject({ is: "draft", by: "form" });
    expect(standingOf(view, "logo-type").is).toBe("none");
    expect(logoFrameOf(view)).toEqual({ status: "waiting", waitingFor: ["logo-type"] });
  });

  it("gives no name from a form name past 60 characters, and the logo waits", () => {
    const view = toBusinessView(saved({ ...DRAFTED, name: "n".repeat(61) }));
    expect(standingOf(view, "name").is).toBe("none");
    expect(logoFrameOf(view).status).toBe("waiting");
    expect(standingOf(toBusinessView(saved({ ...DRAFTED, name: "n".repeat(60) })), "name").is).toBe(
      "draft",
    );
  });

  it("goes on as after a skip with no value answer: no positioning, the rest drafted", () => {
    const view = toBusinessView(
      saved({ brand: brandDraft({ positioning: null }), intake: { idea: "i" } }),
    );
    expect(table(view)).toEqual({ ...AFTER_BRAND, positioning: "none -" });
  });

  it("reads Thai from a letter of a name or an answer, else Latin alone", () => {
    const intake = { version: "intake-1" as const, idea: "coffee" };
    expect(scriptsDraftOf(["Shop"], intake)).toBe("latin");
    expect(scriptsDraftOf(["Shop", "ร้าน"], intake)).toBe("thai-latin");
    expect(scriptsDraftOf(["Shop"], { ...intake, value: "คั่วสด" })).toBe("thai-latin");
    expect(scriptsDraftOf(["Shop ฿ ๑"], intake)).toBe("latin");
  });
});

describe("the logo type's stand-in (R6, changed on 2026-12-24)", () => {
  const logoType = (over: Over) => nodeOf(toBusinessView(saved(over)), "logo-type");

  it("drafts a symbol with the name for a short name, and the question stays open", () => {
    const node = logoType(DRAFTED);
    expect(node.drafted).toMatchObject({ type: "symbol-plus-name", reasons: ["book"] });
    expect(node).toMatchObject({ decision: null, appIcon: null });
    expect(node.controls).toContain("answer");
    expect(node.standing).toMatchObject({ is: "draft", by: "rules" });
    expect(readyFrame(DRAFTED)).toMatchObject({ logoType: "symbol-plus-name" });
    expect(readyFrame(DRAFTED).drafts).toContain("logo-type");
  });

  // Review S10: the answer no gives a long name a symbol too, so `book` says nothing there.
  it("gives a long name its own reason alone", () => {
    const node = logoType({ ...DRAFTED, name: "n".repeat(13) });
    expect(node.drafted).toMatchObject({ type: "symbol-plus-name", reasons: ["longName"] });
    expect(node.controls).toContain("answer");
  });

  it("leaves a long name the person gave as the rules decide it, with no book", () => {
    const node = logoType({
      choice: agreedOn("A"),
      entries: [fx.ARCHITECTURE(false), fx.NAME("n".repeat(13))],
    });
    expect(node.decision?.reasons).toEqual(["longName"]);
    expect(node.drafted).toBeNull();
  });

  it.each([
    [false, "wordmark", ["wordmark"]],
    [true, "symbol-plus-name", ["appIcon"]],
  ])("gives way to the person's answer %s", (answer, type, reasons) => {
    const entries = [fx.ARCHITECTURE(false), fx.NAME("Other"), fx.LOGO_TYPE(answer)];
    const node = logoType({ choice: agreedOn("A"), entries });
    expect(node.decision).toMatchObject({ type, reasons });
    expect(node.drafted).toBeNull();
    // Also while the answer waits on a node that is still a draft.
    const waiting = logoType({ ...DRAFTED, entries: [fx.LOGO_TYPE(answer)] });
    expect(waiting.drafted).toMatchObject({ type, reasons });
  });

  it("stands the same way after the person skips the positioning", () => {
    const view = toBusinessView(
      saved({ brand: brandDraft({ positioning: null }), intake: { idea: "i" } }),
    );
    expect(nodeOf(view, "logo-type").drafted?.reasons).toEqual(["book"]);
  });

  it("marks a round drawn from the name alone as changed, with a way to draw again", () => {
    const round = roundOf({ ...readyFrame(DRAFTED), logoType: "wordmark" });
    const view = toBusinessView(saved({ ...DRAFTED, logo: { newest: round, picked: null } }));
    expect(standingOf(view, "logo-mark")).toMatchObject({ is: "changed", by: "ai", again: "logo" });
  });
});

describe("a failed step (row 7)", () => {
  it("leaves architecture, name and logo type with a value when brand failed", () => {
    const events: RunEvent[] = [
      { kind: "started", steps: ["positioning", "brand", "logo"], at: 1 },
      { kind: "claimed", id: "c1", step: "brand", by: "run", at: NOW - 1_000 },
      { kind: "ended", claimId: "c1", outcome: "ai-failed", retryAt: null, at: NOW - 500 },
    ];
    const view = toBusinessView(saved({ positioning: true, events }));
    expect(view.run?.steps.map((s) => `${s.id} ${s.state}`)).toEqual([
      "positioning filled",
      "brand failed",
      "verbal waiting",
      "color waiting",
      "logo waiting",
    ]);
    expect(nodeOf(view, "architecture").drafted).not.toBeNull();
    expect(nodeOf(view, "name").drafted).not.toBeNull();
    expect(nodeOf(view, "logo-type").drafted).not.toBeNull();
    for (const id of ["identity-frame", "core-idea", "color", "typography"] as const) {
      expect(standingOf(view, id).is, id).toBe("none");
    }
  });
});

describe("what a node waits for the person to agree (row 8)", () => {
  const waits = (over: Over) => {
    const view = toBusinessView(saved(over));
    return Object.fromEntries(IDS.map((id) => [id, standingOf(view, id).waitsFor]));
  };
  const every = (gates: string[], logo: string[]) =>
    Object.fromEntries(
      IDS.map((id) => [id, id === "positioning" ? [] : id === "logo-mark" ? logo : gates]),
    );

  it("lists both gates with none agreed, one with positioning agreed, none with both", () => {
    expect(waits(DRAFTED)).toEqual(every(["positioning"], ["positioning", "core-idea"]));
    expect(waits({ ...DRAFTED, choice: agreedOn("A") })).toEqual(every([], ["core-idea"]));
    expect(waits({ ...DRAFTED, choice: agreedOn("A"), entries: [fx.IDEA("written")] })).toEqual(
      every([], []),
    );
  });

  it("does not list a gate the person skipped", () => {
    expect(waits({ ...DRAFTED, choice: fx.choice("skipped", fx.NEWEST) })).toEqual(
      every([], ["core-idea"]),
    );
    expect(waits({ ...DRAFTED, entries: [fx.IDEA("skipped")] })).toEqual(
      every(["positioning"], ["positioning"]),
    );
  });
});

describe("out of date, and again (row 10)", () => {
  const two = (over: Over) => {
    const view = toBusinessView(saved(over));
    return (["identity-frame", "core-idea"] as const).map((id) => {
      const s = standingOf(view, id);
      return `${s.is} ${s.by} ${s.again}`;
    });
  };
  const personality = (positioning: string, axes = fx.AXES): StoredEntry =>
    fx.entry({
      id: "p",
      node: "identity-frame",
      kind: "given",
      payload: { axes, on: { positioning } },
      createdAt: fx.at,
    });
  const idea = (positioning: string, axes: typeof fx.AXES | null = fx.AXES): StoredEntry =>
    fx.entry({
      id: "i",
      node: "core-idea",
      kind: "written",
      payload: {
        statement: "s",
        on: { positioning, personality: axes === null ? null : { axes } },
      },
      createdAt: fx.at,
    });
  const COOL = { ...fx.AXES, warm: 0 };

  it("marks both drafts when another positioning than the one rested on is agreed, and back", () => {
    const moved = { ...DRAFTED, choice: agreedOn("B") };
    expect(two(moved)).toEqual(["changed ai brand", "changed ai brand"]);
    expect(two({ ...DRAFTED, choice: agreedOn("A") })).toEqual(["draft ai null", "draft ai null"]);
  });

  it("offers a call for the answered core idea only while the draft is stale too, and never for the answered personality (ORV-374 D28)", () => {
    const answers = { entries: [personality("A"), idea("A")], choice: agreedOn("B") };
    expect(two({ ...DRAFTED, ...answers })).toEqual([
      "changed person null",
      "changed person brand",
    ]);
    const redrafted = brandDraft({ positioning: "B", personality: { axes: fx.AXES as never } });
    expect(two({ ...answers, brand: redrafted, positioning: true })).toEqual([
      "changed person null",
      "changed person null",
    ]);
  });

  it("marks the core idea alone after another personality", () => {
    const view = two({
      positioning: true,
      choice: agreedOn("A"),
      entries: [personality("A", COOL), idea("A")],
    });
    expect(view).toEqual(["person person null", "changed person brand"]);
    expect(two({ ...DRAFTED, entries: [personality("A", COOL)] })).toEqual([
      "person person null",
      "changed ai brand",
    ]);
  });

  it("marks no draft that rested on no personality when the person skips it", () => {
    expect(two({ ...DRAFTED, entries: [fx.PERSONALITY_SKIPPED()] })).toEqual([
      "person person null",
      "draft ai null",
    ]);
  });

  it("marks a positioning agreed on older answers", () => {
    const stale = { ...fx.choice("written", fx.OLDER) };
    expect(standingOf(toBusinessView(saved({ choice: stale })), "positioning")).toMatchObject({
      is: "changed",
      by: "person",
      again: null,
    });
  });

  const DONE: Over = {
    choice: agreedOn("A"),
    entries: [...fx.FOUNDATION_A, ...fx.VISUAL],
  };
  const logoOf = (over: Over, drawn: Partial<LogoFrameReady>, picked: boolean) => {
    const round = roundOf({ ...readyFrame(over), ...drawn });
    const logo = { newest: round, picked: picked ? fx.logoPick(round, 1) : null };
    const { is, by, again } = standingOf(toBusinessView(saved({ ...over, logo })), "logo-mark");
    return `${is} ${by} ${again}`;
  };

  it.each([
    ["the name", { name: "Other" }],
    ["the core idea", { coreIdea: { skipped: false, statement: "other" } }],
    ["a core idea now skipped", { coreIdea: { skipped: true } }],
    ["the logo type", { logoType: "symbol-plus-name" }],
    ["the colour", { colour: "#000000" }],
    ["the letter style", { displayStyle: "looped" }],
  ] satisfies Array<[string, Partial<LogoFrameReady>]>)(
    "marks the pick and the carried picture drawn with another of %s",
    (_name, drawn) => {
      expect(logoOf(DONE, drawn, true)).toBe("changed person logo");
      expect(logoOf(DONE, drawn, false)).toBe("changed ai logo");
    },
  );

  it("marks nothing for a logo drawn without a colour or a letter style, or drawn as now", () => {
    expect(logoOf(DONE, {}, true)).toBe("person person null");
    expect(logoOf(DONE, { signature: null }, true)).toBe("person person null");
    expect(logoOf(DONE, { displayStyle: null }, false)).toBe("draft ai null");
  });

  it("compares the hex of a picture that has one, and never a family", () => {
    // A picture with a hex is compared by it alone.
    expect(logoOf(DONE, { signature: "magenta" }, true)).toBe("person person null");
    // A picture drawn before the frame held a hex is never marked for its colour (tech notes
    // section 7), whatever the brand has now: its own family, another one, or none.
    const older: Partial<LogoFrameReady> = { colour: undefined as unknown as string };
    for (const signature of ["lime", "magenta", null] as const) {
      expect(logoOf(DONE, { ...older, signature }, true)).toBe("person person null");
      expect(logoOf(DONE, { ...older, signature }, false)).toBe("draft ai null");
    }
  });

  it("marks no older picture once the brand has a colour of its own", () => {
    const own = {
      node: "color",
      kind: "own",
      payload: { hex: "#1F3A5F" },
      id: "own",
      createdAt: "2026-11-19T09:30:00.000Z",
    } as const;
    const over = { ...DONE, entries: [...(DONE.entries ?? []), fx.entry(own)] };
    const older = { colour: undefined as unknown as string, signature: "lime" as const };
    expect(readyFrame(over).colour).toBe("#1F3A5F");
    expect(logoOf(over, older, true)).toBe("person person null");
    expect(logoOf(over, older, false)).toBe("draft ai null");
  });

  it("keeps a logo already drawn while the frame waits", () => {
    const round = roundOf(readyFrame(DONE));
    const over = {
      choice: agreedOn("A"),
      entries: [fx.PERSONALITY(), fx.ARCHITECTURE(true), fx.NAME("Other"), fx.IDEA("written")],
      logo: { newest: round, picked: fx.logoPick(round, 1) as StoredLogoPick },
    };
    expect(standingOf(toBusinessView(saved(over)), "logo-mark")).toMatchObject({
      is: "person",
      again: null,
    });
  });
});

describe("logo-carry-1 (row 11)", () => {
  const round = roundOf(readyFrame(DRAFTED));
  const carried = (newest: StoredLogoRound, picked: StoredLogoPick | null = null) =>
    nodeOf(toBusinessView(saved({ ...DRAFTED, logo: { newest, picked } })), "logo-mark").drafted;

  it("carries the lowest variation of the round, the first one missing included", () => {
    const rest = { ...round, drafts: round.drafts.slice(1).reverse() };
    expect(carried(round)).toMatchObject({ variation: 0, roundId: "round-1" });
    expect(carried(rest)).toMatchObject({ variation: 1, draftId: "round-1-draft-1" });
  });

  it("carries nothing over a pick or from a round with no picture, and saves no pick", () => {
    expect(carried(round, fx.logoPick(round, 2))).toBeNull();
    expect(carried({ ...round, drafts: [] })).toBeNull();
    const view = toBusinessView(saved({ ...DRAFTED, logo: { newest: round, picked: null } }));
    expect(nodeOf(view, "logo-mark")).toMatchObject({ pick: null, state: "awaitingChoice" });
  });
});

describe("a project saved before this card (row 12)", () => {
  it("has no run in the view without events and a time", () => {
    expect(toBusinessView(saved(DRAFTED))).not.toHaveProperty("run");
  });

  it("starts nothing by itself and offers the run with its cost", () => {
    const run = toBusinessView(saved({ events: [] })).run;
    expect(run).toMatchObject({ state: "none", next: null });
    expect(run?.offer).toEqual({
      steps: ["positioning", "brand", "verbal", "color", "logo"],
      microUsd: 283_680,
      cents: 29,
    });
  });
});

// ORV-363 rows 7 and 9: when a colour is out of date.
describe("the colour's standing (ORV-363)", () => {
  const AT = fx.at;
  const personality = fx.PERSONALITY();
  const settled =
    personality.node === "identity-frame" && personality.kind === "given"
      ? personality.payload
      : (undefined as never);
  const basis = {
    positioning: "A",
    personality: settled,
    coreIdea: fx.IDEA_TEXT,
  };
  const colourDraft = (on: StoredColorDraft["brand"]["on"] = basis): StoredColorDraft => ({
    ...made,
    id: "0c000000-0000-4000-8000-000000000001",
    job: "color-draft",
    options: ["#2F6B4F", "#2E3A87"].map((hex) => ({
      hex,
      name: "n",
      reason: "r",
      quote: { answer: "idea", start: 0, end: 1, text: "i" },
    })),
    brand: { on },
  });
  const pick = (on: StoredColorDraft["brand"]["on"] = basis) =>
    fx.entry({
      id: "pick",
      node: "color",
      kind: "own",
      createdAt: AT,
      payload: {
        hex: "#2E3A87",
        name: "n",
        draft: { id: colourDraft().id, option: 2, as: "picked" },
        on,
      },
    });
  const NOW_ENTRIES = [personality, fx.IDEA("written")];
  const standing = (entries: StoredEntry[], draft: StoredColorDraft | null) => {
    const view = toBusinessView({
      ...saved({ choice: agreedOn("A"), entries }),
      colorDraft: draft,
    });
    const { is, by, again } = standingOf(view, "color");
    return `${is} ${by} ${again}`;
  };
  const CHANGES = [
    ["the positioning", { positioning: "B" }],
    ["the personality", { personality: { ...settled, axes: { ...settled.axes, warm: 0 } } }],
    ["the core idea", { coreIdea: "another" }],
  ] as const;

  it("a pick up to date is the person's", () => {
    expect(standing([...NOW_ENTRIES, pick()], null)).toBe("person person null");
  });

  it.each(CHANGES)("marks a pick when %s changed, and not once it is back", (_name, moved) => {
    const entries = [...NOW_ENTRIES, pick({ ...basis, ...moved })];
    expect(standing(entries, null)).toBe("changed person color");
    expect(standing([...NOW_ENTRIES, pick()], null)).toBe("person person null");
    // A stored draft for what holds now is offered already, so no new call.
    expect(standing(entries, colourDraft())).toBe("changed person null");
    expect(standing(entries, colourDraft({ ...basis, ...moved }))).toBe("changed person color");
  });

  it("a draft for what holds now is a draft", () => {
    expect(standing(NOW_ENTRIES, colourDraft())).toBe("draft ai null");
  });

  it.each(CHANGES)("marks a draft when %s changed, and not once it is back", (_name, moved) => {
    expect(standing(NOW_ENTRIES, colourDraft({ ...basis, ...moved }))).toBe("changed ai color");
    expect(standing(NOW_ENTRIES, colourDraft())).toBe("draft ai null");
  });

  it("never marks an own colour, which rested on nothing", () => {
    const own = fx.entry({
      id: "o",
      node: "color",
      kind: "own",
      createdAt: AT,
      payload: { hex: "#7A22C7" },
    });
    const moved = colourDraft({ ...basis, positioning: "B" });
    const entries = [...NOW_ENTRIES, own];
    expect(standing(entries, moved)).toBe(standing(entries, null));
    expect(standing(entries, moved)).toBe("person person null");
  });

  it("ignores a draft of another intake", () => {
    const other = { ...colourDraft(), intakeId: fx.OLDER };
    expect(standing(NOW_ENTRIES, other)).toBe(standing(NOW_ENTRIES, null));
  });
});

const offeredSteps = (over: Over) => {
  const view = toBusinessView(saved(over));
  return RUN_STEP_IDS.filter((step) => stepOffered(view, step));
};
const stateOfStep = (over: Over, step: RunStepId) =>
  toBusinessView(saved({ events: [], ...over })).run?.steps.find((s) => s.id === step)?.state;
const idea = (statement: string, on: object): StoredEntry =>
  fx.entry({
    id: "i-own",
    node: "core-idea",
    kind: "written",
    payload: { statement, on },
    createdAt: fx.at,
  });

describe("an answer of the person's own holds nothing back (review R1)", () => {
  const own = idea("Mine", { positioning: "A", personality: null });
  // With a colour of the person's too, so the colour holds back nothing.
  const colour = fx.entry({
    id: "o",
    node: "color",
    kind: "own",
    payload: { hex: "#7A22C7" },
    createdAt: fx.at,
  });
  const moved: Over = { ...DRAFTED, choice: agreedOn("B"), entries: [own, colour], events: [] };

  it("leaves the logo ready over a core idea of the person's that is out of date", () => {
    expect(standingOf(toBusinessView(saved(moved)), "core-idea")).toMatchObject({
      is: "changed",
      by: "person",
    });
    expect(stateOfStep(moved, "logo")).toBe("ready");
    expect(nodeOf(toBusinessView(saved(moved)), "logo-mark").controls).toContain("draw");
    expect(offeredSteps(moved)).toContain("logo");
  });

  it("holds the logo on a drafted core idea that is out of date, and offers neither draw nor again", () => {
    const stale: Over = { ...DRAFTED, choice: agreedOn("B"), events: [] };
    expect(stateOfStep(stale, "logo")).toBe("waiting");
    const logo = nodeOf(toBusinessView(saved(stale)), "logo-mark");
    expect(logo.controls).not.toContain("draw");
    expect(logo.standing.again).toBeNull();
    // The agreed positioning may be drafted again by the person's own press (ORV-381).
    expect(offeredSteps(stale)).toEqual(["positioning", "brand"]);
  });

  it("holds the logo there after a round too", () => {
    const round = roundOf(readyFrame(DRAFTED));
    const stale: Over = {
      ...DRAFTED,
      choice: agreedOn("B"),
      logo: { newest: round, picked: fx.logoPick(round, 1) },
    };
    const logo = nodeOf(toBusinessView(saved(stale)), "logo-mark");
    expect(logo.standing.again).toBeNull();
    expect(logo.controls).toEqual(["pick"]);
  });

  it("offers no draw or draft of a step that is running", () => {
    const events: RunEvent[] = [
      { kind: "claimed", id: "c", step: "brand", by: "person", at: NOW - 1 },
    ];
    const running: Over = { ...DRAFTED, choice: agreedOn("B"), events };
    expect(offeredSteps(running)).toEqual(["positioning"]);
    const view = toBusinessView(saved(running));
    expect(standingOf(view, "identity-frame").again).toBeNull();
    expect(standingOf(view, "core-idea").again).toBeNull();
  });

  it("offers no draft of the brand over a positioning with no statement", () => {
    const stale = { ...fx.choice("written", fx.OLDER) };
    const over: Over = {
      choice: stale,
      entries: [idea("Mine", { positioning: "Old", personality: null })],
    };
    expect(offeredSteps(over)).toEqual(["positioning"]);
  });

  it("offers a new set of a settled text step too, by the person's press alone (ORV-381)", () => {
    const done: Over = { choice: agreedOn("A"), entries: [...fx.FOUNDATION_A, ...fx.VISUAL] };
    // "Suggest colours" stands beside the rules' colour (tech notes section 5).
    // The words were never drafted, so their draft is offered too (ORV-376).
    expect(offeredSteps(done)).toEqual(["positioning", "brand", "verbal", "color", "logo"]);
  });
});

describe("a personality equals itself (review R3)", () => {
  const stored = { ...draftedPersonality(brandDraft()), person: "calm\tneighbour", never: "a\tb" };

  it("compares two stored values the same way on both sides", () => {
    expect(samePersonality(stored, stored)).toBe(true);
    expect(samePersonality(stored, { ...stored, person: "calm neighbour" })).toBe(false);
  });

  it("leaves a core idea drafted on it current", () => {
    const entries = [
      fx.entry({
        id: "p",
        node: "identity-frame",
        kind: "given",
        payload: { axes: stored.axes, person: "x", on: { positioning: "A" } },
        createdAt: fx.at,
      }),
    ];
    const [entry] = entries;
    if (entry?.node !== "identity-frame" || entry.kind !== "given") throw new Error("fixture");
    // A row as an older app stored it: the control character is in it.
    entry.payload.person = stored.person;
    const draft = brandDraft({ positioning: "A", personality: { ...stored } });
    delete (draft.brand.on.personality as { never?: string }).never;
    const view = toBusinessView(saved({ positioning: true, brand: draft, entries }));
    expect(standingOf(view, "core-idea")).toMatchObject({ is: "draft", again: null });
  });
});

describe("whether a brand draft rests on what is now (review R5)", () => {
  const draft = brandDraft();
  const drafted = draftedPersonality(draft);

  it.each([
    ["no personality given", null, true],
    ["its own personality taken word for word", drafted, true],
    ["another personality", { ...drafted, person: "bold" }, false],
  ])("a draft made with no personality: %s", (_name, personality, rests) => {
    expect(brandDraftRestsOn(draft, { positioning: "A", personality })).toBe(rests);
  });

  it.each([
    ["the same", drafted, true],
    ["none now", null, false],
    ["another", { ...drafted, person: "bold" }, false],
  ])("a draft made with one: %s", (_name, personality, rests) => {
    const made = brandDraft({ positioning: "A", personality: drafted });
    expect(brandDraftRestsOn(made, { positioning: "A", personality })).toBe(rests);
  });

  it("never rests on another positioning", () => {
    expect(brandDraftRestsOn(draft, { positioning: "B", personality: null })).toBe(false);
  });
});

describe("a logo already drawn again (review R4)", () => {
  const DONE: Over = { choice: agreedOn("A"), entries: [...fx.FOUNDATION_A, ...fx.VISUAL] };
  const old = roundOf({ ...readyFrame(DONE), name: "Other" });
  const fresh = fx.logoRound(readyFrame(DONE));
  const logo = (newest: StoredLogoRound) =>
    nodeOf(
      toBusinessView(saved({ ...DONE, logo: { newest, picked: fx.logoPick(old, 1) } })),
      "logo-mark",
    );

  it("offers no again while the newest round rests on the frame of now", () => {
    expect(logo(old).standing).toMatchObject({ is: "changed", again: "logo" });
    expect(logo(fresh).standing).toMatchObject({ is: "changed", again: null });
    expect(logo({ ...fresh, drafts: [] }).standing.again).toBe("logo");
  });
});

// ORV-381: what stands is dated, so a press that failed before it is over.
describe("a failed press and the answer or draft saved after it (ORV-381)", () => {
  const T = Date.parse(fx.at);
  const dated = { createdAt: fx.at };
  const words = fx.entry({
    id: "v",
    node: "verbal-vision",
    kind: "given",
    payload: {
      vision: "Ours",
      on: { positioning: "A", personality: null, coreIdea: null, answers: "0123abcd", name: null },
    },
    createdAt: fx.at,
  });
  const colour = fx.entry({
    id: "k",
    node: "color",
    kind: "own",
    payload: { hex: "#7A22C7" },
    createdAt: fx.at,
  });
  const round = roundOf(readyFrame(DRAFTED));
  // The only thing dated on each board is what the row names; the drafts beside it say no time.
  const BOARDS: Array<[string, RunStepId, SavedBusiness]> = [
    ["the choice", "positioning", saved({ ...DRAFTED, choice: agreedOn("A") })],
    [
      "a positioning draft",
      "positioning",
      {
        ...saved(DRAFTED),
        positioning: {
          intakeId: fx.NEWEST,
          choice: null,
          draft: { ...positioningDraft, ...dated },
        },
      },
    ],
    [
      "the personality",
      "brand",
      saved({ ...DRAFTED, entries: [{ ...fx.PERSONALITY(), createdAt: fx.at }] }),
    ],
    [
      "the core idea",
      "brand",
      saved({ ...DRAFTED, entries: [idea("Mine", { positioning: "A", personality: null })] }),
    ],
    ["a brand draft", "brand", saved({ ...DRAFTED, brand: { ...brandDraft(), ...dated } })],
    ["the words", "verbal", saved({ ...DRAFTED, entries: [words] })],
    ["a colour", "color", saved({ ...DRAFTED, entries: [colour] })],
    ["a round", "logo", saved({ ...DRAFTED, logo: { newest: round, picked: null } })],
    [
      "a pick",
      "logo",
      saved({
        ...DRAFTED,
        logo: {
          newest: { ...round, createdAt: new Date(0).toISOString() },
          picked: fx.logoPick(round, 1),
        },
      }),
    ],
  ];

  it.each(BOARDS)("%s ends the reason of an older press, and not of a newer one", (_n, id, on) => {
    const reasonAt = (at: number) =>
      toBusinessView({
        ...on,
        run: {
          now: T + 10,
          events: [
            { kind: "claimed", id: "c", step: id, by: "person", at },
            { kind: "ended", claimId: "c", outcome: "ai-failed", retryAt: null, at: at + 1 },
          ],
        },
      }).run?.steps.find((step) => step.id === id);
    expect(reasonAt(T - 5)).toMatchObject({ state: "filled", reason: null });
    expect(reasonAt(T + 5)).toMatchObject({ state: "filled", reason: "ai-failed" });
  });
});

// ORV-381 `keep-1`: a pick is compared with the frame it was made against.
describe("a logo that was kept (ORV-381)", () => {
  const DONE: Over = { choice: agreedOn("A"), entries: [...fx.FOUNDATION_A, ...fx.VISUAL] };
  const now = readyFrame(DONE);
  const without = (frame: LogoFrameReady): LogoFrameReady => {
    const rest = { ...frame };
    delete rest.colour;
    return rest;
  };
  const FRAMES: LogoFrameReady[] = [
    now,
    without(now),
    { ...now, displayStyle: null },
    { ...without(now), displayStyle: null },
    { ...now, colour: "#000000" },
    { ...now, displayStyle: "looped" },
    { ...now, name: "Other", logoType: "symbol-plus-name" },
    { ...now, coreIdea: { skipped: true } },
    { ...now, coreIdea: { skipped: false, statement: "other" } },
  ];
  const standingAfter = (drawn: LogoFrameReady, against: LogoFrameReady | null, over = DONE) => {
    const round = roundOf(drawn);
    const picked = { ...fx.logoPick(round, 1), against };
    return standingOf(
      toBusinessView(saved({ ...over, logo: { newest: round, picked } })),
      "logo-mark",
    );
  };

  it("is never out of date against the frame it was kept against, whatever it was drawn from", () => {
    for (const drawn of FRAMES) {
      expect(standingAfter(drawn, keptFrameOf(drawn, now)).is, JSON.stringify(drawn)).toBe(
        "person",
      );
    }
  });

  it("is marked by the next change, and by none once that one is taken back", () => {
    const old = { ...now, name: "Other" };
    expect(standingAfter(old, null).is).toBe("changed");
    const kept = keptFrameOf(old, now);
    const renamed: Over = { ...DONE, entries: [...(DONE.entries ?? []), renaming()] };
    expect(standingAfter(old, kept, renamed)).toMatchObject({ is: "changed", by: "person" });
    expect(standingAfter(old, kept).is).toBe("person");
  });
  const renaming = () =>
    fx.entry({
      id: "z-renamed",
      node: "name",
      kind: "given",
      payload: { name: "Third" },
      createdAt: "2027-01-01T00:00:00.000Z",
    });

  it("holds no colour and no letter style the picture was drawn without", () => {
    expect(keptFrameOf(without(now), now)).toEqual(without(now));
    expect(keptFrameOf({ ...now, displayStyle: null }, now)).toEqual({
      ...now,
      displayStyle: null,
    });
    expect(keptFrameOf(now, without(now))).toEqual(without(now));
    expect(keptFrameOf(now, now)).toEqual(now);
  });
});

describe("a skip over a drafted positioning reads as skipped (review S5)", () => {
  it.each([
    ["identity-frame", fx.PERSONALITY_SKIPPED()],
    ["core-idea", fx.IDEA("skipped")],
  ] as const)("on %s", (id, skip) => {
    const node = nodeOf(toBusinessView(saved({ positioning: true, entries: [skip] })), id);
    expect(node).toMatchObject({ state: "skipped", waitingFor: [] });
    expect(node.controls).not.toContain("skip");
  });

  it("but not before the skip", () => {
    const view = toBusinessView(saved({ positioning: true }));
    expect(nodeOf(view, "identity-frame").state).toBe("waiting");
  });
});

describe("the offer holds only what can fill (review S2)", () => {
  const offer = (over: Over) => toBusinessView(saved({ events: [], ...over })).run?.offer;
  const answered = [fx.PERSONALITY(), fx.IDEA("written")];

  it("leaves out the logo with sub-brands", () => {
    const entries = [...answered, fx.ARCHITECTURE(true)];
    expect(offer({ choice: agreedOn("A"), entries })?.steps).toEqual(["verbal", "color"]);
    expect(offer({ entries: [fx.ARCHITECTURE(true)] })?.steps).toEqual([
      "positioning",
      "brand",
      "verbal",
      "color",
    ]);
  });

  it("leaves out the logo with a form name past 60 characters and no working name", () => {
    expect(offer({ name: "n".repeat(61) })?.steps).toEqual([
      "positioning",
      "brand",
      "verbal",
      "color",
    ]);
    expect(offer({ name: "n".repeat(61), entries: [fx.NAME("Short")] })?.steps).toEqual([
      "positioning",
      "brand",
      "verbal",
      "color",
      "logo",
    ]);
  });
});

// ORV-364 spec row 3 and tech notes section 7: with no colour a person still draws, in black on white.
describe("Draw for a brand with no colour", () => {
  const started = { kind: "started", steps: [...RUN_STEP_IDS], at: NOW - 1000 } as const;
  const view = toBusinessView({ ...fx.NO_COLOUR, run: { events: [started], now: NOW } });

  it("is offered to a person, while the run's logo step waits", () => {
    expect(standingOf(view, "color").is).toBe("none");
    expect(nodeOf(view, "logo-mark").controls).toEqual(["draw"]);
    expect(stepOffered(view, "logo")).toBe(true);
    expect(view.run?.steps.find((s) => s.id === "logo")?.state).toBe("waiting");
    expect(view.run?.next).not.toBe("logo");
  });

  it("gives a frame of one colour, with no hex", () => {
    const frame = logoFrameOf(view);
    expect(frame).toMatchObject({ status: "ready", signature: null, madeWithout: ["color"] });
    expect(frame).not.toHaveProperty("colour");
  });
});

// ORV-363 U1, tech notes sections 5 and 8, and the findings of the early review of 2026-12-24.
describe("the colour node after the switch (ORV-363 U1)", () => {
  const personality = fx.PERSONALITY();
  const settled =
    personality.node === "identity-frame" && personality.kind === "given"
      ? personality.payload
      : (undefined as never);
  const basis = { positioning: "A", personality: settled, coreIdea: fx.IDEA_TEXT };
  const offers: StoredColorDraft = {
    ...made,
    id: "0c000000-0000-4000-8000-000000000001",
    job: "color-draft",
    options: ["#2F6B4F", "#2E3A87"].map((hex) => ({
      hex,
      name: "n",
      reason: "r",
      quote: { answer: "idea", start: 0, end: 1, text: "i" },
    })),
    brand: { on: basis },
  };
  const own = fx.entry({
    id: "o",
    node: "color",
    kind: "own",
    createdAt: fx.at,
    payload: { hex: "#1F3A5F" },
  });
  const ENTRIES = [fx.PERSONALITY(), fx.IDEA("written")];
  const viewOf = (over: Over, colorDraft: StoredColorDraft | null = null) =>
    toBusinessView({ ...saved(over), colorDraft });
  const colourOf = (over: Over, colorDraft: StoredColorDraft | null = null) =>
    nodeOf(viewOf(over, colorDraft), "color");

  // C1, W4, L3: a typed colour is the person's, also while the run's answers are drafts.
  it.each([
    ["before any other answer", {}],
    ["over a drafted personality", DRAFTED],
    ["over a given one", { choice: agreedOn("A"), entries: ENTRIES }],
  ] as Array<[string, Over]>)("reads a typed colour as the person's %s", (_name, over) => {
    const entries = [...(over.entries ?? []), own];
    const node = colourOf({ ...over, entries });
    expect(node.standing).toMatchObject({ is: "person", by: "person", again: null });
    expect(node.state).toBe("given");
  });

  it("puts no colour of the person's in the frame's drafts over a drafted personality", () => {
    const frame = readyFrame({ ...DRAFTED, entries: [own] });
    expect(frame.colour).toBe("#1F3A5F");
    expect(frame.drafts).not.toContain("color");
  });

  it("lists what is not agreed under a colour the person gave", () => {
    expect(colourOf({ entries: [own] }).unchecked).toContain("positioning");
  });

  it("holds nothing with greys alone", () => {
    const node = colourOf(DRAFTED);
    expect(node.carried).toBeNull();
    expect(node.standing).toMatchObject({ is: "none", by: null });
    expect(node.drafted?.neutral).not.toBeNull();
  });

  it("awaits a choice with offers and no entry, whatever the marks", () => {
    expect(colourOf(DRAFTED, offers)).toMatchObject({ state: "awaitingChoice", waitingFor: [] });
    expect(colourOf({ choice: agreedOn("A"), entries: ENTRIES }, offers).state).toBe(
      "awaitingChoice",
    );
  });

  it.each([
    ["an own colour", [own], null],
    ["offers", [], offers],
  ] as Array<[string, StoredEntry[], StoredColorDraft | null]>)(
    "takes the rules' signature away from a brand with %s and competitors' colours",
    (_name, more, draft) => {
      const entries = [...ENTRIES, fx.LINEUP(), ...more];
      const node = colourOf({ choice: agreedOn("A"), entries }, draft);
      expect(node.decisions).toMatchObject({ signature: null, neutral: { value: "warm" } });
      expect(node.decisions?.canvas).not.toBeNull();
      expect(node).toMatchObject({
        roles: {},
        checks: [],
        failedChecks: [],
        gated: false,
        signatureOpen: null,
        signatureCulture: [],
      });
      expect(node.carried?.from).not.toBe("rules");
    },
  );

  it("keeps the rules' signature, roles and checks of a brand with competitors' colours alone", () => {
    const node = colourOf({ choice: agreedOn("A"), entries: [...ENTRIES, fx.LINEUP()] });
    expect(node.carried?.from).toBe("rules");
    expect(node.decisions?.signature).not.toBeNull();
    expect(Object.keys(node.roles).length).toBeGreaterThan(0);
    expect(node.checks).toHaveLength(7);
  });

  // C5, STORE-3: a stored basis equals itself, whatever characters it holds.
  it("keeps a draft made on a personality that holds a tab current", () => {
    const tabbed = { ...settled, person: "calm\tplain" };
    expect(colourMoved({ ...basis, personality: tabbed }, { ...basis, personality: tabbed })).toBe(
      false,
    );
  });

  // W6: a personality changed back clears the mark, with a second brand draft in between.
  it("clears a pick's mark once the personality is back", () => {
    const first = brandDraft();
    const drafted = draftedPersonality(first);
    const pick = fx.entry({
      id: "pick",
      node: "color",
      kind: "own",
      createdAt: fx.at,
      payload: {
        hex: "#2E3A87",
        name: "n",
        draft: { id: offers.id, option: 2, as: "picked" },
        on: { positioning: "A", personality: drafted, coreIdea: "one" },
      },
    });
    const back = fx.entry({
      id: "back",
      node: "identity-frame",
      kind: "given",
      createdAt: fx.at,
      payload: { ...drafted, on: { positioning: "A" } },
    });
    expect(brandDraftRestsOn(first, { positioning: "A", personality: drafted })).toBe(true);
    const node = colourOf({ choice: agreedOn("A"), brand: first, entries: [back, pick] });
    expect(node.standing).toMatchObject({ is: "person", again: null });
  });

  // W5: the switch alone offers nobody a paid round.
  it.each([
    ["offers", [], offers],
    ["an own colour", [own], null],
  ] as Array<[string, StoredEntry[], StoredColorDraft | null]>)(
    "marks no logo drawn before the frame held a hex, once there are %s",
    (_name, more, draft) => {
      const DONE: Over = { choice: agreedOn("A"), entries: [...fx.FOUNDATION_A, ...fx.VISUAL] };
      const frame = { ...readyFrame(DONE), signature: "lime" as const };
      delete frame.colour;
      const round = roundOf(frame);
      const view = viewOf(
        {
          ...DONE,
          entries: [...(DONE.entries ?? []), ...more],
          logo: { newest: round, picked: fx.logoPick(round, 1) },
        },
        draft,
      );
      expect(standingOf(view, "logo-mark")).toMatchObject({ is: "person", again: null });
    },
  );
});
