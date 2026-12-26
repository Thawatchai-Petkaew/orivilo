import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import {
  GAP,
  LANE,
  MOST_COMPARISONS,
  PLACE_STEP,
  type Placed,
  placeBoard as rule,
  type PlaceInput,
  type PlaceNode,
  PORT_PITCH,
  PORT_TOP,
} from "./place";
import { BOARD_13, BOARD_20 } from "./place-fixtures";

// The made-up boards take seconds, and many times that under the parallel full suite and on CI.
const HEAVY_TIMEOUT = 120_000;
// The slowest board here takes about half a second.
const RUN_LIMIT = 30_000;

/**
 * Every call goes under a clock outside the rule: a loop that lost its limit never returns, and no
 * test timeout can stop it. This turns the test red where the run would otherwise hang.
 */
const placeBoard = (board: PlaceInput): Placed =>
  runInNewContext("run()", { run: () => rule(board) }, { timeout: RUN_LIMIT }) as Placed;

/** A value the board or the answer has to hold. */
function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("place.test: a value is missing");
  return value;
}

/** Every line as a reader would draw it, checked against the cards. Nothing here reads the order. */
function read(board: PlaceInput, placed: Placed) {
  const cards = board.nodes.map((n) => ({ ...n, ...must(placed.at[n.id]) }));
  const card = new Map(cards.map((c) => [c.id, c]));
  const behind: string[] = [];
  /** Per lane, keyed by its left edge, the two ends of every line that bends in it. */
  const lanes = new Map<number, [number, number][]>();
  for (const [to, sources] of Object.entries(placed.inputs))
    sources.forEach((from, port) => {
      const name = `${from}>${to}`;
      const source = must(card.get(from));
      const target = must(card.get(to));
      const level = (x1: number, x2: number, y: number) => {
        for (const c of cards)
          if (x1 < c.x + c.width && x2 > c.x && y >= c.y && y <= c.y + c.room)
            behind.push(`${name} behind ${c.id}`);
      };
      let x = source.x + source.width;
      let y = source.y + PORT_TOP;
      const bend = (x2: number, y2: number) => {
        if (x2 - x !== LANE) behind.push(`${name} bends over ${x2 - x} px at ${x}`);
        lanes.set(x, [...(lanes.get(x) ?? []), [y, y2]]);
      };
      for (const way of placed.ways[name] ?? []) {
        if (way.x1 !== x) bend(way.x1, way.y);
        else if (way.y !== y) behind.push(`${name} steps at ${x}`);
        level(way.x1, way.x2, way.y);
        x = way.x2;
        y = way.y;
      }
      bend(target.x, target.y + PORT_TOP + port * PORT_PITCH);
    });

  const near: string[] = [];
  cards.forEach((a, i) => {
    for (const b of cards.slice(i + 1)) {
      const across = Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width));
      const down = Math.max(b.y - (a.y + a.room), a.y - (b.y + b.room));
      if (Math.max(across, down) < GAP) near.push(`${a.id} ${b.id}`);
    }
  });

  let crossings = 0;
  for (const lines of lanes.values())
    lines.forEach(([a, b], i) => {
      for (const [c, d] of lines.slice(i + 1)) if ((a - c) * (b - d) < 0) crossings++;
    });

  // A stretch starts at the edge of its card, on the grid only when the card's width is.
  const offGrid = [
    ...cards.flatMap((c) => [c.x, c.y]),
    ...Object.values(placed.ways)
      .flat()
      .flatMap((w) => [w.x2, w.y]),
  ].filter((v) => !Number.isInteger(v / PLACE_STEP));

  return { behind, near, offGrid, crossings };
}

const clean = { behind: [], near: [], offGrid: [] };

/** mulberry32: the same boards on every run. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 5 to 25 nodes in up to four stages; a node takes up to three earlier ones as sources, or none. */
function madeUpBoard(seed: number): PlaceInput {
  const next = random(seed);
  const pick = <T>(list: readonly T[]) => must(list[Math.floor(next() * list.length)]);
  const stages = ["a", "b", "c", "d"].slice(0, 1 + Math.floor(next() * 4));
  const count = 5 + Math.floor(next() * 21);
  const nodes: PlaceNode[] = Array.from({ length: count }, (_, i) => ({
    id: `n${i}`,
    stage: must(stages[Math.floor((i * stages.length) / count)]),
    width: pick([240, 320, 320, 320, 480, 560]),
    room: pick([248, 280, 296, 352, 392, 464]),
  }));
  const links: [string, string][] = [];
  nodes.forEach((n, i) => {
    const sources = new Set<string>();
    for (let k = pick([0, 1, 1, 1, 2, 3]); k > 0 && i > 0; k--)
      sources.add(must(nodes[Math.floor(next() * i)]).id);
    for (const from of sources) links.push([from, n.id]);
  });
  return { stages, nodes, links };
}

const reversed = (board: PlaceInput): PlaceInput => ({
  ...board,
  links: [...board.links].reverse(),
});
const card = (id: string, stage: string): PlaceNode => ({ id, stage, width: 320, room: 248 });

describe("placeBoard on today's 13 nodes", () => {
  const placed = placeBoard(BOARD_13);

<<<<<<< 2c983807
  // With the rooms measured on the built bodies (2026-12-25).
  it("puts each node where the rule puts it", () => {
    expect(placed.at).toEqual({
      situation: { x: 0, y: 896 },
      "business-core": { x: 416, y: 1104 },
      audience: { x: 416, y: 672 },
      "competitive-frame": { x: 416, y: 352 },
      positioning: { x: 832, y: 728 },
      "identity-frame": { x: 1248, y: 312 },
      architecture: { x: 1248, y: 1064 },
      name: { x: 1664, y: 920 },
      "core-idea": { x: 1664, y: 480 },
      "logo-type": { x: 2080, y: 984 },
      "logo-mark": { x: 2496, y: 832 },
      color: { x: 2080, y: 0 },
      typography: { x: 2080, y: 392 },
    });
  });

  it("puts each of the 20 where the rule puts it", () => {
    const at = placeBoard(BOARD_20).at;
    expect(Object.entries(at).map(([id, p]) => `${id} ${p.x} ${p.y}`)).toEqual([
      "situation 0 1136",
      "business-core 416 1344",
      "audience 416 912",
      "competitive-frame 416 592",
      "positioning 832 976",
      "identity-frame 1248 552",
      "architecture 1248 1312",
      "name 1664 1176",
      "core-idea 1664 664",
      "wording 2080 936",
      "mood-board 2496 792",
      "logo-type 2496 1248",
      "logo-mark 2912 680",
      "color 2496 376",
      "typography 2496 0",
      "in-use 3328 568",
      "book 3984 880",
      "book-brand 3984 1368",
      "book-logo 3984 1704",
      "book-colour 3984 2040",
    ]);
  });

=======
  it("puts each node where the tried rule put it", () => {
    expect(placed.at).toEqual({
      situation: { x: 0, y: 864 },
      "business-core": { x: 416, y: 1072 },
      audience: { x: 416, y: 648 },
      "competitive-frame": { x: 416, y: 328 },
      positioning: { x: 832, y: 696 },
      "identity-frame": { x: 1248, y: 312 },
      architecture: { x: 1248, y: 1016 },
      name: { x: 1664, y: 880 },
      "core-idea": { x: 1664, y: 464 },
      "logo-type": { x: 2080, y: 936 },
      "logo-mark": { x: 2496, y: 792 },
      color: { x: 2080, y: 0 },
      typography: { x: 2080, y: 368 },
    });
  });

>>>>>>> feature/ORV-369-canvas-chat
  it("says where each column stands and which linked cards are in it, top to bottom", () => {
    const column = (x: number, ...ids: string[]) => ({ x, width: 320, ids });
    expect(placed.columns).toEqual([
      column(0, "situation"),
      column(416, "competitive-frame", "audience", "business-core"),
      column(832, "positioning"),
      column(1248, "identity-frame", "architecture"),
      column(1664, "core-idea", "name"),
      column(2080, "color", "typography", "logo-type"),
      column(2496, "logo-mark"),
    ]);
  });

  it("has no link behind a card, no crossing and 72 between two cards", () => {
    expect(read(BOARD_13, placed)).toEqual({ ...clean, crossings: 0 });
    expect(placed.crossings).toBe(0);
  });

  it("gives every link a port, in the order the lines arrive", () => {
    expect(Object.values(placed.inputs).flat()).toHaveLength(BOARD_13.links.length);
    expect(placed.inputs.architecture).toEqual(["positioning", "situation"]);
    expect(placed.inputs.color).toEqual(["competitive-frame", "identity-frame"]);
    expect(placed.inputs["logo-mark"]).toEqual(["core-idea", "logo-type"]);
  });

  it("runs every passing link level where there is room", () => {
    const heights = Object.entries(placed.ways).map(([link, ways]) => [link, ways.map((w) => w.y)]);
    // A card of 240 in a column of 320 has a first stretch of its own, at its port's height.
    expect(Object.fromEntries(heights)).toEqual({
<<<<<<< 2c983807
      "situation>architecture": [1488, 1488],
      "positioning>name": [952],
      "architecture>name": [1096],
      "positioning>core-idea": [832],
      "architecture>logo-type": [1096, 1248],
      "core-idea>logo-mark": [864],
      "logo-type>logo-mark": [1016],
      "competitive-frame>color": [32, 32, 32],
      "identity-frame>color": [344],
      "identity-frame>typography": [376],
=======
      "situation>architecture": [1448, 1448],
      "positioning>name": [912],
      "architecture>name": [1048],
      "positioning>core-idea": [800],
      "architecture>logo-type": [1048, 1184],
      "core-idea>logo-mark": [824],
      "logo-type>logo-mark": [968],
      "competitive-frame>color": [32, 32, 32],
      "identity-frame>color": [176],
      "identity-frame>typography": [344],
>>>>>>> feature/ORV-369-canvas-chat
    });
  });

  it("lists the nodes in path order", () => {
    expect(Object.keys(placed.at)).toEqual(BOARD_13.nodes.map((n) => n.id));
  });
});

describe("placeBoard on the 20 nodes", () => {
  it("has no link behind a card, 72 between two cards and 5 crossings at most", () => {
    const placed = placeBoard(BOARD_20);
    const { crossings, ...faults } = read(BOARD_20, placed);
    expect(faults).toEqual(clean);
    expect(crossings).toBeLessThanOrEqual(5);
    expect(placed.crossings).toBeLessThanOrEqual(5);
    expect(Object.values(placed.inputs).flat()).toHaveLength(BOARD_20.links.length);
  });

  it("gives a level line that comes within 12 px of one of its ports that port's height", () => {
    const placed = placeBoard(BOARD_20);
    const off: string[] = [];
    for (const node of BOARD_20.nodes)
      placed.inputs[node.id]?.forEach((from, port) => {
        const source = must(BOARD_20.nodes.find((n) => n.id === from));
        const ports = [
          must(placed.at[node.id]).y + PORT_TOP + port * PORT_PITCH,
          must(placed.at[from]).y + PORT_TOP,
        ];
        // The stretch that leaves a narrow card stands at its port already.
        const passing = (placed.ways[`${from}>${node.id}`] ?? []).filter(
          (way) => way.x1 !== must(placed.at[from]).x + source.width,
        );
        const [y, ...others] = new Set(passing.map((way) => way.y));
        if (y === undefined || others.length > 0) return;
        const gaps = ports.map((p) => Math.abs(p - y));
        if (gaps.some((g) => g <= 12) && !gaps.includes(0)) off.push(`${from}>${node.id}`);
      });
    expect(off).toEqual([]);
  });
});

describe("placeBoard gives one answer", () => {
  it(
    "gives the same result twice, and with the links in another order",
    () => {
      for (const board of [BOARD_13, BOARD_20]) {
        const first = placeBoard(board);
        expect(placeBoard(board)).toEqual(first);
        expect(placeBoard(reversed(board))).toEqual(first);
      }
    },
    HEAVY_TIMEOUT,
  );

  it("keeps the grid of 8 with widths and rooms that are not on it", () => {
    const board: PlaceInput = {
      ...BOARD_13,
      nodes: BOARD_13.nodes.map((n, i) => ({ ...n, width: n.width + (i % 7), room: n.room + 3 })),
    };
    const { offGrid, near, behind } = read(board, placeBoard(board));
    expect({ offGrid, near, behind }).toEqual(clean);
  });
});

describe("placeBoard on 500 made-up boards of 5 to 25 nodes", () => {
  // In five parts, so that no one test runs near its time limit. Beside each, the crossings its
  // hundred boards keep in all: a weaker search keeps more.
  it.each([
    [1, 221],
    [101, 303],
    [201, 331],
    [301, 266],
    [401, 226],
  ])(
    "has no link behind a card and no two cards nearer than 72, from seed %i",
    (from, kept) => {
      const faulty: unknown[] = [];
      let most = 0;
      let crossings = 0;
      for (let seed = from; seed < from + 100; seed++) {
        const board = madeUpBoard(seed);
        const placed = placeBoard(board);
        const { behind, near, offGrid } = read(board, placed);
        if (behind.length + near.length + offGrid.length > 0)
          faulty.push({ seed, behind, near, offGrid });
        most = Math.max(most, placed.work.comparisons);
        crossings += placed.crossings;
      }
      expect(faulty).toEqual([]);
      expect(crossings).toBeLessThanOrEqual(kept);
      // The heaviest of the 500 takes 15.4 million, so the ceiling cuts none of them off.
      expect(most).toBeLessThan(MOST_COMPARISONS - 1_000_000);
    },
    HEAVY_TIMEOUT,
  );
});

describe("placeBoard on small and odd boards", () => {
  it("answers an empty board with an empty answer", () => {
    expect(placeBoard({ stages: ["a"], nodes: [], links: [] })).toEqual({
      at: {},
      inputs: {},
      ways: {},
      columns: [],
      crossings: 0,
      work: { comparisons: 0, settles: 0 },
    });
  });

  it("places a single node", () => {
    const placed = placeBoard({ stages: ["a"], nodes: [card("one", "a")], links: [] });
    expect(placed.at).toEqual({ one: { x: 0, y: 0 } });
  });

  it("places a stage with one node in its own column", () => {
    const placed = placeBoard({
      stages: ["a", "b", "c"],
      nodes: [card("one", "a"), card("two", "b"), card("three", "c")],
      links: [["one", "two"]],
    });
    expect(placed.at.three?.x).toBe(2 * (320 + LANE));
  });

  it("stands a node with no link under the cards and the passing line of its stage", () => {
    const board: PlaceInput = {
      stages: ["a", "b", "c"],
      nodes: [card("a", "a"), card("b", "b"), card("lonely", "b"), card("d", "c")],
      links: [
        ["a", "b"],
        ["a", "d"],
        ["b", "d"],
      ],
    };
    const placed = placeBoard(board);
    const passing = must(placed.ways["a>d"]?.[0]).y;
    const [lonely, linked] = [must(placed.at.lonely), must(placed.at.b)];
    expect(lonely.x).toBe(linked.x);
    expect(lonely.y).toBeGreaterThanOrEqual(linked.y + 248 + GAP);
    expect(lonely.y).toBeGreaterThanOrEqual(passing + GAP);
    expect(read(board, placed)).toEqual({ ...clean, crossings: 0 });
  });

  it("stands a node with no link under a line that passes its empty column", () => {
    const board: PlaceInput = {
      stages: ["a", "b", "c"],
      nodes: [card("lonely", "b"), card("a", "a"), card("c", "c")],
      links: [["a", "c"]],
    };
    const placed = placeBoard(board);
    const passing = must(placed.ways["a>c"]?.[0]).y;
    expect(must(placed.at.lonely).y).toBeGreaterThanOrEqual(passing + GAP);
    expect(read(board, placed)).toEqual({ ...clean, crossings: 0 });
    // Path order, not the order the rule placed them in.
    expect(Object.keys(placed.at)).toEqual(["lonely", "a", "c"]);
  });

  it("stands many nodes with no link in rows as wide as the column", () => {
    const narrow = (id: string): PlaceNode => ({ id, stage: "a", width: 240, room: 248 });
    const placed = placeBoard({
      stages: ["a"],
      nodes: [{ ...card("wide", "a"), width: 560 }, narrow("p"), narrow("q"), narrow("r")],
      links: [],
    });
    expect(placed.at).toEqual({
      wide: { x: 0, y: 0 },
      p: { x: 0, y: 320 },
      q: { x: 312, y: 320 },
      r: { x: 0, y: 640 },
    });
  });

  it("places a node whose stage is not listed after the listed ones", () => {
    const placed = placeBoard({
      stages: ["a"],
      nodes: [card("late", "z"), card("one", "a")],
      links: [],
    });
    expect(must(placed.at.late).x).toBeGreaterThan(must(placed.at.one).x);
  });

  it("drops a link to itself, to no node, a second copy and one that closes a circle", () => {
    const nodes = [card("one", "a"), card("two", "a"), card("three", "a")];
    const links: [string, string][] = [
      ["one", "one"],
      ["one", "none"],
      ["none", "one"],
      ["one", "two"],
      ["one", "two"],
      ["two", "three"],
      ["three", "one"],
    ];
    for (const given of [links, [...links].reverse()]) {
      const placed = placeBoard({ stages: ["a"], nodes, links: given });
      expect(placed.inputs).toEqual({ one: [], two: ["one"], three: ["two"] });
    }
  });
});

/** Nodes in one stage, linked from each earlier one to each later one that `linked` picks. */
function packed(count: number, linked: (from: number, to: number) => boolean): PlaceInput {
  // A room that holds 24 ports, so lines that arrive at one card do not run into the next one's.
  const nodes = Array.from({ length: count }, (_, i) => ({ ...card(`n${i}`, "a"), room: 640 }));
  const links = nodes.flatMap((to, t) =>
    nodes.slice(0, t).flatMap((from, f) => (linked(f, t) ? [[from.id, to.id] as const] : [])),
  );
  return { stages: ["a"], nodes, links };
}

describe("placeBoard holds its ceiling whatever the links are", () => {
  it.each([
    [
      "a path of 25 whose first node feeds all and whose last takes all",
      packed(25, (f, t) => t - f === 1 || f === 0 || t === 24),
      69,
      28,
    ],
    // The ceiling falls while the order is being bettered.
<<<<<<< 2c983807
    // An earlier start was better than the one in hand when the ceiling falls: it stands.
    ["10 nodes with every pair linked", packed(10, () => true), 45, 62],
=======
>>>>>>> feature/ORV-369-canvas-chat
    ["13 nodes with every pair linked", packed(13, () => true), 78, 395],
    // The ceiling falls while the long links are laid for the first time.
    ["25 nodes with every pair linked", packed(25, () => true), 300, 14_674],
    // No link passes a column, so the sift alone has to stop at the ceiling.
    ["12 nodes that each feed the same 13", packed(25, (f, t) => f < 12 && t >= 12), 156, 5148],
  ])(
    "places %s, without a fault",
    (_, board, links, kept) => {
      const placed = placeBoard(board);
<<<<<<< 2c983807
      expect(placed.work.comparisons).toBeLessThanOrEqual(17_000_000);
      expect(MOST_COMPARISONS).toBe(17_000_000);
=======
      expect(placed.work.comparisons).toBeLessThanOrEqual(MOST_COMPARISONS);
>>>>>>> feature/ORV-369-canvas-chat
      expect(Object.values(placed.inputs).flat()).toHaveLength(links);
      expect(placed.columns.flatMap((c) => c.ids)).toHaveLength(board.nodes.length);
      const { crossings, ...faults } = read(board, placed);
      expect(faults).toEqual(clean);
      expect(placed.crossings).toBe(crossings);
      // The best order found before the ceiling stands, not only any order.
      expect(crossings).toBeLessThanOrEqual(kept);
      expect(placeBoard(reversed(board))).toEqual(placed);
    },
    HEAVY_TIMEOUT,
  );
});

describe("placeBoard's work is bounded", () => {
  // Counted by the rule, so the bound holds on any machine. About a tenth over what it takes today.
  it.each([
    ["13", BOARD_13, 15_000],
    ["20", BOARD_20, 1_150_000],
  ])("compares no more pairs than it needs on the %s nodes", (_, board, bound) => {
    const { work, columns } = placeBoard(board);
    expect(work.comparisons).toBeLessThanOrEqual(bound);
    // 6 rounds one side at a time and 12 from both, each over every column twice.
    expect(work.settles).toBe(36 * columns.length);
  });
});
