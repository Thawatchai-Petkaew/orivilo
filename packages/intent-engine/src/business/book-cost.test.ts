import { describe, expect, it, vi } from "vitest";
import { bookPagesOf } from "./book-pages";
import { TEA } from "./brand-book-fixtures";
import { toBusinessView, type BusinessView } from "./view";

const cuts = vi.hoisted(() => [] as string[]);
vi.mock("./thai-phrases", async (load) => {
  const real = await load<typeof import("./thai-phrases")>();
  return {
    ...real,
    bookPhrasesOf: (...[text, named]: Parameters<typeof real.bookPhrasesOf>) => {
      cuts.push(JSON.stringify([text, named ?? []]));
      return real.bookPhrasesOf(text, named);
    },
  };
});

// ORV-361-SEC-1: the board and the long page make the record on the server, on every open, in one
// unbroken block. Its cost follows the text, so a project with every text at its limit has a bound.

const filled = (unit: string, length: number) => unit.repeat(length).slice(0, length).trim();

/** Every text the person or a model writes, at the longest the forms take. */
function atLimit(unit: string, name: string): BusinessView {
  const view = structuredClone(toBusinessView(TEA)) as BusinessView;
  const long = filled(unit, 2000);
  for (const node of view.nodes) {
    for (const field of node.fields) if (field.answer) field.answer.text = long;
  }
  const statement = view.positioning.statement;
  if (statement) statement.text = filled(unit, 300);
  for (const node of view.foundation) {
    const held = node as unknown as Record<string, unknown>;
    if ("person" in held) held.person = held.never = long;
    if ("remember" in held) held.remember = long;
    if (node.id === "core-idea" && node.statement) node.statement.text = filled(unit, 300);
    if (node.id === "name") node.name = name;
  }
  return view;
}

/** Stated: under 1 s of processor time on the slowest of the two, on CI too (100 ms on a Mac). */
const LIMIT_MS = 1000;

function costOf(view: BusinessView): number {
  const start = process.cpuUsage();
  bookPagesOf(view);
  const spent = process.cpuUsage(start);
  return (spent.user + spent.system) / 1000;
}

describe("the cost of one read of the record", () => {
  it.each([
    ["plain Thai at the limit", "ชาใบเต็มจากไร่เดียวบนดอย ส่งถึงออฟฟิศในกรุงเทพฯ ", "ชาหมอกเช้า"],
    ["a text made to be slow", "ก1 ", "ก"],
  ])("stays within the stated time: %s", (_, unit, name) => {
    const view = atLimit(unit, name);
    const fields = view.nodes.flatMap((n) => n.fields);
    const long = fields.filter((f) => (f.answer?.text.length ?? 0) > 1900);
    expect(long.length).toBeGreaterThan(4);
    costOf(view);
    const cost = Math.min(costOf(view), costOf(view), costOf(view));
    console.log(`book record: ${cost.toFixed(0)} ms`);
    expect(cost).toBeLessThan(LIMIT_MS);
  });
});

describe("the Thai texts of one read", () => {
  it("cuts each into phrases once, however many steps and pages ask", () => {
    const view = atLimit("ชาใบเต็มจากไร่เดียวบนดอย ", "ชาหมอกเช้า");
    cuts.length = 0;
    bookPagesOf(view);
    expect(cuts.length).toBeGreaterThan(3);
    expect(cuts.length).toBe(new Set(cuts).size);
    const first = cuts.length;
    bookPagesOf(view);
    expect(cuts.length).toBe(2 * first);
  });
});
