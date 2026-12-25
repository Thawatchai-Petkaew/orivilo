import {
  BUSINESS_EDGES,
  BUSINESS_NODES,
  FOUNDATION_EDGES,
  FOUNDATION_NODES,
} from "@orivilo/intent-engine";
import { describe, expect, it } from "vitest";
import type { Graph } from "../components/canvas-board/graph";
import { placeBoard } from "../components/canvas-board/place";
import { messagesFor } from "../i18n/messages/index";
import {
  boardGraphOf,
  BUSINESS_POSITIONS,
  BUSINESS_STAGES,
  NODE_BOXES,
  isOnBoard,
} from "./business-graph";
import { SKIPPED_VIEW, THAI_VIEW } from "./business-fixtures";
import { nodeTitle } from "./business-text";

/** The engine's nodes and requires that have a card: the brand words have none yet (ORV-376 U1). */
const BOARD_FOUNDATION = FOUNDATION_NODES.filter(isOnBoard);
const BOARD_EDGES = FOUNDATION_EDGES.filter(([from, to]) => isOnBoard(from) && isOnBoard(to));

/**
 * ORV-281 tech notes T26, spec rows 22 and 23: `boardGraphOf` gives the business nodes in fill order,
 * each opening one view with no page count, and exactly the six edges of W2. ORV-291 tech notes T20
 * (spec rows 9, 23 and 34): after PR 3 the board has nine nodes and thirteen edges, the new nodes and
 * their one edge per require (W2), and a node with several sources gets one input handle per source,
 * in the order of the design's table (2.2), which is not always the order of the engine's edge list.
 * ORV-298 tech notes T20 (spec row 12): PR 1 adds Colour, one node and two edges, so the board has
 * nine nodes and thirteen edges, and Brand personality moves up to y -340 (design 2.1).
 * ORV-298 tech notes T31 (spec row 24): PR 2 adds Typography, one node and one edge more than PR 1's
 * board, ten nodes and fourteen edges, the new edge exactly Brand personality to Typography.
 * ORV-298 tech notes T39 (spec row 36): PR 3 adds Logo type, one node and two edges more than PR 2's
 * board, with ORV-296 in the view twelve nodes and eighteen edges, the new edges exactly Brand
 * architecture to Logo type and Name to Logo type, Name gaining its one output.
 * ORV-339 design B1 to B4 (spec row 19): the Logo mark card adds one node and two edges, Core idea
 * to Logo mark and Logo type to Logo mark, thirteen nodes and twenty edges; both sources gain an
 * output, and Logo mark sits below Typography in the last column.
 * ORV-346 design 5A.2 and 5A.3 (PR 1, spec row 21): the positions are the table of 5A.3 and
 * `BUSINESS_STAGES` names the three stages with their nodes, read by the whole-card framing.
 */

const W2 = [
  "situation>business-core",
  "situation>audience",
  "situation>competitive-frame",
  "business-core>positioning",
  "audience>positioning",
  "competitive-frame>positioning",
];
/** ORV-281's six edges, then one edge per require of the foundation nodes built so far (W2, after PR 3). */
const W2_PR3 = [
  ...W2,
  "positioning>identity-frame",
  "situation>architecture",
  "positioning>architecture",
  "positioning>name",
  "architecture>name",
  "positioning>core-idea",
  "identity-frame>core-idea",
];
/** PR 1 of ORV-298 adds the two edges of Colour (W2): one per require, in ORV-126 order. */
const W2_PR1 = [...W2_PR3, "competitive-frame>color", "identity-frame>color"];
/** PR 2 adds the one edge of Typography (W2): it reads Brand personality only. */
const W2_PR2_TYPOGRAPHY = [...W2_PR1, "identity-frame>typography"];
/** PR 3 adds the two edges of Logo type (W2): one per require, in ORV-126 order. */
const LOGO_TYPE_EDGES = ["architecture>logo-type", "name>logo-type"];
/** The Logo mark node adds the two edges of its requires (ORV-339 B3), in the engine's order. */
const LOGO_MARK_EDGES = ["core-idea>logo-mark", "logo-type>logo-mark"];
/**
 * The edges of the board in the engine's order: one run per node of `FOUNDATION_NODES`, which puts
 * Logo type (ORV-126 number 13) and Logo mark (14) before Colour (15) and Typography (16).
 */
const W2_PR3_LOGO = [
  ...W2_PR3,
  ...LOGO_TYPE_EDGES,
  ...LOGO_MARK_EDGES,
  "competitive-frame>color",
  "identity-frame>color",
  "identity-frame>typography",
];

describe.each(["th", "en"] as const)("boardGraphOf in %s", (locale) => {
  const m = messagesFor(locale);
  const graph = boardGraphOf(THAI_VIEW, m);

  it("has thirteen nodes in fill order, each titled by the catalog and opening with no count", () => {
    const fill = [...BUSINESS_NODES, ...BOARD_FOUNDATION];
    expect(graph.nodes.map((n) => n.id)).toEqual(fill);
    expect(graph.nodes.map((n) => n.data.title)).toEqual(fill.map((id) => nodeTitle(m, id)));
    for (const node of graph.nodes) {
      expect(node.data.open).toEqual({});
      expect(node.data.open).not.toHaveProperty("count");
      const small = node.id === "architecture" || node.id === "logo-type";
      expect(node.data.size).toBe(small ? "sm" : "md");
      expect(node.data.pad).toBe(node.id === "color" || node.id === "logo-mark" ? "media" : "text");
      expect(node.data.frame).toHaveProperty("word");
      expect(node.data.status).toBeUndefined();
      expect(node.data.basis).toBeUndefined();
      expect(node.data.source).toBeUndefined();
    }
  });

  it("has exactly the twenty edges of W2, each solid and with no label pill", () => {
    expect(graph.edges.map((e) => `${e.source}>${e.target}`)).toEqual(W2_PR3_LOGO);
    // ORV-296's thirteen edges lead the list, as its own test pinned them.
    expect(graph.edges.slice(0, 13).map((e) => `${e.source}>${e.target}`)).toEqual(W2_PR3);
    // Then the two of Logo type and the two of Logo mark, before Colour and Typography.
    expect(graph.edges.slice(13, 17).map((e) => `${e.source}>${e.target}`)).toEqual([
      ...LOGO_TYPE_EDGES,
      ...LOGO_MARK_EDGES,
    ]);
    expect([...BUSINESS_EDGES].map(([a, b]) => `${a}>${b}`)).toEqual(W2);
    expect(BOARD_EDGES.map(([a, b]) => `${a}>${b}`)).toEqual(W2_PR3_LOGO.slice(6));
    // Every link is solid: the node's footer says what rules drafted (ORV-380 design section 5).
    for (const edge of graph.edges) {
      expect(edge.data).toMatchObject({ meaning: "input", label: false });
    }
    expect(new Set(graph.edges.map((e) => e.id)).size).toBe(20);
  });

  it("adds Logo type with its two edges, one node and two edges more than PR 2's board", () => {
    // PR 2's board is the PR 3 board without Logo type (and without Logo mark, which needs it):
    // twelve nodes and eighteen edges, here, against eleven and sixteen (T39, spec row 36).
    const board = (nodes: string[], edges: string[]) => ({
      nodes: graph.nodes.filter((n) => !nodes.includes(n.id)),
      edges: graph.edges.filter((e) => !edges.includes(e.target)),
    });
    const base = board(["logo-mark"], ["logo-mark"]);
    expect(base.nodes.length).toBe(BUSINESS_NODES.length + 4 + 1 + 1 + 1);
    expect(base.edges.length).toBe(W2_PR2_TYPOGRAPHY.length + 2);
    expect(base.nodes.filter((n) => n.id !== "logo-type")).toHaveLength(11);
    expect(base.edges.filter((e) => e.target !== "logo-type")).toHaveLength(16);
    const added = base.edges.filter((e) => !W2_PR2_TYPOGRAPHY.includes(`${e.source}>${e.target}`));
    expect(added.map((e) => [e.source, e.sourceHandle, e.target, e.targetHandle])).toEqual([
      ["architecture", "out", "logo-type", "from-architecture"],
      ["name", "out", "logo-type", "from-name"],
    ]);
    const logo = graph.nodes.find((n) => n.id === "logo-type");
    expect(logo?.data.title).toBe(nodeTitle(m, "logo-type"));
    // The engine lists Brand architecture first (ORV-126 order); the design puts Name in the upper
    // port, so neither edge crosses at the card (design 2.2).
    expect(logo?.data.inputs.map((p) => [p.id, p.label])).toEqual([
      ["from-name", nodeTitle(m, "name")],
      ["from-architecture", nodeTitle(m, "architecture")],
    ]);
    // Logo type feeds Logo mark (ORV-339 B3): its one output.
    expect(logo?.data.outputs.map((p) => p.id)).toEqual(["out"]);
    // Both sources give on: Name gains its one output, Brand architecture already fed Name.
    expect(graph.nodes.find((n) => n.id === "name")?.data.outputs.map((p) => p.id)).toEqual([
      "out",
    ]);
    expect(graph.nodes.find((n) => n.id === "architecture")?.data.outputs.map((p) => p.id)).toEqual(
      ["out"],
    );
  });

  it("adds Typography with its edge, one node and one edge more than PR 1's board", () => {
    // Logo type (PR 3, T39) and Logo mark (ORV-339) apart.
    const withoutLogoType = graph.nodes.filter((n) => n.id !== "logo-type" && n.id !== "logo-mark");
    expect(withoutLogoType.length).toBe(BUSINESS_NODES.length + 4 + 1 + 1);
    const edges = graph.edges.filter((e) => e.target !== "logo-type" && e.target !== "logo-mark");
    expect(edges.length).toBe(W2_PR1.length + 1);
    const added = edges.filter((e) => !W2_PR1.includes(`${e.source}>${e.target}`));
    expect(added.map((e) => [e.source, e.sourceHandle, e.target, e.targetHandle])).toEqual([
      ["identity-frame", "out", "typography", "in"],
    ]);
    const typography = graph.nodes.find((n) => n.id === "typography");
    expect(typography?.data.title).toBe(nodeTitle(m, "typography"));
    // One source gives the single `in` port, labelled by Brand personality, and nothing leaves it.
    expect(typography?.data.inputs.map((p) => [p.id, p.label])).toEqual([
      ["in", nodeTitle(m, "identity-frame")],
    ]);
    expect(typography?.data.outputs).toEqual([]);
    // Brand personality already gave on to Colour: its one output now feeds both.
    expect(
      graph.nodes.find((n) => n.id === "identity-frame")?.data.outputs.map((p) => p.id),
    ).toEqual(["out"]);
    expect(graph.edges.filter((e) => e.source === "identity-frame").map((e) => e.target)).toEqual([
      "core-idea",
      "color",
      "typography",
    ]);
  });

  it("adds Colour with its two edges, one input each, Competitive frame above Brand personality", () => {
    // One node and two edges more than the base board of ORV-295 (T20, spec row 12), Typography
    // (PR 2, T31) and Logo type (PR 3, T39) apart.
    const withoutLater = graph.nodes.filter(
      (n) => n.id !== "typography" && n.id !== "logo-type" && n.id !== "logo-mark",
    );
    expect(withoutLater.length).toBe(BUSINESS_NODES.length + 4 + 1);
    expect(
      graph.edges.filter(
        (e) => e.target !== "typography" && e.target !== "logo-type" && e.target !== "logo-mark",
      ).length,
    ).toBe(W2_PR3.length + 2);
    const colour = graph.nodes.find((n) => n.id === "color");
    expect(colour?.data.title).toBe(nodeTitle(m, "color"));
    // The rule gives the order the lines arrive in (ORV-380 design section 11).
    expect(colour?.data.inputs.map((p) => [p.id, p.label])).toEqual([
      ["from-competitive-frame", nodeTitle(m, "competitive-frame")],
      ["from-identity-frame", nodeTitle(m, "identity-frame")],
    ]);
    expect(colour?.data.outputs).toEqual([]);
    expect(
      graph.edges.filter((e) => e.target === "color").map((e) => [e.source, e.targetHandle]),
    ).toEqual([
      ["competitive-frame", "from-competitive-frame"],
      ["identity-frame", "from-identity-frame"],
    ]);
    // Both sources now give on: Competitive frame already fed Positioning, Brand personality feeds Colour.
    expect(
      graph.nodes.find((n) => n.id === "identity-frame")?.data.outputs.map((p) => p.id),
    ).toEqual(["out"]);
    expect(
      graph.nodes.find((n) => n.id === "competitive-frame")?.data.outputs.map((p) => p.id),
    ).toEqual(["out"]);
  });

  it("joins every edge to a port that exists, of the same kind, on its two nodes", () => {
    for (const edge of graph.edges) {
      const source = graph.nodes.find((n) => n.id === edge.source);
      const target = graph.nodes.find((n) => n.id === edge.target);
      const out = source?.data.outputs.find((p) => p.id === edge.sourceHandle);
      const into = target?.data.inputs.find((p) => p.id === edge.targetHandle);
      expect(out?.kind).toBe("text");
      expect(into?.kind).toBe("text");
    }
  });

  it("gives a node with several sources one input per source, named by it, in the order the lines arrive", () => {
    const positioning = graph.nodes.find((n) => n.id === "positioning");
    expect(positioning?.data.inputs.map((p) => [p.id, p.label])).toEqual([
      ["from-competitive-frame", nodeTitle(m, "competitive-frame")],
      ["from-audience", nodeTitle(m, "audience")],
      ["from-business-core", nodeTitle(m, "business-core")],
    ]);
    // Positioning feeds the three foundation nodes, from the one output (ORV-291, design 2.2).
    expect(positioning?.data.outputs.map((p) => [p.id, p.label])).toEqual([
      ["out", nodeTitle(m, "positioning")],
    ]);
    const situation = graph.nodes.find((n) => n.id === "situation");
    expect(situation?.data.inputs).toEqual([]);
    expect(situation?.data.outputs.map((p) => p.label)).toEqual([nodeTitle(m, "situation")]);
  });

  it("leaves the ports of the four other business nodes as they were", () => {
    const portsOf = (id: string) => {
      const node = graph.nodes.find((n) => n.id === id);
      return [
        node?.data.inputs.map((p) => [p.id, p.label]),
        node?.data.outputs.map((p) => [p.id, p.label]),
      ];
    };
    expect(portsOf("business-core")).toEqual([
      [["in", nodeTitle(m, "situation")]],
      [["out", nodeTitle(m, "business-core")]],
    ]);
    expect(portsOf("audience")).toEqual([
      [["in", nodeTitle(m, "situation")]],
      [["out", nodeTitle(m, "audience")]],
    ]);
    expect(portsOf("competitive-frame")).toEqual([
      [["in", nodeTitle(m, "situation")]],
      [["out", nodeTitle(m, "competitive-frame")]],
    ]);
  });

  it("gives Brand architecture two inputs, Positioning above Situation (design 2.2), and one output to Name", () => {
    const architecture = graph.nodes.find((n) => n.id === "architecture");
    // The engine's edge list reads Situation first (ORV-126 order); the table puts the upper source
    // in the upper port so no two edges cross at the card.
    expect(architecture?.data.inputs.map((p) => [p.id, p.label])).toEqual([
      ["from-positioning", nodeTitle(m, "positioning")],
      ["from-situation", nodeTitle(m, "situation")],
    ]);
    expect(architecture?.data.outputs.map((p) => [p.id, p.label])).toEqual([
      ["out", nodeTitle(m, "architecture")],
    ]);
  });

  it("gives Name two inputs, Positioning above Brand architecture, and one output, to Logo type", () => {
    const name = graph.nodes.find((n) => n.id === "name");
    expect(name?.data.inputs.map((p) => [p.id, p.label])).toEqual([
      ["from-positioning", nodeTitle(m, "positioning")],
      ["from-architecture", nodeTitle(m, "architecture")],
    ]);
    // PR 3 (design 2.2): Name gains its out port, which feeds Logo type.
    expect(name?.data.outputs.map((p) => [p.id, p.label])).toEqual([["out", nodeTitle(m, "name")]]);
  });

  it("joins each edge of the three new nodes to the port of its own source", () => {
    const into = (target: string) =>
      graph.edges.filter((e) => e.target === target).map((e) => [e.source, e.targetHandle]);
    expect(into("architecture")).toEqual([
      ["situation", "from-situation"],
      ["positioning", "from-positioning"],
    ]);
    expect(into("name")).toEqual([
      ["positioning", "from-positioning"],
      ["architecture", "from-architecture"],
    ]);
    expect(into("core-idea")).toEqual([
      ["positioning", "from-positioning"],
      ["identity-frame", "from-identity-frame"],
    ]);
    expect(into("logo-type")).toEqual([
      ["architecture", "from-architecture"],
      ["name", "from-name"],
    ]);
  });

  it("gives Brand personality one input from Positioning and one output, to Core idea, Colour and Typography", () => {
    const identity = graph.nodes.find((n) => n.id === "identity-frame");
    expect(identity?.data.inputs.map((p) => [p.id, p.label])).toEqual([
      ["in", nodeTitle(m, "positioning")],
    ]);
    expect(identity?.data.outputs.map((p) => [p.id, p.label])).toEqual([
      ["out", nodeTitle(m, "identity-frame")],
    ]);
    const edge = graph.edges.find((e) => e.target === "identity-frame");
    expect(edge).toMatchObject({ source: "positioning", sourceHandle: "out", targetHandle: "in" });
  });

  it("gives Core idea two inputs, Brand personality above Positioning (design 2.2), and one output, to Logo mark", () => {
    const coreIdea = graph.nodes.find((n) => n.id === "core-idea");
    // The engine lists Positioning first (ORV-126 order); the table puts the upper source in the
    // upper port (278 against 318) so the two edges do not cross at the card.
    expect(coreIdea?.data.inputs.map((p) => [p.id, p.label])).toEqual([
      ["from-identity-frame", nodeTitle(m, "identity-frame")],
      ["from-positioning", nodeTitle(m, "positioning")],
    ]);
    expect(coreIdea?.data.outputs.map((p) => [p.id, p.label])).toEqual([
      ["out", nodeTitle(m, "core-idea")],
    ]);
  });

  it("adds Logo mark with its two edges, Core idea above Logo type (ORV-339 B1 to B3), and no output", () => {
    const mark = graph.nodes.find((n) => n.id === "logo-mark");
    expect(mark?.data.title).toBe(nodeTitle(m, "logo-mark"));
    // The engine lists Core idea first and Core idea sits above Logo type, so neither edge crosses.
    expect(mark?.data.inputs.map((p) => [p.id, p.label])).toEqual([
      ["from-core-idea", nodeTitle(m, "core-idea")],
      ["from-logo-type", nodeTitle(m, "logo-type")],
    ]);
    expect(mark?.data.outputs).toEqual([]);
    expect(
      graph.edges.filter((e) => e.target === "logo-mark").map((e) => [e.source, e.targetHandle]),
    ).toEqual([
      ["core-idea", "from-core-idea"],
      ["logo-type", "from-logo-type"],
    ]);
    expect(
      graph.edges
        .filter((e) => e.target === "logo-mark")
        .map((e) => [e.sourceHandle, e.data?.meaning, e.data?.label]),
    ).toEqual([
      ["out", "input", false],
      ["out", "input", false],
    ]);
  });

  it("sets the nodes where the rule puts them, and gives each link its way", () => {
    const placed = placeBoard({
      stages: BUSINESS_STAGES.map((stage) => stage.id),
      nodes: [...BUSINESS_NODES, ...BOARD_FOUNDATION].map((id) => ({
        id,
        stage: BUSINESS_STAGES.find((stage) => stage.nodes.includes(id))?.id ?? "",
        ...NODE_BOXES[id],
      })),
      links: [...BUSINESS_EDGES, ...BOARD_EDGES],
    });
    expect(Object.fromEntries(graph.nodes.map((n) => [n.id, n.position]))).toEqual(placed.at);
    expect(Object.keys(BUSINESS_POSITIONS)).toEqual([...BUSINESS_NODES, ...BOARD_FOUNDATION]);
    expect(placed.crossings).toBe(0);
    for (const edge of graph.edges) {
      expect(edge.data?.way).toEqual(placed.ways[`${edge.source}>${edge.target}`]);
    }
    // Ports from top to bottom as the lines arrive.
    for (const node of graph.nodes) {
      const sources = node.data.inputs.map((p) =>
        p.id === "in"
          ? graph.edges.find((e) => e.target === node.id)?.source
          : p.id.slice("from-".length),
      );
      expect(sources).toEqual(placed.inputs[node.id] ?? []);
    }
  });

  it("gives each node the width and the room of design sections 7, 11 and 16", () => {
    const rooms = Object.entries(NODE_BOXES).map(([id, box]) => `${id} ${box.width} ${box.room}`);
    expect(rooms).toEqual([
      "situation 320 360",
      "business-core 320 360",
      "audience 320 360",
      "competitive-frame 320 248",
      "positioning 320 416",
      "identity-frame 320 496",
      "architecture 240 296",
      "name 320 304",
      "core-idea 320 368",
      "logo-type 240 296",
      "logo-mark 320 376",
      "color 320 320",
      "typography 320 304",
    ]);
  });

  it("stands the 13 where design section 11 says", () => {
    expect(graph.nodes.map((n) => `${n.id} ${n.position.x} ${n.position.y}`)).toEqual([
      "situation 0 896",
      "business-core 416 1104",
      "audience 416 672",
      "competitive-frame 416 352",
      "positioning 832 728",
      "identity-frame 1248 312",
      "architecture 1248 1064",
      "name 1664 920",
      "core-idea 1664 480",
      "logo-type 2080 984",
      "logo-mark 2496 832",
      "color 2080 0",
      "typography 2080 392",
    ]);
  });

  it("is the same board for a project that skipped answers, and is deterministic", () => {
    const shape = (g: Graph) => ({
      edges: g.edges,
      nodes: g.nodes.map(({ id, position, data }) => [id, position, data.inputs, data.outputs]),
    });
    expect(shape(boardGraphOf(SKIPPED_VIEW, m))).toEqual(shape(graph));
    expect(boardGraphOf(THAI_VIEW, m)).toEqual(graph);
  });
});

describe("node kinds by stage (design 5A.1)", () => {
  const graph = boardGraphOf(THAI_VIEW, messagesFor("en"));

  it("gives each node the kind of its stage: knowledge, direction, artifact", () => {
    const want = { told: "knowledge", strategy: "direction", identity: "artifact" } as const;
    for (const stage of BUSINESS_STAGES) {
      for (const id of stage.nodes) {
        expect(graph.nodes.find((n) => n.id === id)?.data.kind, `${id} in ${stage.id}`).toBe(
          want[stage.id],
        );
      }
    }
  });
});

describe("BUSINESS_STAGES (design 5A.2)", () => {
  it("names the three stages, in order, with the nodes each holds", () => {
    expect(BUSINESS_STAGES.map((stage) => [stage.id, [...stage.nodes]])).toEqual([
      ["told", ["situation", "competitive-frame", "business-core", "audience"]],
      ["strategy", ["positioning", "identity-frame", "architecture", "core-idea", "name"]],
      ["identity", ["color", "typography", "logo-type", "logo-mark"]],
    ]);
  });

  it("holds every node of the board once, and gives each a position", () => {
    const staged = BUSINESS_STAGES.flatMap((stage) => [...stage.nodes]);
    expect([...staged].sort()).toEqual([...BUSINESS_NODES, ...BOARD_FOUNDATION].sort());
    expect(new Set(staged).size).toBe(13);
    for (const id of staged) expect(BUSINESS_POSITIONS).toHaveProperty(id);
  });

  it("puts each stage in its own columns, left to right", () => {
    const columns = BUSINESS_STAGES.map((stage) =>
      stage.nodes.map((id) => (BUSINESS_POSITIONS as Record<string, { x: number }>)[id]?.x ?? NaN),
    );
    const [told, strategy, identity] = columns as [number[], number[], number[]];
    expect(Math.max(...told)).toBeLessThan(Math.min(...strategy));
    expect(Math.max(...strategy)).toBeLessThan(Math.min(...identity));
  });
});

describe("boardGraphOf in two languages", () => {
  it("changes only the words, never the structure", () => {
    const th = boardGraphOf(THAI_VIEW, messagesFor("th"));
    const en = boardGraphOf(THAI_VIEW, messagesFor("en"));
    expect(en.edges).toEqual(th.edges);
    expect(en.nodes.map((n) => [n.id, n.position])).toEqual(
      th.nodes.map((n) => [n.id, n.position]),
    );
    expect(en.nodes.map((n) => n.data.title)).toEqual([
      "Situation",
      "Business core",
      "Audience",
      "Competitive frame",
      "Positioning",
      "Brand personality",
      "Brand architecture",
      "Name",
      "Core idea",
      "Logo type",
      "Logo mark",
      "Colour",
      "Typography",
    ]);
    expect(th.nodes.map((n) => n.data.title)).toEqual([
      "สถานการณ์ตั้งต้น",
      "แก่นธุรกิจ",
      "กลุ่มลูกค้า",
      "ตลาดและคู่แข่ง",
      "จุดยืน",
      "บุคลิกของแบรนด์",
      "โครงสร้างแบรนด์",
      "ชื่อแบรนด์",
      "แนวคิดหลัก",
      "ประเภทโลโก้",
      "สัญลักษณ์โลโก้",
      "สี",
      "ตัวอักษร",
    ]);
  });
});

describe("a node that is not built yet", () => {
  it("is in the engine and has no card, no link and no port on the board", () => {
    expect(FOUNDATION_NODES).toContain("verbal");
    expect(THAI_VIEW.foundation.map((n) => n.id)).toContain("verbal");
    const en = messagesFor("en");
    const graph = boardGraphOf(THAI_VIEW, en);
    expect(graph.nodes).toHaveLength(13);
    expect(JSON.stringify(graph)).not.toContain("verbal");
    expect(JSON.stringify(graph)).not.toContain(en.business.node.verbal);
    expect(Object.keys(BUSINESS_POSITIONS)).not.toContain("verbal");
  });
});
