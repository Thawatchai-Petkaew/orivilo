/**
 * The stage's composition on the sign-in screen (ORV-347 `signin-stage-1` clauses 1, 4, 6, 13 and
 * the design's B7 and B8; ORV-352 `wide-composition-1` and its design sections 4 to 6): which
 * pieces, edges and pictures each window holds, where the pieces sit, and that the layout is pure.
 * The per-width table is the design's, written here as literals, so the layout code and its
 * expectation cannot move together unseen.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { messagesFor } from "../i18n/messages/index";
import { STAGE_ZOOM, STAGE_ZOOM_COMPACT, stageLayout, stagePictures } from "./account-stage";
import { type StageLayout, stageGraph, STAGE_SAMPLES } from "./orivilo-canvas.data";

const en = messagesFor("en");
const sizes = [
  { w: 1440, h: 900 },
  { w: 1280, h: 800 },
  { w: 1024, h: 768 },
  { w: 360, h: 800 },
] as const;

/**
 * The design's per-width table (B7, round 8, and ORV-352 design section 4, candidate E): nodes,
 * edges, picture count and bytes. From 1024 the five pieces and four edges are drawn whole.
 */
const TABLE = [
  {
    size: sizes[0],
    nodes: ["l-logo", "c-pal", "u-board", "bb-logo", "bb-colour"],
    edges: ["e19", "e20", "e22", "e23"],
    pictures: 10,
    bytes: 48294,
  },
  {
    size: sizes[1],
    nodes: ["l-logo", "c-pal", "u-board", "bb-logo", "bb-colour"],
    edges: ["e19", "e20", "e22", "e23"],
    pictures: 10,
    bytes: 48294,
  },
  {
    size: sizes[2],
    nodes: ["l-logo", "c-pal", "u-board", "bb-logo", "bb-colour"],
    edges: ["e19", "e20", "e22", "e23"],
    pictures: 10,
    bytes: 48294,
  },
  { size: sizes[3], nodes: ["u-board"], edges: [], pictures: 4, bytes: 28558 },
] as const;

const FILE_BOUND = 16384;
const WIDTH_BOUND = 65536;
const ids = (layout: StageLayout) => layout.places.map((p) => p.id);
const screen = (layout: StageLayout, id: string) => {
  const place = layout.places.find((p) => p.id === id);
  if (!place) throw new Error(`no ${id}`);
  return { x: place.x * layout.view.zoom, y: place.y * layout.view.zoom };
};
const near = (a: number, b: number, why: string) =>
  expect(Math.abs(a - b), `${why}: ${a} against ${b}`).toBeLessThanOrEqual(0.1);

describe("the stage's piece, edge and picture lists per window (clause 1, B7)", () => {
  it.each(TABLE)("$size.w by $size.h", ({ size, nodes, edges, pictures, bytes }) => {
    const layout = stageLayout(size);
    expect(ids(layout)).toEqual(nodes);
    const graph = stageGraph(en, layout.places);
    expect(graph.nodes.map((n) => n.id)).toEqual(nodes);
    expect(graph.edges.map((e) => e.id).sort()).toEqual([...edges].sort());
    for (const edge of graph.edges) expect(edge.data?.flow, edge.id).toBe(true);
    const files = stagePictures(layout);
    expect(files).toHaveLength(pictures);
    expect(files.reduce((sum, f) => sum + f.bytes, 0)).toBe(bytes);
  });

  it("holds every window from 1024 to 2560 to the one table of five pieces", () => {
    expect(ids(stageLayout({ w: 1920, h: 1080 }))).toEqual(TABLE[0].nodes);
    expect(ids(stageLayout({ w: 2560, h: 1440 }))).toEqual(TABLE[0].nodes);
    expect(ids(stageLayout({ w: 1199, h: 768 }))).toEqual(TABLE[2].nodes);
    expect(ids(stageLayout({ w: 1100, h: 800 }))).toEqual(TABLE[0].nodes);
  });
});

/** Where a width's files break a bound of clause 4: one file over 16384 bytes (W3), or the sum over 65536 (W4). */
const breaches = (files: readonly { bytes: number }[]) => ({
  file: files.some((f) => f.bytes > FILE_BOUND),
  width: files.reduce((sum, f) => sum + f.bytes, 0) > WIDTH_BOUND,
});

describe("the pictures per window (clause 4, W3, W4, row 10)", () => {
  it.each(TABLE)(
    "$size.w by $size.h: no file twice, each under /orv-347/, within the bounds",
    ({ size }) => {
      const files = stagePictures(stageLayout(size));
      expect(new Set(files.map((f) => f.file)).size).toBe(files.length);
      for (const f of files) {
        expect(f.file.startsWith("/orv-347/"), f.file).toBe(true);
        expect(f.file.startsWith("//"), f.file).toBe(false);
        expect(f.file.startsWith("http"), f.file).toBe(false);
      }
      expect(breaches(files)).toEqual({ file: false, width: false });
    },
  );

  it("returns the samples of the placed nodes in record order", () => {
    const layout = stageLayout(sizes[2]);
    expect(stagePictures(layout).map((f) => f.id)).toEqual(
      STAGE_SAMPLES.filter((s) => ids(layout).includes(s.node)).map((s) => s.id),
    );
  });

  it("draws every AI scene inside the brand in use only", () => {
    for (const size of sizes) {
      for (const f of stagePictures(stageLayout(size)).filter((s) => s.origin === "ai-scene")) {
        expect(f.node).toBe("u-board");
      }
    }
    const scenes = STAGE_SAMPLES.filter((s) => s.origin === "ai-scene");
    expect(scenes).toHaveLength(3);
    expect(scenes.every((s) => s.node === "u-board")).toBe(true);
  });

  it("holds the bounds at their edges: 16384 and 65536 bytes pass, 16385 and 65537 fail (W3, W4)", () => {
    expect(breaches([{ bytes: 16384 }]).file).toBe(false);
    expect(breaches([{ bytes: 16385 }]).file).toBe(true);
    expect(
      breaches([{ bytes: 16384 }, { bytes: 16384 }, { bytes: 16384 }, { bytes: 16384 }]),
    ).toEqual({ file: false, width: false });
    expect(
      breaches([{ bytes: 16384 }, { bytes: 16384 }, { bytes: 16384 }, { bytes: 16385 }]),
    ).toEqual({ file: true, width: true });
    expect(
      breaches([{ bytes: 16384 }, { bytes: 16384 }, { bytes: 16384 }, { bytes: 16383 }]).width,
    ).toBe(false);
  });
});

describe("where the pieces sit (B2 frame, B7 rules 1 to 4)", () => {
  it("at 1440 by 900: the design's piece boxes at zoom 0.70", () => {
    const layout = stageLayout(sizes[0]);
    expect(layout.form).toBe("wide");
    expect(layout.height).toBeNull();
    expect(layout.view).toEqual({ x: 0, y: 0, zoom: 0.7 });
    const at = (id: string, x: number, y: number) => {
      near(screen(layout, id).x, x, `${id} x`);
      near(screen(layout, id).y, y, `${id} y`);
    };
    at("l-logo", 600, 267.3);
    at("c-pal", 600, 531.9);
    at("u-board", 932, 138.1);
    at("bb-logo", 932, 451.8);
    at("bb-colour", 932, 626.4);
  });

  it("at 1280 by 800 and 1024 by 768: the columns of the frame, each centred on the window's middle", () => {
    const wide = stageLayout(sizes[1]);
    near(screen(wide, "l-logo").x, 528, "A at 1280");
    near(screen(wide, "u-board").x, 844, "B at 1280");
    near(screen(wide, "l-logo").y, 217.3, "A top at 800");
    near(screen(wide, "u-board").y, 88.1, "B top at 800");
    const mid = stageLayout(sizes[2]);
    near(screen(mid, "l-logo").x, 408, "A at 1024");
    near(screen(mid, "u-board").x, 656, "B at 1024");
    near(screen(mid, "l-logo").y, 227.4, "A top at 768, zoom 0.60");
    near(screen(mid, "u-board").y, 116.7, "B top at 768, three pieces at zoom 0.60");
  });

  it("keeps a column's last piece only when the column fits between y 80 and the height less 72 (rule 3)", () => {
    // 1280 by 800: three pieces, top 88.1 and foot 711.9 (at most 728). 1280 by 760: top 68.1, so two.
    expect(ids(stageLayout({ w: 1280, h: 800 }))).toContain("bb-colour");
    expect(ids(stageLayout({ w: 1280, h: 760 }))).not.toContain("bb-colour");
    // The foot: 900 less 72 is 828 and column B's foot at 900 is 761.9; at 1600 by 840 the top is 108.1 and the foot 731.9, still fits.
    expect(ids(stageLayout({ w: 1600, h: 840 }))).toContain("bb-colour");
    // A window too short even for two pieces keeps the first alone, never none.
    expect(ids(stageLayout({ w: 1280, h: 300 })).filter((id) => id !== "l-logo")).toEqual([
      "u-board",
    ]);
  });

  it("moves the top bound by one px either way: a window 784 tall keeps three pieces in column B, 783 drops one", () => {
    // Column B's top is (h - 623.77) / 2: 80.1 at 784, 79.6 at 783 (B4: no top above y 80).
    expect(ids(stageLayout({ w: 1280, h: 784 }))).toContain("bb-colour");
    expect(ids(stageLayout({ w: 1280, h: 783 }))).not.toContain("bb-colour");
  });

  it("switches frame and form at the widths the design gives: 2560, 1440, 1280, 1200, 1024 and 640", () => {
    const x = (w: number) => screen(stageLayout({ w, h: 900 }), "l-logo").x;
    near(x(2560), 1216, "2560");
    near(x(2559), 1215.45, "2559: 0.55 w less 192");
    near(x(1440), 600, "1440");
    near(x(1439), 528, "1439");
    near(x(1280), 528, "1280");
    near(x(1279), 480, "1279");
    near(x(1200), 480, "1200");
    near(x(1199), 408, "1199");
    near(x(1024), 408, "1024");
    expect(stageLayout({ w: 1023, h: 900 }).form).toBe("narrow");
    expect(stageLayout({ w: 1024, h: 900 }).form).toBe("wide");
    expect(stageLayout({ w: 639, h: 900 }).view.zoom).toBeCloseTo((639 - 32) / 560, 6);
    expect(stageLayout({ w: 640, h: 900 }).view.zoom).toBeCloseTo(400 / 560, 6);
  });

  it("hands stageGraph each place's position and width: the book parts 440, the others their record's", () => {
    const layout = stageLayout(sizes[0]);
    const graph = stageGraph(en, layout.places);
    const widths = Object.fromEntries(graph.nodes.map((n) => [n.id, n.width]));
    expect(widths).toEqual({
      "l-logo": 360,
      "c-pal": 360,
      "u-board": 560,
      "bb-logo": 440,
      "bb-colour": 440,
    });
    for (const place of layout.places) {
      const node = graph.nodes.find((n) => n.id === place.id);
      expect(node?.position).toEqual({ x: place.x, y: place.y });
    }
  });

  it("puts nothing on the start side of column A (no node left of the card's end and its gutter)", () => {
    // The card's end (start plus width) and the gutter to column A, from the design's section 6.
    const edges = [
      { w: 2560, card: 476 + 400, gutter: 340 },
      { w: 1920, card: 236 + 400, gutter: 228 },
      { w: 1680, card: 146 + 400, gutter: 186 },
      { w: 1440, card: 56 + 400, gutter: 144 },
      { w: 1280, card: 48 + 384, gutter: 96 },
      { w: 1200, card: 40 + 352, gutter: 88 },
      { w: 1199, card: 32 + 336, gutter: 40 },
      { w: 1024, card: 32 + 336, gutter: 40 },
    ];
    for (const { w, card, gutter } of edges) {
      const layout = stageLayout({ w, h: 900 });
      for (const place of layout.places) {
        expect(place.x * layout.view.zoom, `${w} ${place.id}`).toBeGreaterThanOrEqual(
          card + gutter - 0.01,
        );
      }
    }
  });

  it("widens the two book parts to 440 flow px and leaves the others at their record's width", () => {
    const layout = stageLayout(sizes[0]);
    for (const place of layout.places) {
      if (place.id === "bb-logo" || place.id === "bb-colour") expect(place.w).toBe(440);
      else expect(place.w).toBeUndefined();
    }
  });

  it("under 1024: the brand in use alone at flow 0, 40, in a box of ceil((40 + 393) * z) + 2 with no credit band (B8)", () => {
    const layout = stageLayout(sizes[3]);
    expect(layout.form).toBe("narrow");
    expect(layout.places).toEqual([{ id: "u-board", x: 0, y: 40 }]);
    const zoom = (360 - 32) / 560;
    expect(layout.view.zoom).toBeCloseTo(zoom, 6);
    expect(layout.view.x).toBe(16);
    expect(layout.view.y).toBe(0);
    expect(layout.height).toBe(Math.ceil((40 + 393) * zoom) + 2);
    expect(layout.height).toBe(256);
    expect(stageGraph(en, layout.places).edges).toEqual([]);
  });

  it("from 640 to 1023 the column is the centred 25 rem one", () => {
    const layout = stageLayout({ w: 800, h: 900 });
    expect(layout.form).toBe("narrow");
    expect(layout.view.zoom).toBeCloseTo(400 / 560, 6);
    expect(layout.view.x).toBe(200);
  });
});

describe("the zoom and the card's lead (clause 13, W5, row 33; wide-composition-1 clause 5, row 5)", () => {
  it("is 0.70 from 1200 and 0.60 from 1024 to 1199, the same at every width of a band", () => {
    expect(STAGE_ZOOM).toBe(0.7);
    expect(STAGE_ZOOM_COMPACT).toBe(0.6);
    for (const w of [1200, 1280, 1440, 1680, 1920, 2560])
      expect(stageLayout({ w, h: 1000 }).view.zoom, `${w}`).toBe(0.7);
    for (const w of [1024, 1100, 1199])
      expect(stageLayout({ w, h: 1000 }).view.zoom, `${w}`).toBe(0.6);
  });

  it("pins the band edge: 1199 draws the zoom of the lower band and 1200 the upper one's", () => {
    expect(stageLayout({ w: 1199, h: 768 }).view.zoom).toBe(0.6);
    expect(stageLayout({ w: 1200, h: 768 }).view.zoom).toBe(0.7);
    expect(screen(stageLayout({ w: 1199, h: 768 }), "l-logo").x).toBeCloseTo(408, 6);
    expect(screen(stageLayout({ w: 1200, h: 768 }), "l-logo").x).toBeCloseTo(480, 6);
  });

  it("leaves every piece smaller than the card at every width, on the design's box sizes", () => {
    // Flow sizes of the design's piece table; the book parts at 440 flow px (308 by 135.4 on screen).
    const flow = [
      [360, 322],
      [360, 144],
      [560, 392.1],
      [440, 193.5],
      [440, 193.5],
    ] as const;
    for (const [card, zoom, w] of [
      [{ w: 400, h: 336.4 }, STAGE_ZOOM, 1440],
      [{ w: 384, h: 336.4 }, STAGE_ZOOM, 1280],
      [{ w: 352, h: 336.4 }, STAGE_ZOOM, 1200],
      [{ w: 336, h: 336.4 }, STAGE_ZOOM_COMPACT, 1024],
    ] as const) {
      for (const [fw, fh] of flow) {
        expect(card.w * card.h, `${w} ${fw} by ${fh}`).toBeGreaterThan(fw * zoom * (fh * zoom));
      }
    }
  });
});

/** The card's start and width in px at a screen width: the design's section 5 W1 and section 4 E, written as literals. */
const cardAt = (w: number): [start: number, width: number] =>
  w >= 2560
    ? [0.5 * w - 804, 400]
    : w >= 1440
      ? [0.375 * w - 484, 400]
      : w >= 1280
        ? [48, 384]
        : w >= 1200
          ? [40, 352]
          : [32, 336];
/** A piece's flow width: the book parts at 440, the brand in use 560, the logo and the palette 360. */
const FLOW_WIDTH: Record<string, number> = {
  "l-logo": 360,
  "c-pal": 360,
  "u-board": 560,
  "bb-logo": 440,
  "bb-colour": 440,
};

/** The design's section 6 places (x, y of each node in screen px) at the six sizes; 1024 is candidate E. */
const PLACES = [
  {
    size: { w: 1024, h: 768 },
    at: {
      "l-logo": [408, 227.4],
      "c-pal": [408, 454.2],
      "u-board": [656, 116.7],
      "bb-logo": [656, 385.5],
      "bb-colour": [656, 535.2],
    },
  },
  {
    size: { w: 1280, h: 800 },
    at: {
      "l-logo": [528, 217.3],
      "c-pal": [528, 481.9],
      "u-board": [844, 88.1],
      "bb-logo": [844, 401.8],
      "bb-colour": [844, 576.4],
    },
  },
  {
    size: { w: 1440, h: 900 },
    at: {
      "l-logo": [600, 267.3],
      "c-pal": [600, 531.9],
      "u-board": [932, 138.1],
      "bb-logo": [932, 451.8],
      "bb-colour": [932, 626.4],
    },
  },
  {
    size: { w: 1680, h: 1050 },
    at: {
      "l-logo": [732, 342.3],
      "c-pal": [732, 606.9],
      "u-board": [1094, 213.1],
      "bb-logo": [1094, 526.8],
      "bb-colour": [1094, 701.4],
    },
  },
  {
    size: { w: 1920, h: 1080 },
    at: {
      "l-logo": [864, 357.3],
      "c-pal": [864, 621.9],
      "u-board": [1256, 228.1],
      "bb-logo": [1256, 541.8],
      "bb-colour": [1256, 716.4],
    },
  },
  {
    size: { w: 2560, h: 1440 },
    at: {
      "l-logo": [1216, 537.3],
      "c-pal": [1216, 801.9],
      "u-board": [1688, 408.1],
      "bb-logo": [1688, 721.8],
      "bb-colour": [1688, 896.4],
    },
  },
] as const;

describe("the composition from 1024 to 2560 (ORV-352 wide-composition-1, design sections 4 to 6)", () => {
  it.each(PLACES)(
    "places the five pieces at $size.w by $size.h as the design's table",
    ({ size, at }) => {
      const layout = stageLayout(size);
      expect(layout.places.map((p) => p.id).sort()).toEqual(Object.keys(at).sort());
      for (const [id, [x, y]] of Object.entries(at)) {
        near(screen(layout, id).x, x, `${id} x at ${size.w}`);
        near(screen(layout, id).y, y, `${id} y at ${size.w}`);
      }
    },
  );

  it("meets the fluid rows exactly at their joins: 1440 and 2560 give the same values from both sides", () => {
    // The 1440 row at 2560 and the 2560 row at 2560 both give 1216 and 1688 (design W1).
    expect(0.55 * 2560 - 192).toBe(1216);
    expect(0.675 * 2560 - 40).toBe(1688);
    near(screen(stageLayout({ w: 2560, h: 1440 }), "l-logo").x, 1216, "A at 2560");
    near(screen(stageLayout({ w: 2560, h: 1440 }), "u-board").x, 1688, "B at 2560");
    // From 2560 up the gaps freeze: both columns follow half the width.
    const wide = stageLayout({ w: 3440, h: 1440 });
    near(screen(wide, "l-logo").x, 0.5 * 3440 - 64, "A at 3440");
    near(screen(wide, "u-board").x, 0.5 * 3440 + 408, "B at 3440");
  });

  it("holds the side bound, the gap bound and the whole window at every width from 1024 to 2560 (clauses 2 to 4)", () => {
    for (let w = 1024; w <= 2560; w += 1) {
      const h = 900;
      const layout = stageLayout({ w, h });
      const [cardStart, cardWidth] = cardAt(w);
      const ranges: [number, number][] = [[cardStart, cardStart + cardWidth]];
      for (const place of layout.places) {
        const x = place.x * layout.view.zoom;
        ranges.push([x, x + (FLOW_WIDTH[place.id] ?? 0) * layout.view.zoom]);
      }
      const left = Math.min(...ranges.map((r) => r[0]));
      const right = Math.max(...ranges.map((r) => r[1]));
      expect(left, `${w} start band`).toBeGreaterThanOrEqual(0);
      expect(left, `${w} start band`).toBeLessThanOrEqual(0.2 * w);
      expect(w - right, `${w} end band`).toBeGreaterThanOrEqual(0);
      expect(w - right, `${w} end band`).toBeLessThanOrEqual(0.2 * w);
      const merged: [number, number][] = [];
      for (const r of [...ranges].sort((a, b) => a[0] - b[0])) {
        const last = merged.at(-1);
        if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
        else merged.push([r[0], r[1]]);
      }
      for (let i = 1; i < merged.length; i += 1)
        expect(
          (merged[i]?.[0] ?? 0) - (merged[i - 1]?.[1] ?? 0),
          `${w} gap ${i}`,
        ).toBeLessThanOrEqual(0.15 * w);
    }
  });

  it("pins the worked values of W2: the bands at 1024, 1199 and 1200 (spec worked example W2)", () => {
    const end = (w: number) => {
      const layout = stageLayout({ w, h: 900 });
      return (
        w -
        Math.max(...layout.places.map((p) => (p.x + (FLOW_WIDTH[p.id] ?? 0)) * layout.view.zoom))
      );
    };
    near(end(1024), 32, "end band at 1024");
    near(end(1199), 207, "end band at 1199");
    near(end(1200), 28, "end band at 1200");
  });

  it("keeps the 360 by 800 screen as it was at 48bd6be (row 8)", () => {
    expect(stageLayout({ w: 360, h: 800 })).toEqual({
      form: "narrow",
      places: [{ id: "u-board", x: 0, y: 40 }],
      view: { x: 16, y: 0, zoom: 328 / 560 },
      height: 256,
    });
  });
});

/**
 * ORV-350 S-3: the screen measures under 1024 inside a window of 1024 to about 1039 px that holds a
 * classic scrollbar, while the card's place follows the viewport (`lg`). The caller then names the
 * form from the viewport and the layout keeps the measured size for the places and rule 3.
 */
describe("the form named by the caller (S-3)", () => {
  const measured = { w: 1014, h: 768 };

  it("keeps the form of the measured width when the caller names none", () => {
    expect(stageLayout(measured).form).toBe("narrow");
    expect(stageLayout(sizes[2]).form).toBe("wide");
    for (const size of sizes) expect(stageLayout(size, undefined)).toEqual(stageLayout(size));
  });

  it("draws the wide form at a measured 1014 when the caller names it, in the 1024 frame", () => {
    const layout = stageLayout(measured, "wide");
    expect(layout.form).toBe("wide");
    expect(ids(layout)).toEqual(TABLE[2].nodes);
    expect(layout).toEqual(stageLayout(sizes[2]));
  });

  it("keeps the measured height for the places and rule 3", () => {
    const tall = stageLayout({ w: 1014, h: 800 }, "wide");
    expect(ids(tall)).toEqual(TABLE[0].nodes);
    // The 1014 frame is the 1024 one at zoom 0.60: column B is 534.7 tall, so its top is (800 - 534.7) / 2.
    near(screen(tall, "u-board").y, 132.7, "B top at 800, zoom 0.60");
  });

  it("draws the narrow form at a measured 1100 when the caller names it", () => {
    const layout = stageLayout({ w: 1100, h: 800 }, "narrow");
    expect(layout.form).toBe("narrow");
    expect(ids(layout)).toEqual(["u-board"]);
  });
});

describe("determinism (section 17)", () => {
  it("returns equal layouts for equal sizes", () => {
    for (const size of sizes) expect(stageLayout(size)).toEqual(stageLayout(size));
  });

  // The forms it blocks: `Date` (any use, `new Date(` and `Date.now(`), `Math.random(`,
  // `performance.now(` and `crypto.` (`crypto.randomUUID(`, `crypto.getRandomValues(`).
  const impure = (source: string) =>
    [/\bDate\b/, /Math\.random\(/, /performance\.now\(/, /\bcrypto\./]
      .map((form) => form.test(source))
      .some(Boolean);

  it("holds no clock, random value or crypto call in account-stage.ts", () => {
    const source = readFileSync(resolve(import.meta.dirname, "account-stage.ts"), "utf8");
    expect(impure(source)).toBe(false);
  });

  it.each([
    "const t = new Date();",
    "const t = Date.now();",
    "const r = Math.random();",
    "const t = performance.now();",
    "const id = crypto.randomUUID();",
    "const v = crypto.getRandomValues(new Uint8Array(1));",
  ])("the guard is red on %s", (line) => {
    expect(impure(line)).toBe(true);
  });
});
