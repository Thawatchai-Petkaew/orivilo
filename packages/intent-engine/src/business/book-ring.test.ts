import { describe, expect, it } from "vitest";
import { bookWidthOf } from "./book-fit";
import { BOOK_RING_BOX, type BookRing, bookRingOf } from "./book-ring";

// ORV-361 design section 7, page 6, with the ring of the mock: the tea brand and its four others.
const TEA = [
  { name: "ชาดอยนอก", hex: "#3F7D4E" },
  { name: "ใบอ่อน", hex: "#6FA84B" },
  { name: "ชานมลุงเอก", hex: "#C98A4B" },
  { name: "คาเฟ่มุมตึก", hex: "#3B2A20" },
];
const ring = bookRingOf("หมอกเช้า", "#5A7D61", TEA);
function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("the value is missing");
  return value;
}
/** The degrees of a point from the top of the ring, clockwise. */
const degrees = ({ x, y }: { x: number; y: number }) =>
  (Math.round((Math.atan2(x - 250, 277 - y) * 180) / Math.PI) + 360) % 360;
const distance = ({ x, y }: { x: number; y: number }) => Math.round(Math.hypot(x - 250, y - 277));

describe("the ring of the market", () => {
  it("puts each other brand on the ring at its hue, its name outside", () => {
    // The dark brown has no hue worth naming, so three stand on the ring and it under it.
    expect(ring.dots.map(distance)).toEqual([190, 190, 190]);
    expect(ring.dots.map(degrees)).toEqual([...ring.dots.map(degrees)].sort((a, b) => a - b));
    expect(ring.labels.map(distance)).toEqual([224, 224, 224]);
    expect(ring.labels.flatMap((l) => l.names)).toContain("ชาดอยนอก");
    expect(ring.greys.map((g) => g.name)).toEqual(["คาเฟ่มุมตึก"]);
  });

  it("stands the brand in the middle with a hand to its place", () => {
    expect(ring.own).toMatchObject({ x: 250, y: 277, radius: 66, hex: "#5A7D61" });
    const { start, end } = ring.own.hand ?? { start: ring.own, end: ring.own };
    expect([distance(start), distance(end)]).toEqual([70, 84]);
    expect(degrees(end)).toBe(132);
    expect(ring.own.short).toBe("หมอกเช้า");
    expect(bookRingOf("A brand with a long name", "#5A7D61", TEA).own.short).toBeNull();
    // Letters, not code units: eleven stand in the dot, twelve do not.
    expect(bookRingOf("ที่".repeat(11), "#5A7D61", TEA).own.short).not.toBeNull();
    expect(bookRingOf("ที่".repeat(12), "#5A7D61", TEA).own.short).toBeNull();
    expect(bookRingOf("A", "#111111", TEA).own.hand).toBeNull();
  });

  it("names every family in the middle of its band, inside the ring", () => {
    expect(ring.families).toHaveLength(10);
    const at = (family: string) => must(ring.families.find((f) => f.family === family));
    // "เขียวมะนาว" stands further out, and the two names at the foot each to their side.
    expect(distance(at("lime"))).toBe(160);
    expect(at("teal").x).toBeCloseTo(250 + 150 * Math.sin((167.5 * Math.PI) / 180) + 4, 1);
    expect(at("cyan").x).toBeCloseTo(250 + 150 * Math.sin((195 * Math.PI) / 180) - 4, 1);
    const plain = ring.families.filter((f) => !["lime", "teal", "cyan"].includes(f.family));
    expect(plain.map(distance)).toEqual(Array<number>(7).fill(150));
    const middle = [357.5, 27.5, 55, 80, 122.5, 167.5, 195, 222.5, 265, 317.5];
    ring.families.forEach(
      (f, i) =>
        ["teal", "cyan"].includes(f.family) ||
        expect(Math.abs(degrees(f) - (middle[i] ?? 0)), f.family).toBeLessThanOrEqual(0.5),
    );
  });

  it("lights the band of a family two or more use, and counts who shares ours", () => {
    expect(ring.bands.map((b) => b.family)).toEqual(["green"]);
    expect(ring.bands[0]?.radius).toBe(190);
    const [band = ring.bands[0]] = ring.bands;
    expect(band && [degrees(band.start), degrees(band.end)]).toEqual([95, 150]);
    expect(ring.uses.many).toEqual(["green"]);
    expect(ring.uses.one).toEqual(["orange", "ink"]);
    expect(ring.uses.none).toContain("red");
    expect(ring.uses.none).not.toContain("paper");
    expect(ring.share).toEqual({ n: 2, count: 4 });
    expect(ring.thin).toBe(false);
    expect(bookRingOf("A", "#5A7D61", TEA.slice(0, 2)).thin).toBe(true);
    expect(bookRingOf("A", "#5A7D61", TEA.slice(0, 3)).thin).toBe(false);
  });

  it("puts near-black and near-white brands in a row under the ring", () => {
    const greys = bookRingOf("A", "#5A7D61", [
      { name: "Ink", hex: "#111111" },
      { name: "Paper", hex: "#EEEEEE" },
    ]).greys;
    expect(greys.map((g) => [g.name, g.y])).toEqual([
      ["Ink", 524],
      ["Paper", 524],
    ]);
    const [left = { x: 0, textX: 0 }, right = { x: 0 }] = greys;
    expect(left.x).toBeLessThan(right.x);
    expect(left.textX - left.x).toBe(18);
  });

  it("gives dots nearer than 8 degrees one label, also over the top of the ring", () => {
    const names = (lineup: Array<{ name: string; hex: string }>) =>
      bookRingOf("A", "#5A7D61", lineup).labels.map((l) => [...l.names].sort());
    // Hues 0 and 7, then 0 and 9 degrees.
    expect(
      names([
        { name: "a", hex: "#FF0000" },
        { name: "b", hex: "#FF1E00" },
      ]),
    ).toEqual([["a", "b"]]);
    expect(
      names([
        { name: "a", hex: "#FF0000" },
        { name: "b", hex: "#FF2600" },
      ]),
    ).toHaveLength(2);
    // Hues 356 and 0.
    expect(
      names([
        { name: "a", hex: "#FF0000" },
        { name: "b", hex: "#FF0011" },
      ]),
    ).toEqual([["a", "b"]]);
  });

  it("shortens a name over 16 letters on the ring and keeps it whole in the list", () => {
    const long = "ร้านชานมไข่มุกหน้าตลาดเก่า";
    const found = bookRingOf("A", "#5A7D61", [{ name: long, hex: "#C98A4B" }]);
    const [shown = ""] = found.labels[0]?.names ?? [];
    expect(shown.endsWith("…")).toBe(true);
    expect([...new Intl.Segmenter("th").segment(shown)].length).toBeLessThanOrEqual(16);
    expect(found.list).toEqual([{ name: long, hex: "#C98A4B", family: "orange" }]);
    const sixteen = "abcdefghijklmnop";
    expect(
      bookRingOf("A", "#5A7D61", [{ name: sixteen, hex: "#C98A4B" }]).labels[0]?.names,
    ).toEqual([sixteen]);
  });
});

/** A colour of a hue in degrees, clear enough to stand on the ring. */
const hueHex = (hue: number) => {
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const v = 0.5 - 0.35 * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
};
type Box = { id: string; left: number; right: number; top: number; bottom: number };
const boxOf = (id: string, x: number, y: number, width: number, anchor: string): Box => {
  const left = anchor === "start" ? x : anchor === "end" ? x - width : x - width / 2;
  return { id, left, right: left + width, top: y - 8, bottom: y + 8 };
};
const width = (text: string) => bookWidthOf(text, "reading") * 14.4;
/** The words of "and {n} more" at their widest. */
const moreWidth = (n: number) => width(`และอีก ${n}`);
function boxesOf(found: BookRing) {
  const labels = found.labels.map((label, i) => {
    const lines = [
      ...label.names.map((n) => width(n)),
      ...(label.more > 0 ? [moreWidth(label.more)] : []),
    ];
    const at = boxOf(`label ${i}`, label.x, label.y, Math.max(...lines), label.anchor);
    return { ...at, bottom: at.bottom + (lines.length - 1) * label.line };
  });
  const greys = [
    ...found.greys.map((g, i) => ({
      ...boxOf(`grey ${i}`, g.x - 8, g.y, g.textX - g.x + 8 + width(g.name), "start"),
    })),
    ...(found.greysMore === null
      ? []
      : [
          boxOf(
            "greys more",
            found.greysMore.x,
            found.greysMore.y,
            moreWidth(found.greysMore.n),
            "start",
          ),
        ]),
  ];
  // A family's word in either language is under 100 units wide.
  const families = found.families.map((f) => boxOf(f.family, f.x, f.y, 100, f.anchor));
  return { labels, greys, families };
}
const meets = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const long = (i: number) =>
  i % 2 === 0 ? `ร้านชานมไข่มุกหน้าตลาดเก่า ${i}` : `Wonderful Warehouse Company ${i}`;
const lineupOf = (hexes: string[]) => hexes.map((hex, i) => ({ name: long(i), hex }));
const CROWDS: Array<[string, Array<{ name: string; hex: string }>]> = [
  [
    "five hues of four",
    lineupOf(Array.from({ length: 20 }, (_, i) => hueHex((i % 5) * 72 + (i % 4)))),
  ],
  ["one hue", lineupOf(Array.from({ length: 20 }, () => "#C98A4B"))],
  ["spread", lineupOf(Array.from({ length: 20 }, (_, i) => hueHex(i * 18)))],
  [
    "spread with eight greys",
    lineupOf([
      ...Array.from({ length: 12 }, (_, i) => hueHex(i * 30)),
      ...Array.from({ length: 8 }, () => "#111111"),
    ]),
  ],
  [
    "over the bottom, with greys",
    lineupOf([
      hueHex(178),
      hueHex(180),
      hueHex(181),
      hueHex(200),
      hueHex(160),
      "#111111",
      "#EEEEEE",
      "#222222",
    ]),
  ],
  ["over the top", lineupOf(Array.from({ length: 20 }, (_, i) => hueHex((350 + i) % 360)))],
];

describe("the ring with many brands", () => {
  it("gives the name of a near-black brand 108 units", () => {
    const found = bookRingOf("A", "#5A7D61", [{ name: "W".repeat(16), hex: "#111111" }]);
    const shown = found.greys[0]?.name ?? "";
    expect(width(shown)).toBeLessThanOrEqual(108);
    // One letter more would not fit, so no less than 108 is given.
    expect(width(`${"W".repeat(shown.length)}…`)).toBeGreaterThan(108);
  });

  it("names two at most in one label and counts the rest", () => {
    const found = bookRingOf("A", "#5A7D61", CROWDS[1]?.[1] ?? []);
    expect(found.labels).toHaveLength(1);
    expect(found.labels[0]?.names).toHaveLength(2);
    expect(found.labels[0]?.more).toBe(18);
    expect(found.list).toHaveLength(20);
    const two = bookRingOf("A", "#5A7D61", lineupOf(["#C98A4B", "#C98A4B"]));
    expect(two.labels[0]?.more).toBe(0);
  });

  it.each(CROWDS)("keeps every label clear: %s", (_, lineup) => {
    const found = bookRingOf("A", "#5A7D61", lineup);
    const counted =
      found.labels.reduce((n, l) => n + l.names.length + l.more, 0) +
      found.greys.length +
      (found.greysMore?.n ?? 0);
    expect(counted).toBe(lineup.length);
    expect(found.greys.length).toBeLessThanOrEqual(3);
    const { labels, greys, families } = boxesOf(found);
    const all = [...labels, ...greys];
    for (const [i, a] of all.entries()) {
      expect(a.left, a.id).toBeGreaterThanOrEqual(BOOK_RING_BOX.x);
      expect(a.right, a.id).toBeLessThanOrEqual(BOOK_RING_BOX.x + BOOK_RING_BOX.width);
      expect(a.top, a.id).toBeGreaterThanOrEqual(BOOK_RING_BOX.y);
      expect(a.bottom, a.id).toBeLessThanOrEqual(BOOK_RING_BOX.y + BOOK_RING_BOX.height);
      for (const b of [...all.slice(i + 1), ...families]) {
        expect(meets(a, b), `${a.id} on ${b.id}`).toBe(false);
      }
    }
  });
});
