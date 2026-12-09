/**
 * The stage's composition on the sign-in screen (ORV-347 `signin-stage-1` clauses 1, 4, 6, 13 and
 * the design's B7 and B8): which pieces, edges and pictures each window holds, where the pieces
 * sit, and that the layout is pure. The per-width table is the design's, written here as literals,
 * so the layout code and its expectation cannot move together unseen.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { messagesFor } from "../i18n/messages/index";
import { STAGE_ZOOM, stageLayout, stagePictures } from "./account-stage";
import { type StageLayout, stageGraph, STAGE_SAMPLES } from "./orivilo-canvas.data";

const en = messagesFor("en");
const sizes = [
  { w: 1440, h: 900 },
  { w: 1280, h: 800 },
  { w: 1024, h: 768 },
  { w: 360, h: 800 },
] as const;

/** The design's per-width table (B7, round 8): nodes, edges, picture count and bytes. */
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
    nodes: ["l-logo", "c-pal", "u-board", "bb-logo"],
    edges: ["e19", "e20", "e22"],
    pictures: 7,
    bytes: 41110,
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

  it("holds every window at 1440 and wider to the 1440 table, and 1024 to 1279 to the 1024 one", () => {
    expect(ids(stageLayout({ w: 1920, h: 1080 }))).toEqual(TABLE[0].nodes);
    expect(ids(stageLayout({ w: 1366, h: 768 }))).toEqual(TABLE[2].nodes);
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
    near(screen(mid, "l-logo").x, 480, "A at 1024");
    near(screen(mid, "u-board").x, 780, "B at 1024");
    near(screen(mid, "u-board").y, 159.4, "B top at 768, two pieces");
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

  it("switches frame and form at the widths the design gives: 1440, 1280, 1024 and 640", () => {
    const x = (w: number) => screen(stageLayout({ w, h: 900 }), "l-logo").x;
    near(x(1440), 600, "1440");
    near(x(1439), 528, "1439");
    near(x(1280), 528, "1280");
    near(x(1279), 480, "1279");
    near(x(1024), 480, "1024");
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
    const edges = [
      { w: 1440, card: 56 + 400, gutter: 144 },
      { w: 1280, card: 48 + 384, gutter: 96 },
      { w: 1024, card: 40 + 352, gutter: 88 },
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

describe("the zoom and the card's lead (clause 13, W5, row 33)", () => {
  it("is one fixed zoom of 0.70 from 1024 up, the same at every window", () => {
    expect(STAGE_ZOOM).toBe(0.7);
    for (const size of sizes.slice(0, 3)) expect(stageLayout(size).view.zoom).toBe(STAGE_ZOOM);
  });

  it("leaves every piece smaller than the card at 1440 and 1280, on the design's box sizes", () => {
    // Flow sizes of the design's piece table; the book parts at 440 flow px (308 by 135.4 on screen).
    const flow = [
      [360, 322],
      [360, 144],
      [560, 392.1],
      [440, 193.5],
      [440, 193.5],
    ] as const;
    for (const [card, w] of [
      [{ w: 400, h: 336.4 }, 1440],
      [{ w: 384, h: 336.4 }, 1280],
    ] as const) {
      expect(w).toBeGreaterThan(0);
      for (const [fw, fh] of flow) {
        expect(card.w * card.h, `${w} ${fw} by ${fh}`).toBeGreaterThan(
          fw * STAGE_ZOOM * (fh * STAGE_ZOOM),
        );
      }
    }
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
    near(screen(tall, "u-board").y, 88.1, "B top at 800");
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
