import { describe, expect, it } from "vitest";
import { STAND_IN_LINEUP } from "../color-fixtures";
import type { StoredBrandDraft } from "./brand-draft";
import { newestByNode, storedEntrySchema, type NewestByNode, type StoredEntry } from "./foundation";
import {
  blockCause,
  coreIdeaGate,
  derivedArchitecture,
  entryAllowed,
  giveOwnOffered,
  FOUNDATION_EDGES,
  FOUNDATION_NODES,
  FOUNDATION_REQUIRES,
  foundationMarks,
  foundationRoots,
  foundationState,
  MARK_NUMBERS,
  ownStatus,
  positioningNow,
  propagateMarks,
  ROOT_IDS,
  type FoundationResult,
  type FoundationNodeId,
  type FoundationRoots,
  type MarkGraph,
  type OwnStatus,
  type RootStatus,
} from "./foundation-marks";
import { expressionOf } from "./expression";
import { positioningGate, type GateState, type StoredChoice } from "./positioning";

// ORV-291 tech notes section 13, T4 to T6; spec rows 4 to 7, W4 and `foundation-roots-1`.

const AXES = { playful: 0, expressive: 25, structured: 50, warm: 75, premium: 100 };
type EntryOf<N extends StoredEntry["node"]> = Extract<StoredEntry, { node: N }>;
const entry = (kind: "given" | "skipped", id = "e1", createdAt = "2026-11-19T03:00:00.000Z") =>
  storedEntrySchema.parse({
    id,
    node: "identity-frame",
    kind,
    payload: kind === "given" ? { axes: AXES } : {},
    createdAt,
  }) as EntryOf<"identity-frame">;
const answer = (subBrands: boolean, id = "a1", createdAt = "2026-11-19T03:00:00.000Z") =>
  storedEntrySchema.parse({
    id,
    node: "architecture",
    kind: "answered",
    payload: { subBrands },
    createdAt,
  }) as EntryOf<"architecture">;
const typographyEntry = (
  scripts: "thai-latin" | "thai" | "latin" = "thai-latin",
  id = "t1",
  createdAt = "2026-11-19T03:00:00.000Z",
) =>
  storedEntrySchema.parse({
    id,
    node: "typography",
    kind: "answered",
    payload: { scripts },
    createdAt,
  }) as EntryOf<"typography">;
const logoTypeEntry = (appIcon: boolean, id = "g1", createdAt = "2026-11-19T03:00:00.000Z") =>
  storedEntrySchema.parse({
    id,
    node: "logo-type",
    kind: "answered",
    payload: { appIcon },
    createdAt,
  }) as EntryOf<"logo-type">;
const nameEntry = (name = "ORIVILO", id = "n1", createdAt = "2026-11-19T03:00:00.000Z") =>
  storedEntrySchema.parse({
    id,
    node: "name",
    kind: "given",
    payload: { name },
    createdAt,
  }) as EntryOf<"name">;
const idea = (kind: "written" | "skipped", id = "c1", createdAt = "2026-11-19T03:00:00.000Z") =>
  storedEntrySchema.parse({
    id,
    node: "core-idea",
    kind,
    payload: kind === "written" ? { statement: "One thing to remember", remember: "x" } : {},
    createdAt,
  }) as EntryOf<"core-idea">;
/** The newest entry of each node, none unless named. */
const newestOf = (some: Partial<NewestByNode> = {}): NewestByNode => ({
  "identity-frame": null,
  architecture: null,
  name: null,
  "core-idea": null,
  "competitive-frame": null,
  typography: null,
  "logo-type": null,
  color: null,
  "verbal-vision": null,
  "verbal-values": null,
  "verbal-voice": null,
  "verbal-messages": null,
  "look-feel": null,
  ...some,
});
/** Every node's own status, open unless named. */
const ownOf = (
  some: Partial<Record<FoundationNodeId, OwnStatus>> = {},
): Record<FoundationNodeId, OwnStatus> => ({
  "identity-frame": "open",
  architecture: "open",
  name: "open",
  "core-idea": "open",
  "logo-type": "open",
  "logo-mark": "open",
  color: "open",
  typography: "open",
  ...some,
});

describe("the lists", () => {
  it("holds the eight nodes in fill order, their requires in ORV-126 order, and one edge per require", () => {
    expect(FOUNDATION_NODES).toEqual([
      "identity-frame",
      "architecture",
      "name",
      "core-idea",
      "logo-type",
      "logo-mark",
      "color",
      "typography",
    ]);
    expect(FOUNDATION_REQUIRES).toEqual({
      "identity-frame": ["positioning"],
      architecture: ["situation", "positioning"],
      name: ["positioning", "architecture"],
      "core-idea": ["positioning", "identity-frame"],
      "logo-type": ["architecture", "name"],
      "logo-mark": ["core-idea", "logo-type"],
      color: ["competitive-frame", "identity-frame"],
      typography: ["identity-frame"],
    });
    expect(FOUNDATION_EDGES).toEqual([
      ["positioning", "identity-frame"],
      ["situation", "architecture"],
      ["positioning", "architecture"],
      ["positioning", "name"],
      ["architecture", "name"],
      ["positioning", "core-idea"],
      ["identity-frame", "core-idea"],
      ["architecture", "logo-type"],
      ["name", "logo-type"],
      ["core-idea", "logo-mark"],
      ["logo-type", "logo-mark"],
      ["competitive-frame", "color"],
      ["identity-frame", "color"],
      ["identity-frame", "typography"],
    ]);
  });

  it("gives the board thirteen nodes and twenty edges (ORV-298 W2 with ORV-339's logo mark in): ORV-281's five and six, plus these", () => {
    expect(5 + FOUNDATION_NODES.length).toBe(13);
    expect(6 + FOUNDATION_EDGES.length).toBe(20);
  });

  it("sorts by the ORV-126 node numbers", () => {
    expect(MARK_NUMBERS).toEqual({
      situation: 1,
      "competitive-frame": 5,
      positioning: 6,
      "identity-frame": 7,
      architecture: 8,
      name: 9,
      "core-idea": 11,
      "logo-type": 13,
      "logo-mark": 14,
      color: 15,
      typography: 16,
    });
  });
});

describe("roots", () => {
  const roots = (state: GateState, skipped: boolean) => foundationRoots({ state, skipped });

  it("situation is done on every saved project", () => {
    for (const state of ["open", "awaiting-choice", "given", "confirmed"] as const) {
      expect(roots(state, false).situation).toBe("done");
    }
  });

  it("given and confirmed are done", () => {
    expect(roots("given", false).positioning).toBe("done");
    expect(roots("confirmed", false).positioning).toBe("done");
  });

  it("open with skipped is skipped, and only open with skipped", () => {
    expect(roots("open", true).positioning).toBe("skipped");
    expect(roots("awaiting-choice", true).positioning).toBe("open");
  });

  it("open, a stale open and awaiting-choice are open and not skipped", () => {
    expect(roots("open", false).positioning).toBe("open");
    expect(roots("awaiting-choice", false).positioning).toBe("open");
    const stale = positioningGate({
      newestIntakeId: "intake-b",
      choice: {
        id: "c",
        intakeId: "intake-a",
        createdAt: "2026-11-18T03:04:05.000Z",
        kind: "written",
        statement: "x",
        draftId: null,
        option: null,
      } satisfies StoredChoice,
      draftOfNewest: false,
    });
    expect(stale).toEqual({ state: "open", skipped: false, stale: true });
    expect(foundationRoots(stale).positioning).toBe("open");
  });

  it("a given or confirmed gate is done even when a skip flag came with it", () => {
    expect(roots("given", true).positioning).toBe("done");
  });

  // T9, row 7: `expression-roots-1`.
  it("competitive-frame is done on every gate state, whatever the gate", () => {
    for (const state of ["open", "awaiting-choice", "given", "confirmed"] as const) {
      for (const skipped of [false, true]) {
        expect(roots(state, skipped)["competitive-frame"], `${state} ${skipped}`).toBe("done");
      }
    }
    expect(foundationRoots({ state: "open", skipped: false })).toEqual({
      situation: "done",
      "competitive-frame": "done",
      positioning: "open",
    });
  });

  it("lists the roots in ORV-126 number order, and the numbers agree", () => {
    expect(ROOT_IDS).toEqual(["situation", "competitive-frame", "positioning"]);
    const numbers = ROOT_IDS.map((id) => MARK_NUMBERS[id]);
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
  });
});

describe("own status of the core idea", () => {
  it("is given for a written entry, skipped for a skip and open for none (core-idea-gate-1)", () => {
    expect(ownStatus(newestOf({ "core-idea": idea("written") }))).toEqual(
      ownOf({ "core-idea": "given" }),
    );
    expect(ownStatus(newestOf({ "core-idea": idea("skipped") }))).toEqual(
      ownOf({ "core-idea": "skipped" }),
    );
    expect(ownStatus(newestOf())["core-idea"]).toBe("open");
  });

  it("reads no other node's entry", () => {
    expect(
      ownStatus(newestOf({ "identity-frame": entry("given"), name: nameEntry() }))["core-idea"],
    ).toBe("open");
  });
});

describe("own status", () => {
  it("color is derived when all three decisions are made, and open otherwise (color-node-1)", () => {
    const personality = entry("given");
    const lineup = storedEntrySchema.parse({
      id: "l1",
      node: "competitive-frame",
      kind: "lineup",
      payload: { lineup: [{ name: "a", hex: "#5B3FD9" }] },
      createdAt: "2026-11-19T03:00:00.000Z",
    }) as EntryOf<"competitive-frame">;
    expect(
      ownStatus(newestOf({ "identity-frame": personality, "competitive-frame": lineup })).color,
    ).toBe("derived");
    expect(ownStatus(newestOf({ "identity-frame": personality })).color).toBe("open"); // two of three
    expect(ownStatus(newestOf({ "competitive-frame": lineup })).color).toBe("open"); // none
    expect(
      ownStatus(newestOf({ "identity-frame": entry("skipped"), "competitive-frame": lineup }))
        .color,
    ).toBe("open");
    expect(ownStatus(newestOf()).color).toBe("open");
  });

  // typography-node-1: derived with an entry, open without one; it reads no other node.
  it("typography is derived with an entry of any answer, and open without one", () => {
    for (const scripts of ["thai-latin", "thai", "latin"] as const) {
      expect(ownStatus(newestOf({ typography: typographyEntry(scripts) })).typography).toBe(
        "derived",
      );
    }
    expect(ownStatus(newestOf()).typography).toBe("open");
    expect(
      ownStatus(newestOf({ "identity-frame": entry("given"), name: nameEntry() })).typography,
    ).toBe("open");
    expect(ownStatus(newestOf({ typography: typographyEntry() }))).toEqual(
      ownOf({ typography: "derived" }),
    );
  });

  // logo-type-1: derived with a decision (a name and the answer, or a long name), open otherwise.
  it("logo type is derived with a decision, and open without one", () => {
    const long = nameEntry("Chase Manhattan Bank");
    // A short name needs the answer; either answer decides.
    expect(ownStatus(newestOf({ name: nameEntry() }))["logo-type"]).toBe("open");
    for (const appIcon of [true, false]) {
      expect(
        ownStatus(newestOf({ name: nameEntry(), "logo-type": logoTypeEntry(appIcon) }))[
          "logo-type"
        ],
      ).toBe("derived");
    }
    // A long name decides by itself, with no answer.
    expect(ownStatus(newestOf({ name: long }))["logo-type"]).toBe("derived");
    // An answer with no name decides nothing.
    expect(ownStatus(newestOf({ "logo-type": logoTypeEntry(true) }))["logo-type"]).toBe("open");
    expect(ownStatus(newestOf())["logo-type"]).toBe("open");
    // It never reads the architecture here: the marks block it, ownStatus does not.
    expect(ownStatus(newestOf({ name: nameEntry(), "logo-type": logoTypeEntry(false) }))).toEqual(
      ownOf({ name: "given", "logo-type": "derived" }),
    );
  });

  // logo-node-1: no entry holds the logo mark, so no entry of another node changes its own status.
  it("logo mark is open whatever the entries hold", () => {
    expect(ownStatus(newestOf())["logo-mark"]).toBe("open");
    expect(
      ownStatus(
        newestOf({
          "identity-frame": entry("given"),
          architecture: answer(false),
          name: nameEntry(),
          "core-idea": idea("written"),
          "logo-type": logoTypeEntry(false),
          typography: typographyEntry(),
        }),
      )["logo-mark"],
    ).toBe("open");
  });

  it("is open with no entry, skipped for a skip and given for a given entry", () => {
    expect(ownStatus(newestOf())).toEqual(ownOf());
    expect(ownStatus(newestOf({ "identity-frame": entry("skipped") }))).toEqual(
      ownOf({ "identity-frame": "skipped" }),
    );
    expect(ownStatus(newestOf({ "identity-frame": entry("given") }))).toEqual(
      ownOf({ "identity-frame": "given" }),
    );
  });

  // architecture-derive-1 and working-name-1.
  it("architecture is derived for the answer no, open for yes and open for none", () => {
    expect(ownStatus(newestOf({ architecture: answer(false) })).architecture).toBe("derived");
    expect(ownStatus(newestOf({ architecture: answer(true) })).architecture).toBe("open");
    expect(ownStatus(newestOf()).architecture).toBe("open");
  });

  it("name is given with an entry and open without one, and no node reads another's entry", () => {
    expect(ownStatus(newestOf({ name: nameEntry() })).name).toBe("given");
    expect(ownStatus(newestOf()).name).toBe("open");
    expect(ownStatus(newestOf({ name: nameEntry(), architecture: answer(false) }))).toEqual(
      ownOf({ name: "given", architecture: "derived" }),
    );
  });
});

/** One line per node, in W4's print form. */
function line<N extends string>(
  graph: MarkGraph<N>,
  results: Record<N, FoundationResult<string>>,
): string {
  return graph.nodes
    .map((n) => {
      const r = results[n];
      const status = r.status === "open" && r.skipped ? "skipped" : r.status;
      return (
        `${n}:${status}` +
        (r.blockedBy.length > 0 ? `/blockedBy=${r.blockedBy.join(",")}` : "") +
        (r.provisionalOn.length > 0 ? `/provisionalOn=${r.provisionalOn.join(",")}` : "") +
        (r.unchecked.length > 0 ? `/unchecked=${r.unchecked.join(",")}` : "")
      );
    })
    .join(" ");
}

const roots = (positioning: RootStatus): FoundationRoots => ({
  situation: "done",
  "competitive-frame": "done",
  positioning,
});

describe("W4", () => {
  // The four nodes of ORV-126 with W4's requires: the algorithm runs over them already in PR 1.
  const W4 = {
    nodes: ["identity-frame", "architecture", "name", "core-idea"],
    requires: {
      "identity-frame": ["positioning"],
      architecture: ["situation", "positioning"],
      name: ["positioning", "architecture"],
      "core-idea": ["positioning", "identity-frame"],
    },
    number: {
      situation: 1,
      "competitive-frame": 5,
      positioning: 6,
      "identity-frame": 7,
      architecture: 8,
      name: 9,
      "core-idea": 11,
    },
  } as const satisfies MarkGraph<"identity-frame" | "architecture" | "name" | "core-idea">;
  type N = (typeof W4.nodes)[number];
  const graph: MarkGraph<N> = {
    nodes: W4.nodes,
    requires: W4.requires,
    number: W4.number,
  };
  const GIVEN: Record<N, OwnStatus> = {
    "identity-frame": "given",
    architecture: "derived",
    name: "given",
    "core-idea": "given",
  };
  const OPEN: Record<N, OwnStatus> = {
    "identity-frame": "open",
    architecture: "open",
    name: "open",
    "core-idea": "open",
  };
  const run = (positioning: RootStatus, own: Record<N, OwnStatus>) =>
    line(graph, propagateMarks(graph, roots(positioning), own));

  it("case 1: positioning done, all given", () => {
    expect(run("done", GIVEN)).toBe(
      "identity-frame:given architecture:derived name:given core-idea:given",
    );
  });

  it("case 2: the same with positioning skipped", () => {
    expect(run("skipped", GIVEN)).toBe(
      "identity-frame:given/unchecked=positioning architecture:derived/provisionalOn=positioning name:given/unchecked=positioning core-idea:given/unchecked=positioning",
    );
  });

  it("case 3: positioning open and nothing else stored", () => {
    expect(run("open", OPEN)).toBe(
      "identity-frame:blocked/blockedBy=positioning architecture:blocked/blockedBy=positioning name:blocked/blockedBy=positioning core-idea:blocked/blockedBy=positioning",
    );
  });

  it("case 4: positioning done, the personality skipped, architecture yes, core idea given", () => {
    expect(
      run("done", {
        "identity-frame": "skipped",
        architecture: "open",
        name: "open",
        "core-idea": "given",
      }),
    ).toBe(
      "identity-frame:skipped architecture:open name:blocked/blockedBy=architecture core-idea:given/unchecked=identity-frame",
    );
  });

  it("case 5: the values of case 1 with positioning open", () => {
    expect(run("open", GIVEN)).toBe(
      "identity-frame:given/unchecked=positioning architecture:blocked/blockedBy=positioning name:given/unchecked=positioning core-idea:given/unchecked=positioning",
    );
  });

  it("each list is sorted by node number, whatever the order of the requires", () => {
    // situation is open (a block), positioning skipped and a skipped (two skips): b's own given
    // lists all three, by number 1, 6, 7.
    const open: FoundationRoots = {
      situation: "open",
      "competitive-frame": "done",
      positioning: "skipped",
    };
    const g = (order: Array<"a" | "situation" | "positioning">): MarkGraph<"a" | "b"> => ({
      nodes: ["a", "b"],
      requires: { a: ["positioning"], b: order },
      number: { situation: 1, "competitive-frame": 5, positioning: 6, a: 7, b: 8 },
    });
    for (const order of [
      ["a", "situation", "positioning"],
      ["situation", "positioning", "a"],
      ["positioning", "a", "situation"],
    ] as const) {
      const r = propagateMarks(g([...order]), open, { a: "skipped", b: "given" });
      expect(r.b.unchecked, order.join(",")).toEqual(["situation", "positioning", "a"]);
    }
  });

  it("a node rests on a skipped root through two requires and lists it once", () => {
    const r = propagateMarks(graph, roots("skipped"), GIVEN);
    expect(r.name.unchecked).toEqual(["positioning"]);
    expect(r["core-idea"].unchecked).toEqual(["positioning"]);
  });

  it("a node that is not given keeps what it rests on that is not skipped under unchecked", () => {
    // a is given with positioning open (unchecked positioning); b, derived, requires only a.
    const g: MarkGraph<"a" | "b"> = {
      nodes: ["a", "b"],
      requires: { a: ["positioning"], b: ["a"] },
      number: { situation: 1, "competitive-frame": 5, positioning: 6, a: 7, b: 8 },
    };
    const r = propagateMarks(g, roots("open"), { a: "given", b: "derived" });
    expect(r.b).toEqual({
      status: "derived",
      skipped: false,
      blockedBy: [],
      provisionalOn: [],
      unchecked: ["positioning"],
    });
  });

  it("a skip a require rests on passes on as a skip, a given one on as unchecked", () => {
    const g: MarkGraph<"a" | "b"> = {
      nodes: ["a", "b"],
      requires: { a: ["positioning"], b: ["a"] },
      number: { situation: 1, "competitive-frame": 5, positioning: 6, a: 7, b: 8 },
    };
    // a is derived on a skipped positioning; b, derived, rests on a: positioning stays a skip.
    expect(propagateMarks(g, roots("skipped"), { a: "derived", b: "derived" }).b).toEqual({
      status: "derived",
      skipped: false,
      blockedBy: [],
      provisionalOn: ["positioning"],
      unchecked: [],
    });
  });

  it("a given node rests on what its given require is unchecked against, and lists it", () => {
    const g: MarkGraph<"a" | "b"> = {
      nodes: ["a", "b"],
      requires: { a: ["positioning"], b: ["a"] },
      number: { situation: 1, "competitive-frame": 5, positioning: 6, a: 7, b: 8 },
    };
    // a is given with positioning open; b, given, requires only a: nothing blocks b, a's gap travels.
    const r = propagateMarks(g, roots("open"), { a: "given", b: "given" });
    expect(r.a.unchecked).toEqual(["positioning"]);
    expect(r.b.unchecked).toEqual(["positioning"]);
  });

  it("lists each node once in provisionalOn, blockedBy and unchecked, however many requires reach it", () => {
    const g: MarkGraph<"a" | "b"> = {
      nodes: ["a", "b"],
      requires: { a: ["positioning"], b: ["positioning", "a"] },
      number: { situation: 1, "competitive-frame": 5, positioning: 6, a: 7, b: 8 },
    };
    // Skipped positioning reaches b directly and through a (provisional): once.
    expect(
      propagateMarks(g, roots("skipped"), { a: "derived", b: "open" }).b.provisionalOn,
    ).toEqual(["positioning"]);
    // Open positioning blocks b directly and through a (blocked by it): once.
    expect(propagateMarks(g, roots("open"), { a: "open", b: "open" }).b.blockedBy).toEqual([
      "positioning",
    ]);
    // Positioning gap reaches a given b directly (open) and through a given a (unchecked): once.
    expect(propagateMarks(g, roots("open"), { a: "given", b: "given" }).b.unchecked).toEqual([
      "positioning",
    ]);
    // A non-given b that rests on a given a and an unchecked root: once in unchecked.
    const g2: MarkGraph<"a" | "b" | "c"> = {
      nodes: ["a", "b", "c"],
      requires: { a: ["positioning"], b: ["a"], c: ["a", "b"] },
      number: { situation: 1, "competitive-frame": 5, positioning: 6, a: 7, b: 8, c: 9 },
    };
    expect(
      propagateMarks(g2, roots("open"), { a: "given", b: "derived", c: "derived" }).c.unchecked,
    ).toEqual(["positioning"]);
  });

  it("a blocked require passes its causes on, not itself", () => {
    const g: MarkGraph<"a" | "b"> = {
      nodes: ["a", "b"],
      requires: { a: ["positioning"], b: ["a"] },
      number: { situation: 1, "competitive-frame": 5, positioning: 6, a: 7, b: 8 },
    };
    const r = propagateMarks(g, roots("open"), { a: "open", b: "open" });
    expect(r.a.blockedBy).toEqual(["positioning"]);
    expect(r.b.blockedBy).toEqual(["positioning"]);
  });

  it("a skipped require is provisional for an open node, and the node is not blocked", () => {
    const g: MarkGraph<"a" | "b"> = {
      nodes: ["a", "b"],
      requires: { a: ["positioning"], b: ["a"] },
      number: { situation: 1, "competitive-frame": 5, positioning: 6, a: 7, b: 8 },
    };
    const r = propagateMarks(g, roots("done"), { a: "skipped", b: "open" });
    expect(r.a).toEqual({
      status: "open",
      skipped: true,
      blockedBy: [],
      provisionalOn: [],
      unchecked: [],
    });
    expect(r.b).toEqual({
      status: "open",
      skipped: false,
      blockedBy: [],
      provisionalOn: ["a"],
      unchecked: [],
    });
  });

  it("a block wins over an own skip: the node is blocked, not skipped", () => {
    const g: MarkGraph<"a"> = {
      nodes: ["a"],
      requires: { a: ["positioning"] },
      number: { situation: 1, "competitive-frame": 5, positioning: 6, a: 7 },
    };
    const r = propagateMarks(g, roots("open"), { a: "skipped" });
    expect(r.a.status).toBe("blocked");
    expect(r.a.skipped).toBe(false);
  });

  it("a graph that lists a require after its node is refused, not read as open", () => {
    const g: MarkGraph<"a" | "b"> = {
      nodes: ["a", "b"],
      requires: { a: ["b"], b: ["positioning"] },
      number: { situation: 1, "competitive-frame": 5, positioning: 6, a: 7, b: 8 },
    };
    expect(() => propagateMarks(g, roots("done"), { a: "open", b: "open" })).toThrow();
  });
});

describe("the marks of the nodes built so far", () => {
  const marks = (positioning: RootStatus, own: OwnStatus) =>
    foundationMarks(roots(positioning), ownOf({ "identity-frame": own }))["identity-frame"];

  it("matches W4 cases 1, 2, 3, 4 and 5 for identity-frame", () => {
    expect(marks("done", "given")).toEqual({
      status: "given",
      skipped: false,
      blockedBy: [],
      provisionalOn: [],
      unchecked: [],
    });
    expect(marks("skipped", "given")).toEqual({
      status: "given",
      skipped: false,
      blockedBy: [],
      provisionalOn: [],
      unchecked: ["positioning"],
    });
    expect(marks("open", "open")).toEqual({
      status: "blocked",
      skipped: false,
      blockedBy: ["positioning"],
      provisionalOn: [],
      unchecked: [],
    });
    expect(marks("done", "skipped")).toEqual({
      status: "open",
      skipped: true,
      blockedBy: [],
      provisionalOn: [],
      unchecked: [],
    });
    expect(marks("open", "given").unchecked).toEqual(["positioning"]);
    expect(marks("open", "given").status).toBe("given");
  });

  it("an open node with positioning skipped is open and provisional on positioning", () => {
    expect(marks("skipped", "open")).toEqual({
      status: "open",
      skipped: false,
      blockedBy: [],
      provisionalOn: ["positioning"],
      unchecked: [],
    });
  });
});

describe("block cause", () => {
  it("is positioning while positioning is open, and none when it is done or skipped", () => {
    expect(blockCause("identity-frame", roots("open"), ownOf())).toEqual(["positioning"]);
    expect(blockCause("identity-frame", roots("done"), ownOf())).toEqual([]);
    expect(blockCause("identity-frame", roots("skipped"), ownOf())).toEqual([]);
  });

  it("is computed as if the node held no entry: a given node still shows its cause", () => {
    expect(
      blockCause("identity-frame", roots("open"), ownOf({ "identity-frame": "given" })),
    ).toEqual(["positioning"]);
    expect(
      blockCause("identity-frame", roots("open"), ownOf({ "identity-frame": "skipped" })),
    ).toEqual(["positioning"]);
  });

  it("name is blocked by architecture while it is open, and by positioning first when that is open", () => {
    expect(blockCause("name", roots("done"), ownOf())).toEqual(["architecture"]);
    expect(blockCause("name", roots("done"), ownOf({ architecture: "derived" }))).toEqual([]);
    expect(blockCause("name", roots("open"), ownOf({ architecture: "derived" }))).toEqual([
      "positioning",
    ]);
    expect(blockCause("name", roots("open"), ownOf())).toEqual(["positioning"]);
    // The name's own entry never lifts the cause.
    expect(blockCause("name", roots("done"), ownOf({ name: "given" }))).toEqual(["architecture"]);
  });

  it("architecture is blocked by positioning alone: situation is done", () => {
    expect(blockCause("architecture", roots("open"), ownOf())).toEqual(["positioning"]);
    expect(blockCause("architecture", roots("done"), ownOf())).toEqual([]);
    expect(blockCause("architecture", roots("skipped"), ownOf())).toEqual([]);
  });
});

describe("allowed", () => {
  const NEWEST = {
    none: null,
    skipped: entry("skipped"),
    given: entry("given"),
  } as const;
  const POSITIONING: RootStatus[] = ["done", "skipped", "open"];

  // The "Allowed when" column of `foundation-entry-1`: given while no block cause and the newest
  // entry is not given; skipped while no block cause and no entry. ADR 0029: a given entry can be
  // saved again, whatever the block cause.
  const EXPECTED: Record<string, boolean> = {
    "done none given": true,
    "done none skipped": true,
    "done skipped given": true,
    "done skipped skipped": false,
    "done given given": true,
    "done given skipped": false,
    "skipped none given": true,
    "skipped none skipped": true,
    "skipped skipped given": true,
    "skipped skipped skipped": false,
    "skipped given given": true,
    "skipped given skipped": false,
    "open none given": false,
    "open none skipped": false,
    "open skipped given": false,
    "open skipped skipped": false,
    "open given given": true,
    "open given skipped": false,
  };

  it("holds the matrix of every kind against no entry, a skip and a given entry, with and without a block cause", () => {
    const got: Record<string, boolean> = {};
    for (const p of POSITIONING) {
      for (const [name, newest] of Object.entries(NEWEST)) {
        for (const kind of ["given", "skipped"] as const) {
          got[`${p} ${name} ${kind}`] = entryAllowed(
            { node: "identity-frame", kind },
            { roots: roots(p), newest: newestOf({ "identity-frame": newest }) },
          );
        }
      }
    }
    expect(got).toEqual(EXPECTED);
  });

  // The "Allowed when" column for the two kinds: no entry on the node for the answer (a name can be
  // saved again, ADR 0029), and nothing else. The
  // block cause is not consulted (a name may come first, the answer is an input of `situation`).
  it("architecture answered is allowed while the node has no entry and name given always, whatever the marks", () => {
    const got: Record<string, boolean> = {};
    for (const p of POSITIONING) {
      for (const [label, newest] of Object.entries({
        "no entry": newestOf(),
        "answer no": newestOf({ architecture: answer(false) }),
        "answer yes": newestOf({ architecture: answer(true) }),
        "name given": newestOf({ name: nameEntry() }),
        "personality skipped": newestOf({ "identity-frame": entry("skipped") }),
        "personality given": newestOf({ "identity-frame": entry("given") }),
      })) {
        got[`${p} / ${label} / architecture`] = entryAllowed(
          { node: "architecture", kind: "answered" },
          { roots: roots(p), newest },
        );
        got[`${p} / ${label} / name`] = entryAllowed(
          { node: "name", kind: "given" },
          { roots: roots(p), newest },
        );
      }
    }
    const expected: Record<string, boolean> = {};
    for (const p of POSITIONING) {
      expected[`${p} / no entry / architecture`] = true;
      expected[`${p} / no entry / name`] = true;
      expected[`${p} / answer no / architecture`] = false;
      expected[`${p} / answer no / name`] = true;
      expected[`${p} / answer yes / architecture`] = false;
      expected[`${p} / answer yes / name`] = true;
      expected[`${p} / name given / architecture`] = true;
      expected[`${p} / name given / name`] = true;
      expected[`${p} / personality skipped / architecture`] = true;
      expected[`${p} / personality skipped / name`] = true;
      expected[`${p} / personality given / architecture`] = true;
      expected[`${p} / personality given / name`] = true;
    }
    expect(got).toEqual(expected);
  });

  // The core idea rows of `foundation-entry-1`: written while no block cause and the newest entry is
  // not written; skipped while no block cause and no entry. The block cause is the position of
  // positioning and the personality, each combination named with its answer.
  const COMBOS: Array<[RootStatus, "none" | "skipped" | "given", boolean]> = [
    ["done", "none", false],
    ["done", "skipped", true],
    ["done", "given", true],
    ["skipped", "none", false],
    ["skipped", "skipped", true],
    ["skipped", "given", true],
    ["open", "none", false],
    ["open", "skipped", false],
    ["open", "given", false],
  ];
  const PERSONALITY = { none: null, skipped: entry("skipped"), given: entry("given") } as const;
  const IDEA = { none: null, skipped: idea("skipped"), written: idea("written") } as const;
  const WHEN_FREE = {
    none: { written: true, skipped: true },
    skipped: { written: true, skipped: false },
    written: { written: true, skipped: false },
  } as const;

  it("holds the core idea matrix: every kind against no entry, a skip and a written entry, with and without a block cause", () => {
    const got: Record<string, boolean> = {};
    const expected: Record<string, boolean> = {};
    for (const [p, personality, free] of COMBOS) {
      for (const [name, newest] of Object.entries(IDEA)) {
        for (const kind of ["written", "skipped"] as const) {
          const key = `${p} / personality ${personality} / idea ${name} / ${kind}`;
          got[key] = entryAllowed(
            { node: "core-idea", kind },
            {
              roots: roots(p),
              newest: newestOf({ "identity-frame": PERSONALITY[personality], "core-idea": newest }),
            },
          );
          // ADR 0029: a written idea is saved again, block cause or not.
          expected[key] =
            (name === "written" && kind === "written") ||
            (free && WHEN_FREE[name as keyof typeof WHEN_FREE][kind]);
        }
      }
    }
    expect(Object.keys(got)).toHaveLength(54);
    expect(got).toEqual(expected);
  });

  it("a skip is refused after a skip and after a written idea; a written one after either", () => {
    const ready = {
      roots: roots("done"),
      newest: (c: StoredEntry | null) =>
        newestOf({
          "identity-frame": entry("given"),
          "core-idea": c as EntryOf<"core-idea"> | null,
        }),
    };
    const ok = (kind: "written" | "skipped", c: StoredEntry | null) =>
      entryAllowed({ node: "core-idea", kind }, { roots: ready.roots, newest: ready.newest(c) });
    expect(ok("skipped", idea("skipped"))).toBe(false);
    expect(ok("written", idea("skipped"))).toBe(true);
    expect(ok("skipped", idea("written"))).toBe(false);
    expect(ok("written", idea("written"))).toBe(true);
  });

  it("the core idea is the one node whose entries wait on a block cause besides the personality's", () => {
    // Name and architecture are allowed with positioning open; the core idea is not.
    const open = { roots: roots("open"), newest: newestOf({ "identity-frame": entry("given") }) };
    expect(entryAllowed({ node: "name", kind: "given" }, open)).toBe(true);
    expect(entryAllowed({ node: "core-idea", kind: "written" }, open)).toBe(false);
  });

  // T12, rows 3, 7 and 10, as ORV-321 changes them (ADR 0023, F6): a lineup is allowed in every gate
  // state, the first give and every change, whatever the node holds.
  it("a lineup is allowed whatever the node holds and the marks say, a stored lineup included", () => {
    const lineup = storedEntrySchema.parse({
      id: "l1",
      node: "competitive-frame",
      kind: "lineup",
      payload: { lineup: [{ name: "a", hex: "#5B3FD9" }] },
      createdAt: "2026-11-19T03:00:00.000Z",
    }) as EntryOf<"competitive-frame">;
    for (const p of POSITIONING) {
      for (const [label, newest] of [
        ["no entry", newestOf()],
        ["a lineup", newestOf({ "competitive-frame": lineup })],
        ["personality skipped", newestOf({ "identity-frame": entry("skipped") })],
        ["personality given", newestOf({ "identity-frame": entry("given") })],
        ["name given", newestOf({ name: nameEntry() })],
        [
          "a lineup and a personality",
          newestOf({ "competitive-frame": lineup, "identity-frame": entry("given") }),
        ],
      ] as const) {
        expect(
          entryAllowed({ node: "competitive-frame", kind: "lineup" }, { roots: roots(p), newest }),
          `${p} / ${label}`,
        ).toBe(true);
      }
    }
  });
});

// ORV-321 tech notes sections 4.3 and 10.3, decision F5; spec row 19: the own colour is offered in a
// decided or partly state only, with no colour stored yet and no block cause on the node.
describe("entry allowed", () => {
  const at = "2026-12-02T03:00:00.000Z";
  const personality = storedEntrySchema.parse({
    id: "p4",
    node: "identity-frame",
    kind: "given",
    payload: { axes: { playful: 75, expressive: 75, structured: 75, warm: 75, premium: 75 } },
    createdAt: at,
  }) as EntryOf<"identity-frame">;
  const lineup = (hexes: string[]) =>
    storedEntrySchema.parse({
      id: "l1",
      node: "competitive-frame",
      kind: "lineup",
      payload: { lineup: hexes.map((hex, i) => ({ name: `c${i}`, hex })) },
      createdAt: at,
    }) as EntryOf<"competitive-frame">;
  const ownColour = storedEntrySchema.parse({
    id: "o1",
    node: "color",
    kind: "own",
    payload: { hex: "#7A22C7" },
    createdAt: at,
  }) as EntryOf<"color">;
  const POSITIONING_STATES: RootStatus[] = ["done", "skipped", "open"];
  const COLOUR_OWN = { node: "color", kind: "own" } as const;
  const stateOf = (some: Partial<NewestByNode>, p: RootStatus = "done") => ({
    roots: roots(p),
    newest: newestOf(some),
  });
  const DECIDED = stateOf({
    "identity-frame": personality,
    "competitive-frame": lineup(STAND_IN_LINEUP.map((row) => row.hex)),
  });
  // Two crowded candidates: personality 4 reads lime then cyan, two entries in each.
  const BOTH_CROWDED = stateOf({
    "identity-frame": personality,
    "competitive-frame": lineup(["#C6F432", "#B5E61D", "#00C8E0", "#10D0E8"]),
  });
  const WAITS_FOR_LINEUP = stateOf({ "identity-frame": personality });

  it("the three states of the fixtures hold the decisions the cell names", () => {
    expect(expressionOf(DECIDED.newest).color.decided).toBe(3);
    expect(expressionOf(WAITS_FOR_LINEUP.newest).color.signatureOpen).toEqual({
      why: "waitsForLineup",
    });
    expect(expressionOf(BOTH_CROWDED.newest).color.signatureOpen?.why).toBe("bothCrowded");
    expect(expressionOf(BOTH_CROWDED.newest).color.decided).toBe(2);
  });

  it("color own is allowed in the decided, waits-for-lineup and both-crowded states, whatever positioning does", () => {
    for (const p of POSITIONING_STATES) {
      for (const [label, state] of [
        ["decided", stateOf(DECIDED.newest, p)],
        ["waits for the lineup", stateOf(WAITS_FOR_LINEUP.newest, p)],
        ["both crowded", stateOf(BOTH_CROWDED.newest, p)],
      ] as const) {
        expect(entryAllowed(COLOUR_OWN, state), `${p} / ${label}`).toBe(true);
      }
    }
  });

  // ORV-321 tech notes section 10.3: `competitive-frame` `lineup` is true with and without a stored
  // lineup, in the decided, partly, both-crowded and no-decision states, and beside an own colour.
  it("competitive-frame lineup is true with and without a stored lineup, in every state", () => {
    const LINEUP_ENTRY = { node: "competitive-frame", kind: "lineup" } as const;
    const withoutLineup = stateOf({ "identity-frame": personality });
    const withLineup = stateOf({
      "identity-frame": personality,
      "competitive-frame": lineup(["#5B3FD9"]),
    });
    for (const p of POSITIONING_STATES) {
      for (const [label, base] of [
        ["no entry", stateOf({}, p)],
        ["personality only (partly)", stateOf(withoutLineup.newest, p)],
        ["one lineup stored", stateOf(withLineup.newest, p)],
        ["decided", stateOf(DECIDED.newest, p)],
        ["both crowded", stateOf(BOTH_CROWDED.newest, p)],
        ["decided with an own colour", stateOf({ ...DECIDED.newest, color: ownColour }, p)],
      ] as const) {
        expect(entryAllowed(LINEUP_ENTRY, base), `${p} / ${label}`).toBe(true);
      }
    }
  });

  it("the one-time give is not offered once an own colour is stored, in every state", () => {
    for (const base of [DECIDED, WAITS_FOR_LINEUP, BOTH_CROWDED]) {
      const state = stateOf({ ...base.newest, color: ownColour });
      expect(giveOwnOffered(state)).toBe(false);
    }
  });

  it("the one-time give is not offered with no given personality: none stored, and a skipped one", () => {
    expect(giveOwnOffered(stateOf({}))).toBe(false);
    expect(giveOwnOffered(stateOf({ "identity-frame": entry("skipped") }))).toBe(false);
    expect(
      giveOwnOffered(
        stateOf({
          "identity-frame": entry("skipped"),
          "competitive-frame": DECIDED.newest["competitive-frame"],
        }),
      ),
    ).toBe(false);
  });

  it("each clause stands alone: a block cause, no decision made, and a stored colour each refuse", () => {
    const decided = expressionOf(DECIDED.newest);
    // The state's own expression is the one read: it is not worked out again from `newest`.
    const nothingDecided = { ...decided, color: { ...decided.color, decided: 0 as const } };
    // No block cause: the personality is given. No decision made: the expression says so.
    expect(giveOwnOffered({ ...WAITS_FOR_LINEUP, expression: nothingDecided })).toBe(false);
    // A decision made but a block cause on the node: no personality is stored, so identity-frame blocks color.
    expect(giveOwnOffered({ ...stateOf({}), expression: decided })).toBe(false);
    // One decision made is enough: the bound is "at least one", not two.
    const oneDecided = { ...decided, color: { ...decided.color, decided: 1 as const } };
    expect(giveOwnOffered({ ...WAITS_FOR_LINEUP, expression: oneDecided })).toBe(true);
    // The same state with the personality stored is allowed with the same expression.
    expect(giveOwnOffered({ ...DECIDED, expression: decided })).toBe(true);
    // A stored colour refuses whatever the expression says.
    expect(
      giveOwnOffered({
        ...stateOf({ ...DECIDED.newest, color: ownColour }),
        expression: decided,
      }),
    ).toBe(false);
  });

  it("an own colour does not change what any other node allows, and no mark reads it", () => {
    const withOwn = stateOf({ ...DECIDED.newest, color: ownColour });
    for (const entryOf of [
      { node: "identity-frame", kind: "given" },
      { node: "name", kind: "given" },
      { node: "competitive-frame", kind: "lineup" },
      { node: "typography", kind: "answered" },
    ] as const) {
      expect(entryAllowed(entryOf, withOwn), entryOf.node).toBe(entryAllowed(entryOf, DECIDED));
    }
    // A colour the person gave is an answer of theirs (ORV-363 tech notes section 8).
    expect(
      foundationState({ state: "confirmed", skipped: false }, [personality, ownColour]).own.color,
    ).toBe("given");
    expect(newestByNode([ownColour]).color).toEqual(ownColour);
  });
});

// T27, rows 18 and 19: a typography answer is allowed exactly while none is stored, whatever the marks.
describe("allowed typography", () => {
  it("is allowed while the node holds no entry, in every gate state, and never after one", () => {
    for (const p of ["done", "skipped", "open"] as const) {
      for (const [label, newest, expected] of [
        ["no entry", newestOf(), true],
        ["an answer", newestOf({ typography: typographyEntry() }), false],
        ["each other answer", newestOf({ typography: typographyEntry("latin") }), false],
        ["personality skipped", newestOf({ "identity-frame": entry("skipped") }), true],
        ["personality given", newestOf({ "identity-frame": entry("given") }), true],
        ["name given", newestOf({ name: nameEntry() }), true],
        ["an architecture answer elsewhere", newestOf({ architecture: answer(false) }), true],
      ] as const) {
        expect(
          entryAllowed({ node: "typography", kind: "answered" }, { roots: roots(p), newest }),
          `${p} / ${label}`,
        ).toBe(expected);
      }
    }
  });

  it("the typography answer does not change what another node allows", () => {
    const newest = newestOf({ typography: typographyEntry() });
    expect(entryAllowed({ node: "name", kind: "given" }, { roots: roots("done"), newest })).toBe(
      true,
    );
    expect(
      entryAllowed({ node: "competitive-frame", kind: "lineup" }, { roots: roots("done"), newest }),
    ).toBe(true);
  });
});

// T35, rows 31 to 34: a logo type answer is allowed while none is stored and the name is not long.
describe("allowed logo type", () => {
  it("is allowed while the node holds no entry and the name is not long, in every gate state", () => {
    for (const p of ["done", "skipped", "open"] as const) {
      for (const [label, newest, expected] of [
        ["no entry, no name", newestOf(), true],
        ["a short name", newestOf({ name: nameEntry("ORIVILO") }), true],
        ["a name of twelve", newestOf({ name: nameEntry("ก".repeat(12)) }), true],
        ["a name of thirteen", newestOf({ name: nameEntry("ก".repeat(13)) }), false],
        ["a long name", newestOf({ name: nameEntry("Chase Manhattan Bank") }), false],
        [
          "a long name by its grapheme count, short by its units",
          newestOf({ name: nameEntry("ที่".repeat(12)) }),
          true,
        ],
        [
          "a long name with spaces dropped to twelve",
          newestOf({ name: nameEntry("a ".repeat(12)) }),
          true,
        ],
        ["an answer", newestOf({ "logo-type": logoTypeEntry(false) }), false],
        [
          "the other answer",
          newestOf({ name: nameEntry(), "logo-type": logoTypeEntry(true) }),
          false,
        ],
        ["an architecture answer yes", newestOf({ architecture: answer(true) }), true],
        ["a personality skipped", newestOf({ "identity-frame": entry("skipped") }), true],
      ] as const) {
        expect(
          entryAllowed({ node: "logo-type", kind: "answered" }, { roots: roots(p), newest }),
          `${p} / ${label}`,
        ).toBe(expected);
      }
    }
  });

  it("the logo type answer does not change what another node allows", () => {
    const newest = newestOf({ name: nameEntry(), "logo-type": logoTypeEntry(false) });
    expect(entryAllowed({ node: "name", kind: "given" }, { roots: roots("done"), newest })).toBe(
      true,
    );
    expect(
      entryAllowed({ node: "typography", kind: "answered" }, { roots: roots("done"), newest }),
    ).toBe(true);
    expect(
      entryAllowed({ node: "competitive-frame", kind: "lineup" }, { roots: roots("done"), newest }),
    ).toBe(true);
  });
});

describe("foundationState", () => {
  it("bundles the roots, the newest entry, the own status and the results once", () => {
    const state = foundationState({ state: "open", skipped: true }, [
      entry("skipped", "a", "2026-11-19T03:00:00.000Z"),
      entry("given", "b", "2026-11-19T04:00:00.000Z"),
    ]);
    expect(state.roots).toEqual({
      situation: "done",
      "competitive-frame": "done",
      positioning: "skipped",
    });
    expect(state.newest["identity-frame"]?.kind).toBe("given");
    expect(state.own).toEqual(ownOf({ "identity-frame": "given" }));
    expect(state.results["identity-frame"].status).toBe("given");
    expect(state.results["identity-frame"].unchecked).toEqual(["positioning"]);
  });

  it("holds a result for each of the eight nodes, from the stored answer, name, core idea, logo type and typography", () => {
    const state = foundationState({ state: "given", skipped: false }, [
      answer(false),
      nameEntry(),
      idea("written"),
      logoTypeEntry(false),
      typographyEntry(),
    ]);
    expect(state.own).toEqual(
      ownOf({
        architecture: "derived",
        name: "given",
        "core-idea": "given",
        "logo-type": "derived",
        typography: "derived",
      }),
    );
    expect(Object.keys(state.results)).toEqual([
      "identity-frame",
      "architecture",
      "name",
      "core-idea",
      "logo-type",
      "logo-mark",
      "color",
      "typography",
    ]);
    expect(state.results["core-idea"].status).toBe("given");
    expect(state.expression.logoType?.type).toBe("wordmark");
    // The architecture is derived and the name given: the logo type needs nothing else.
    expect(state.results["logo-type"]).toMatchObject({ status: "derived", blockedBy: [] });
    expect(state.expression.typography?.pairing).toBe(true);
    // No personality is stored, so typography waits for it, though its own answer is saved.
    expect(state.results.typography).toMatchObject({
      status: "blocked",
      blockedBy: ["identity-frame"],
    });
    expect(state.results.architecture.status).toBe("derived");
    expect(state.results.name.status).toBe("given");
  });
});

// T28, spec rows 15 to 17 and 20; W4's cases on the real graph of PR 2.
const PRINT = (
  results: Record<FoundationNodeId, FoundationResult>,
  nodes: readonly FoundationNodeId[] = ["identity-frame", "architecture", "name", "core-idea"],
) =>
  nodes
    .map((n) => {
      const r = results[n];
      const status = r.status === "open" && r.skipped ? "skipped" : r.status;
      return (
        `${n}:${status}` +
        (r.blockedBy.length > 0 ? `/blockedBy=${r.blockedBy.join(",")}` : "") +
        (r.provisionalOn.length > 0 ? `/provisionalOn=${r.provisionalOn.join(",")}` : "") +
        (r.unchecked.length > 0 ? `/unchecked=${r.unchecked.join(",")}` : "")
      );
    })
    .join(" ");

describe("the four nodes on the real graph, W4 whole", () => {
  const run = (positioning: RootStatus, own: Record<FoundationNodeId, OwnStatus>) =>
    PRINT(foundationMarks(roots(positioning), own));
  const all = ownOf({
    "identity-frame": "given",
    architecture: "derived",
    name: "given",
    "core-idea": "given",
  });

  it("case 1: positioning done, all given", () => {
    expect(run("done", all)).toBe(
      "identity-frame:given architecture:derived name:given core-idea:given",
    );
  });

  it("case 2: the same with positioning skipped", () => {
    expect(run("skipped", all)).toBe(
      "identity-frame:given/unchecked=positioning architecture:derived/provisionalOn=positioning name:given/unchecked=positioning core-idea:given/unchecked=positioning",
    );
  });

  it("case 3: positioning open and nothing else stored", () => {
    expect(run("open", ownOf())).toBe(
      "identity-frame:blocked/blockedBy=positioning architecture:blocked/blockedBy=positioning name:blocked/blockedBy=positioning core-idea:blocked/blockedBy=positioning",
    );
  });

  it("case 4: positioning done, the personality skipped, architecture yes, core idea given", () => {
    expect(run("done", ownOf({ "identity-frame": "skipped", "core-idea": "given" }))).toBe(
      "identity-frame:skipped architecture:open name:blocked/blockedBy=architecture core-idea:given/unchecked=identity-frame",
    );
  });

  it("case 5: the values of case 1 with positioning open", () => {
    expect(run("open", all)).toBe(
      "identity-frame:given/unchecked=positioning architecture:blocked/blockedBy=positioning name:given/unchecked=positioning core-idea:given/unchecked=positioning",
    );
  });
});

describe("block cause of the core idea", () => {
  it("is positioning while positioning is open, the personality while it holds no entry", () => {
    expect(blockCause("core-idea", roots("open"), ownOf({ "identity-frame": "given" }))).toEqual([
      "positioning",
    ]);
    expect(blockCause("core-idea", roots("done"), ownOf())).toEqual(["identity-frame"]);
    expect(blockCause("core-idea", roots("skipped"), ownOf())).toEqual(["identity-frame"]);
  });

  it("is positioning alone when the personality is itself blocked by it (W4 case 3)", () => {
    expect(blockCause("core-idea", roots("open"), ownOf())).toEqual(["positioning"]);
    expect(blockCause("core-idea", roots("open"), ownOf({ "identity-frame": "skipped" }))).toEqual([
      "positioning",
    ]);
  });

  it("is none when the personality is given or skipped and positioning is done or skipped", () => {
    for (const p of ["done", "skipped"] as const) {
      for (const personality of ["given", "skipped"] as const) {
        expect(
          blockCause("core-idea", roots(p), ownOf({ "identity-frame": personality })),
          p,
        ).toEqual([]);
      }
    }
  });

  it("is computed as if the node held no entry: a written idea still shows its cause", () => {
    expect(blockCause("core-idea", roots("open"), ownOf({ "core-idea": "given" }))).toEqual([
      "positioning",
    ]);
    expect(blockCause("core-idea", roots("done"), ownOf({ "core-idea": "skipped" }))).toEqual([
      "identity-frame",
    ]);
  });
});

// T36, spec rows 29 to 31: `core-idea-gate-1`, the four rows with their state, gate line and label.
describe("core idea gate", () => {
  const resultOf = (positioning: RootStatus, own: Partial<Record<FoundationNodeId, OwnStatus>>) =>
    foundationMarks(roots(positioning), ownOf(own))["core-idea"];

  it("row 1, waiting: no written entry and a block cause is blocked, gate line business.state.gate", () => {
    expect(coreIdeaGate(resultOf("open", {}))).toEqual({
      gate: "blocked",
      skipped: false,
      state: "waiting",
      gateLine: "business.state.gate",
      gatePassed: false,
    });
    expect(coreIdeaGate(resultOf("done", {})).gate).toBe("blocked");
  });

  it("a skipped entry with a block cause is waiting too, not skipped", () => {
    const gate = coreIdeaGate(resultOf("open", { "core-idea": "skipped" }));
    expect(gate).toMatchObject({ gate: "blocked", skipped: false, state: "waiting" });
  });

  it("row 2, open: no entry and no block cause, gate line business.state.gate", () => {
    expect(coreIdeaGate(resultOf("done", { "identity-frame": "given" }))).toEqual({
      gate: "open",
      skipped: false,
      state: "empty",
      gateLine: "business.state.gate",
      gatePassed: false,
    });
  });

  it("row 3, skipped: the newest entry skipped and no block cause, gate line business.state.gate", () => {
    expect(
      coreIdeaGate(resultOf("done", { "identity-frame": "skipped", "core-idea": "skipped" })),
    ).toEqual({
      gate: "open",
      skipped: true,
      state: "skipped",
      gateLine: "business.state.gate",
      gatePassed: false,
    });
  });

  it("row 4, agreed: a written entry passes the gate, with its gate line", () => {
    expect(
      coreIdeaGate(resultOf("done", { "identity-frame": "given", "core-idea": "given" })),
    ).toEqual({
      gate: "given",
      skipped: false,
      state: "agreed",
      gateLine: "business.coreIdea.gatePassed",
      gatePassed: true,
    });
  });

  it("a written entry stays agreed whatever its roots do (W4 cases 2, 4 and 5)", () => {
    for (const [p, personality] of [
      ["skipped", "given"],
      ["done", "skipped"],
      ["open", "given"],
    ] as const) {
      const gate = coreIdeaGate(
        resultOf(p, { "identity-frame": personality, "core-idea": "given" }),
      );
      expect(gate, `${p} ${personality}`).toMatchObject({
        gate: "given",
        state: "agreed",
        gatePassed: true,
      });
    }
  });

  it("the gate passes only for the given state: a skip does not pass it", () => {
    const passed = [
      resultOf("done", { "identity-frame": "given" }),
      resultOf("done", { "identity-frame": "given", "core-idea": "skipped" }),
      resultOf("open", {}),
      resultOf("done", { "identity-frame": "given", "core-idea": "given" }),
    ].map((r) => coreIdeaGate(r).gatePassed);
    expect(passed).toEqual([false, false, false, true]);
  });
});

describe("architecture derive", () => {
  const results = (positioning: RootStatus, entries: StoredEntry[]) =>
    foundationState(
      {
        state: positioning === "done" ? "given" : "open",
        skipped: positioning === "skipped",
      },
      entries,
    ).results;

  it("an answer no gives derived, and the value is the single brand by rule architecture-derive-1", () => {
    const r = results("done", [answer(false)]).architecture;
    expect(r).toEqual({
      status: "derived",
      skipped: false,
      blockedBy: [],
      provisionalOn: [],
      unchecked: [],
    });
    expect(derivedArchitecture(r)).toEqual({
      key: "business.architecture.single",
      rule: "architecture-derive-1",
    });
  });

  it("an answer yes is open, not skipped, and shows no value", () => {
    const r = results("done", [answer(true)]).architecture;
    expect(r).toEqual({
      status: "open",
      skipped: false,
      blockedBy: [],
      provisionalOn: [],
      unchecked: [],
    });
    expect(derivedArchitecture(r)).toBeNull();
  });

  it("no answer is open and shows no value", () => {
    const r = results("done", []).architecture;
    expect(r.status).toBe("open");
    expect(derivedArchitecture(r)).toBeNull();
  });

  it("while positioning is open an answer no is blocked by it and shows no value (row 17, W4)", () => {
    const r = results("open", [answer(false)]).architecture;
    expect(r).toMatchObject({ status: "blocked", blockedBy: ["positioning"] });
    expect(derivedArchitecture(r)).toBeNull();
    expect(PRINT(results("open", [answer(false)]), ["architecture"])).toBe(
      "architecture:blocked/blockedBy=positioning",
    );
  });

  it("with positioning skipped an answer no is derived and provisional on positioning", () => {
    const r = results("skipped", [answer(false)]).architecture;
    expect(r).toMatchObject({ status: "derived", provisionalOn: ["positioning"] });
    expect(PRINT(results("skipped", [answer(false)]), ["architecture"])).toBe(
      "architecture:derived/provisionalOn=positioning",
    );
    expect(derivedArchitecture(r)).toEqual({
      key: "business.architecture.single",
      rule: "architecture-derive-1",
    });
  });

  it("no answer with positioning open is blocked, with a skipped positioning provisional and open", () => {
    expect(PRINT(results("open", []), ["architecture"])).toBe(
      "architecture:blocked/blockedBy=positioning",
    );
    expect(results("skipped", []).architecture).toMatchObject({
      status: "open",
      skipped: false,
      provisionalOn: ["positioning"],
    });
  });

  it("an answer yes makes name blocked by architecture (W4 case 4), and an answer no does not", () => {
    expect(results("done", [answer(true)]).name).toMatchObject({
      status: "blocked",
      blockedBy: ["architecture"],
    });
    expect(results("done", [answer(false)]).name.status).toBe("open");
    expect(results("done", [answer(false), nameEntry()]).name.status).toBe("given");
  });

  it("a name given ahead of positioning is given with positioning unchecked (W4 case 5, row 20)", () => {
    expect(results("open", [nameEntry()]).name).toEqual({
      status: "given",
      skipped: false,
      blockedBy: [],
      provisionalOn: [],
      unchecked: ["positioning"],
    });
  });

  it("a name given while architecture is yes lists architecture as unchecked", () => {
    expect(results("done", [answer(true), nameEntry()]).name).toEqual({
      status: "given",
      skipped: false,
      blockedBy: [],
      provisionalOn: [],
      unchecked: ["architecture"],
    });
  });

  it("a name given on a skipped positioning and an answer yes lists positioning, then architecture, by number", () => {
    expect(results("skipped", [answer(true), nameEntry()]).name.unchecked).toEqual([
      "positioning",
      "architecture",
    ]);
  });

  it("derivedArchitecture is null for every result that is not derived", () => {
    for (const status of ["given", "blocked", "open"] as const) {
      expect(
        derivedArchitecture({
          status,
          skipped: false,
          blockedBy: [],
          provisionalOn: [],
          unchecked: [],
        }),
        status,
      ).toBeNull();
    }
    expect(
      derivedArchitecture({
        status: "open",
        skipped: true,
        blockedBy: [],
        provisionalOn: [],
        unchecked: [],
      }),
    ).toBeNull();
  });
});

// T11, rows 7 and 8: W8 of ORV-298 on the grown graph. The test graph holds all three nodes of the
// story; since PR 3 the real graph holds all three, and the test graph is its cross-check.
describe("W8", () => {
  const W8 = {
    nodes: ["identity-frame", "architecture", "name", "logo-type", "color", "typography"],
    requires: {
      "identity-frame": ["positioning"],
      architecture: ["situation", "positioning"],
      name: ["positioning", "architecture"],
      "logo-type": ["architecture", "name"],
      color: ["competitive-frame", "identity-frame"],
      typography: ["identity-frame"],
    },
    number: {
      situation: 1,
      "competitive-frame": 5,
      positioning: 6,
      "identity-frame": 7,
      architecture: 8,
      name: 9,
      "logo-type": 13,
      color: 15,
      typography: 16,
    },
  } as const satisfies MarkGraph<
    "identity-frame" | "architecture" | "name" | "logo-type" | "color" | "typography"
  >;
  type N = (typeof W8.nodes)[number];
  const graph: MarkGraph<N> = { nodes: W8.nodes, requires: W8.requires, number: W8.number };
  const A: Record<N, OwnStatus> = {
    "identity-frame": "given",
    architecture: "derived",
    name: "given",
    "logo-type": "derived",
    color: "derived",
    typography: "derived",
  };
  const CASES: Array<[string, RootStatus, Record<N, OwnStatus>, string, string]> = [
    ["1", "done", A, "logo-type:derived color:derived typography:derived", "color:derived"],
    [
      "2",
      "skipped",
      A,
      "logo-type:derived/provisionalOn=positioning color:derived/provisionalOn=positioning typography:derived/provisionalOn=positioning",
      "color:derived/provisionalOn=positioning",
    ],
    [
      "3",
      "open",
      A,
      "logo-type:blocked/blockedBy=positioning color:derived/unchecked=positioning typography:derived/unchecked=positioning",
      "color:derived/unchecked=positioning",
    ],
    [
      "4",
      "done",
      {
        "identity-frame": "skipped",
        architecture: "open",
        name: "open",
        "logo-type": "open",
        color: "open",
        typography: "derived",
      },
      "logo-type:blocked/blockedBy=architecture color:open/provisionalOn=identity-frame typography:derived/provisionalOn=identity-frame",
      "color:open/provisionalOn=identity-frame",
    ],
    [
      "5",
      "done",
      {
        "identity-frame": "open",
        architecture: "derived",
        name: "given",
        "logo-type": "derived",
        color: "open",
        typography: "derived",
      },
      "logo-type:derived color:blocked/blockedBy=identity-frame typography:blocked/blockedBy=identity-frame",
      "color:blocked/blockedBy=identity-frame",
    ],
    [
      "6",
      "done",
      { ...A, name: "open", "logo-type": "open" },
      "logo-type:blocked/blockedBy=name color:derived typography:derived",
      "color:derived",
    ],
  ];
  const expressionNodes = (results: Record<string, FoundationResult<string>>, nodes: string[]) =>
    nodes
      .map((n) => {
        const r = results[n];
        if (r === undefined) throw new Error(n);
        const status = r.status === "open" && r.skipped ? "skipped" : r.status;
        return (
          `${n}:${status}` +
          (r.blockedBy.length > 0 ? `/blockedBy=${r.blockedBy.join(",")}` : "") +
          (r.provisionalOn.length > 0 ? `/provisionalOn=${r.provisionalOn.join(",")}` : "") +
          (r.unchecked.length > 0 ? `/unchecked=${r.unchecked.join(",")}` : "")
        );
      })
      .join(" ");

  it.each(CASES)(
    "case %s on the test graph of all three nodes prints W8's line",
    (_c, positioning, own, all) => {
      expect(
        expressionNodes(propagateMarks(graph, roots(positioning), own), [
          "logo-type",
          "color",
          "typography",
        ]),
      ).toBe(all);
    },
  );

  it.each(CASES)(
    "case %s on the real graph prints W8's line for color",
    (_c, positioning, own, _all, color) => {
      expect(
        expressionNodes(
          foundationMarks(
            roots(positioning),
            ownOf({
              "identity-frame": own["identity-frame"],
              architecture: own.architecture,
              name: own.name,
              color: own.color,
            }),
          ),
          ["color"],
        ),
      ).toBe(color);
    },
  );

  // T27, rows 21 and W8 cases 3, 4 and 5 for typography, and the other cases beside them.
  const TYPOGRAPHY_LINES: Record<string, string> = {
    "1": "typography:derived",
    "2": "typography:derived/provisionalOn=positioning",
    "3": "typography:derived/unchecked=positioning",
    "4": "typography:derived/provisionalOn=identity-frame",
    "5": "typography:blocked/blockedBy=identity-frame",
    "6": "typography:derived",
  };

  it.each(CASES)(
    "case %s on the real graph prints W8's line for typography",
    (c, positioning, own) => {
      expect(
        expressionNodes(
          foundationMarks(
            roots(positioning),
            ownOf({
              "identity-frame": own["identity-frame"],
              architecture: own.architecture,
              name: own.name,
              color: own.color,
              typography: own.typography,
            }),
          ),
          ["typography"],
        ),
      ).toBe(TYPOGRAPHY_LINES[c]);
    },
  );

  // T35, rows 32 and 33 and W8 whole: the real graph, all three nodes, every case.
  it.each(CASES)(
    "case %s on the real graph of all three nodes prints W8's whole line",
    (_c, positioning, own, all) => {
      expect(
        expressionNodes(
          foundationMarks(
            roots(positioning),
            ownOf({
              "identity-frame": own["identity-frame"],
              architecture: own.architecture,
              name: own.name,
              "logo-type": own["logo-type"],
              color: own.color,
              typography: own.typography,
            }),
          ),
          ["logo-type", "color", "typography"],
        ),
      ).toBe(all);
    },
  );

  it("the real graph and the test graph agree on every node of every case", () => {
    for (const [, positioning, own] of CASES) {
      const real = foundationMarks(
        roots(positioning),
        ownOf({
          "identity-frame": own["identity-frame"],
          architecture: own.architecture,
          name: own.name,
          "logo-type": own["logo-type"],
          color: own.color,
          typography: own.typography,
        }),
      );
      const test = propagateMarks(graph, roots(positioning), own);
      for (const node of ["logo-type", "color", "typography"] as const) {
        expect(real[node]).toEqual(test[node]);
      }
    }
  });

  // Rows 32 and 33: logo type waits for the name, waits for the architecture, waits for
  // positioning, and rests on a skipped positioning.
  it("logo type: blocked by the name, by the architecture and by positioning; provisional when positioning is skipped", () => {
    const own = (some: Partial<Record<FoundationNodeId, OwnStatus>>) =>
      ownOf({ "logo-type": "derived", ...some });
    // Row 32, first: positioning agreed, no name.
    expect(
      foundationMarks(roots("done"), own({ architecture: "derived" }))["logo-type"],
    ).toMatchObject({ status: "blocked", blockedBy: ["name"] });
    // Row 32, second: the architecture answer yes (open), a name not given either way.
    expect(
      foundationMarks(roots("done"), own({ architecture: "open", name: "given" }))["logo-type"],
    ).toMatchObject({ status: "blocked", blockedBy: ["architecture"] });
    // Row 32, third: positioning stale or open blocks every require, naming it once.
    expect(
      foundationMarks(roots("open"), own({ architecture: "derived", name: "given" }))["logo-type"],
    ).toMatchObject({ status: "blocked", blockedBy: ["positioning"] });
    // Row 33: positioning skipped, architecture derived, name given.
    expect(
      foundationMarks(roots("skipped"), own({ architecture: "derived", name: "given" }))[
        "logo-type"
      ],
    ).toMatchObject({ status: "derived", provisionalOn: ["positioning"], unchecked: [] });
  });

  it("typography waits for the personality it does not read: open personality blocks it, a skipped one marks it", () => {
    const own = (identity: OwnStatus) =>
      ownOf({ "identity-frame": identity, typography: "derived" });
    expect(foundationMarks(roots("done"), own("open")).typography).toMatchObject({
      status: "blocked",
      blockedBy: ["identity-frame"],
    });
    expect(foundationMarks(roots("done"), own("skipped")).typography).toMatchObject({
      status: "derived",
      provisionalOn: ["identity-frame"],
    });
    expect(foundationMarks(roots("done"), own("given")).typography).toMatchObject({
      status: "derived",
      provisionalOn: [],
      unchecked: [],
    });
  });

  it("an unchecked or provisional mark on a require does not make color blocked", () => {
    const r = foundationMarks(
      roots("open"),
      ownOf({ "identity-frame": "given", color: "derived" }),
    );
    expect(r.color.status).toBe("derived");
    expect(r.color.blockedBy).toEqual([]);
  });

  it("a blocked require passes its cause on, never itself", () => {
    const r = foundationMarks(roots("open"), ownOf());
    expect(r["identity-frame"].blockedBy).toEqual(["positioning"]);
    expect(r.color.blockedBy).toEqual(["positioning"]);
  });
});

// ORV-362 tech notes sections 5 and 6 (ADR 0029): three answers can be saved again.
describe("a second entry (ORV-362)", () => {
  const AXES = { playful: 75, expressive: 75, structured: 75, warm: 75, premium: 75 };
  const at = (node: string, kind: string, payload: unknown): StoredEntry =>
    storedEntrySchema.parse({
      id: `${node}-${kind}`,
      node,
      kind,
      payload,
      createdAt: "2026-12-24T00:00:00.000Z",
    });
  const given = at("identity-frame", "given", { axes: AXES });
  const written = at("core-idea", "written", { statement: "s" });
  const name = at("name", "given", { name: "n" });
  const stateOf = (positioning: RootStatus, entries: StoredEntry[]) => ({
    roots: { situation: "done", "competitive-frame": "done", positioning } as const,
    newest: newestByNode(entries),
  });

  it("allows a given personality, a written idea and a name again, whatever the marks", () => {
    for (const positioning of ["done", "skipped", "open"] as const) {
      const state = stateOf(positioning, [given, written, name]);
      expect(entryAllowed({ node: "identity-frame", kind: "given" }, state)).toBe(true);
      expect(entryAllowed({ node: "core-idea", kind: "written" }, state)).toBe(true);
      expect(entryAllowed({ node: "name", kind: "given" }, state)).toBe(true);
    }
  });

  it("still refuses a skip over an answer, and a first answer behind a block cause", () => {
    const answered = stateOf("done", [given, written]);
    expect(entryAllowed({ node: "identity-frame", kind: "skipped" }, answered)).toBe(false);
    expect(entryAllowed({ node: "core-idea", kind: "skipped" }, answered)).toBe(false);
    const open = stateOf("open", []);
    expect(entryAllowed({ node: "identity-frame", kind: "given" }, open)).toBe(false);
    expect(entryAllowed({ node: "core-idea", kind: "written" }, open)).toBe(false);
  });

  it("the positioning now is the agreed statement, else option 1 of the draft, else null", () => {
    const choice = {
      id: "c",
      intakeId: "i",
      createdAt: "2026-12-24T00:00:00.000Z",
      kind: "written",
      statement: "agreed",
      draftId: null,
      option: null,
    } as const;
    const draft = { options: [{ statement: "first" }, { statement: "second" }] };
    const gate = (state: "open" | "awaiting-choice" | "given" | "confirmed", skipped = false) => ({
      state,
      skipped,
    });
    expect(positioningNow(gate("given"), choice, draft)).toBe("agreed");
    expect(positioningNow(gate("confirmed"), choice, null)).toBe("agreed");
    // A stale choice leaves the gate open: its words are not the positioning now.
    expect(positioningNow(gate("awaiting-choice"), choice, draft)).toBe("first");
    expect(positioningNow(gate("open"), choice, null)).toBeNull();
    expect(positioningNow(gate("open", true), null, draft)).toBeNull();
  });
});

// ORV-368 `foundation-entry-2` (row 6): a step takes an answer when it holds a stored draft, or when
// all that blocks it is one.
describe("answering while a source is still a draft", () => {
  // Only the parts the rules read; the rest of a stored draft changes nothing here.
  const draft = {
    id: "bd",
    brand: {
      personality: {
        words: ["calm", "clear", "warm"],
        never: "loud",
        axes: { playful: 75, expressive: 75, structured: 75, warm: 75, premium: 75 },
      },
      on: { positioning: null },
    },
  } as unknown as StoredBrandDraft;
  const GATES = {
    drafted: { state: "awaiting-choice", skipped: false },
    open: { state: "open", skipped: false },
  } as const;
  const allowed = (gate: keyof typeof GATES, brand: StoredBrandDraft | null) => {
    const state = foundationState(GATES[gate], [], brand);
    return (
      [
        ["identity-frame", "given"],
        ["identity-frame", "skipped"],
        ["core-idea", "written"],
        ["core-idea", "skipped"],
        ["color", "own"],
      ] as const
    ).map(([node, kind]) => entryAllowed({ node, kind }, state));
  };

  it("takes a personality over a drafted positioning, and refuses it with neither draft nor choice", () => {
    expect(allowed("drafted", null)).toEqual([true, true, false, false, true]);
    expect(allowed("open", null)).toEqual([false, false, false, false, true]);
  });

  it("takes an answer on a node that holds a draft, and the own colour of a drafted personality", () => {
    expect(allowed("drafted", draft)).toEqual([true, true, true, true, true]);
    // The draft rested on no positioning, so none can be drafted: it blocks nothing.
    expect(allowed("open", draft)).toEqual([true, true, true, true, true]);
  });

  // With a positioning the draft rested on, a positioning neither drafted nor agreed still blocks.
  it("keeps the one-time give waiting for a positioning a brand draft rested on", () => {
    const on = { positioning: "Coffee for the office" };
    const rested = { ...draft, brand: { ...draft.brand, on } };
    expect(allowed("open", rested)).toEqual([true, true, true, true, true]);
    expect(giveOwnOffered(foundationState(GATES.open, [], rested))).toBe(false);
  });

  it("changes no result: a draft is never an answer", () => {
    expect(foundationState(GATES.drafted, [], draft).results).toEqual(
      foundationState(GATES.drafted, []).results,
    );
  });
});

// ORV-363 row 4: the person may give a colour at any time, and again.
describe("the colour can be saved again (ORV-363)", () => {
  const colour = (payload: Record<string, unknown>) =>
    storedEntrySchema.parse({
      id: "c1",
      node: "color",
      kind: "own",
      payload,
      createdAt: "2026-12-24T00:00:00.000Z",
    });
  const gate = { state: "open" as const, skipped: false };
  const picked = colour({
    hex: "#2F6B4F",
    name: "green",
    draft: { id: "0c000000-0000-4000-8000-000000000001", option: 1, as: "picked" },
    on: { positioning: null, personality: null, coreIdea: null },
  });

  it.each([
    ["before any other answer", []],
    ["after an own colour", [colour({ hex: "#7A22C7" })]],
    ["after a pick", [picked]],
  ])("takes it %s", (_name, entries) => {
    expect(entryAllowed({ node: "color", kind: "own" }, foundationState(gate, entries))).toBe(true);
  });

  it("offers today's one-time give only as before: a decision, and no colour saved", () => {
    expect(giveOwnOffered(foundationState(gate, []))).toBe(false);
    const given = storedEntrySchema.parse({
      id: "p",
      node: "identity-frame",
      kind: "given",
      payload: { axes: { playful: 50, expressive: 50, structured: 50, warm: 50, premium: 50 } },
      createdAt: "2026-12-24T00:00:00.000Z",
    });
    const agreedGate = { state: "given" as const, skipped: false };
    expect(giveOwnOffered(foundationState(agreedGate, [given]))).toBe(true);
    expect(giveOwnOffered(foundationState(agreedGate, [given, picked]))).toBe(false);
  });
});

// ORV-376 tech notes section 5: nothing waits for the brand words, and they wait for nothing.
describe("allowed brand words", () => {
  it.each(["verbal-vision", "verbal-values", "verbal-voice", "verbal-messages"] as const)(
    "%s, on a project with nothing answered",
    (node) => {
      expect(
        entryAllowed(
          { node, kind: "given" },
          foundationState({ state: "open", skipped: false }, []),
        ),
      ).toBe(true);
    },
  );
});

// ORV-370 tech notes section 2: the look words are the person's to save at any time.
describe("allowed look words", () => {
  it("takes them on a project with nothing answered", () => {
    expect(
      entryAllowed(
        { node: "look-feel", kind: "given" },
        foundationState({ state: "open", skipped: false }, []),
      ),
    ).toBe(true);
  });
});
