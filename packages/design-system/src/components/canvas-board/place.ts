/**
 * The one rule that lays the board out (ORV-387, `docs/specs/ORV-387/tech.md`). Pure: no DOM, no
 * clock, no random source and no measuring, so the same board gives the same places on every machine.
 *
 * A node stands in the column after its last source, and a stage after the stage before it. A link
 * that passes a column gets a place of its own in it, so no line runs behind a card. The order in the
 * columns is the one with the fewest crossings found, and each height is the nearest one to what the
 * node hangs on. The search for the order stops at `MOST_COMPARISONS`. Nothing calls it yet.
 */

export interface PlaceNode {
  id: string;
  stage: string;
  width: number;
  /** The most height the body ever takes: a place never depends on what the node holds. */
  room: number;
}

export interface PlaceInput {
  stages: readonly string[];
  /**
   * In path order. It settles every tie and the search starts from it, so a caller hands over path
   * order: another order never makes a fault, and can leave more crossings.
   */
  nodes: readonly PlaceNode[];
  /** `[from, to]`, in any order. */
  links: readonly (readonly [string, string])[];
}

/** A level stretch of a link: it crosses a column between two cards, or leaves a narrow card. */
export interface Way {
  x1: number;
  x2: number;
  y: number;
}

export interface Placed {
  /** Per node, in path order. */
  at: Record<string, { x: number; y: number }>;
  /** Per node with a link, its sources from the top port to the lowest. */
  inputs: Record<string, string[]>;
  /** Per link that has a level stretch, keyed `from>to`: the stretches from left to right. */
  ways: Record<string, Way[]>;
  /** From left to right. `ids` are the cards with a link, top to bottom: one with none is in no list. */
  columns: { x: number; width: number; ids: string[] }[];
  crossings: number;
  /** What the rule did to get here, so a test can hold it to a bound without a clock. */
  work: { comparisons: number; settles: number };
}

/** Every place is a multiple of this. Not the board's `GRID` of `arrange.ts`, which is 24. */
export const PLACE_STEP = 8;
/** Between two columns. */
export const LANE = 96;
/**
 * The least between two cards, and between a passing line and the card under it. A level line that
 * takes a port's height moves a step, so a card can stand 64 under a line.
 */
export const GAP = 72;
<<<<<<< 2c983807
/**
 * Between a card, or a passing line, and the passing line under it. After that same step it is 16
 * under a card, and two passing lines that both take a port's height can stand 8 apart.
 */
=======
/** Between a card, or a passing line, and the passing line under it: 16 after that same step. */
>>>>>>> feature/ORV-369-canvas-chat
export const LINE_GAP = 24;
/** The first port under the card's top. */
export const PORT_TOP = 32;
export const PORT_PITCH = 24;
/** How much harder a long line pulls itself straight than a card pulls it. */
const STRAIGHT = 8;
/** A level line this near to a port of its link takes the port's height. */
const NEAR = 12;
const SIFT_ROUNDS = 8;
/**
<<<<<<< 2c983807
 * The most pairs of line pieces the search for the order compares, whatever the links are, on a board of up to
 * 63 nodes (from 64 with every pair linked, the one count kept back is over it by itself). It counts
=======
 * The most pairs of line pieces the search for the order compares, whatever the links are. It counts
>>>>>>> feature/ORV-369-canvas-chat
 * work and no time: about 0.3 s on the machine it was tried on.
 */
export const MOST_COMPARISONS = 17_000_000;
/** Thrown inside the search when its next comparisons would pass the ceiling. */
const SPENT = Symbol("spent");
/** Rounds of heights from the sources and back from the targets, then from both. */
const ONE_SIDE_ROUNDS = 6;
const BOTH_SIDE_ROUNDS = 12;
const LEVEL_ROUNDS = 2;
/** The eight fixed starts of the order: which columns are turned round, and which long link is first. */
const STARTS = [false, true].flatMap((longestLast) =>
  [
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ].map((turned) => ({ turned, longestLast })),
);

type Link = readonly [string, string];
/** One thing in a column: a card, or the point where a long link passes it (`node` is null). */
interface Item {
  id: number;
  node: PlaceNode | null;
  col: number;
  y: number;
}
type Work = Placed["work"];

/** A value the rule itself has put there. */
function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("placeBoard: a value is missing");
  return value;
}

const onGrid = (v: number) => Math.ceil(v / PLACE_STEP) * PLACE_STEP;

/**
 * The links the rule can lay: both ends on the board, each pair once, none that closes a circle (a
 * link that runs against path order gives way first). They come out sorted by the path order of the
 * target, then of the source, so the order they are given in changes nothing. That order also settles
 * which of two long links of one length is laid first.
 */
function usableLinks(nodes: readonly PlaceNode[], links: readonly Link[]): Link[] {
  const ranks = new Map(nodes.map((n, i) => [n.id, i]));
  const rank = (id: string) => must(ranks.get(id));
  const back = ([from, to]: Link) => Number(rank(from) > rank(to));
  const byEnds = (a: Link, b: Link) => rank(a[1]) - rank(b[1]) || rank(a[0]) - rank(b[0]);
  const next = new Map<string, Set<string>>();
  const reaches = (from: string, goal: string, seen = new Set<string>()): boolean => {
    if (from === goal) return true;
    if (seen.has(from)) return false;
    seen.add(from);
    return [...(next.get(from) ?? [])].some((to) => reaches(to, goal, seen));
  };
  return links
    .filter(([from, to]) => ranks.has(from) && ranks.has(to))
    .sort((a, b) => back(a) - back(b) || byEnds(a, b))
    .filter(([from, to]) => {
      if (next.get(from)?.has(to) || reaches(to, from)) return false;
      next.set(from, (next.get(from) ?? new Set()).add(to));
      return true;
    })
    .sort(byEnds);
}

/** A node stands after its last source, and a stage starts after the last column of the one before. */
function columnsOfNodes({ stages, nodes }: PlaceInput, links: readonly Link[]) {
  const linked = new Set(links.flat());
  const col = new Map<string, number>();
  /** Per stage that has a node, its last column. */
  const lastOf = new Map<string, number>();
  let first = 0;
  // A stage a node names but the list does not comes after the listed ones.
  for (const stage of new Set([...stages, ...nodes.map((n) => n.stage)])) {
    const mine = nodes.filter((n) => n.stage === stage);
    if (mine.length === 0) continue;
    const colOf = (id: string): number => {
      const has = col.get(id);
      if (has !== undefined) return has;
      const after = links.filter(([, to]) => to === id).map(([from]) => colOf(from) + 1);
      const at = Math.max(first, ...after);
      col.set(id, at);
      return at;
    };
    const last = Math.max(first, ...mine.filter((n) => linked.has(n.id)).map((n) => colOf(n.id)));
    lastOf.set(stage, last);
    first = last + 1;
  }
  return { col, lastOf, count: first };
}

/** The cards that have a link, and one point for each column a link passes. */
function itemsOf(nodes: readonly PlaceNode[], links: readonly Link[], col: Map<string, number>) {
  const items: Item[] = [];
  const add = (node: PlaceNode | null, c: number) => {
    const item: Item = { id: items.length, node, col: c, y: 0 };
    items.push(item);
    return item;
  };
  const linked = new Set(links.flat());
  const cardOf = new Map(
    nodes.filter((n) => linked.has(n.id)).map((n) => [n.id, add(n, must(col.get(n.id)))]),
  );
  /** Per link, its passing points from left to right, and its whole way from card to card. */
  const laid = links.map(([from, to]) => {
    const source = must(cardOf.get(from));
    const target = must(cardOf.get(to));
    const chain: Item[] = [];
    for (let c = source.col + 1; c < target.col; c++) chain.push(add(null, c));
    return { from, to, source, target, chain, path: [source, ...chain, target] };
  });
  return { items, cardOf, laid };
}
type Laid = ReturnType<typeof itemsOf>["laid"][number];

/** The chains of the long links, the longest first. */
const longest = (laid: readonly Laid[]) =>
  laid
    .map((link) => link.chain)
    .filter((chain) => chain.length > 0)
    .sort((a, b) => b.length - a.length);

/**
 * The order of every column with the fewest crossings the eight starts find. The first best wins, and
 * a start with no crossing ends the search. So does the ceiling: then the best order so far stands.
 * Any order of the columns gives places without a fault.
 */
function orderColumns(items: readonly Item[], laid: readonly Laid[], count: number, work: Work) {
  /** Per column, the pieces of the links from it to the next one, as item ids. */
  const pieces: [number, number][][] = Array.from({ length: count }, () => []);
  const lefts: Item[][] = items.map(() => []);
  const rights: Item[][] = items.map(() => []);
  for (const { path } of laid)
    path.slice(1).forEach((b, i) => {
      const a = must(path[i]);
      must(pieces[a.col]).push([a.id, b.id]);
      must(rights[a.id]).push(b);
      must(lefts[b.id]).push(a);
    });

  /** The place of each item in its column. */
  const pos = new Float64Array(items.length);
  const where = (id: number) => must(pos[id]);
  const number = (column: readonly number[]) => column.forEach((id, i) => (pos[id] = i));
  /** Per column, the pairs of its pieces: what one count of its crossings compares. */
  const pairs = pieces.map((list) => (list.length * (list.length - 1)) / 2);
  // Kept back: one count of every column, for the order the ceiling cuts the search off in.
  let limit = MOST_COMPARISONS - pairs.reduce((sum, n) => sum + n, 0);
<<<<<<< 2c983807
  /** Takes comparisons before they are made, so the ceiling is not passed up to 63 nodes. */
=======
  /** Takes comparisons before they are made, so the ceiling is never passed. */
>>>>>>> feature/ORV-369-canvas-chat
  const spend = (n: number) => {
    if (work.comparisons + n > limit) throw SPENT;
    work.comparisons += n;
  };
  const between = (c: number) => {
    const list = pieces[c] ?? [];
    spend(pairs[c] ?? 0);
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const [left, right] = must(list[i]);
      const a = where(left);
      const b = where(right);
      for (let j = i + 1; j < list.length; j++) {
        const [other, far] = must(list[j]);
        if ((a - where(other)) * (b - where(far)) < 0) n++;
      }
    }
    return n;
  };
  const total = () => pieces.reduce((n, _, c) => n + between(c), 0);

  /** Every item tries every place of its column, and stays nearest to where it was on a tie. */
  const sift = (order: number[][]) => {
    for (let c = 0; c < count; c++)
      for (const id of [...must(order[c])]) {
        const was = must(order[c]).indexOf(id);
        const rest = must(order[c]).filter((k) => k !== id);
        let best = was;
        let least = Infinity;
        for (let at = 0; at <= rest.length; at++) {
          rest.forEach((k, i) => (pos[k] = i < at ? i : i + 1));
          pos[id] = at;
          const cost = between(c - 1) + between(c);
          if (cost < least || (cost === least && Math.abs(at - was) < Math.abs(best - was))) {
            least = cost;
            best = at;
          }
        }
        order[c] = [...rest.slice(0, best), id, ...rest.slice(best)];
        number(must(order[c]));
      }
  };

  /**
   * The cheapest way of one long link past everything else, column by column. The order changes only
   * when the whole way is found, so it stays complete when the ceiling cuts the search off.
   */
  const route = (order: number[][], chain: readonly Item[]) => {
    const own = new Set(chain.map((point) => point.id));
    const head = must(chain[0]);
    const c0 = head.col;
    const without = [...order];
    for (const point of chain) {
      without[point.col] = must(without[point.col]).filter((id) => id !== point.id);
      number(must(without[point.col]));
    }
    const source = where(must(must(lefts[head.id])[0]).id);
    const target = where(must(must(rights[must(chain.at(-1)).id])[0]).id);
    // A slot stands half a step before the item of its number, so no comparison ties.
    const cross = (c: number, p: number, q: number) => {
      let n = 0;
      spend(must(pieces[c]).length);
      for (const [a, b] of must(pieces[c])) {
        if (!own.has(a) && !own.has(b) && (where(a) - p) * (where(b) - q) < 0) n++;
      }
      return n;
    };
    type Step = { cost: number; bend: number; slots: number[]; at: number };
    const cheaper = (a: Step, b: Step) => a.cost - b.cost || a.bend - b.bend;
    const step = (from: Step, c: number, at: number, slots: number[]): Step => ({
      cost: from.cost + cross(c, from.at, at),
      bend: from.bend + Math.abs(at - from.at),
      slots,
      at,
    });
    let front: Step[] = [{ cost: 0, bend: 0, slots: [], at: source }];
    chain.forEach((_, k) => {
      front = Array.from({ length: must(without[c0 + k]).length + 1 }, (_, slot) =>
        front
          .map((f) => step(f, c0 + k - 1, slot - 0.5, [...f.slots, slot]))
          .reduce((best, s) => (cheaper(s, best) < 0 ? s : best)),
      );
    });
    const best = must(
      front.map((f) => step(f, c0 + chain.length - 1, target, f.slots)).sort(cheaper)[0],
    );
    chain.forEach((point, k) => {
      const column = must(without[c0 + k]);
      column.splice(must(best.slots[k]), 0, point.id);
      number(column);
      order[c0 + k] = column;
    });
  };

  const long = longest(laid);
  const inColumns = (some: readonly Item[]) =>
    Array.from({ length: count }, (_, c) => some.filter((i) => i.col === c).map((i) => i.id));
  const cards = inColumns(items.filter((i) => i.node));
  let order: number[][] = [];
  let crossings = Infinity;
  /** Takes a complete order when it has fewer crossings than the one held. */
  const offer = (now: readonly number[][], n: number) => {
    if (n >= crossings) return;
    crossings = n;
    order = now.map((c) => [...c]);
  };
  /** The order of the start in hand, from when every long link has its way in it. */
  let whole: number[][] | null = null;
  try {
    for (const { turned, longestLast } of STARTS) {
      whole = null;
      const now = cards.map((c, i) => (turned[i % 2] ? [...c].reverse() : [...c]));
      now.forEach(number);
      const first = longestLast ? [...long].reverse() : long;
      for (const chain of first) for (const point of chain) pos[point.id] = -1;
      for (const chain of first) route(now, chain);
      whole = now;
      let found = Infinity;
      for (let round = 0; round < SIFT_ROUNDS; round++) {
        sift(now);
        for (const chain of long) route(now, chain);
        const n = total();
        const fewer = n < found;
        found = n;
        if (!fewer) break;
      }
      offer(now, found);
      if (crossings === 0) break;
    }
  } catch (cut) {
    if (cut !== SPENT) throw cut;
    limit = Infinity;
    // With no start whole yet, the cards and the passing points stand as they were made.
    const last = whole ?? (order.length === 0 ? inColumns(items) : null);
    if (last) {
      last.forEach(number);
      offer(last, total());
    }
  }
  return {
    columns: order.map((c) => c.map((id) => must(items[id]))),
    lefts,
    rights,
    crossings,
  };
}

/** The least squares heights of a column that keep its order and distances (pool adjacent violators). */
function settle(
  want: readonly number[],
  weight: readonly number[],
  dist: readonly number[],
): number[] {
  const offset = [0];
  for (const d of dist) offset.push(must(offset.at(-1)) + d);
  const blocks: { sum: number; w: number; n: number }[] = [];
  want.forEach((v, i) => {
    const w = must(weight[i]);
    blocks.push({ sum: (v - must(offset[i])) * w, w, n: 1 });
    while (blocks.length > 1) {
      const b = must(blocks.at(-1));
      const a = must(blocks.at(-2));
      if (a.sum / a.w <= b.sum / b.w) break;
      blocks.splice(-2, 2, { sum: a.sum + b.sum, w: a.w + b.w, n: a.n + b.n });
    }
  });
  const out: number[] = [];
  for (const b of blocks)
    for (let k = 0; k < b.n; k++) out.push(b.sum / b.w + must(offset[out.length]));
  return out;
}

/** From the top of one item to the top of the next one down. */
const distance = (above: Item, below: Item) =>
  onGrid(above.node?.room ?? 0) + (below.node ? GAP : LINE_GAP);
/** The height a line meets an item at. */
const lineAt = (i: Item) => (i.node ? i.y + PORT_TOP : i.y);

/** Sets `y` of every item: near to what it hangs on, then long links level where there is room. */
function setHeights(
  columns: readonly Item[][],
  lefts: readonly Item[][],
  rights: readonly Item[][],
  laid: readonly Laid[],
  work: Work,
) {
  const under = (c: readonly Item[], i: number) => {
    const above = must(c[i - 1]);
    return above.y + distance(above, must(c[i]));
  };
  for (const c of columns) c.forEach((item, i) => (item.y = i === 0 ? 0 : under(c, i)));

  const lay = (hangsOn: (i: Item) => readonly Item[]) => (c: Item[]) => {
    if (c.length === 0) return;
    work.settles++;
    const want = c.map((item) => {
      const by = hangsOn(item);
      if (by.length === 0) return item.y;
      let sum = 0;
      let weight = 0;
      for (const other of by) {
        const pull = other.node || item.node ? 1 : STRAIGHT;
        sum += lineAt(other) * pull;
        weight += pull;
      }
      return sum / weight - (item.node ? PORT_TOP : 0);
    });
    const heights = settle(
      want,
      c.map((i) => Math.max(1, hangsOn(i).length)),
      c.slice(1).map((below, i) => distance(must(c[i]), below)),
    );
    c.forEach((item, i) => (item.y = must(heights[i])));
  };
  const fromLeft = (i: Item) => must(lefts[i.id]);
  const fromRight = (i: Item) => must(rights[i.id]);
  const fromBoth = (i: Item) => [...fromLeft(i), ...fromRight(i)];
  const backwards = [...columns].reverse();
  for (let round = 0; round < ONE_SIDE_ROUNDS; round++) {
    columns.forEach(lay(fromLeft));
    backwards.forEach(lay(fromRight));
  }
  for (let round = 0; round < BOTH_SIDE_ROUNDS; round++) {
    columns.forEach(lay(fromBoth));
    backwards.forEach(lay(fromBoth));
  }

  const long = longest(laid);
  for (let round = 0; round < LEVEL_ROUNDS; round++)
    for (const chain of long) {
      let lo = -Infinity;
      let hi = Infinity;
      for (const point of chain) {
        const c = must(columns[point.col]);
        const i = c.indexOf(point);
        const above = c[i - 1];
        const below = c[i + 1];
        if (above) lo = Math.max(lo, above.y + distance(above, point));
        if (below) hi = Math.min(hi, below.y - distance(point, below));
      }
      if (lo > hi) continue;
      const ends = [...fromLeft(must(chain[0])), ...fromRight(must(chain.at(-1)))].map(lineAt);
      const goal =
        ends.find((y) => y >= lo && y <= hi) ?? chain.reduce((s, p) => s + p.y, 0) / chain.length;
      for (const point of chain) point.y = Math.min(hi, Math.max(lo, goal));
    }
}

export function placeBoard(input: PlaceInput): Placed {
  const { nodes } = input;
  const links = usableLinks(nodes, input.links);
  const work: Work = { comparisons: 0, settles: 0 };
  const { col, lastOf, count } = columnsOfNodes(input, links);
  const { items, cardOf, laid } = itemsOf(nodes, links, col);
  const { columns, lefts, rights, crossings } = orderColumns(items, laid, count, work);
  setHeights(columns, lefts, rights, laid, work);

  // Out: columns a lane apart, heights on the grid with the highest item at 0.
  const top = items.reduce((min, i) => Math.min(min, i.y), Infinity);
  // The small step keeps two heights that lie a whole number of steps apart from rounding apart.
  const snap = (y: number) => Math.round((y - top) / PLACE_STEP + 1e-6) * PLACE_STEP;
  const looseOf = (stage: string) => nodes.filter((n) => n.stage === stage && !cardOf.has(n.id));
  const widths = columns.map((c) => Math.max(0, ...c.map((i) => onGrid(i.node?.width ?? 0))));
  for (const [stage, c] of lastOf)
    widths[c] = Math.max(must(widths[c]), ...looseOf(stage).map((n) => onGrid(n.width)));
  const xs: number[] = [];
  widths.reduce((x, w) => (xs.push(x), x + w + LANE), 0);

  const spot = new Map<string, { x: number; y: number }>();
  for (const [id, item] of cardOf) spot.set(id, { x: must(xs[item.col]), y: snap(item.y) });
  const spotOf = (id: string) => must(spot.get(id));

  const inputs: Placed["inputs"] = {};
  for (const [id, card] of cardOf)
    inputs[id] = laid
      .filter((link) => link.target === card)
      .map((link) => ({ from: link.from, y: lineAt(must(link.path.at(-2))) }))
      .sort((a, b) => a.y - b.y)
      .map((source) => source.from);

  const ways: Placed["ways"] = {};
  for (const { from, to, source, chain } of laid) {
    const own = spotOf(from);
    const right = own.x + must(source.node).width;
    const edge = own.x + must(widths[source.col]);
    const list: Way[] = [];
    // A card narrower than its column: the line runs level to the column's edge before it bends.
    if (right < edge) list.push({ x1: right, x2: edge, y: own.y + PORT_TOP });
    if (chain.length > 0) {
      const ys = chain.map((point) => snap(point.y));
      const level = must(ys[0]);
      const ports = [
        spotOf(to).y + PORT_TOP + must(inputs[to]).indexOf(from) * PORT_PITCH,
        own.y + PORT_TOP,
      ];
      const port = ys.every((y) => y === level)
        ? ports.find((y) => Math.abs(y - level) <= NEAR)
        : undefined;
      chain.forEach((point, k) => {
        const x = must(xs[point.col]);
        list.push({ x1: x, x2: x + must(widths[point.col]), y: port ?? must(ys[k]) });
      });
    }
    if (list.length > 0) ways[`${from}>${to}`] = list;
  }

  // A card with no link stands in rows under its stage's last column, as many side by side as fit,
  // below every card and every passing line of that column.
  for (const [stage, c] of lastOf) {
    const x0 = must(xs[c]);
    const width = must(widths[c]);
    const feet = [
      ...must(columns[c]).flatMap((i) => (i.node ? [snap(i.y) + onGrid(i.node.room) + GAP] : [])),
      ...Object.values(ways)
        .flat()
        .filter((way) => way.x1 < x0 + width && way.x2 > x0)
        .map((way) => way.y + GAP),
    ];
    let y = Math.max(0, ...feet);
    let x = 0;
    let tall = 0;
    for (const n of looseOf(stage)) {
      if (x > 0 && x + n.width > width) {
        y += tall + GAP;
        x = 0;
        tall = 0;
      }
      spot.set(n.id, { x: x0 + x, y });
      x += onGrid(n.width) + GAP;
      tall = Math.max(tall, onGrid(n.room));
    }
  }

  return {
    at: Object.fromEntries(nodes.map((n) => [n.id, spotOf(n.id)])),
    inputs,
    ways,
    columns: columns.map((c, i) => ({
      x: must(xs[i]),
      width: must(widths[i]),
      ids: c.flatMap((item) => (item.node ? [item.node.id] : [])),
    })),
    crossings,
    work,
  };
}
