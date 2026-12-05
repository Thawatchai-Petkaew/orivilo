import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { Graph } from "../components/canvas-board/graph";
import { contrastRatio } from "../foundations/contrast";
import { DOT_RADIUS, GEOMETRY, MINIMUM, RING_STROKE, logoSize } from "../components/logo/geometry";
import { SCENE_LOCKUPS } from "../components/logo/assets";
import { messagesFor } from "../i18n/messages/index";
import { BRAND_PROFILES } from "../profiles/index";
import { tokens } from "../tokens/index";
import {
  type ArtText,
  type BookContent,
  type BookPageRecord,
  type PaletteId,
  type Paint,
  APP_ICON,
  arcPath,
  BOARDS,
  closedRingPath,
  MARK_FACTS,
  OPENING,
  OPENING_DEG,
  paletteHex,
  PAPER,
  RING_110,
  RING_80,
  ringPath,
  ringPoint,
  SIZE_STEPS,
  BOOK,
  BOOK_FRAME,
  bookLines,
  brandHue,
  glassOf,
  SCENE_ART,
  countOfPart,
  firstPageOf,
  hexOfHsl,
  HUE_RING,
  hueOfHex,
  namesOfPart,
  pageLabel,
  PARTS,
  pagesOfPart,
  partOf,
  personalityBars,
  secondOf,
  CHAPTERS,
  chapterViewport,
  DOCK_MARGIN,
  EDGES,
  FRAMES,
  graphOf,
  ICON_SET,
  IMAGES,
  NODES,
  PALETTE,
  PIECES,
  phoneView,
  SEQUENCES,
  SHEETS,
  studioGraph,
  type Box,
  type Pt,
  type Quad,
  ADDRESS,
  BRAND_NAME,
  BROWSER,
  CLOCK,
  DEMO_POINTS,
  cellBox,
  copyOf,
  coverCrop,
  homography,
  placeOnQuad,
  quadInTile,
  textOf,
  VIEW_PAD,
  VIEW_ZOOM,
  VIOLET,
  WINDOW_AT,
  PHONE_AT,
  PHONE_EDGES,
  PHONE_BOARD,
} from "./orivilo-canvas.data";
import * as DATA from "./orivilo-canvas.data";
import { COMMANDS, commandById, surfaceCommands } from "../commands/index";
import { heroGraph } from "./orivilo-landing";

const th = messagesFor("th");
const en = messagesFor("en");
const STATIC = resolve(import.meta.dirname, "../../.storybook/static/orv-274");
const MIDDOT = String.fromCharCode(0xb7);
const EM_DASH = String.fromCharCode(0x2014);
const THAI = /[฀-๿]/;

function tally<T>(items: readonly T[], key: (item: T) => string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const item of items) out[key(item)] = (out[key(item)] ?? 0) + 1;
  return out;
}

/** Every `ArtText` of the pieces and the book pages, with where it sits. */
function allArt(): { where: string; line: ArtText }[] {
  const out: { where: string; line: ArtText }[] = [];
  for (const p of PIECES) {
    const lines = p.content.kind === "type" || p.content.kind === "lines" ? p.content.lines : [];
    lines.forEach((line, i) => out.push({ where: `piece ${p.id} line ${i}`, line }));
  }
  for (const page of BOOK) {
    bookLines(page).forEach((line, i) => out.push({ where: `page ${page.n} line ${i}`, line }));
  }
  return out;
}

describe("orivilo canvas data, structure (spec rows 19, 23)", () => {
  it("has 31 nodes by chapter and by kind", () => {
    expect(NODES).toHaveLength(31);
    expect(tally(NODES, (n) => n.chapter)).toEqual({
      brief: 8,
      direction: 2,
      logo: 4,
      colour: 6,
      inUse: 2,
      brandbook: 4,
      system: 2,
      product: 3,
    });
    expect(tally(NODES, (n) => n.kind)).toEqual({
      knowledge: 12,
      direction: 2,
      artifact: 16,
      reference: 1,
    });
    expect(new Set(NODES.map((n) => n.id)).size).toBe(31);
  });

  it("has 36 edges: 25 input, 8 reference, 3 derived, and only edge 18 shows its label", () => {
    expect(EDGES).toHaveLength(36);
    expect(tally(EDGES, (e) => e.meaning)).toEqual({ input: 25, reference: 8, derived: 3 });
    expect(EDGES.map((e) => e.n)).toEqual(Array.from({ length: 36 }, (_, i) => i + 1));
    expect(EDGES.filter((e) => e.label !== false).map((e) => e.n)).toEqual([18]);
    expect(EDGES.filter((e) => e.label === false)).toHaveLength(35);
  });

  it("has 14 nodes with open and 8 sequences of 6, 3, 2, 6, 8, the book's, 2 and 3 pages", () => {
    expect(NODES.filter((n) => n.open)).toHaveLength(14);
    expect(SEQUENCES.map((s) => s.id)).toEqual([
      "direction",
      "logo",
      "type",
      "palette",
      "inUse",
      "book",
      "system",
      "pages",
    ]);
    // The book's count is the number of its records (`book-structure-1`), not a typed number.
    expect(SEQUENCES.map((s) => s.pages.length)).toEqual([6, 3, 2, 6, 8, BOOK.length, 2, 3]);
    expect(SEQUENCES.reduce((sum, s) => sum + s.pages.length, 0)).toBe(30 + BOOK.length);
    // After S3 (spec rows 1 and 2): the final book holds 51 pages and the eight sequences 81.
    expect(SEQUENCES.map((s) => s.pages.length)).toEqual([6, 3, 2, 6, 8, 51, 2, 3]);
    expect(SEQUENCES.reduce((sum, s) => sum + s.pages.length, 0)).toBe(81);
  });

  it("keeps each open.page inside its sequence, and the book nodes at their part's first page and count", () => {
    for (const n of NODES) {
      if (!n.open) continue;
      const seq = SEQUENCES.find((s) => s.id === n.open?.sequence);
      expect(seq, n.id).toBeDefined();
      expect(n.open.page, n.id).toBeGreaterThanOrEqual(1);
      expect(n.open.page, n.id).toBeLessThanOrEqual(seq?.pages.length ?? 0);
    }
    const parts = ["bb-cover", "bb-logo", "bb-colour", "bb-use"].map((id) => {
      const open = NODES.find((n) => n.id === id)?.open;
      return [open?.page, open?.count];
    });
    // Every number is read from the records: the cover node opens the whole book, the others a part.
    expect(parts).toEqual([
      [1, BOOK.length],
      [firstPageOf("logo"), countOfPart("logo")],
      [firstPageOf("colour"), countOfPart("colour")],
      [firstPageOf("use"), countOfPart("use")],
    ]);
    // After S3 (spec rows 1 to 3): the four nodes open at 1, 14, 26 and 35 with the counts 51, 12, 9 and 17.
    expect(parts).toEqual([
      [1, 51],
      [14, 12],
      [26, 9],
      [35, 17],
    ]);
  });

  it("joins ports of the same kind, and every edge steps right", () => {
    const byId = new Map(NODES.map((n) => [n.id, n]));
    for (const e of EDGES) {
      const from = byId.get(e.from.node);
      const to = byId.get(e.to.node);
      expect(from, `edge ${e.n} source`).toBeDefined();
      expect(to, `edge ${e.n} target`).toBeDefined();
      const out = from?.outputs.find((p) => p.id === e.from.port);
      const inn = to?.inputs.find((p) => p.id === e.to.port);
      expect(out, `edge ${e.n} output port`).toBeDefined();
      expect(inn, `edge ${e.n} input port`).toBeDefined();
      expect(out?.kind, `edge ${e.n} kinds`).toBe(inn?.kind);
      expect((from?.x ?? 0) + (from?.width ?? 0), `edge ${e.n} steps right`).toBeLessThan(
        to?.x ?? 0,
      );
    }
  });

  it("gives every node except c-demo a source", () => {
    expect(NODES.filter((n) => n.source === undefined).map((n) => n.id)).toEqual(["c-demo"]);
    for (const n of NODES) if (n.id !== "c-demo") expect(n.source, n.id).toBeTruthy();
  });

  // The columns moved right in ORV-290 row 32 so no port name pill nears another node (4484 to
  // 4912 wide); the two 560 wide sheets and the 480 wide product column grow it to 5372 (spec
  // ORV-309 row 10). At 1440 wide the 0.25 floor frames 5760, so the whole board still fits.
  it("fits the world in 5372 x 2260", () => {
    for (const n of NODES) {
      expect(n.x, n.id).toBeGreaterThanOrEqual(0);
      expect(n.y, n.id).toBeGreaterThanOrEqual(0);
      expect(n.x + n.width, n.id).toBeLessThanOrEqual(5372);
      expect(n.y, n.id).toBeLessThanOrEqual(2260);
    }
  });

  it("names every chapter's nodes among the nodes of that chapter or the product view", () => {
    expect(CHAPTERS.map((c) => c.id)).toEqual([
      "overview",
      "brief",
      "direction",
      "logo",
      "colour",
      "inUse",
      "brandbook",
      "system",
      "product",
    ]);
    const ids = new Set(NODES.map((n) => n.id));
    for (const ch of CHAPTERS) {
      for (const id of ch.nodes) expect(ids.has(id), `${ch.id} ${id}`).toBe(true);
      if (ch.anchor) expect(ch.nodes).toContain(ch.anchor);
    }
  });

  it("builds the frames and the palette the design lists", () => {
    expect(FRAMES.map((f) => [f.id, f.width, f.height, f.start, f.startAt, f.fade])).toEqual([
      ["landing", 1280, 290, 0, undefined, undefined],
      ["app", 1280, 290, 0, undefined, undefined],
      ["guide", 800, 290, 0, '[data-section="foundation"]', true],
    ]);
    expect(PALETTE.map((p) => p.hex)).toEqual([
      "#7A22C7",
      "#B07FEE",
      "#16151D",
      "#F4F4F0",
      "#D9F66F",
    ]);
  });

  it("holds no middot and no em dash in any string of the module", () => {
    const everything = JSON.stringify([
      NODES,
      EDGES,
      CHAPTERS,
      SEQUENCES,
      BOOK,
      PIECES,
      BOARDS,
      IMAGES,
      SHEETS,
      FRAMES,
      PALETTE,
      BOOK_FRAME,
    ]);
    expect(everything).not.toContain(MIDDOT);
    expect(everything).not.toContain(EM_DASH);
  });
});

describe("the product chapter (spec ORV-309 rows 5, 6, 7, 10 and 14)", () => {
  const product = NODES.filter((n) => n.chapter === "product");

  it("holds p-landing, p-app and p-guide, 480 wide, and no p-form or p-report", () => {
    expect(product.map((n) => [n.id, n.width, n.pad])).toEqual([
      ["p-landing", 480, "media"],
      ["p-app", 480, "media"],
      ["p-guide", 480, "media"],
    ]);
    const ids = new Set([...NODES.map((n) => n.id), ...CHAPTERS.flatMap((c) => c.nodes)]);
    expect(ids.has("p-form")).toBe(false);
    expect(ids.has("p-report")).toBe(false);
    const ends = EDGES.flatMap((e) => [e.from.node, e.to.node]);
    expect(ends).not.toContain("p-form");
    expect(ends).not.toContain("p-report");
    for (const n of product) {
      expect(
        EDGES.some((e) => e.to.node === n.id),
        `${n.id} is fed`,
      ).toBe(true);
    }
  });

  it("opens the landing, the app and the guidebook as pages 1 to 3 of one sequence", () => {
    const pages = SEQUENCES.find((s) => s.id === "pages");
    expect(pages?.pages.map((p) => [p.show, p.caption, p.second])).toEqual([
      [{ live: "landing" }, "node.landing", "product.landingNote"],
      [{ live: "app" }, "node.app", "product.appNote"],
      [{ live: "guide" }, "node.guide", "product.guideNote"],
    ]);
    expect(product.map((n) => [n.body, n.open])).toEqual([
      [
        { kind: "page", page: "landing" },
        { sequence: "pages", page: 1 },
      ],
      [
        { kind: "page", page: "app" },
        { sequence: "pages", page: 2 },
      ],
      [
        { kind: "page", page: "guide" },
        { sequence: "pages", page: 3 },
      ],
    ]);
  });

  it("gives the three frames one height, so the media of the nodes match", () => {
    expect(FRAMES.map((f) => f.height)).toEqual([290, 290, 290]);
    // A 1280 x 800 page scaled to 460 wide is 288 tall: the frame height less its 2 px border.
    expect(Math.round((460 / 1280) * 800) + 2).toBe(290);
  });

  it.each([
    ["en", en],
    ["th", th],
  ] as const)("has the same product copy keys in %s, with no Thai-only claim", (_, m) => {
    const c = m.orvCanvas;
    expect(Object.keys(c.product).sort()).toEqual(
      ["appNote", "badge", "guideNote", "landingBadge", "landingNote"].sort(),
    );
    for (const key of ["landing", "app", "guide"] as const) expect(c.node[key]).toBeTruthy();
    expect(c.node).not.toHaveProperty("form");
    expect(c.node).not.toHaveProperty("report");
    for (const line of [c.use.phoneSub, c.product.landingNote]) {
      expect(line).not.toMatch(/Thai only|ภาษาไทยเท่านั้น/);
    }
  });

  it("names the honest labels the design gives, in both languages", () => {
    expect([en.orvCanvas.product.landingBadge, en.orvCanvas.product.badge]).toEqual([
      "Mockup",
      "Sample data",
    ]);
    expect([th.orvCanvas.product.landingBadge, th.orvCanvas.product.badge]).toEqual([
      "ภาพจำลอง",
      "ข้อมูลตัวอย่าง",
    ]);
    // ORV-312 design row 6: the phone shows the node board, in both languages.
    expect([en.orvCanvas.use.phone, en.orvCanvas.use.phoneSub]).toEqual([
      "The board on a phone",
      "Mockup: ORIVILO's own node board at 390, live, with sample data, on an AI phone picture.",
    ]);
    expect([th.orvCanvas.use.phone, th.orvCanvas.use.phoneSub]).toEqual([
      "กระดานบนมือถือ",
      "ม็อกอัป: กระดานโหนดของ ORIVILO ที่กว้าง 390 แสดงสดด้วยข้อมูลตัวอย่าง วางบนภาพโทรศัพท์ที่สร้างด้วย AI",
    ]);
    expect(en.orvCanvas.product.landingNote).toBe(
      "ORIVILO's own landing page, in English and Thai.",
    );
  });
});

/** An intent button in source: `variant="intent"`, `variant={"intent"}`, `variant: "intent"`. */
const INTENT_BUTTON = /variant\s*[=:]\s*\{?\s*["'`]intent["'`]/g;
const countIntent = (source: string) => source.match(INTENT_BUTTON)?.length ?? 0;

describe("the design system sheets (spec ORV-309 rows 8, 9, 10 and 14)", () => {
  const source = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.tsx"), "utf8");
  const sheetCode = (from: string, to: string) =>
    source.slice(source.indexOf(from), source.indexOf(to));

  it("shows the 21 catalog entries of base-sheet-1 in three columns of seven, in order", () => {
    expect(SHEETS.base.map((c) => [c.id, c.entries])).toEqual([
      ["actions", ["Button", "ToggleGroup", "Tabs", "Breadcrumb", "Kbd", "Avatar", "FeaturedIcon"]],
      ["inputs", ["Field", "Input", "Select", "Checkbox", "Switch", "Slider", "Textarea"]],
      ["display", ["Badge", "Tag", "RadioGroup", "Progress", "Alert", "Spinner", "Skeleton"]],
    ]);
    expect(SHEETS.base.flatMap((c) => c.entries)).toHaveLength(21);
  });

  it("names a live instance for every entry, and each name is a catalog entry", () => {
    const catalog = readFileSync(resolve(import.meta.dirname, "../../catalog/coverage.md"), "utf8");
    const code = sheetCode("function BaseSheet", "function ComposedSheet");
    for (const name of SHEETS.base.flatMap((c) => c.entries)) {
      expect(code, `${name} instance`).toMatch(new RegExp(`\\n    ${name}: `));
      expect(catalog.toLowerCase(), `${name} in the catalog`).toContain(name.toLowerCase());
    }
  });

  it("has no intent button on the base sheet and at most one on the composed sheet", () => {
    expect(countIntent(sheetCode("function BaseSheet", "function ComposedSheet"))).toBe(0);
    expect(
      countIntent(sheetCode("function ComposedSheet", "function SheetBody")),
    ).toBeLessThanOrEqual(1);
    // The guard blocks each spelling of the prop, so each one is a red sample.
    for (const sample of [
      '<Button variant="intent">',
      "<Button variant={'intent'}>",
      "<Button variant={`intent`}>",
      '{ variant: "intent" }',
    ]) {
      expect(countIntent(sample), sample).toBe(1);
    }
    expect(countIntent('<Button variant="primary">')).toBe(0);
  });

  it("builds the composed board: five nodes, four edges, Mood selected, Audience to Mood unlabelled", () => {
    const { nodes, edges } = SHEETS.composed;
    expect(nodes.map((n) => n.id)).toEqual(["brief", "personality", "audience", "mood", "font"]);
    expect(nodes.filter((n) => n.selected).map((n) => n.id)).toEqual(["mood"]);
    expect(edges.map((e) => `${e.from}>${e.to}`)).toEqual([
      "brief>audience",
      "personality>mood",
      "audience>mood",
      "mood>font",
    ]);
    expect(edges.filter((e) => e.label === false).map((e) => `${e.from}>${e.to}`)).toEqual([
      "audience>mood",
    ]);
  });

  it.each([
    ["en", en],
    ["th", th],
  ] as const)("turns the composed sheet into a graph in %s", (locale, m) => {
    const g = studioGraph(locale, m);
    expect(g.nodes).toHaveLength(5);
    expect(g.edges).toHaveLength(4);
    expect(g.nodes.filter((n) => n.selected).map((n) => n.id)).toEqual(["mood"]);
    expect(g.edges.find((e) => e.id === "audience-mood")?.data?.label).toBe(false);
    expect(g.edges.find((e) => e.id === "brief-audience")?.data?.label).toBeUndefined();
    expect(studioGraph(locale, m)).toEqual(g);
  });

  it("wires edges 26 to 36 as the design's chapter wiring table lists them", () => {
    expect(
      EDGES.filter((e) => e.n >= 26).map((e) => [
        e.n,
        `${e.from.node}:${e.from.port}`,
        `${e.to.node}:${e.to.port}`,
        e.meaning,
      ]),
    ).toEqual([
      [26, "bb-cover:profile", "p-base:profile", "input"],
      [27, "p-base:actions", "p-pat:actions", "input"],
      [28, "p-base:inputs", "p-pat:inputs", "input"],
      [29, "p-base:display", "p-pat:display", "input"],
      [30, "p-base:actions", "p-landing:parts", "input"],
      [31, "p-pat:board", "p-landing:parts", "input"],
      [32, "p-pat:board", "p-app:parts", "input"],
      [33, "p-pat:panels", "p-app:parts", "input"],
      [34, "p-base:inputs", "p-app:parts", "input"],
      [35, "p-base:actions", "p-guide:parts", "input"],
      [36, "p-base:display", "p-guide:parts", "input"],
    ]);
  });

  it("makes p-base and p-pat 560 wide result nodes that open the system sequence", () => {
    const nodes = NODES.filter((n) => n.chapter === "system");
    expect(nodes.map((n) => [n.id, n.width, n.x, n.y, n.pad, n.open])).toEqual([
      ["p-base", 560, 3464, 96, "media", { sequence: "system", page: 1 }],
      ["p-pat", 560, 4136, 96, "media", { sequence: "system", page: 2 }],
    ]);
    expect(nodes.map((n) => n.body)).toEqual([
      { kind: "sheet", sheet: "base" },
      { kind: "sheet", sheet: "composed" },
    ]);
    expect(nodes[0]?.outputs.map((p) => p.id)).toEqual(["actions", "inputs", "display"]);
    expect(nodes[1]?.inputs.map((p) => p.id)).toEqual(["actions", "inputs", "display"]);
    expect(nodes[1]?.outputs.map((p) => p.id)).toEqual(["board", "panels"]);
    expect(SEQUENCES.find((s) => s.id === "system")?.pages.map((p) => p.show)).toEqual([
      { sheet: "base" },
      { sheet: "composed" },
    ]);
  });

  it("puts the product column at x 4892 and keeps its rows", () => {
    expect(
      NODES.filter((n) => n.chapter === "product").map((n) => [n.id, n.x, n.y, n.width]),
    ).toEqual([
      ["p-landing", 4892, 28, 480],
      ["p-app", 4892, expect.any(Number), 480],
      ["p-guide", 4892, expect.any(Number), 480],
    ]);
  });

  it("keeps the 06 and 07 chapters framing the sheets", () => {
    const system = CHAPTERS.find((c) => c.id === "system");
    expect(system?.nodes).toEqual(["p-base", "p-pat"]);
    expect(CHAPTERS.find((c) => c.id === "product")?.nodes).toEqual([
      "p-base",
      "p-pat",
      "p-landing",
      "p-app",
      "p-guide",
    ]);
  });

  it.each([
    ["en", en],
    ["th", th],
  ] as const)("keeps the same sheet copy keys in %s as in English", (_, m) => {
    const keys = (o: unknown, prefix = ""): string[] =>
      typeof o === "object" && o !== null
        ? Object.entries(o).flatMap(([k, v]) => keys(v, `${prefix}${k}.`))
        : [prefix];
    expect(keys(m.orvCanvas.sheet)).toEqual(keys(en.orvCanvas.sheet));
    expect(keys(m.orvCanvas.port)).toEqual(keys(en.orvCanvas.port));
    expect(m.orvCanvas.preview.designSystem).toBeTruthy();
    expect(m.orvCanvas).not.toHaveProperty("part");
    for (const text of keys(m.orvCanvas.sheet)) expect(text).toBeTruthy();
  });

  it("says the chat is by rules and keeps the sheet copy plain in both languages", () => {
    expect(th.orvCanvas.sheet.badge.rules).toBe("ตามกฎ");
    expect(en.orvCanvas.sheet.field.name).toBe("Project name");
    expect(th.orvCanvas.sheet.field.name).toBe("ชื่อโปรเจกต์");
    const all = JSON.stringify([en.orvCanvas.sheet, th.orvCanvas.sheet]);
    expect(all).not.toContain(MIDDOT);
    expect(all).not.toContain(EM_DASH);
    expect(THAI.test(JSON.stringify(en.orvCanvas.sheet))).toBe(false);
  });
});

describe("graphOf (spec row 19)", () => {
  it("runs twice with deep-equal results, in both languages", () => {
    for (const m of [th, en]) expect(graphOf(m)).toEqual(graphOf(m));
    const graph = graphOf(th) satisfies Graph;
    expect(graph.nodes).toHaveLength(31);
    expect(graph.edges).toHaveLength(36);
  });

  it("fills title, ports, size, pad, open count, source and row", () => {
    const g = graphOf(en);
    const book = g.nodes.find((n) => n.id === "bb-colour");
    expect(book?.data.open).toEqual({ count: countOfPart("colour") });
    expect(book?.data.size).toBe("custom");
    const board = g.nodes.find((n) => n.id === "d-board");
    expect(board?.data.open).toEqual({ count: 6 });
    expect(board?.data.pad).toBe("media");
    expect(board?.width).toBe(560);
    expect(board?.position).toEqual({ x: 804, y: 572 });
    expect(g.nodes.find((n) => n.id === "c-demo")?.data.source).toBeUndefined();
    const pat = g.nodes.find((n) => n.id === "p-pat");
    expect(pat?.data.inputs?.map((p) => p.id)).toEqual(["actions", "inputs", "display"]);
    expect(pat?.data.outputs?.map((p) => p.id)).toEqual(["board", "panels"]);
    for (const n of g.nodes) {
      expect(n.data.title, n.id).toBeTruthy();
      expect(n.data.source, n.id).toBe(NODES.find((r) => r.id === n.id)?.source);
      const ids = [...(n.data.inputs ?? []), ...(n.data.outputs ?? [])].map((p) => p.id);
      expect(new Set(ids).size, n.id).toBe(ids.length);
    }
  });

  it("names edges e<n> and uses port ids as handles", () => {
    const g = graphOf(th);
    const e18 = g.edges.find((e) => e.id === "e18");
    expect(e18?.sourceHandle).toBe("palette");
    expect(e18?.targetHandle).toBe("palette");
    expect(e18?.data?.label).toBeUndefined();
    expect(g.edges.filter((e) => e.data?.label === false)).toHaveLength(35);
  });

  it("resolves a row's name in both languages", () => {
    expect(textOf(en, { axis: "playful" })).toBe(en.direction.axes.playful);
    expect(textOf(th, { copy: "wall.page", params: { page: "03" } })).toContain("03");
  });
});

describe("orivilo canvas data, boards and book (spec rows 28, 29, 30)", () => {
  const boxes = (board: "direction" | "inUse"): { id: string; box: Box }[] =>
    PIECES.filter((p) => p.board === board).map((p) => ({ id: p.id, box: p.box }));
  const EPS = 1e-6;

  it("holds 5 direction and 7 in use pieces, in the board order", () => {
    expect(boxes("direction")).toHaveLength(5);
    expect(boxes("inUse")).toHaveLength(7);
    expect(BOARDS.direction.pieces).toEqual(["people", "line", "place", "making", "type"]);
    expect(BOARDS.inUse.pieces).toEqual([
      "window",
      "phone",
      "icon",
      "hero",
      "share",
      "card",
      "sign",
    ]);
  });

  for (const board of ["direction", "inUse"] as const) {
    it(`keeps the ${board} pieces inside 1280 x 800, apart, and 12 from their neighbours`, () => {
      const list = boxes(board);
      for (const { id, box } of list) {
        expect(box.x, id).toBeGreaterThanOrEqual(-EPS);
        expect(box.y, id).toBeGreaterThanOrEqual(-EPS);
        expect(box.x + box.w, id).toBeLessThanOrEqual(1280 + EPS);
        expect(box.y + box.h, id).toBeLessThanOrEqual(800 + EPS);
      }
      for (const a of list) {
        for (const b of list) {
          if (a.id === b.id) continue;
          const apartX = a.box.x + a.box.w <= b.box.x + EPS || b.box.x + b.box.w <= a.box.x + EPS;
          const apartY = a.box.y + a.box.h <= b.box.y + EPS || b.box.y + b.box.h <= a.box.y + EPS;
          expect(apartX || apartY, `${a.id} overlaps ${b.id}`).toBe(true);
        }
      }
      // The nearest neighbour to the right of, and below, each piece sits exactly 12 away.
      for (const a of list) {
        const rightGaps = list
          .filter(
            (b) =>
              b.id !== a.id &&
              b.box.x >= a.box.x + a.box.w - EPS &&
              b.box.y < a.box.y + a.box.h - EPS &&
              a.box.y < b.box.y + b.box.h - EPS,
          )
          .map((b) => b.box.x - (a.box.x + a.box.w));
        if (rightGaps.length > 0)
          expect(Math.min(...rightGaps), `${a.id} right`).toBeCloseTo(12, 6);
        const belowGaps = list
          .filter(
            (b) =>
              b.id !== a.id &&
              b.box.y >= a.box.y + a.box.h - EPS &&
              b.box.x < a.box.x + a.box.w - EPS &&
              a.box.x < b.box.x + b.box.w - EPS,
          )
          .map((b) => b.box.y - (a.box.y + a.box.h));
        if (belowGaps.length > 0)
          expect(Math.min(...belowGaps), `${a.id} below`).toBeCloseTo(12, 6);
      }
    });
  }

  it("covers the in use grid: 5 columns of 246.4 and 3 rows with 12 gutters", () => {
    expect(cellBox({ col: 0, row: 0, cols: 1, rows: 1 })).toEqual({
      x: 0,
      y: 0,
      w: 246.4,
      h: 776 / 3,
    });
    const last = cellBox({ col: 3, row: 2, cols: 2, rows: 1 });
    expect(last.x + last.w).toBeCloseTo(1280, 6);
    expect(last.y + last.h).toBeCloseTo(800, 6);
  });

  it("holds the 24 glyphs of the icon set in the design's order, 6 across and 4 down", () => {
    expect(ICON_SET).toHaveLength(24);
    expect(ICON_SET.length / 6).toBe(4);
    expect(ICON_SET.join(" ")).toBe(
      [
        "Cursor Hand Plus Search Undo Redo",
        "InputBlock Knowledge Artifact Reference Direction Note",
        "ReadStep DraftStep CompareStep GenerateStep Eye Group",
        "Chat Send Upload Copy Trash Fit",
      ].join(" "),
    );
    expect(new Set(ICON_SET).size).toBe(24);
  });

  it("keeps the phone piece at 390 wide with the status row of 54 on the one phone picture (ORV-312 row 1)", () => {
    const phone = PIECES.find((p) => p.id === "phone");
    if (phone?.content.kind !== "phone") throw new Error("no phone");
    expect(phone.content.screenWidth).toBe(390);
    expect(phone.content.status).toBe(54);
    expect(phone.content.image).toBe("scene-phone");
    // Page 11's layout grid and measure left with the page: nothing is left of them in the record.
    expect(phone.content).not.toHaveProperty("grid");
  });

  it("places the phone board's seven nodes by number: flow position plus the origin is design row 2's screen box (ORV-312 revision 3)", () => {
    // The board's box and its 1 px hairline put the flow origin at (0, 93) of the screen.
    expect(PHONE_BOARD).toEqual({ x: -1, y: 92, w: 392, h: 800 });
    const origin = [PHONE_BOARD.x + 1, PHONE_BOARD.y + 1];
    expect(origin).toEqual([0, 93]);
    expect(Object.keys(PHONE_AT)).toEqual([
      "brief",
      "audience",
      "personality",
      "feeling",
      "logo",
      "colour",
      "guide",
    ]);
    expect(PHONE_AT).toEqual({
      brief: { at: [16, 57], width: 130 },
      audience: { at: [16, 217], width: 122 },
      personality: { at: [16, 370], width: 122 },
      feeling: { at: [16, 543], width: 122 },
      logo: { at: [162, 130], width: 86 },
      colour: { at: [162, 463], width: 86 },
      guide: { at: [264, 212], width: 110 },
    });
    const screen = Object.fromEntries(
      Object.entries(PHONE_AT).map(([id, n]) => [
        id,
        [n.at[0] + (origin[0] ?? 0), n.at[1] + (origin[1] ?? 0), n.width],
      ]),
    );
    expect(screen).toEqual({
      brief: [16, 150, 130],
      audience: [16, 310, 122],
      personality: [16, 463, 122],
      feeling: [16, 636, 122],
      logo: [162, 223, 86],
      colour: [162, 556, 86],
      guide: [264, 305, 110],
    });
    // One start edge at 16 (the four knowledge cards) and one end edge at 374 (the guidebook).
    const at = (id: string) => (PHONE_AT as Record<string, { at: Pt; width: number }>)[id];
    expect(["brief", "audience", "personality", "feeling"].map((id) => at(id)?.at[0])).toEqual([
      16, 16, 16, 16,
    ]);
    expect((at("guide")?.at[0] ?? 0) + (at("guide")?.width ?? 0)).toBe(374);
  });

  it("joins the phone board with six edges, each running forward from a card's end to a later card's start (ORV-312 row 2)", () => {
    expect(PHONE_EDGES).toEqual([
      ["brief", "out", "logo", "in"],
      ["audience", "out", "logo", "in"],
      ["personality", "out", "colour", "in"],
      ["feeling", "out", "colour", "in"],
      ["logo", "out", "guide", "img"],
      ["colour", "out", "guide", "pal"],
    ]);
    // The ports each node of the phone graph draws (the guide keeps no output: no loose end).
    const inputs: Record<string, string[]> = {
      logo: ["in"],
      colour: ["in"],
      guide: ["img", "pal"],
    };
    const outputs: Record<string, string[]> = {
      brief: ["out"],
      audience: ["out"],
      personality: ["out"],
      feeling: ["out"],
      logo: ["out"],
      colour: ["out"],
    };
    const place = PHONE_AT as Record<string, { at: Pt; width: number }>;
    for (const [source, out, target, into] of PHONE_EDGES) {
      expect(outputs[source], `${source}.${out}`).toContain(out);
      expect(inputs[target], `${target}.${into}`).toContain(into);
      // Forward: the target's card starts at or beyond the source's end.
      expect(
        (place[target]?.at[0] ?? 0) - ((place[source]?.at[0] ?? 0) + (place[source]?.width ?? 0)),
        `${source} to ${target} runs forward`,
      ).toBeGreaterThanOrEqual(0);
    }
    expect(new Set(PHONE_EDGES.map(([s, , t]) => `${s}-${t}`)).size).toBe(6);
  });

  it("gives each page its caption's second line: preview.bookSub on every page but 36, preview.bookSubUse on 36 (design 15.1)", () => {
    const book = SEQUENCES.find((q) => q.id === "book");
    expect(book?.pages.map((pg) => pg.second)).toEqual(BOOK.map((p) => secondOf(p)));
    expect(BOOK.filter((p) => secondOf(p) === "preview.bookSub")).toHaveLength(50);
    expect(BOOK.filter((p) => secondOf(p) === "preview.bookSubUse").map((p) => p.n)).toEqual([36]);
    expect(en.orvCanvas.preview.bookSub).toBe("ORIVILO brand guidelines v1.6, draft");
    expect(th.orvCanvas.preview.bookSub).toBe("แนวทางแบรนด์ ORIVILO v1.6 ฉบับร่าง");
    expect(en.orvCanvas.preview.bookSubUse).toBe(
      "ORIVILO brand guidelines v1.6, draft. Mockups: real screens and the logo on AI pictures.",
    );
    expect(th.orvCanvas.preview.bookSubUse).toBe(
      "แนวทางแบรนด์ ORIVILO v1.6 ฉบับร่าง ม็อกอัป: หน้าจอและโลโก้จริงบนภาพที่สร้างด้วย AI",
    );
    // No page of the earlier edition remains, so its two lines, its footer label and its field have no reader.
    expect(Object.keys(en.orvCanvas.preview)).not.toContain("bookSubOld");
    expect(Object.keys(en.orvCanvas.preview)).not.toContain("bookSubOldUse");
    expect(Object.keys(th.orvCanvas.preview)).not.toContain("bookSubOld");
    expect(Object.keys(th.orvCanvas.preview)).not.toContain("bookSubOldUse");
    expect(Object.keys(en.orvCanvas.wall)).not.toContain("applications");
    expect(Object.keys(th.orvCanvas.wall)).not.toContain("applications");
    expect(DATA).not.toHaveProperty("EDITION_LABEL");
  });

  it("gives the In use board the design's seven pieces on the grid, the screens first", () => {
    const cells = PIECES.filter((p) => p.board === "inUse").map((p) => [p.id, p.box]);
    expect(cells).toEqual([
      ["window", cellBox({ col: 0, row: 0, cols: 3, rows: 2 })],
      ["phone", cellBox({ col: 3, row: 0, cols: 1, rows: 2 })],
      ["icon", cellBox({ col: 4, row: 0, cols: 1, rows: 1 })],
      ["hero", cellBox({ col: 4, row: 1, cols: 1, rows: 2 })],
      ["share", cellBox({ col: 0, row: 2, cols: 2, rows: 1 })],
      ["card", cellBox({ col: 2, row: 2, cols: 1, rows: 1 })],
      ["sign", cellBox({ col: 3, row: 2, cols: 1, rows: 1 })],
    ]);
    // Cells per piece, from the box: the digital pieces take 11 of the 15, the photograph 2, the
    // card and the sign 1 each.
    const count = (box: Box) =>
      Math.round((box.w + 12) / 258.4) * Math.round((box.h + 12) / (776 / 3 + 12));
    const take = (ids: string[]) =>
      PIECES.filter((p) => ids.includes(p.id)).reduce((sum, p) => sum + count(p.box), 0);
    expect(take(["window", "phone", "icon", "share"])).toBe(11);
    expect(take(["hero"])).toBe(2);
    expect(take(["card", "sign"])).toBe(2);
  });

  // The final book of slice S3: the opening, the brand, the logo, the colour and type and the In use part,
  // every page a v1.6 page (design 15.1).
  it("holds the final book: 51 pages numbered 1 to 51 in five parts (spec rows 1 and 2, S3)", () => {
    expect(BOOK.map((p) => p.n)).toEqual(Array.from({ length: 51 }, (_, i) => i + 1));
    const range = (part: string) => BOOK.filter((p) => p.part === part).map((p) => p.n);
    const upTo = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
    expect(PARTS.map((p) => p.id)).toEqual(["opening", "brand", "logo", "colour", "use"]);
    expect(range("opening")).toEqual(upTo(1, 2));
    expect(range("brand")).toEqual(upTo(3, 13));
    expect(range("logo")).toEqual(upTo(14, 25));
    expect(range("colour")).toEqual(upTo(26, 34));
    expect(range("use")).toEqual(upTo(35, 51));
    expect(PARTS.map((p) => firstPageOf(p.id))).toEqual([1, 3, 14, 26, 35]);
    expect(PARTS.map((p) => countOfPart(p.id))).toEqual([2, 11, 12, 9, 17]);
    expect(BOOK_FRAME.size).toEqual({ w: 1280, h: 800 });
  });

  it("gives every part, in order, its numeral and its header, and every page the header of its part", () => {
    expect(PARTS.map((p) => p.numeral)).toEqual([null, "01", "02", "03", "04"]);
    for (const page of BOOK) {
      if (page.n === 1) expect(page.section).toBeNull();
      else if (page.n === 2) expect(page.section).toBe("wall.contents");
      else expect(page.section, `page ${page.n}`).toBe(partOf(page.part).header);
    }
    expect(PARTS.map((p) => en.orvCanvas.wall.part[p.id])).toEqual([
      "Opening",
      "01 Brand",
      "02 Logo",
      "03 Colour and type",
      "04 In use",
    ]);
    expect(PARTS.map((p) => th.orvCanvas.wall.part[p.id])).toEqual([
      "เปิดเล่ม",
      "01 แบรนด์",
      "02 โลโก้",
      "03 สีและตัวอักษร",
      "04 การใช้งาน",
    ]);
  });

  it("names the book's pages by their records: a title in both languages, the contents' names", () => {
    expect(BOOK.slice(0, 13).map((p) => copyOf(en, p.title))).toEqual([
      "Cover",
      "Contents",
      "01 Brand",
      "Essence",
      "The name",
      "Market",
      "Positioning",
      "Audience",
      "Vision and mission",
      "Values",
      "Personality",
      "Voice and tone",
      "Key messages",
    ]);
    expect(BOOK.slice(0, 13).map((p) => copyOf(th, p.title))).toEqual([
      "ปก",
      "สารบัญ",
      "01 แบรนด์",
      "แก่นแบรนด์",
      "ชื่อแบรนด์",
      "ตลาด",
      "จุดยืน",
      "กลุ่มเป้าหมาย",
      "วิสัยทัศน์และพันธกิจ",
      "ค่านิยม",
      "บุคลิก",
      "น้ำเสียงและท่าที",
      "สารหลัก",
    ]);
    // The contents of a part name its pages after its opener.
    expect(namesOfPart("brand").map((p) => p.n)).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(pagesOfPart("logo").map((p) => pageLabel(p.n))).toEqual([
      "14",
      "15",
      "16",
      "17",
      "18",
      "19",
      "20",
      "21",
      "22",
      "23",
      "24",
      "25",
    ]);
  });

  it("holds 51 v1.6 pages, each with its furniture and the content of its layout (book-labels-1)", () => {
    for (const page of BOOK) {
      expect(page.furniture, `page ${page.n}`).toBeDefined();
      expect(page.content?.kind, `page ${page.n}`).toBe(page.layout);
    }
    expect(BOOK.map((p) => p.layout).filter((l) => ["opener", "applications"].includes(l))).toEqual(
      [],
    );
    // Page 1 has no top row; an opener's number follows its label (design 2.1).
    expect(BOOK.filter((p) => p.furniture?.header === false).map((p) => p.n)).toEqual([1]);
    expect(BOOK.filter((p) => p.furniture?.opener).map((p) => p.n)).toEqual([3, 14, 26, 35]);
    expect(en.orvCanvas.wall.footer).toBe("ORIVILO v1.6, draft");
    expect(th.orvCanvas.wall.footer).toBe("ORIVILO v1.6 ฉบับร่าง");
  });
});

describe("orivilo canvas data, images (spec row 33)", () => {
  const ids = [
    "brand-hero",
    "direction-team",
    "direction-making",
    "direction-place",
    "scene-card",
    "scene-sign",
    "scene-phone",
    "scene-two-phones",
    "scene-poster",
    "scene-panel",
    "scene-badge",
  ];
  const TREATMENT: Record<string, string> = {
    "brand-hero": "photo",
    "direction-team": "violet",
    "direction-making": "violet",
    "direction-place": "paper",
    "scene-card": "photo",
    "scene-sign": "photo",
    "scene-phone": "photo",
    "scene-two-phones": "photo",
    "scene-poster": "photo",
    "scene-panel": "photo",
    "scene-badge": "photo",
  };

  /** The pixel size from the RIFF header of a WebP: a VP8, VP8L or VP8X chunk. */
  function webpSize(bytes: Buffer): { w: number; h: number } {
    expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
    expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
    const chunk = bytes.toString("ascii", 12, 16);
    if (chunk === "VP8 ") {
      return { w: bytes.readUInt16LE(26) & 0x3fff, h: bytes.readUInt16LE(28) & 0x3fff };
    }
    if (chunk === "VP8L") {
      const bits = bytes.readUInt32LE(21);
      return { w: (bits & 0x3fff) + 1, h: ((bits >>> 14) & 0x3fff) + 1 };
    }
    if (chunk === "VP8X") {
      return { w: bytes.readUIntLE(24, 3) + 1, h: bytes.readUIntLE(27, 3) + 1 };
    }
    throw new Error(`unknown WebP chunk ${chunk}`);
  }

  /** The prompt of a prompt file: the body of its `text` fence, or the whole file. */
  function promptOf(file: string): string {
    const raw = readFileSync(file, "utf8");
    const fence = /```text\n([\s\S]*?)\n```/.exec(raw);
    return (fence?.[1] ?? raw).replace(/\n$/, "");
  }

  /** The cross product of each corner turn of a quad. */
  function turns(q: Quad): number[] {
    return q.map((p, i) => {
      const a = q[(i + 1) % 4] as Pt;
      const b = q[(i + 2) % 4] as Pt;
      return (a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0]);
    });
  }

  const glassIds = ["glass-front", "glass-hero", "glass-close", "glass-low", "glass-side"];
  const SCENES = ["scene-two-phones", "scene-poster", "scene-panel", "scene-badge"];

  it("holds exactly the 16 ids: the seven kept, the four scenes and the five glass renders (book-images-1)", () => {
    expect(IMAGES.map((i) => i.id).sort()).toEqual([...ids, ...glassIds].sort());
    expect(IMAGES.filter((i) => i.treatment === "render").map((i) => i.id)).toEqual(glassIds);
  });

  for (const id of ids) {
    it(`${id}: file, size, header, prompt, alt, check`, () => {
      const rec = IMAGES.find((i) => i.id === id);
      if (!rec || rec.treatment === "render") throw new Error(`no AI record ${id}`);
      const webp = resolve(STATIC, `${id}.webp`);
      expect(rec.file).toBe(`/orv-274/${id}.webp`);
      expect(existsSync(webp)).toBe(true);
      expect(statSync(webp).size).toBeLessThanOrEqual(400 * 1024);
      const size = webpSize(readFileSync(webp));
      expect(size).toEqual({ w: rec.width, h: rec.height });
      expect(Math.max(size.w, size.h)).toBeLessThanOrEqual(1600);

      expect(rec.promptFile).toBe(`${id}.prompt.md`);
      const promptPath = resolve(STATIC, rec.promptFile);
      expect(existsSync(promptPath)).toBe(true);
      expect(promptOf(promptPath)).toBe(rec.prompt);

      expect(th.orvCanvas.image.alt[id as keyof typeof th.orvCanvas.image.alt]).toBeTruthy();
      expect(en.orvCanvas.image.alt[id as keyof typeof en.orvCanvas.image.alt]).toBeTruthy();
      expect(rec.treatment).toBe(TREATMENT[id]);

      expect(rec.check.subject.length).toBeGreaterThan(0);
      expect(rec.check.noText).toBe(true);
      expect(rec.check.licence.length).toBeGreaterThan(0);
      expect(rec.check.checkedBy.length).toBeGreaterThan(0);
      expect(rec.check.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(rec.generatedWith.length).toBeGreaterThan(0);
      expect(rec.generatedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(rec.termsUrl).toMatch(/^https:\/\//);

      if (id === "brand-hero") {
        expect(rec.check.noMarks).toEqual({ exactlyOne: true, matchesReference: true });
        expect(rec.reference).toBeTruthy();
        expect(rec.prompt.split("\n").some((l) => l.startsWith("The mark:"))).toBe(true);
      } else {
        expect(rec.check.noMarks).toBe(true);
        expect(rec.reference).toBeUndefined();
        const lines = rec.prompt.split("\n");
        if (SCENES.includes(id)) {
          // The four scenes' prompts (byte copies of the designer's v1) ban text and marks on their "Nothing else" line.
          const nothing = lines.find((l) => l.startsWith("Nothing else in the scene:"));
          expect(nothing, "Nothing else line").toBeDefined();
          expect(nothing).toContain("no text anywhere");
          expect(nothing).toContain("no brand marks");
        } else if (id === "scene-phone") {
          // The phone prompt (a byte copy of the designer's v1) bans marks on its Avoid line.
          const avoid = lines.find((l) => l.startsWith("Avoid:"));
          expect(avoid, "Avoid line").toBeDefined();
          expect(avoid).toContain("no logo");
          expect(avoid).toContain("no brand mark");
          expect(avoid).toContain("no text");
        } else {
          const constraints = lines.find((l) => l.startsWith("Constraints:"));
          expect(constraints, "Constraints line").toBeDefined();
          expect(constraints).toContain("No");
          expect(constraints).toContain("logos");
        }
      }
    });
  }

  it("gives a quad to the five scenes with a face, in 0 to 100 and convex", () => {
    expect(IMAGES.filter((i) => i.quad).map((i) => i.id)).toEqual([
      "scene-card",
      "scene-sign",
      "scene-poster",
      "scene-panel",
      "scene-badge",
    ]);
    for (const rec of IMAGES) {
      if (!rec.quad) continue;
      for (const [x, y] of rec.quad) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(100);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(100);
      }
      const t = turns(rec.quad);
      expect(t.every((v) => v > 0) || t.every((v) => v < 0), rec.id).toBe(true);
    }
  });

  it("gives the phone picture its device record: the boxes the design measured, in image px (row 4.1)", () => {
    const rec = IMAGES.find((i) => i.id === "scene-phone");
    expect(IMAGES.filter((i) => i.device).map((i) => i.id)).toEqual(["scene-phone"]);
    expect(rec?.quad).toBeUndefined();
    expect([rec?.width, rec?.height]).toEqual([800, 1600]);
    expect(rec?.device).toEqual({
      body: { x: 76, y: 119, w: 648, h: 1346 },
      screen: { x: 95, y: 138, w: 611, h: 1313 },
      radius: 80,
      island: { x: 332, y: 157, w: 137, h: 35 },
    });
    expect(rec && "generatedOn" in rec ? rec.generatedOn : "").toBe("2026-11-25");
    // The screen sits inside the body, and the pill is centred on the screen within 0.5 px.
    const d = rec?.device;
    if (!d) throw new Error("no device");
    expect(d.screen.x).toBeGreaterThan(d.body.x);
    expect(d.screen.x + d.screen.w).toBeLessThan(d.body.x + d.body.w);
    expect(d.island.x + d.island.w / 2).toBeCloseTo(d.screen.x + d.screen.w / 2, 0);
  });

  it("uses every image in a piece, a page or c-demo", () => {
    const used = new Set<string>();
    for (const p of PIECES) {
      const c = p.content;
      if (c.kind === "photo" || c.kind === "scene" || c.kind === "phone" || c.kind === "icon") {
        used.add(c.image);
      }
    }
    for (const n of NODES) if (n.body.kind === "demo") used.add(n.body.image);
    // The glass renders sit on the book's pages; the four scenes are the art of pages 36 to 48.
    for (const page of BOOK) for (const g of glassOf(page)) used.add(g);
    for (const art of Object.values(DATA.SCENE_ART)) used.add(art.image);
    used.add("scene-two-phones");
    expect([...used].sort()).toEqual([...ids, ...glassIds].sort());
  });
});

describe("orivilo canvas data, the colour demo (ORV-313 rows 6 and 8)", () => {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const distance = (a: string, b: string) =>
    Math.hypot(...rgb(a).map((v, i) => v - (rgb(b)[i] ?? 0)));
  /** The PALETTE entry nearest to a hex by straight RGB distance (demo-read-1, worked example W1). */
  const nearest = (hex: string) =>
    PALETTE.reduce((best, entry) =>
      distance(hex, entry.hex) < distance(hex, best.hex) ? entry : best,
    );

  it("holds the four points read from brand-hero, in reading order", () => {
    // The hex values are the means of the 11 x 11 squares read from the file by the design's script
    // (section 3); they are not the palette's own values.
    expect(DEMO_POINTS).toEqual([
      { n: 1, x: 14, y: 22, hex: "#8526CC", palette: "violet" },
      { n: 2, x: 29, y: 38, hex: "#E6DBDA", palette: "canvas" },
      { n: 3, x: 50, y: 55, hex: "#15131E", palette: "ink" },
      { n: 4, x: 86, y: 92, hex: "#7922C1", palette: "violet" },
    ]);
  });

  it("keeps every hex as # and six upper-case digits and every point inside the picture", () => {
    for (const point of DEMO_POINTS) {
      expect(point.hex, `point ${point.n} hex`).toMatch(/^#[0-9A-F]{6}$/);
      expect(point.x, `point ${point.n} x`).toBeGreaterThan(0);
      expect(point.x, `point ${point.n} x`).toBeLessThan(100);
      expect(point.y, `point ${point.n} y`).toBeGreaterThan(0);
      expect(point.y, `point ${point.n} y`).toBeLessThan(100);
    }
  });

  it("names for each point the palette colour nearest to its read hex", () => {
    for (const point of DEMO_POINTS) {
      expect(point.palette, `point ${point.n}`).toBe(nearest(point.hex).id);
      // A read value is not the palette's own: it was read from pixels, not typed to match.
      expect(
        PALETTE.map((p) => p.hex),
        `point ${point.n} is a read value`,
      ).not.toContain(point.hex);
    }
  });

  it("shows c-demo the brand photograph with its four points", () => {
    const demo = NODES.find((n) => n.id === "c-demo");
    expect(demo?.body).toEqual({ kind: "demo", image: "brand-hero", points: DEMO_POINTS });
    expect(demo?.open, "c-demo has no preview page").toBeUndefined();
  });

  it("has no id, record or alt key of colour-reference", () => {
    expect(IMAGES.map((i) => i.id)).not.toContain("colour-reference");
    for (const messages of [en, th]) {
      expect(Object.keys(messages.orvCanvas.image.alt)).not.toContain("colour-reference");
    }
    for (const file of ["colour-reference.webp", "colour-reference.prompt.md"]) {
      expect(existsSync(resolve(STATIC, file)), file).toBe(false);
    }
  });

  it("words the note and the near line in both languages", () => {
    expect(en.orvCanvas.demo.note).toBe(
      "Not in the product yet. Points 1 to 4 read the colours back from the brand photo, which AI made from ORIVILO's palette. Lime is not in it. The owner chose the violet; it was not read from a photo.",
    );
    expect(th.orvCanvas.demo.note).toBe(
      "ยังไม่มีในผลิตภัณฑ์ จุด 1 ถึง 4 อ่านสีกลับจากภาพแบรนด์ที่ AI สร้างจากชุดสีของ ORIVILO ในภาพไม่มีสีเขียวมะนาว และเจ้าของเลือกสีม่วงเอง ไม่ได้อ่านจากภาพ",
    );
    expect(en.orvCanvas.demo.near).toBe("≈ {name}");
    expect(th.orvCanvas.demo.near).toBe("≈ {name}");
  });
});

describe("orivilo canvas data, quad helper (spec row 40)", () => {
  const card = IMAGES.find((i) => i.id === "scene-card");
  const sign = IMAGES.find((i) => i.id === "scene-sign");
  const IMG = { w: 1254, h: 1254 };
  const CELL = { w: 246.4, h: 776 / 3 };
  const PAGE_CARD = { w: 276, h: 317 }; // page 11's card tile (row 3.3)
  const PAGE_SIGN = { w: 300, h: 317 }; // page 11's sign tile (row 3.3)
  const FACES = { card: { w: 350, h: 200 }, sign: { w: 600, h: 300 } };

  /** A projective map (row major, 9 values) applied to a point. */
  function apply(h: readonly number[], [x, y]: Pt): Pt {
    const w = (h[6] ?? 0) * x + (h[7] ?? 0) * y + (h[8] ?? 1);
    return [
      ((h[0] ?? 0) * x + (h[1] ?? 0) * y + (h[2] ?? 0)) / w,
      ((h[3] ?? 0) * x + (h[4] ?? 0) * y + (h[5] ?? 0)) / w,
    ];
  }
  const near = (a: Pt, b: Pt) => {
    expect(Math.abs(a[0] - b[0])).toBeLessThanOrEqual(0.01);
    expect(Math.abs(a[1] - b[1])).toBeLessThanOrEqual(0.01);
  };
  const corners = (f: { w: number; h: number }): Pt[] => [
    [0, 0],
    [f.w, 0],
    [f.w, f.h],
    [0, f.h],
  ];

  it("covers a tile with the larger scale, centred", () => {
    expect(coverCrop({ w: 246.4, h: 776 / 3 }, IMG).s).toBeCloseTo(776 / 3 / 1254, 9);
    const wide = coverCrop({ w: 200, h: 100 }, { w: 100, h: 100 });
    expect(wide).toEqual({ s: 2, dx: 0, dy: -50 });
    const tall = coverCrop({ w: 100, h: 200 }, { w: 100, h: 100 });
    expect(tall).toEqual({ s: 2, dx: -50, dy: 0 });
    // A non-square image: x scales by the width, y by the height (the two scenes are square).
    const q = quadInTile(
      [
        [50, 50],
        [100, 50],
        [100, 100],
        [50, 100],
      ],
      { w: 100, h: 100 },
      { w: 200, h: 100 },
    );
    expect(q[0]).toEqual([50, 50]);
    expect(q[2]).toEqual([150, 100]);
  });

  it("maps the face corners onto the card and sign tile quads within 0.01 px", () => {
    for (const [rec, face, tile] of [
      [card, FACES.card, CELL],
      [card, FACES.card, PAGE_CARD],
      [sign, FACES.sign, CELL],
      [sign, FACES.sign, PAGE_SIGN],
    ] as const) {
      if (!rec?.quad) throw new Error("no quad");
      const target = quadInTile(rec.quad, tile, IMG);
      const h = homography(face, target);
      expect(h).toHaveLength(9);
      expect(h[8]).toBe(1);
      corners(face).forEach((p, i) => near(apply(h, p), target[i] as Pt));
    }
  });

  it("maps a square onto a known trapezoid", () => {
    const trapezoid: Quad = [
      [20, 0],
      [80, 0],
      [100, 100],
      [0, 100],
    ];
    const h = homography({ w: 100, h: 100 }, trapezoid);
    corners({ w: 100, h: 100 }).forEach((p, i) => near(apply(h, p), trapezoid[i] as Pt));
    // The centre of the square lands on the centre line, nearer the narrow (far) top edge.
    const centre = apply(h, [50, 50]);
    expect(centre[0]).toBeCloseTo(50, 6);
    expect(centre[1]).toBeCloseTo(37.5, 6);
  });

  it("gives placeOnQuad as a matrix3d whose 16 numbers map the same corners", () => {
    if (!card?.quad || !sign?.quad) throw new Error("no quad");
    for (const [rec, face, tile] of [
      [card, FACES.card, CELL],
      [sign, FACES.sign, PAGE_SIGN],
    ] as const) {
      if (!rec.quad) throw new Error("no quad");
      const css = placeOnQuad(rec.quad, face, tile, IMG);
      const match = /^matrix3d\(([^)]+)\)$/.exec(css);
      expect(match).not.toBeNull();
      const m = (match?.[1] ?? "").split(",").map(Number);
      expect(m).toHaveLength(16);
      const target = quadInTile(rec.quad, tile, IMG);
      corners(face).forEach(([x, y], i) => {
        const w = (m[3] ?? 0) * x + (m[7] ?? 0) * y + (m[15] ?? 1);
        near(
          [
            ((m[0] ?? 0) * x + (m[4] ?? 0) * y + (m[12] ?? 0)) / w,
            ((m[1] ?? 0) * x + (m[5] ?? 0) * y + (m[13] ?? 0)) / w,
          ],
          target[i] as Pt,
        );
      });
    }
  });

  it("gives the W5 table in tile px for the board cell and book page 11", () => {
    if (!card?.quad || !sign?.quad) throw new Error("no quad");
    const W5: [Quad, { w: number; h: number }, number[]][] = [
      [card.quad, CELL, [50.0, 102.69, 181.92, 82.26, 197.44, 159.08, 64.74, 176.41]],
      [sign.quad, CELL, [37.06, 83.55, 208.04, 62.34, 208.04, 184.17, 37.06, 167.62]],
      [card.quad, PAGE_CARD, [48.29, 125.85, 209.96, 100.81, 228.98, 194.96, 66.36, 216.19]],
      [sign.quad, PAGE_SIGN, [44.44, 102.39, 253.98, 76.4, 253.98, 225.7, 44.44, 205.42]],
    ];
    for (const [quad, tile, expected] of W5) {
      const got = quadInTile(quad, tile, IMG).flatMap((p) => [...p]);
      got.forEach((v, i) => expect(Math.abs(v - (expected[i] ?? 0))).toBeLessThanOrEqual(0.01));
      for (const [x, y] of quadInTile(quad, tile, IMG)) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(tile.w);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(tile.h);
      }
    }
  });
});

describe("orivilo canvas data, art (spec row 41)", () => {
  const art = allArt();

  it("sets every k between 0.7 and 5 (the numerals of page 51 are k 0.73, design D-51)", () => {
    const withK = art.filter(({ line }) => "k" in line.size);
    expect(withK.length).toBeGreaterThan(10);
    for (const { where, line } of withK) {
      const k = "k" in line.size ? line.size.k : 0;
      expect(k, where).toBeGreaterThanOrEqual(0.7);
      expect(k, where).toBeLessThanOrEqual(5);
    }
  });

  it("gives Thai lines no leading other than display", () => {
    const thai = art.filter(({ line }) =>
      ("data" in line.text ? line.text.data : textOf(th, line.text)).match(THAI),
    );
    expect(thai.length).toBeGreaterThan(3);
    for (const { where, line } of thai) {
      if ("data" in line.text) expect(line.leading ?? "display", where).toBe("display");
    }
  });

  it("uses leading 1.05 on the titles of pages 1, 4 and 37 and on the art of the poster, the panel and the badge (design D-01, D-04, D-37, 15.2.3)", () => {
    const hits = art.filter(({ line }) => line.leading === 1.05).map(({ where }) => where);
    expect(hits).toEqual(["page 1 line 0", "page 4 line 1", "page 37 line 1"]);
    const scenes = Object.values(DATA.SCENE_ART).flatMap((a) =>
      a.texts.flatMap((t) => t.lines.filter((l) => l.leading === 1.05)),
    );
    expect(scenes).toHaveLength(3);
  });

  it("holds no colour value in PIECES, BOOK or BOARDS: every paint is a token name", () => {
    const text = JSON.stringify([PIECES, BOOK, BOARDS]);
    expect(text).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(text).not.toMatch(/\b(rgb|rgba|hsl|hsla|oklch)\(/i);
  });

  /**
   * The hex a paint resolves to under the brand profile `orivilo` (book-paper-1): the art's floods
   * and inks keep their own mode, and the art draws under the brand's set, not the Studio's.
   */
  const brandTokens = BRAND_PROFILES[0]?.tokens ?? tokens;
  const hexOfPaint = (paint: Paint): string => {
    const token = brandTokens.get("semantic", paint.token);
    if (!token) throw new RangeError(`no semantic token ${paint.token}`);
    return String(brandTokens.resolve(token, paint.mode).value);
  };

  it("resolves the paper under the brand profile: #F4F4F0, where the Studio's own set reads #F4F4F4", () => {
    expect(BRAND_PROFILES[0]?.id).toBe("orivilo");
    expect(hexOfPaint(PAPER).toUpperCase()).toBe("#F4F4F0");
    const studio = tokens.get("semantic", PAPER.token);
    expect(String(studio && tokens.resolve(studio, PAPER.mode).value).toUpperCase()).toBe(
      "#F4F4F4",
    );
  });

  /** Every art line with the flood it sits on: a piece's flood, a page's ground, a field's swatch. */
  function linesOnFloods(): { where: string; line: ArtText; flood: string }[] {
    const out: { where: string; line: ArtText; flood: string }[] = [];
    for (const p of PIECES) {
      const c = p.content;
      if (c.kind !== "type" && c.kind !== "lines") continue;
      c.lines.forEach((line, i) =>
        out.push({ where: `piece ${p.id} line ${i}`, line, flood: hexOfPaint(p.flood) }),
      );
    }
    // A v1.6 page: every `ArtText` of its content on the nearest `flood` above it, else on the page's ground.
    const onFloods = (value: unknown, flood: string, found: { line: ArtText; flood: string }[]) => {
      if (Array.isArray(value)) {
        for (const item of value) onFloods(item, flood, found);
        return;
      }
      if (typeof value !== "object" || value === null) return;
      if ("text" in value && "size" in value && "ink" in value) {
        found.push({ line: value as ArtText, flood });
        return;
      }
      const own = (value as { flood?: Paint }).flood;
      // A field of page 27 names a palette colour (a data colour), never a paint.
      const swatch = (value as { colour?: PaletteId }).colour;
      const next =
        own && "token" in own ? hexOfPaint(own) : swatch !== undefined ? paletteHex(swatch) : flood;
      for (const item of Object.values(value)) onFloods(item, next, found);
    };
    for (const page of BOOK.filter((p) => p.content)) {
      const found: { line: ArtText; flood: string }[] = [];
      onFloods(page.content, hexOfPaint(page.ground as Paint), found);
      found.forEach(({ line, flood }, i) =>
        out.push({ where: `page ${page.n} line ${i}`, line, flood }),
      );
    }
    // The art laid on a scene: every line on the deep ground the art draws, the glow aside.
    for (const art of Object.values(SCENE_ART))
      art.texts.forEach((t, i) =>
        t.lines.forEach((line, j) =>
          out.push({
            where: `scene art ${art.id} text ${i} line ${j}`,
            line,
            flood: hexOfPaint(DATA.BOARD_DARK),
          }),
        ),
      );
    return out;
  }

  // The contrast script reads one boundary's pairs; the art mixes modes (a light ink on a palette
  // hex), so the pairs it sets are checked here (review R1-5).
  it("reads every art line at 4.5 or more on the flood it sits on", () => {
    const pairs = linesOnFloods();
    expect(pairs.length).toBeGreaterThan(150);
    for (const { where, line, flood } of pairs) {
      // A decorative numeral is the one line below 4.5 : 1, kept as the page has it (design 9, item 3).
      if (line.decorative) continue;
      const ratio = contrastRatio(hexOfPaint(line.ink), flood);
      expect(ratio, `${where}: ${hexOfPaint(line.ink)} on ${flood}`).toBeGreaterThanOrEqual(4.5);
      if (line.accent) {
        const accent = contrastRatio(hexOfPaint(line.accent.ink), flood);
        expect(accent, `${where} accent`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("names every paint with a token and a mode", () => {
    const paints: unknown[] = [];
    JSON.stringify([PIECES, BOOK], (_k, v: unknown) => {
      if (typeof v === "object" && v !== null && "token" in v) paints.push(v);
      return v;
    });
    expect(paints.length).toBeGreaterThan(30);
    for (const p of paints) {
      expect(p).toMatchObject({
        token: expect.any(String),
        mode: expect.stringMatching(/^(light|dark)$/),
      });
    }
  });
});

describe("orivilo canvas data, the scene lockups are images of generated files (ORV-308, rows 1 and 3)", () => {
  const scenes = PIECES.flatMap((p) =>
    p.content.kind === "scene" ? [{ id: p.id, ...p.content }] : [],
  );

  it("has a generated lockup for the card and the sign, and no other scene", () => {
    expect(scenes.map((s) => s.id)).toEqual(["card", "sign"]);
    expect(SCENE_LOCKUPS.map((l) => l.id)).toEqual(["card", "sign"]);
  });

  it.each(scenes)(
    "$id: the file, the width, the tone and the mode follow the scene record",
    (scene) => {
      const generated = SCENE_LOCKUPS.find((l) => l.id === scene.id);
      expect(generated, `${scene.id} lockup`).toBeDefined();
      expect(generated?.width).toBeCloseTo(scene.lockup.width * scene.face.w, 9);
      expect(generated?.tone).toBe(scene.lockup.tone);
      expect(generated?.mode).toBe(scene.lockup.mode);
      expect(scene.lockup.file).toBe(`/orv-274/${generated?.path.split("/").pop()}`);
    },
  );

  it.each(scenes)(
    "$id: the committed file is the lockup at the record's size and tone",
    (scene) => {
      const file = resolve(STATIC, scene.lockup.file.replace("/orv-274/", ""));
      expect(existsSync(file)).toBe(true);
      const svg = readFileSync(file, "utf8");
      const width = scene.lockup.width * scene.face.w;
      expect(svg).toMatch(/^<svg [^>]*data-kind="horizontal"/);
      expect(svg).toContain(`data-tone="${scene.lockup.tone}"`);
      expect(Number(/ width="([\d.]+)"/.exec(svg)?.[1])).toBeCloseTo(width, 1);
      expect(Number(/ height="([\d.]+)"/.exec(svg)?.[1])).toBeCloseTo((width * 150) / 663, 1);
      // The colours sit inside the file: an image does not read the page's custom properties.
      expect(svg).toContain("<style>");
      expect(svg).not.toContain("var(--");
    },
  );
});

describe("the In use board and brandbook part 03 (spec ORV-309 rows 11, 12, 13 and 14)", () => {
  const source = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.tsx"), "utf8");
  const between = (from: string, to: string) => {
    const a = source.indexOf(from);
    const b = source.indexOf(to);
    expect(a, from).toBeGreaterThanOrEqual(0);
    expect(b, to).toBeGreaterThan(a);
    return source.slice(a, b);
  };
  // The code of the digital pieces (A, B, C, E) and the icon glyph table.
  const pieces = between("const ICON_BY_NAME", "/** A board at 1280 x 800");
  // The phone picture's own drawing (row 4.2) holds the one `img` and the one inline corner of the
  // digital pieces; the screens laid on it are held to the same guards as the rest.
  const scene = between("function PhoneScene", "function PhonePiece");
  const digital = pieces.replace(scene, "");
  // The phone's own screen (ORV-312): its graph, its body and the screen, up to PhoneScene's comment.
  const phoneBoard = between("function phoneGraph", "/**\n * The one device");

  /**
   * Every way a digital piece could show an image of a page or an app, or call a model or an image
   * service: an img tag, a picture tag, an svg image tag, a next/image Image, a CSS url() or
   * backgroundImage, a fetch call, a request object, an OpenRouter name, a new Image().
   */
  const IMAGE_FORMS: [string, RegExp][] = [
    ["img tag", /<img\b/],
    ["picture tag", /<picture\b/],
    ["svg image tag", /<image\b/],
    ["next/image Image", /<Image\b/],
    ["css url()", /\burl\(/],
    ["backgroundImage style", /\bbackground-?[iI]mage\b/],
    ["fetch call", /\bfetch\s*\(/],
    ["XMLHttpRequest", /\bXMLHttpRequest\b/],
    ["openrouter name", /openrouter/i],
    ["new Image()", /\bnew\s+Image\s*\(/],
  ];
  const imageForm = (text: string) => IMAGE_FORMS.filter(([, re]) => re.test(text)).map(([n]) => n);

  it("draws no image of a page or an app and calls no model or image service (canvas-image-1)", () => {
    expect(imageForm(digital)).toEqual([]);
    // Each form is a red sample of the guard.
    const samples: Record<string, string> = {
      "img tag": '<img src="/shot.png" />',
      "picture tag": "<picture><source /></picture>",
      "svg image tag": '<svg><image href="/shot.png" /></svg>',
      "next/image Image": '<Image src="/shot.png" alt="" />',
      "css url()": 'style={{ background: "url(/shot.png)" }}',
      "backgroundImage style": "style={{ backgroundImage: shot }}",
      "fetch call": 'await fetch("/api/image")',
      XMLHttpRequest: "new XMLHttpRequest()",
      "openrouter name": 'const host = "https://openrouter.ai"',
      "new Image()": "const shot = new Image()",
    };
    expect(Object.keys(samples).sort()).toEqual(IMAGE_FORMS.map(([n]) => n).sort());
    for (const [name, sample] of Object.entries(samples)) {
      expect(imageForm(sample), name).toContain(name);
    }
  });

  it("holds no intent button in the window, the icon or the share card, and one in the phone's screen", () => {
    expect(countIntent(digital.replace(phoneBoard, ""))).toBe(0);
    expect(countIntent(phoneBoard)).toBe(1);
    expect(countIntent(scene)).toBe(0);
    // The phone's screen holds one; the book's intent span (pages 30 and 31) holds the other.
    expect(countIntent(source)).toBeLessThanOrEqual(2);
  });

  /**
   * What the phone's screen must not hold (ORV-312 phone-board-1, rows 3 and 4): the landing, a view
   * that depends on a measure, a fit or an effect. Forms blocked: the `OriviloLanding` component in
   * JSX and as a call, `setViewport`, a `fitView(` call and `fitView` left on, `useEffect`,
   * `useLayoutEffect`, `useReactFlow` (the handle of a view call) and `ResizeObserver`.
   */
  const VIEW_FORMS: [string, RegExp][] = [
    ["OriviloLanding in JSX", /<OriviloLanding\b/],
    ["OriviloLanding as a call", /\bOriviloLanding\s*\(/],
    ["setViewport", /\bsetViewport\b/],
    ["fitView call", /\bfitView\s*\(/],
    ["fitView on", /\bfitView\s*(?:=\s*\{\s*true\s*\}|(?=[\s/>]))/],
    ["useEffect", /\buseEffect\b/],
    ["useLayoutEffect", /\buseLayoutEffect\b/],
    ["useReactFlow", /\buseReactFlow\b/],
    ["ResizeObserver", /\bResizeObserver\b/],
  ];
  const viewForm = (text: string) => VIEW_FORMS.filter(([, re]) => re.test(text)).map(([n]) => n);

  it("builds the phone's screen from catalog parts, placed by number, with no landing, fit or effect (phone-board-1)", () => {
    expect(viewForm(phoneBoard)).toEqual([]);
    const samples: Record<string, string> = {
      "OriviloLanding in JSX": "<OriviloLanding lang={locale} />",
      "OriviloLanding as a call": "OriviloLanding({ lang })",
      setViewport: "flow.setViewport({ x: 0, y: 0, zoom: 1 })",
      "fitView call": "void flow.fitView()",
      "fitView on": '<CanvasBoard fitView variant="present" />',
      useEffect: "useEffect(() => undefined, [])",
      useLayoutEffect: "useLayoutEffect(() => undefined, [])",
      useReactFlow: "const flow = useReactFlow()",
      ResizeObserver: "new ResizeObserver(measure)",
    };
    expect(Object.keys(samples).sort()).toEqual(VIEW_FORMS.map(([n]) => n).sort());
    for (const [name, sample] of Object.entries(samples)) {
      expect(viewForm(sample), name).toContain(name);
    }
    // The catalog parts of design rows 1 to 4, and the board's own settings (row 3).
    expect(phoneBoard).toMatch(/<TopNavigation\b/);
    expect(phoneBoard).toMatch(/items=\{\[\]\}/);
    expect(phoneBoard).toMatch(/<Logo kind="horizontal" height=\{20\}/);
    expect(phoneBoard).toMatch(/<Avatar\b/);
    expect(phoneBoard).toMatch(/<CanvasBoard\b/);
    expect(phoneBoard).toMatch(/variant="present"/);
    expect(phoneBoard).toMatch(/fitView=\{false\}/);
    expect(phoneBoard).toMatch(/chrome=\{false\}/);
    expect(phoneBoard).toMatch(/minimap=\{false\}/);
    expect(phoneBoard).toMatch(/<TrueHandles\b/);
    expect(phoneBoard).toMatch(/variant="intent" size="lg"/);
    expect(phoneBoard).toMatch(/data-design-profile="neutral" data-mode="light"/);
  });

  it("holds the one phone picture in PhoneScene and no image inside the live screens (design row 4.4)", () => {
    // PhoneScene: one img, its src from the record, its corner from the record, no other image form.
    expect(scene.match(/<img\b/g)).toHaveLength(1);
    expect(scene).toMatch(/src=\{record\.file\}/);
    expect(scene.match(/borderRadius/g)).toHaveLength(1);
    expect(scene).toMatch(/borderRadius: view\.radius/);
    expect(scene).toMatch(/maxWidth: "none"/);
    expect(scene).toMatch(/data-phone-screen=""/);
    expect(scene).toMatch(/data-island=""/);
    expect(scene).toMatch(/missing\.has\(image\)/);
    expect(imageForm(scene.replace(/<img\b/, ""))).toEqual([]);
    // Only a scale and a translate: the picture is a straight-on view.
    expect(scene).not.toMatch(/perspective|matrix3d|rotate/);
    // The screens: the landing and the home screen draw no picture of their own.
    const screens = between("function PhonePiece", "function SharePiece");
    expect(imageForm(screens)).toEqual([]);
    expect(screens.match(/<PhoneScene\b/g)).toHaveLength(2);
  });

  it("draws no raw radius, shadow, colour or font in the digital pieces (C5)", () => {
    expect(digital).not.toMatch(
      /\bborderRadius\b|\bboxShadow\b|#[0-9a-fA-F]{3,8}\b|rgba?\(|fontFamily/,
    );
    expect(digital).not.toMatch(/rounded-\[|shadow-\[|bg-\[|text-\[|font-\[/);
  });

  it("gives the pill rounded-round and the icon, its slots and the browser rounded-container, no shadow on the phones (C5)", () => {
    const phone = between("function PhonePiece", "function HomeScreenPiece");
    const home = between("function HomeScreenPiece", "function SharePiece");
    // The window's tab strip and toolbar are `BrowserBar` (the app icon page draws it too), then the window.
    const browser = between("function BrowserBar", "function PhoneScene");
    // The body is the picture: no overlay radius and no shadow token on a phone.
    expect(scene).toMatch(/className="absolute rounded-round"/);
    expect(phone + home + scene).not.toMatch(/rounded-overlay|shadow-overlay|shadow-/);
    // The slots clip, the icon centres its mark; both are rounded-container.
    expect(home).toMatch(/className="absolute overflow-hidden rounded-container"/);
    expect(home).toMatch(/className="absolute flex items-center justify-center rounded-container"/);
    expect(home).toMatch(/<Skeleton shape="block"/);
    // Row F7: the frame's edge is `surface.hover`, its strip is its own ground, never `border.subtle`.
    expect(browser).toMatch(/rounded-container border border-surface-hover bg-surface-board/);
    // The bar's tab and toolbar stand on the card, and the toolbar's own bottom line (which drew nothing) is gone.
    const bar = between("function BrowserBar", "function BrowserWindow");
    expect(bar).toMatch(/rounded-t-media bg-surface-card/);
    expect(bar).toMatch(/shrink-0 items-center gap-4 bg-surface-card/);
    expect(bar).not.toMatch(/border/);
    expect(browser).toMatch(/rounded-t-media/);
    expect(browser).toMatch(/rounded-control/);
  });

  it("builds the window from the Studio's own parts: TopNavigation and the live CanvasBoard", () => {
    const browser = between("function BrowserWindow", "function PhoneScene");
    expect(browser).toMatch(/<TopNavigation\b/);
    expect(browser).toMatch(/<CanvasBoard\b/);
    expect(browser).toMatch(/heroGraph\(/);
    expect(browser).toMatch(/heroBody\(/);
    expect(browser).toMatch(/n\.id === "pos"/); // the Positioning node is the selected one
    expect(browser).toMatch(/<Avatar\b/);
    expect(browser).toMatch(/<Logo kind="mark"/);
    expect(browser).toMatch(/<Logo kind="horizontal"/);
  });

  it("keeps the English and Thai In use keys the same, with the lockup and ink tiles' keys gone", () => {
    const keys = (m: typeof en) => Object.keys(m.orvCanvas.use).sort();
    expect(keys(th)).toEqual(keys(en));
    for (const key of [
      "window",
      "windowSub",
      "icon",
      "iconSub",
      "share",
      "shareSub",
      "shareTagline",
      "studioName",
    ]) {
      expect(en.orvCanvas.use, key).toHaveProperty(key);
      expect(th.orvCanvas.use, key).toHaveProperty(key);
    }
    for (const key of ["lockup", "ink", "inkSub", "start"]) {
      expect(en.orvCanvas.use, key).not.toHaveProperty(key);
      expect(th.orvCanvas.use, key).not.toHaveProperty(key);
    }
  });

  it("words the captions and the notes as the design's copy table gives them", () => {
    const e = en.orvCanvas.use;
    const t = th.orvCanvas.use;
    expect([e.window, e.windowSub]).toEqual([
      "The app in a browser",
      "Mockup: the real board screen with ORIVILO's own example board.",
    ]);
    expect([e.icon, e.iconSub]).toEqual([
      "App icon on a home screen",
      "Mockup: a drawn home screen with the real mark, on an AI phone picture.",
    ]);
    expect([e.share, e.shareSub]).toEqual(["Link share card", "Drawn from the logo geometry."]);
    expect([e.studioName]).toEqual(["Studio"]);
    expect([t.window, t.windowSub]).toEqual([
      "แอปในเบราว์เซอร์",
      "ม็อกอัป: หน้ากระดานจริง กับกระดานตัวอย่างของ ORIVILO เอง",
    ]);
    expect([t.icon, t.iconSub]).toEqual([
      "ไอคอนแอปบนหน้าจอโฮม",
      "ม็อกอัป: หน้าจอโฮมที่วาดขึ้นพร้อมโลโก้จริง วางบนภาพโทรศัพท์ที่สร้างด้วย AI",
    ]);
    expect([t.share, t.shareSub]).toEqual(["การ์ดเมื่อแชร์ลิงก์", "วาดจากโครงสร้างของโลโก้"]);
    expect([t.studioName]).toEqual(["สตูดิโอ"]);
    // The layout grid's title and the icon set specimen's two lines left with page 11.
    for (const key of ["grid", "icons", "iconsNote"]) {
      expect(e, key).not.toHaveProperty(key);
      expect(t, key).not.toHaveProperty(key);
    }
    for (const line of [...Object.values(e), ...Object.values(t)]) {
      expect(line).not.toContain(MIDDOT);
      expect(line).not.toContain(EM_DASH);
    }
  });

  it("gives every In use piece a caption and a second line that exist in both languages", () => {
    for (const piece of PIECES.filter((p) => p.board === "inUse")) {
      for (const key of [piece.caption, piece.second]) {
        const [, leaf] = key.split(".");
        expect(en.orvCanvas.use, key).toHaveProperty(leaf ?? "");
        expect(th.orvCanvas.use, key).toHaveProperty(leaf ?? "");
      }
    }
  });

  it("keeps the brand's data lines out of the catalog: name, address, clock, browser size", () => {
    expect([BRAND_NAME, ADDRESS, CLOCK]).toEqual(["ORIVILO", "orivilo.vercel.app", "9:41"]);
    expect(BROWSER).toEqual({ w: 1180, h: 600 });
  });
});

describe("piece C and the window's board (spec ORV-309 rows 11 and 12, design rows 3.1 and 3.2)", () => {
  it("draws the home screen at a phone's true scale: 60 on 390, 4 x 5 slots, the app at column 1, row 1", () => {
    const c = PIECES.find((p) => p.id === "icon")?.content;
    if (c?.kind !== "icon") throw new Error("no icon piece");
    expect(c.image).toBe("scene-phone");
    expect(c.inset).toBe(0.065);
    // The old drawing fields leave: the body, the screen, the clock and the pill come from the record.
    for (const gone of ["screen", "bezel", "clock", "island"]) expect(c).not.toHaveProperty(gone);
    expect(c.grid).toEqual({
      cols: 4,
      rows: 5,
      icon: 60,
      start: 24,
      pitch: [94, 100],
      top: 72,
      gap: 6,
    });
    expect(c.app).toEqual({ col: 1, row: 1, mark: 0.62 });
    // The columns sit at 24, 118, 212 and 306 and the end inset is 24 too; the icon is 15.4%.
    const columns = [0, 1, 2, 3].map((i) => c.grid.start + i * c.grid.pitch[0]);
    expect(columns).toEqual([24, 118, 212, 306]);
    expect(390 - (306 + c.grid.icon)).toBe(c.grid.start);
    expect(c.grid.icon / 390).toBeCloseTo(0.154, 3);
    // Rows 0 to 3 are whole (row 3 ends at 432); row 4 starts at 472 and is clipped.
    expect(c.grid.top + 3 * c.grid.pitch[1] + c.grid.icon).toBe(432);
    expect(c.grid.top + 4 * c.grid.pitch[1]).toBe(472);
  });

  it("places the phone picture and its screen in each tile as the design's table does (row 4.2)", () => {
    const rec = IMAGES.find((i) => i.id === "scene-phone");
    if (!rec?.device) throw new Error("no device");
    const img = { w: rec.width, h: rec.height };
    const near = (a: number, b: number) => expect(a).toBeCloseTo(b, 1);
    const inset = { inset: 0.065 } as const;
    const rows = [
      {
        name: "B board",
        tile: { w: 246.4, h: 529.33 },
        crop: "whole",
        s: 0.33083,
        at: [-9.13, 0],
        screen: [22.3, 45.65, 202.14, 434.38],
        corner: 26.5,
        k: 0.5183,
      },
      {
        name: "C board",
        tile: { w: 246.4, h: 258.67 },
        crop: inset,
        s: 0.33082,
        at: [-9.13, -23.35],
        screen: [22.3, 22.3, 202.14, 434.36],
        corner: 26.5,
        k: 0.5183,
      },
      {
        name: "B page 11",
        tile: { w: 300, h: 646 },
        crop: "whole",
        s: 0.40375,
        at: [-11.5, 0],
        screen: [26.86, 55.72, 246.69, 530.12],
        corner: 32.3,
        k: 0.6325,
      },
      {
        name: "C page 11",
        tile: { w: 300, h: 317 },
        crop: inset,
        s: 0.40278,
        at: [-11.11, -28.43],
        screen: [27.15, 27.15, 246.1, 528.85],
        corner: 32.2,
        k: 0.631,
      },
    ] as const;
    for (const row of rows) {
      const v = phoneView(row.tile, img, rec.device, row.crop);
      expect(v.s, row.name).toBeCloseTo(row.s, 3);
      near(v.picture.x, row.at[0]);
      near(v.picture.y, row.at[1]);
      near(v.screen.x, row.screen[0]);
      near(v.screen.y, row.screen[1]);
      near(v.screen.w, row.screen[2]);
      near(v.screen.h, row.screen[3]);
      near(v.radius, row.corner);
      expect(v.k, row.name).toBeCloseTo(row.k, 3);
      // The picture covers its tile, so no violet seam shows at an edge.
      expect(v.picture.x, row.name).toBeLessThanOrEqual(0.01);
      expect(v.picture.y, row.name).toBeLessThanOrEqual(0.01);
      expect(v.picture.x + v.picture.w, row.name).toBeGreaterThanOrEqual(row.tile.w - 0.01);
      expect(v.picture.y + v.picture.h, row.name).toBeGreaterThanOrEqual(row.tile.h - 0.01);
    }
    // The design box is 390 wide, 838.1 high, and the pill sits at 151.3, 12.1, 87.4 x 22.3.
    const b = phoneView({ w: 246.4, h: 529.33 }, img, rec.device, "whole");
    expect(b.design.w).toBe(390);
    near(b.design.h, 838.1);
    const pill = [b.island.x, b.island.y, b.island.w, b.island.h].map(
      (n) => Math.round(n * 10) / 10,
    );
    expect(pill).toEqual([151.3, 12.1, 87.4, 22.3]);
    // The two board phones are one device at one scale.
    const c = phoneView({ w: 246.4, h: 258.67 }, img, rec.device, inset);
    expect(c.s).toBeCloseTo(b.s, 3);
  });

  it("gives the window's board its own positions for the six nodes of the landing's graph", () => {
    const words = messagesFor("en").oriviloLanding.board;
    const ids = heroGraph(words, false).nodes.map((n) => n.id);
    expect(Object.keys(WINDOW_AT).sort()).toEqual([...ids].sort());
    expect(WINDOW_AT).toEqual({
      brief: [0, 180],
      pos: [300, 160],
      logo: [640, 0],
      colour: [640, 324],
      guide: [920, 120],
      product: [1240, 172],
    });
    // Logo (290 high in the edit view) and Colour stack in one column with a gap of 32 or more.
    const [, logoY] = WINDOW_AT["logo"] as Pt;
    const [, colourY] = WINDOW_AT["colour"] as Pt;
    expect(WINDOW_AT["logo"]?.[0]).toBe(WINDOW_AT["colour"]?.[0]);
    expect(colourY - (logoY + 290)).toBeGreaterThanOrEqual(32);
    // The landing's own hero keeps its positions.
    const hero = Object.fromEntries(
      heroGraph(words, false).nodes.map((n) => [n.id, [n.position.x, n.position.y]]),
    );
    expect(hero).toEqual({
      brief: [0, 112],
      pos: [300, 84],
      logo: [640, 0],
      colour: [640, 250],
      guide: [920, 84],
      product: [1240, 96],
    });
  });
});

describe("the chapter camera, a pure function of the chapter and the board (spec ORV-309 C12)", () => {
  const board = { w: 1440, h: 900 - 64 };
  const cover = 96; // the dock and the task bar, from the pane's bottom
  const bounds = { x: 1500, y: 320, w: 900, h: 560 };
  const view = (b = bounds, size = board, c = cover, pad: number = VIEW_PAD.chapter) =>
    chapterViewport(b, size, c, pad, DOCK_MARGIN);
  /** Where the bounds land on the board under a view. */
  const landed = (v: ReturnType<typeof view>, b = bounds) => ({
    left: b.x * v.zoom + v.x,
    top: b.y * v.zoom + v.y,
    right: (b.x + b.w) * v.zoom + v.x,
    bottom: (b.y + b.h) * v.zoom + v.y,
  });

  it("is the same view for the same chapter and board, and holds the zoom between 0.25 and 1", () => {
    expect(view()).toEqual(view());
    expect([VIEW_ZOOM.min, VIEW_ZOOM.max]).toEqual([0.25, 1]);
    expect(view({ x: 0, y: 0, w: 100, h: 80 }).zoom).toBe(1); // a small chapter is never magnified
    expect(view({ x: 0, y: 0, w: 90000, h: 70000 }).zoom).toBe(0.25); // a huge one stops at the floor
  });

  it("puts the whole chapter inside the board, its bottom DOCK_MARGIN or more above the dock", () => {
    expect(DOCK_MARGIN).toBeGreaterThanOrEqual(16);
    const sizes = [
      { w: 1440, h: 836 },
      { w: 1024, h: 600 },
      { w: 390, h: 700 },
    ];
    const chapters = [bounds, { x: 0, y: 0, w: 1200, h: 900 }, { x: -300, y: 40, w: 700, h: 300 }];
    for (const size of sizes) {
      for (const b of chapters) {
        const l = landed(view(b, size), b);
        const dockTop = size.h - cover;
        expect(l.left, `${size.w} left`).toBeGreaterThanOrEqual(0);
        expect(l.top, `${size.w} top`).toBeGreaterThanOrEqual(0);
        expect(l.right, `${size.w} right`).toBeLessThanOrEqual(size.w);
        expect(l.bottom, `${size.w} bottom`).toBeLessThanOrEqual(dockTop - 16);
      }
    }
  });

  it("centres the chapter in the room above the dock, inside the side and top padding", () => {
    const l = landed(view());
    const pad = VIEW_PAD.chapter;
    const side = Math.floor((board.w - board.w / (1 + pad)) / 2);
    expect(l.left - 0).toBeGreaterThanOrEqual(side - 1);
    expect(board.w - l.right).toBeGreaterThanOrEqual(side - 1);
    const above = l.top;
    const below = board.h - cover - DOCK_MARGIN - l.bottom;
    expect(above).toBeGreaterThanOrEqual(0);
    expect(below).toBeGreaterThanOrEqual(-0.001);
  });

  it("gives the numbers of the design: 8 and 20 of 100 padding, the room above the dock, the centring", () => {
    expect(VIEW_PAD).toEqual({ chapter: 0.08, overview: 0.2 });
    // 1440 x 836, dock 96: side padding 53, top 30, room 1334 x 656 (836 - 60 - 96 - 24).
    const tall = view({ x: 1000, y: 200, w: 2000, h: 1000 });
    expect(tall.zoom).toBeCloseTo(0.656, 3); // the height limits: 656 / 1000
    expect(tall.x).toBeCloseTo(53 + (1334 - 2000 * 0.656) / 2 - 1000 * 0.656, 1);
    expect(tall.y).toBeCloseTo(30 - 200 * 0.656, 1);
    // A wide, low chapter is limited by the width and centred in the room's height.
    const wide = view({ x: 0, y: 0, w: 2000, h: 400 });
    expect(wide.zoom).toBeCloseTo(1334 / 2000, 3);
    expect(wide.x).toBeCloseTo(53, 1);
    expect(wide.y).toBeCloseTo(30 + (656 - 400 * (1334 / 2000)) / 2, 1);
    // The overview pads 20 of 100: side 120, top 69, room 1200 x 578.
    const all = view({ x: 0, y: 0, w: 3000, h: 1200 }, board, cover, VIEW_PAD.overview);
    expect(all.zoom).toBeCloseTo(0.4, 3);
    expect(all.x).toBeCloseTo(120, 1);
    expect(all.y).toBeCloseTo(69 + (578 - 480) / 2, 1);
  });

  it("takes the dock's height off the room: a taller dock lowers nothing, it shrinks or lifts the view", () => {
    const low = landed(view(bounds, board, 40));
    const high = landed(view(bounds, board, 160));
    expect(high.bottom).toBeLessThan(low.bottom + 0.001);
    expect(high.bottom).toBeLessThanOrEqual(board.h - 160 - DOCK_MARGIN);
  });

  it("frames the overview with the wider padding and a chapter with the narrower one", () => {
    expect(VIEW_PAD.overview).toBeGreaterThan(VIEW_PAD.chapter);
    const wide = { x: 0, y: 0, w: 3000, h: 1200 };
    expect(view(wide, board, cover, VIEW_PAD.overview).zoom).toBeLessThan(
      view(wide, board, cover, VIEW_PAD.chapter).zoom,
    );
  });
});

// ---- ORV-323 slice S1: the book's frame and pages 01 to 13

describe("the book's numbers come from its records (ORV-323 book-structure-1)", () => {
  const data = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.data.ts"), "utf8");
  const tsx = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.tsx"), "utf8");

  /**
   * The forms of a typed number this guard blocks, each with a failing sample: a node's `open` with a
   * typed page, a node's `open` with a typed count, a first-page table (`FIRST_PAGE`), a caption list
   * (`BOOK_CAPTIONS`) and the opener's typed section pages (`SECTIONS`).
   */
  const TYPED: [string, RegExp][] = [
    ["a typed page in open", /open:\s*\{\s*sequence:\s*"book",\s*page:\s*\d/],
    ["a typed count in open", /open:\s*\{[^}]*\bcount:\s*\d/],
    ["a first-page table", /\bFIRST_PAGE\b/],
    ["a caption list", /\bBOOK_CAPTIONS\b/],
    ["a typed section list", /\bSECTIONS\b/],
  ];
  const typed = (text: string) => TYPED.filter(([, re]) => re.test(text)).map(([name]) => name);

  it("holds no typed first page, count or caption list in the data module or the page code", () => {
    expect(typed(data)).toEqual([]);
    expect(typed(tsx)).toEqual([]);
    const samples: Record<string, string> = {
      "a typed page in open": 'open: { sequence: "book", page: 14, count: 12 },',
      "a typed count in open": 'open: { count: 12, sequence: "book" }',
      "a first-page table": "const FIRST_PAGE = { logo: 3 };",
      "a caption list": "const BOOK_CAPTIONS = [];",
      "a typed section list": "const SECTIONS = [];",
    };
    expect(Object.keys(samples).sort()).toEqual(TYPED.map(([n]) => n).sort());
    for (const [name, sample] of Object.entries(samples))
      expect(typed(sample), name).toContain(name);
  });

  it("opens each book node from its part's records", () => {
    for (const [id, part] of [
      ["bb-logo", "logo"],
      ["bb-colour", "colour"],
      ["bb-use", "use"],
    ] as const) {
      const open = NODES.find((n) => n.id === id)?.open;
      expect(open, id).toEqual({
        sequence: "book",
        page: pagesOfPart(part)[0]?.n,
        count: pagesOfPart(part).length,
      });
    }
    expect(NODES.find((n) => n.id === "bb-cover")?.open).toEqual({
      sequence: "book",
      page: 1,
      count: BOOK.length,
    });
    expect(
      NODES.filter((n) => n.body.kind === "book").map((n) => n.body.kind === "book" && n.body.part),
    ).toEqual(["opening", "logo", "colour", "use"]);
  });

  it("names the nodes with the new part names and the book's v1.6 title", () => {
    expect(
      ["bb-cover", "bb-logo", "bb-colour", "bb-use"].map((id) =>
        copyOf(en, NODES.find((n) => n.id === id)?.title ?? "node.book"),
      ),
    ).toEqual(["Brandbook v1.6", "02 Logo", "03 Colour and type", "04 In use"]);
    expect(en.orvCanvas.preview.book).toBe("ORIVILO brandbook v1.6");
    expect(th.orvCanvas.preview.book).toBe("แบรนด์บุ๊ก ORIVILO v1.6");
    expect(th.orvCanvas.node.book).toBe("แบรนด์บุ๊ก v1.6");
  });
});

// ---- slice S3 (ORV-332): the In use part, pages 35 to 51, and the final book

/** The words of design 15.9, word for word: key, English, Thai ("\n" is the hand break, Thai only). */
const DESIGN_COPY_S3: readonly (readonly [key: string, en: string, th: string])[] = [
  ["book.title.glance", "At a glance", "ภาพรวม"],
  ["book.title.keyVisual", "Key visual", "ภาพหลัก"],
  ["book.title.glass", "Glass", "กระจก"],
  ["book.title.moments", "Product moments", "ช่วงเวลาในผลิตภัณฑ์"],
  ["book.title.board", "The board", "กระดาน"],
  ["book.title.phone", "Phone and app icon", "มือถือและไอคอนแอป"],
  ["book.title.landing", "Landing page", "หน้าแรก"],
  ["book.title.poster", "Poster", "โปสเตอร์"],
  ["book.title.panel", "Station panel", "ป้ายในสถานี"],
  ["book.title.photoShare", "Photo and share card", "ภาพถ่ายและการ์ดแชร์"],
  ["book.title.print", "Print", "งานพิมพ์"],
  ["book.title.stationery", "Stationery", "เครื่องเขียน"],
  ["book.title.badge", "Staff badge", "บัตรพนักงาน"],
  ["book.title.icons", "Icons", "ไอคอน"],
  ["book.title.motion", "Motion", "การเคลื่อนไหว"],
  ["wall.open", "Not tested yet", "ยังไม่ได้ทดสอบ"],
  ["book.keyVisual.eyebrow", "Key visual, a proposal", "ภาพหลัก ยังเป็นข้อเสนอ"],
  ["book.keyVisual.heading", "The mark,\nin glass.", "เครื่องหมาย\nในรูปกระจก"],
  [
    "book.keyVisual.lead",
    "The surface of the product is glass, so the picture of the brand is glass too. Use it large and close, on dark grounds, on posters and screens.",
    "พื้นผิวของผลิตภัณฑ์เป็นกระจก\nภาพของแบรนด์จึงเป็นกระจกด้วย\nใช้ให้ใหญ่และใกล้ บนพื้นเข้ม\nบนโปสเตอร์และหน้าจอ",
  ],
  ["book.keyVisual.notLogo", "Not the logo", "ไม่ใช่โลโก้"],
  [
    "book.keyVisual.notLogoText",
    "The logo stays flat, in the colours of the Logo section.",
    "โลโก้ยังเป็นภาพแบน\nใช้สีตามหมวดโลโก้",
  ],
  ["book.keyVisual.geometry", "Real geometry", "เรขาคณิตจริง"],
  [
    "book.keyVisual.geometryText",
    "Rendered from the mark's own measures. No image model drew it.",
    "เรนเดอร์จากสัดส่วนจริงของเครื่องหมาย\nไม่ได้ใช้โมเดลสร้างภาพ",
  ],
  ["book.glass.eyebrow", "The surface of the product", "พื้นผิวของผลิตภัณฑ์"],
  ["book.glass.blur", "Blur", "ความเบลอ"],
  ["book.glass.opacity", "Opacity", "ความทึบ"],
  ["book.glass.edge", "Edge", "ขอบ"],
  ["book.glass.edgeValue", "hairline, lighter on top", "เส้นบาง ด้านบนสว่างกว่า"],
  ["book.glass.usedOn", "Used on", "ใช้กับ"],
  [
    "book.glass.usedOnValue",
    "toolbar, node header, note, command menu, shelf",
    "แถบเครื่องมือ หัว node โน้ต\nเมนูคำสั่ง ชั้นวาง",
  ],
  ["book.glass.fallback", "Fallback", "ทางสำรอง"],
  ["book.glass.fallbackValue", "solid", "พื้นทึบ"],
  [
    "book.glass.note",
    "Glass floats over the board, so the work stays in view. It turns solid when the reader asks for less transparency or the browser cannot blur.",
    "กระจกลอยอยู่เหนือกระดาน งานจึงยังอยู่ในสายตา\nและจะเปลี่ยนเป็นพื้นทึบเมื่อผู้อ่านขอลดความโปร่งใส\nหรือเมื่อเบราว์เซอร์เบลอไม่ได้",
  ],
  [
    "book.glass.caption",
    "Real screen: the command menu over the board, dark mode.",
    "หน้าจอจริง: เมนูคำสั่งบนกระดาน โหมดมืด",
  ],
  ["book.moments.now", "now", "ตอนนี้"],
  ["book.moments.see", "See what changes", "ดูสิ่งที่เปลี่ยน"],
  [
    "book.moments.caption",
    "Drawn from the product's own parts, with sample content.",
    "วาดจากชิ้นส่วนจริงของผลิตภัณฑ์ ใช้เนื้อหาตัวอย่าง",
  ],
  ["use.window", "The app in a browser", "แอปในเบราว์เซอร์"],
  [
    "use.windowSub",
    "Mockup: the real board screen with ORIVILO's own example board.",
    "ม็อกอัป: หน้ากระดานจริง กับกระดานตัวอย่างของ ORIVILO เอง",
  ],
  ["book.phone.boardTitle", "The board\non a phone", "กระดาน\nบนมือถือ"],
  [
    "book.phone.boardText",
    "The node board drawn at 390, with sample data.",
    "กระดาน node ที่วาดกว้าง 390\nใช้ข้อมูลตัวอย่าง",
  ],
  ["book.phone.iconTitle", "App icon\non a home screen", "ไอคอนแอป\nบนหน้าจอโฮม"],
  [
    "book.phone.iconText",
    "A drawn home screen with the real mark.",
    "หน้าจอโฮมที่วาดขึ้น\nพร้อมเครื่องหมายจริง",
  ],
  [
    "book.phone.note",
    "AI photograph of two blank phones. The screens and the mark are real and laid on.",
    "ภาพถ่ายจาก AI ของโทรศัพท์เปล่าสองเครื่อง หน้าจอและเครื่องหมายเป็นของจริงที่วางทับ",
  ],
  [
    "book.landing.caption",
    "Real screen, English and Thai. The lime button is the one intent action.",
    "หน้าจอจริง ภาษาอังกฤษและไทย ปุ่มสีเขียวมะนาวคือปุ่ม intent ปุ่มเดียว",
  ],
  [
    "book.poster.label",
    "AI photograph of a blank poster case. The poster is real artwork, laid on.",
    "ภาพถ่ายจาก AI ของกรอบโปสเตอร์เปล่า\nโปสเตอร์เป็นงานออกแบบจริงที่วางทับ",
  ],
  [
    "book.panel.label",
    "AI photograph of a blank panel. The artwork is real, laid on.",
    "ภาพถ่ายจาก AI ของป้ายเปล่า งานออกแบบเป็นของจริงที่วางทับ",
  ],
  ["book.panel.headline", "Every decision\nkeeps its reason.", "ทุกการตัดสินใจ\nยังมีเหตุผลกำกับ"],
  ["book.panel.accent", "its reason.", "ยังมีเหตุผลกำกับ"],
  [
    "book.panel.line",
    "A brand-to-product workspace. From your brief to a brand and a product, on one board.",
    "พื้นที่ทำงานจากแบรนด์สู่ผลิตภัณฑ์\nจากบรีฟของคุณสู่แบรนด์และผลิตภัณฑ์ บนกระดานเดียว",
  ],
  [
    "book.badge.label",
    "AI photograph of a blank badge. The artwork is real, laid on. No name is shown because no person is named here.",
    "ภาพถ่ายจาก AI ของบัตรเปล่า\nงานออกแบบเป็นของจริงที่วางทับ\nไม่แสดงชื่อ เพราะที่นี่ไม่ได้ระบุชื่อใคร",
  ],
  ["book.badge.team", "Team", "ทีม"],
  ["use.studioName", "Studio", "สตูดิโอ"],
  [
    "book.photo.heroSub",
    "AI image. The mark on the sweatshirt was generated from the real mark and checked.",
    "ภาพจาก AI เครื่องหมายบนเสื้อ\nสร้างจากเครื่องหมายจริงและตรวจแล้ว",
  ],
  ["use.shareSub", "Drawn from the logo geometry.", "วาดจากโครงสร้างของโลโก้"],
  [
    "book.print.sceneSub",
    "Mockup: AI scene, the logo laid on.",
    "ม็อกอัป: ฉากว่างจาก AI โลโก้วางทับ",
  ],
  ["book.stationery.workspace", "Brand-to-product workspace", "พื้นที่ทำงานจากแบรนด์สู่ผลิตภัณฑ์"],
  [
    "book.stationery.caption",
    "Stationery. Drawn layouts, not photographs. Nothing here is printed yet.",
    "เครื่องเขียน เลย์เอาต์ที่วาดขึ้น ไม่ใช่ภาพถ่าย ยังไม่มีชิ้นใดพิมพ์จริง",
  ],
  ["book.icons.set", "Set", "ชุด"],
  ["book.icons.stroke", "Stroke", "ความหนาเส้น"],
  ["book.icons.grid", "Grid", "กริด"],
  ["book.icons.colour", "Colour", "สี"],
  ["book.icons.colourValue", "the text colour", "สีเดียวกับตัวอักษร"],
  [
    "book.icons.note",
    "One set in the product. Icons take the colour of the text beside them, never the signature violet on their own.",
    "ทั้งผลิตภัณฑ์ใช้ชุดเดียว ไอคอนใช้สีของตัวอักษรข้าง ๆ\nไม่ใช้สีม่วงเอกลักษณ์เพียงลำพัง",
  ],
  [
    "book.motion.lead",
    "Each duration, drawn as an arc of that many degrees.",
    "แต่ละช่วงเวลา วาดเป็นเส้นโค้ง\nยาวเท่าจำนวนองศานั้น",
  ],
  ["book.motion.ms", "{ms} ms", "{ms} ms"],
  ["book.motion.small", "Small changes: hover, press, a chip.", "เปลี่ยนเล็กน้อย: ชี้ กด หรือชิป"],
  ["book.motion.panels", "Panels and menus.", "แผงและเมนู"],
  [
    "book.motion.large",
    "Large moves: a dialog, a page of a result.",
    "เปลี่ยนใหญ่: หน้าต่างโต้ตอบ หน้าของผลงาน",
  ],
  ["book.motion.ease", "One ease-out", "ease-out แบบเดียว"],
  [
    "book.motion.easeText",
    "Things arrive quickly and settle. Motion explains a change. It does not perform.",
    "สิ่งต่าง ๆ มาถึงเร็วแล้วนิ่ง\nการเคลื่อนไหวอธิบายการเปลี่ยนแปลง ไม่ได้มีไว้โชว์",
  ],
  ["book.motion.reduced", "Reduced motion", "ลดการเคลื่อนไหว"],
  [
    "book.motion.reducedText",
    "A short fade, or nothing, when the reader asks for less.",
    "จางสั้น ๆ หรือไม่ขยับเลย เมื่อผู้อ่านขอให้ลดลง",
  ],
  [
    "wall.openLead",
    "This logo is a direction until it passes these four checks.",
    "โลโก้นี้ยังเป็นทิศทาง จนกว่าจะผ่านสี่ข้อนี้",
  ],
  [
    "book.open.loop",
    "An open loop is a check that has not run.",
    "วงที่ยังไม่ปิดคือข้อที่ยังไม่ได้ทดสอบ",
  ],
  ["wall.openSimilarity", "Mark similarity", "ความคล้ายของเครื่องหมาย"],
  ["wall.openLineup", "A lineup with 3 outsiders", "ให้คนนอกทีม 3 คนดู"],
  ["wall.openPrint", "Print at 8 mm", "พิมพ์ที่ 8 มม."],
  ["wall.openName", "Name check with DIP and WIPO", "ตรวจชื่อกับ DIP และ WIPO"],
  ["book.open.tested", "Tested so far", "ทดสอบแล้ว"],
  ["book.open.contrast", "Contrast of every pair", "ความต่างของสีทุกคู่"],
  ["book.open.favicon", "The favicon at 16 px", "ไอคอนแท็บที่ 16 px"],
  [
    "preview.bookSubUse",
    "ORIVILO brand guidelines v1.6, draft. Mockups: real screens and the logo on AI pictures.",
    "แนวทางแบรนด์ ORIVILO v1.6 ฉบับร่าง ม็อกอัป: หน้าจอและโลโก้จริงบนภาพที่สร้างด้วย AI",
  ],
  [
    "image.alt.scene-two-phones",
    "Two blank phones standing upright on a violet backdrop, their screens off",
    "โทรศัพท์เปล่าสองเครื่องตั้งตรงบนพื้นหลังสีม่วง หน้าจอดับ",
  ],
  [
    "image.alt.scene-poster",
    "A blank violet poster case on a dark ribbed concrete wall at night, under a lamp",
    "กรอบโปสเตอร์สีม่วงเปล่าบนผนังคอนกรีตลอนสีเข้มยามค่ำ ใต้โคมไฟ",
  ],
  [
    "image.alt.scene-panel",
    "A blank violet backlit panel on a dark tiled wall in a station",
    "ป้ายไฟสีม่วงเปล่าบนผนังกระเบื้องสีเข้มในสถานี",
  ],
  [
    "image.alt.scene-badge",
    "A blank violet staff badge on a black lanyard against a dark wall",
    "บัตรพนักงานสีม่วงเปล่าห้อยสายคล้องสีดำ บนผนังสีเข้ม",
  ],
];

/** The labels of the closed list on pages 36 to 51 (design 15.5, `book-labels-1`): page, key, English, Thai. */
const LABELS_S3: readonly (readonly [page: number, key: string, en: string, th: string])[] = [
  [37, "book.keyVisual.eyebrow", "Key visual, a proposal", "ภาพหลัก ยังเป็นข้อเสนอ"],
  [37, "book.keyVisual.geometry", "Real geometry", "เรขาคณิตจริง"],
  [
    37,
    "book.keyVisual.geometryText",
    "Rendered from the mark's own measures. No image model drew it.",
    "เรนเดอร์จากสัดส่วนจริงของเครื่องหมาย\nไม่ได้ใช้โมเดลสร้างภาพ",
  ],
  [
    38,
    "book.glass.caption",
    "Real screen: the command menu over the board, dark mode.",
    "หน้าจอจริง: เมนูคำสั่งบนกระดาน โหมดมืด",
  ],
  [
    39,
    "book.moments.caption",
    "Drawn from the product's own parts, with sample content.",
    "วาดจากชิ้นส่วนจริงของผลิตภัณฑ์ ใช้เนื้อหาตัวอย่าง",
  ],
  [
    40,
    "use.windowSub",
    "Mockup: the real board screen with ORIVILO's own example board.",
    "ม็อกอัป: หน้ากระดานจริง กับกระดานตัวอย่างของ ORIVILO เอง",
  ],
  [
    41,
    "book.phone.boardText",
    "The node board drawn at 390, with sample data.",
    "กระดาน node ที่วาดกว้าง 390\nใช้ข้อมูลตัวอย่าง",
  ],
  [
    41,
    "book.phone.iconText",
    "A drawn home screen with the real mark.",
    "หน้าจอโฮมที่วาดขึ้น\nพร้อมเครื่องหมายจริง",
  ],
  [
    41,
    "book.phone.note",
    "AI photograph of two blank phones. The screens and the mark are real and laid on.",
    "ภาพถ่ายจาก AI ของโทรศัพท์เปล่าสองเครื่อง หน้าจอและเครื่องหมายเป็นของจริงที่วางทับ",
  ],
  [
    42,
    "book.landing.caption",
    "Real screen, English and Thai. The lime button is the one intent action.",
    "หน้าจอจริง ภาษาอังกฤษและไทย ปุ่มสีเขียวมะนาวคือปุ่ม intent ปุ่มเดียว",
  ],
  [
    43,
    "book.poster.label",
    "AI photograph of a blank poster case. The poster is real artwork, laid on.",
    "ภาพถ่ายจาก AI ของกรอบโปสเตอร์เปล่า\nโปสเตอร์เป็นงานออกแบบจริงที่วางทับ",
  ],
  [
    44,
    "book.panel.label",
    "AI photograph of a blank panel. The artwork is real, laid on.",
    "ภาพถ่ายจาก AI ของป้ายเปล่า งานออกแบบเป็นของจริงที่วางทับ",
  ],
  [
    45,
    "book.photo.heroSub",
    "AI image. The mark on the sweatshirt was generated from the real mark and checked.",
    "ภาพจาก AI เครื่องหมายบนเสื้อ\nสร้างจากเครื่องหมายจริงและตรวจแล้ว",
  ],
  [45, "use.shareSub", "Drawn from the logo geometry.", "วาดจากโครงสร้างของโลโก้"],
  [
    46,
    "book.print.sceneSub",
    "Mockup: AI scene, the logo laid on.",
    "ม็อกอัป: ฉากว่างจาก AI โลโก้วางทับ",
  ],
  [
    47,
    "book.stationery.caption",
    "Stationery. Drawn layouts, not photographs. Nothing here is printed yet.",
    "เครื่องเขียน เลย์เอาต์ที่วาดขึ้น ไม่ใช่ภาพถ่าย ยังไม่มีชิ้นใดพิมพ์จริง",
  ],
  [
    48,
    "book.badge.label",
    "AI photograph of a blank badge. The artwork is real, laid on. No name is shown because no person is named here.",
    "ภาพถ่ายจาก AI ของบัตรเปล่า\nงานออกแบบเป็นของจริงที่วางทับ\nไม่แสดงชื่อ เพราะที่นี่ไม่ได้ระบุชื่อใคร",
  ],
  [
    51,
    "wall.openLead",
    "This logo is a direction until it passes these four checks.",
    "โลโก้นี้ยังเป็นทิศทาง จนกว่าจะผ่านสี่ข้อนี้",
  ],
  [
    51,
    "book.open.loop",
    "An open loop is a check that has not run.",
    "วงที่ยังไม่ปิดคือข้อที่ยังไม่ได้ทดสอบ",
  ],
];

describe("the labels of the book keep their pages, word for word (ORV-323 book-labels-1)", () => {
  /**
   * The closed list of honesty labels on pages 01 to 51: the page, the key, English and Thai. A label is
   * found by its key in the page's content, so dropping it from the record fails here.
   */
  const LABELS: readonly (readonly [page: number, key: string, en: string, th: string])[] = [
    [
      5,
      "book.name.made",
      "A made word. The story was written for the name.",
      "คำนี้ตั้งขึ้นใหม่\nเรื่องเล่าเขียนตามชื่อทีหลัง",
    ],
    [
      5,
      "book.name.notScreened",
      "Not screened yet. See Not tested yet.",
      'ยังไม่ได้ตรวจชื่อ\nดูหน้า "ยังไม่ได้ทดสอบ"',
    ],
    [6, "book.market.openQuestion", "Open question", "คำถามที่ยังเปิดอยู่"],
    [
      6,
      "book.market.openText",
      "Violet is a crowded family. The owner chose violet. A lineup test with three outsiders is still to run.",
      "ม่วงเป็นกลุ่มสีที่มีคนใช้แน่น เจ้าของเลือกม่วงเอง\nการทดสอบวางเทียบให้คนนอกทีม 3 คนดูยังไม่ได้ทำ",
    ],
    [8, "book.draft", "Draft", "ร่าง"],
    [
      8,
      "book.audience.insight",
      "Insight. No customer interviews have been run yet.",
      "ข้อสังเกต ยังไม่เคยสัมภาษณ์ลูกค้าเลย",
    ],
    [10, "book.draft", "Draft", "ร่าง"],
    [
      10,
      "book.values.honestText",
      "A draft is labelled a draft. A mockup is labelled a mockup.",
      "งานร่างติดป้ายว่าร่าง\nม็อกอัปติดป้ายว่าม็อกอัป",
    ],
    [10, "book.values.peopleText", "AI drafts, you decide.", "AI ร่าง คุณตัดสิน"],
    [
      11,
      "personality.note",
      "Team alignment, not research",
      "ตัวเลขให้ทีมเห็นตรงกัน ไม่ใช่ผลวิจัย",
    ],
    [
      12,
      "book.voice.neverText",
      "AI sparkles, robots, brains, infinity signs, rainbow gradients, or a claim that has not been tested.",
      "ประกาย AI หุ่นยนต์ สมอง อินฟินิตี้ ไล่สีรุ้ง\nหรือคำกล่าวอ้างที่ยังไม่ได้ทดสอบ",
    ],
    [
      23,
      "book.history.note",
      "Each change keeps its reason. The lime dot is the recorded v1.1 state, not a current use of lime.",
      "ทุกการเปลี่ยนเก็บเหตุผลไว้ จุดสีเขียวมะนาวคือสภาพของรุ่น v1.1 ที่บันทึกไว้ ไม่ใช่การใช้สีเขียวมะนาวในตอนนี้",
    ],
    [25, "book.dot.proposal", "Proposal, not in v1.5", "ข้อเสนอ ยังไม่มีใน v1.5"],
    [
      29,
      "book.contrast.computed",
      "Computed, not judged by eye.",
      "คำนวณจากค่าสี ไม่ได้กะด้วยสายตา",
    ],
    [33, "book.scale.underReview", "Under review", "อยู่ระหว่างทบทวน"],
    ...LABELS_S3,
    [
      33,
      "book.scale.flag",
      "Measured on 30 Nov 2026: at 56, 32 and 24 px the upper marks of Thai headings leave the line box. A line height near 1.4 clears everyday text.",
      "วัดเมื่อ 30 พ.ย. 2026: ที่ 56, 32 และ 24 px สระและวรรณยุกต์ด้านบนของหัวเรื่องไทยล้นกรอบบรรทัด\nระยะบรรทัดราว 1.4 ทำให้ข้อความทั่วไปไม่ล้น",
    ],
  ];
  const keysOf = (page: BookPageRecord): string[] => {
    const keys: string[] = [];
    const visit = (value: unknown) => {
      if (Array.isArray(value)) value.forEach(visit);
      else if (typeof value === "object" && value !== null) {
        const copy = (value as { copy?: unknown }).copy;
        if (typeof copy === "string") keys.push(copy);
        for (const [k, v] of Object.entries(value)) {
          if (typeof v === "string" && (k === "label" || k === "chip")) keys.push(v);
          else visit(v);
        }
      }
    };
    visit(page.content);
    return keys;
  };

  for (const [page, key, english, thai] of LABELS) {
    it(`page ${page} keeps "${key}" in both languages`, () => {
      const record = BOOK.find((p) => p.n === page);
      expect(record && keysOf(record), `page ${page} holds ${key}`).toContain(key);
      expect(copyOf(en, key as never)).toBe(english);
      expect(copyOf(th, key as never)).toBe(thai);
    });
  }

  it("keeps page 36's label in its caption's second line, and the labels of 37 to 51 on their pages (design 15.5)", () => {
    expect(secondOf(BOOK.find((p) => p.n === 36) as BookPageRecord)).toBe("preview.bookSubUse");
    expect(LABELS_S3.map(([page]) => page)).toEqual(
      expect.arrayContaining([37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 51]),
    );
  });

  it("sets the name in Thai into its line from data: the English catalog holds no Thai", () => {
    const thai = { thai: "ออริวิโล" };
    expect(copyOf(en, "book.name.inThai", thai)).toBe("In Thai, ออริวิโล.");
    expect(copyOf(th, "book.name.inThai", thai)).toBe("เขียนเป็นไทยว่า ออริวิโล");
    expect(en.orvCanvas.book.name.inThai).not.toMatch(THAI);
  });

  it("says draft on every page 1 to 51: the footer and the caption, page 36's caption names the mockups, and page 25 says it is a proposal", () => {
    for (const page of BOOK) {
      expect(secondOf(page), `page ${page.n}`).toBe(
        page.n === 36 ? "preview.bookSubUse" : "preview.bookSub",
      );
      expect(page.furniture?.footer, `page ${page.n}`).toBeDefined();
    }
    expect(en.orvCanvas.wall.footer).toContain("draft");
    expect(th.orvCanvas.wall.footer).toContain("ฉบับร่าง");
  });
});

describe("no price, no other brand's name, no Studio token in the book (ORV-323 book-market-1, book-text-1)", () => {
  const bookStrings = (m: typeof en): string[] => {
    const out: string[] = [];
    const visit = (v: unknown) => {
      if (typeof v === "string") out.push(v);
      else if (typeof v === "object" && v !== null) Object.values(v).forEach(visit);
    };
    visit(m.orvCanvas.book);
    visit(m.orvCanvas.wall);
    visit(m.orvCanvas.preview);
    return out;
  };
  const records = JSON.stringify(BOOK);

  /** Forms of a price this guard blocks: "USD" and a currency sign with a digit (the spec's regex). */
  const PRICE = /USD|\$\s?\d/;
  it("shows no price and no currency sign in any book string or record", () => {
    for (const m of [en, th]) for (const s of bookStrings(m)) expect(s, s).not.toMatch(PRICE);
    expect(records).not.toMatch(PRICE);
    expect("Pro 18 USD a month").toMatch(PRICE);
    expect("$18 a month").toMatch(PRICE);
    expect("25 USD once").toMatch(PRICE);
  });

  it("names no brand of a layout reference and holds no middot or em dash", () => {
    for (const m of [en, th]) {
      for (const s of [...bookStrings(m), records]) {
        expect(s).not.toMatch(/Lendo|Suno|Caixa|Discord|Strux/);
        expect(s).not.toContain(MIDDOT);
        expect(s).not.toContain(EM_DASH);
      }
    }
  });

  it("keeps the same keys and the same placeholders in both languages", () => {
    const leaves = (m: typeof en) => {
      const out: Record<string, string> = {};
      const visit = (v: unknown, path: string) => {
        if (typeof v === "string") out[path] = v;
        else if (typeof v === "object" && v !== null)
          for (const [k, x] of Object.entries(v)) visit(x, `${path}.${k}`);
      };
      visit(m.orvCanvas.book, "book");
      visit(m.orvCanvas.wall.part, "wall.part");
      return out;
    };
    const a = leaves(en);
    const b = leaves(th);
    expect(Object.keys(b).sort()).toEqual(Object.keys(a).sort());
    const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort();
    for (const [k, v] of Object.entries(a)) expect(holes(b[k] ?? ""), k).toEqual(holes(v));
    expect(Object.keys(a).length).toBeGreaterThan(90);
    // `messagesFor("th")` falls back to the English line when a Thai key is missing, so a missing Thai
    // string is read here: every Thai line of the book holds Thai script.
    // Three units of the Logo part read the same in Thai: a value and its unit, as the design's table has them.
    const SAME_IN_THAI = ["book.clear.xLabel", "book.sizes.px", "book.dot.ms", "book.motion.ms"];
    const noThai = Object.entries(b).filter(([k, v]) => !THAI.test(v) && !SAME_IN_THAI.includes(k));
    expect(noThai.map(([k]) => k)).toEqual([]);
    for (const k of SAME_IN_THAI) expect(b[k], k).toBe(a[k]);
  });

  /** The tokens the pages 01 to 34 may paint with: the brand's own, its grounds and the misuse page's states. No Studio token among them. */
  const ALLOWED = new Set([
    "brand.signature",
    "surface.canvas",
    "surface.hover",
    "surface.card",
    "surface.board",
    "text.primary",
    "text.secondary",
    "text.disabled",
    "feedback.warning.fg",
    "feedback.danger.fg",
    "text.on-destructive",
    "text.brand",
    "surface.disabled",
    "action.primary.disabled",
    "border.control-hover",
    // Pages 26 to 34 (design 14.2): white on violet, the dark set's action dot, success green and the
    // board's grid dots of the live mini screen of page 30.
    "text.on-action",
    "action.primary",
    "feedback.success.fg",
    "canvas.grid",
  ]);
  /** Studio tokens and forms: an intent action, a port colour, a selection, the on-intent text. */
  const STUDIO = /\b(action\.intent\w*|port\.\w+|selection\.\w+|text\.on-intent|focus\.\w+)\b/;
  const tsx = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.tsx"), "utf8");
  /**
   * The code of the v1.6 pages, less the book's one intent span (`BookIntentButton`): the two live
   * frames that hold an intent button reach it only through that span, so an intent button written
   * anywhere else in the pages is a Studio token in a page and fails the guard below.
   */
  const v16Whole = tsx.slice(
    tsx.indexOf("// ---- the shared parts of the v1.6 pages"),
    tsx.indexOf("// ---- the logo, type and palette pages of the previews"),
  );
  const intentSpan = (() => {
    const start = v16Whole.indexOf("function BookIntentButton(");
    return start < 0 ? "" : v16Whole.slice(start, v16Whole.indexOf("\n}\n", start) + 3);
  })();
  const v16 = v16Whole.replace(intentSpan, "");
  const STUDIO_FORMS: [string, RegExp][] = [
    ["a Studio token name", STUDIO],
    ["an intent button", /variant=["']intent["']/],
    ["an intent custom property", /--ds-(action-intent|port-|selection-|text-on-intent)/],
    ["an intent utility", /\b(bg|text|border)-(action-intent|port-|selection-)/],
  ];
  const studio = (text: string) => STUDIO_FORMS.filter(([, re]) => re.test(text)).map(([n]) => n);

  it("paints pages 1 to 51 only with the brand's tokens, never a Studio one", () => {
    const tokensUsed = new Set<string>();
    JSON.stringify([BOOK, SCENE_ART], (_k, v: unknown) => {
      if (typeof v === "object" && v !== null && "token" in v)
        tokensUsed.add(String((v as Paint).token));
      return v;
    });
    expect([...tokensUsed].filter((t) => !ALLOWED.has(t))).toEqual([]);
    expect([...tokensUsed].some((t) => STUDIO.test(t))).toBe(false);
    // The paints the page code takes from the data module's constants (the mini screen's grid dots
    // are one) are held to the same list, though no record names them.
    const constants = Object.values(DATA).filter(
      (v): v is Paint => typeof v === "object" && v !== null && "token" in v && "mode" in v,
    );
    expect(constants.length).toBeGreaterThan(20);
    expect(constants.map((p) => p.token).filter((t) => !ALLOWED.has(t))).toEqual([]);
    expect(v16.length).toBeGreaterThan(5000);
    expect(intentSpan, "the book's intent span is in the v1.6 pages").toContain('variant="intent"');
    expect(studio(v16)).toEqual([]);
    const samples: Record<string, string> = {
      "a Studio token name": 'tokenVar("port.image")',
      "an intent button": '<Button variant="intent">',
      "an intent custom property": "color: var(--ds-action-intent)",
      "an intent utility": 'className="bg-action-intent"',
    };
    expect(Object.keys(samples).sort()).toEqual(STUDIO_FORMS.map(([n]) => n).sort());
    for (const [name, sample] of Object.entries(samples))
      expect(studio(sample), name).toContain(name);
  });
});

describe("the brand art's scope (ORV-323 book-paper-1)", () => {
  const tsx = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.tsx"), "utf8");
  /**
   * Every way a scope names the Studio's set in source: a JSX attribute with a double or a single
   * quote, a JSX expression holding the string, and an object property with a double or a single
   * quote on its key. A scope that names the Studio's set draws that set's values.
   */
  const NEUTRAL = /data-design-profile["']?\s*[:=]\s*\{?\s*["']neutral["']/g;
  const neutralScopes = (text: string) => text.match(NEUTRAL)?.length ?? 0;

  it("draws the art's paints, through `scope`, under the brand profile and never the Studio's set", () => {
    const helper = /const scope = [^;]*;/.exec(tsx)?.[0] ?? "";
    expect(helper).toContain("data-design-profile");
    expect(helper).toContain("BRAND.id");
    expect(tsx).toContain("const BRAND = BRAND_PROFILES[0];");
    expect(neutralScopes(helper)).toBe(0);
    const samples: Record<string, string> = {
      "a JSX attribute with a double quote": 'data-design-profile="neutral"',
      "a JSX attribute with a single quote": "data-design-profile='neutral'",
      "a JSX expression": 'data-design-profile={"neutral"}',
      "an object property with a double quote": '{ "data-design-profile": "neutral" }',
      "an object property with a single quote": "{ 'data-design-profile': 'neutral' }",
    };
    for (const [form, sample] of Object.entries(samples))
      expect(neutralScopes(sample), form).toBe(1);
  });

  it("keeps the Studio's set on four hand-written frames only: the lime swatch, the guide cover, the phone's intent button and the book's intent span", () => {
    expect(neutralScopes(tsx)).toBe(4);
    const start = tsx.indexOf("function BookIntentButton(");
    expect(start, "the book's intent span exists").toBeGreaterThan(0);
    const span = tsx.slice(start, tsx.indexOf("\n}\n", start) + 3);
    expect(neutralScopes(span), "one of the four is the book's intent span").toBe(1);
    expect(neutralScopes(tsx.replace(span, "")), "the other three").toBe(3);
  });

  it("emits the brand profile's CSS once for the canvas, not once per paint", () => {
    expect(tsx.match(/data-orivilo-canvas-css/g)).toHaveLength(1);
    expect(tsx.match(/<BrandCss \/>/g), "rendered once, at the canvas root").toHaveLength(1);
    expect(tsx.match(/\.emitCss\(\)/g)).toHaveLength(1);
  });
});

describe("the glass renders and their script (ORV-323 book-glass-1, book-images-1)", () => {
  const glass = IMAGES.filter((i) => i.treatment === "render");
  const script = readFileSync(resolve(import.meta.dirname, "../../scripts/glass-mark.mjs"), "utf8");

  /** The pixel size of a WebP: the RIFF header's VP8, VP8L or VP8X chunk. */
  function size(bytes: Buffer): { w: number; h: number } {
    const chunk = bytes.toString("ascii", 12, 16);
    if (chunk === "VP8 ")
      return { w: bytes.readUInt16LE(26) & 0x3fff, h: bytes.readUInt16LE(28) & 0x3fff };
    if (chunk === "VP8L") {
      const bits = bytes.readUInt32LE(21);
      return { w: (bits & 0x3fff) + 1, h: ((bits >>> 14) & 0x3fff) + 1 };
    }
    return { w: bytes.readUIntLE(24, 3) + 1, h: bytes.readUIntLE(27, 3) + 1 };
  }

  for (const rec of glass) {
    it(`${rec.id}: a WebP of the record's size within 400 KB and 1600 px, its maker file, its alt in both languages`, () => {
      const webp = resolve(STATIC, `${rec.id}.webp`);
      expect(rec.file).toBe(`/orv-274/${rec.id}.webp`);
      expect(existsSync(webp)).toBe(true);
      expect(statSync(webp).size).toBeLessThanOrEqual(400 * 1024);
      const px = size(readFileSync(webp));
      expect(px).toEqual({ w: rec.width, h: rec.height });
      expect(Math.max(px.w, px.h)).toBeLessThanOrEqual(1600);
      const maker = readFileSync(resolve(STATIC, rec.makerFile), "utf8");
      expect(maker).toContain(
        "rendered from the mark's geometry, no image model".replace("rendered", "Rendered"),
      );
      expect(maker).toContain("2026-11-30");
      if (rec.treatment !== "render") throw new Error("not a render");
      expect(maker).toContain(rec.maker.script);
      expect(maker).toContain(`size ${rec.width}x${rec.height}`);
      expect(maker).toContain(
        `rotation x ${rec.maker.view.rx}, y ${rec.maker.view.ry}, z ${rec.maker.view.rz}`,
      );
      expect(maker).toContain(
        `camera distance ${rec.maker.view.dist}, field of view ${rec.maker.view.fov}`,
      );
      // The script makes this id at this size.
      expect(script).toMatch(
        new RegExp(`name:\\s*"${rec.id}",\\s*w:\\s*${rec.width},\\s*h:\\s*${rec.height}\\b`),
      );
      const alt = `image.alt.${rec.id}` as never;
      expect(copyOf(en, alt).length).toBeGreaterThan(20);
      expect(copyOf(th, alt)).toMatch(THAI);
    });
  }

  it("reads its ring, stroke, opening, dot radius and dot place from the logo's geometry (W10)", () => {
    const num = (name: string) =>
      Number(new RegExp(`const ${name} = ([\\d.]+);`).exec(script)?.[1]);
    const { ring, dot } = GEOMETRY.mark;
    expect(num("RING_R")).toBe(ring.radius);
    expect(num("STROKE")).toBe(RING_STROKE.master);
    expect(num("DOT_R")).toBe(DOT_RADIUS.master);
    // The opening: the ring's start point sits at this angle from the ring's centre.
    const angle =
      (Math.atan2(ring.centre[1] - ring.start[1], ring.start[0] - ring.centre[0]) * 180) / Math.PI;
    expect(num("OPENING_DEG")).toBe(Math.round(angle));
    const at = /const DOT_AT = \[([\d.]+), ([\d.]+)\];/.exec(script);
    expect([Number(at?.[1]), Number(at?.[2])]).toEqual([
      Number((dot.cx - ring.centre[0]).toFixed(2)),
      Number((ring.centre[1] - dot.cy).toFixed(2)),
    ]);
    expect([57.04, 28.17]).toEqual([ring.start[0], ring.start[1]]);
  });

  it("holds no absolute path and adds no dependency", () => {
    expect(script).not.toMatch(/\/Users\/|\/home\/|[A-Z]:\\/);
    // The imports and the one require: Node's own modules and the workspace's `playwright`, nothing new.
    const imports = [
      ...script
        .slice(0, script.indexOf("const html"))
        .matchAll(/(?:from|require\()\s*["']([^"']+)["']/g),
    ].map((m) => m[1]);
    expect(imports.sort()).toEqual([
      "node:fs",
      "node:module",
      "node:path",
      "node:url",
      "playwright",
    ]);
    expect(script).toContain('require("playwright")');
    expect(script).toContain("three@${THREE}");
    expect(script).toContain('const THREE = "0.160.0"');
  });

  it("lays the page-level renders on pages 1, 3, 4, 7, 9, 14, 26, 35 and 37: 2, 2, 2, 2, 1, 2, 2, 2 and 2 images, every one a glass id", () => {
    const placed = BOOK.filter((p) => p.glass).map((p) => [p.n, p.glass?.length]);
    expect(placed).toEqual([
      [1, 2],
      [3, 2],
      [4, 2],
      [7, 2],
      [9, 1],
      [14, 2],
      [26, 2],
      [35, 2],
      [37, 2],
    ]);
    expect(placed.reduce((sum, [, n]) => sum + (n ?? 0), 0)).toBe(17);
    for (const page of BOOK)
      for (const g of page.glass ?? []) expect(glass.map((i) => i.id)).toContain(g.id);
  });
});

describe("page 06, page 11 and page 12 read their data (ORV-323 rows 9, 10 and 11)", () => {
  it("computes ORIVILO's hue from the violet of the palette: 272 (W8)", () => {
    expect(hueOfHex(PALETTE[0]?.hex ?? "")).toBe(272);
    expect(brandHue()).toBe(272);
    expect(hueOfHex("#FF0000")).toBe(0);
    expect(hueOfHex("#00FF00")).toBe(120);
    expect(hueOfHex("#0000FF")).toBe(240);
    expect(hexOfHsl(120, 1, 0.5)).toBe("#00FF00");
    expect(hexOfHsl(0, 0, 1)).toBe("#FFFFFF");
  });

  it("puts every product dot on its family's place and computes its colour from that hue", () => {
    const place = (id: string) => HUE_RING.families.find((f) => f.id === id)?.angle;
    for (const dot of HUE_RING.dots) {
      if (dot.kind === "family") expect(dot.angle, dot.id).toBe(place(dot.family));
      if (dot.kind === "violet") {
        expect(dot.angle).toBeGreaterThanOrEqual(HUE_RING.band.from);
        expect(dot.angle).toBeLessThanOrEqual(HUE_RING.band.to);
      }
    }
    expect(HUE_RING.dots.map((d) => d.name)).toEqual([
      "Canva",
      "Canva",
      "Looka",
      "Lovable",
      "Relume",
      "Figma",
      "Framer",
      "v0",
    ]);
    expect(HUE_RING.families.map((f) => f.id)).toEqual([
      "red",
      "orange",
      "yellow",
      "lime",
      "green",
      "teal",
      "blue",
      "magenta",
    ]);
    expect(JSON.stringify(HUE_RING)).not.toMatch(/#[0-9a-fA-F]{6}/);
  });

  it("places each family name by design 13.6 F8 (version 1.3): its angle, radius and anchor", () => {
    // The row's entries, one per name. A name on a side of the ring (abs(sin) >= .35) grows toward
    // the centre (`end` on the right, `start` on the left) at r 160; lime is the exception at r 168,
    // its end 12 units inside its tick's inner end (r 180); red at the top is centred at r 152; teal
    // at the bottom is start-aligned at r 148, growing away from Canva's link.
    expect(
      HUE_RING.families.map((f) => [f.id, f.angle, f.nameR, f.nameAnchor]),
      "the eight places of row F8",
    ).toEqual([
      ["red", 0, 152, "middle"],
      ["orange", 28, 160, "end"],
      ["yellow", 55, 160, "end"],
      ["lime", 80, 168, "end"],
      ["green", 122, 160, "end"],
      ["teal", 168, 148, "start"],
      ["blue", 222, 160, "start"],
      ["magenta", 318, 160, "start"],
    ]);
    for (const f of HUE_RING.families) {
      const sin = Math.sin((f.angle * Math.PI) / 180);
      if (Math.abs(sin) >= 0.35)
        expect(f.nameAnchor, `${f.id} anchor`).toBe(sin > 0 ? "end" : "start");
    }
  });

  it("sets the five bars in the ratio 65 : 70 : 80 : 70 : 65, the highest one the peak", () => {
    const bars = personalityBars();
    expect(bars.map((b) => b.value)).toEqual([65, 70, 80, 70, 65]);
    expect(bars.map((b) => b.id)).toEqual([
      "playful",
      "expressive",
      "structured",
      "warm",
      "premium",
    ]);
    expect(bars.map((b) => b.peak)).toEqual([false, false, true, false, false]);
  });

  it("holds four voice samples as the page's own Thai and three wires", () => {
    const voice = BOOK.find((p) => p.layout === "voice")?.content;
    if (voice?.kind !== "voice") throw new Error("no voice page");
    expect(voice.samples.map((s) => s.id)).toEqual(["start", "suggest", "change", "error"]);
    expect(voice.samples.every((s) => THAI.test(s.sample))).toBe(true);
    expect(voice.edges).toEqual([
      ["start", "suggest"],
      ["change", "suggest"],
      ["change", "error"],
    ]);
    expect(voice.samples.map((s) => s.at)).toEqual([
      [0.04, 0.256],
      [0.36, 0.384],
      [0.04, 0.576],
      [0.36, 0.72],
    ]);
  });
});

// ---- ORV-323 slice S1, second task: the Logo part, pages 14 to 25

/**
 * Every key of pages 14 to 25 with its English and Thai, word for word from the design's section 10.2
 * ("\n" is a hand break). A key the design leaves to a shared canvas node (`idea.gloss`) is in the list.
 */
const DESIGN_COPY: readonly (readonly [key: string, en: string, th: string])[] = [
  ["book.title.idea", "The idea", "แนวคิด"],
  ["book.title.primary", "Primary logo", "โลโก้หลัก"],
  ["book.title.versions", "Versions", "รูปแบบโลโก้"],
  ["book.title.grounds", "Grounds", "พื้นหลัง"],
  ["book.title.construction", "Construction", "โครงสร้าง"],
  ["book.title.clearSpace", "Clear space", "ระยะว่าง"],
  ["book.title.sizes", "Sizes", "ขนาด"],
  ["book.title.doNot", "Do not", "ข้อห้าม"],
  ["book.title.history", "History", "ประวัติ"],
  ["book.title.appIcon", "App icon", "ไอคอนแอป"],
  ["book.title.dot", "The dot", "จุด"],
  ["book.title.print", "Print", "งานพิมพ์"],
  [
    "idea.gloss",
    "A loop that does not close,\nand the dot it stays connected to.",
    "ห่วงที่ไม่ปิด\nกับจุดที่ยังเชื่อมต่ออยู่",
  ],
  [
    "book.idea.text",
    "A product keeps becoming. Every artifact traces back to the reason it exists.",
    "ผลิตภัณฑ์ยังเติบโตต่อไปเรื่อย ๆ ทุกชิ้นงานสืบกลับไปถึงเหตุผลที่มันมีอยู่ได้",
  ],
  ["book.idea.loop", "Loop", "ห่วง"],
  ["book.idea.dot", "Dot", "จุด"],
  ["book.idea.mark", "Mark", "เครื่องหมาย"],
  [
    "book.primary.text",
    "Mark and drawn wordmark, the same height, on one baseline.",
    "เครื่องหมายกับตัวชื่อที่วาดขึ้น\nสูงเท่ากัน บนเส้นฐานเดียว",
  ],
  ["book.primary.oneForm", "One form only", "มีแบบเดียว"],
  [
    "book.primary.oneFormText",
    "The wordmark is drawn. The name is never set in a font in a logo position.",
    "ตัวชื่อเป็นแบบที่วาดขึ้น\nในตำแหน่งโลโก้จะไม่พิมพ์ชื่อด้วยฟอนต์",
  ],
  ["book.versions.horizontal", "Horizontal", "แนวนอน"],
  ["book.versions.horizontalText", "The default", "แบบหลัก"],
  ["book.versions.stacked", "Stacked", "แบบซ้อน"],
  ["book.versions.stackedText", "Narrow and square spaces", "พื้นที่แคบและพื้นที่จัตุรัส"],
  [
    "book.versions.markText",
    "Icons, and anywhere under 20 px high",
    "ไอคอน และทุกที่ที่สูงไม่ถึง 20 px",
  ],
  ["book.versions.wordmark", "Wordmark", "ตัวชื่อ"],
  [
    "book.versions.wordmarkText",
    "Only where the mark already shows",
    "เฉพาะที่ที่มีเครื่องหมายอยู่แล้ว",
  ],
  ["book.versions.gap", "Stacked gap", "ระยะของแบบซ้อน"],
  [
    "book.versions.gapText",
    "Half the mark height between the mark and the wordmark.",
    "ระหว่างเครื่องหมายกับตัวชื่อ\nเว้นครึ่งหนึ่ง\nของความสูงเครื่องหมาย",
  ],
  ["book.versions.oneColour", "One colour", "สีเดียว"],
  ["book.versions.oneColourText", "The dot takes the colour of the ring.", "จุดใช้สีเดียวกับวง"],
  ["book.versions.small", "Small", "ขนาดเล็ก"],
  [
    "book.versions.smallText",
    "Under 20 px high, use the mark alone.",
    "สูงไม่ถึง 20 px\nใช้เครื่องหมายอย่างเดียว",
  ],
  ["book.grounds.onViolet", "On violet\none colour", "บนม่วง\nสีเดียว"],
  ["book.grounds.onInk", "On ink\ndot {hex}", "บนหมึก\nจุด {hex}"],
  ["book.grounds.onPaper", "On paper\ndot {hex}", "บนกระดาษ\nจุด {hex}"],
  ["book.construction.grid", "Grid", "กริด"],
  ["wall.ringRadius", "Ring radius", "รัศมีวง"],
  ["wall.stroke", "Stroke", "ความหนาเส้น"],
  ["book.construction.strokeValue", "{value}, round caps", "{value} ปลายมน"],
  ["wall.opening", "Opening", "ช่องเปิด"],
  ["book.construction.openingValue", "{value}°, upper right", "{value}° ด้านขวาบน"],
  ["wall.dotRadius", "Dot radius", "รัศมีจุด"],
  ["book.construction.margin", "Margin", "ระยะขอบ"],
  [
    "book.construction.note",
    "The opening sits on the upper right so the ring still reads as an o, not a c.",
    "ช่องเปิดอยู่ด้านขวาบน\nวงจึงยังอ่านเป็นตัว o ไม่ใช่ตัว c",
  ],
  ["wall.strokeLabel", "stroke {value}", "เส้น {value}"],
  ["book.clear.title", "Clear space and lockup", "ระยะว่างและการจัดคู่โลโก้"],
  ["book.clear.xLabel", "X = {value}", "X = {value}"],
  [
    "book.clear.x",
    "The ring stroke. Keep X clear on every side.",
    "เท่ากับความหนาเส้นวง\nเว้น X ให้ว่างทุกด้าน",
  ],
  ["book.clear.gap", "Gap {value}", "ระยะห่าง {value}"],
  [
    "book.clear.gapText",
    "Between the mark box and the wordmark box.",
    "ระหว่างกรอบเครื่องหมาย\nกับกรอบตัวชื่อ",
  ],
  ["book.clear.baseline", "One baseline, one height", "เส้นฐานเดียว ความสูงเดียว"],
  [
    "book.clear.baselineText",
    "The ring bottom sits on the wordmark baseline, and the ring is as tall as the ascender.",
    "ขอบล่างของวงอยู่บนเส้นฐานของตัวชื่อ\nและวงสูงเท่าก้านที่สูงที่สุดของตัวชื่อ",
  ],
  ["book.sizes.master", "Master", "ต้นแบบ"],
  ["book.sizes.interface", "Interface", "ในหน้าจอ"],
  ["book.sizes.favicon", "Favicon", "ไอคอนแท็บ"],
  ["book.sizes.printValue", "{value} mm", "{value} มม."],
  ["book.sizes.wordmarkValue", "Not under 20 px high", "สูงไม่ต่ำกว่า 20 px"],
  ["book.sizes.stroke", "Stroke {value}", "เส้น {value}"],
  ["book.sizes.form", "{value} px form", "แบบ {value} px"],
  ["book.sizes.px", "{value} px", "{value} px"],
  [
    "book.sizes.note",
    "At small sizes the stroke grows. The dot keeps radius 19 and its colour in every form.",
    "ยิ่งเล็ก เส้นยิ่งหนาขึ้น\nส่วนจุดคงรัศมี 19 และคงสีเดิมในทุกแบบ",
  ],
  [
    "book.doNot.lead",
    "Eight ways the mark stops being the mark.",
    "8 วิธีที่ทำให้เครื่องหมาย\nไม่เป็นตัวมันเองอีกต่อไป",
  ],
  ["book.doNot.stretch", "Stretch", "ยืดสัดส่วน"],
  ["book.doNot.rotate", "Rotate", "หมุน"],
  ["book.doNot.ring", "Recolour the ring", "เปลี่ยนสีวง"],
  ["book.doNot.dot", "Change the dot colour", "เปลี่ยนสีจุด"],
  ["book.doNot.close", "Close the loop", "ปิดวง"],
  ["book.doNot.glow", "Add a glow or shadow", "ใส่แสงเรืองหรือเงา"],
  ["book.doNot.font", "Set the name in a font", "พิมพ์ชื่อด้วยฟอนต์"],
  ["book.doNot.contrast", "Use a low-contrast ground", "วางบนพื้นที่สีต่างกันน้อย"],
  ["book.history.title", "How the mark got here", "เครื่องหมายมาถึงวันนี้ได้อย่างไร"],
  ["book.history.v11", "Lime dot, 80° opening", "จุดสีเขียวมะนาว ช่องเปิด 80°"],
  ["book.history.v11Why", "Lime was the signature", "เขียวมะนาวเคยเป็นสีเอกลักษณ์"],
  ["book.history.v12", "Violet dot", "จุดสีม่วง"],
  ["book.history.v12Why", "The owner chose violet", "เจ้าของเลือกสีม่วง"],
  [
    "book.history.v13",
    "110° opening, dot as wide as the stroke",
    "ช่องเปิด 110°\nจุดกว้างเท่าเส้น",
  ],
  ["book.history.v13Why", "The dot was hard to see at 16 px", "ที่ 16 px มองเห็นจุดยาก"],
  ["book.history.dotRadius", "Dot radius {value}", "รัศมีจุด {value}"],
  ["book.history.v14Why", "A bigger dot to balance the ring", "จุดใหญ่ขึ้นให้สมดุลกับวง"],
  ["inUse", "In use", "ใช้อยู่"],
  [
    "book.history.v15Why",
    "A little smaller, seen in Storybook",
    "เล็กลงนิดหนึ่ง หลังดูใน Storybook",
  ],
  [
    "book.history.note",
    "Each change keeps its reason. The lime dot is the recorded v1.1 state, not a current use of lime.",
    "ทุกการเปลี่ยนเก็บเหตุผลไว้ จุดสีเขียวมะนาวคือสภาพของรุ่น v1.1 ที่บันทึกไว้ ไม่ใช่การใช้สีเขียวมะนาวในตอนนี้",
  ],
  ["book.appIcon.title", "App icon and favicon", "ไอคอนแอปและไอคอนแท็บ"],
  [
    "book.appIcon.note",
    "In a browser tab the mark is {size} px, drawn with the {size} px form. The dot stays violet on a light tab and takes {hex} on a dark one.",
    "บนแท็บเบราว์เซอร์ เครื่องหมายมีขนาด {size} px วาดด้วยแบบ {size} px\nจุดเป็นสีม่วงบนแท็บสีอ่อน และเป็น {hex} บนแท็บสีเข้ม",
  ],
  ["book.appIcon.ground", "Ground", "พื้น"],
  ["book.appIcon.groundValue", "Ink {hex}", "หมึก {hex}"],
  ["book.appIcon.ring", "Ring", "วง"],
  ["book.appIcon.ringValue", "Paper {hex}", "กระดาษ {hex}"],
  ["book.appIcon.markSize", "Mark size", "ขนาดเครื่องหมาย"],
  ["book.appIcon.markSizeValue", "{value}% of the tile", "{value}% ของไอคอน"],
  ["book.dot.proposal", "Proposal, not in v1.5", "ข้อเสนอ ยังไม่มีใน v1.5"],
  ["book.dot.title", "One dot. It is where things start.", "จุดเดียว คือที่ที่ทุกอย่างเริ่มต้น"],
  ["book.dot.step1", "1 The reason", "1 เหตุผล"],
  ["book.dot.step2", "2 The loop starts", "2 วงเริ่มต้น"],
  ["book.dot.step3", "3 It keeps going", "3 วงไปต่อ"],
  ["book.dot.step4", "4 It never closes", "4 วงไม่มีวันปิด"],
  ["book.dot.ms", "{value} ms", "{value} ms"],
  ["book.dot.inMark", "In the mark", "ในเครื่องหมาย"],
  ["book.dot.inMarkText", "One dot, never two.", "จุดเดียว ไม่มีสอง"],
  ["book.dot.inNav", "In navigation", "ในเมนูนำทาง"],
  ["book.dot.inNavText", "The dot marks where you are.", "จุดบอกว่าคุณอยู่ตรงไหน"],
  ["book.dot.onBoard", "On the board", "บนกระดาน"],
  [
    "book.dot.onBoardText",
    "The dot is the end of a line that says where a result came from.",
    "จุดคือปลายของเส้น\nที่บอกว่าผลลัพธ์มาจากไหน",
  ],
];

/** The raw string at a dotted key of `orvCanvas`, placeholders unfilled. */
function rawOf(m: typeof en, key: string): unknown {
  return key
    .split(".")
    .reduce<unknown>(
      (node, part) =>
        typeof node === "object" && node !== null
          ? (node as Record<string, unknown>)[part]
          : undefined,
      m.orvCanvas,
    );
}

describe("the Logo part, pages 14 to 25: records and words (ORV-323 rows 3 to 5, 12 to 16, 31, 33)", () => {
  const logo = pagesOfPart("logo");

  it("holds the twelve pages in order, each with its layout, its ground and its title in both languages", () => {
    expect(logo.map((p) => [p.n, p.layout])).toEqual([
      [14, "section"],
      [15, "idea"],
      [16, "primary"],
      [17, "versions"],
      [18, "grounds"],
      [19, "construction"],
      [20, "clearspace"],
      [21, "sizes"],
      [22, "misuse"],
      [23, "history"],
      [24, "appicon"],
      [25, "dot"],
    ]);
    expect(logo.map((p) => copyOf(en, p.title))).toEqual([
      "02 Logo",
      "The idea",
      "Primary logo",
      "Versions",
      "Grounds",
      "Construction",
      "Clear space",
      "Sizes",
      "Do not",
      "History",
      "App icon",
      "The dot",
    ]);
    expect(logo.map((p) => copyOf(th, p.title))).toEqual([
      "02 โลโก้",
      "แนวคิด",
      "โลโก้หลัก",
      "รูปแบบโลโก้",
      "พื้นหลัง",
      "โครงสร้าง",
      "ระยะว่าง",
      "ขนาด",
      "ข้อห้าม",
      "ประวัติ",
      "ไอคอนแอป",
      "จุด",
    ]);
    for (const page of logo) {
      expect(page.section, `page ${page.n}`).toBe("wall.part.logo");
      expect(page.content?.kind, `page ${page.n}`).toBe(page.layout);
    }
    // The grounds of design 2.4 and the rows of section 4: ink, paper, violet, or panels with their own floods.
    const ground = (n: number) => logo.find((p) => p.n === n)?.ground;
    expect(ground(14)).toEqual({ token: "surface.board", mode: "dark" });
    expect(ground(15)).toEqual({ token: "surface.canvas", mode: "dark" });
    expect(ground(16)).toEqual({ token: "surface.canvas", mode: "light" });
    expect(ground(19)).toEqual({ token: "brand.signature", mode: "light" });
    expect(ground(23)).toEqual({ token: "surface.canvas", mode: "dark" });
    expect(ground(25)).toEqual({ token: "brand.signature", mode: "light" });
    expect(logo.filter((p) => p.panels).map((p) => [p.n, p.panels?.length])).toEqual([
      [17, 5],
      [18, 3],
      [21, 2],
      [22, 3 * 3],
      [23, 1],
      [24, 2],
    ]);
  });

  it("puts the footer on every page, no top row on none of them, and the glass on page 14 only", () => {
    for (const page of logo) {
      expect(page.furniture?.header, `page ${page.n}`).not.toBe(false);
      expect(page.furniture?.footer, `page ${page.n}`).toBeDefined();
    }
    expect(logo.filter((p) => p.glass).map((p) => p.n)).toEqual([14]);
    expect(logo[0]?.glass?.map((g) => g.id)).toEqual(["glass-close", "glass-close"]);
    expect(logo[0]?.glass?.map((g) => [g.blur ?? false, g.fade ?? false])).toEqual([
      [true, true],
      [false, true],
    ]);
    expect(logo[0]?.furniture?.opener).toBe(true);
  });

  it("words every key of pages 14 to 25 as the design's copy tables give it, English and Thai", () => {
    expect(DESIGN_COPY.length).toBeGreaterThan(100);
    for (const [key, english, thai] of DESIGN_COPY) {
      expect(rawOf(en, key), `en ${key}`).toBe(english);
      expect(rawOf(th, key), `th ${key}`).toBe(thai);
    }
  });

  it("keeps the earlier key shared with a canvas node, and its text, working", () => {
    // `idea.gloss` is the l-idea node's paraphrase: the hand break is a plain space in a paragraph.
    const quote = NODES.find((n) => n.id === "l-idea")?.body;
    expect(quote?.kind === "quote" && quote.gloss).toBe("idea.gloss");
    expect(copyOf(en, "idea.gloss").replace("\n", " ")).toBe(
      "A loop that does not close, and the dot it stays connected to.",
    );
  });

  it("holds no image on pages 15 to 25 but the live parts' own: the marks are Logo or drawn from GEOMETRY", () => {
    expect(JSON.stringify(logo.slice(1))).not.toMatch(/\.(webp|png|jpe?g|svg)\b/);
    expect(logo.slice(1).every((p) => p.glass === undefined)).toBe(true);
  });
});

describe("the logo's numbers are read from its geometry and the brand spec, never typed (ORV-323 rows 12 and 13, W10)", () => {
  const spec = readFileSync(
    resolve(import.meta.dirname, "../../../../docs/context/brand/orivilo-brand-spec-v1.1.md"),
    "utf8",
  );
  const number = (re: RegExp): number => {
    const found = spec.match(re)?.[1];
    if (found === undefined) throw new Error(`the brand spec has no ${re}`);
    return Number(found);
  };

  it("derives the construction facts from GEOMETRY and finds each in the brand spec", () => {
    expect(MARK_FACTS).toEqual({
      grid: GEOMETRY.mark.viewBox[2],
      radius: GEOMETRY.mark.ring.radius,
      stroke: RING_STROKE.master,
      opening: OPENING_DEG,
      dotRadius: DOT_RADIUS.master,
      margin: 7.5,
      clear: RING_STROKE.master,
      gap: GEOMETRY.horizontal.wordmarkAt[0] - GEOMETRY.mark.viewBox[2],
    });
    expect(number(/\((\d+) × \d+ grid/)).toBe(MARK_FACTS.grid);
    expect(number(/centre \([\d.]+, [\d.]+\), radius ([\d.]+)/)).toBe(MARK_FACTS.radius);
    expect(number(/, stroke (\d+), round caps/)).toBe(MARK_FACTS.stroke);
    expect(number(/\| Opening \| (\d+)°/)).toBe(MARK_FACTS.opening);
    expect(number(/\| Dot +\| radius (\d+)/)).toBe(MARK_FACTS.dotRadius);
    expect(number(/([\d.]+) units of margin/)).toBe(MARK_FACTS.margin);
    expect(number(/\| Clear +\| X = (\d+) units/)).toBe(MARK_FACTS.clear);
    // The margin is what is left of the grid round the ring's outer edge, each side.
    expect((MARK_FACTS.grid - 2 * (MARK_FACTS.radius + MARK_FACTS.stroke / 2)) / 2).toBe(
      MARK_FACTS.margin,
    );
    // The gap is where the wordmark starts, less the mark's own width.
    expect(MARK_FACTS.gap).toBe(40);
  });

  it("draws the ring, the opening and the dot's place from the same numbers", () => {
    expect(OPENING).toEqual({ from: 0, to: 110 });
    expect(ringPath(OPENING.from, OPENING.to)).toBe(GEOMETRY.mark.ring.d);
    expect(RING_110).toBe(GEOMETRY.mark.ring.d);
    // v1.1's 80 degree opening, as the history page drew it, centred 55 degrees above the horizontal.
    expect(RING_80).toBe("M 70.42 25.2 A 52.5 52.5 0 1 0 125.71 63.91");
    const [dx, dy] = ringPoint(55);
    expect([dx, dy]).toEqual([GEOMETRY.mark.dot.cx, GEOMETRY.mark.dot.cy]);
    expect(ringPoint(OPENING.to)).toEqual(GEOMETRY.mark.ring.start);
    expect(ringPoint(OPENING.from)).toEqual(GEOMETRY.mark.ring.end);
    // The opening's arc, the step arcs of page 25 and the closed ring.
    expect(arcPath(0, 110)).toBe("M 127.5 77.5 A 52.5 52.5 0 0 0 57.04 28.17");
    expect(arcPath(0, -90)).toBe("M 127.5 77.5 A 52.5 52.5 0 0 1 75 130");
    expect(arcPath(0, -180)).toBe("M 127.5 77.5 A 52.5 52.5 0 0 1 22.5 77.5");
    expect(closedRingPath()).toBe(
      "M 22.5 77.5 A 52.5 52.5 0 1 0 127.5 77.5 A 52.5 52.5 0 1 0 22.5 77.5",
    );
  });

  /** The words a page's lines print, in reading order, in one language. */
  const printed = (layout: string, m: typeof en): string[] =>
    bookLines(BOOK.find((p) => p.layout === layout) as BookPageRecord).map((l) =>
      textOf(m, l.text),
    );

  it("prints on page 19 the numbers of the geometry, in English and in Thai", () => {
    expect(printed("construction", en)).toEqual([
      "Construction",
      "Grid",
      `${MARK_FACTS.grid} × ${MARK_FACTS.grid}`,
      "Ring radius",
      "52.5",
      "Stroke",
      "30, round caps",
      "Opening",
      "110°, upper right",
      "Dot radius",
      "19",
      "Margin",
      "7.5",
      "The opening sits on the upper right so the ring still reads as an o, not a c.",
    ]);
    expect(printed("construction", th)).toEqual([
      "โครงสร้าง",
      "กริด",
      "150 × 150",
      "รัศมีวง",
      "52.5",
      "ความหนาเส้น",
      "30 ปลายมน",
      "ช่องเปิด",
      "110° ด้านขวาบน",
      "รัศมีจุด",
      "19",
      "ระยะขอบ",
      "7.5",
      "ช่องเปิดอยู่ด้านขวาบน\nวงจึงยังอ่านเป็นตัว o ไม่ใช่ตัว c",
    ]);
  });

  it("prints on page 20 X and the gap, and on page 21 the ladder, its strokes and the print size", () => {
    const clear = printed("clearspace", en);
    expect(clear).toContain(`X = ${MARK_FACTS.clear}`);
    expect(clear).toContain(`Gap ${MARK_FACTS.gap}`);
    expect(printed("clearspace", th)).toContain("ระยะห่าง 40");
    const sizes = printed("sizes", en);
    for (const step of SIZE_STEPS) expect(sizes).toContain(`${step.px} px`);
    expect(sizes).toContain("8 mm");
    expect(sizes).toContain("Not under 20 px high");
    expect(sizes).toContain("Stroke 30");
    expect(sizes).toContain("Stroke 32");
    expect(sizes).toContain("Stroke 34");
    expect(sizes).toContain("24 px form");
    expect(sizes).toContain("16 px form");
    expect(printed("sizes", th)).toContain("8 มม.");
  });

  it("sets the ladder 96, 48, 24 and 16 in the forms and strokes the logo gives each height (rows 13, 38)", () => {
    expect(SIZE_STEPS.map((s) => s.px)).toEqual([96, 48, 24, 16]);
    expect(SIZE_STEPS.map((s) => s.form)).toEqual(["master", "master", "24", "16"]);
    expect(SIZE_STEPS.map((s) => s.stroke)).toEqual([30, 30, 32, 34]);
    for (const step of SIZE_STEPS) {
      expect(logoSize("mark", step.px).form, `${step.px}`).toBe(step.form);
      expect(step.stroke, `${step.px}`).toBe(RING_STROKE[step.form]);
    }
    // 16 is the mark's own minimum; 16, 24 and 48 are the brand spec's favicon, UI and app icon; 8 mm prints.
    expect(SIZE_STEPS.at(-1)?.px).toBe(MINIMUM.mark);
    expect(Number(spec.match(/(\d+) px favicon/)?.[1])).toBe(16);
    expect(Number(spec.match(/(\d+) px UI/)?.[1])).toBe(24);
    expect(Number(spec.match(/(\d+) px app icon/)?.[1])).toBe(48);
    expect(Number(spec.match(/(\d+) mm print/)?.[1])).toBe(8);
    expect(MINIMUM.wordmark).toBe(20);
    expect(en.orvCanvas.book.sizes.wordmarkValue).toContain(String(MINIMUM.wordmark));
  });

  it("reads the five page-24 facts from the palette, the icon record and the logo's minimum", () => {
    const page = BOOK.find((p) => p.layout === "appicon") as BookPageRecord;
    const note = bookLines(page).find(
      (l) => "copy" in l.text && l.text.copy === "book.appIcon.note",
    );
    expect(note && textOf(en, note.text)).toBe(
      "In a browser tab the mark is 16 px, drawn with the 16 px form. The dot stays violet on a light tab and takes #B07FEE on a dark one.",
    );
    expect(note && textOf(th, note.text)).toContain("16 px");
    const rows = printed("appicon", en);
    expect(rows).toEqual(
      expect.arrayContaining(["Ink #16151D", "Paper #F4F4F0", "#B07FEE", "62% of the tile"]),
    );
    expect(APP_ICON).toEqual({ radius: 22.5, mark: 62, tab: MINIMUM.mark });
    expect(paletteHex("ink")).toBe("#16151D");
    expect(JSON.stringify(BOOK)).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  /**
   * Forms of a typed logo number this guard blocks in the Logo part's records and drawing code: the ring
   * radius, the opening, the margin, the grid, a dot radius, a stroke, the clear space or the gap, and a
   * ring path typed out. Each has a failing sample below.
   */
  const TYPED_NUMBER: [string, RegExp][] = [
    ["a typed ring radius", /\b52\.5\b/],
    ["a typed opening", /\b110\b/],
    ["a typed margin", /\b7\.5\b/],
    ["a typed grid", /\b150\s*[×x]\s*150\b|["'`]150["'`]/],
    ["a typed dot radius", /\b(dotRadius|radius|r)\s*[:=]\s*\{?\s*19\b/],
    ["a typed stroke", /\b(stroke|strokeWidth)\w*\s*[:=]\s*\{?\s*(30|32|34)\b/],
    ["a typed clear space or gap", /\b(clear|clearSpace|lockupGap|gap)\s*[:=]\s*(30|40)\b/],
    ["a typed ring path", /M\s*57\.04|A\s*52\.5/],
  ];
  const typedIn = (text: string) => TYPED_NUMBER.filter(([, re]) => re.test(text)).map(([n]) => n);
  const data = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.data.ts"), "utf8");
  const tsx = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.tsx"), "utf8");
  const between = (text: string, from: string, to: string): string => {
    const a = text.indexOf(from);
    const b = text.indexOf(to, a);
    if (a < 0 || b < 0) throw new Error(`no region ${from} to ${to}`);
    return text.slice(a, b);
  };

  it("holds no typed logo number in the Logo part's records or its drawing code", () => {
    const records = between(data, "  // ---- 02 Logo", "  // ---- 04 In use");
    const facts = between(data, "// ---- the logo's numbers", "export const BOOK");
    const code = between(
      tsx,
      "// ---- the v1.6 pages 14 to 25",
      "// ---- the logo, type and palette pages of the previews",
    );
    expect(records.length).toBeGreaterThan(3000);
    expect(facts.length).toBeGreaterThan(1000);
    expect(code.length).toBeGreaterThan(8000);
    expect(typedIn(records)).toEqual([]);
    expect(typedIn(facts)).toEqual([]);
    expect(typedIn(code)).toEqual([]);
    const samples: Record<string, string> = {
      "a typed ring radius": 'art(d("52.5"), { style: "code-md" })',
      "a typed opening": 'art(d("110°, upper right"), { style: "code-md" })',
      "a typed margin": "const margin = 7.5;",
      "a typed grid": 'd("150 × 150")',
      "a typed dot radius": "<DrawnMark dotRadius={19} />",
      "a typed stroke": "const strokeWidth = 30;",
      "a typed clear space or gap": "const gap = 40;",
      "a typed ring path": 'const ring = "M 57.04 28.17 A 52.5 52.5 0 1 0 127.5 77.5";',
    };
    expect(Object.keys(samples).sort()).toEqual(TYPED_NUMBER.map(([n]) => n).sort());
    for (const [name, sample] of Object.entries(samples))
      expect(typedIn(sample), name).toContain(name);
  });
});

describe("pages 22, 23, 24 and 25 read their records (ORV-323 rows 14 to 16, W12)", () => {
  const page = (layout: string) => BOOK.find((p) => p.layout === layout) as BookPageRecord;

  it("lists the eight misuses of page 22 in the page's order, on cells 2 to 9", () => {
    const content = page("misuse").content;
    if (content?.kind !== "misuse") throw new Error("no misuse page");
    expect(content.cells.map((c) => c.misuse)).toEqual([
      "stretch",
      "rotate",
      "ring",
      "dot",
      "close",
      "glow",
      "font",
      "contrast",
    ]);
    expect(content.cells.map((c) => textOf(en, c.caption.text))).toEqual([
      "Stretch",
      "Rotate",
      "Recolour the ring",
      "Change the dot colour",
      "Close the loop",
      "Add a glow or shadow",
      "Set the name in a font",
      "Use a low-contrast ground",
    ]);
    // Captions sit at the cell's foot in rows 1 and 2, at its head in row 3.
    expect(content.cells.map((c) => c.at)).toEqual([
      "foot",
      "foot",
      "foot",
      "foot",
      "foot",
      "head",
      "head",
      "head",
    ]);
    expect(page("misuse").panels?.map((p) => p.flood.token)).toEqual([
      "surface.canvas",
      ...Array.from({ length: 7 }, () => "surface.card"),
      "surface.disabled",
    ]);
  });

  it("sets the five versions of page 23 with the lime dot only in v1.1, and v1.5 live and current", () => {
    const content = page("history").content;
    if (content?.kind !== "history") throw new Error("no history page");
    expect(content.versions.map((v) => v.key)).toEqual(["v1.1", "v1.2", "v1.3", "v1.4", "v1.5"]);
    expect(content.versions.map((v) => v.dot)).toEqual([
      "lime",
      "violet",
      "violet",
      "violet",
      "mark",
    ]);
    expect(content.versions.map((v) => v.ring)).toEqual([
      RING_80,
      RING_80,
      RING_110,
      RING_110,
      null,
    ]);
    expect(content.versions.map((v) => v.current ?? false)).toEqual([
      false,
      false,
      false,
      false,
      true,
    ]);
    expect(content.versions.map((v) => textOf(en, v.change.text))).toEqual([
      "Lime dot, 80° opening",
      "Violet dot",
      "110° opening, dot as wide as the stroke",
      "Dot radius 21",
      `Dot radius ${DOT_RADIUS.master}`,
    ]);
    expect(page("history").panels?.map((p) => p.flood.token)).toEqual(["surface.card"]);
  });

  it("gives page 24 three app icons, two live tabs light then dark, and the icon's mark at 62 percent", () => {
    const content = page("appicon").content;
    if (content?.kind !== "appicon") throw new Error("no appicon page");
    expect(content.icons.map((i) => i.side)).toEqual([0.22, 0.09, 0.044]);
    expect(content.tabs).toEqual(["light", "dark"]);
    expect(page("appicon").panels?.map((p) => [p.flood.token, p.flood.mode])).toEqual([
      ["brand.signature", "dark"],
      ["surface.canvas", "light"],
    ]);
  });

  it("reads page 25's four times from the duration tokens, in step order, never as a typed number", () => {
    const content = page("dot").content;
    if (content?.kind !== "dot") throw new Error("no dot page");
    expect(content.steps.map((s) => s.duration)).toEqual([
      "duration.0",
      "duration.120",
      "duration.200",
      "duration.320",
    ]);
    const ms = (token: string) =>
      parseFloat(String(tokens.resolve(tokens.get("primitive", token) as never, "light").value));
    expect(content.steps.map((s) => ms(s.duration))).toEqual([0, 120, 200, 320]);
    expect(content.steps.map((s) => textOf(en, s.time.text))).toEqual([
      "0 ms",
      "120 ms",
      "200 ms",
      "320 ms",
    ]);
    expect(content.steps.map((s) => s.mark)).toEqual(["dot", "quarter", "half", "logo"]);
    expect(JSON.stringify(content.steps.map((s) => s.duration))).not.toMatch(/\d{3}ms/);
  });
});

describe("the book's lines and grounds read tokens that draw under the brand profile (ORV-323 design 13)", () => {
  const data = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.data.ts"), "utf8");
  const tsx = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.tsx"), "utf8");
  const page = (n: number) => BOOK.find((p) => p.n === n) as BookPageRecord;

  it("names the paints of design 13.1, token for token and mode for mode (F1, F1 strong, F1 rim)", () => {
    expect(DATA.RULE_ON_INK).toEqual({ token: "surface.hover", mode: "dark" });
    expect(DATA.RULE_ON_PAPER).toEqual({ token: "surface.hover", mode: "light" });
    expect(DATA.RULE_CONTROL).toEqual({ token: "text.disabled", mode: "light" });
    expect(DATA.GLASS_RIM).toEqual({ token: "border.control-hover", mode: "dark" });
    expect(DATA.BOARD_DARK).toEqual({ token: "surface.board", mode: "dark" });
  });

  it("has no SUNKEN paint: the deep grounds are the book's near black (F5)", () => {
    expect("SUNKEN" in DATA).toBe(false);
    for (const n of [1, 3, 4, 7, 9, 12, 14])
      expect(page(n).ground, `page ${n}`).toEqual({ token: "surface.board", mode: "dark" });
  });

  it("gives page 22 its own ground, the hairline on paper, so no Studio colour shows in its gaps (F4)", () => {
    expect(page(22).ground).toEqual({ token: "surface.hover", mode: "light" });
    expect(page(22).ground).toEqual(DATA.RULE_ON_PAPER);
  });

  /**
   * The forms a token name takes in the art's source: a quoted string in double, single or back
   * quotes (a `tokenVar("x")` argument, a `token: "x"` field), and a custom property `--ds-x`.
   */
  const named = (text: string, token: string): boolean => {
    const dashed = token.replaceAll(".", "-");
    return (
      new RegExp(`["'\`]${token.replaceAll(".", "\\.")}["'\`]`).test(text) ||
      new RegExp(`--ds-${dashed}(?![\\w-])`).test(text)
    );
  };

  it("reads none of the three tokens ORV-322 made transparent or moved, in any form (F1 to F5)", () => {
    for (const token of ["border.subtle", "border.control", "surface.sunken"]) {
      expect(named(data, token), `data reads ${token}`).toBe(false);
      expect(named(tsx, token), `tsx reads ${token}`).toBe(false);
    }
    // One failing sample for each form the guard blocks, and one that must stay allowed.
    const samples: Record<string, string> = {
      "a double-quoted token": 'tokenVar("border.subtle")',
      "a single-quoted token": "tokenVar('border.subtle')",
      "a back-quoted token": "tokenVar(`border.subtle`)",
      "a token field": '{ token: "border.subtle", mode: "dark" }',
      "a custom property": "stroke: var(--ds-border-subtle)",
    };
    for (const [form, sample] of Object.entries(samples))
      expect(named(sample, "border.subtle"), form).toBe(true);
    expect(named('{ token: "border.control-hover" }', "border.control"), "the rim token").toBe(
      false,
    );
    expect(named("var(--ds-border-control-hover)", "border.control"), "the rim property").toBe(
      false,
    );
  });

  /** The function each line of the source sits in: the nearest `function Name` above it. */
  const functionsHolding = (needle: string): string[] => {
    const out = new Set<string>();
    let at = "(top)";
    for (const line of tsx.split("\n")) {
      const m = /^(?:export )?function (\w+)/.exec(line);
      if (m) at = m[1] as string;
      if (line.includes(needle)) out.add(at);
    }
    return [...out].sort();
  };

  it("keeps `border-border-subtle` only on the sample brand's live product UI and its sheets (A1, N1, N2)", () => {
    // The phone's app bar, the two design system sheets, their body and the live page body: the
    // ORV-322 look at rest (design 13.2, "left"). Every other place of the art took a row.
    expect(functionsHolding("border-border-subtle")).toEqual([
      "BaseSheet",
      "ComposedSheet",
      "PageBody",
      "PhoneBoardScreen",
      "SheetBody",
    ]);
    expect(functionsHolding("border-border-card")).toEqual(["ComposedSheet"]);
  });

  it("draws the card and frame edges of pages 28 and 30 and the share card from `surface.hover` (A1)", () => {
    for (const fn of ["WhyColours", "DarkSet", "IconsPage", "ShareCard", "PaletteSpecimen"])
      expect(functionsHolding("border-surface-hover"), fn).toContain(fn);
  });

  it("gives the chapter nodes the Studio's own fill tone for their edges and chips (N1, N2)", () => {
    // Rows holds the chips, the version swatches and the segments; the contrast and demo bodies hold their samples.
    for (const fn of ["Rows", "ContrastBody", "DemoBody"])
      expect(functionsHolding("border-surface-sunken"), fn).toContain(fn);
    const stack = tsx.slice(
      tsx.indexOf("function BookStack"),
      tsx.indexOf("// ---- the design system sheets"),
    );
    expect(stack).toMatch(/h-1\.5 rounded-t-media bg-surface-sunken/);
    expect(stack).not.toMatch(/border/);
    const chips = tsx.slice(
      tsx.indexOf('case "chips":'),
      tsx.indexOf('case "', tsx.indexOf('case "chips":') + 10),
    );
    expect(chips).toMatch(/rounded-check bg-surface-sunken/);
    expect(chips).not.toMatch(/border/);
    const palette = tsx.slice(
      tsx.indexOf("function PaletteBody"),
      tsx.indexOf("function ContrastBody"),
    );
    expect(palette).toMatch(/ds-node__media flex bg-surface-sunken p-px/);
    expect(palette).not.toMatch(/border/);
  });

  it("gives page 07's Thai claim its own key, three hand-broken lines, and the node keeps the shared one (F6)", () => {
    expect(copyOf(th, "book.positioning.gloss").split("\n")).toEqual([
      "แพลตฟอร์มแบรนด์เดียว",
      "ที่ทุกชิ้นงานสืบกลับไปถึง",
      "เหตุผลทางธุรกิจได้",
    ]);
    // The English twin keeps its wording, with no break; the shared key stays one unbroken line.
    expect(copyOf(en, "book.positioning.gloss")).toBe(copyOf(en, "positioning.gloss"));
    expect(copyOf(th, "positioning.gloss")).not.toContain("\n");
    // The Thai lines put back together are the shared key's words.
    expect(copyOf(th, "book.positioning.gloss").replaceAll("\n", "")).toBe(
      copyOf(th, "positioning.gloss"),
    );
    const claim = (page(7).content as { card: { claim: ArtText } }).card.claim;
    expect(claim.text).toEqual({ copy: "book.positioning.gloss" });
  });
});

// ---- ORV-331 slice S2: the Colour and type part, pages 26 to 34

/**
 * Every key of pages 26 to 34 with its English and Thai, word for word from the design's section 14.8
 * ("\n" is a hand break, written `//` in the design). The keys that already existed and are read again
 * are in the list, so a changed word on the canvas fails here too.
 */
const DESIGN_COPY_S2: readonly (readonly [key: string, en: string, th: string])[] = [
  ["book.title.palette", "Palette", "ชุดสี"],
  ["book.title.why", "Why these colours", "ทำไมจึงเป็นสีเหล่านี้"],
  ["book.title.contrast", "Contrast", "ความต่างของสี"],
  ["book.title.darkSet", "Dark set", "ชุดสีโหมดมืด"],
  ["book.title.colourRules", "Colour rules", "กติกาการใช้สี"],
  ["book.title.type", "Type", "ตัวอักษร"],
  ["book.title.scale", "Scale", "ลำดับขนาดตัวอักษร"],
  ["book.title.thaiLatin", "Thai and Latin", "ไทยและละติน"],
  ["palette.canvas", "Canvas", "พื้น"],
  ["palette.ink", "Ink", "หมึก"],
  ["palette.violet", "Violet", "ม่วง"],
  ["palette.violetDark", "Violet on ink", "ม่วงบนเข้ม"],
  ["palette.lime", "Lime", "เขียวมะนาว"],
  ["wall.canvasRole", "The main ground", "พื้นหลัก"],
  ["wall.inkRole", "Text and dark grounds", "ตัวอักษรและพื้นเข้ม"],
  ["wall.violetRole", "The signature", "สีเอกลักษณ์"],
  ["role.violetDark", "Violet on a dark ground", "ม่วงบนพื้นเข้ม"],
  ["wall.limeRole", "Under 2, one intent action", "ไม่ถึง 2\nปุ่ม intent\nปุ่มเดียว"],
  [
    "book.why.r1",
    "The personality asks for one vivid signature.",
    "บุคลิกของแบรนด์\nต้องการสีเอกลักษณ์ที่สดหนึ่งสี",
  ],
  [
    "book.why.r2",
    "The category crowds 250 to 265°, so it moved to 272°.",
    "หมวดนี้ใช้ 250 ถึง 265° กันแน่น\nจึงขยับมาที่ 272°",
  ],
  ["book.why.r3", "The owner chose violet.", "เจ้าของแบรนด์เลือกสีม่วง"],
  ["contrast.whiteOnViolet", "White on violet", "ขาวบนม่วง"],
  ["contrast.inkOnCanvas", "Ink on canvas", "หมึกบนพื้น"],
  ["contrast.violetOnCanvas", "Violet on canvas", "ม่วงบนพื้น"],
  ["contrast.inkOnViolet", "Ink on violet for dark grounds", "หมึกบนม่วงสำหรับพื้นเข้ม"],
  ["contrast.textOnCard", "Text on a dark card", "ตัวอักษรบนการ์ดสีเข้ม"],
  ["contrast.secondaryOnCard", "Secondary text on a dark card", "ตัวอักษรรองบนการ์ดสีเข้ม"],
  [
    "book.contrast.needs",
    "Text needs 4.5 : 1, interface parts 3 : 1.",
    "ตัวอักษรต้องถึง 4.5 : 1 ชิ้นส่วนหน้าจอ 3 : 1",
  ],
  ["book.contrast.computed", "Computed, not judged by eye.", "คำนวณจากค่าสี ไม่ได้กะด้วยสายตา"],
  ["book.essence.eyebrow", "Brand essence", "แก่นของแบรนด์"],
  [
    "book.darkSet.lead",
    "Dark is part of the palette, not an inversion.",
    "โหมดมืดเป็นส่วนหนึ่งของชุดสี ไม่ใช่การกลับสี",
  ],
  ["book.colour.openGuidebook", "Open the guidebook", "เปิดคู่มือแบรนด์"],
  ["book.darkSet.surface", "Surface", "พื้นหลัง"],
  ["book.darkSet.card", "Card", "การ์ด"],
  ["book.darkSet.text", "Text", "ตัวอักษร"],
  ["book.darkSet.secondary", "Secondary", "ตัวอักษรรอง"],
  ["book.darkSet.action", "Action", "ปุ่มหลัก"],
  ["book.darkSet.intent", "Intent", "ปุ่ม intent"],
  ["book.rules.rule", "Rule {n}", "กติกาข้อ {n}"],
  [
    "book.rules.r1",
    "Violet is the signature and the main action.",
    "ม่วงคือสีเอกลักษณ์\nและสีของปุ่มหลัก",
  ],
  [
    "book.rules.r2",
    "Lime is the one intent action on a screen.",
    "เขียวมะนาวคือปุ่ม intent\nที่มีได้ปุ่มเดียวต่อหน้าจอ",
  ],
  ["book.rules.r3", "Feedback has its own four colours.", "การแจ้งสถานะ\nมีสีของตัวเองสี่สี"],
  [
    "book.rules.r4",
    "Lime, violet and feedback never stand in for each other.",
    "เขียวมะนาว ม่วง และสีสถานะ\nไม่ใช้แทนกัน",
  ],
  ["book.rules.success", "Success", "สำเร็จ"],
  ["book.rules.warning", "Warning", "คำเตือน"],
  ["book.rules.danger", "Danger", "อันตราย"],
  ["book.rules.info", "Info", "ข้อมูล"],
  ["book.rules.saved", "Saved", "บันทึกแล้ว"],
  ["wall.latinRole", "Latin, every style", "ละตินทุกรูปแบบ"],
  ["wall.thaiHeadRole", "Thai headings, loopless", "หัวเรื่องไทย แบบไม่มีหัว"],
  ["wall.thaiBodyRole", "Thai body, looped", "เนื้อความไทย แบบมีหัว"],
  [
    "book.type.interNote",
    "400 500. IBM Plex Mono carries tokens and code.",
    "400 500\nIBM Plex Mono ใช้กับโทเค็นและโค้ด",
  ],
  ["book.scale.display", "Display", "ตัวพาดหัว"],
  ["book.scale.heading", "Heading", "หัวข้อ"],
  ["book.scale.body", "Body", "เนื้อความ"],
  ["book.scale.small", "Small", "ตัวเล็ก"],
  ["book.scale.underReview", "Under review", "อยู่ระหว่างทบทวน"],
  [
    "book.scale.flag",
    "Measured on 30 Nov 2026: at 56, 32 and 24 px the upper marks of Thai headings leave the line box. A line height near 1.4 clears everyday text.",
    "วัดเมื่อ 30 พ.ย. 2026: ที่ 56, 32 และ 24 px สระและวรรณยุกต์ด้านบนของหัวเรื่องไทยล้นกรอบบรรทัด\nระยะบรรทัดราว 1.4 ทำให้ข้อความทั่วไปไม่ล้น",
  ],
  ["book.thaiLatin.eyebrow", "Thai and Latin together", "ไทยกับละตินใช้ร่วมกัน"],
  ["book.thaiLatin.loopless", "Loopless for headings", "หัวเรื่องใช้ตัวไม่มีหัว"],
  ["book.thaiLatin.looplessText", "Anuphan in every heading size.", "Anuphan ในหัวเรื่องทุกขนาด"],
  ["book.thaiLatin.looped", "Looped for reading", "เนื้อความใช้ตัวมีหัว"],
  ["book.thaiLatin.loopedText", "Sarabun in body text.", "Sarabun ในเนื้อความ"],
  ["book.thaiLatin.tracking", "No tracking on Thai", "ไม่ปรับระยะตัวอักษรไทย"],
  [
    "book.thaiLatin.trackingText",
    "No letter-spacing and no capitals rule.",
    "ไม่ยืดระยะห่างตัวอักษร ไม่มีกฎตัวพิมพ์ใหญ่",
  ],
  ["book.thaiLatin.weight", "One weight name across scripts", "น้ำหนักเดียวกันทั้งไทยและละติน"],
  ["book.thaiLatin.weightText", "500 with 500, 400 with 400.", "500 คู่กับ 500, 400 คู่กับ 400"],
  ["book.thaiLatin.stack", "A stack, not a guess", "เรียงฟอนต์ไว้ ไม่ปล่อยให้เดา"],
  [
    "book.thaiLatin.stackText",
    "Inter, then the Thai face, then the system font.",
    "Inter ตามด้วยฟอนต์ไทย แล้วฟอนต์ของระบบ",
  ],
];

describe("the Colour and type part, pages 26 to 34: records, words and numbers (ORV-331, ORV-323 rows 1 to 7, 17 to 20, 22, 31, 33)", () => {
  const colour = pagesOfPart("colour");
  const brandTokens = BRAND_PROFILES[0]?.tokens ?? tokens;
  const content = <K extends BookContent["kind"]>(n: number, kind: K) => {
    const c = BOOK.find((p) => p.n === n)?.content;
    if (c?.kind !== kind) throw new RangeError(`page ${n} holds no ${kind}`);
    return c as Extract<BookContent, { kind: K }>;
  };
  const dataSource = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.data.ts"), "utf8");
  const tsxSource = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.tsx"), "utf8");

  it("holds the nine pages in order, each with its layout, its title in both languages and its ground", () => {
    expect(colour.map((p) => [p.n, p.layout])).toEqual([
      [26, "section"],
      [27, "proportion"],
      [28, "why"],
      [29, "contrast"],
      [30, "darkset"],
      [31, "rules"],
      [32, "panels"],
      [33, "scale"],
      [34, "thailatin"],
    ]);
    expect(colour.map((p) => copyOf(en, p.title))).toEqual([
      "03 Colour and type",
      "Palette",
      "Why these colours",
      "Contrast",
      "Dark set",
      "Colour rules",
      "Type",
      "Scale",
      "Thai and Latin",
    ]);
    expect(colour.map((p) => copyOf(th, p.title))).toEqual([
      "03 สีและตัวอักษร",
      "ชุดสี",
      "ทำไมจึงเป็นสีเหล่านี้",
      "ความต่างของสี",
      "ชุดสีโหมดมืด",
      "กติกาการใช้สี",
      "ตัวอักษร",
      "ลำดับขนาดตัวอักษร",
      "ไทยและละติน",
    ]);
    // The contents' names: the part's pages after its opener, from the records.
    expect(namesOfPart("colour").map((p) => copyOf(en, p.title))).toEqual([
      "Palette",
      "Why these colours",
      "Contrast",
      "Dark set",
      "Colour rules",
      "Type",
      "Scale",
      "Thai and Latin",
    ]);
    for (const page of colour) {
      expect(page.section, `page ${page.n}`).toBe("wall.part.colour");
      expect(page.content?.kind, `page ${page.n}`).toBe(page.layout);
      expect(page.furniture?.header, `page ${page.n}`).not.toBe(false);
      expect(page.furniture?.footer, `page ${page.n}`).toBeDefined();
    }
    const ground = (n: number) => colour.find((p) => p.n === n)?.ground;
    expect(ground(26)).toEqual(DATA.BOARD_DARK);
    expect(ground(27)).toEqual(PAPER);
    expect(ground(28)).toEqual(DATA.BOARD_DARK);
    expect(ground(30)).toEqual(DATA.INK);
    expect(ground(32)).toEqual(PAPER);
    expect(ground(33)).toEqual(PAPER);
    expect(ground(34)).toEqual(DATA.INK);
    // The floods of 29 and 31 are the page's panels; 32's three panels are its content (design D-32, as D-05).
    expect(colour.filter((p) => p.panels).map((p) => [p.n, p.panels?.length])).toEqual([
      [29, 6],
      [31, 4],
    ]);
    expect(content(32, "panels").panels).toHaveLength(3);
    // The four panels of 31 and the six of 29 are the design's floods, token for token.
    const floods = (n: number) => colour.find((p) => p.n === n)?.panels?.map((f) => f.flood);
    expect(floods(29)).toEqual([
      VIOLET,
      PAPER,
      PAPER,
      DATA.VIOLET_ON_INK,
      DATA.CARD_DARK,
      DATA.CARD_DARK,
    ]);
    expect(floods(31)).toEqual([PAPER, DATA.INK, DATA.CARD_LIGHT, DATA.VIOLET_ON_INK]);
  });

  it("opens the part on page 26 with glass-low, blurred and sharp, and lays glass nowhere else in it (D-26)", () => {
    expect(colour.filter((p) => p.glass).map((p) => p.n)).toEqual([26]);
    const glass = colour[0]?.glass ?? [];
    expect(glass.map((g) => g.id)).toEqual(["glass-low", "glass-low"]);
    expect(glass.map((g) => [g.blur ?? false, g.opacity ?? 1, g.fade ?? false])).toEqual([
      [true, 0.45, false],
      [false, 1, false],
    ]);
    expect(glass.map((g) => g.box)).toEqual([
      { x: 0.5, y: 0.584, w: 0.9, h: 1.152 },
      { x: 0.42, y: 0.112, w: 0.7, h: 0.896 },
    ]);
    expect(colour[0]?.furniture?.opener).toBe(true);
    // The numeral, the name and the list of the opener come from the part's record.
    expect(partOf("colour").numeral).toBe("03");
    expect(copyOf(en, partOf("colour").name)).toBe("Colour and type");
  });

  it("draws page 27's fields in 60 : 30 : 10 from the record's numbers, the stack at its own width (D-27, row 17)", () => {
    const page = content(27, "proportion");
    expect(page.fields.map((f) => [f.colour, f.share])).toEqual([
      ["canvas", 60],
      ["ink", 30],
      ["violet", 10],
    ]);
    expect(page.fields.reduce((sum, f) => sum + f.share, 0)).toBe(100);
    expect(page.stack.cells.map((c) => c.colour)).toEqual(["violetDark", "lime"]);
    // The strip is .920 of the page and the stack .092 of it; the three fields share the rest by their numbers.
    const widths = page.fields.map((f) => (f.share / 100) * (page.box.w - page.stack.w) * 1280);
    const [w60, w30, w10] = widths as [number, number, number];
    expect(Math.abs(w60 - 6 * w10), "60 against 10").toBeLessThanOrEqual(0.5);
    expect(Math.abs(w30 - 3 * w10), "30 against 10").toBeLessThanOrEqual(0.5);
    expect(page.box).toEqual({ x: 0.04, y: 0.112, w: 0.92, h: 0.776 });
    expect(page.stack.w).toBe(0.092);
    expect(page.stack.cells.reduce((sum, c) => sum + c.h, 0)).toBeCloseTo(page.box.h, 3);
    // No field carries a width of its own: the width is the numbers' share, so it cannot drift from them.
    for (const f of page.fields) expect(Object.keys(f)).not.toContain("w");
    // Each field names its palette colour and prints its hex from PALETTE; the numerals are the shares.
    for (const f of [...page.fields, ...page.stack.cells]) {
      expect(f.hex.text, f.colour).toEqual({ palette: f.colour });
      expect("copy" in f.name.text && f.name.text.copy, f.colour).toBe(`palette.${f.colour}`);
    }
    expect(page.fields.map((f) => "data" in f.numeral.text && f.numeral.text.data)).toEqual([
      "60",
      "30",
      "10",
    ]);
    // The canvas field alone has an edge, the light control hover; the others sit on their own colour.
    expect(page.fields.map((f) => f.edge)).toEqual([
      { token: "border.control-hover", mode: "light" },
      undefined,
      undefined,
    ]);
  });

  it("computes page 29's six ratios from the pairs' paints and reads 7.3, 16.4, 6.6, 6.1, 14.7 and 7.0 (D-29, row 18, W9)", () => {
    const pairs = content(29, "contrast").pairs;
    expect(pairs.map((p) => p.n)).toEqual([1, 2, 3, 4, 5, 6]);
    const hex = (paint: Paint) => DATA.hexOfPaint(paint);
    // The sheet's own hex (design 14.7), each pair's text and ground, as the paints resolve under `orivilo`.
    expect(pairs.map((p) => [hex(p.fg), hex(p.flood)])).toEqual([
      ["#FFFFFF", "#7A22C7"],
      ["#16151D", "#F4F4F0"],
      ["#7A22C7", "#F4F4F0"],
      ["#16151D", "#B07FEE"],
      ["#F2F1EC", "#1E1D26"],
      ["#A9A7B3", "#1E1D26"],
    ]);
    expect(
      pairs.map((p) => (p.ratio.text as { data: string }).data),
      "the ratios shown",
    ).toEqual(["7.3", "16.4", "6.6", "6.1", "14.7", "7.0"]);
    for (const p of pairs) {
      const computed = contrastRatio(hex(p.fg), hex(p.flood));
      expect(computed, `pair ${p.n}`).toBeGreaterThanOrEqual(4.5);
      expect((p.ratio.text as { data: string }).data, `pair ${p.n} reads its own pair`).toBe(
        (computed ?? 0).toFixed(1),
      );
      expect(p.ratio.ink, `pair ${p.n} ratio ink`).toEqual(p.fg);
      expect(p.name.ink, `pair ${p.n} name ink`).toEqual(p.fg);
    }
    // The fifth reads 14.7 where the sheet prints 14.8: the exact ratio is 14.7496 (a known difference, row 18).
    const [fg5, bg5] = [pairs[4]?.fg, pairs[4]?.flood] as [Paint, Paint];
    expect(contrastRatio(hex(fg5), hex(bg5))).toBe(14.7);
    // The note and its label sit in the first field only, as two keys, so the label is its own line.
    expect(pairs.map((p) => p.note !== undefined)).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(pairs[0]?.note?.computed.text).toEqual({ copy: "book.contrast.computed" });
    expect(pairs[0]?.note?.needs.text).toEqual({ copy: "book.contrast.needs" });
    // The "Aa" is a decoration: the pair's own text paint at the page's share over the field's ground.
    for (const p of pairs) {
      expect(p.aa.decorative, `pair ${p.n} Aa`).toBe(true);
      expect(p.aa.mix, `pair ${p.n} Aa mix`).toEqual({ over: p.flood, share: 0.3 });
      expect(p.aa.ink).toEqual(p.fg);
    }
  });

  /**
   * The forms of a typed ratio this guard blocks, each with a failing sample: a quoted string in
   * double, single or back quotes, and a number written after a `ratio:` field.
   */
  const RATIO = "7\\.3|16\\.4|6\\.6|6\\.1|14\\.7|14\\.8|7\\.0";
  const TYPED_RATIO: [string, RegExp][] = [
    ["a double-quoted ratio", new RegExp(`"(?:${RATIO})"`)],
    ["a single-quoted ratio", new RegExp(`'(?:${RATIO})'`)],
    ["a back-quoted ratio", new RegExp(`\`(?:${RATIO})\``)],
    ["a numeric ratio field", new RegExp(`ratio:\\s*(?:${RATIO})\\b`)],
  ];
  const typedRatios = (text: string) =>
    TYPED_RATIO.filter(([, re]) => re.test(text)).map(([name]) => name);

  it("types no ratio in the data module or the page code: page 29 computes each one", () => {
    expect(typedRatios(dataSource)).toEqual([]);
    expect(typedRatios(tsxSource)).toEqual([]);
    const samples: Record<string, string> = {
      "a double-quoted ratio": 'art(d("7.3"), { k: 1.42 }, ink)',
      "a single-quoted ratio": "art(d('16.4'), { k: 1.42 }, ink)",
      "a back-quoted ratio": "art(d(`14.8`), { k: 1.42 }, ink)",
      "a numeric ratio field": "{ ratio: 6.6 }",
    };
    expect(Object.keys(samples).sort()).toEqual(TYPED_RATIO.map(([n]) => n).sort());
    for (const [name, sample] of Object.entries(samples))
      expect(typedRatios(sample), name).toContain(name);
  });

  it("reads page 30's six dots from the paints and prints each hex from the paint (D-30, row 19)", () => {
    const page = content(30, "darkset");
    expect(page.rows.map((r) => copyOf(en, (r.label.text as { copy: never }).copy))).toEqual([
      "Surface",
      "Card",
      "Text",
      "Secondary",
      "Action",
      "Intent",
    ]);
    expect(page.rows.map((r) => DATA.dotHex(r.dot))).toEqual([
      "#16151D",
      "#1E1D26",
      "#F2F1EC",
      "#A9A7B3",
      "#B07FEE",
      "#D9F66F",
    ]);
    // The first two dots sit on the ground they name, so they carry the control edge; the intent dot is the palette's lime.
    expect(page.rows.map((r) => r.edge === true)).toEqual([true, true, false, false, false, false]);
    expect(page.rows.map((r) => (typeof r.dot === "string" ? r.dot : r.dot.token))).toEqual([
      "surface.canvas",
      "surface.card",
      "text.primary",
      "text.secondary",
      "action.primary",
      "lime",
    ]);
    expect(page.frame).toEqual({ x: 0.04, y: 0.248, w: 0.54, h: 0.608 });
  });

  it("names each step of page 33 in label-md over its value in code-md, 14 px at 500 over 14 px at 400 (R-S2-5, design 15.10)", () => {
    const page = content(33, "scale");
    expect(page.rows.map((r) => r.name.size)).toEqual(Array(6).fill({ style: "label-md" }));
    expect(page.rows.map((r) => r.step.size)).toEqual(Array(6).fill({ style: "code-md" }));
    const token = (style: string, property: "fontSize" | "fontWeight") => {
      const t = brandTokens.get("semantic", `type.${style.replace("-", ".")}`);
      if (!t) throw new RangeError(`no token type.${style}`);
      const value = brandTokens.resolve(t, "light").value as Record<string, string | number>;
      return parseFloat(String(value[property]));
    };
    expect(token("label-md", "fontSize")).toBe(14);
    expect(token("label-md", "fontWeight")).toBe(500);
    expect(token("code-md", "fontSize")).toBe(14);
    expect(token("code-md", "fontWeight")).toBe(400);
  });

  it("sets page 33's six steps as data, each specimen through the type token of its step (D-33, row 20)", () => {
    const page = content(33, "scale");
    expect(page.rows.map((r) => [r.px, r.leading])).toEqual([
      [56, 1.2],
      [32, 1.25],
      [24, 1.3],
      [20, 1.7],
      [16, 1.7],
      [14, 1.6],
    ]);
    expect(page.rows.map((r) => (r.step.text as { data: string }).data)).toEqual([
      "56 / 1.2",
      "32 / 1.25",
      "24 / 1.3",
      "20 / 1.7",
      "16 / 1.7",
      "14 / 1.6",
    ]);
    expect(page.rows.map((r) => ("k" in r.specimen.size ? "k" : r.specimen.size.style))).toEqual([
      "k",
      "display-md",
      "heading-md",
      "heading-sm",
      "body-md",
      "body-sm",
    ]);
    expect(page.rows.map((r) => ("k" in r.specimen.size ? r.specimen.size.k : 0))).toEqual([
      1, 0, 0, 0, 0, 0,
    ]);
    // A type step is one composite token: `display-md` is `type.display.md`, its size "32px" and its leading 1.25.
    const token = (style: string, property: "fontSize" | "lineHeight") => {
      const t = brandTokens.get("semantic", `type.${style.replace("-", ".")}`);
      if (!t) throw new RangeError(`no token type.${style}`);
      const value = brandTokens.resolve(t, "light").value as Record<string, string | number>;
      return parseFloat(String(value[property]));
    };
    page.rows.forEach((row, i) => {
      const style = "k" in row.specimen.size ? "display-lg" : row.specimen.size.style;
      expect(token(style, "fontSize"), `step ${i + 1} size`).toBe(row.px);
      if (i < 5) expect(token(style, "lineHeight"), `step ${i + 1} leading`).toBe(row.leading);
    });
    // The Small step keeps the page's label 14 / 1.6 and is drawn with body-sm at 1.7: a known difference (row 20).
    expect(token("body-sm", "lineHeight")).toBe(1.7);
    expect(page.rows[5]?.leading).toBe(1.6);
    // The table of the sheet: the tops and heights meet end to end over [.222, .759].
    expect(page.rows.map((r) => r.top)).toEqual([0.222, 0.353, 0.448, 0.532, 0.616, 0.69]);
    page.rows.forEach((row, i) => {
      const next = page.rows[i + 1]?.top ?? page.table.y + page.table.h;
      expect(row.top + row.h, `row ${i + 1} meets the next`).toBeCloseTo(next, 3);
    });
    // The specimens are data in both languages: two scripts on a line, never copy.
    expect(page.rows.map((r) => "data" in r.specimen.text && r.specimen.text.data)).toEqual([
      "Ideas ให้ไอเดียมีตัวตน",
      "Give your ideas a world. ให้ไอเดียมีตัวตน",
      "Give your ideas a world. ให้ไอเดียมีตัวตน",
      "Give your ideas a world. ให้ไอเดียมีตัวตน",
      "ORIVILO turns a business brief into a brand and a product. ทุกชิ้นงานย้อนกลับไปหาเหตุผลของมันได้",
      "ORIVILO turns a business brief into a brand and a product. ทุกชิ้นงานย้อนกลับไปหาเหตุผลของมันได้",
    ]);
    // The flag: the chip and the text are the two labels of the page, each its own key.
    expect(page.flag.chip).toBe("book.scale.underReview");
    expect(page.flag.text.text).toEqual({ copy: "book.scale.flag" });
    expect(page.flag.ink).toEqual(DATA.WARNING_ON_PAPER);
  });

  it("sets page 31's four rules on their grounds and draws rule 4's misuse as a pill, not a button (D-31)", () => {
    const page = content(31, "rules");
    expect(
      page.quarters.map((q) => (q.rule.text as unknown as { params: { n: number } }).params.n),
    ).toEqual([1, 2, 3, 4]);
    expect(
      page.quarters.map((q) => (q.statement.text as { copy: string }).copy),
      "the statements",
    ).toEqual(["book.rules.r1", "book.rules.r2", "book.rules.r3", "book.rules.r4"]);
    expect(page.quarters.map((q) => q.flood)).toEqual([
      PAPER,
      DATA.INK,
      DATA.CARD_LIGHT,
      DATA.VIOLET_ON_INK,
    ]);
    // The rule label and the statement take the ink their quarter asks for (design D-31).
    expect(page.quarters.map((q) => [q.rule.ink, q.statement.ink])).toEqual([
      [DATA.TEXT_ON_LIGHT_2, DATA.TEXT_ON_LIGHT],
      [DATA.TEXT_ON_DARK_2, DATA.TEXT_ON_DARK],
      [DATA.TEXT_ON_LIGHT_2, DATA.TEXT_ON_LIGHT],
      [DATA.TEXT_ON_LIGHT, DATA.TEXT_ON_LIGHT],
    ]);
    expect(page.pill.text.text).toEqual({ copy: "book.rules.saved" });
    expect(page.pill.text.ink).toEqual({ token: "feedback.success.fg", mode: "light" });
    expect(page.pill.colour).toBe("lime");
  });

  it("sets page 34's heading, tagline and pitch as the page's own data, and five rules in two columns (D-34)", () => {
    const page = content(34, "thailatin");
    expect("data" in page.heading.text && page.heading.text.data).toBe(
      "ให้ไอเดียมีตัวตน\nและไปต่อได้จริง",
    );
    expect("data" in page.tagline.text && page.tagline.text.data).toBe("Give your ideas a world.");
    expect("data" in page.pitch.text && page.pitch.text.data.split("\n")).toEqual([
      "Orivilo ช่วยคุณค้นหาตัวตนของแบรนด์",
      "แล้วเชื่อมไปสู่โลโก้ สี ระบบออกแบบ",
      "และผลิตภัณฑ์ดิจิทัล ผ่าน AI และพื้นที่ทำงาน",
      "ที่ทีมร่วมเลือก ทดลอง และพัฒนาต่อได้",
    ]);
    expect(page.rules.map((column) => column.length)).toEqual([3, 2]);
    expect(
      page.rules.flat().map((r) => (r.title.text as { copy: string }).copy),
      "the rule titles",
    ).toEqual([
      "book.thaiLatin.loopless",
      "book.thaiLatin.looped",
      "book.thaiLatin.tracking",
      "book.thaiLatin.weight",
      "book.thaiLatin.stack",
    ]);
  });

  it("sets page 32's three panels as D-05's, with the Latin, Thai heading and Thai body faces (D-32)", () => {
    const page = content(32, "panels");
    expect(page.panels.map((p) => p.box)).toEqual([
      { x: 0, y: 0, w: 0.397, h: 1 },
      { x: 0.397, y: 0, w: 0.286, h: 1 },
      { x: 0.683, y: 0, w: 0.317, h: 1 },
    ]);
    expect(page.panels.map((p) => p.textX)).toEqual([0.04, 0.437, 0.723]);
    expect(
      page.panels.map((p) => "copy" in p.line.text && p.line.text.copy),
      "the role lines",
    ).toEqual(["wall.latinRole", "wall.thaiHeadRole", "wall.thaiBodyRole"]);
    expect(page.panels.map((p) => "data" in p.letters.text && p.letters.text.data)).toEqual([
      "Aa",
      "กข",
      "กข",
    ]);
    expect(page.panels.map((p) => "k" in p.letters.size && p.letters.size.k)).toEqual([
      4.23, 4.23, 4.23,
    ]);
    expect(
      page.panels.map((p) => p.notes.map((n) => ("copy" in n.text ? n.text.copy : n.text))),
    ).toEqual([["book.type.interNote"], [{ data: "500" }], [{ data: "400 500" }]]);
  });

  it("words every key of pages 26 to 34 as the design's copy tables give it, English and Thai", () => {
    expect(DESIGN_COPY_S2.length).toBeGreaterThan(60);
    for (const [key, english, thai] of DESIGN_COPY_S2) {
      expect(rawOf(en, key), `en ${key}`).toBe(english);
      expect(rawOf(th, key), `th ${key}`).toBe(thai);
    }
  });

  it("puts a hand break in a Thai line only where the design has one, and none in English", () => {
    const breaks = (m: typeof en, key: string) => String(rawOf(m, key)).split("\n").length - 1;
    for (const [key] of DESIGN_COPY_S2) {
      expect(breaks(en, key), `en ${key}`).toBe(0);
      expect(String(rawOf(th, key)), `th ${key}`).not.toMatch(/^\n|\n$|\n\n/);
    }
    // The statements of page 31 and the reasons of page 28 break once in Thai, the lime role twice, the rest never.
    const th31 = ["book.rules.r1", "book.rules.r2", "book.rules.r3", "book.rules.r4"];
    expect(th31.map((k) => breaks(th, k))).toEqual([1, 1, 1, 1]);
    expect(["book.why.r1", "book.why.r2", "book.why.r3"].map((k) => breaks(th, k))).toEqual([
      1, 1, 0,
    ]);
    expect(breaks(th, "wall.limeRole")).toBe(2);
    expect(breaks(th, "book.type.interNote")).toBe(1);
    expect(breaks(th, "book.scale.flag")).toBe(1);
  });

  it("leaves the v1.5 colour and use pages and their words: no palette, type, opener or applications layout, no old page key", () => {
    for (const gone of ["palette", "type", "opener", "applications"])
      expect(
        BOOK.map((p) => p.layout),
        gone,
      ).not.toContain(gone);
    expect(Object.keys(en.orvCanvas.wall)).not.toContain("palettePage");
    expect(Object.keys(en.orvCanvas.wall)).not.toContain("typePage");
    expect(Object.keys(th.orvCanvas.wall)).not.toContain("palettePage");
    expect(Object.keys(th.orvCanvas.wall)).not.toContain("typePage");
    for (const gone of [
      "function PaletteFields",
      "function TypePage",
      "function Opener",
      "function FieldArt",
      "function FieldScreen",
      "function Applications",
      "function Checks",
      "function IconSet",
    ])
      expect(tsxSource, gone).not.toContain(gone);
    for (const gone of ["EDITION_LABEL", "BookArt", "edition?:", "split?:"])
      expect(dataSource, gone).not.toContain(gone);
  });
});

describe("the live parts of pages 28, 30 and 31 (ORV-331, ORV-323 design 14.6, rows 17, 19, 34 and 36)", () => {
  const tsx = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.tsx"), "utf8");
  /** The source of `function Name`: from its line to the first closing brace at the margin. */
  const bodyOf = (name: string): string => {
    const start = tsx.indexOf(`function ${name}(`);
    if (start < 0) throw new RangeError(`orivilo-canvas.tsx has no function ${name}`);
    return tsx.slice(start, tsx.indexOf("\n}\n", start) + 3);
  };
  /** The function each line of the source sits in: the nearest `function Name` above it. */
  const functionsHolding = (needle: string): string[] => {
    const out = new Set<string>();
    let at = "(top)";
    for (const line of tsx.split("\n")) {
      const m = /^(?:export )?function (\w+)/.exec(line);
      if (m) at = m[1] as string;
      if (line.includes(needle)) out.add(at);
    }
    return [...out].sort();
  };
  const content = <K extends BookContent["kind"]>(n: number, kind: K) => {
    const c = BOOK.find((p) => p.n === n)?.content;
    if (c?.kind !== kind) throw new RangeError(`page ${n} holds no ${kind}`);
    return c as Extract<BookContent, { kind: K }>;
  };
  const px = (f: number) => f * BOOK_FRAME.size.w;
  const py = (f: number) => f * BOOK_FRAME.size.h;

  it("holds fourteen live frames on pages 28, 30, 31, 36 and 38 to 42, each with its mode, its box and its scale (design 14.6, 15.7)", () => {
    expect(DATA.LIVE_FRAMES.map((f) => [f.id, f.page, f.mode])).toEqual([
      ["F28", 28, "dark"],
      ["F30", 30, "dark"],
      ["F31-A", 31, "light"],
      ["F31-B", 31, "dark"],
      ["F31-C", 31, "light"],
      ["F36", 36, "dark"],
      ["F38", 38, "dark"],
      ["F39-A", 39, "light"],
      ["F39-B", 39, "dark"],
      ["F39-D", 39, "dark"],
      ["F40", 40, "dark"],
      ["F41-L", 41, "dark"],
      ["F41-R", 41, "light"],
      ["F42", 42, "dark"],
    ]);
    expect(DATA.LIVE_FRAMES.slice(0, 5).map((f) => f.scale)).toEqual([1.2, 1, 1.25, 1.25, 1.25]);
    expect(DATA.LIVE_FRAMES.slice(0, 5).map((f) => f.box)).toEqual([
      { x: 0, y: 0, w: 1, h: 1 },
      { x: 0.04, y: 0.248, w: 0.54, h: 0.608 },
      { x: 0.04, y: 0.361, w: 0.3, h: 0.075 },
      { x: 0.599, y: 0.361, w: 0.3, h: 0.075 },
      { x: 0.04, y: 0.827, w: 0.46, h: 0.0375 },
    ]);
    // The outer boxes of design 14.6: 1280 x 800, 691.2 x 486.4, 384 x 60 twice and 588.8 x 30.
    expect(
      DATA.LIVE_FRAMES.slice(0, 5).map((f) => [px(f.box.w), py(f.box.h)].map((v) => +v.toFixed(1))),
    ).toEqual([
      [1280, 800],
      [691.2, 486.4],
      [384, 60],
      [384, 60],
      [588.8, 30],
    ]);
    // Page 30's record names the same box for its page-drawn edge, so the two cannot drift.
    expect(DATA.liveFrame("F30").box).toEqual(content(30, "darkset").frame);
  });

  it("counts seventeen live frames in the book: page 12's one, page 24's two and the fourteen of S2 and S3 (row 34)", () => {
    const voice = BOOK.filter((p) => p.layout === "voice").length;
    const tabs = content(24, "appicon").tabs;
    expect(tabs).toEqual(["light", "dark"]);
    expect(voice + tabs.length + DATA.LIVE_FRAMES.length).toBe(17);
    expect(DATA.LIVE_FRAMES.filter((f) => f.page === 31).map((f) => f.mode)).toEqual([
      "light",
      "dark",
      "light",
    ]);
    // Page 36 one dark, 38 one dark, 39 light, dark, dark, 40 one dark, 41 dark and light, 42 one dark.
    const modes = (page: number) =>
      DATA.LIVE_FRAMES.filter((f) => f.page === page).map((f) => f.mode);
    expect([36, 38, 39, 40, 41, 42].map(modes)).toEqual([
      ["dark"],
      ["dark"],
      ["light", "dark", "dark"],
      ["dark"],
      ["dark", "light"],
      ["dark"],
    ]);
  });

  it("builds page 28's board from the canvas's own two nodes: c-pal on three reason ports, c-hist, no edge (14.6)", () => {
    const page = content(28, "why");
    expect(page.nodes.map((n) => n.id)).toEqual(["c-pal", "c-hist"]);
    const graph = DATA.whyGraph(en, page.nodes);
    expect(graph.edges, "no edge: the reasons are not nodes").toEqual([]);
    expect(graph.nodes.map((n) => n.id)).toEqual(["c-pal", "c-hist"]);
    const [pal, hist] = graph.nodes as [(typeof graph.nodes)[number], (typeof graph.nodes)[number]];
    expect(pal.data.title).toBe("Palette");
    expect(hist.data.title).toBe("Palette history");
    expect(pal.data.inputs.map((p) => [p.id, p.kind, p.label])).toEqual([
      ["in-r1", "text", "Reasons"],
      ["in-r2", "text", "Reasons"],
      ["in-r3", "text", "Reasons"],
    ]);
    expect(pal.data.outputs).toEqual([]);
    expect(hist.data.inputs).toEqual([]);
    expect(hist.data.outputs).toEqual([]);
    // The card's top start lands on the page's [.440 .208] and [.440 .703] at the page's zoom of 1.2 (the history's top is .002 above the design's .705, so that its live card ends at or above .888).
    expect([pal.position.x * 1.2, pal.position.y * 1.2]).toEqual([px(0.44), py(0.208)]);
    expect([hist.position.x * 1.2, hist.position.y * 1.2].map((v) => +v.toFixed(6))).toEqual([
      px(0.44),
      py(0.703),
    ]);
    expect((pal.width ?? 0) * 1.2).toBeCloseTo(px(0.52), 6);
    expect((hist.width ?? 0) * 1.2).toBeCloseTo(px(0.52), 6);
    expect(pal.data.size).toBe("custom");
    expect([pal.data.pad, hist.data.pad]).toEqual(["media", "text"]);
    expect(pal.data.open, "a page in the book opens nothing").toBeUndefined();
    // Each node is the canvas's own record, so renderBody draws the Colour chapter's bodies.
    expect(NODES.filter((n) => ["c-pal", "c-hist"].includes(n.id)).map((n) => n.body.kind)).toEqual(
      ["rows", "palette"],
    );
  });

  it("gives the board's dots a paint of their own: canvas.grid in dark (design 14.2)", () => {
    expect(DATA.GRID_ON_INK).toEqual({ token: "canvas.grid", mode: "dark" });
    expect(DATA.hexOfPaint(DATA.GRID_ON_INK)).toMatch(/^#[0-9A-F]{6}$/);
  });

  it("sets the mini screen's words as data: the eyebrow, the heading and the lead (D-30)", () => {
    const { screen } = content(30, "darkset");
    expect(screen.eyebrow.text).toEqual({ copy: "book.essence.eyebrow" });
    expect(screen.heading.text).toEqual({ data: "Make intent tangible." });
    expect("k" in screen.heading.size && screen.heading.size.k).toBe(0.82);
    expect(screen.lead.text).toEqual({ copy: "book.darkSet.lead" });
    expect(screen.flood).toEqual(DATA.CARD_DARK);
  });

  it("keeps the intent button in one place, the book's intent span, used once on page 30 and once on page 31 (row 36)", () => {
    const span = bodyOf("BookIntentButton");
    expect(countIntent(span), "the span holds the one intent button").toBe(1);
    expect(span).toMatch(/data-design-profile="neutral" data-mode="light"/);
    expect(countIntent(tsx.replace(span, "")), "the phone's screen holds the other one").toBe(1);
    // The span is used inside the mini screen (page 30) and the rule frames (page 31), once each.
    expect(functionsHolding("<BookIntentButton")).toEqual(["MiniScreen", "RuleFrames"]);
    expect(bodyOf("MiniScreen").match(/<BookIntentButton\b/g)).toHaveLength(1);
    expect(bodyOf("RuleFrames").match(/<BookIntentButton\b/g)).toHaveLength(1);
    expect(tsx.match(/<BookIntentButton\b/g)).toHaveLength(2);
    // Every other function of the book's pages holds no intent button, so one page never holds two.
    expect(functionsHolding('variant="intent"')).toContain("BookIntentButton");
  });

  /**
   * The image forms a live frame must not hold, in the code of the parts that draw one: an `img` tag,
   * a `picture` tag, an SVG `image` tag and a CSS `url(`. Each form has a failing sample below.
   */
  const IMAGE_IN_FRAME: [string, RegExp][] = [
    ["an img tag", /<img\b/],
    ["a picture tag", /<picture\b/],
    ["an svg image tag", /<image\b/],
    ["a css url", /\burl\(/],
  ];
  const imagesIn = (text: string) =>
    IMAGE_IN_FRAME.filter(([, re]) => re.test(text)).map(([name]) => name);

  it("draws no image in any live frame: no img, picture, svg image or css url in the parts that build them (row 17, 19)", () => {
    for (const fn of [
      "PageFrame",
      "WhyColours",
      "WhyBoard",
      "WhyWires",
      "DarkSet",
      "MiniScreen",
      "ColourRules",
      "RuleFrames",
    ])
      expect(imagesIn(bodyOf(fn)), fn).toEqual([]);
    const samples: Record<string, string> = {
      "an img tag": '<img src="x.png" alt="" />',
      "a picture tag": "<picture><source /></picture>",
      "an svg image tag": '<svg><image href="x.png" /></svg>',
      "a css url": 'style={{ background: "url(x.png)" }}',
    };
    expect(Object.keys(samples).sort()).toEqual(IMAGE_IN_FRAME.map(([n]) => n).sort());
    for (const [name, sample] of Object.entries(samples))
      expect(imagesIn(sample), name).toContain(name);
  });

  it("draws the mini screen's dots from the canvas.grid paint, 1 px every 24 px, and its card from the card paint (D-30)", () => {
    const screen = bodyOf("MiniScreen");
    expect(screen).toContain("GRID_ON_INK");
    expect(screen).toMatch(/24px 24px/);
    expect(screen).toContain("border-surface-hover");
  });

  it("types no hex and no raw colour in the parts that draw the live frames and their wires", () => {
    for (const fn of [
      "PageFrame",
      "WhyColours",
      "WhyBoard",
      "WhyWires",
      "MiniScreen",
      "RuleFrames",
    ])
      expect(bodyOf(fn), fn).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
  });
});

describe("the Sarabun lines are the body-face lines (ORV-323 review I3, after S2)", () => {
  const content = <K extends BookContent["kind"]>(n: number, kind: K) => {
    const c = BOOK.find((p) => p.n === n)?.content;
    if (c?.kind !== kind) throw new RangeError(`page ${n} holds no ${kind}`);
    return c as Extract<BookContent, { kind: K }>;
  };

  it("sets family thai-body on page 32's Sarabun letters and page 34's pitch, and on no other line of the book", () => {
    const owners = BOOK.filter((p) => bookLines(p).some((l) => l.family === "thai-body")).map(
      (p) => p.n,
    );
    expect(owners, "the pages that set thai-body").toEqual([32, 34]);
    // Page 32: the three panels name Inter, Anuphan and Sarabun; only the Sarabun letters take the body face.
    const panels = content(32, "panels").panels;
    expect(panels.map((p) => "data" in p.label.text && p.label.text.data)).toEqual([
      "Inter",
      "Anuphan",
      "Sarabun",
    ]);
    expect(panels.map((p) => p.letters.family)).toEqual([undefined, undefined, "thai-body"]);
    // Page 34: the pitch is the one body-face line; the heading and the tagline keep the display face.
    const page34 = content(34, "thailatin");
    expect(page34.pitch.family).toBe("thai-body");
    expect([page34.heading, page34.tagline].map((l) => l.family)).toEqual([undefined, undefined]);
  });
});

describe("the In use part, pages 35 to 51: records, scenes and numbers (ORV-332, ORV-323 rows 1 to 7, 21 to 31)", () => {
  const use = pagesOfPart("use");
  const SCENE_IDS: string[] = ["scene-two-phones", "scene-poster", "scene-panel", "scene-badge"];
  const content = <K extends BookContent["kind"]>(n: number, kind: K) => {
    const c = BOOK.find((p) => p.n === n)?.content;
    if (c?.kind !== kind) throw new RangeError(`page ${n} holds no ${kind}`);
    return c as Extract<BookContent, { kind: K }>;
  };
  const dataSource = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.data.ts"), "utf8");
  const tsxSource = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.tsx"), "utf8");
  const PAGE = BOOK_FRAME.size;
  const near = (a: number, b: number, tol: number, what: string) =>
    expect(Math.abs(a - b), `${what}: ${a} against ${b}`).toBeLessThanOrEqual(tol);

  it("holds the seventeen pages in order, each with its layout, its title in both languages and its ground", () => {
    expect(use.map((p) => [p.n, p.layout])).toEqual([
      [35, "section"],
      [36, "glance"],
      [37, "keyvisual"],
      [38, "glass"],
      [39, "moments"],
      [40, "screen"],
      [41, "phones"],
      [42, "screen"],
      [43, "scene"],
      [44, "scene"],
      [45, "pair"],
      [46, "print"],
      [47, "stationery"],
      [48, "scene"],
      [49, "icons"],
      [50, "motion"],
      [51, "checks"],
    ]);
    expect(use.map((p) => copyOf(en, p.title))).toEqual([
      "04 In use",
      "At a glance",
      "Key visual",
      "Glass",
      "Product moments",
      "The board",
      "Phone and app icon",
      "Landing page",
      "Poster",
      "Station panel",
      "Photo and share card",
      "Print",
      "Stationery",
      "Staff badge",
      "Icons",
      "Motion",
      "Not tested yet",
    ]);
    expect(use.map((p) => copyOf(th, p.title))).toEqual([
      "04 การใช้งาน",
      "ภาพรวม",
      "ภาพหลัก",
      "กระจก",
      "ช่วงเวลาในผลิตภัณฑ์",
      "กระดาน",
      "มือถือและไอคอนแอป",
      "หน้าแรก",
      "โปสเตอร์",
      "ป้ายในสถานี",
      "ภาพถ่ายและการ์ดแชร์",
      "งานพิมพ์",
      "เครื่องเขียน",
      "บัตรพนักงาน",
      "ไอคอน",
      "การเคลื่อนไหว",
      "ยังไม่ได้ทดสอบ",
    ]);
    const ground = (n: number) => use.find((p) => p.n === n)?.ground;
    // The grounds of design 15.5: open, paper, ink, violet, the deep ground under a scene, paper and ink.
    expect([35, 37].map(ground)).toEqual([DATA.BOARD_DARK, DATA.BOARD_DARK]);
    expect([36, 45, 51].map(ground)).toEqual([PAPER, PAPER, PAPER]);
    expect([38, 39, 40, 42, 46, 49, 50].map(ground)).toEqual(
      [38, 39, 40, 42, 46, 49, 50].map(() => DATA.INK),
    );
    expect(ground(41)).toEqual(VIOLET);
    expect([43, 44, 47, 48].map(ground)).toEqual([43, 44, 47, 48].map(() => DATA.BOARD_DARK));
    for (const page of use) expect(page.section, `page ${page.n}`).toBe("wall.part.use");
  });

  it("lists pages 36 to 51 on the opener and in the contents: sixteen names, each from its record", () => {
    expect(namesOfPart("use").map((p) => p.n)).toEqual(
      Array.from({ length: 16 }, (_, i) => 36 + i),
    );
    const contents = content(2, "contents").columns.map((c) => c.part);
    expect(contents).toEqual(["brand", "logo", "colour", "use"]);
    // The opener of 35 takes glass-side, blurred and sharp (D-35).
    expect(BOOK.find((p) => p.n === 35)?.glass?.map((g) => [g.id, g.blur === true])).toEqual([
      ["glass-side", true],
      ["glass-side", false],
    ]);
  });

  it("lays 26 glass renders on 14 pages: 01, 03, 04, 07, 09, 14, 26, 35, 36, 37, 43, 44, 47 and 48 (spec row 22)", () => {
    const placed = BOOK.map((p) => [p.n, glassOf(p).length] as const).filter(([, n]) => n > 0);
    expect(placed).toEqual([
      [1, 2],
      [3, 2],
      [4, 2],
      [7, 2],
      [9, 1],
      [14, 2],
      [26, 2],
      [35, 2],
      [36, 4],
      [37, 2],
      [43, 1],
      [44, 1],
      [47, 2],
      [48, 1],
    ]);
    expect(placed.reduce((sum, [, n]) => sum + n, 0)).toBe(26);
    const glass = new Set<string>(IMAGES.filter((i) => i.treatment === "render").map((i) => i.id));
    for (const page of BOOK) for (const id of glassOf(page)) expect(glass.has(id), id).toBe(true);
    // The art of a scene carries `glass-front`, our own render (ORV-332 comment 11010).
    expect(DATA.ART_GLASS).toBe("glass-front");
  });

  it("holds the four scenes: 1536 x 1024 WebP files within 400 KB, a prompt that is a byte copy, the tool, the date and the check of the decision", () => {
    const scenes = IMAGES.filter((i) => SCENE_IDS.includes(i.id));
    expect(scenes.map((i) => i.id)).toEqual(SCENE_IDS);
    for (const rec of scenes) {
      if (rec.treatment === "render") throw new Error("not an AI record");
      const webp = resolve(STATIC, `${rec.id}.webp`);
      expect([rec.width, rec.height], rec.id).toEqual([1536, 1024]);
      expect(statSync(webp).size, `${rec.id} size`).toBeLessThanOrEqual(400 * 1024);
      const prompt = readFileSync(resolve(STATIC, rec.promptFile), "utf8");
      expect(prompt, `${rec.id} prompt file`).toBe(`${rec.prompt}\n`);
      expect(rec.generatedWith, rec.id).toBe("Codex CLI, built-in image generation");
      expect(rec.generatedOn, rec.id).toBe("2026-11-30");
      expect(rec.check.checkedBy, rec.id).toBe("main session, ORV-332 comment 11010");
      expect(rec.check.checkedOn, rec.id).toBe("2026-12-05");
      expect(rec.check.noText, rec.id).toBe(true);
      expect(rec.check.noMarks, rec.id).toBe(true);
      expect(rec.treatment, rec.id).toBe("photo");
    }
  });

  it("measures each face as an upright rectangle within 0.01 percent and lays the art on it by a plain scale and translate (row 26)", () => {
    for (const id of ["scene-poster", "scene-panel", "scene-badge"] as const) {
      const quad = IMAGES.find((i) => i.id === id)?.quad;
      if (!quad) throw new Error(`no quad ${id}`);
      const [a, b, c, d] = quad;
      near(a[0], d[0], 0.01, `${id} left side`);
      near(b[0], c[0], 0.01, `${id} right side`);
      near(a[1], b[1], 0.01, `${id} top side`);
      near(c[1], d[1], 0.01, `${id} bottom side`);
    }
    // The art box on the page at the page's scale, the design's table (15.2.2), within 1 px.
    const want = {
      "scene-poster": [459.2, 111.7, 361.7, 520.0],
      "scene-panel": [255.0, 233.3, 770.0, 320.8],
      "scene-badge": [476.7, 212.5, 326.7, 496.7],
    } as const;
    for (const [id, [x, y, w, h]] of Object.entries(want)) {
      const box = DATA.artInTile(id as DATA.SceneId, PAGE);
      for (const [got, expected, name] of [
        [box.x, x, "x"],
        [box.y, y, "y"],
        [box.w, w, "w"],
        [box.h, h, "h"],
      ] as const)
        near(got, expected, 1, `${id} ${name}`);
      near(box.s, 0.8333, 0.0005, `${id} scale`);
    }
    // In image px: the design's art boxes 434 x 624, 924 x 385 and 392 x 596.
    expect(
      (["scene-poster", "scene-panel", "scene-badge"] as const).map((id) => {
        const box = DATA.artBox(id);
        return [box.w, box.h].map(Math.round);
      }),
    ).toEqual([
      [434, 624],
      [924, 385],
      [392, 596],
    ]);
    // The badge is clipped by its record: the rounded face less the clip and the slot, by the even-odd rule.
    expect(IMAGES.find((i) => i.id === "scene-badge")?.clip).toMatch(
      /^M 25 0 H 367 .* H 222 V 0 Z$/,
    );
    expect(IMAGES.filter((i) => i.clip).map((i) => i.id)).toEqual(["scene-badge"]);
    // No matrix and no perspective in the art laid on a face. The forms this guard blocks, each with a failing
    // sample: a matrix3d transform, a perspective and the quad placement helper of the earlier scenes.
    const PERSPECTIVE = /matrix3d|perspective|placeOnQuad/;
    for (const sample of [
      "transform: matrix3d(1, 0)",
      "perspective: 100",
      "placeOnQuad(quad, face)",
    ])
      expect(PERSPECTIVE.test(sample), sample).toBe(true);
    const laid = tsxSource.slice(
      tsxSource.indexOf("function SceneArtLaid("),
      tsxSource.indexOf("\n}\n", tsxSource.indexOf("function SceneArtLaid(")),
    );
    expect(laid).not.toMatch(PERSPECTIVE);
  });

  it("measures the two phones: each screen inside its body, one top and one height, the page boxes of the design (row 25)", () => {
    const rec = IMAGES.find((i) => i.id === "scene-two-phones");
    const devices = rec?.devices;
    if (!rec || !devices) throw new Error("no devices");
    expect(IMAGES.filter((i) => i.devices).map((i) => i.id)).toEqual(["scene-two-phones"]);
    const [left, right] = devices;
    for (const d of devices) {
      expect(d.screen.x).toBeGreaterThan(d.body.x);
      expect(d.screen.y).toBeGreaterThan(d.body.y);
      expect(d.screen.x + d.screen.w).toBeLessThan(d.body.x + d.body.w);
      expect(d.screen.y + d.screen.h).toBeLessThan(d.body.y + d.body.h);
    }
    expect([left.screen.y, left.screen.h]).toEqual([right.screen.y, right.screen.h]);
    const image = { w: rec.width, h: rec.height };
    const l = phoneView(PAGE, image, left, "whole");
    const r = phoneView(PAGE, image, right, "whole");
    for (const [view, want] of [
      [l, [294.9, 121.7, 264.3, 556.6]],
      [r, [721.6, 121.7, 265.1, 556.6]],
    ] as const) {
      near(view.screen.x, want[0], 1, "screen x");
      near(view.screen.y, want[1], 1, "screen y");
      near(view.screen.w, want[2], 1, "screen w");
      near(view.screen.h, want[3], 1, "screen h");
    }
    near(l.radius, 33.9, 1, "left corner");
    near(r.radius, 34.0, 1, "right corner");
    near(l.k, 0.6778, 0.001, "left k");
    near(r.k, 0.6799, 0.001, "right k");
    near(l.design.h, 821, 1, "left design height");
    near(r.design.h, 819, 1, "right design height");
    // Fractions of the page, the design's: [.2304 .1521 .2065 .6957] and [.5637 .1521 .2071 .6957].
    near(l.screen.x / PAGE.w, 0.2304, 0.001, "left frac x");
    near(r.screen.w / PAGE.w, 0.2071, 0.001, "right frac w");
    // Page 36's tile: the left phone's body centred, its height .94 of the tile (design 15.2.5).
    const tile = { w: 0.221 * PAGE.w, h: 0.37 * PAGE.h };
    const t = phoneView(tile, image, left, { centre: 0.94 });
    near(t.s, 0.4068, 0.001, "T5 scale");
    near(t.picture.x, -67.0, 1, "T5 dx");
    near(t.picture.y, -59.5, 1, "T5 dy");
    near(left.body.h * t.s, 0.94 * tile.h, 0.5, "T5 body height");
    // The cover crops of the three scene tiles (design 15.2.5).
    for (const [id, box, want] of [
      ["scene-panel", [0.376, 0.37], [0.3133, 0, -12.4]],
      ["scene-poster", [0.221, 0.76], [0.5938, -314.6, 0]],
      ["scene-badge", [0.143, 0.37], [0.2891, -130.5, 0]],
    ] as const) {
      const rec2 = IMAGES.find((i) => i.id === id);
      const crop = coverCrop(
        { w: box[0] * PAGE.w, h: box[1] * PAGE.h },
        { w: rec2?.width ?? 0, h: rec2?.height ?? 0 },
      );
      near(crop.s, want[0], 0.001, `${id} s`);
      near(crop.dx, want[1], 1, `${id} dx`);
      near(crop.dy, want[2], 1, `${id} dy`);
    }
  });

  it("holds only the files of the 16 images in the static folder: eight added for the scenes, nothing else (row 30)", () => {
    const files = readdirSync(STATIC).sort();
    const expected = [
      ...IMAGES.flatMap((i) => [
        `${i.id}.webp`,
        i.treatment === "render" ? i.makerFile : i.promptFile,
      ]),
      "scene-lockup-card.svg",
      "scene-lockup-sign.svg",
    ].sort();
    expect(files).toEqual(expected);
    expect(IMAGES).toHaveLength(16);
  });

  it("computes page 38's blur and opacity from the glass tokens in the dark set: 20 px and 88% (row 23, W11)", () => {
    const rows = content(38, "glass").rows.map((r) => [
      textOf(en, r.label.text),
      textOf(en, r.value.text),
    ]);
    expect(rows).toEqual([
      ["Blur", "20 px"],
      ["Opacity", "88%"],
      ["Edge", "hairline, lighter on top"],
      ["Used on", "toolbar, node header, note, command menu, shelf"],
      ["Fallback", "solid"],
    ]);
    const brand = BRAND_PROFILES[0]?.tokens ?? tokens;
    const read = (name: string) => {
      const token = brand.get("semantic", name);
      return parseFloat(String(token && brand.resolve(token, "dark").value));
    };
    expect(DATA.glassValue("blur")).toBe(`${read("elevation.glass.blur")} px`);
    expect(DATA.glassValue("opacity")).toBe(
      `${Math.round(read("elevation.glass.opacity") * 100)}%`,
    );
    expect(content(38, "glass").rows.map((r) => r.h)).toEqual([
      undefined,
      undefined,
      undefined,
      0.074,
      undefined,
    ]);
    // The two values are never typed in the page or its record. The forms this guard blocks, each with a failing
    // sample: a string with the unit, and a data line that starts with the number, in either quote.
    const TYPED_GLASS = /"20 px"|"88%"|d\(["']20|d\(["']88/;
    for (const sample of ['"20 px"', '"88%"', 'd("20 px")', "d('88%')"])
      expect(TYPED_GLASS.test(sample), sample).toBe(true);
    const body = dataSource.slice(
      dataSource.indexOf("    n: 38,"),
      dataSource.indexOf("    n: 39,"),
    );
    expect(body).not.toMatch(TYPED_GLASS);
  });

  it("draws page 49's glyphs as 16 distinct members of ICON_SET in the 4 x 4 order, and its stroke from the product's icons (row 28)", () => {
    const glyphs = content(49, "icons").glyphs;
    expect(glyphs).toHaveLength(16);
    expect(new Set(glyphs).size).toBe(16);
    for (const name of glyphs) expect(ICON_SET as readonly string[], name).toContain(name);
    expect(glyphs.join(" ")).toBe(
      "Search Plus Upload Copy Note Chat Eye Group Cursor Hand Undo Redo Knowledge Send Trash Fit",
    );
    const table = content(49, "icons").table.map((r) => [
      textOf(en, r.label.text),
      textOf(en, r.value.text),
    ]);
    expect(table).toEqual([
      ["Set", "Lucide"],
      ["Stroke", "2.4"],
      ["Grid", "24"],
      ["Colour", "the text colour"],
    ]);
    // `icons.tsx` renders every glyph at its own stroke: the table's number is the one in that file.
    const icons = readFileSync(resolve(import.meta.dirname, "../components/icons.tsx"), "utf8");
    expect(/const STROKE = ([\d.]+);/.exec(icons)?.[1]).toBe(DATA.ICON_STROKE);
  });

  it("sweeps page 50's arcs by the duration tokens, 120, 200 and 320 degrees in the ratio .375 : .625 : 1, and types none (row 28, W12)", () => {
    const arcs = content(50, "motion").arcs;
    const sweeps = arcs.map((a) => DATA.durationMs(a.duration));
    expect(sweeps).toEqual([120, 200, 320]);
    expect(sweeps.map((s) => +(s / Math.max(...sweeps)).toFixed(3))).toEqual([0.375, 0.625, 1]);
    expect(arcs.map((a) => a.radius)).toEqual([88, 146, 204]);
    // The list's three times are the same tokens, through the catalog's `{ms}` placeholder.
    const items = content(50, "motion").items;
    expect(items.slice(0, 3).map((i) => textOf(en, i.title.text))).toEqual([
      "120 ms",
      "200 ms",
      "320 ms",
    ]);
    expect(items.map((i) => textOf(en, i.title.text)).slice(3)).toEqual([
      "One ease-out",
      "Reduced motion",
    ]);
    // No sweep typed as a number. The forms this guard blocks, each with a failing sample below: an assignment, an
    // array of the three and a string with the unit. A duration token name is not a typed number, so it is stripped.
    const typedSweep = (text: string) =>
      /\b(120|200|320)\b/.test(text.replace(/duration\.\d+/g, ""));
    const samples = [
      "const sweep = 120;",
      "const sweeps = [120, 200, 320];",
      'const label = "320 ms";',
    ];
    for (const sample of samples) expect(typedSweep(sample), sample).toBe(true);
    expect(typedSweep('duration: "duration.120"')).toBe(false);
    const motion = tsxSource.slice(
      tsxSource.indexOf("function Motion("),
      tsxSource.indexOf("\n}\n", tsxSource.indexOf("function Motion(")),
    );
    expect(typedSweep(motion)).toBe(false);
    const record = dataSource.slice(
      dataSource.indexOf("    n: 50,"),
      dataSource.indexOf("    n: 51,"),
    );
    expect(typedSweep(record)).toBe(false);
  });

  it("keeps page 51's four checks open and 'Tested so far' to the two items a record backs (row 28)", () => {
    const checks = content(51, "checks");
    expect(checks.checks.map((c) => textOf(en, c.name.text))).toEqual([
      "Mark similarity",
      "A lineup with 3 outsiders",
      "Print at 8 mm",
      "Name check with DIP and WIPO",
    ]);
    expect(checks.checks.map((c) => textOf(en, c.numeral.text))).toEqual(["01", "02", "03", "04"]);
    expect(checks.tested.items.map((i) => textOf(en, i.text))).toEqual([
      "Contrast of every pair",
      "The favicon at 16 px",
    ]);
    expect(checks.tested.items.map((i) => textOf(th, i.text))).toEqual([
      "ความต่างของสีทุกคู่",
      "ไอคอนแท็บที่ 16 px",
    ]);
    // The two items the branch does not back are not in the catalog either.
    expect(Object.keys(en.orvCanvas.book.open).sort()).toEqual([
      "contrast",
      "favicon",
      "loop",
      "tested",
    ]);
    // What backs each item: the contrast script and the brand spec's favicon run.
    const root = resolve(import.meta.dirname, "../../../..");
    expect(existsSync(resolve(root, "packages/design-system/scripts/check-contrast.ts"))).toBe(
      true,
    );
    const spec = readFileSync(
      resolve(root, "docs/context/brand/orivilo-brand-spec-v1.1.md"),
      "utf8",
    );
    expect(spec).toContain("Every pair in §5 computed by script");
    expect(spec).toContain("16 px favicon on a tab bar");
  });

  it("words every key of pages 35 to 51 as the design's copy tables give it, English and Thai", () => {
    expect(DESIGN_COPY_S3.length).toBeGreaterThan(80);
    for (const [key, english, thai] of DESIGN_COPY_S3) {
      expect(rawOf(en, key), `en ${key}`).toBe(english);
      expect(rawOf(th, key), `th ${key}`).toBe(thai);
    }
  });

  it("puts a hand break only in Thai lines, never in English except where the design sets one, and none at an end", () => {
    const englishBreaks = [
      "book.keyVisual.heading",
      "book.phone.boardTitle",
      "book.phone.iconTitle",
      "book.panel.headline",
    ];
    for (const [key, , thai] of DESIGN_COPY_S3) {
      const english = String(rawOf(en, key));
      if (!englishBreaks.includes(key)) expect(english, `en ${key}`).not.toContain("\n");
      expect(String(rawOf(th, key)), `th ${key}`).not.toMatch(/^\n|\n$|\n\n/);
      expect(String(rawOf(th, key)), `th ${key}`).toBe(thai);
    }
  });

  it("shows no person's name on the badge: it says Team and Studio, in both languages (row 26)", () => {
    const badge = SCENE_ART.badge;
    const words = badge.texts.flatMap((t) =>
      t.lines.map((l) => [textOf(en, l.text), textOf(th, l.text)]),
    );
    expect(words).toEqual([
      ["Team", "ทีม"],
      ["Studio", "สตูดิโอ"],
      [ADDRESS, ADDRESS],
    ]);
  });

  it("derives the art of the poster, the panel and the badge from records: no hex, in the brand's tokens", () => {
    const text = JSON.stringify(SCENE_ART);
    expect(text).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(Object.values(SCENE_ART).map((a) => [a.id, a.image])).toEqual([
      ["poster", "scene-poster"],
      ["panel", "scene-panel"],
      ["badge", "scene-badge"],
    ]);
    expect(SCENE_ART.poster.logo).toEqual({ at: [38, 34], height: 35 });
    expect(SCENE_ART.panel.glass).toEqual({ x: 508, y: -18, w: 415, h: 415 });
    expect(SCENE_ART.badge.glass).toEqual({ x: 52, y: 149, w: 289, h: 289 });
  });
});

describe("the live parts of pages 36 and 38 to 42 (ORV-332 S3, design 15.7, ORV-323 rows 21, 23 to 25, 34 and 36)", () => {
  const tsx = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.tsx"), "utf8");
  const dataText = readFileSync(resolve(import.meta.dirname, "orivilo-canvas.data.ts"), "utf8");
  const PAGE = BOOK_FRAME.size;
  const px = (f: number) => f * PAGE.w;
  const py = (f: number) => f * PAGE.h;
  const near = (a: number, b: number, tol: number, what: string) =>
    expect(Math.abs(a - b), `${what}: ${a} against ${b}`).toBeLessThanOrEqual(tol);
  const content = <K extends BookContent["kind"]>(n: number, kind: K) => {
    const c = BOOK.find((p) => p.n === n)?.content;
    if (c?.kind !== kind) throw new RangeError(`page ${n} holds no ${kind}`);
    return c as Extract<BookContent, { kind: K }>;
  };
  /** The source of `function Name`: from its line to the first closing brace at the margin. */
  const bodyOf = (name: string): string => {
    const start = tsx.indexOf(`function ${name}(`);
    if (start < 0) throw new RangeError(`orivilo-canvas.tsx has no function ${name}`);
    return tsx.slice(start, tsx.indexOf("\n}\n", start) + 3);
  };
  const functionsHolding = (needle: string): string[] => {
    const out = new Set<string>();
    let at = "(top)";
    for (const line of tsx.split("\n")) {
      const m = /^(?:export )?function (\w+)/.exec(line);
      if (m) at = m[1] as string;
      if (line.includes(needle)) out.add(at);
    }
    return [...out].sort();
  };
  const two = IMAGES.find((i) => i.id === "scene-two-phones");
  const devices = two?.devices;
  if (!two || !devices) throw new Error("no devices");
  const image = { w: two.width, h: two.height };

  /** Design 15.7's table: the box of each new frame in fractions of the page, its outer box and its design width. */
  const TABLE = [
    ["F38", [0.38, 0.151, 0.58, 0.673], [742.4, 538.4], 980],
    ["F39-A", [0.106, 0.22, 0.4, 0.167], [512, 133.6], 512],
    ["F39-B", [0.614, 0.246, 0.406, 0.136], [519.7, 108.8], 520],
    ["F39-D", [0.435, 0.535, 0.44, 0.278], [563.2, 222.4], 640],
    ["F41-L", [0.2304, 0.1521, 0.2065, 0.6957], [264.3, 556.6], 390],
    ["F41-R", [0.5637, 0.1521, 0.2071, 0.6957], [265.1, 556.6], 390],
    ["F42", [0.102, 0.131, 0.797, 0.688], [1020.2, 550.4], 1280],
  ] as const;

  it("gives each new frame the box, the outer size and the design width of design 15.7's table", () => {
    for (const [id, box, outer, design] of TABLE) {
      const rec = DATA.liveFrame(id);
      near(rec.box.x, box[0], 0.0006, `${id} x`);
      near(rec.box.y, box[1], 0.0006, `${id} y`);
      near(rec.box.w, box[2], 0.0006, `${id} w`);
      near(rec.box.h, box[3], 0.0006, `${id} h`);
      near(px(rec.box.w), outer[0], 0.8, `${id} outer w`);
      near(py(rec.box.h), outer[1], 0.5, `${id} outer h`);
      near(px(rec.box.w) / rec.scale, design, 0.5, `${id} design width`);
    }
  });

  it("derives F36 from page 36's phone tile, F40 from the window piece and F41-L and F41-R from the two devices (design 15.7)", () => {
    // F36: the left device's screen in tile T5, by the tile's centre crop (design 15.2.5, scale .4068).
    const t5 = content(36, "glance").tiles.find((t) => t.id === "T5");
    if (!t5 || !("phones" in t5.show)) throw new Error("no phone tile");
    const tile = { w: px(t5.box.w), h: py(t5.box.h) };
    const view = phoneView(tile, image, devices[0], { centre: t5.show.phones.height });
    const f36 = DATA.liveFrame("F36");
    near(px(f36.box.x), px(t5.box.x) + view.screen.x, 0.5, "F36 x");
    near(py(f36.box.y), py(t5.box.y) + view.screen.y, 0.5, "F36 y");
    near(px(f36.box.w), view.screen.w, 0.5, "F36 w");
    near(py(f36.box.h), view.screen.h, 0.5, "F36 h");
    near(f36.scale, view.k, 0.001, "F36 scale");
    near(px(f36.box.w) / f36.scale, 390, 0.5, "F36 design width");
    expect(f36.mode).toBe("dark");
    // F40: the browser inside the window piece at .052 of the tile's width, 1.31 times as wide, bleeding off.
    const win = PIECES.find((p) => p.id === "window")?.content;
    if (win?.kind !== "window") throw new Error("no window piece");
    const tile40 = content(40, "screen").frame;
    const f40 = DATA.liveFrame("F40");
    near(px(f40.box.x), px(tile40.x) + px(tile40.w) * win.inset, 0.5, "F40 x");
    near(py(f40.box.y), py(tile40.y) + px(tile40.w) * win.inset, 0.5, "F40 y");
    near(px(f40.box.w), px(tile40.w) * win.span, 0.5, "F40 w");
    near(py(f40.box.h), (px(tile40.w) * win.span * win.design.h) / win.design.w, 0.5, "F40 h");
    near(px(f40.box.w) / f40.scale, BROWSER.w, 0.5, "F40 design width");
    // F41: each device's screen on the full-bleed picture (row 25), the table of design 15.2.4.
    (["F41-L", "F41-R"] as const).forEach((id, i) => {
      const d = devices[i as 0 | 1];
      const v = phoneView(PAGE, image, d, "whole");
      const rec = DATA.liveFrame(id);
      near(px(rec.box.x), v.screen.x, 0.5, `${id} x`);
      near(py(rec.box.y), v.screen.y, 0.5, `${id} y`);
      near(px(rec.box.w), v.screen.w, 0.5, `${id} w`);
      near(py(rec.box.h), v.screen.h, 0.5, `${id} h`);
      near(rec.scale, v.k, 0.001, `${id} scale`);
      // Each screen lies inside its device's body on the page.
      const body = { x: v.picture.x + d.body.x * v.s, w: d.body.w * v.s };
      expect(px(rec.box.x)).toBeGreaterThan(body.x);
      expect(px(rec.box.x + rec.box.w)).toBeLessThan(body.x + body.w);
    });
    expect(DATA.liveFrame("F41-L").box.y).toBe(DATA.liveFrame("F41-R").box.y);
    expect(DATA.liveFrame("F41-L").box.h).toBe(DATA.liveFrame("F41-R").box.h);
  });

  it("keeps each frame's box in its page record and in the records the page reads, so the two cannot drift", () => {
    expect(DATA.liveFrame("F38").box).toEqual(content(38, "glass").frame);
    const tiles = content(39, "moments").tiles;
    for (const id of ["A", "B", "D"] as const)
      expect(DATA.liveFrame(`F39-${id}`).box, `F39-${id}`).toEqual(
        tiles.find((t) => t.id === id)?.frame,
      );
    expect(DATA.liveFrame("F42").box).toEqual(content(42, "screen").frame);
    expect(DATA.liveFrame("F40").box.w).toBeGreaterThan(content(40, "screen").frame.w * 1.2);
  });

  it("takes the notification's Thai sample from page 12's one sample, typed once, without its break (design 15.7)", () => {
    const voice = content(12, "voice").samples.find((s) => s.id === "change");
    expect(voice?.sample).toContain("\n");
    expect(DATA.NOTIFICATION_SAMPLE).toBe(voice?.sample.replace("\n", " "));
    expect(DATA.NOTIFICATION_SAMPLE).toBe(
      "อัปเดตสีหลักแล้ว มี 8 assets ที่อ้างอิงสีนี้ พร้อมดูผลกระทบ",
    );
    expect(dataText.match(/อัปเดตสีหลักแล้ว/g), "typed once in the data module").toHaveLength(1);
    expect(tsx).not.toContain("อัปเดตสี");
  });

  it("names the command sheet's rows on page 39 by registry id: add node, search the board and zoom to fit, the first active", () => {
    const d = content(39, "moments").tiles.find((t) => t.id === "D");
    expect(d?.rows).toEqual(["board.add-node", "board.search", "board.zoom-to-fit"]);
    for (const id of d?.rows ?? []) {
      expect(commandById(id).scope, id).toBe("board");
      expect(
        surfaceCommands("command-menu").map((c) => c.id),
        id,
      ).toContain(id);
    }
    expect(d?.rows?.map((id) => commandById(id).label.en)).toEqual([
      "Add node",
      "Search the board",
      "Zoom to fit",
    ]);
    expect(d?.rows?.map((id) => commandById(id).label.th)).toEqual([
      "เพิ่ม node",
      "ค้นหาบนกระดาน",
      "ซูมให้เห็นทั้งกระดาน",
    ]);
  });

  function escapeRe(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  /**
   * The forms of a typed command label the sheet's code must not hold: a double-quoted string, a single-quoted string,
   * a template literal and a JSX text child, each with the label of a real command. The sheet reads its labels
   * from the registry (`commandById(id).label`, `surfaceCommands`), never from the page.
   */
  const labels = COMMANDS.flatMap((c) => [c.label.en, c.label.th]);
  const TYPED_FORMS: [string, (label: string) => RegExp][] = [
    ["a double-quoted string", (l) => new RegExp(`"${escapeRe(l)}"`)],
    ["a single-quoted string", (l) => new RegExp(`'${escapeRe(l)}'`)],
    ["a template literal", (l) => new RegExp(`\`${escapeRe(l)}\``)],
    ["a JSX text child", (l) => new RegExp(`>\\s*${escapeRe(l)}\\s*<`)],
  ];
  const typedLabels = (text: string): string[] =>
    TYPED_FORMS.filter(([, make]) => labels.some((l) => make(l).test(text))).map(([name]) => name);

  it("draws the command sheet from the registry: its rows, labels and shortcuts are read, never typed (design 15.7, row 23)", () => {
    const sheet = bodyOf("CommandSheet");
    expect(sheet).toMatch(/surfaceCommands\("command-menu"\)/);
    expect(sheet).toMatch(/commandById\(/);
    expect(sheet).toMatch(/useWord\(\)/);
    expect(sheet).toMatch(/commandMenu\.placeholderCommands/);
    expect(sheet).toMatch(/commandMenu\.scope\.board/);
    for (const cls of [
      "ds-command",
      "ds-command__field",
      "ds-command__list",
      "ds-command__group",
      "ds-command__heading",
      "ds-command__option",
      "ds-command__kbd",
    ])
      expect(sheet, cls).toContain(cls);
    // The sheet is page layout only: no input, no portal, no animation of its own (nothing in the book moves).
    expect(sheet).not.toMatch(/<input\b|createPortal|DialogPrimitive|<CommandMenu\b/);
    expect(sheet).toMatch(/animation: "none"/);
    expect(sheet).toMatch(/transform: "none"/);
    expect(typedLabels(sheet), "the sheet types no command label").toEqual([]);
    const moments = dataText.slice(dataText.indexOf("    n: 39,"), dataText.indexOf("    n: 40,"));
    expect(moments.length).toBeGreaterThan(500);
    expect(typedLabels(moments), "page 39's record types no command label").toEqual([]);
    // Each form has a failing sample, made of a real label.
    const label = commandById("board.add-node").label.en;
    const samples: Record<string, string> = {
      "a double-quoted string": `const row = "${label}";`,
      "a single-quoted string": `const row = '${label}';`,
      "a template literal": `const row = \`${label}\`;`,
      "a JSX text child": `<span>${label}</span>`,
    };
    expect(Object.keys(samples).sort()).toEqual(TYPED_FORMS.map(([n]) => n).sort());
    for (const [name, sample] of Object.entries(samples))
      expect(typedLabels(sample), name).toContain(name);
  });

  it("builds every live frame of pages 36 to 42 in FrameSlot, which sets the profile and the mode together and makes it inert (design 15.7)", () => {
    expect(functionsHolding("<LiveFrame")).toEqual(
      expect.arrayContaining(["FrameSlot", "PageFrame", "PageBody", "PhonePiece", "TabFrame"]),
    );
    const from = tsx.indexOf("// ---- the In use part, pages 35 to 51");
    const use = tsx.slice(from, tsx.indexOf("\n// ----", from + 10));
    expect(use.match(/<LiveFrame\b/g), "one LiveFrame in the part, inside FrameSlot").toHaveLength(
      1,
    );
    expect(bodyOf("FrameSlot")).toMatch(/<LiveFrame\b/);
    const live = bodyOf("LiveFrame");
    expect(live).toMatch(/\binert\b/);
    expect(live).toMatch(/aria-hidden="true"/);
    expect(live).toMatch(
      /<DesignProfileBoundary profile=\{BRAND_PROFILES\[0\]\} mode=\{mode \?\? pageMode\}>/,
    );
    // The frame's mode is the record's, never typed in the part.
    expect(bodyOf("FrameSlot")).toMatch(/liveFrame\(id\)/);
    expect(bodyOf("FrameSlot")).not.toMatch(/mode="(light|dark)"/);
  });

  /** The parts that build the frames of pages 36 and 38 to 42 (the landing and the window are the product's own, drawn elsewhere). */
  const FRAME_PARTS = [
    "FrameSlot",
    "Notification",
    "CommandSheet",
    "GlassBoard",
    "WindowTop",
    "PhoneBoardFrame",
    "HomeFrame",
    "HomeScreenFace",
  ];

  it("draws no image in the parts that build the frames of pages 36 to 42 (rows 23 to 25)", () => {
    for (const fn of FRAME_PARTS) {
      const body = bodyOf(fn);
      expect(/<img\b|<picture\b|<image\b|\burl\(/.test(body), fn).toBe(false);
    }
  });

  it("types no hex and no raw colour in the parts that build the frames of pages 36 to 42", () => {
    for (const fn of FRAME_PARTS)
      expect(bodyOf(fn), fn).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
  });
});
