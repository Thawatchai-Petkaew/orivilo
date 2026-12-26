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
import { BUSINESS_STAGES } from "./business-graph";
import {
  brandFrameIds,
  type DraftedNextStep,
  frameIdsOf,
  nextStepOf,
  PATH_NODES,
  pathStateOf,
  type NextStep,
  type PathState,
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

describe("Colour comes before Logo mark (ORV-363 S2)", () => {
  it("names Colour first when both are out of date: the logo is drawn in the colour", () => {
    const view = nextStepView("D1", "th");
    const stale = {
      ...view,
      foundation: view.foundation.map((n) =>
        n.id === "color" || n.id === "logo-mark"
          ? { ...n, standing: { ...n.standing, is: "changed" as const } }
          : n,
      ),
    };
    expect(outOfDateOf(stale)).toEqual(["color", "logo-mark"]);
  });
});

describe("the path (spec row 24)", () => {
  it("lists the ten path nodes in fill order", () => {
    expect([...PATH_NODES]).toEqual([
      "positioning",
      "identity-frame",
      "architecture",
      "name",
      "core-idea",
      "verbal",
      "logo-type",
      "color",
      "logo-mark",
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

  it("N1: Positioning is next, the other nine wait", () => {
    expect(PATH_OF("N1", locale)).toEqual(["next", ...Array<PathState>(9).fill("waiting")]);
  });

  it("N4: Positioning done, Brand personality next, Brand architecture open, the other seven wait", () => {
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
      "waiting",
    ]);
  });

  // Nothing drafted: the path passes the words by and leaves them open (ORV-376 2.4).
  it("D1: all but the words, never drafted, are done", () => {
    const want = Array<PathState>(10).fill("done");
    want[PATH_NODES.indexOf("verbal")] = "open";
    expect(PATH_OF("D1", locale)).toEqual(want);
  });

  it("D2: Core idea is skipped, the words never drafted, the other eight are done", () => {
    expect(PATH_OF("D2", locale)).toEqual([
      "done",
      "done",
      "done",
      "done",
      "skipped",
      "open",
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
    // The brand words were never drafted here, and the path passes them by.
    for (const node of view.foundation.filter((n) => n.id !== "verbal")) {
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

// ----- what the first view frames (design 3.4) -----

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

describe("brandFrameIds (ORV-380 F1 and R2: the run has ended or no step is next)", () => {
  const next = { kind: "next", state: "N1", node: "positioning" } as DraftedNextStep;
  const done = { kind: "done", state: "D1" } as DraftedNextStep;
  const stopped: DraftedNextStep = {
    kind: "stopped",
    state: "X1",
    node: "architecture",
    reason: "business.architecture.notInVersion",
  };

  it("holds the six brand cards and the card whose turn it is", () => {
    expect([...(brandFrameIds(next, false, true) ?? [])].sort()).toEqual(
      [...BRAND, "positioning"].sort(),
    );
  });
  it.each([done, stopped])("holds the six brand cards where no step is next ($state)", (step) => {
    expect([...(brandFrameIds(step, false, false) ?? [])].sort()).toEqual([...BRAND].sort());
  });
  it("names a turn that is a brand card once", () => {
    const step = { kind: "next", state: "N9", node: "color" } as DraftedNextStep;
    expect(brandFrameIds(step, false, true)).toHaveLength(BRAND.length);
  });
  it("holds one card on a phone", () => {
    expect(brandFrameIds(done, true, false)).toEqual(["color"]);
    expect(brandFrameIds(next, true, true)).toEqual(["logo-mark"]);
  });
  it("has no say while a step is next and no run has just ended", () => {
    expect(brandFrameIds(next, false, false)).toBeNull();
    expect(brandFrameIds(next, true, false)).toBeNull();
  });
});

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

/**
 * ORV-368 review R1: what a fixture view offers to pay for, its door takes. The preconditions are
 * those of the three doors: a "value" answer, also over an agreed positioning (ORV-381), a statement
 * or none needed, a ready frame.
 */
describe.each(LOCALES)("what the fixture views offer in %s", (locale) => {
  it.each(NEXT_STATE_IDS)("%s offers no step its door refuses", (id) => {
    const view = nextStepView(id, locale);
    if (stepOffered(view, "positioning")) {
      const value = view.nodes
        .flatMap((node) => node.fields)
        .find((field) => field.field === "positioning.value");
      expect(value?.answer ?? null).not.toBeNull();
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

describe("outOfDateOf: the settled steps an earlier change left behind (ORV-368 design section 5)", () => {
  it.each([
    ["settled", []],
    ["logoStale", ["logo-mark"]],
    ["repicked", ["identity-frame", "core-idea", "verbal", "logo-mark"]],
  ] as const)("%s: %o", (moment, nodes) => {
    const view = runFixture("th", moment);
    // Also with the words out of date behind an earlier step: the line of those steps leads.
    expect(nextStepOf(view, { drafts: true }).kind).toBe("done");
    expect(outOfDateOf(view)).toEqual(nodes);
  });

  it("names the words to check once they are the first step out of date (ORV-376 2.4)", () => {
    const view = runFixture("th", "repicked");
    const settled = {
      ...view,
      foundation: view.foundation.map((n) =>
        n.id === "identity-frame" || n.id === "core-idea"
          ? { ...n, standing: { ...n.standing, is: "person" as const } }
          : n,
      ),
    };
    expect(nextStepOf(settled)).toMatchObject({ state: "N15", node: "verbal" });
  });

  it.each(["brand", "done"] as const)(
    "%s: names the drafted words, and passes them by while nothing is drafted",
    (moment) => {
      const view = runFixture("th", moment);
      const words = view.foundation.find((n) => n.id === "verbal");
      expect(pathStateOf(view, nextStepOf(view), "verbal")).not.toBe("stopped");
      expect(words?.standing.is === "none" || words?.standing.is === "draft").toBe(true);
    },
  );
});

/** ORV-381 tech notes section 7: a set stays beside an answer, and one out of date is not named. */
describe("the walk and an answered positioning", () => {
  it("passes an agreed one by, also with its set there", () => {
    const view = runFixture("th", "chosen");
    expect(view.positioning.controls).toContain("pick");
    expect(nextStepOf(view, { drafts: true })).not.toMatchObject({ node: "positioning" });
  });

  it("never names one that is out of date, with a set for the answers of now or without", () => {
    const old = runFixture("th", "oldAnswers");
    expect(old.positioning.controls).toContain("draft");
    const drafted = { ...old.positioning, controls: ["pick" as const, "edit" as const] };
    for (const positioning of [
      old.positioning,
      { ...old.positioning, controls: ["edit" as const] },
      drafted,
      { ...drafted, gate: "awaiting-choice" as const },
    ]) {
      const view = { ...old, positioning };
      expect(nextStepOf(view, { drafts: true })).not.toMatchObject({ kind: "next" });
      expect(outOfDateOf(view)[0]).toBe("positioning");
    }
  });
});
