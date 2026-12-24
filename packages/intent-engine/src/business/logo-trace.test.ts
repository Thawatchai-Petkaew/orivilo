import { describe, expect, it } from "vitest";
import { contoursOf, fitContour, pathOf, type Segment } from "./logo-trace";

/** Coverage of a disc, one pixel soft: what the ink field of a clean edge looks like. */
function field(size: number, inside: (x: number, y: number) => number): Float32Array {
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      out[y * size + x] = Math.max(0, Math.min(1, 0.5 - inside(x + 0.5, y + 0.5)));
    }
  }
  return out;
}

describe("contoursOf", () => {
  it("traces between the pixels with sub-pixel places", () => {
    const [contour, ...rest] =
      contoursOf(
        field(40, (x, y) => Math.hypot(x - 20.3, y - 19.6) - 10),
        40,
        40,
        1000,
      ) ?? [];
    expect(rest).toEqual([]);
    for (const [x, y] of contour?.points ?? []) {
      expect(Math.abs(Math.hypot(x - 20.3, y - 19.6) - 10)).toBeLessThan(0.2);
    }
  });

  it("keeps a hole as its own loop, wound the other way", () => {
    const contours =
      contoursOf(
        field(40, (x, y) => Math.abs(Math.hypot(x - 20, y - 20) - 12) - 3),
        40,
        40,
        1000,
      ) ?? [];
    const areas = contours.map(({ points }) =>
      points.reduce((sum, [x, y], i) => {
        const [nx, ny] = points[(i + 1) % points.length] ?? [x, y];
        return sum + x * ny - nx * y;
      }, 0),
    );
    expect(areas).toHaveLength(2);
    expect(Math.sign(areas[0] ?? 0)).toBe(-Math.sign(areas[1] ?? 0));
  });

  it("closes a shape that reaches the picture's side", () => {
    const contours = contoursOf(new Float32Array(16).fill(1), 4, 4, 1000);
    expect(contours).toHaveLength(1);
    expect(contours?.[0]?.points.length).toBeGreaterThan(8);
  });

  it("gives null past the bound of points", () => {
    const disc = field(40, (x, y) => Math.hypot(x - 20, y - 20) - 10);
    expect(contoursOf(disc, 40, 40, 20)).toBeNull();
  });
});

describe("fitContour and pathOf", () => {
  const fit = (size: number, shape: (x: number, y: number) => number) =>
    fitContour(contoursOf(field(size, shape), size, size, 100_000)?.[0]?.points ?? []);

  it("keeps the four corners of a square and its straight sides", () => {
    const fitted = fit(80, (x, y) => Math.max(Math.abs(x - 40), Math.abs(y - 40)) - 25);
    expect(fitted.segments.map((s) => s.type)).toEqual(["L", "L", "L", "L"]);
    for (const { to } of fitted.segments) {
      expect(Math.abs(Math.abs(to[0] - 40) - 25)).toBeLessThan(0.1);
      expect(Math.abs(Math.abs(to[1] - 40) - 25)).toBeLessThan(0.1);
    }
  });

  it("finds no corner on a dot of 4 px", () => {
    const { segments } = fit(20, (x, y) => Math.hypot(x - 10.2, y - 9.9) - 4);
    expect(segments.map((s) => s.type)).toEqual(segments.map(() => "C"));
  });

  it("draws a circle as a few curves that meet without a kink", () => {
    const { segments, start } = fit(240, (x, y) => Math.hypot(x - 120, y - 120) - 100);
    expect(segments.length).toBeLessThanOrEqual(12);
    expect(segments.every((s) => s.type === "C")).toBe(true);
    let from = start;
    const ends = segments.map((s) => {
      const c = s as Extract<Segment, { type: "C" }>;
      const out = [c.c1[0] - from[0], c.c1[1] - from[1]] as const;
      from = c.to;
      return { out, in: [c.to[0] - c.c2[0], c.to[1] - c.c2[1]] as const };
    });
    ends.forEach((end, i) => {
      const next = ends[(i + 1) % ends.length]?.out ?? end.out;
      const turn = Math.atan2(
        end.in[0] * next[1] - end.in[1] * next[0],
        end.in[0] * next[0] + end.in[1] * next[1],
      );
      expect(Math.abs((turn * 180) / Math.PI)).toBeLessThan(6);
    });
  });

  it("writes M, L, C and Z with two decimals at most", () => {
    const fitted = fit(80, (x, y) => Math.hypot(x - 40, y - 40) - 25);
    const path = pathOf(fitted, ([x, y]) => [x * 1e-9, y * 3.14159]);
    expect(path).toMatch(/^M-?\d+(\.\d{1,2})? -?\d+(\.\d{1,2})?/);
    expect(path).toMatch(/^[MLCZ0-9 .-]+$/);
    expect(path.endsWith("Z")).toBe(true);
  });
});
