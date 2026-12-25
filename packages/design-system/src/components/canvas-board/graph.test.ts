/** The board's pure rules (spec E4-2 AC 8, 9; ADR 0004 items 3 and 4). */
import { describe, expect, it } from "vitest";
import {
  type BoardEdge,
  type BoardNode,
  connectTargets,
  connectedHandles,
  connectionProblem,
  disconnectNode,
  downstreamOf,
  edgeFor,
  edgeLabel,
  elapsedSince,
  feedsRunning,
  type Graph,
  groupSizeOf,
  nodeFrameOf,
  nodeRuns,
  neighbours,
  nodeLabel,
  nodeOpenLabel,
  nudgeSelected,
  removeFromGraph,
  selectAll,
  setEdgeMeaning,
} from "./graph";
import { wayPath } from "../canvas-edge/CanvasEdge";

const node = (id: string, x: number, data: Partial<BoardNode["data"]> = {}): BoardNode => ({
  id,
  type: "orivilo",
  position: { x, y: 0 },
  data: { title: `node ${id}`, kind: "knowledge", inputs: [], outputs: [], ...data },
});

const text = { id: "t", kind: "text", label: "ข้อความ" } as const;
const image = { id: "i", kind: "image", label: "ภาพ" } as const;

const edge = (id: string, source: string, target: string): BoardEdge => ({
  id,
  type: "orivilo",
  source,
  target,
  sourceHandle: "t",
  targetHandle: "t",
  data: { meaning: "input" },
});

/** brief(text out) -> logo(text in, image out) -> palette(image in) ; note has a text input too. */
const graph: Graph = {
  nodes: [
    node("brief", 0, { title: "บรีฟ", kind: "input-block", outputs: [text] }),
    node("logo", 300, { title: "โลโก้", kind: "artifact", inputs: [text], outputs: [image] }),
    node("palette", 600, { title: "ชุดสี", kind: "artifact", inputs: [image] }),
    node("note", 100, { title: "โน้ต", kind: "note", inputs: [text] }),
  ],
  edges: [
    edge("e1", "brief", "logo"),
    { ...edge("e2", "logo", "palette"), sourceHandle: "i", targetHandle: "i" },
  ],
};

describe("labels", () => {
  const brief = graph.nodes[0] as BoardNode;
  const e1 = graph.edges[0] as BoardEdge;
  it("name a node by title and kind, an edge by meaning, source and target", () => {
    expect(nodeLabel(brief.data)).toBe("บรีฟ, บล็อกป้อนข้อมูล");
    expect(edgeLabel(e1, graph.nodes)).toBe("ป้อนเข้า จาก บรีฟ ไป โลโก้");
    expect(edgeLabel({ ...e1, data: { meaning: "reference", stale: true } }, graph.nodes)).toBe(
      "อ้างอิง จาก บรีฟ ไป โลโก้, ล้าสมัย",
    );
  });

  it("name a node that opens by title and page count, and fall back to the plain name without open (ORV-274)", () => {
    const open = { ...brief.data, title: "โลโก้", open: { count: 3 } };
    expect(nodeOpenLabel(open)).toBe("โลโก้ 3 หน้า");
    expect(nodeOpenLabel({ ...open, title: "Logo" }, "en")).toBe("Logo, 3 pages");
    expect(nodeOpenLabel({ ...open, open: { count: 12 } })).toBe("โลโก้ 12 หน้า");
    expect(nodeOpenLabel(brief.data)).toBe(nodeLabel(brief.data));
  });

  it("name a node that opens with one page in the singular, in both locales (ORV-280 D7)", () => {
    const open = { ...brief.data, title: "Logo", open: { count: 1 } };
    expect(nodeOpenLabel(open, "en")).toBe("Logo, 1 page");
    expect(nodeOpenLabel({ ...open, title: "โลโก้" }, "th")).toBe("โลโก้ 1 หน้า");
    expect(nodeOpenLabel({ ...open, open: { count: 3 } }, "en")).toBe("Logo, 3 pages");
    expect(nodeOpenLabel({ ...open, title: "โลโก้", open: { count: 3 } }, "th")).toBe(
      "โลโก้ 3 หน้า",
    );
  });

  it("name a derived edge with its meaning once, with no doubled from (ORV-280 D8)", () => {
    const derived = (invalid?: boolean, stale?: boolean): BoardEdge => ({
      ...edge("d", "palette", "brief"),
      data: { meaning: "derived", ...(invalid ? { invalid } : {}), ...(stale ? { stale } : {}) },
    });
    const nodes = [node("palette", 0, { title: "Palette" }), node("brief", 100, { title: "Demo" })];
    expect(edgeLabel(derived(), nodes, "en")).toBe("derived from Palette to Demo");
    expect(edgeLabel(derived(), nodes, "th")).toBe("สร้างจาก Palette ไป Demo");
    expect(edgeLabel(derived(true), nodes, "en")).toBe(
      "derived from Palette to Demo, cannot connect",
    );
    expect(edgeLabel(derived(false, true), nodes, "en")).toBe(
      "derived from Palette to Demo, stale",
    );
    expect(edgeLabel(derived(false, true), nodes, "th")).toBe("สร้างจาก Palette ไป Demo, ล้าสมัย");
    // An input edge keeps the general form.
    expect(edgeLabel({ ...edge("i", "palette", "brief") }, nodes, "en")).toBe(
      "input from Palette to Demo",
    );
  });

  it("name a node that opens with no page count by title and kind, as a plain node (ORV-282)", () => {
    const open = { ...brief.data, title: "Situation", kind: "knowledge" as const, open: {} };
    expect(nodeOpenLabel(open)).toBe(nodeLabel(open));
    expect(nodeOpenLabel(open, "en")).toBe("Situation, knowledge");
    expect(nodeOpenLabel(open, "en")).not.toContain("pages");
    // A count of 0 is still a count: only a missing one drops the pages word.
    expect(nodeOpenLabel({ ...open, open: { count: 0 } }, "en")).toBe("Situation, 0 pages");
  });

  it("speak English when asked, Thai by default (spec ORV-39 AC 10)", () => {
    expect(nodeLabel(brief.data, "en")).toBe("บรีฟ, input block");
    expect(edgeLabel(e1, graph.nodes, "en")).toBe("input from บรีฟ to โลโก้");
    expect(
      edgeLabel({ ...e1, data: { meaning: "reference", invalid: true } }, graph.nodes, "en"),
    ).toBe("reference from บรีฟ to โลโก้, cannot connect");
    expect(
      connectionProblem(
        graph,
        { source: "brief", sourceHandle: "t", target: "palette", targetHandle: "i" },
        "en",
      ),
    ).toBe("A image port accepts image only, but this edge carries text");
    expect(
      connectionProblem(
        graph,
        { source: "brief", sourceHandle: "t", target: "brief", targetHandle: "t" },
        "en",
      ),
    ).toBe("A node cannot connect to itself");
  });
});

describe("connectionProblem", () => {
  it("accepts an output to an input of the same kind on another node", () => {
    expect(
      connectionProblem(graph, {
        source: "brief",
        sourceHandle: "t",
        target: "note",
        targetHandle: "t",
      }),
    ).toBeNull();
  });

  it("explains a kind mismatch in the user's words", () => {
    expect(
      connectionProblem(graph, {
        source: "brief",
        sourceHandle: "t",
        target: "palette",
        targetHandle: "i",
      }),
    ).toBe("พอร์ตภาพรับได้เฉพาะภาพ แต่สายนี้ส่งข้อความ");
  });

  it("rejects the same node, a duplicate, a wrong direction and an unknown port", () => {
    expect(
      connectionProblem(graph, {
        source: "logo",
        sourceHandle: "i",
        target: "logo",
        targetHandle: "t",
      }),
    ).toBe("ต่อสายเข้า node ตัวเองไม่ได้");
    expect(
      connectionProblem(graph, {
        source: "brief",
        sourceHandle: "t",
        target: "logo",
        targetHandle: "t",
      }),
    ).toBe("มีสายนี้อยู่แล้ว");
    expect(
      connectionProblem(graph, {
        source: "logo",
        sourceHandle: "t",
        target: "brief",
        targetHandle: "t",
      }),
    ).toBe("สายเริ่มจากพอร์ตส่งและจบที่พอร์ตรับ");
    expect(
      connectionProblem(graph, {
        source: "brief",
        sourceHandle: "x",
        target: "note",
        targetHandle: "t",
      }),
    ).toBe("วางสายบนพอร์ตของ node อื่น");
  });

  it("builds the edge the connection adds", () => {
    const e = edgeFor({ source: "brief", sourceHandle: "t", target: "note", targetHandle: "t" });
    expect(e).toMatchObject({
      source: "brief",
      target: "note",
      type: "orivilo",
      data: { meaning: "input" },
    });
    expect(e.id).toBe("e:brief:t:note:t");
  });
});

describe("connectTargets", () => {
  it("lists compatible, unconnected inputs on other nodes, nearest first", () => {
    expect(connectTargets(graph, { nodeId: "brief", handleId: "t" })).toEqual([
      { nodeId: "note", handleId: "t" },
    ]);
    const without = { ...graph, edges: [] };
    expect(connectTargets(without, { nodeId: "brief", handleId: "t" })).toEqual([
      { nodeId: "note", handleId: "t" },
      { nodeId: "logo", handleId: "t" },
    ]);
  });

  it("is empty from an input port or an unknown node", () => {
    expect(connectTargets(graph, { nodeId: "note", handleId: "t" })).toEqual([]);
    expect(connectTargets(graph, { nodeId: "nope", handleId: "t" })).toEqual([]);
  });
});

describe("removeFromGraph", () => {
  it("removes the node and its edges, keeps downstream nodes and marks them stale", () => {
    const next = removeFromGraph(graph, { nodeIds: ["brief"] });
    expect(next.nodes.map((n) => n.id)).toEqual(["logo", "palette", "note"]);
    expect(next.nodes.find((n) => n.id === "logo")?.data.status).toBe("stale");
    expect(next.nodes.find((n) => n.id === "palette")?.data.status).toBe("stale");
    expect(next.nodes.find((n) => n.id === "note")?.data.status).toBeUndefined();
    expect(next.edges.map((e) => e.id)).toEqual(["e2"]);
    expect(next.edges[0]?.data?.stale).toBe(true);
  });

  it("removes an edge alone without touching a node", () => {
    const next = removeFromGraph(graph, { edgeIds: ["e1"] });
    expect(next.nodes).toHaveLength(4);
    expect(next.nodes.every((n) => n.data.status === undefined)).toBe(true);
    expect(next.edges.map((e) => e.id)).toEqual(["e2"]);
  });

  it("marks downstream from the edges as they were before, when the caller dropped them first", () => {
    const edgesGone = { ...graph, edges: [] };
    const next = removeFromGraph(edgesGone, { nodeIds: ["brief"] }, graph.edges);
    expect(next.nodes.find((n) => n.id === "logo")?.data.status).toBe("stale");
    expect(
      removeFromGraph(edgesGone, { nodeIds: ["brief"] }).nodes[0]?.data.status,
    ).toBeUndefined();
  });

  it("walks downstream transitively", () => {
    expect([...downstreamOf(graph.edges, ["brief"])].sort()).toEqual(["logo", "palette"]);
    expect(neighbours(graph.edges, "logo", "upstream")).toEqual(["brief"]);
    expect(neighbours(graph.edges, "logo", "downstream")).toEqual(["palette"]);
  });
});

describe("edits", () => {
  it("nudges only selected nodes", () => {
    const g = { ...graph, nodes: graph.nodes.map((n, i) => ({ ...n, selected: i === 1 })) };
    const next = nudgeSelected(g, 24, -24);
    expect(next.nodes[1]?.position).toEqual({ x: 324, y: -24 });
    expect(next.nodes[0]?.position).toEqual({ x: 0, y: 0 });
  });

  it("selects everything, disconnects one node, changes a meaning", () => {
    expect(selectAll(graph).nodes.every((n) => n.selected)).toBe(true);
    expect(selectAll(graph).edges.every((e) => e.selected)).toBe(true);
    expect(disconnectNode(graph, "logo").edges).toEqual([]);
    expect(setEdgeMeaning(graph, "e1", "derived").edges[0]?.data?.meaning).toBe("derived");
    expect(setEdgeMeaning(graph, "e1", "derived").edges[1]?.data?.meaning).toBe("input");
  });

  it("lists the handles edges touch", () => {
    expect([...connectedHandles(graph.edges)].sort()).toEqual([
      "brief:t",
      "logo:i",
      "logo:t",
      "palette:i",
    ]);
  });
});

describe("the engine at work (ORV-57)", () => {
  const running: Graph = {
    ...graph,
    nodes: graph.nodes.map((n) =>
      n.id === "logo" ? { ...n, data: { ...n.data, status: "running" as const } } : n,
    ),
  };
  const [e1, e2] = running.edges as [BoardEdge, BoardEdge];

  it("flows only on an edge into a running node", () => {
    expect(feedsRunning(running, e1)).toBe(true);
    expect(feedsRunning(running, e2)).toBe(false);
    expect(feedsRunning(graph, e1)).toBe(false);
  });

  it("does not flow on a stale or invalid edge", () => {
    expect(feedsRunning(running, { ...e1, data: { meaning: "input", stale: true } })).toBe(false);
    expect(feedsRunning(running, { ...e1, data: { meaning: "input", invalid: true } })).toBe(false);
  });

  it("an edge marked flow flows with no running target (ORV-347 signin-stage-1 clause 8)", () => {
    expect(feedsRunning(graph, { ...e1, data: { meaning: "input", flow: true } })).toBe(true);
    expect(feedsRunning(graph, e2)).toBe(false);
  });

  it("a stale or invalid edge marked flow does not flow", () => {
    expect(
      feedsRunning(graph, { ...e1, data: { meaning: "input", flow: true, stale: true } }),
    ).toBe(false);
    expect(
      feedsRunning(running, { ...e1, data: { meaning: "input", flow: true, invalid: true } }),
    ).toBe(false);
  });

  it("shows minutes and seconds since the run started, and nothing without a valid start", () => {
    const start = "2026-10-22T08:00:00.000Z";
    const at = (s: number) => Date.parse(start) + s * 1000;
    expect(elapsedSince(start, at(0))).toBe("0:00");
    expect(elapsedSince(start, at(9.9))).toBe("0:09");
    expect(elapsedSince(start, at(75))).toBe("1:15");
    expect(elapsedSince(start, at(-1))).toBeUndefined();
    expect(elapsedSince(undefined, at(5))).toBeUndefined();
    expect(elapsedSince("not a date", at(5))).toBeUndefined();
  });
});

describe("NodeContent.basis (ORV-106)", () => {
  it("round-trips through JSON with and without a basis", () => {
    const withBasis = node("r", 0, { kind: "note", basis: "rules" });
    const without = node("s", 0, { kind: "note" });
    const saved = JSON.parse(JSON.stringify({ nodes: [withBasis, without], edges: [] })) as Graph;
    expect(saved).toEqual({ nodes: [withBasis, without], edges: [] });
    expect(saved.nodes[0]?.data.basis).toBe("rules");
    expect("basis" in (saved.nodes[1]?.data ?? {})).toBe(false);
  });
});

/** The framed node (ORV-380): its name, what says it runs, and the way of its links. */
describe("the framed node", () => {
  const framed = node("framed", 0, {
    title: "จุดยืน",
    kind: "direction",
    frame: { glyph: "target", state: "waiting", word: "รอให้คุณเลือก" },
  });
  const group = node("group", 0, { kind: "group", frame: { width: 320, height: 200 } });

  it("reads a frame apart from a group's saved size", () => {
    expect(nodeFrameOf(framed.data)?.state).toBe("waiting");
    expect(groupSizeOf(framed.data)).toBeUndefined();
    expect(nodeFrameOf(group.data)).toBeUndefined();
    expect(groupSizeOf(group.data)).toEqual({ width: 320, height: 200 });
  });

  it("names title, kind and state, with or without a page count, in both languages", () => {
    expect(nodeLabel(framed.data)).toBe("จุดยืน, ทิศทาง, รอให้คุณเลือก");
    expect(nodeOpenLabel({ ...framed.data, open: { count: 3 } })).toBe(
      "จุดยืน, ทิศทาง, รอให้คุณเลือก",
    );
    expect(nodeLabel(framed.data, "en")).toBe("จุดยืน, direction, รอให้คุณเลือก");
  });

  it("says in its name whose turn it is (ORV-380 R6)", () => {
    const turn = {
      ...framed.data,
      frame: {
        glyph: "target",
        state: "waiting",
        word: "รอให้คุณเลือก",
        action: { label: "เปิด", turn: true },
      },
    } as const;
    expect(nodeLabel(turn)).toBe("จุดยืน, ทิศทาง, รอให้คุณเลือก, ถึงตาคุณ");
    expect(nodeLabel(turn, "en")).toBe("จุดยืน, direction, รอให้คุณเลือก, your turn");
  });

  it("runs while its status is running or its frame is drafting", () => {
    const drafting = { glyph: "target", state: "drafting", word: "กำลังร่าง" } as const;
    expect(nodeRuns(framed.data)).toBe(false);
    expect(nodeRuns({ ...framed.data, frame: drafting })).toBe(true);
    expect(nodeRuns({ ...group.data, status: "running" })).toBe(true);
    const edge: BoardEdge = {
      id: "e",
      source: "group",
      target: "framed",
      data: { meaning: "input" },
    };
    const nodes = [group, { ...framed, data: { ...framed.data, frame: drafting } }];
    expect(feedsRunning({ nodes, edges: [edge] }, edge)).toBe(true);
    expect(feedsRunning({ nodes: [group, framed], edges: [edge] }, edge)).toBe(false);
  });

  it("draws a way as curves to each level stretch and into the target", () => {
    expect(wayPath({ x: 0, y: 0 }, { x: 400, y: 80 }, [{ x1: 100, x2: 200, y: 40 }])).toBe(
      "M0 0 C50 0 50 40 100 40 L200 40 C300 40 300 80 400 80",
    );
    expect(wayPath({ x: 0, y: 8 }, { x: 300, y: 8 }, [{ x1: 100, x2: 200, y: 8 }])).toBe(
      "M0 8 L100 8 L200 8 L300 8",
    );
    expect(wayPath({ x: 0, y: 0 }, { x: 100, y: 0 }, [])).toBe("M0 0 L100 0");
  });
});
