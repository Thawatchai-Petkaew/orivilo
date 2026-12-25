import { describe, expect, it } from "vitest";
import { BOARD_NODES, type BoardNodeId } from "./board";
import { FOUNDATION_EDGES } from "./foundation-marks";
import {
  type BoardLink,
  boardLinkSchema,
  DRAFT_READS,
  LINK_PAIRS,
  linkEnds,
  linkId,
  linkProblem,
  NODE_LINKS_MAX,
} from "./links";
import { LOGO_FRAME_DRAFTS } from "./logo-image";
import { BUSINESS_EDGES } from "./place";

// ORV-372 tech notes section 2, task L1; spec rows 7 and 9. The mood board and the brand words are no
// nodes yet: their cells of the table come with the second PR.

const LOGO = "logo-mark";
const into = (...sources: BoardNodeId[]): BoardLink[] =>
  sources.map((from) => ({ from, to: LOGO }));

describe("the table of the logo mark", () => {
  it.each<[BoardNodeId, ReturnType<typeof linkProblem>]>([
    ["audience", null],
    ["positioning", null],
    ["identity-frame", null],
    ["business-core", null],
    ["core-idea", "used"],
    ["competitive-frame", "brands"],
    ["color", "used"],
    ["logo-mark", "self"],
    ["name", "used"],
    ["logo-type", "used"],
    ["typography", "used"],
    ["situation", "no-use"],
    ["architecture", "no-use"],
  ])("%s into it: %s", (from, expected) => {
    expect(linkProblem([], from, LOGO)).toBe(expected);
  });

  it("has a row for every node of the board", () => {
    expect(BOARD_NODES).toHaveLength(13);
  });

  it("is the closed list: four sources, and no other node takes a link", () => {
    expect(LINK_PAIRS).toEqual({
      "logo-mark": ["business-core", "audience", "positioning", "identity-frame"],
    });
    const open = BOARD_NODES.flatMap((to) =>
      BOARD_NODES.filter((from) => linkProblem([], from, to) === null).map((from) => [from, to]),
    );
    expect(open).toEqual([
      ["business-core", LOGO],
      ["audience", LOGO],
      ["positioning", LOGO],
      ["identity-frame", LOGO],
    ]);
  });
});

describe("what the logo's draft reads", () => {
  it("is every node whose value enters its frame", () => {
    expect([...(DRAFT_READS[LOGO] ?? [])].sort()).toEqual([...LOGO_FRAME_DRAFTS].sort());
  });
});

describe("every other target", () => {
  it("takes no link of a person, whatever the source", () => {
    expect(linkProblem([], "typography", "color")).toBe("not-taken");
    expect(linkProblem([], "competitive-frame", "typography")).toBe("not-taken");
    expect(linkProblem([], "situation", "positioning")).toBe("not-taken");
  });

  it("says first that it is the same node", () => {
    for (const id of BOARD_NODES) expect(linkProblem([], id, id), id).toBe("self");
  });

  it("says `used` for each of the brand's own lines, and `circle` for its way back", () => {
    for (const [from, to] of [...BUSINESS_EDGES, ...FOUNDATION_EDGES]) {
      expect(linkProblem([], from, to), `${from}>${to}`).toBe("used");
      expect(linkProblem([], to, from), `${to}>${from}`).toBe("circle");
    }
  });
});

describe("a circle (row 7)", () => {
  it("is found over several of the brand's lines", () => {
    expect(linkProblem([], "logo-mark", "situation")).toBe("circle");
    expect(linkProblem([], "color", "audience")).toBe("circle");
  });

  it("is found along what a draft reads, which no line on the board shows", () => {
    expect(linkProblem([], "logo-mark", "color")).toBe("circle");
    expect(linkProblem([], "logo-mark", "typography")).toBe("circle");
  });

  it("is found along the links a person drew, whatever their order", () => {
    // Links the list does not hold: no open pair leads on from the logo mark before the mood board.
    const drawn: BoardLink[] = [
      { from: "architecture", to: "color" },
      { from: "typography", to: "architecture" },
    ];
    expect(linkProblem([], "color", "typography")).toBe("not-taken");
    expect(linkProblem(drawn, "color", "typography")).toBe("circle");
    expect(linkProblem([...drawn].reverse(), "color", "typography")).toBe("circle");
    expect(linkProblem(drawn, "typography", "color")).toBe("not-taken");
  });

  it("does not hang on a board whose links already go round", () => {
    const round: BoardLink[] = [
      { from: "typography", to: "color" },
      { from: "color", to: "typography" },
    ];
    expect(linkProblem(round, "architecture", "typography")).toBe("not-taken");
  });
});

describe("the links that stand", () => {
  it("refuses one that stands already, also when the node has its most", () => {
    expect(linkProblem(into("audience"), "audience", LOGO)).toBe("exists");
    const three = into("audience", "positioning", "business-core");
    expect(linkProblem(three, "audience", LOGO)).toBe("exists");
  });

  it("takes the third and refuses the fourth (row 9)", () => {
    expect(NODE_LINKS_MAX).toBe(3);
    expect(linkProblem(into("audience", "positioning"), "identity-frame", LOGO)).toBeNull();
    const three = into("audience", "positioning", "identity-frame");
    expect(linkProblem(three, "business-core", LOGO)).toBe("full");
  });

  it("says why a pair is not open before it says that the node is full", () => {
    const three = into("audience", "positioning", "identity-frame");
    expect(linkProblem(three, "competitive-frame", LOGO)).toBe("brands");
    expect(linkProblem(three, "situation", LOGO)).toBe("no-use");
    expect(linkProblem(three, "name", LOGO)).toBe("used");
  });

  it("counts the links into the target alone", () => {
    const elsewhere: BoardLink[] = [
      { from: "audience", to: "color" },
      { from: "positioning", to: "color" },
      { from: "business-core", to: "color" },
    ];
    expect(linkProblem(elsewhere, "audience", LOGO)).toBeNull();
  });
});

describe("a link as it is stored and named", () => {
  it("has one id, there and back", () => {
    const link: BoardLink = { from: "identity-frame", to: LOGO };
    expect(linkId(link)).toBe("identity-frame>logo-mark");
    expect(linkEnds(linkId(link))).toEqual(link);
  });

  const reads = (link: unknown) => boardLinkSchema.safeParse(link).success;

  it("is read back while its pair is in the list", () => {
    expect(reads({ from: "audience", to: LOGO })).toBe(true);
    expect(reads({ from: "audience", to: "color" })).toBe(false);
    expect(reads({ from: "situation", to: LOGO })).toBe(false);
  });

  it("holds two nodes that this app knows, and nothing else", () => {
    expect(reads({ from: "guidebook", to: LOGO })).toBe(false);
    expect(reads({ from: "audience", to: "guidebook" })).toBe(false);
    expect(reads({ from: "audience" })).toBe(false);
    expect(reads({ from: "audience", to: LOGO, createdBy: "u" })).toBe(false);
  });
});
