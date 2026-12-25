import {
  BUSINESS_EDGES,
  DONE_STATES,
  FOUNDATION_EDGES,
  stepOffered,
  type BusinessView,
} from "@orivilo/intent-engine";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../i18n/locale";
import { BUSINESS_POSITIONS, BUSINESS_STAGES, NODE_BOXES } from "./business-graph";
import {
  FAR_NAME,
  centreOn,
  leastPanTo,
  type CardBox,
  frameIdsOf,
  nextStepOf,
  PATH_NODES,
  pathStateOf,
  type NextStep,
  type PaneRect,
  type PathState,
  STAGE_NAME_BAND,
  stageNameBoxes,
  stageNameId,
  type WholeView,
  wholeCardView,
  WHOLE_NARROW_BELOW,
  WHOLE_ZOOM,
  wholePadding,
  withStageNames,
  outOfDateOf,
} from "./next-step";
import { runFixture } from "./run-fixtures";
import { NEXT_STATE_IDS, nextStepView, type NextFixtureId } from "./next-step-fixtures";

/**
 * ORV-346 PR 1: `nextStepOf` and `pathStateOf` over one fixture view per state of `next-action-1`
 * and `path-end-1` (spec rows 2, 9, 12, 13 and the unit part of row 24).
 */

/** What each state's row of `next-action-1` and `path-end-1` gives, as the spec writes it. */
const EXPECTED: Record<NextFixtureId, NextStep> = {
  N1: {
    kind: "next",
    state: "N1",
    node: "positioning",
    action: "business.positioning.draft",
  },
  N2: {
    kind: "next",
    state: "N2",
    node: "positioning",
    action: "business.positioning.writeOwn",
  },
  N3: {
    kind: "next",
    state: "N3",
    node: "positioning",
    action: "business.next.pickOption",
  },
  N4: {
    kind: "next",
    state: "N4",
    node: "identity-frame",
    action: "business.identity.describe",
  },
  N5: {
    kind: "next",
    state: "N5",
    node: "architecture",
    action: "business.question.subBrands",
  },
  N6: { kind: "next", state: "N6", node: "name", action: "business.name.give" },
  N7: {
    kind: "next",
    state: "N7",
    node: "core-idea",
    action: "business.positioning.writeOwn",
  },
  N8: {
    kind: "next",
    state: "N8",
    node: "logo-type",
    action: "business.question.appIcon",
  },
  N9: { kind: "next", state: "N9", node: "logo-mark", action: "business.logoMark.draw" },
  N10: {
    kind: "next",
    state: "N10",
    node: "logo-mark",
    action: "business.next.pickDraft",
  },
  N11: {
    kind: "next",
    state: "N11",
    node: "logo-mark",
    action: "business.logoMark.drawAgain",
  },
  N12: {
    kind: "next",
    state: "N12",
    node: "identity-frame",
    action: "business.identity.describe",
    reason: "business.color.needsPersonality",
  },
  N13: { kind: "next", state: "N13", node: "color", action: "business.color.give" },
  N14: {
    kind: "next",
    state: "N14",
    node: "typography",
    action: "business.question.scripts",
  },
  D1: { kind: "done", state: "D1", skipped: 0 },
  D2: { kind: "done", state: "D2", skipped: 1 },
  X1: {
    kind: "stopped",
    state: "X1",
    node: "architecture",
    reason: "business.architecture.notInVersion",
  },
  X2: { kind: "stopped", state: "X2", node: "color", reason: "business.color.notDecided" },
};

const STEP_STATES = NEXT_STATE_IDS.filter((id) => id.startsWith("N"));

describe.each(LOCALES)("nextStepOf, %s fixtures (spec row 2)", (locale) => {
  it.each(NEXT_STATE_IDS)("%s gives its row of next-action-1 or path-end-1", (id) => {
    expect(nextStepOf(nextStepView(id, locale))).toEqual(EXPECTED[id]);
  });
});

describe("the drafted steps (ORV-374, ORV-368 design section 9)", () => {
  const view = (moment: Parameters<typeof runFixture>[1]) => runFixture("en", moment);
  const drafted = (moment: Parameters<typeof runFixture>[1]) =>
    nextStepOf(view(moment), { drafts: true });

  it("names the check of a drafted personality once Positioning is settled", () => {
    expect(drafted("chosen")).toEqual({
      kind: "next",
      state: "N4",
      node: "identity-frame",
      action: "business.next.checkPersonality",
    });
  });

  it("asks to keep or replace the name the form stands in for", () => {
    expect(drafted("nameLeft")).toEqual({
      kind: "next",
      state: "N6",
      node: "name",
      action: "business.next.confirmName",
    });
  });

  it("asks for a name, not a yes, where the form's name cannot stand in", () => {
    const left = view("nameLeft");
    const foundation = left.foundation.map((n) => (n.id === "name" ? { ...n, drafted: null } : n));
    expect(nextStepOf({ ...left, foundation }, { drafts: true })).toMatchObject({
      action: "business.name.give",
    });
  });

  it("asks for a pick on a core idea that holds drafts", () => {
    expect(drafted("coreIdeaLeft")).toEqual({
      kind: "next",
      state: "N7",
      node: "core-idea",
      action: "business.next.pickOption",
    });
  });

  it("keeps the action of a node with no draft", () => {
    expect(nextStepOf(nextStepView("N4", "en"), { drafts: true })).toEqual(EXPECTED.N4);
    expect(nextStepOf(nextStepView("N7", "en"), { drafts: true })).toEqual(EXPECTED.N7);
  });

  it("without the drafts option is today's walk, so no caller meets a key it has no words for", () => {
    expect(nextStepOf(view("chosen"))).toMatchObject({ action: "business.identity.describe" });
    expect(nextStepOf(view("nameLeft"))).toMatchObject({ action: "business.name.give" });
    expect(nextStepOf(view("coreIdeaLeft"))).toMatchObject({
      action: "business.positioning.writeOwn",
    });
  });
});

describe("the walk's own order (next-step-1)", () => {
  it("names the first node in path order that has a step, whatever else offers a control", () => {
    // N4: Brand personality, Brand architecture and Colour all hold a control; the first is named.
    const view = nextStepView("N4", "en");
    const offering = [
      ...view.foundation.filter((n) => n.controls.length > 0 && n.state !== "waiting"),
    ].map((n) => n.id);
    expect(offering).toContain("identity-frame");
    expect(offering).toContain("architecture");
    expect(nextStepOf(view)).toMatchObject({ node: "identity-frame" });
  });

  it("never names a node whose control is offered while it waits (spec row 9)", () => {
    // N1: Brand architecture, Name, Colour and Typography offer controls while waiting.
    const view = nextStepView("N1", "en");
    const waitingWithControl = view.foundation.filter(
      (n) => n.state === "waiting" && n.controls.length > 0,
    );
    expect(waitingWithControl.length).toBeGreaterThan(0);
    expect(nextStepOf(view)).toMatchObject({ node: "positioning" });
  });
});

/** The state of a path node as the view holds it: `waiting` is the state line of a foundation node. */
const stateOfNode = (view: BusinessView, id: (typeof PATH_NODES)[number]): string =>
  id === "positioning"
    ? (view.nodes.find((n) => n.id === "positioning")?.state ?? "")
    : (view.foundation.find((n) => n.id === id)?.state ?? "");

describe.each(LOCALES)("row 9 and row 13, %s fixtures", (locale) => {
  it.each(STEP_STATES)("%s: the named node's state is never waiting", (id) => {
    const view = nextStepView(id, locale);
    const step = nextStepOf(view);
    if (step.kind !== "next") throw new Error(`${id} gave no step`);
    expect(stateOfNode(view, step.node)).not.toBe("waiting");
  });

  it.each(NEXT_STATE_IDS)("%s: the same view gives equal results on two calls", (id) => {
    const view = nextStepView(id, locale);
    const first = nextStepOf(view);
    const second = nextStepOf(view);
    expect(second).toEqual(first);
    expect(pathStateOf(view, first, "positioning")).toBe(pathStateOf(view, second, "positioning"));
    // The helper reads the view and changes none of it.
    expect(JSON.stringify(view)).toBe(JSON.stringify(nextStepView(id, locale)));
  });

  it.each(NEXT_STATE_IDS)("%s: the step holds ids and catalog keys only", (id) => {
    const step = nextStepOf(nextStepView(id, locale));
    const text = JSON.stringify(step);
    for (const value of Object.values(step)) {
      if (typeof value === "string")
        expect(value).toMatch(/^([A-Z]\d+|[a-z-]+|business\.[A-Za-z.]+)$/);
    }
    expect(text).not.toContain(" ");
  });
});

describe("the path (spec row 24)", () => {
  it("lists the nine path nodes in fill order", () => {
    expect([...PATH_NODES]).toEqual([
      "positioning",
      "identity-frame",
      "architecture",
      "name",
      "core-idea",
      "logo-type",
      "logo-mark",
      "color",
      "typography",
    ]);
  });
});

const PATH_OF = (id: NextFixtureId, locale: "th" | "en"): PathState[] => {
  const view = nextStepView(id, locale);
  const step = nextStepOf(view);
  return PATH_NODES.map((node) => pathStateOf(view, step, node));
};

describe.each(LOCALES)("pathStateOf, %s fixtures", (locale) => {
  it.each(STEP_STATES)("%s: exactly one node is next, the node nextStepOf names", (id) => {
    const view = nextStepView(id, locale);
    const step = nextStepOf(view);
    if (step.kind !== "next") throw new Error(`${id} gave no step`);
    const next = PATH_NODES.filter((node) => pathStateOf(view, step, node) === "next");
    expect(next).toEqual([step.node]);
  });

  it.each(["D1", "D2", "X1", "X2"] as const)("%s: no node is next", (id) => {
    expect(PATH_OF(id, locale)).not.toContain("next");
  });

  it("N1: Positioning is next, the other eight wait", () => {
    expect(PATH_OF("N1", locale)).toEqual(["next", ...Array<PathState>(8).fill("waiting")]);
  });

  it("N4: Positioning done, Brand personality next, Brand architecture open, the other six wait", () => {
    expect(PATH_OF("N4", locale)).toEqual([
      "done",
      "next",
      "open",
      "waiting",
      "waiting",
      "waiting",
      "waiting",
      "waiting",
      "waiting",
    ]);
  });

  it("D1: all nine are done", () => {
    expect(PATH_OF("D1", locale)).toEqual(Array<PathState>(9).fill("done"));
  });

  it("D2: Core idea is skipped, the other eight are done", () => {
    expect(PATH_OF("D2", locale)).toEqual([
      "done",
      "done",
      "done",
      "done",
      "skipped",
      "done",
      "done",
      "done",
      "done",
    ]);
  });

  it("X1: Brand architecture stops, and it is the only node that stops", () => {
    const states = PATH_OF("X1", locale);
    expect(states[PATH_NODES.indexOf("architecture")]).toBe("stopped");
    expect(states.filter((s) => s === "stopped")).toHaveLength(1);
  });

  it("X2: Colour stops", () => {
    expect(PATH_OF("X2", locale)[PATH_NODES.indexOf("color")]).toBe("stopped");
  });

  it("N12: the node the walk names is next though it was skipped, and Colour is open", () => {
    const states = PATH_OF("N12", locale);
    expect(states[PATH_NODES.indexOf("identity-frame")]).toBe("next");
    expect(states[PATH_NODES.indexOf("color")]).toBe("open");
  });

  it("a skipped Positioning reads skipped on the rail", () => {
    const view = nextStepView("D2", locale);
    const skipped: BusinessView = {
      ...view,
      positioning: { ...view.positioning, gate: "open", skipped: true, controls: [] },
    };
    expect(pathStateOf(skipped, nextStepOf(skipped), "positioning")).toBe("skipped");
  });
});

describe("path-end-1, the settled states", () => {
  it("settles a foundation node by the engine's DONE_STATES and no other state", () => {
    expect([...DONE_STATES]).toEqual(["agreed", "given", "derived", "partly", "picked"]);
    const view = nextStepView("D1", "en");
    for (const node of view.foundation) {
      expect((DONE_STATES as readonly string[]).includes(node.state)).toBe(true);
    }
  });

  it("is total: a view with no node settled, skipped or open and none to name still gives a stop", () => {
    const view = nextStepView("X1", "en");
    // Every foundation node waiting and Positioning given: only waiting nodes stay unsettled.
    const stuck: BusinessView = {
      ...view,
      foundation: view.foundation.map((n) => ({ ...n, state: "waiting" as const, controls: [] })),
    } as BusinessView;
    // The first unsettled node is named, though it waits.
    expect(nextStepOf(stuck)).toEqual({
      kind: "stopped",
      state: "X3",
      node: "identity-frame",
      reason: "stateLine",
    });
  });

  it("X1 skips a waiting node that comes before it in path order", () => {
    const view = nextStepView("X1", "en");
    const waitsFirst: BusinessView = {
      ...view,
      foundation: view.foundation.map((n) =>
        n.id === "identity-frame" ? { ...n, state: "waiting" as const, controls: [] } : n,
      ),
    } as BusinessView;
    expect(nextStepOf(waitsFirst)).toMatchObject({ state: "X1", node: "architecture" });
  });

  it("Positioning with gate confirmed is settled as one with gate given is", () => {
    const view = nextStepView("D1", "en");
    const confirmed: BusinessView = {
      ...view,
      positioning: { ...view.positioning, gate: "confirmed" },
    };
    expect(nextStepOf(confirmed)).toEqual({ kind: "done", state: "D1", skipped: 0 });
    expect(pathStateOf(confirmed, nextStepOf(confirmed), "positioning")).toBe("done");
  });

  it("X3: the first node neither settled, skipped nor waiting, when it is not Architecture or Colour", () => {
    const view = nextStepView("D1", "en");
    const stuck: BusinessView = {
      ...view,
      foundation: view.foundation.map((n) =>
        n.id === "typography" ? { ...n, state: "needsAnswer" as const, controls: [] } : n,
      ),
    } as BusinessView;
    expect(nextStepOf(stuck)).toEqual({
      kind: "stopped",
      state: "X3",
      node: "typography",
      reason: "stateLine",
    });
  });

  it("X2 needs Colour's notDecided: the same node without it is X3", () => {
    const view = nextStepView("X2", "en");
    const plain: BusinessView = {
      ...view,
      foundation: view.foundation.map((n) => (n.id === "color" ? { ...n, notDecided: false } : n)),
    } as BusinessView;
    expect(nextStepOf(plain)).toMatchObject({ state: "X3", node: "color" });
  });
});

// ----- row 13: the module is pure -----

const SOURCE = readFileSync(path.join(__dirname, "next-step.ts"), "utf8");

/** Strips block and line comments. The module holds no string with `//` in it. */
function withoutComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}

/**
 * Every module a source names, in five forms: a single-line import, a multi-line import, a
 * side-effect import (`import "x"`), a dynamic `import("x")` and `export ... from "x"`, and a
 * `require("x")`. Type-only imports are counted: a type from a server module is still a reach into it.
 */
function specifiersOf(source: string): string[] {
  const code = withoutComments(source);
  const found: string[] = [];
  const patterns = [
    /\bimport\s+(?:type\s+)?[\w*{][^"'`;]*?\sfrom\s*["']([^"']+)["']/g, // single and multi-line
    /\bimport\s*["']([^"']+)["']/g, // side-effect
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g, // dynamic
    /\bexport\s+(?:type\s+)?[\w*{][^"'`;]*?\sfrom\s*["']([^"']+)["']/g, // re-export
    /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of code.matchAll(pattern)) found.push(match[1] as string);
  }
  return found;
}

/** The names a source imports as values (not `type`) from one module, in the forms above that take names. */
function valueNamesFrom(source: string, module: string): string[] {
  const code = withoutComments(source);
  const names: string[] = [];
  const pattern = /\bimport\s+(?!type\b)\{([^}]*)\}\s*from\s*["']([^"']+)["']/g;
  for (const match of code.matchAll(pattern)) {
    if (match[2] !== module) continue;
    for (const part of (match[1] as string).split(",")) {
      const name = part.trim();
      if (name !== "" && !name.startsWith("type ")) names.push(name);
    }
  }
  return names;
}

/** The tokens a pure module never holds: a clock, a random source, the network, a timer. */
const FORBIDDEN = [
  "Date",
  "Math.random",
  "crypto",
  "performance",
  "fetch",
  "XMLHttpRequest",
  "WebSocket",
  "setTimeout",
  "setInterval",
  "requestAnimationFrame",
] as const;

function forbiddenIn(source: string): string[] {
  const code = withoutComments(source);
  return FORBIDDEN.filter((token) =>
    new RegExp(`(?<![\\w.])${token.replace(".", "\\.")}(?![\\w])`).test(code),
  );
}

describe("next-step.ts is pure (spec row 13)", () => {
  it("imports only from @orivilo/intent-engine, and only DONE_STATES as a value", () => {
    expect(new Set(specifiersOf(SOURCE))).toEqual(new Set(["@orivilo/intent-engine"]));
    expect(valueNamesFrom(SOURCE, "@orivilo/intent-engine")).toEqual(["DONE_STATES"]);
  });

  it("holds no clock, random source, network call or timer", () => {
    expect(forbiddenIn(SOURCE)).toEqual([]);
  });

  // The guard itself, run on one failing sample of each form it blocks (tripwire: a form the guard
  // does not list is a form this test does not stop).
  describe("the import guard catches each form", () => {
    it.each([
      ["single-line import", `import { a } from "./openrouter-client";`, "./openrouter-client"],
      ["multi-line import", `import {\n  a,\n  b,\n} from "./story-actions";`, "./story-actions"],
      ["side-effect import", `import "./server-only";`, "./server-only"],
      ["dynamic import()", `const m = await import("./openrouter");`, "./openrouter"],
      ["export ... from", `export { a } from "./foundation-actions";`, "./foundation-actions"],
      ["export * from", `export * from "./server";`, "./server"],
      ["type-only import", `import type { A } from "./openrouter";`, "./openrouter"],
      ["require()", `const m = require("./server");`, "./server"],
    ])("%s", (_form, line, module) => {
      expect(specifiersOf(`import { ok } from "@orivilo/intent-engine";\n${line}`)).toContain(
        module,
      );
    });

    it("ignores a module named in a comment", () => {
      expect(specifiersOf(`// import { a } from "./server";\n/* import "./x"; */`)).toEqual([]);
    });

    it("reads a value import beside a type import", () => {
      expect(
        valueNamesFrom(
          `import { DONE_STATES, type BusinessView, nodeStates } from "@orivilo/intent-engine";`,
          "@orivilo/intent-engine",
        ),
      ).toEqual(["DONE_STATES", "nodeStates"]);
    });
  });

  describe("the token guard catches each token", () => {
    it.each(FORBIDDEN)("%s", (token) => {
      expect(
        forbiddenIn(`const x = ${token === "Math.random" ? "Math.random()" : `${token}`};`),
      ).toEqual([token]);
    });

    it("ignores a token inside a comment and a longer word", () => {
      expect(forbiddenIn(`// the Date\nconst Updated = 1; const isDate = 2;`)).toEqual([]);
    });
  });
});

// ----- each clause of a row of next-action-1 stands on its own (a control the view does not offer names no step) -----

type Edit = (view: BusinessView) => BusinessView;

/** The node a step names to act on; none in a D or X state, where the walk names no node to act on. */
const namedNode = (step: NextStep): string | null => (step.kind === "next" ? step.node : null);

const withFoundation = (
  view: BusinessView,
  id: string,
  change: (node: BusinessView["foundation"][number]) => object,
): BusinessView =>
  ({
    ...view,
    foundation: view.foundation.map((n) => (n.id === id ? { ...n, ...change(n) } : n)),
  }) as BusinessView;

const withPositioning = (view: BusinessView, change: object): BusinessView => ({
  ...view,
  positioning: { ...view.positioning, ...change },
});

describe("a row names no step when its control is not offered", () => {
  const CASES: Array<[string, NextFixtureId, Edit, (step: NextStep) => void]> = [
    [
      "N1 without the draft control is N2",
      "N1",
      (v) => withPositioning(v, { controls: ["writeOwn", "skip"] }),
      (step) => expect(step).toMatchObject({ state: "N2" }),
    ],
    [
      "N2 with a pick control and no draft is no step on Positioning",
      "N2",
      (v) => withPositioning(v, { controls: ["pick", "writeOwn", "skip"] }),
      (step) => expect(namedNode(step)).not.toBe("positioning"),
    ],
    [
      "N3 without the pick control is no step on Positioning",
      "N3",
      (v) => withPositioning(v, { controls: ["writeOwn", "skip"] }),
      (step) => expect(namedNode(step)).not.toBe("positioning"),
    ],
    [
      "N4 without the describe control",
      "N4",
      (v) => withFoundation(v, "identity-frame", () => ({ controls: ["skip"] })),
      (step) => expect(namedNode(step)).not.toBe("identity-frame"),
    ],
    [
      "N5 without the answer control",
      "N5",
      (v) => withFoundation(v, "architecture", () => ({ controls: [] })),
      (step) => expect(namedNode(step)).not.toBe("architecture"),
    ],
    [
      "N6 without the give control",
      "N6",
      (v) => withFoundation(v, "name", () => ({ controls: [] })),
      (step) => expect(namedNode(step)).not.toBe("name"),
    ],
    [
      "N7 without the writeOwn control",
      "N7",
      (v) => withFoundation(v, "core-idea", () => ({ controls: ["skip"] })),
      (step) => expect(namedNode(step)).not.toBe("core-idea"),
    ],
    [
      "N8 without the answer control",
      "N8",
      (v) => withFoundation(v, "logo-type", () => ({ controls: [] })),
      (step) => expect(namedNode(step)).not.toBe("logo-type"),
    ],
    [
      "N9 without the draw control",
      "N9",
      (v) => withFoundation(v, "logo-mark", () => ({ controls: [] })),
      (step) => expect(namedNode(step)).not.toBe("logo-mark"),
    ],
    [
      "N10 without the pick control is N11",
      "N10",
      (v) => withFoundation(v, "logo-mark", () => ({ controls: ["draw"] })),
      (step) => expect(step).toMatchObject({ state: "N11" }),
    ],
    [
      "N11 without the draw control",
      "N11",
      (v) => withFoundation(v, "logo-mark", () => ({ controls: [] })),
      (step) => expect(namedNode(step)).not.toBe("logo-mark"),
    ],
    [
      "N13 without the give control",
      "N13",
      (v) => withFoundation(v, "color", () => ({ controls: ["change"] })),
      (step) => expect(namedNode(step)).not.toBe("color"),
    ],
    [
      "N13 with the state needsAnswer",
      "N13",
      (v) => withFoundation(v, "color", () => ({ state: "needsAnswer" })),
      (step) => expect(step).toMatchObject({ state: "N13", node: "color" }),
    ],
    [
      "N13 with the state empty is no step",
      "N13",
      (v) => withFoundation(v, "color", () => ({ state: "empty" })),
      (step) => expect(namedNode(step)).not.toBe("color"),
    ],
    [
      "N14 without the answer control",
      "N14",
      (v) => withFoundation(v, "typography", () => ({ controls: [] })),
      (step) => expect(namedNode(step)).not.toBe("typography"),
    ],
  ];

  it.each(CASES)("%s", (_name, id, edit, check) => {
    check(nextStepOf(edit(nextStepView(id, "en"))));
  });
});

// ----- the whole-card framing (design 3.4, spec row 21) -----

const EDGES = [...BUSINESS_EDGES, ...FOUNDATION_EDGES] as const;
const GRAPH = { edges: EDGES, stages: BUSINESS_STAGES };

/** The six brand nodes a done or stopped board frames, wide (design 3.4). */
const BRAND = ["core-idea", "name", "color", "typography", "logo-type", "logo-mark"];

/** What each N state frames, wide: the node and the nodes with an edge into it (design 4's table), stage 01 whole for Positioning. */
const FRAMED_WIDE: Record<string, string[]> = {
  N1: ["positioning", "situation", "business-core", "audience", "competitive-frame"],
  N2: ["positioning", "situation", "business-core", "audience", "competitive-frame"],
  N3: ["positioning", "situation", "business-core", "audience", "competitive-frame"],
  N4: ["identity-frame", "positioning"],
  N5: ["architecture", "positioning", "situation"],
  N6: ["name", "positioning", "architecture"],
  N7: ["core-idea", "identity-frame", "positioning"],
  N8: ["logo-type", "architecture", "name"],
  N9: ["logo-mark", "core-idea", "logo-type"],
  N10: ["logo-mark", "core-idea", "logo-type"],
  N11: ["logo-mark", "core-idea", "logo-type"],
  N12: ["identity-frame", "positioning"],
  N13: ["color", "identity-frame", "competitive-frame"],
  N14: ["typography", "identity-frame"],
};

describe("frameIdsOf (design 3.4, what is framed)", () => {
  it.each(Object.entries(FRAMED_WIDE))(
    "%s frames its node and what builds it, wide, and the node alone, narrower",
    (id, want) => {
      const step = nextStepOf(nextStepView(id as NextFixtureId, "th"));
      expect([...frameIdsOf(step, GRAPH, false)].sort()).toEqual([...want].sort());
      expect(frameIdsOf(step, GRAPH, true)).toEqual([want[0]]);
    },
  );

  it.each(["D1", "D2", "X1", "X2"] as const)(
    "%s frames the six brand nodes wide and Colour alone narrower",
    (id) => {
      const step = nextStepOf(nextStepView(id, "th"));
      expect([...frameIdsOf(step, GRAPH, false)].sort()).toEqual([...BRAND].sort());
      expect(frameIdsOf(step, GRAPH, true)).toEqual(["color"]);
    },
  );

  it("frames the whole of stage 01 only when every source is in it", () => {
    // Positioning: its three sources are all in stage 01, so the stage's fourth card, Situation, joins.
    const positioning = nextStepOf(nextStepView("N1", "th"));
    expect(frameIdsOf(positioning, GRAPH, false)).toContain("situation");
    // Brand architecture: Positioning is a source and is in stage 02, so no stage is brought whole.
    const architecture = nextStepOf(nextStepView("N5", "th"));
    expect(frameIdsOf(architecture, GRAPH, false)).not.toContain("business-core");
    // A next node with no source frames itself and does not take stage 01 for the empty case.
    const loose = { edges: [], stages: BUSINESS_STAGES };
    expect(frameIdsOf(positioning, loose, false)).toEqual(["positioning"]);
  });
});

describe("the stage names in the first view (design 3.4, 5A.3)", () => {
  const stages = [
    { id: "a", nodes: ["p", "q"] },
    { id: "b", nodes: ["r"] },
  ];

  it("brings the name of a stage whose nodes are all framed, and of no other", () => {
    expect(withStageNames(["p", "q", "z"], stages)).toEqual(["p", "q", "z", "stage:a"]);
    expect(withStageNames(["p", "r"], stages)).toEqual(["p", "r", "stage:b"]);
    expect(withStageNames(["p"], stages)).toEqual(["p"]);
    expect(withStageNames([], stages)).toEqual([]);
  });

  it("stands each name in the 40 px band over its ground, 24 board px over its highest card", () => {
    const boxes = [
      { id: "p", x: 100, y: 300, w: 320, h: 100, label: 23.5 },
      { id: "q", x: 572, y: 200, w: 320, h: 100, label: 23.5 },
      { id: "r", x: 1044, y: 50, w: 320, h: 100, label: 23.5 },
    ];
    expect(stageNameBoxes(boxes, stages)).toEqual([
      { id: "stage:a", x: 76, y: 136, w: 320, h: 40, label: 23.5 },
      { id: "stage:b", x: 1020, y: -14, w: 320, h: 40, label: 23.5 },
    ]);
    // A stage with no card on the board has no name.
    expect(stageNameBoxes([], stages)).toEqual([]);
  });

  it("keeps the real stages' names clear of the cards under them", () => {
    const boxes = Object.entries(BUSINESS_POSITIONS).map(([id, at]) => ({
      id,
      x: at.x,
      y: at.y,
      w: 320,
      h: 160,
      label: 23.5,
    }));
    const names = stageNameBoxes(boxes, BUSINESS_STAGES);
    expect(names.map((n) => n.id)).toEqual(["stage:told", "stage:strategy", "stage:identity"]);
    // Each name's foot (its box less the 24 px of ground) is above the stage's highest card.
    for (const name of names) {
      const stage = BUSINESS_STAGES.find((s) => stageNameId(s.id) === name.id);
      const top = Math.min(
        ...boxes.filter((b) => stage?.nodes.includes(b.id as never)).map((b) => b.y),
      );
      expect(name.y + STAGE_NAME_BAND).toBeLessThan(top);
    }
  });
});

// ----- wholeCardView: the pure search -----

const PANE = { w: 1000, h: 600 };
const PAD = { top: 16, right: 16, bottom: 16, left: 16 };
const box = (id: string, x: number, y: number, w: number, h: number, label = 0): CardBox => ({
  id,
  x,
  y,
  w,
  h,
  label,
});

/** The rule of row 21, typed here from the spec, not from the helper: whole inside the inset, or no point inside the pane. */
function breaks(
  boxes: readonly CardBox[],
  view: WholeView,
  pane: { w: number; h: number },
  dock: PaneRect | null,
): string[] {
  return boxes.flatMap((b) => {
    const left = b.x * view.zoom + view.x;
    const right = (b.x + b.w) * view.zoom + view.x;
    const top = b.y * view.zoom + view.y - b.label;
    const bottom = (b.y + b.h) * view.zoom + view.y;
    const outside = right <= 0 || left >= pane.w || bottom <= 0 || top >= pane.h;
    if (outside) return [];
    const inside = left >= 16 && right <= pane.w - 16 && top >= 16 && bottom <= pane.h - 16;
    const clear =
      dock === null ||
      right <= dock.left - 8 ||
      left >= dock.right + 8 ||
      bottom <= dock.top - 8 ||
      top >= dock.bottom + 8;
    return inside && clear ? [] : [`${b.id} is cut`];
  });
}

describe("wholeCardView (design 3.4, how the view is found)", () => {
  it("starts at the zoom the caller gives and keeps a box that fits there, centred", () => {
    const a = [box("a", 0, 0, 300, 100)];
    const wide = wholeCardView(a, ["a"], PANE, PAD, null, 1, 0.3, "centre");
    expect(wide).toEqual({ x: 350, y: 250, zoom: 1, whole: true });
    // Narrower, the search starts at 0.9.
    const narrow = wholeCardView(a, ["a"], PANE, PAD, null, 0.9, 0.3, "top");
    expect(narrow).toEqual({ x: 365, y: 16, zoom: 0.9, whole: true });
  });

  it("lowers the zoom by one hundredth at a time and takes the first that passes", () => {
    // The framed card is 902 wide. Beside it, 10 px on, an unframed card 100 wide: whole inside the
    // pane only up to a zoom of 968 / 1012 = 0.9565, and outside it only from 1.6, so 0.95 is the first.
    const boxes = [box("a", 0, 0, 902, 101), box("b", 912, 0, 100, 100)];
    expect(wholeCardView(boxes, ["a"], PANE, PAD, null, 1, 0.3, "centre")).toEqual({
      x: 20,
      y: 252,
      zoom: 0.95,
      whole: true,
    });
  });

  it("moves the framed set in steps of 4 px, to the pan nearest the preferred one", () => {
    // At the preferred pan (350) the second card stands at 990 to 1090: across the pane's edge. The
    // nearest pan that puts it wholly outside is 362 (left edge at 1002), 12 px on; 358 is still in the band.
    const boxes = [box("a", 0, 0, 300, 100), box("b", 640, 0, 100, 100)];
    const view = wholeCardView(boxes, ["a"], PANE, PAD, null, 1, 0.3, "centre");
    expect(view).toEqual({ x: 362, y: 250, zoom: 1, whole: true });
    expect(breaks(boxes, view, PANE, null)).toEqual([]);
  });

  it("puts the framed card's label inside the padded area", () => {
    const view = wholeCardView(
      [box("a", 0, 0, 300, 100, 20)],
      ["a"],
      PANE,
      PAD,
      null,
      1,
      0.3,
      "top",
    );
    // The label stands 20 above the card, so the card's top is 16 + 20 from the pane's.
    expect(view.y).toBe(36);
  });

  it.each([
    ["left", [8, 250, 40, 50], { x: 458, y: 250 }],
    ["top", [450, 8, 40, 40], { x: 450, y: 258 }],
    ["right", [952, 250, 40, 50], { x: 442, y: 250 }],
    ["bottom", [450, 552, 40, 40], { x: 450, y: 242 }],
  ] as const)(
    "keeps an unframed card 16 px from the %s edge, or out of the pane",
    (_side, at, want) => {
      // The framed card is 100 by 100, so its preferred pan is (450, 250); the other card stands
      // at `at` on the screen there, inside the pane but under 16 px from one edge.
      const [sx, sy, w, h] = at;
      const boxes = [box("a", 0, 0, 100, 100), box("b", sx - 450, sy - 250, w, h)];
      const view = wholeCardView(boxes, ["a"], PANE, PAD, null, 1, 0.3, "centre");
      expect([view.x, view.y]).toEqual([want.x, want.y]);
      expect(breaks(boxes, view, PANE, null)).toEqual([]);
    },
  );

  it("keeps an unframed card 8 px clear of the dock, whatever lies under it", () => {
    // Preferred pan (450, 220): the second card ends at 536, 4 above the dock's top at 540. The
    // nearest pan that gives 8 is 4 up.
    const dock: PaneRect = { left: 400, top: 540, right: 600, bottom: 600 };
    const pad = wholePadding(false, 60);
    expect(pad).toEqual({ top: 24, right: 32, bottom: 76, left: 32 });
    const boxes = [box("a", 0, 0, 100, 100), box("b", 0, 216, 100, 100)];
    const view = wholeCardView(boxes, ["a"], PANE, { ...PAD, bottom: 76 }, dock, 1, 0.3, "centre");
    expect(view).toEqual({ x: 450, y: 216, zoom: 1, whole: true });
    expect(breaks(boxes, view, PANE, dock)).toEqual([]);
  });

  it("lets an unframed card stand beside the dock, 8 px clear on either side, and wholly outside the pane on any side", () => {
    // The framed card is 100 by 100: preferred pan (450, 220) above a dock at 400 to 600, 540 down.
    // Each card below holds at the preferred pan, so the view stays there.
    const dock: PaneRect = { left: 400, top: 540, right: 600, bottom: 600 };
    const pad = { ...PAD, bottom: 76 };
    const a = box("a", 0, 0, 100, 100);
    const on = (sx: number, sy: number, w: number, h: number) => box("b", sx - 450, sy - 220, w, h);
    const beside = {
      "right of the dock, 8 px clear": on(608, 500, 100, 60),
      "left of the dock, 8 px clear": on(292, 500, 100, 60),
      "below the pane": on(450, 600, 100, 100),
      "above the pane": on(450, -200, 100, 200),
      "right of the pane": on(1000, 250, 100, 100),
      "left of the pane": on(-100, 250, 100, 100),
    };
    for (const [where, other] of Object.entries(beside)) {
      const view = wholeCardView([a, other], ["a"], PANE, pad, dock, 1, 0.3, "centre");
      expect(view, where).toEqual({ x: 450, y: 220, zoom: 1, whole: true });
    }
  });

  it("falls back to the plain fit of the framed set when no zoom passes, and says so", () => {
    // The second card is 10 px beside the first and wider than the pane at any zoom: it is never
    // whole and never outside. The plain fit is the first zoom at which the framed card fits, centred.
    const boxes = [box("a", 0, 0, 1200, 100), box("b", 1210, 0, 5000, 100)];
    expect(wholeCardView(boxes, ["a"], PANE, PAD, null, 1, 0.3, "centre")).toEqual({
      x: 20,
      y: 260,
      zoom: 0.8,
      whole: false,
    });
    // A framed card that fits at no zoom down to the floor takes the floor.
    const huge = wholeCardView(
      [box("a", 0, 0, 5000, 100)],
      ["a"],
      PANE,
      PAD,
      null,
      1,
      0.3,
      "centre",
    );
    expect(huge.zoom).toBe(0.3);
    expect(huge.whole).toBe(false);
  });

  it("gives the same view for the same input", () => {
    const boxes = [
      box("a", 0, 0, 902, 101),
      box("b", 912, 0, 100, 100),
      box("c", -400, 80, 300, 90),
    ];
    const once = wholeCardView(boxes, ["a"], PANE, PAD, null, 1, 0.3, "centre");
    expect(wholeCardView(boxes, ["a"], PANE, PAD, null, 1, 0.3, "centre")).toEqual(once);
  });

  describe("the board's own border (the edge argument)", () => {
    const a = box("a", 0, 0, 300, 100);
    const place = wholeCardView([a], ["a"], PANE, PAD, null, 1, 0.3, "centre");

    it("counts a card as outside only past the border: a card whose top is on the pane's foot still shows in the border", () => {
      // The card's top is exactly the pane's foot at the view found without it.
      const c = box("c", 0, PANE.h - place.y, 100, 40);
      const flush = wholeCardView([a, c], ["a"], PANE, PAD, null, 1, 0.3, "centre");
      expect(flush).toEqual(place);
      const withBorder = wholeCardView([a, c], ["a"], PANE, PAD, null, 1, 0.3, "centre", 1);
      expect(withBorder.whole).toBe(true);
      // One px down is the finest the search goes: the card then stands wholly outside the border.
      expect(withBorder).toEqual({ ...place, y: place.y + 1 });
      // Under the border's own rule the card is whole or has no point in the pane or its border.
      const top = c.y * withBorder.zoom + withBorder.y;
      const bottom = (c.y + c.h) * withBorder.zoom + withBorder.y;
      expect(top >= PANE.h + 1 || (top >= 16 && bottom <= PANE.h - 16)).toBe(true);
    });

    it("gives the view it had when the border is 0", () => {
      expect(wholeCardView([a], ["a"], PANE, PAD, null, 1, 0.3, "centre", 0)).toEqual(place);
    });
  });

  describe("a frame held at the top stays at the top (design row W1)", () => {
    // The D1 boxes of design round 4 at 360 by 740: Colour is framed, Logo type sits under it.
    const d1 = [
      box("color", 2376, 40, 320, 201, 23.5),
      box("logo-type", 2376, 400, 320, 117, 23.5),
    ];
    const pane360 = { w: 310, h: 516 };
    const pad360 = { top: 16, right: 16, bottom: 74, left: 16 };
    const dock360: PaneRect = { left: 8, top: 458, right: 302, bottom: 508 };

    it("takes the next zoom down rather than a pan far below the place (0.85 and pan y 6, not 0.86 and 198)", () => {
      const view = wholeCardView(d1, ["color"], pane360, pad360, dock360, 0.9, 0.3, "top");
      expect(view).toEqual({ x: expect.any(Number), y: 6, zoom: 0.85, whole: true });
      expect(breaks(d1, view, pane360, dock360)).toEqual([]);
    });

    it("keeps the framed card's top with its label within 12 px of its place", () => {
      const view = wholeCardView(d1, ["color"], pane360, pad360, dock360, 0.9, 0.3, "top");
      // The place is the padded top: the label starts at pad.top.
      expect(view.y + 40 * view.zoom - 23.5 - pad360.top).toBeGreaterThanOrEqual(0);
      expect(view.y + 40 * view.zoom - 23.5 - pad360.top).toBeLessThanOrEqual(12);
    });

    it("still searches every pan when no zoom holds the place (the second pass)", () => {
      // An unframed card above the frame is cut at the top by every pan within 12 px of the place, at
      // every zoom: only a pan far below the place makes it whole, so the second pass takes it.
      const boxes = [box("a", 0, 0, 100, 60, 20), box("c", 0, -100, 100, 80, 20)];
      const pane = { w: 300, h: 330 };
      const pad = { top: 16, right: 16, bottom: 16, left: 16 };
      const view = wholeCardView(boxes, ["a"], pane, pad, null, 0.9, 0.3, "top");
      expect(view.whole).toBe(true);
      expect(view.zoom).toBe(0.9);
      expect(view.y).toBeGreaterThan(36 + 12);
      expect(breaks(boxes, view, pane, null)).toEqual([]);
    });

    it("gives a centred frame the view it had before W1", () => {
      const view = wholeCardView(d1, ["color"], pane360, pad360, dock360, 0.9, 0.3, "centre");
      expect(view).toEqual({ x: expect.any(Number), y: 196, zoom: 0.86, whole: true });
    });
  });

  it("uses the zooms the design names: 1 wide, 0.9 narrower, down to 0.3", () => {
    expect(WHOLE_ZOOM).toEqual({ wide: 1, narrow: 0.9, min: 0.3 });
    // A board narrower than 640 px frames the next node alone (design 3.4).
    expect(WHOLE_NARROW_BELOW).toBe(640);
    expect(wholePadding(true, 48)).toEqual({ top: 16, right: 16, bottom: 64, left: 16 });
  });
});

describe("wholeCardView on the board's own positions", () => {
  // A card at its room, with its far name over it (ORV-380); the dock stands in the pane's foot.
  const boxes: CardBox[] = Object.entries(BUSINESS_POSITIONS).map(([id, at]) => {
    const { width, room } = NODE_BOXES[id as keyof typeof NODE_BOXES];
    return box(id, at.x, at.y, width, room, FAR_NAME);
  });
  const dock: PaneRect = { left: 420, top: 636, right: 596, bottom: 684 };
  const pane = { w: 1016, h: 684 };

  it.each(["N1", "N4", "N9", "N13", "D1"] as const)(
    "gives %s a view that leaves every card whole or outside, and reads",
    (id) => {
      const step = nextStepOf(nextStepView(id, "th"));
      const framed = frameIdsOf(step, GRAPH, false);
      const view = wholeCardView(
        boxes,
        framed,
        pane,
        wholePadding(false, 48),
        dock,
        WHOLE_ZOOM.wide,
        WHOLE_ZOOM.min,
        "centre",
      );
      expect(view.whole).toBe(true);
      expect(breaks(boxes, view, pane, dock)).toEqual([]);
      // The cards hold the work now and are taller (ORV-380 design section 11): a framed set
      // reads from 0.4 up.
      expect(view.zoom).toBeGreaterThanOrEqual(0.4);
      expect(view.zoom).toBeLessThanOrEqual(1);
    },
  );

  // R-S2 (ORV-355): a board that no zoom can frame must not block the main thread. The reviewer's
  // input: the board's boxes plus one wall that is 50000 px wide, so no pan passes at any zoom. The
  // search used to visit every pan of every zoom (167 ms at 1016 by 684, 1643 ms at 2400 by 1300 on
  // the Mac). A work budget stops it. 600 ms is more than 12 times the capped search on the Mac (about
  // 45 ms) and well under the uncapped 1643 ms, so a CI runner at the ratio of 8 still passes and
  // the uncapped search is red at the larger pane.
  describe("a board no zoom can frame (R-S2)", () => {
    const wall = box("wall", BUSINESS_POSITIONS.positioning.x + 330, -5000, 50000, 10000, 23.5);
    const withWall = [...boxes.map((b) => ({ ...b, label: 23.5 })), wall];
    const BOUND_MS = 600;

    it.each([
      { w: 1016, h: 684 },
      { w: 2400, h: 1300 },
    ])("answers whole: false within the bound at a pane of $w by $h", (size) => {
      const started = performance.now();
      const view = wholeCardView(
        withWall,
        ["positioning"],
        size,
        wholePadding(false, 48),
        null,
        WHOLE_ZOOM.wide,
        WHOLE_ZOOM.min,
        "centre",
      );
      const took = performance.now() - started;
      expect(view.whole).toBe(false);
      expect(took, `${took.toFixed(0)} ms at ${size.w} by ${size.h}`).toBeLessThan(BOUND_MS);
    });

    it("gives the same plain view each time it is asked", () => {
      const ask = () =>
        wholeCardView(
          withWall,
          ["positioning"],
          { w: 1016, h: 684 },
          wholePadding(false, 48),
          null,
          WHOLE_ZOOM.wide,
          WHOLE_ZOOM.min,
          "centre",
        );
      expect(ask()).toEqual(ask());
    });
  });
});

// ----- ORV-367 design section 4: the board beside the panel (B1 and B2) -----

/** A card of 320 by 200 board px whose label takes 24 screen px above it. */
const OPENED_CARD = { id: "name", x: 1000, y: 500, w: 320, h: 200, label: 24 };
const SIDE_PANE = { w: 600, h: 700 };
/** The dock covers the pane's last 80 px. */
const DOCK_COVER = 80;

describe("leastPanTo (B1)", () => {
  it("moves nothing when the card and its label are whole and clear of the dock", () => {
    const view = { x: -900, y: -400, zoom: 1 };
    expect(leastPanTo(OPENED_CARD, view, SIDE_PANE, DOCK_COVER)).toEqual(view);
  });

  it("pans only the axis that cuts the card, and only as far as the margin", () => {
    // Left edge at 500, so the right edge is 820: 236 past 600 - 16.
    const out = leastPanTo(OPENED_CARD, { x: -500, y: -400, zoom: 1 }, SIDE_PANE, DOCK_COVER);
    expect(out).toEqual({ x: -736, y: -400, zoom: 1 });
  });

  it("lifts a card that the dock covers", () => {
    // Bottom at 700, the dock starts at 620: up to 620 - 16.
    const out = leastPanTo(OPENED_CARD, { x: -900, y: 0, zoom: 1 }, SIDE_PANE, DOCK_COVER);
    expect(out).toEqual({ x: -900, y: -96, zoom: 1 });
  });

  it("brings the label back when it is above the pane", () => {
    const out = leastPanTo(OPENED_CARD, { x: -900, y: -500, zoom: 1 }, SIDE_PANE, DOCK_COVER);
    expect(out).toEqual({ x: -900, y: -460, zoom: 1 });
  });

  it("shows the start of a card wider than the pane", () => {
    const out = leastPanTo(OPENED_CARD, { x: 0, y: -400, zoom: 1 }, { w: 300, h: 700 }, DOCK_COVER);
    expect(out.x).toBe(-984);
  });
});

describe("centreOn (B2)", () => {
  it("puts the card with its label in the middle of the part above the dock", () => {
    const out = centreOn(OPENED_CARD, SIDE_PANE, DOCK_COVER, 1);
    expect(out.zoom).toBe(1);
    expect(out.x + 1000 + 160).toBe(300);
    // Label top 24 above the card: the pair is centred in 620 px.
    expect(out.y + 500 - 24).toBe((620 - 224) / 2);
  });

  it.each([
    [0.5, 0.8],
    [0.9, 0.9],
    [2, 1],
  ])("holds the zoom %f between 0.8 and 1", (now, zoom) => {
    expect(centreOn(OPENED_CARD, SIDE_PANE, DOCK_COVER, now).zoom).toBe(zoom);
  });

  it("zooms out further only when the card would not fit", () => {
    const out = centreOn(OPENED_CARD, { w: 200, h: 700 }, DOCK_COVER, 1);
    expect(out.zoom).toBeCloseTo((200 - 32) / 320, 5);
  });
});

/**
 * ORV-368 review R1: what a fixture view offers to pay for, its door takes. The preconditions are
 * those of the three doors: a positioning not agreed, a statement or none needed, a ready frame.
 */
describe.each(LOCALES)("what the fixture views offer in %s", (locale) => {
  it.each(NEXT_STATE_IDS)("%s offers no step its door refuses", (id) => {
    const view = nextStepView(id, locale);
    if (stepOffered(view, "positioning")) {
      expect(view.positioning.gate).not.toMatch(/^(given|confirmed)$/);
    }
    if (stepOffered(view, "brand")) {
      const { skipped, needsValue, statement, options } = view.positioning;
      expect(statement !== null || options !== null || skipped || needsValue).toBe(true);
    }
    if (stepOffered(view, "logo")) {
      const logo = view.foundation.find((n) => n.id === "logo-mark");
      expect(logo?.id === "logo-mark" && logo.frame.status).toBe("ready");
    }
  });
});

describe("an opened card beside the run's floating line (ORV-374)", () => {
  const card: CardBox = { id: "name", x: 1000, y: 500, w: 320, h: 200, label: 24 };
  const pane = { w: 600, h: 700 };

  it("pans a card out from under the line", () => {
    const under = { x: -900, y: -460, zoom: 1 };
    expect(leastPanTo(card, under, pane, 80)).toEqual(under);
    expect(leastPanTo(card, under, pane, 80, 66)).toEqual({ x: -900, y: -394, zoom: 1 });
  });

  it("centres between the line and the dock", () => {
    const out = centreOn(card, pane, 80, 1, 66);
    // The label's top: 66 of line, then the pair centred in the 554 px left.
    expect(out.y + 500 - 24).toBe(66 + (554 - 224) / 2);
  });
});

describe("outOfDateOf: the settled steps an earlier change left behind (ORV-368 design section 5)", () => {
  it.each([
    ["settled", []],
    ["logoStale", ["logo-mark"]],
    ["repicked", ["identity-frame", "core-idea", "logo-mark"]],
  ] as const)("%s: %o", (moment, nodes) => {
    const view = runFixture("th", moment);
    expect(nextStepOf(view, { drafts: true }).kind).toBe("done");
    expect(outOfDateOf(view)).toEqual(nodes);
  });
});
