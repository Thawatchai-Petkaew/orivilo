import { describe, expect, it } from "vitest";
import { bookRingOf } from "./book-ring";

// ORV-361 design section 7, page 6, with the ring of the mock: the tea brand and its four others.
const TEA = [
  { name: "ชาดอยนอก", hex: "#3F7D4E" },
  { name: "ใบอ่อน", hex: "#6FA84B" },
  { name: "ชานมลุงเอก", hex: "#C98A4B" },
  { name: "คาเฟ่มุมตึก", hex: "#3B2A20" },
];
const ring = bookRingOf("หมอกเช้า", "#5A7D61", TEA);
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
    expect([distance(start), distance(end)]).toEqual([70, 98]);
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
    expect(ring.families.map(distance)).toEqual(Array<number>(10).fill(150));
    const middle = [357.5, 27.5, 55, 80, 122.5, 167.5, 195, 222.5, 265, 317.5];
    ring.families.forEach((f, i) =>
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
