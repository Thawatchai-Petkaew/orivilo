import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { messagesFor, type Messages } from "../i18n/messages/index";
import { commandById, surfaceCommands } from "../commands/index";
import {
  emphasisFindings,
  expectFocusBorderForm,
  expectEdgeColour,
  expectEdgesOnPorts,
  expectGlass,
  expectLabelInkWhole,
  expectNoGlyphClip,
  expectPortPillsClear,
  expectScrollMarkClear,
  expectSameHeight,
  glassClips,
  groundOf,
  inVitest,
  pointRectDistance,
  resolvedColor,
  type Side,
} from "../testing/visual-asserts";
import { atWindow } from "../testing/window";
import { contrastRatio } from "../foundations/contrast";
import { DOT_RADIUS, GEOMETRY, RING_STROKE } from "../components/logo/geometry";
import { BRAND_PROFILES } from "../profiles/index";
import { DesignProfileBoundary } from "../boundary/DesignProfileBoundary";
import { Backdrop } from "../components/backdrop/Backdrop";
import { Card } from "../components/card/Card";
import { stageLayout, stagePictures } from "./account-stage";
import { OriviloCanvas, OriviloStage, type OriviloStageProps } from "./orivilo-canvas";
import {
  ADDRESS,
  APP_ICON,
  arcPath,
  BRAND_NAME,
  durationMs,
  CHAPTERS,
  CLOCK,
  DEMO_POINTS,
  EDGES,
  IMAGES,
  BOOK,
  closedRingPath,
  copyKeysOf,
  HUE_RING,
  LABELS_S3,
  countOfPart,
  firstPageOf,
  MARK_FACTS,
  NODES,
  NOTIFICATION_SAMPLE,
  PARTS,
  PALETTE,
  paletteHex,
  PIECES,
  RING_110,
  RING_80,
  ringBandPath,
  SEQUENCES,
  SHEETS,
  SIZE_STEPS,
  bookLines,
  artInTile,
  copyOf,
  dotHex,
  glassOf,
  textOf,
  LIVE_FRAMES,
  namesOfPart,
  partOf,
  phoneView,
  quadInTile,
  SCENE_ART,
  secondOf,
  type BookContent,
  type BookPageRecord,
  type ImageId,
  type LiveFrameId,
  type SequenceId,
} from "./orivilo-canvas.data";

const meta = {
  title: "Examples/Prototype: ORIVILO canvas",
  component: OriviloCanvas,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "A concept prototype (ORV-274): the whole path from a brief to a product on one read-only board, 31 nodes in 8 chapters, with the live catalog parts, the art boards, the brandbook, the design system sheets and the product pages drawn in place, and a preview dialog for each of the 14 results. Sample data and AI images made for this demo; nothing here reads a site or sends anything.",
      },
    },
  },
} satisfies Meta<typeof OriviloCanvas>;

export default meta;
type Story = StoryObj<typeof meta>;

const EN: Messages = messagesFor("en");
const TH: Messages = messagesFor("th");
const body = () => within(document.body);
const at = <T,>(items: readonly T[], i: number): T => {
  const item = items[i];
  if (item === undefined) throw new RangeError(`no item at ${i}`);
  return item;
};
const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));
const frames = async (n = 2) => {
  for (let i = 0; i < n; i++) await frame();
};

/**
 * Waits for the web fonts the page's text asks for. The faces load with `font-display: swap`, and a
 * face is only requested once text that uses it is laid out, so two frames start every request
 * before `document.fonts.ready` is read; a swap after a measurement moves every wrapped line
 * (review R1-7). Call it again after a dialog opens: its text asks for faces too.
 */
async function fontsReady() {
  await frames(2);
  // No face is loading after the two frames that start every request: nothing can swap, so the two
  // frames that let a swap settle are waste. A walk of 31 pages pays them 31 times.
  if (document.fonts.status === "loaded") return;
  await document.fonts.ready;
  await frames(2);
}

/** A real Tab key in the browser runner (the simulated one does not skip `inert` parts). */
async function pressTab() {
  if (inVitest) {
    const { userEvent: real } = await import("vitest/browser");
    await real.tab();
  } else {
    await userEvent.tab();
  }
}

/**
 * Runs `check` with `prefers-reduced-motion: reduce` emulated in the browser runner (spec row 34);
 * outside it the page keeps the reader's setting and the check still runs.
 */
async function reducedMotion(check: () => Promise<void>) {
  if (!inVitest) return check();
  const { cdp } = await import("vitest/browser");
  const session = cdp();
  const emulate = (value: "reduce" | "no-preference") =>
    session.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value }],
    });
  await emulate("reduce");
  try {
    expect(matchMedia("(prefers-reduced-motion: reduce)").matches, "motion is reduced").toBe(true);
    await check();
  } finally {
    await emulate("no-preference");
  }
}

// ---- the board

const viewportOf = (root: Element) => root.querySelector<HTMLElement>(".react-flow__viewport");
const zoomOf = (root: Element) =>
  parseFloat(/scale\(([\d.]+)\)/.exec(viewportOf(root)?.style.transform ?? "")?.[1] ?? "NaN");
/**
 * The canvas's own nodes. The landing and the app on the product stage hold boards of their own
 * (ORV-309), and their nodes sit inside a live frame, so they are not the canvas's.
 */
const ownNodes = (root: Element) =>
  [...root.querySelectorAll<HTMLElement>(".react-flow__node")].filter(
    (n) => n.closest("[data-live-frame]") === null,
  );
const nodeEl = (root: Element, id: string) => {
  const el = root.querySelector<HTMLElement>(`.react-flow__node[data-id="${id}"]`);
  if (!el) throw new RangeError(`no node ${id}`);
  return el;
};
/** The five product stage nodes: the base, the patterns, the landing, the app and the guidebook. */
const PRODUCT_NODE_IDS = ["p-base", "p-pat", "p-landing", "p-app", "p-guide"];
/** The guidebook's foundation heading: where the product node and its preview start (C2). */
const FOUNDATION = '[data-section="foundation"]';
/** The three product nodes, top to bottom (spec ORV-309 row 5). */
const PRODUCT_PAGE_IDS = ["p-landing", "p-app", "p-guide"] as const;
/**
 * A live page (`live-only-1`, `canvas-image-1`, spec ORV-309 row 7): at least one `.ds-button`, and
 * no `img` or `picture`, except the landing's one band photograph, `direction-making`, which
 * carries its AI label.
 */
function expectLivePage(page: Element, name: string, words: Messages, landing = false) {
  const images = page.querySelectorAll("img, picture");
  if (landing) {
    expect(images, `${name} holds the band photograph only`).toHaveLength(1);
    expect((images[0] as HTMLImageElement).src.endsWith("/orv-274/direction-making.webp")).toBe(
      true,
    );
    expect(
      page.querySelector("[data-ai-label]")?.textContent,
      `${name} labels the photograph`,
    ).toBe(words.oriviloLanding.aiPhoto);
  } else {
    expect(images, `${name} has no image`).toHaveLength(0);
  }
  expect(page.querySelectorAll(".ds-button").length, `${name} has a button`).toBeGreaterThanOrEqual(
    1,
  );
}
const boardOf = (root: Element) => {
  const el = root.querySelector<HTMLElement>(".ds-board");
  if (!el) throw new RangeError("no board");
  return el;
};
const dockOf = (root: HTMLElement, words: Messages) =>
  within(root).getByRole("group", { name: words.orvCanvas.dock.chapters });

/**
 * Waits for the board to be ready: every node mounted, the live parts mounted and the fit still.
 * A wait polls a condition and never a fixed time.
 */
async function ready(root: HTMLElement) {
  await waitFor(() => expect(ownNodes(root)).toHaveLength(NODES.length), {
    timeout: 20000,
  });
  await waitFor(() => expect(root.querySelector("[data-live-frame] .ds-button")).not.toBeNull(), {
    timeout: 20000,
  });
  await fontsReady();
  let last = Number.NaN;
  await waitFor(
    () => {
      const z = zoomOf(root);
      const still = z === last;
      last = z;
      expect(Number.isFinite(z) && still).toBe(true);
    },
    { timeout: 10000, interval: 120 },
  );
}

/** Waits for every present image of `scope` to be decoded. */
async function imagesLoaded(scope: ParentNode) {
  await waitFor(
    () => {
      for (const img of scope.querySelectorAll("img")) {
        expect(img.complete && img.naturalWidth > 0, img.src).toBe(true);
      }
    },
    { timeout: 20000 },
  );
}

/** A node's card and its label row (28 above), in board px, from its transform and size. */
function boxesOf(root: Element) {
  return ownNodes(root).map((n) => {
    const at2 = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(n.style.transform);
    return {
      id: n.dataset.id ?? "",
      x: Number(at2?.[1]),
      y: Number(at2?.[2]) - 28,
      w: n.offsetWidth,
      h: n.offsetHeight + 28,
    };
  });
}

/** No two rectangles overlap, labels included, and boxes that share a column sit 40 or more apart. */
function expectNoOverlap(root: Element) {
  const boxes = boxesOf(root);
  expect(boxes).toHaveLength(NODES.length);
  for (const a of boxes) {
    for (const b of boxes) {
      if (a.id >= b.id) continue;
      const apartX = a.x + a.w <= b.x || b.x + b.w <= a.x;
      const apartY = a.y + a.h <= b.y || b.y + b.h <= a.y;
      expect(apartX || apartY, `${a.id} overlaps ${b.id}`).toBe(true);
      if (!apartX) {
        const gap = b.y >= a.y + a.h ? b.y - (a.y + a.h) : a.y - (b.y + b.h);
        expect(gap, `${a.id} and ${b.id} stack gap`).toBeGreaterThanOrEqual(40);
      }
    }
  }
}

/**
 * The canvas's own bottom furniture sits where it sits on a board with no task bar (spec ORV-309,
 * review r2 R2-1): the dock 16 px above the board's bottom edge, the status line 16 px above the
 * dock. The task bar nested in the composed sheet of `p-pat` belongs to its own board and lifts
 * nothing here. Read from the boxes, with the live frames mounted.
 */
function expectBottomFurniture(root: HTMLElement, words: Messages) {
  const boardEl = boardOf(root);
  const board = boardEl.getBoundingClientRect();
  const dock = dockOf(root, words).closest<HTMLElement>(".react-flow__panel");
  expect(dock, "the dock").not.toBeNull();
  const dockBox = (dock as HTMLElement).getBoundingClientRect();
  expect(getComputedStyle(dock as HTMLElement).marginBlockEnd, "the dock's bottom margin").toBe(
    "16px",
  );
  // The 16 px margin sits inside the board's own border.
  expect(board.bottom - dockBox.bottom, "the dock's gap to the board's bottom edge").toBeCloseTo(
    16 + parseFloat(getComputedStyle(boardEl).borderBottomWidth),
    0,
  );
  const status = [...boardOf(root).querySelectorAll<HTMLElement>(".ds-board__status")].find(
    (el) => el.closest("[data-live-frame]") === null,
  );
  expect(status, "the status line").toBeDefined();
  expect(
    dockBox.top - (status as HTMLElement).getBoundingClientRect().bottom,
    "the status line's gap to the dock's top edge",
  ).toBeCloseTo(16, 0);
}

/**
 * Every node of the chapter lies inside the board, its bottom `clear` px (16 or more) above the
 * dock's top (spec ORV-309 C12). Every chapter story asserts it, on a direct open, not only the
 * product chapter.
 */
function expectChapterInView(root: HTMLElement, id: string, words: Messages, clear = 16) {
  const chapter = CHAPTERS.find((c) => c.id === id);
  if (!chapter) throw new RangeError(`no chapter ${id}`);
  expectBottomFurniture(root, words);
  const board = boardOf(root).getBoundingClientRect();
  const dock = dockOf(root, words).closest(".react-flow__panel")?.getBoundingClientRect();
  expect(dock, "the dock").toBeDefined();
  if (zoomOf(root) < 0.999) {
    // The view is the chapter's, not a stale one: unless the chapter is small enough to show at its
    // own size (zoom 1), it fills the board on one axis (8 / 100 of padding leaves it 0.93 of the
    // width, or of the height above the dock).
    const rects = chapter.nodes.map((nodeId) => nodeEl(root, nodeId).getBoundingClientRect());
    const spanX = Math.max(...rects.map((r) => r.right)) - Math.min(...rects.map((r) => r.left));
    const spanY = Math.max(...rects.map((r) => r.bottom)) - Math.min(...rects.map((r) => r.top));
    const room = (dock?.top ?? board.bottom) - board.top;
    expect(
      spanX >= board.width * 0.8 || spanY >= room * 0.8,
      `the ${id} chapter fills the board (${Math.round(spanX)} x ${Math.round(spanY)} in ${Math.round(board.width)} x ${Math.round(room)})`,
    ).toBe(true);
  }
  for (const nodeId of chapter.nodes) {
    const r = nodeEl(root, nodeId).getBoundingClientRect();
    expect(r.left, `${nodeId} left`).toBeGreaterThanOrEqual(board.left - 1);
    expect(r.right, `${nodeId} right`).toBeLessThanOrEqual(board.right + 1);
    expect(r.top, `${nodeId} top`).toBeGreaterThanOrEqual(board.top - 1);
    expect(r.bottom, `${nodeId} bottom`).toBeLessThanOrEqual((dock?.top ?? board.bottom) + 1);
  }
  {
    const least = Math.min(
      ...chapter.nodes.map(
        (nodeId) =>
          (dock?.top ?? board.bottom) - nodeEl(root, nodeId).getBoundingClientRect().bottom,
      ),
    );
    expect(
      least,
      `the lowest ${id} node sits ${clear} px or more above the dock`,
    ).toBeGreaterThanOrEqual(clear);
  }
}

/** The board's view: where it sits and how large it draws, read from the viewport's transform. */
function viewOf(root: Element) {
  const m =
    /translate\(([-\d.]+)px,\s*([-\d.]+)px\)\s*scale\(([\d.]+)\)/.exec(
      viewportOf(root)?.style.transform ?? "",
    ) ?? [];
  return { x: Number(m[1]), y: Number(m[2]), zoom: Number(m[3]) };
}

/**
 * A direct open equals the dock button's view (spec ORV-309 C12): the view of a chapter is a
 * function of the chapter and the board's size, so pressing the chapter's own button on the open
 * board changes nothing (scale within 0.001, translate within 1 px).
 */
async function expectDockAgrees(root: HTMLElement, id: string, words: Messages) {
  const chapter = CHAPTERS.find((c) => c.id === id);
  if (!chapter) throw new RangeError(`no chapter ${id}`);
  const direct = viewOf(root);
  expect(Number.isFinite(direct.zoom), `${id} has a view`).toBe(true);
  const button = within(dockOf(root, words)).getByRole("button", {
    name: copyOf(words, chapter.title),
  });
  await userEvent.click(button);
  await waitFor(() => expect(button.getAttribute("aria-current")).toBe("true"));
  await frames(4);
  const pressed = viewOf(root);
  expect(Math.abs(pressed.zoom - direct.zoom), `${id} scale, direct and dock`).toBeLessThanOrEqual(
    0.001,
  );
  expect(Math.abs(pressed.x - direct.x), `${id} x, direct and dock`).toBeLessThanOrEqual(1);
  expect(Math.abs(pressed.y - direct.y), `${id} y, direct and dock`).toBeLessThanOrEqual(1);
}

/** Every node of the board lies inside the board's box: the Overview shows the whole path. */
function expectAllInView(root: HTMLElement) {
  const board = boardOf(root).getBoundingClientRect();
  for (const node of NODES) {
    const r = nodeEl(root, node.id).getBoundingClientRect();
    expect(r.left, `${node.id} left`).toBeGreaterThanOrEqual(board.left - 1);
    expect(r.right, `${node.id} right`).toBeLessThanOrEqual(board.right + 1);
    expect(r.top, `${node.id} top`).toBeGreaterThanOrEqual(board.top - 1);
    expect(r.bottom, `${node.id} bottom`).toBeLessThanOrEqual(board.bottom + 1);
  }
}

/**
 * The viewport transform before `act` and on each of the next `n` frames. A view that moves with
 * duration 0 changes once; a glide (xyflow animates a fit through d3-zoom, rewriting the inline
 * transform each frame, never a CSS transition) shows a new value on most of the frames.
 */
async function viewTrail(root: Element, act: () => Promise<unknown>, n = 30) {
  const seen = [viewportOf(root)?.style.transform ?? ""];
  await act();
  for (let i = 0; i < n; i++) {
    await frame();
    seen.push(viewportOf(root)?.style.transform ?? "");
  }
  return seen;
}

/** A jump with no motion: the view held its place, then took its new place in one step and stayed. */
function expectOneStep(trail: readonly string[], what: string) {
  const steps = trail.filter((t, i) => i > 0 && t !== trail[i - 1]);
  expect(steps, `${what} changes the view once, not by a glide`).toHaveLength(1);
}

// ---- the preview

async function dialogOf(title: string) {
  const dialog = await body().findByRole("dialog", { name: title });
  await fontsReady();
  return dialog;
}
const pagerOf = (dialog: HTMLElement, which: "previous" | "next") => {
  const el = dialog.querySelector<HTMLButtonElement>(`[data-pager="${which}"]`);
  if (!el) throw new RangeError(`no ${which} button`);
  return el;
};
const countOf = (dialog: HTMLElement) => within(dialog).getByText(/^\d+ \/ \d+$/).textContent ?? "";
const stageOf = (dialog: HTMLElement) => {
  const el = dialog.querySelector<HTMLElement>("[data-stage]");
  if (!el) throw new RangeError("no stage");
  return el;
};
/** The stage's content box, less its padding. */
function stageBox(stage: HTMLElement) {
  const r = stage.getBoundingClientRect();
  const cs = getComputedStyle(stage);
  const pt = parseFloat(cs.paddingTop);
  const pb = parseFloat(cs.paddingBottom);
  const pl = parseFloat(cs.paddingLeft);
  const pr = parseFloat(cs.paddingRight);
  return {
    top: r.top + pt,
    left: r.left + pl,
    width: r.width - pl - pr,
    height: r.height - pt - pb,
  };
}

async function openNode(root: HTMLElement, id: string, title: string) {
  nodeEl(root, id).focus();
  await userEvent.keyboard("{Enter}");
  return dialogOf(title);
}

/** Escape closes, focus returns to the opener and the viewport has not moved. */
async function closeToOpener(root: HTMLElement, id: string) {
  const before = viewportOf(root)?.style.transform;
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(document.querySelector("[role='dialog']")).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(nodeEl(root, id)));
  expect(viewportOf(root)?.style.transform).toBe(before);
}

// ---- art

const inertAndHidden = (el: Element) =>
  el instanceof HTMLElement && el.inert && el.getAttribute("aria-hidden") === "true";

/** Every text box of `scope` lies inside `box` (0.5 px of give). */
function expectTextInside(scope: Element, box: DOMRect, what: string) {
  for (const el of scope.querySelectorAll<HTMLElement>("[data-art-line], [data-furniture] *")) {
    if (el.children.length > 0 && !el.hasAttribute("data-art-line")) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    expect(r.left, `${what}: ${el.textContent} left`).toBeGreaterThanOrEqual(box.left - 0.5);
    expect(r.right, `${what}: ${el.textContent} right`).toBeLessThanOrEqual(box.right + 0.5);
    expect(r.top, `${what}: ${el.textContent} top`).toBeGreaterThanOrEqual(box.top - 0.5);
    expect(r.bottom, `${what}: ${el.textContent} bottom`).toBeLessThanOrEqual(box.bottom + 0.5);
  }
}

/** Every furniture row of a page reads on one line: its text nodes' line boxes share one top. */
function expectOneLine(page: Element) {
  for (const row of page.querySelectorAll<HTMLElement>("[data-furniture]")) {
    const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent?.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top / 2)));
      expect(tops.size, `${n.textContent} is on one line`).toBe(1);
    }
  }
}

/**
 * Each art line set at a scale step and each furniture item renders at the size and in the family
 * its own type class gives (row 41, review I2 and I3): a probe that carries only those classes is
 * the reference. An accent span takes its line's size. A boundary on the same element as a type
 * class would reset it to body-md, so 16 px everywhere is the defect this reads.
 */
function expectOwnStep(scope: Element, what: string) {
  const TYPE = /^(font-(display|body|mono)|text-(display|heading|body|label|code)-(lg|md|sm|xs))$/;
  const items = scope.querySelectorAll<HTMLElement>(
    "[data-art-line]:not([data-k]), [data-furniture] > div > div",
  );
  let stepped = 0;
  for (const el of items) {
    const classes = [...el.classList].filter((c) => TYPE.test(c));
    expect(classes.length, `${what}: ${el.textContent} carries a type class`).toBeGreaterThan(0);
    const probe = document.createElement("span");
    probe.className = classes.join(" ");
    el.parentElement?.append(probe);
    const want = getComputedStyle(probe);
    const got = getComputedStyle(el);
    const label = `${what}: "${el.textContent}" (${classes.join(" ")})`;
    expect(got.fontSize, `${label} size`).toBe(want.fontSize);
    expect(got.fontFamily, `${label} family`).toBe(want.fontFamily);
    probe.remove();
    stepped++;
  }
  for (const span of scope.querySelectorAll<HTMLElement>("[data-art-line] > span")) {
    const line = span.parentElement as HTMLElement;
    expect(getComputedStyle(span).fontSize, `${what}: accent "${span.textContent}" size`).toBe(
      getComputedStyle(line).fontSize,
    );
    expect(getComputedStyle(span).fontFamily, `${what}: accent family`).toBe(
      getComputedStyle(line).fontFamily,
    );
  }
  return stepped;
}

/** The mark of a page is the `Logo` or an SVG that draws with the logo recipe. */
function expectMarksAreLogos(page: Element) {
  for (const mark of page.querySelectorAll<HTMLElement | SVGElement>('[data-kind="mark"]')) {
    expect(
      mark.matches(".ds-logo") || mark.querySelector(".ds-logo__ring, .ds-logo") !== null,
      "a mark draws with the logo recipe",
    ).toBe(true);
  }
}

/**
 * A page that lays glass names the logo with a mark that is not a render (rule book-glass-1, row 22,
 * review I1). A glass render is atmosphere and never the identification, so on every page whose
 * record lays glass (the records say which, not a typed list) at least one visible `svg.ds-logo`
 * stays, and the cover keeps its horizontal lockup. `expectMarksAreLogos` alone passes a page with
 * no mark at all.
 */
function expectGlassPageNamesLogo(page: Element, record: BookPageRecord) {
  if (!record.glass?.length) return;
  const marks = [...page.querySelectorAll<SVGElement>("svg.ds-logo")].filter((m) => {
    const r = m.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  expect(
    marks.length,
    `page ${record.n} lays glass and names the logo with a mark that is not a glass render`,
  ).toBeGreaterThan(0);
  if (record.layout === "cover") {
    expect(
      marks.filter((m) => m.getAttribute("data-kind") === "horizontal"),
      `page ${record.n} keeps its horizontal lockup`,
    ).toHaveLength(1);
  }
}

const THAI_CHAR = /[฀-๿]/;

/**
 * A Thai line of the book has no tracking and no text transform, and sits in its own face (rules
 * book-text-1 and row 33, review I2 and I3). Each `[data-art-line]` that holds a Thai character:
 * computed letter-spacing normal or 0px, text-transform none; a line the record sets in the body
 * face (`data-family="thai-body"`, written from the record by `ArtLine`) in the body family; any
 * other `k` line and display or heading step in the display family, a body or label step in the body
 * family, a code step in the mono family. Each expected family is read from a probe of its own
 * token, never typed. The lines that carry the attribute are counted against the record, a second
 * check. Returns how many lines it read.
 */
function expectThaiLines(page: Element, record: BookPageRecord | undefined, what: string): number {
  // A record may set a Thai line in the body face on purpose: page 32's Sarabun letters show the body
  // face's glyphs. The expectation follows the line's own attribute, never a pool of exceptions.
  const specimens = (record ? bookLines(record) : []).filter(
    (l) => l.family === "thai-body" && "data" in l.text && THAI_CHAR.test(l.text.data),
  ).length;
  let marked = 0;
  let read = 0;
  for (const el of page.querySelectorAll<HTMLElement>("[data-art-line]")) {
    if (!THAI_CHAR.test(el.textContent ?? "")) continue;
    const got = getComputedStyle(el);
    const label = `${what}: "${el.textContent}"`;
    expect(["normal", "0px"], `${label} letter-spacing is ${got.letterSpacing}`).toContain(
      got.letterSpacing,
    );
    expect(got.textTransform, `${label} text-transform`).toBe("none");
    const step = [...el.classList].find((c) => /^text-(display|heading|body|label|code)-/.test(c));
    const bodyFace = el.dataset.family === "thai-body";
    if (bodyFace) marked++;
    const face = step?.startsWith("text-code")
      ? "--ds-font-mono"
      : bodyFace
        ? "--ds-font-body"
        : el.hasAttribute("data-k") ||
            step?.startsWith("text-display") ||
            step?.startsWith("text-heading")
          ? "--ds-font-display"
          : "--ds-font-body";
    const probe = document.createElement("span");
    probe.style.fontFamily = `var(${face})`;
    el.parentElement?.append(probe);
    const want = getComputedStyle(probe).fontFamily;
    probe.remove();
    expect(got.fontFamily, `${label} resolves to ${face}`).toBe(want);
    read++;
  }
  expect(marked, `${what}: the lines marked body face are the record's`).toBe(specimens);
  return read;
}

// ---- labels clear of the lines (ORV-323 design 13.6, rows F8 and F9)

type Px = readonly [number, number];

/** A point of an SVG element's own space, in screen px. */
function toScreenPx(el: SVGGraphicsElement, x: number, y: number): Px {
  const m = el.getScreenCTM();
  if (!m) throw new RangeError("an SVG element without a screen matrix");
  const p = new DOMPoint(x, y).matrixTransform(m);
  return [p.x, p.y];
}

/** One unit of an element's own space, in screen px: a gap read in px divides by it. */
function unitPx(el: SVGGraphicsElement): number {
  const m = el.getScreenCTM();
  if (!m) throw new RangeError("an SVG element without a screen matrix");
  return Math.hypot(m.a, m.b);
}

/** Distance from a point to a box; negative inside, by the depth to the nearest edge. */
function pointToBox(p: Px, r: DOMRect): number {
  const dx = Math.max(r.left - p[0], 0, p[0] - r.right);
  const dy = Math.max(r.top - p[1], 0, p[1] - r.bottom);
  if (dx > 0 || dy > 0) return Math.hypot(dx, dy);
  return -Math.min(p[0] - r.left, r.right - p[0], p[1] - r.top, r.bottom - p[1]);
}

/** The gap between two boxes; negative when they overlap, by the smaller overlap. */
function boxToBox(a: DOMRect, b: DOMRect): number {
  const dx = Math.max(a.left - b.right, b.left - a.right);
  const dy = Math.max(a.top - b.bottom, b.top - a.bottom);
  return dx < 0 && dy < 0 ? Math.max(dx, dy) : Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
}

/** The gap from a box to a stroke given as screen points a quarter unit apart (the survey's method). */
function boxToStroke(r: DOMRect, points: readonly Px[]): number {
  return Math.min(...points.map((p) => pointToBox(p, r)));
}

/** A `line` as screen points, a quarter unit apart. */
function lineSamples(line: SVGLineElement): Px[] {
  const num = (name: string) => Number(line.getAttribute(name));
  const a = toScreenPx(line, num("x1"), num("y1"));
  const b = toScreenPx(line, num("x2"), num("y2"));
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (unitPx(line) / 4)));
  return Array.from({ length: n + 1 }, (_, i): Px => [
    a[0] + ((b[0] - a[0]) * i) / n,
    a[1] + ((b[1] - a[1]) * i) / n,
  ]);
}

/** A `path` as screen points, a quarter unit apart along its length. */
function pathSamples(path: SVGPathElement): Px[] {
  const total = path.getTotalLength();
  const n = Math.max(2, Math.ceil(total * 4));
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = path.getPointAtLength((total * i) / n);
    return toScreenPx(path, p.x, p.y);
  });
}

/** The ring's Thai glyphs come from this face: `--ds-font-mono` lists IBM Plex Mono, which has none, then Sarabun. */
const RING_THAI_FACE = "Sarabun";

/**
 * Rows F8 and F9, the faces: before any gap is read, the face a label draws its Thai glyphs in is
 * loaded at the label's weight and size, so a face that has not arrived shows as its own failure and
 * never as a smaller gap. For a label with a Thai character (U+0E00 to U+0E7F), `document.fonts.check`
 * with a Thai sample is true and `document.fonts` holds a loaded face of the family at the label's
 * weight (`check` alone is true for a family that has no face at all); for any other label every face
 * has finished loading. The message names the page, the face, its weight and the label.
 */
function expectFaceLoaded(label: SVGTextElement, what: string, family: string = RING_THAI_FACE) {
  const sample = label.textContent ?? "";
  if (!/[฀-๿]/.test(sample)) {
    expect(document.fonts.status, `${what}: the fonts are loaded for ${sample}`).toBe("loaded");
    return;
  }
  const { fontWeight, fontSize } = getComputedStyle(label);
  const weight = Number(fontWeight);
  const missing = `${what}: ${family} ${fontWeight} is not loaded for ${sample}`;
  expect(document.fonts.check(`${fontWeight} ${fontSize} ${family}`, sample), missing).toBe(true);
  const loaded = [...document.fonts].some((face) => {
    const [from = NaN, to = from] = face.weight.split(" ").map(Number);
    return (
      face.family.replaceAll('"', "") === family &&
      face.status === "loaded" &&
      weight >= from &&
      weight <= to
    );
  });
  expect(loaded, missing).toBe(true);
}

/** The face check for each family name of the ring (row F8). */
function expectRingFacesLoaded(svg: SVGSVGElement, what: string, family: string = RING_THAI_FACE) {
  for (const name of svg.querySelectorAll<SVGTextElement>("g[data-family] > text")) {
    expectFaceLoaded(name, what, family);
  }
}

/** What one measuring of the ring found: the bounds under their floor, the reads made, the least gaps. */
type RingReading = {
  misses: string[];
  reads: number;
  least: Record<"link" | "tick" | "dot" | "ring" | "text", number>;
};

/**
 * Row F8: each of page 06's eight family names against every bound, all of them measured to the end.
 * A gap is read from client rects and divided by the figure's scale, so it is in ring units at any
 * width and in both languages. The floors are the design's: link 8, tick 8, dot 5, ring 5, other text
 * 4. Every bound under its floor goes into one list (name, pair, gap, floor), never the first alone.
 */
function readFamilyNames(svg: SVGSVGElement, what: string): RingReading {
  const unit = unitPx(svg);
  const names = [...svg.querySelectorAll<SVGTextElement>("g[data-family] > text")];
  expect(names, `${what}: one name per family`).toHaveLength(HUE_RING.families.length);
  const link = svg.querySelector<SVGLineElement>("[data-link]");
  const ticks = [...svg.querySelectorAll<SVGLineElement>("g[data-family] line")];
  const dots = [...svg.querySelectorAll<SVGCircleElement>("[data-ring-dot] circle")];
  const ring = svg.querySelector<SVGCircleElement>(":scope > g > circle:not([data-ring-dot])");
  const texts = [...svg.querySelectorAll<SVGTextElement>("text")];
  expect(link, `${what}: the dashed link`).not.toBeNull();
  expect(ticks, `${what}: one tick per family`).toHaveLength(names.length);
  expect(dots.length, `${what}: the product dots`).toBeGreaterThan(0);
  expect(ring, `${what}: the ring`).not.toBeNull();
  const linkPoints = lineSamples(link as SVGLineElement);
  const tickPoints = ticks.map(lineSamples);
  const centre = toScreenPx(
    ring as SVGCircleElement,
    Number(ring?.getAttribute("cx")),
    Number(ring?.getAttribute("cy")),
  );
  const ringR = Number(ring?.getAttribute("r"));
  const ringHalf = Number(ring?.getAttribute("stroke-width")) / 2;
  const reading: RingReading = {
    misses: [],
    reads: 0,
    least: { link: Infinity, tick: Infinity, dot: Infinity, ring: Infinity, text: Infinity },
  };
  const read = (
    bound: keyof RingReading["least"],
    id: string,
    pair: string,
    gap: number,
    floor: number,
  ) => {
    reading.reads++;
    reading.least[bound] = Math.min(reading.least[bound], gap);
    if (!(gap >= floor)) reading.misses.push(`${id} to ${pair}: ${gap.toFixed(2)}, floor ${floor}`);
  };
  for (const name of names) {
    const r = name.getBoundingClientRect();
    const id = `${what}: ${name.textContent}`;
    read("link", id, "the dashed link", boxToStroke(r, linkPoints) / unit, 8);
    tickPoints.forEach((points, i) =>
      read("tick", id, `tick ${i}`, boxToStroke(r, points) / unit, 8),
    );
    for (const dot of dots) {
      const c = toScreenPx(dot, Number(dot.getAttribute("cx")), Number(dot.getAttribute("cy")));
      const gap = pointToBox(c, r) / unit - Number(dot.getAttribute("r"));
      read("dot", id, `the dot ${dot.parentElement?.getAttribute("data-ring-dot")}`, gap, 5);
    }
    const far = Math.max(
      ...[
        [r.left, r.top],
        [r.right, r.top],
        [r.left, r.bottom],
        [r.right, r.bottom],
      ].map(([x, y]) => Math.hypot((x ?? 0) - centre[0], (y ?? 0) - centre[1])),
    );
    read("ring", id, "the ring", ringR - far / unit - ringHalf, 5);
    for (const other of texts) {
      if (other === name) continue;
      const gap = boxToBox(r, other.getBoundingClientRect()) / unit;
      read("text", id, `the text ${other.textContent}`, gap, 4);
    }
  }
  // Every name against every bound: a read skipped for one name cannot pass unseen.
  const perName = 1 + ticks.length + dots.length + 1 + (texts.length - 1);
  expect(reading.reads, `${what}: every name measured against every bound`).toBe(
    names.length * perName,
  );
  return reading;
}

/**
 * Row F8: the family names clear of the dashed link, every tick, every dot, the ring and every other
 * text, as this renderer sets the labels. The floors are the design's and no pair is exempt. The
 * face check comes first, and it is shown to go red for a face that is not loaded. Returns the least
 * gap per bound.
 */
function expectFamilyNamesClear(page: Element, what: string) {
  const svg = page.querySelector<SVGSVGElement>("[data-hue-ring]");
  if (!svg) throw new RangeError(`${what}: no hue ring`);
  expectRingFacesLoaded(svg, what);
  // The face check goes red for a face that is not loaded (Thai names only: the English ones need none).
  if (/[\u0E00-\u0E7F]/.test(svg.textContent ?? "")) {
    expect(() => expectRingFacesLoaded(svg, what, "Absent Face")).toThrow(
      /Absent Face 400 is not loaded for/,
    );
  }
  const reading = readFamilyNames(svg, what);
  expect(reading.misses, `${what}: bounds under their floor`).toEqual([]);
  return reading.least;
}

/**
 * Row F9: page 19's stroke label in the middle of the stroke under the ring: its face loaded first
 * (the Thai label draws in the same face as the ring's names), then 2 logo units clear of the dashed
 * centreline, the band's outline and every control square, and its centre on the vertical axis of
 * the bottom control square (0.5 px).
 */
function expectStrokeLabelClear(page: Element, words: Messages, what: string) {
  const svg = page.querySelector<SVGSVGElement>("[data-blueprint]");
  if (!svg) throw new RangeError(`${what}: no blueprint`);
  const want = copyOf(words, "wall.strokeLabel", { value: MARK_FACTS.stroke });
  const labels = [...svg.querySelectorAll<SVGTextElement>("text")].filter(
    (t) => t.textContent === want,
  );
  expect(labels, `${what}: the stroke label "${want}"`).toHaveLength(1);
  const label = labels[0] as SVGTextElement;
  expectFaceLoaded(label, what);
  // The face check goes red for a face that is not loaded (the Thai label only: the English one needs none).
  if (/[\u0E00-\u0E7F]/.test(want)) {
    expect(() => expectFaceLoaded(label, what, "Absent Face")).toThrow(
      /Absent Face \d+ is not loaded for/,
    );
  }
  const r = label.getBoundingClientRect();
  const unit = unitPx(label);
  const centreline = svg.querySelector<SVGPathElement>("path[stroke-dasharray]");
  const outline = [...svg.querySelectorAll<SVGPathElement>("path")].find(
    (p) => p.getAttribute("d") === ringBandPath(),
  );
  expect(centreline, `${what}: the dashed centreline`).not.toBeNull();
  expect(outline, `${what}: the band outline`).toBeDefined();
  expect(
    boxToStroke(r, pathSamples(centreline as SVGPathElement)) / unit,
    `${what}: the label to the dashed centreline`,
  ).toBeGreaterThanOrEqual(2);
  expect(
    boxToStroke(r, pathSamples(outline as SVGPathElement)) / unit,
    `${what}: the label to the band outline`,
  ).toBeGreaterThanOrEqual(2);
  const squares = [...svg.querySelectorAll<SVGRectElement>("rect")];
  expect(squares.length, `${what}: the control squares`).toBeGreaterThan(0);
  for (const square of squares) {
    expect(
      boxToBox(r, square.getBoundingClientRect()) / unit,
      `${what}: the label to a control square`,
    ).toBeGreaterThanOrEqual(2);
  }
  const [cx, cy] = GEOMETRY.mark.ring.centre;
  const bottom = toScreenPx(svg, cx, cy + GEOMETRY.mark.ring.radius + MARK_FACTS.stroke / 2);
  const middle = (b: DOMRect): Px => [b.left + b.width / 2, b.top + b.height / 2];
  const nearest = squares
    .map((s) => s.getBoundingClientRect())
    .reduce((a, b) =>
      Math.hypot(middle(a)[0] - bottom[0], middle(a)[1] - bottom[1]) <=
      Math.hypot(middle(b)[0] - bottom[0], middle(b)[1] - bottom[1])
        ? a
        : b,
    );
  expect(
    Math.abs(middle(r)[0] - middle(nearest)[0]),
    `${what}: the label's centre on the bottom control square's axis`,
  ).toBeLessThanOrEqual(0.5);
}

/**
 * Row 35: with real Tab presses from before the page, focus visits the board, then its 36 edges,
 * then the 31 nodes in reading order, then the 13 dock buttons, and each kind shows its focus.
 * The order is the one the shared board gives (spec v1.1); no element inside a board takes focus.
 * A real key press needs the browser runner.
 */
async function expectKeyboardOrder(root: HTMLElement, words: Messages) {
  if (!inVitest) return;
  const dock = dockOf(root, words).closest(".react-flow__panel") as HTMLElement;
  const dockButtons = [...dock.querySelectorAll<HTMLElement>("button")];
  expect(dockButtons, "the dock").toHaveLength(13);
  const sentinel = document.createElement("button");
  sentinel.setAttribute("aria-label", "start of the page");
  root.before(sentinel);
  try {
    sentinel.focus();
    const stops: HTMLElement[] = [];
    const seen = new Set<string>();
    const board = boardOf(root);
    const ring = resolvedColor(board, "--ds-focus-ring");
    for (let i = 0; i < 100; i++) {
      await pressTab();
      const el = document.activeElement as HTMLElement;
      stops.push(el);
      const kind = el === board ? "board" : el.matches(".react-flow__edge") ? "edge" : "other";
      const known = el.matches(".react-flow__node") ? "node" : dock.contains(el) ? "dock" : kind;
      if (!seen.has(known)) {
        seen.add(known);
        expect(el.matches(":focus-visible"), `${known} focus is visible`).toBe(true);
        if (known === "dock") {
          await expectFocusBorderForm(el);
        } else if (known === "edge") {
          // A focused edge draws the focus shape along its curve, not a box (ORV-280 D5).
          expect(getComputedStyle(el).outlineStyle, "edge outline").toBe("none");
          const line = el.querySelector(".ds-edge__focus[data-part='line']") as Element;
          expect(getComputedStyle(line).display, "edge focus line shown").not.toBe("none");
          expect(getComputedStyle(line).stroke, "edge focus line is focus.ring").toBe(ring);
        } else {
          const cs = getComputedStyle(el);
          expect(cs.outlineStyle, `${known} outline`).toBe("solid");
          expect(cs.outlineWidth, `${known} outline width`).toBe("1px");
          expect(cs.outlineColor, `${known} outline is focus.ring`).toBe(ring);
          expect(cs.boxShadow, `${known} halo`).toMatch(/ 0px 0px 0px 4px$/);
        }
      }
      if (el === dockButtons.at(-1)) break;
    }
    const names = stops.map((el) => {
      if (el === board) return "board";
      if (el.matches(".react-flow__edge, .react-flow__node")) return el.dataset.id ?? "?";
      const index = dockButtons.indexOf(el);
      return index >= 0 ? `dock ${index}` : `${el.tagName} outside`;
    });
    expect(names).toEqual([
      "board",
      ...EDGES.map((e) => `e${e.n}`),
      ...NODES.map((n) => n.id),
      ...dockButtons.map((_, i) => `dock ${i}`),
    ]);
    expect([...seen].sort(), "each kind showed its focus").toEqual([
      "board",
      "dock",
      "edge",
      "node",
    ]);
  } finally {
    sentinel.remove();
  }
}

/** Words the prototype must never say: nothing in it read, generated, exported or scored anything. */
const HONESTY = /AI read|generated by ORIVILO|exported|score/i;

/** The book's numbers, read from its records (ORV-323 `book-structure-1`): never a typed page or count. */
const BOOK_LAST = BOOK.length;
const bookOf = (layout: string, part?: string) =>
  BOOK.find((p) => p.layout === layout && (part === undefined || p.part === part))?.n ?? 0;
/** The In use part's pages that the plays name, read from the records: the first of each layout (design 15.1). */
const USE_OPENER = firstPageOf("use");
const POSTER = bookOf("scene");
const PHONES = bookOf("phones");

/** The gap between two boxes: the larger axis separation (negative when they overlap), or the hypotenuse at a corner. */
function boxGap(a: DOMRect, b: DOMRect): number {
  const x = Math.max(b.left - a.right, a.left - b.right);
  const y = Math.max(b.top - a.bottom, a.top - b.bottom);
  return x > 0 && y > 0 ? Math.hypot(x, y) : Math.max(x, y);
}

/**
 * The chapter titles of the far level (ORV-274 design 2 and gap 19, restored by ORV-336 B; design
 * section 4 measures 1 to 4). Counted on the main board only, never in a live or art frame:
 * 1. exactly one title per numbered chapter has the main board as its closest board, and none sits
 *    inside a live frame, an art frame or a nested board;
 * 2. each title's screen box is at least `minWidth` (40) px wide and 20 to 30 px high (label-md 14 px
 *    at line height 1.7 is 23.8). The Thai name of the colour chapter, "03 สี", is 29.8 px wide at
 *    14 px, so the Thai stories pass 28: the height is what tells a screen-fixed title from a
 *    scaled one;
 * 3. each title's start edge is within 2 px of its anchor node's, and its bottom edge lies above the
 *    node's top by 0 to 24 px (8 as built); only for a title whose anchor node shows in the pane;
 * 4. with `inPane` (the 1440 window, read by `expectChapterTitlesAt1440`) all of them lie inside the
 *    pane and above the dock, and every anchor node shows. In a narrower window (the 1200 test
 *    window, and 360, where the overview stops at the 0.25 floor and pans) some cards lie outside
 *    the pane, so only measures 1 to 3 and 5 are read there;
 * 5. (ORV-336 rework 1, design section 9 R1-F1) no title sits on another card or an edge, for every
 *    title whose anchor node shows in the pane: (a) the gap from its box to every other node of the
 *    main board is at least 8 px (the larger axis separation, or the hypotenuse at a corner); (b)
 *    that gap is larger than the title's gap to its own anchor; (c) no point of a main-board edge
 *    path, sampled every 2 px of its length and carried to the screen, lies within 2 px of the box.
 */
function expectChapterTitles(
  root: HTMLElement,
  words: Messages,
  { inPane = false, minWidth = 40 } = {},
) {
  const nodes = ownNodes(root);
  const main = nodes[0]?.closest(".react-flow");
  expect(main, "the canvas's own board").toBeTruthy();
  const all = [...root.querySelectorAll<HTMLElement>("[data-chapter-title]")];
  const onMain = all.filter((t) => t.closest(".react-flow") === main);
  const numbered = CHAPTERS.filter((c) => c.number !== null);
  expect(
    all.filter((t) => t.closest("[data-live-frame], [data-art-frame]") !== null),
    "no title inside a live or art frame",
  ).toHaveLength(0);
  expect(all.length - onMain.length, "no title on a nested board").toBe(0);
  expect(onMain.map((t) => t.dataset["chapterTitle"])).toEqual(numbered.map((c) => c.id));
  const pane = (main as Element).getBoundingClientRect();
  const dock = dockOf(root, words).getBoundingClientRect();
  const read: { id: string; box: DOMRect }[] = [];
  for (const chapter of numbered) {
    const title = onMain.find((t) => t.dataset["chapterTitle"] === chapter.id) as HTMLElement;
    const box = title.getBoundingClientRect();
    expect(box.width, `${chapter.id} title is wide enough to read`).toBeGreaterThanOrEqual(
      minWidth,
    );
    expect(box.height, `${chapter.id} title is one line of label-md`).toBeGreaterThanOrEqual(20);
    expect(box.height, `${chapter.id} title is one line of label-md`).toBeLessThanOrEqual(30);
    const anchor = nodes.find((n) => n.dataset["id"] === chapter.anchor);
    const node = anchor?.getBoundingClientRect();
    const shows =
      node !== undefined &&
      node.right > pane.left &&
      node.left < pane.right &&
      node.bottom > pane.top &&
      node.top < pane.bottom;
    if (inPane) expect(shows, `${chapter.id} anchor node shows in the pane`).toBe(true);
    if (node && shows) {
      expect(
        Math.abs(box.left - node.left),
        `${chapter.id} title starts ${(box.left - node.left).toFixed(1)} px from its card's start edge`,
      ).toBeLessThanOrEqual(2);
      const gap = node.top - box.bottom;
      expect(
        gap,
        `${chapter.id} title is ${gap.toFixed(1)} px above its card`,
      ).toBeGreaterThanOrEqual(-0.5);
      expect(gap, `${chapter.id} title is ${gap.toFixed(1)} px above its card`).toBeLessThanOrEqual(
        24,
      );
      for (const other of nodes) {
        if (other === anchor) continue;
        const clear = boxGap(box, other.getBoundingClientRect());
        expect(
          clear,
          `${chapter.id} title is ${clear.toFixed(1)} px from ${other.dataset["id"]}, needs at least 8`,
        ).toBeGreaterThanOrEqual(8);
        expect(
          clear,
          `${chapter.id} title is ${clear.toFixed(1)} px from ${other.dataset["id"]}, its own card is ${gap.toFixed(1)}`,
        ).toBeGreaterThan(gap);
      }
      read.push({ id: chapter.id, box });
    }
    if (inPane) {
      expect(box.left, `${chapter.id} title is inside the pane`).toBeGreaterThanOrEqual(
        pane.left - 0.5,
      );
      expect(box.right, `${chapter.id} title is inside the pane`).toBeLessThanOrEqual(
        pane.right + 0.5,
      );
      expect(box.top, `${chapter.id} title is inside the pane`).toBeGreaterThanOrEqual(
        pane.top - 0.5,
      );
      expect(box.bottom, `${chapter.id} title is above the dock`).toBeLessThanOrEqual(
        dock.top + 0.5,
      );
    }
  }
  // Measure 5 (c): the edges of the main board, a point every 2 px of their length; the nearest
  // point per title is read once, so the loop makes no assertion per point.
  const nearest = new Map<string, number>(read.map(({ id }) => [id, Number.POSITIVE_INFINITY]));
  for (const path of (main as Element).querySelectorAll<SVGPathElement>("path.ds-edge__path")) {
    if (path.closest(".react-flow") !== main) continue;
    const toScreen = path.getScreenCTM() as DOMMatrix;
    const length = path.getTotalLength();
    for (let at = 0; at <= length; at += 2) {
      const local = path.getPointAtLength(at);
      const point = new DOMPoint(local.x, local.y).matrixTransform(toScreen);
      for (const { id, box } of read) {
        nearest.set(id, Math.min(nearest.get(id) as number, pointRectDistance(point, box)));
      }
    }
  }
  for (const [id, near] of nearest) {
    expect(
      near,
      `an edge passes ${near.toFixed(1)} px from the ${id} title, needs at least 2`,
    ).toBeGreaterThanOrEqual(2);
  }
}

/**
 * The titles at the 1440 window the design measures them in (measure 4): the world shows whole at
 * the 0.25 floor only in a board 1228 wide or more, which the 1200 test window does not give. The
 * measures are read again until the view has refit, so a title that moves is waited for. The window
 * change queues on the screenshot lock behind every other story file, so it runs in the three
 * `ChapterTitlesAt1440` stories and not in the plays of Default, In thai and Dark, which read
 * measures 1 to 3 where they stand (the full suite took Default to 6.2 s with it).
 */
const expectChapterTitlesAt1440 = (root: HTMLElement, words: Messages, minWidth = 40) =>
  atWindow(1440, 900, () =>
    waitFor(() => expectChapterTitles(root, words, { inPane: true, minWidth })),
  );

// ---- the stories

/**
 * Row 32 (B14): every node, focused in turn (the way `NodePort` `PresentNames` does), shows its port
 * name pills, and none comes within 8 world px of another node's card, title line or port dot, at
 * the fit zoom where the whole board shows. Returns how many pills were read, so a board that draws
 * none cannot pass.
 */
async function expectPortPillsApart(root: HTMLElement) {
  let read = 0;
  // The boards of the landing and the app are drawn inside two nodes; their nodes and pills are not
  // the canvas's, and the helper reads every node under the board. Hidden, they have no box.
  const nested = [...root.querySelectorAll<HTMLElement>("[data-live-frame] .react-flow__node")];
  for (const el of nested) el.style.display = "none";
  try {
    for (const record of NODES) {
      const el = nodeEl(root, record.id);
      await waitFor(() => {
        el.focus({ preventScroll: true });
        expect(el).toHaveFocus();
        expect(el.matches(":focus-visible"), `${record.id} has a keyboard focus`).toBe(true);
      });
      await frames(2);
      // Only the distance to other nodes is this row's: the names of one node that share a row of
      // the design system chapter's composed sheet draw over each other (see the report).
      read += expectPortPillsClear(el, 8, Number.NEGATIVE_INFINITY);
      el.blur();
    }
  } finally {
    for (const el of nested) el.style.display = "";
  }
  expect(read, "port pills read").toBeGreaterThan(0);
}

// The English board is walked by several stories, not one: a play of 22 s on the Mac needs about 100 s
// on CI, where a story times out at 60 s (ORV-309 re-check, CI-1). Each story below keeps its own
// share of the checks the single play made, and runs at 7.5 s or less on the Mac (60 s over the ratio
// of 8 in testing.md).

/** The overview: one heading, the fit, the chapter titles, no overlap, the bottom furniture, the demo. */
export const Default: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    const root = canvasElement;
    const words = EN;
    await ready(root);
    await imagesLoaded(root);

    // One h1 and the description; the dock reads "View only".
    const h1s = [...root.querySelectorAll("h1")].filter(
      (h) => !h.closest("[data-live-frame], [data-art-frame]"),
    );
    expect(h1s).toHaveLength(1);
    expect(h1s[0]?.textContent).toBe(words.orvCanvas.title);
    expect(within(root).getByText(words.orvCanvas.description)).toBeDefined();
    expect(within(root).getAllByText(words.board.readOnly).length).toBeGreaterThanOrEqual(1);

    // The fit: the whole board at 0.25 or more, chapter titles shown, node labels hidden.
    expect(zoomOf(root)).toBeGreaterThanOrEqual(0.25);
    expect(boardOf(root).dataset.lod).toBe("far");
    expectChapterTitles(root, words);
    for (const label of root.querySelectorAll(".ds-node__label")) {
      expect(getComputedStyle(label).visibility).toBe("hidden");
    }
    expect(
      within(root).getByText(words.orvCanvas.status.overview.replace("{count}", "31")),
    ).toBeDefined();
    expectNoOverlap(root);
    expectBottomFurniture(root, words);

    // Row 31 (C10): each point numeral of the demo reads at label-sm (13, weight 500, line height
    // 1) and sits in the middle of its 22 px disc, in the dark scope the disc is drawn in. The
    // numerals are the leaves of the four rings: the read row's numbers are not counted (ORV-313 row 4).
    const numerals = [
      ...nodeEl(root, "c-demo").querySelectorAll<HTMLElement>("[data-demo-ring] span"),
    ].filter((el) => el.children.length === 0);
    expect(
      numerals.map((el) => el.textContent),
      "four numerals",
    ).toEqual(["1", "2", "3", "4"]);
    for (const numeral of numerals) {
      const cs = getComputedStyle(numeral);
      const size = tokenSize(root, "--ds-type-label-sm-font-size");
      expect(cs.fontSize, `numeral ${numeral.textContent} size`).toBe(size);
      expect(cs.fontWeight, `numeral ${numeral.textContent} weight`).toBe("500");
      expect(cs.lineHeight, `numeral ${numeral.textContent} line height`).toBe(size);
      const disc = numeral.closest("[data-mode]")?.parentElement as HTMLElement;
      const n = numeral.getBoundingClientRect();
      const d = disc.getBoundingClientRect();
      expect(n.left + n.width / 2 - (d.left + d.width / 2), "numeral x off centre").toBeCloseTo(
        0,
        0,
      );
      expect(n.top + n.height / 2 - (d.top + d.height / 2), "numeral y off centre").toBeCloseTo(
        0,
        0,
      );
    }

    expectDemoRings(root);
    // The overview shows the brand photograph twice, small: in the In use board and in c-demo.
    expect(
      root.querySelectorAll('[data-photo="brand-hero"]').length,
      "brand-hero in the In use board and in c-demo",
    ).toBeGreaterThanOrEqual(2);
  },
};

/** The dock: nine buttons, and the one-step jumps under reduced motion by click, by Tab and Enter, to the Overview. */
export const DefaultDock: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    const root = canvasElement;
    const words = EN;
    await ready(root);

    // The dock: nine buttons. Under reduced motion a jump lands in one frame (row 34), marks only
    // its own button, says so, and frames its chapter; the route is a click, then the keyboard (row 21).
    const dock = dockOf(root, words);
    expect(within(dock).getAllByRole("button")).toHaveLength(9);
    const chapterButton = (name: string) => within(dock).getByRole("button", { name });
    const expectCurrent = (name: string) => {
      expect(chapterButton(name).getAttribute("aria-current"), `${name} is current`).toBe("true");
      expect(dock.querySelectorAll('[aria-current="true"]'), "only one is current").toHaveLength(1);
    };
    await reducedMotion(async () => {
      const trail = await viewTrail(root, () => userEvent.click(chapterButton("01 Direction")));
      expectOneStep(trail, "the jump to 01 Direction");
      await waitFor(() => expectCurrent("01 Direction"));
      await waitFor(() => expect(within(root).getByText("Jumped to 01 Direction")).toBeDefined());
      await waitFor(() => expectChapterInView(root, "direction", words));
      expect(getComputedStyle(viewportOf(root) as HTMLElement).transitionDuration).toBe("0s");

      // Tab on to 05 Brandbook and press Enter.
      for (let i = 0; i < 4; i++) await pressTab();
      expect(document.activeElement, "Tab reaches 05 Brandbook").toBe(
        chapterButton("05 Brandbook"),
      );
      const keyed = await viewTrail(root, () => userEvent.keyboard("{Enter}"));
      expectOneStep(keyed, "the jump to 05 Brandbook");
      await waitFor(() => expectCurrent("05 Brandbook"));
      await waitFor(() => expect(within(root).getByText("Jumped to 05 Brandbook")).toBeDefined());
      await waitFor(() => expectChapterInView(root, "brandbook", words));

      // The world is 4912 wide since the columns moved (row 32): at the 0.25 floor it shows whole in
      // a board 1228 wide or more, which a 1440 window gives (1408) and the 1200 test window (1168)
      // does not.
      await atWindow(1440, 900, async () => {
        const overview = await viewTrail(root, () => userEvent.click(chapterButton("Overview")));
        expectOneStep(overview, "the jump to Overview");
        await waitFor(() => expect(zoomOf(root)).toBeLessThan(0.3));
        await waitFor(() => expectCurrent("Overview"));
        await waitFor(() => expectAllInView(root));
        await frames(4);
      });
    });
  },
};

/**
 * The keyboard path to the book is read in two stories (the Tab walk of up to 200 presses and the
 * book's part jumps together ran to the 5.5 s line). The route is five steps, in order: `tab` (a real
 * Tab key to the colour node), `open` (Enter opens its first page), `pager` (the arrow, End and Home
 * keys), `parts` (PageDown and PageUp through the parts) and `close` (Escape, focus back on the node,
 * the board's view unmoved). `TAB_ROUTE` gives each story its range of steps and `expectRangesMeet`
 * proves the ranges read every step once.
 */
const TAB_ROUTE_STEPS = ["tab", "open", "pager", "parts", "close"] as const;
const TAB_ROUTE: readonly PageRange[] = [
  [0, 2],
  [3, 4],
];

/** Gets to the node of the colour part and opens its first page with Enter. */
async function openColourByKey(root: HTMLElement, viaTab: boolean) {
  let found = false;
  // A real Tab key (the simulated one does not skip `inert` parts, so it sticks on a node whose
  // phone holds a live page); outside Vitest the node is focused directly.
  if (viaTab && inVitest) {
    const sentinel = document.createElement("button");
    sentinel.setAttribute("aria-label", "start of the page");
    root.before(sentinel);
    try {
      sentinel.focus();
      const trail: string[] = [];
      for (let i = 0; i < 200 && !found; i++) {
        await pressTab();
        const now = document.activeElement as HTMLElement | null;
        trail.push(`${now?.tagName}:${now?.dataset.id ?? ""}`);
        found = now?.dataset.id === "bb-colour";
      }
      expect(found, `Tab reaches bb-colour: ${trail.slice(-8).join(" ")}`).toBe(true);
    } finally {
      sentinel.remove();
    }
  } else {
    nodeEl(root, "bb-colour").focus();
  }
  await userEvent.keyboard("{Enter}");
  return dialogOf(EN.orvCanvas.preview.book);
}

async function playTabRoute(root: HTMLElement, part: 0 | 1) {
  expectRangesMeet(TAB_ROUTE, TAB_ROUTE_STEPS.length - 1, "the tab route", 0);
  await ready(root);
  await reducedMotion(async () => {
    const zoomBefore = viewportOf(root)?.style.transform;
    const dialog = await openColourByKey(root, part === 0);
    const colour = firstPageOf("colour");
    expect(countOf(dialog)).toBe(`${colour} / ${BOOK_LAST}`);
    expect(within(dialog).getByText(`Page ${colour} of ${BOOK_LAST}`)).toBeDefined();
    expect(getComputedStyle(dialog).animationName).toBe("none");
    expect(getComputedStyle(dialog).transitionDuration).toBe("0s");
    if (part === 0) {
      await userEvent.keyboard("{ArrowRight}");
      await waitFor(() => expect(countOf(dialog)).toBe(`${colour + 1} / ${BOOK_LAST}`));
      await userEvent.keyboard("{End}");
      await waitFor(() => expect(countOf(dialog)).toBe(`${BOOK_LAST} / ${BOOK_LAST}`));
      expect(pagerOf(dialog, "next").disabled).toBe(true);
      await waitFor(() => expect(document.activeElement).toBe(pagerOf(dialog, "previous")));
      await userEvent.keyboard("{Home}");
      await waitFor(() => expect(countOf(dialog)).toBe(`1 / ${BOOK_LAST}`));
      return;
    }
    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(countOf(dialog)).toBe(`1 / ${BOOK_LAST}`));
    // PageDown and PageUp go to the next and the previous part's first page, clamped at both ends.
    const starts = PARTS.map((part) => firstPageOf(part.id));
    for (const start of starts.slice(1)) {
      await userEvent.keyboard("{PageDown}");
      await waitFor(() => expect(countOf(dialog)).toBe(`${start} / ${BOOK_LAST}`));
    }
    await userEvent.keyboard("{PageDown}");
    await waitFor(() => expect(countOf(dialog)).toBe(`${starts.at(-1)} / ${BOOK_LAST}`));
    for (const start of starts.slice(0, -1).reverse()) {
      await userEvent.keyboard("{PageUp}");
      await waitFor(() => expect(countOf(dialog)).toBe(`${start} / ${BOOK_LAST}`));
    }
    await userEvent.keyboard("{PageUp}");
    await waitFor(() => expect(countOf(dialog)).toBe(`1 / ${BOOK_LAST}`));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(document.querySelector("[role='dialog']")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(nodeEl(root, "bb-colour")));
    expect(viewportOf(root)?.style.transform).toBe(zoomBefore);
  });
}

/** The keyboard path, steps `tab`, `open` and `pager`: a real Tab route to the colour part, Enter opens its first page, the arrow, End and Home keys. */
export const DefaultTabRoute: Story = {
  globals: { locale: "en" },
  play: ({ canvasElement }) => playTabRoute(canvasElement, 0),
};

/** The keyboard path, steps `parts` and `close`: the colour node focused, Enter, PageDown and PageUp through the parts, Escape and the focus back. */
export const DefaultTabRouteParts: Story = {
  globals: { locale: "en" },
  play: ({ canvasElement }) => playTabRoute(canvasElement, 1),
};

/**
 * Which stories page which sequences. The pages are read by several stories, each its share of
 * the eight sequences (6, 3, 2, 6, 8, the book's, 2 and 3 pages); `expectSharesCover` proves the
 * shares hold every sequence of SEQUENCES exactly once and add up to 30 pages and the book's, so a
 * sequence added or dropped without a share fails every paging story.
 */
const PAGING_SHARES: Readonly<
  Record<"first" | "lines" | "second" | "product" | "book", readonly SequenceId[]>
> = {
  first: ["direction", "logo"],
  lines: ["type", "palette"],
  second: ["inUse"],
  product: ["system", "pages"],
  book: ["book"],
};

/**
 * The book's share is read in three stories, each one window of its pages (a page change costs a
 * fixed time, so one story of all of them ran past the CI time limit). A window owns the book nodes
 * that open inside it and starts at the page of the first of them, which pages it; the other nodes of
 * the window open and close. `expectRangesMeet` proves the windows cover pages 1 to the last once.
 */
const BOOK_SEQUENCE_WINDOWS: readonly PageRange[] = [
  [1, firstPageOf("logo") - 1],
  [firstPageOf("logo"), firstPageOf("colour") - 1],
  [firstPageOf("colour"), firstPageOf("use") - 1],
  [firstPageOf("use"), POSTER - 1],
  [POSTER, BOOK_LAST],
];

const pagesOf = (ids: readonly SequenceId[]) =>
  ids.reduce((sum, id) => sum + (SEQUENCES.find((s) => s.id === id)?.pages.length ?? 0), 0);

function expectSharesCover() {
  const owned = Object.values(PAGING_SHARES).flat();
  expect([...owned].sort(), "every sequence has one share").toEqual(
    SEQUENCES.map((s) => s.id).sort(),
  );
  expect(pagesOf(owned), "the shares add up to the pages of all eight").toBe(30 + BOOK_LAST);
  expectRangesMeet(BOOK_SEQUENCE_WINDOWS, BOOK_LAST, "the book's windows");
}

/**
 * Each result of the shared sequences opens its own sequence, and the scrim closes it. The first
 * node of each sequence also pages through every page, and the honesty scan reads the open dialog at
 * each one (ORV-280 C8): the board scan of `DefaultHygiene` runs with every dialog closed. The book's
 * share pages the window it is given (`pages`), from the first node that opens inside it.
 */
async function playSequences(root: HTMLElement, share: readonly SequenceId[], pages?: PageRange) {
  expectSharesCover();
  const words = EN;
  await ready(root);
  const paged = new Set<string>();
  const owned = NODES.filter(
    (n) =>
      n.open &&
      share.includes(n.open.sequence) &&
      (pages === undefined || (n.open.page >= pages[0] && n.open.page <= pages[1])),
  );
  expect(owned.length, "the share opens at least one node").toBeGreaterThan(0);
  for (const record of owned) {
    const open = record.open;
    if (!open) continue;
    const sequence = SEQUENCES.find((s) => s.id === open.sequence);
    if (!sequence) throw new RangeError(`no sequence ${open.sequence}`);
    const d = await openNode(root, record.id, copyOf(words, sequence.title));
    expect(countOf(d), record.id).toBe(`${open.page} / ${sequence.pages.length}`);
    const length = sequence.pages.length;
    const [first, last] = pages ?? [1, length];
    if (!paged.has(sequence.id)) {
      if (first === 1) await userEvent.keyboard("{Home}");
      else expect(open.page, `${record.id} opens at the window's first page`).toBe(first);
      for (let n = first; n <= last; n++) {
        await waitFor(() => expect(countOf(d)).toBe(`${n} / ${length}`));
        paged.add(`${sequence.id}:${n}`);
        expect(d.textContent ?? "", `${sequence.id} page ${n}`).not.toMatch(HONESTY);
        if (n < last) await userEvent.keyboard("{ArrowRight}");
      }
      paged.add(sequence.id);
    }
    const scrim = document.querySelector<HTMLElement>(".ds-dialog__scrim");
    expect(scrim).not.toBeNull();
    await userEvent.click(scrim as HTMLElement);
    await waitFor(() => expect(document.querySelector("[role='dialog']")).toBeNull());
  }
  expect(
    [...paged].filter((key) => key.includes(":")),
    "every page of the share was read",
  ).toHaveLength(pages ? pages[1] - pages[0] + 1 : pagesOf(share));
}

/** The direction and logo results: 9 pages, each read with the honesty scan. */
export const DefaultSequencesFirst: Story = {
  globals: { locale: "en" },
  play: ({ canvasElement }) => playSequences(canvasElement, PAGING_SHARES.first),
};

/** The type and palette results: 8 pages, each read with the honesty scan. */
export const DefaultSequencesLines: Story = {
  globals: { locale: "en" },
  play: ({ canvasElement }) => playSequences(canvasElement, PAGING_SHARES.lines),
};

/** The in use result: its 8 pages, each read with the honesty scan. */
export const DefaultSequencesSecond: Story = {
  globals: { locale: "en" },
  play: ({ canvasElement }) => playSequences(canvasElement, PAGING_SHARES.second),
};

/** The design system and product pages results: 5 pages, each read with the honesty scan. */
export const DefaultSequencesProduct: Story = {
  globals: { locale: "en" },
  play: ({ canvasElement }) => playSequences(canvasElement, PAGING_SHARES.product),
};

/** The brandbook results, the first window: opened from the cover node, each page read with the honesty scan. */
export const DefaultSequencesBook: Story = {
  globals: { locale: "en" },
  play: ({ canvasElement }) =>
    playSequences(canvasElement, PAGING_SHARES.book, at(BOOK_SEQUENCE_WINDOWS, 0)),
};

/** The brandbook results, the second window: opened from the logo node, each page read with the honesty scan. */
export const DefaultSequencesBookSecond: Story = {
  globals: { locale: "en" },
  play: ({ canvasElement }) =>
    playSequences(canvasElement, PAGING_SHARES.book, at(BOOK_SEQUENCE_WINDOWS, 1)),
};

/** The brandbook results, the third window: opened from the colour node, each page read with the honesty scan. */
export const DefaultSequencesBookThird: Story = {
  globals: { locale: "en" },
  play: ({ canvasElement }) =>
    playSequences(canvasElement, PAGING_SHARES.book, at(BOOK_SEQUENCE_WINDOWS, 2)),
};

/** The brandbook results, the fourth window: opened from the use node, each page read with the honesty scan. */
export const DefaultSequencesBookFourth: Story = {
  globals: { locale: "en" },
  play: ({ canvasElement }) =>
    playSequences(canvasElement, PAGING_SHARES.book, at(BOOK_SEQUENCE_WINDOWS, 3)),
};

/**
 * The brandbook results, the last window: no node opens inside it (the poster is the page after the use
 * node's first eight), so the dialog opens at its first page by the story's `preview` arg, and each page
 * is read with the honesty scan.
 */
export const DefaultSequencesBookEnd: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: at(BOOK_SEQUENCE_WINDOWS, 4)[0] } },
  play: async () => {
    expectSharesCover();
    const [first, last] = at(BOOK_SEQUENCE_WINDOWS, 4);
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    for (let n = first; n <= last; n++) {
      await waitFor(() => expect(countOf(dialog)).toBe(`${n} / ${BOOK_LAST}`));
      expect(dialog.textContent ?? "", `book page ${n}`).not.toMatch(HONESTY);
      if (n < last) await userEvent.keyboard("{ArrowRight}");
    }
  },
};

/** The hygiene rules: ids, inert art and live parts, one heading, images, no focus inside a body. */
export const DefaultHygiene: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    const root = canvasElement;
    const words = EN;
    await ready(root);
    await imagesLoaded(root);
    // A live frame holds whole pages and boards of its own (the landing, the app, the guidebook),
    // each with the ids of its components; they are inert and hidden from the page, so the page's
    // ids are the ones outside them.
    const ids = [...document.querySelectorAll("[id]")]
      .filter((el) => el.closest("[data-live-frame]") === null)
      .map((el) => el.id);
    expect(ids.length, "ids found").toBeGreaterThan(0);
    expect(new Set(ids).size, "no duplicate id").toBe(ids.length);
    const parts = root.querySelectorAll("[data-live-frame], [data-art-frame]");
    expect(parts.length).toBeGreaterThan(0);
    for (const part of parts) expect(inertAndHidden(part), "inert and aria-hidden").toBe(true);
    const outside = [...root.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter(
      (h) => !h.closest("[data-live-frame], [data-art-frame]"),
    );
    expect(outside).toHaveLength(1);
    // The photographs are the image records; the scene lockups (ORV-308) are files of their own.
    for (const img of root.querySelectorAll<HTMLImageElement>("img:not([data-lockup])")) {
      const record = IMAGES.find((i) => img.src.endsWith(i.file));
      expect(record, img.src).toBeDefined();
      expect(img.naturalWidth, img.src).toBe(record?.width);
    }
    // Row 7 (live-only-1, canvas-image-1): all five product stage nodes are live, never a screenshot.
    for (const id of PRODUCT_NODE_IDS)
      expectLivePage(nodeEl(root, id), id, words, id === "p-landing");
    expect(root.textContent).not.toMatch(HONESTY);
    for (const el of root.querySelectorAll(
      ".ds-node__body button, .ds-node__body input, .ds-node__body a[href], .ds-node__body [tabindex]",
    )) {
      expect(el.closest("[inert]"), `${el.tagName} in a body is not focusable`).not.toBeNull();
    }
    // A book page holds no control of its own; page 10's live screens hold controls, all inert.
    const controls = root.querySelectorAll(
      "[data-book-page] :is(button, a[href], input, [tabindex='0'])",
    );
    for (const el of controls) {
      expect(
        el.closest("[data-live-frame]"),
        `${el.tagName} on a page is in a live screen`,
      ).not.toBeNull();
      expect(el.closest("[inert]"), `${el.tagName} on a page is inert`).not.toBeNull();
    }
  },
};

/** Row 35: the keyboard order of the whole board in English, from before the page to the last dock button. */
export const DefaultKeyboardOrder: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await expectKeyboardOrder(canvasElement, EN);
  },
};

/** Row 32 (B14): the port name pills of every node, in English, none within 8 world px of another node. */
export const DefaultPortPills: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await expectPortPillsApart(canvasElement);
  },
};

/** The whole board in Thai: the Thai fonts, the guidebook start and the port pills. */
export const InThai: Story = {
  globals: { locale: "th" },
  play: async ({ canvasElement }) => {
    const root = canvasElement;
    await ready(root);
    const h1 = [...root.querySelectorAll("h1")].find(
      (h) => !h.closest("[data-live-frame], [data-art-frame]"),
    );
    expect(h1?.textContent).toBe("ORIVILO จากโจทย์ถึงผลิตภัณฑ์");
    expect(within(root).getAllByText("ดูอย่างเดียว").length).toBeGreaterThanOrEqual(1);
    const family = (cssVar: string) => {
      const probe = document.createElement("span");
      probe.style.fontFamily = `var(${cssVar})`;
      root.append(probe);
      const value = getComputedStyle(probe).fontFamily;
      probe.remove();
      return value;
    };
    expectChapterTitles(root, TH, { minWidth: 28 });
    expect(getComputedStyle(h1 as Element).fontFamily).toBe(family("--ds-font-display"));
    expect(family("--ds-font-display")).toContain("Anuphan");
    expect(getComputedStyle(within(root).getByText(TH.orvCanvas.description)).fontFamily).toBe(
      family("--ds-font-body"),
    );
    expect(family("--ds-font-body")).toContain("Sarabun");
    await expectGuideStart(root);
    await expectPortPillsApart(root);
    // ORV-313 rows 2 and 3: the colour demo's badge, read row and note in Thai, no glyph clipped.
    expectColourDemo(root, TH, "th");
  },
};

/**
 * Page ranges that split one walk of the book over several stories (a story that pages the whole
 * book ran past the CI time limit). `expectRangesMeet` proves the ranges start at `first` (page 1
 * unless one part is split), meet end to end, are not empty and stop at `last`, so every page of
 * `first` to `last` is read by exactly one range; each story of a split calls it before it reads a page, so a range that drops or repeats a
 * page fails every story of the split.
 */
type PageRange = readonly [number, number];

function expectRangesMeet(ranges: readonly PageRange[], last: number, what: string, first = 1) {
  expect(at(ranges, 0)[0], `${what}: the first range starts at page ${first}`).toBe(first);
  ranges.forEach(([from, to], i) => {
    if (i > 0)
      expect(from, `${what}: range ${i + 1} starts where range ${i} stopped`).toBe(
        at(ranges, i - 1)[1] + 1,
      );
    expect(to, `${what}: range ${i + 1} is not empty`).toBeGreaterThanOrEqual(from);
  });
  expect(at(ranges, ranges.length - 1)[1], `${what}: the last range stops at the last page`).toBe(
    last,
  );
}

/**
 * The Thai brandbook is read in six stories (the shots of the ink check queue behind other files,
 * and a page change costs a fixed time, so one story of every page ran long). A range that starts
 * on a node's page opens that node on the board; any other range opens the dialog at its first page
 * from the story's `preview` arg.
 */
const THAI_BOOK_RANGES: readonly PageRange[] = [
  [1, 6],
  [7, 13],
  [14, 20],
  [21, 25],
  [26, 31],
  [32, 37],
  [38, 44],
  [45, BOOK_LAST],
];

/** The book's four nodes and the page each opens. */
const BOOK_OPENERS = [
  ["bb-cover", 1],
  ["bb-logo", firstPageOf("logo")],
  ["bb-colour", firstPageOf("colour")],
  ["bb-use", firstPageOf("use")],
] as const;

/** One range of the Thai brandbook: one-line furniture, text inside each page, marks whole. */
async function playThaiBook(root: HTMLElement, from: number, to: number) {
  expectRangesMeet(THAI_BOOK_RANGES, BOOK_LAST, "the Thai brandbook");
  const opener = BOOK_OPENERS.find(([, page]) => page === from);
  let dialog: HTMLElement;
  if (opener) {
    await ready(root);
    dialog = await openNode(root, opener[0], TH.orvCanvas.preview.book);
  } else {
    dialog = await dialogOf(TH.orvCanvas.preview.book);
  }
  expect(countOf(dialog), "the range opens at its first page").toBe(`${from} / ${BOOK_LAST}`);
  const stage = stageOf(dialog);
  const sample = inVitest ? new Set([1, 6, 13, 24, USE_OPENER]) : new Set<number>();
  for (let n = from; n <= to; n++) {
    await waitFor(() => expect(stage.querySelector(`[data-book-page="${n}"]`)).not.toBeNull());
    await fontsReady();
    const page = stage.querySelector<HTMLElement>(`[data-book-page="${n}"]`) as HTMLElement;
    expectOneLine(page);
    expectTextInside(page, page.getBoundingClientRect(), `page ${n}`);
    expectThaiLines(
      page,
      BOOK.find((p) => p.n === n),
      `page ${n}`,
    );
    if (sample.has(n)) {
      for (const line of page.querySelectorAll<HTMLElement>("[data-art-line]")) {
        if (/[฀-๿]/.test(line.textContent ?? "") && (line.textContent ?? "").length < 40) {
          await expectLabelInkWhole(line);
          break;
        }
      }
    }
    if (n < to) {
      await userEvent.keyboard("{ArrowRight}");
      await waitFor(() => expect(countOf(dialog)).toBe(`${n + 1} / ${BOOK_LAST}`));
    }
  }
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(document.querySelector("[role='dialog']")).toBeNull());
}

const thaiOpensAt = (i: number) => ({
  preview: { sequence: "book" as const, page: at(THAI_BOOK_RANGES, i)[0] },
});

/** The Thai brandbook, the first range of pages, opened from the cover node. */
export const InThaiBrandbook: Story = {
  globals: { locale: "th" },
  play: ({ canvasElement }) => playThaiBook(canvasElement, ...at(THAI_BOOK_RANGES, 0)),
};

/** The Thai brandbook, the second range of pages, opened at its first page. */
export const InThaiBrandbookSecond: Story = {
  globals: { locale: "th" },
  args: thaiOpensAt(1),
  play: ({ canvasElement }) => playThaiBook(canvasElement, ...at(THAI_BOOK_RANGES, 1)),
};

/** The Thai brandbook, the third range of pages, opened from the logo node. */
export const InThaiBrandbookThird: Story = {
  globals: { locale: "th" },
  play: ({ canvasElement }) => playThaiBook(canvasElement, ...at(THAI_BOOK_RANGES, 2)),
};

/** The Thai brandbook, the fourth range of pages, opened at its first page. */
export const InThaiBrandbookFourth: Story = {
  globals: { locale: "th" },
  args: thaiOpensAt(3),
  play: ({ canvasElement }) => playThaiBook(canvasElement, ...at(THAI_BOOK_RANGES, 3)),
};

/** The Thai brandbook, the fifth range of pages, opened from the colour node. */
export const InThaiBrandbookFifth: Story = {
  globals: { locale: "th" },
  play: ({ canvasElement }) => playThaiBook(canvasElement, ...at(THAI_BOOK_RANGES, 4)),
};

/** The Thai brandbook, the sixth range of pages, opened at its first page (no node opens on page 32). */
export const InThaiBrandbookSixth: Story = {
  globals: { locale: "th" },
  args: thaiOpensAt(5),
  play: ({ canvasElement }) => playThaiBook(canvasElement, ...at(THAI_BOOK_RANGES, 5)),
};

/** The Thai brandbook, the seventh range of pages, opened at its first page. */
export const InThaiBrandbookSeventh: Story = {
  globals: { locale: "th" },
  args: thaiOpensAt(6),
  play: ({ canvasElement }) => playThaiBook(canvasElement, ...at(THAI_BOOK_RANGES, 6)),
};

/** The Thai brandbook, the last range of pages, opened at its first page. */
export const InThaiBrandbookEnd: Story = {
  globals: { locale: "th" },
  args: thaiOpensAt(7),
  play: ({ canvasElement }) => playThaiBook(canvasElement, ...at(THAI_BOOK_RANGES, 7)),
};

/**
 * The ring round each demo point numeral (ORV-313 row 4, design row D4): the photograph does not
 * change with the mode, so its ring is the same light ring in both modes, the card's ground resolved
 * in a light scope. The expected colour is read from a probe in its own light scope, outside the
 * ring, so a ring that lost its light scope in dark mode is not judged against itself.
 */
function expectDemoRings(root: HTMLElement) {
  const light = document.createElement("div");
  light.setAttribute("data-mode", "light");
  light.setAttribute("data-design-profile", "neutral");
  document.body.append(light);
  const card = resolvedColor(light, "--ds-surface-card");
  light.remove();
  const rings = nodeEl(root, "c-demo").querySelectorAll<HTMLElement>("[data-demo-ring]");
  expect([...rings].map((ring) => ring.dataset.demoRing)).toEqual(["1", "2", "3", "4"]);
  for (const ring of rings) {
    expect(
      getComputedStyle(ring).boxShadow,
      `the ring of point ${ring.dataset.demoRing}`,
    ).toContain(card);
  }
}

/** The point a ring or a column belongs to: the data's, by position. */
function demoPoint(i: number) {
  const point = DEMO_POINTS[i];
  if (!point) throw new RangeError(`no point ${i}`);
  return point;
}

/**
 * The colour demo node c-demo (ORV-313 rows 2 to 4, demo-photo-1, demo-read-1): the badge at the
 * photo's top start, four rings on the points, the read row of four columns with the swatch, the
 * number and hex, and the palette colour it comes near, and the note. Sizes the design fixes are read
 * in design px (`offsetWidth`) or with the zoom divided out; nothing here compares a size that follows
 * text with a number measured on one machine.
 */
function expectColourDemo(root: HTMLElement, words: Messages, lang: "en" | "th") {
  const node = nodeEl(root, "c-demo");
  const zoom = zoomOf(root);
  expect(node.innerHTML, "no colour-reference anywhere in c-demo").not.toContain(
    "colour-reference",
  );
  const photos = node.querySelectorAll<HTMLElement>("[data-photo]");
  expect([...photos].map((el) => el.dataset.photo)).toEqual(["brand-hero"]);
  const photo = photos[0] as HTMLElement;
  // Row D1: the whole picture at 342 x 456 (342 x 1448 / 1086), no crop.
  expect([photo.offsetWidth, photo.offsetHeight], "the photo's box").toEqual([342, 456]);
  const box = photo.getBoundingClientRect();

  const badge = within(photo.parentElement as HTMLElement).getByText(words.orvCanvas.demo.badge);
  const badgeBox = (badge.closest("[style*='left: 8px']") as HTMLElement).getBoundingClientRect();
  expect((badgeBox.left - box.left) / zoom, "the badge's start inset").toBeCloseTo(8, 0);
  expect((badgeBox.top - box.top) / zoom, "the badge's top inset").toBeCloseTo(8, 0);

  // Four rings, each centred on its point in percent of the picture.
  const rings = [...node.querySelectorAll<HTMLElement>("[data-demo-ring]")];
  expect(rings, "four rings").toHaveLength(4);
  for (const [i, ring] of rings.entries()) {
    const point = demoPoint(i);
    expect([ring.offsetWidth, ring.offsetHeight], `ring ${point.n} size`).toEqual([22, 22]);
    const r = ring.getBoundingClientRect();
    const dx = r.left + r.width / 2 - (box.left + (point.x / 100) * box.width);
    const dy = r.top + r.height / 2 - (box.top + (point.y / 100) * box.height);
    expect(Math.abs(dx), `ring ${point.n} x off its point`).toBeLessThan(1);
    expect(Math.abs(dy), `ring ${point.n} y off its point`).toBeLessThan(1);
  }

  // The read row: four columns in order, the swatch painted the read hex, no tooltip.
  const reads = node.querySelector<HTMLElement>("[data-demo-reads]");
  expect(reads, "the read row").not.toBeNull();
  const columns = [...(reads as HTMLElement).querySelectorAll<HTMLElement>("[data-demo-point]")];
  expect(columns.map((li) => li.dataset.demoPoint)).toEqual(["1", "2", "3", "4"]);
  expect((reads as HTMLElement).querySelectorAll("[title]"), "no swatch has a title").toHaveLength(
    0,
  );
  for (const [i, li] of columns.entries()) {
    const point = demoPoint(i);
    expect(li.children, `column ${point.n} holds the swatch and two lines`).toHaveLength(3);
    const [swatch, first, second] = [...li.children] as HTMLElement[];
    expect(getComputedStyle(swatch as HTMLElement).backgroundColor, `swatch ${point.n}`).toBe(
      hexToRgb(point.hex),
    );
    expect([...(first as HTMLElement).children].map((el) => el.textContent)).toEqual([
      String(point.n),
      point.hex,
    ]);
    // Line 1 is one line and does not overflow its column.
    const line = first as HTMLElement;
    expect(line.getBoundingClientRect().height, `line 1 of ${point.n} is one line`).toBeLessThan(
      parseFloat(getComputedStyle(line).lineHeight) * zoom * 1.5,
    );
    expect(line.scrollWidth, `line 1 of ${point.n} fits its column`).toBe(line.clientWidth);
    const name = PALETTE.find((p) => p.id === point.palette)?.name;
    if (!name) throw new RangeError(`no palette ${point.palette}`);
    expect((second as HTMLElement).textContent, `line 2 of ${point.n}`).toBe(
      copyOf(words, "demo.near", { name: copyOf(words, name) }),
    );
    if (lang === "th") expectNoGlyphClip(second as HTMLElement);
  }

  expect(within(node).getByText(words.orvCanvas.demo.note), "the note").toBeDefined();
}

/** The picture as a person sees it: decoded, not cropped, from brand-hero's own file. */
function expectDemoPhotoWhole(root: HTMLElement, words: Messages) {
  const photo = nodeEl(root, "c-demo").querySelector<HTMLElement>('[data-photo="brand-hero"]');
  const img = photo?.querySelector("img") as HTMLImageElement;
  expect(img, "the photograph").not.toBeNull();
  expect(img.src.endsWith("/orv-274/brand-hero.webp"), img.src).toBe(true);
  expect(img.alt).toBe(copyOf(words, "image.alt.brand-hero"));
  // The box has the picture's own shape, so object-fit crops nothing.
  expect(img.naturalWidth / img.naturalHeight).toBeCloseTo(342 / 456, 3);
  const a = img.getBoundingClientRect();
  const b = (photo as HTMLElement).getBoundingClientRect();
  expect([a.width, a.height]).toEqual([b.width, b.height]);
}

/** The whole board in dark mode: the a11y addon finds nothing, and a violet flood keeps its violet. */
export const Dark: Story = {
  globals: { locale: "en", mode: "dark" },
  play: async ({ canvasElement }) => {
    const root = canvasElement;
    await ready(root);
    await imagesLoaded(root);
    const flood = root.querySelector<HTMLElement>('[data-photo="direction-team"]');
    expect(flood).not.toBeNull();
    const probe = document.createElement("div");
    probe.setAttribute("data-mode", "light");
    probe.setAttribute("data-design-profile", "neutral");
    probe.style.background = "var(--ds-brand-signature)";
    document.body.append(probe);
    const lightViolet = getComputedStyle(probe).backgroundColor;
    probe.remove();
    expect(getComputedStyle(flood as HTMLElement).backgroundColor).toBe(lightViolet);
    expectChapterTitles(root, EN);
    expect(root.querySelector("[data-mode='dark']")).not.toBeNull();
    expectDemoRings(root);
    expectNodeEdges(root, [
      "b-avoid",
      "bb-cover",
      "bb-logo",
      "bb-colour",
      "bb-use",
      "c-hist",
      "c-prop",
      "c-pal",
      "c-con",
      "c-demo",
    ]);
    await expectKeyboardOrder(root, EN);
  },
};

/** The board at 360: no sideways scroll, the title wraps, the dock is one row that scrolls and fits. */
export const At360: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) =>
    atWindow(360, 760, async () => {
      const root = canvasElement;
      await ready(root);
      const frameEl = root.ownerDocument.documentElement;
      expect(frameEl.scrollWidth).toBe(frameEl.clientWidth);
      const h1 = [...root.querySelectorAll("h1")].find(
        (h) => !h.closest("[data-live-frame], [data-art-frame]"),
      ) as HTMLElement;
      expect(h1.getBoundingClientRect().height).toBeGreaterThan(
        parseFloat(getComputedStyle(h1).lineHeight) * 1.5,
      );
      const dock = dockOf(root, EN);
      const buttons = within(dock).getAllByRole("button");
      const tops = new Set(buttons.map((b) => Math.round(b.getBoundingClientRect().top)));
      expect(tops.size, "the dock is one row").toBe(1);
      const strip = dock.closest(".ds-controls__children") as HTMLElement;
      expect(strip.scrollWidth, "the strip scrolls").toBeGreaterThan(strip.clientWidth);
      expect(zoomOf(root)).toBeGreaterThanOrEqual(0.25);
      expectChapterTitles(root, EN);
      const panel = dock.closest(".react-flow__panel") as HTMLElement;
      expect(panel.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth + 0.5);
      expect(panel.getBoundingClientRect().left).toBeGreaterThanOrEqual(-0.5);
    }),
};

/** The eight chapter titles at the 1440 window, in English: inside the pane, above the dock, over their cards (ORV-336 measure 4). */
export const ChapterTitlesAt1440: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await expectChapterTitlesAt1440(canvasElement, EN);
  },
};

/** The same in Thai: "03 สี" is the one title under 40 px wide, so the floor is 28. */
export const ChapterTitlesAt1440Thai: Story = {
  globals: { locale: "th" },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await expectChapterTitlesAt1440(canvasElement, TH, 28);
  },
};

/** The same in dark mode. */
export const ChapterTitlesAt1440Dark: Story = {
  globals: { locale: "en", mode: "dark" },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await expectChapterTitlesAt1440(canvasElement, EN);
  },
};

/** The direction chapter at 1440: five pieces, no mark, the treatments and the type scale. */
export const DirectionChapter: Story = {
  globals: { locale: "en" },
  args: { chapter: "direction" },
  play: async ({ canvasElement }) => {
    await atWindow(1440, 900, async () => {
      const root = canvasElement;
      await ready(root);
      await imagesLoaded(nodeEl(root, "d-board"));
      await waitFor(() => expectChapterInView(root, "direction", EN));
      await expectDockAgrees(root, "direction", EN);
      const board = nodeEl(root, "d-board");
      const pieces = board.querySelectorAll<HTMLElement>("[data-piece]");
      expect(pieces).toHaveLength(5);
      expect(board.querySelectorAll(".ds-logo, [data-swatch]")).toHaveLength(0);
      expect(board.textContent).not.toMatch(/#[0-9a-f]{6}/i);
      const photo = (id: ImageId) => board.querySelector<HTMLElement>(`[data-photo="${id}"] img`);
      for (const image of IMAGES.filter((i) => i.treatment !== "photo")) {
        const img = photo(image.id);
        if (!img) continue;
        const cs = getComputedStyle(img);
        if (image.treatment === "violet") {
          expect(cs.mixBlendMode, image.id).toBe("luminosity");
          expect(cs.filter, image.id).toBe("grayscale(1) contrast(1.1)");
        } else {
          // The paper treatment screens the photograph onto the brand violet (design gap 21): the
          // container is violet while the image is there, and the paper is multiplied over it.
          const tile = img.closest<HTMLElement>("[data-photo]") as HTMLElement;
          expect(getComputedStyle(tile).backgroundColor, `${image.id} ground`).toBe(
            resolvedColor(tile, "--ds-brand-signature"),
          );
          expect(cs.mixBlendMode, image.id).toBe("screen");
          expect(cs.filter, image.id).toBe("grayscale(1) brightness(1.2) contrast(1.15)");
          const sibling = img.nextElementSibling as HTMLElement | null;
          expect(sibling, `${image.id} multiply sibling`).not.toBeNull();
          expect(getComputedStyle(sibling as HTMLElement).mixBlendMode).toBe("multiply");
          expect(getComputedStyle(sibling as HTMLElement).backgroundColor).toBe(
            resolvedColor(sibling as HTMLElement, "--ds-surface-canvas"),
          );
        }
      }
      const displayLg = parseFloat(
        (() => {
          const probe = document.createElement("span");
          probe.style.fontSize = "var(--ds-type-display-lg-font-size)";
          board.append(probe);
          const size = getComputedStyle(probe).fontSize;
          probe.remove();
          return size;
        })(),
      );
      for (const line of board.querySelectorAll<HTMLElement>("[data-art-line][data-k]")) {
        const k = Number(line.dataset.k);
        expect(
          parseFloat(getComputedStyle(line).fontSize) / displayLg,
          line.textContent ?? "",
        ).toBeCloseTo(k, 1);
      }
      for (const piece of pieces) {
        expectTextInside(piece, piece.getBoundingClientRect(), piece.dataset.piece ?? "piece");
      }
      expect(
        expectOwnStep(board, "d-board"),
        "the board has lines at a scale step",
      ).toBeGreaterThan(0);
      const accent = board.querySelector<HTMLElement>('[data-art-line][data-k="2.5"] > span');
      expect(accent, "the accent of the type piece").not.toBeNull();
      expect(parseFloat(getComputedStyle(accent as HTMLElement).fontSize)).toBeGreaterThan(
        displayLg,
      );
    });
    // The ink check takes the screenshot lock, which `atWindow` holds, so it runs after the window is restored.
    if (inVitest) {
      const board = nodeEl(canvasElement, "d-board");
      const thai = [...board.querySelectorAll<HTMLElement>("[data-art-line]")].find((l) =>
        /[฀-๿]/.test(l.textContent ?? ""),
      );
      expect(thai, "a Thai art line").toBeDefined();
      if (thai) await expectLabelInkWhole(thai);
    }
  },
};

/** The logo chapter: the logo preview draws the live mark on its three pages, and the type pages use the font tokens. */
export const LogoChapter: Story = {
  globals: { locale: "en" },
  args: { chapter: "logo" },
  play: async ({ canvasElement }) => {
    const root = canvasElement;
    await ready(root);
    await waitFor(() => expectChapterInView(root, "logo", EN));
    await expectDockAgrees(root, "logo", EN);
    const dialog = await openNode(root, "l-logo", EN.orvCanvas.preview.logo);
    const stage = stageOf(dialog);
    for (let n = 1; n <= 3; n++) {
      await waitFor(() => expect(countOf(dialog)).toBe(`${n} / 3`));
      await waitFor(() => expect(stage.querySelector(".ds-logo")).not.toBeNull());
      expectMarksAreLogos(stage);
      if (n < 3) await userEvent.keyboard("{ArrowRight}");
    }
    await closeToOpener(root, "l-logo");

    const type = await openNode(root, "t-type", EN.orvCanvas.node.type);
    const familyOf = (cssVar: string) => {
      const probe = document.createElement("span");
      probe.style.fontFamily = `var(${cssVar})`;
      type.append(probe);
      const value = getComputedStyle(probe).fontFamily;
      probe.remove();
      return value;
    };
    const typeStage = stageOf(type);
    const display = familyOf("--ds-font-display");
    const bodyFamily = familyOf("--ds-font-body");
    await waitFor(() => expect(countOf(type)).toBe("1 / 2"));
    expect(within(type).getAllByText(EN.orvCanvas.preview.latin).length).toBeGreaterThanOrEqual(1);
    const latinGlyphs = typeStage.querySelector<HTMLElement>(
      "p.font-display[lang='en']",
    ) as HTMLElement;
    expect(getComputedStyle(latinGlyphs).fontFamily).toBe(display);
    expect(display).toContain("Inter");
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(countOf(type)).toBe("2 / 2"));
    expect(within(type).getAllByText(EN.orvCanvas.preview.thai).length).toBeGreaterThanOrEqual(1);
    await waitFor(() =>
      expect(typeStage.querySelector("p.font-display[lang='th']")).not.toBeNull(),
    );
    const thaiGlyphs = typeStage.querySelector<HTMLElement>(
      "p.font-display[lang='th']",
    ) as HTMLElement;
    const thaiBody = typeStage.querySelector<HTMLElement>("p.font-body[lang='th']") as HTMLElement;
    expect(getComputedStyle(thaiGlyphs).fontFamily).toBe(display);
    expect(getComputedStyle(thaiBody).fontFamily).toBe(bodyFamily);
    expect(display).toContain("Anuphan");
    expect(bodyFamily).toContain("Sarabun");
  },
};

/**
 * The colour demo on the brand photograph in the 03 chapter view (ORV-313 rows 2 and 3): the node,
 * its photograph whole, the four rings, the read row and the note, with the whole chapter above the
 * dock. Read in light by `ColourChapter` and in dark here.
 */
async function playColourDemo(root: HTMLElement) {
  await ready(root);
  await waitFor(() => expectChapterInView(root, "colour", EN));
  await imagesLoaded(nodeEl(root, "c-demo"));
  expectColourDemo(root, EN, "en");
  expectDemoPhotoWhole(root, EN);
}

/** The colour chapter in dark: the same demo, the same light rings. */
export const ColourChapterDark: Story = {
  globals: { locale: "en", mode: "dark" },
  args: { chapter: "colour" },
  play: async ({ canvasElement }) => {
    await playColourDemo(canvasElement);
    expectDemoRings(canvasElement);
    expectNodeEdges(canvasElement, ["c-hist", "c-prop", "c-pal", "c-con", "c-demo"]);
  },
};

/** The colour chapter: each palette swatch holds its name and hex on its own colour, in a frame of the Studio's fill tone. */
export const ColourChapter: Story = {
  globals: { locale: "en" },
  args: { chapter: "colour" },
  play: async ({ canvasElement }) => {
    const root = canvasElement;
    await playColourDemo(root);
    expectDemoRings(root);
    expectNodeEdges(root, ["c-hist", "c-prop", "c-pal", "c-con", "c-demo"]);
    await expectDockAgrees(root, "colour", EN);
    const card = nodeEl(root, "c-pal");
    for (const entry of PALETTE) {
      const swatch = card.querySelector<HTMLElement>(`[data-swatch="${entry.id}"]`);
      expect(swatch, entry.id).not.toBeNull();
      const el = swatch as HTMLElement;
      expect(el.style.background.toLowerCase().replace(/\s/g, "")).toContain(
        hexToRgb(entry.hex).replace(/\s/g, ""),
      );
      expect(el.textContent).toContain(copyOf(EN, entry.name));
      expect(el.textContent).toContain(entry.hex);
      expect(
        parseFloat(getComputedStyle(el).borderTopWidth),
        `${entry.id} has no edge of its own`,
      ).toBe(0);
      const box = el.getBoundingClientRect();
      for (const child of el.children) {
        const r = child.getBoundingClientRect();
        expect(r.left, `${entry.id} left`).toBeGreaterThanOrEqual(box.left - 0.5);
        expect(r.right, `${entry.id} right`).toBeLessThanOrEqual(box.right + 0.5);
      }
      const hex = [...el.children].find((c) => c.textContent === entry.hex) as HTMLElement;
      expect(hex.getBoundingClientRect().height, `${entry.id} hex on one line`).toBeLessThan(
        parseFloat(getComputedStyle(hex).lineHeight) * 1.5,
      );
    }
    const dialog = await openNode(root, "c-pal", EN.orvCanvas.preview.palette);
    const stage = stageOf(dialog);
    for (let n = 1; n <= 6; n++) {
      await waitFor(() => expect(countOf(dialog)).toBe(`${n} / 6`));
      await waitFor(() => expect(stage.querySelector("[data-swatch]")).not.toBeNull());
      for (const swatch of stage.querySelectorAll<HTMLElement>("[data-swatch]")) {
        const entry = PALETTE.find((p) => p.id === swatch.dataset.swatch);
        expect(entry, swatch.dataset.swatch).toBeDefined();
        expect(swatch.textContent).toContain(entry?.hex ?? "?");
        expect(swatch.textContent).toContain(copyOf(EN, (entry as (typeof PALETTE)[number]).name));
        expect(swatch.style.background).not.toBe("");
        expect(parseFloat(getComputedStyle(swatch).borderTopWidth)).toBeGreaterThan(0);
        // Row A1: the sheet's swatch edge is `surface.hover` of the swatch's own scope, so it draws.
        expect(getComputedStyle(swatch).borderTopColor, `${entry?.id} edge`).toBe(
          resolvedColor(swatch, "--ds-surface-hover"),
        );
        // Row 27: the preview's name reads as the page's title (display-md) and its hex as a clear
        // second line (the heading-sm size), in the design pixels the art is drawn in.
        const nameEl = within(swatch).getByText(
          copyOf(EN, (entry as (typeof PALETTE)[number]).name),
        );
        const hexEl = within(swatch).getByText(entry?.hex ?? "?");
        expect(getComputedStyle(nameEl).fontSize, `${entry?.id} name`).toBe(
          tokenSize(stage, "--ds-type-display-md-font-size"),
        );
        expect(getComputedStyle(hexEl).fontSize, `${entry?.id} hex`).toBe(
          tokenSize(stage, "--ds-type-heading-sm-font-size"),
        );
      }
      if (n < 6) await userEvent.keyboard("{ArrowRight}");
    }
  },
};

/** A token's font size as the browser resolves it, read through a probe inside `scope`. */
function tokenSize(scope: Element, cssVar: string) {
  const probe = document.createElement("span");
  probe.style.fontSize = `var(${cssVar})`;
  scope.append(probe);
  const size = getComputedStyle(probe).fontSize;
  probe.remove();
  return size;
}

const hexToRgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
};

/** The computed radius of an element that carries only these classes, inside `scope`. */
function radiusOf(scope: Element, className: string) {
  const probe = document.createElement("div");
  probe.className = className;
  scope.append(probe);
  const radius = getComputedStyle(probe).borderTopLeftRadius;
  probe.remove();
  return radius;
}

const cornerOf = (el: Element) => getComputedStyle(el).borderTopLeftRadius;

/**
 * The one phone picture of a piece (design rows 4.1, 4.2 and 4.4): exactly one `img`, `scene-phone`,
 * whole in its tile; the live screen on its display at the record's place, its corner the record's
 * (80 of 611), inside the picture; the pill inside the screen and the clock in the start ear, left of
 * the pill; no image inside the screen. All read back as boxes from the browser.
 */
function expectPhoneScene(piece: HTMLElement, name: string, radii: { round: string }) {
  const record = IMAGES.find((i) => i.id === "scene-phone");
  const device = record?.device;
  if (!record || !device) throw new RangeError("no scene-phone device");
  const images = piece.querySelectorAll<HTMLImageElement>("img");
  expect(images, `${name} holds the one phone picture`).toHaveLength(1);
  const img = images[0] as HTMLImageElement;
  expect(img.src.endsWith("/orv-274/scene-phone.webp"), `${name} picture`).toBe(true);
  const tile = piece.querySelector<HTMLElement>("[data-photo]") as HTMLElement;
  expect(tile.dataset.photo, `${name} tile`).toBe("scene-phone");
  const screenEl = piece.querySelector<HTMLElement>("[data-phone-screen]") as HTMLElement;
  expect(screenEl, `${name} screen`).not.toBeNull();
  expect(
    screenEl.querySelectorAll("img, picture, canvas"),
    `${name} screen holds no image`,
  ).toHaveLength(0);
  const p = img.getBoundingClientRect();
  const s = screenEl.getBoundingClientRect();
  // The screen sits where the record says, as fractions of the picture, and inside the bezel.
  const near = (got: number, want: number, what: string) =>
    expect(Math.abs(got - want), `${name} ${what} (${got} for ${want})`).toBeLessThanOrEqual(0.003);
  near((s.left - p.left) / p.width, device.screen.x / record.width, "screen x");
  near((s.top - p.top) / p.height, device.screen.y / record.height, "screen y");
  near(s.width / p.width, device.screen.w / record.width, "screen width");
  near(s.height / p.height, device.screen.h / record.height, "screen height");
  // The corner is the picture's measured one, in css px of the screen's own box.
  const corner = parseFloat(cornerOf(screenEl));
  near(corner / screenEl.offsetWidth, device.radius / device.screen.w, "screen corner");
  // The picture covers the tile: no violet seam at an edge.
  const t = tile.getBoundingClientRect();
  expect(p.left, `${name} picture covers the start`).toBeLessThanOrEqual(t.left + 0.5);
  expect(p.top, `${name} picture covers the top`).toBeLessThanOrEqual(t.top + 0.5);
  expect(p.right, `${name} picture covers the end`).toBeGreaterThanOrEqual(t.right - 0.5);
  expect(p.bottom, `${name} picture covers the bottom`).toBeGreaterThanOrEqual(t.bottom - 0.5);
  // The pill over the screen, inside it, the clock in the start ear.
  const pill = screenEl.querySelector<HTMLElement>("[data-island]") as HTMLElement;
  const clock = screenEl.querySelector<HTMLElement>("[data-clock]") as HTMLElement;
  expect(pill.textContent, `${name} pill`).toBe("");
  expect(cornerOf(pill), `${name} pill is round`).toBe(radii.round);
  const i = pill.getBoundingClientRect();
  const c = clock.getBoundingClientRect();
  expect(i.left, `${name} pill left`).toBeGreaterThanOrEqual(s.left);
  expect(i.right, `${name} pill right`).toBeLessThanOrEqual(s.right);
  expect(i.top, `${name} pill top`).toBeGreaterThanOrEqual(s.top);
  expect(clock.textContent, `${name} clock`).toBe(CLOCK);
  expect(c.right, `${name} clock is left of the pill`).toBeLessThanOrEqual(i.left + 0.5);
  expect(c.left, `${name} clock inside the screen`).toBeGreaterThanOrEqual(s.left - 0.5);
}

// ---- the phone board (ORV-312 design rows 1 to 5, revision 3)

/**
 * Design row 2: each card's box on the 390 screen in design px, `[x, y, width, height]`. A height is
 * `null` where it follows the card's text lines (the brief, the audience, the feeling): those hold
 * through the line count (`expectPhoneLines`), never through a number measured on one machine. The
 * other four heights come from fixed bodies (scales, a 80 px ground, a 312 px cover), not from text.
 */
const PHONE_CARDS: Readonly<Record<string, readonly [number, number, number, number | null]>> = {
  brief: [16, 150, 130, null],
  audience: [16, 310, 122, null],
  personality: [16, 463, 122, 102],
  feeling: [16, 636, 122, null],
  logo: [162, 223, 86, 98],
  colour: [162, 556, 86, 98],
  guide: [264, 305, 110, 330],
};
/**
 * Design row 2: the centre of each port on the 390 screen, `[x, y]`; a `null` y follows the height
 * of a text card. Keys are `<node>.<port id>`.
 */
const PHONE_PORTS: Readonly<Record<string, readonly [number, number | null]>> = {
  "brief.out": [145, null],
  "audience.out": [137, null],
  "personality.out": [137, 514],
  "feeling.out": [137, null],
  "logo.in": [163, 272],
  "logo.out": [247, 272],
  "colour.in": [163, 605],
  "colour.out": [247, 605],
  "guide.img": [265, 450],
  "guide.pal": [265, 490],
};
/** Design row 2: the six edges by id, `[source, source port, target, target port]`. */
const PHONE_JOINS: Readonly<Record<string, readonly [string, string, string, string]>> = {
  "brief-logo": ["brief", "out", "logo", "in"],
  "audience-logo": ["audience", "out", "logo", "in"],
  "personality-colour": ["personality", "out", "colour", "in"],
  "feeling-colour": ["feeling", "out", "colour", "in"],
  "logo-guide": ["logo", "out", "guide", "img"],
  "colour-guide": ["colour", "out", "guide", "pal"],
};
/**
 * Design row 4: what the design fixes of the intent button, in design px of the 390 screen: its end
 * at 374, its bottom at 804.1 and its height 48. Its start follows its label and is not asserted.
 */
const PHONE_BUTTON = { end: 374, bottom: 804.1, height: 48 } as const;
/** The lines of each text card by language (design row 2, line counts): brief, audience, feeling. */
const PHONE_LINES = { en: [2, 2, 2], th: [2, 1, 1] } as const;
/** The edge rule of design row 2: its reach, its clearance and the 401 samples of its method. */
const EDGE_REACH = 12;
const EDGE_CLEAR = 6;
const EDGE_STEPS = 400;
/** The measure of the 390 screen (design row 5): the display's margins. */
const PHONE_MEASURE = [16, 374] as const;
/** The app bar's end under the status row (design row 1): no edge may reach it. */
const PHONE_BAR_END = 102;

/** The phone placement inside `scope`: piece B where the scope holds several pieces, else the scope. */
const phoneOf = (scope: Element): Element => scope.querySelector('[data-piece="phone"]') ?? scope;

/**
 * The phone's screen and a way to read any box in the screen's own design px (390 wide): the screen
 * is drawn at `k` css px per design px, whatever scale the place puts it under.
 */
function phoneRead(scope: Element) {
  const screen = phoneOf(scope).querySelector<HTMLElement>("[data-phone-screen]");
  if (!screen) throw new RangeError("no phone screen");
  const s = screen.getBoundingClientRect();
  const k = s.width / 390;
  const box = (r: DOMRect | { left: number; top: number; width: number; height: number }) => ({
    x: (r.left - s.left) / k,
    y: (r.top - s.top) / k,
    w: r.width / k,
    h: r.height / k,
  });
  return { screen, s, k, box };
}

/** The text lines of an element, as the strings a person reads on each, top to bottom. */
function lineTexts(el: Element, k: number): string[] {
  const lines = new Map<number, string>();
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? "";
    for (let i = 0; i < text.length; i++) {
      const range = document.createRange();
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getClientRects()[0];
      if (!rect) continue;
      const row = Math.round(rect.top / k);
      lines.set(row, (lines.get(row) ?? "") + text[i]);
    }
  }
  return [...lines.entries()].sort(([a], [b]) => a - b).map(([, text]) => text.trim());
}

/**
 * The phone board screen of rows 1 and 2 in a phone: one app bar with no button, one present board
 * of seven nodes and six edges, the guidebook selected, the view at rest, no landing and no image;
 * each card at its place and width, and its height where a fixed body sets it, each port centre where
 * the design puts it. Returns the card boxes for a later open to match.
 */
function expectPhoneBoard(scope: Element, name: string) {
  const { screen, box } = phoneRead(scope);
  const bars = screen.querySelectorAll("header");
  expect(bars, `${name} app bar`).toHaveLength(1);
  expect(
    (bars[0] as Element).querySelectorAll("button, [role='button']"),
    `${name} app bar holds no button`,
  ).toHaveLength(0);
  expect(
    screen.querySelectorAll('.ds-board[data-variant="present"]'),
    `${name} present board`,
  ).toHaveLength(1);
  const nodes = [...screen.querySelectorAll<HTMLElement>(".react-flow__node")];
  expect(nodes.map((n) => n.dataset.id).sort(), `${name} nodes`).toEqual(
    Object.keys(PHONE_CARDS).sort(),
  );
  expect(
    [...screen.querySelectorAll(".react-flow__edge")].map((e) => e.getAttribute("data-id")).sort(),
    `${name} edges`,
  ).toEqual(Object.keys(PHONE_JOINS).sort());
  const selected = screen.querySelectorAll(".ds-node[data-selected]");
  expect(selected, `${name} one selected node`).toHaveLength(1);
  expect(
    selected[0]?.closest(".react-flow__node")?.getAttribute("data-id"),
    `${name} selected`,
  ).toBe("guide");
  const viewport = screen.querySelector<HTMLElement>(".react-flow__viewport") as HTMLElement;
  expect(getComputedStyle(viewport).transform, `${name} view`).toBe("matrix(1, 0, 0, 1, 0, 0)");
  expect(screen.querySelectorAll("[data-section], h1"), `${name} holds no landing`).toHaveLength(0);
  expect(
    screen.querySelectorAll("img, picture, canvas"),
    `${name} screen holds no image`,
  ).toHaveLength(0);
  const near = (got: number, want: number, what: string) =>
    expect(
      Math.abs(got - want),
      `${name} ${what} is ${got.toFixed(2)}, expected ${want}`,
    ).toBeLessThanOrEqual(0.5);
  const cards: Record<string, number[]> = {};
  for (const node of nodes) {
    const id = node.dataset.id as string;
    const card = node.querySelector(".ds-node") as Element;
    const r = box(card.getBoundingClientRect());
    const [x, y, w, h] = PHONE_CARDS[id] as readonly [number, number, number, number | null];
    near(r.x, x, `${id} x`);
    near(r.y, y, `${id} y`);
    near(r.w, w, `${id} width`);
    if (h !== null) near(r.h, h, `${id} height`);
    cards[id] = [r.x, r.y, r.w, r.h];
  }
  for (const [key, [px, py]] of Object.entries(PHONE_PORTS)) {
    const [id, port] = key.split(".") as [string, string];
    const handle = screen.querySelector(
      `.react-flow__node[data-id="${id}"] .react-flow__handle[data-handleid="${port}"]`,
    ) as Element;
    expect(handle, `${name} port ${key}`).not.toBeNull();
    const r = box(handle.getBoundingClientRect());
    near(r.x + r.w / 2, px, `port ${key} x`);
    if (py !== null) near(r.y + r.h / 2, py, `port ${key} y`);
  }
  // Each edge ends on a port of the phone's own board, under the scale of the place it is in.
  expectEdgesOnPorts(phoneOf(scope), `${name} phone board`, 6);
  return cards;
}

/**
 * The line counts of design row 2 and spec row 8: the brief's text is 2 lines in both languages; the
 * audience's and the feeling's lines are 2 lines in English and 1 in Thai. The Thai brief breaks
 * between its phrases. Counted through the rects of the text, in design px, so a place's scale does
 * not matter and no width is compared with a number from one machine.
 */
function expectPhoneLines(scope: Element, name: string, lang: "en" | "th") {
  const { screen, k } = phoneRead(scope);
  const texts = ["brief", "audience", "feeling"].map(
    (id) => screen.querySelector(`.react-flow__node[data-id="${id}"] .ds-node__body p`) as Element,
  );
  const lines = texts.map((el) => lineTexts(el, k));
  expect(
    lines.map((l) => l.length),
    `${name} lines of the brief, the audience and the feeling: ${JSON.stringify(lines)}`,
  ).toEqual([...PHONE_LINES[lang]]);
  if (lang === "th") {
    expect(lines[0], `${name} the brief breaks between its phrases`).toEqual([
      "ทำให้เจตนา",
      "จับต้องได้",
    ]);
  }
}

/**
 * Row 5 of the slice: one lime button on the phone, in an inert subtree, with the guidebook's own
 * words. The design fixes three edges, in design px of the 390 screen: its end at 374, its bottom at
 * 804.1 and its height 48, each within 0.5. Its start follows its label (the Linux runner draws the
 * English label about 10 px wider than the Mac), so no start and no width is compared. The label
 * sits on one line inside the box, under the guidebook card.
 */
function expectPhoneIntent(scope: Element, name: string, words: Messages) {
  const buttons = phoneOf(scope).querySelectorAll<HTMLElement>('.ds-button[data-variant="intent"]');
  expect(buttons, `${name} intent buttons`).toHaveLength(1);
  const button = buttons[0] as HTMLElement;
  expect(button.closest("[inert]"), `${name} intent is inert`).not.toBeNull();
  expect(button.closest("[data-phone-screen]"), `${name} intent is on the screen`).not.toBeNull();
  expect(button.textContent, `${name} intent label`).toBe(words.business.board.openGuidebook);
  const { box, k } = phoneRead(scope);
  const r = box(button.getBoundingClientRect());
  const near = (got: number, want: number, what: string) =>
    expect(
      Math.abs(got - want),
      `${name} button ${what} is ${got.toFixed(2)}, expected ${want}`,
    ).toBeLessThanOrEqual(0.5);
  near(r.x + r.w, PHONE_BUTTON.end, "end");
  near(r.y + r.h, PHONE_BUTTON.bottom, "bottom");
  near(r.h, PHONE_BUTTON.height, "height");
  const labelRects = [...button.querySelectorAll("*"), button].flatMap((el) =>
    [...el.childNodes]
      .filter((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "")
      .flatMap((n) => {
        const range = document.createRange();
        range.selectNodeContents(n);
        return [...range.getClientRects()];
      }),
  );
  expect(labelRects.length, `${name} button label has a box`).toBeGreaterThan(0);
  expect(
    new Set(labelRects.map((l) => Math.round(l.top / k))).size,
    `${name} button label is on one line`,
  ).toBe(1);
  const inside = box(button.getBoundingClientRect());
  for (const l of labelRects) {
    const b = box(l);
    expect(b.x, `${name} button label starts inside the button`).toBeGreaterThanOrEqual(
      inside.x - 0.5,
    );
    expect(b.x + b.w, `${name} button label ends inside the button`).toBeLessThanOrEqual(
      inside.x + inside.w + 0.5,
    );
  }
  const guide = PHONE_CARDS["guide"] as readonly [number, number, number, number | null];
  expect(r.y, `${name} button is under the guidebook card`).toBeGreaterThanOrEqual(
    guide[1] + (guide[3] as number),
  );
}

/** A box in design px, edges named as a DOMRect's. */
interface Edges {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Row 3 of the slice, the edge rule of design row 2, by its method: for each `path.ds-edge__path` of
 * piece B's phone, 401 samples with `getPointAtLength` every 1/400 of its length, through
 * `getScreenCTM`, into design px of the 390 screen. Counted per edge: 0 samples outside the display
 * or the 16 to 374 measure; 0 under a card, a title glyph, a shown port pill, the app bar, the badge
 * or the button, those of the edge's own source and target included, except within `EDGE_REACH` of the
 * centre of its own two ports; the target port at or beyond the source port in x and no step back in
 * x; and `EDGE_CLEAR` or more from the card, glyphs, handles and shown pills of each node it does
 * not join. It reads what is drawn, never a number measured on one machine.
 */
function expectEdgeRule(scope: Element, name: string) {
  const { screen, s, k } = phoneRead(scope);
  const display = { w: 390, h: s.height / k };
  const edges = (r: DOMRect): Edges => ({
    left: (r.left - s.left) / k,
    right: (r.right - s.left) / k,
    top: (r.top - s.top) / k,
    bottom: (r.bottom - s.top) / k,
  });
  const centre = (el: Element) => {
    const r = edges(el.getBoundingClientRect());
    return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
  };
  const inside = (p: { x: number; y: number }, r: Edges) =>
    p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;
  const gap = (p: { x: number; y: number }, r: Edges) =>
    Math.hypot(Math.max(r.left - p.x, 0, p.x - r.right), Math.max(r.top - p.y, 0, p.y - r.bottom));
  const nodes = new Map<
    string,
    { card: Edges; glyphs: Edges[]; handles: Edges[]; pills: Edges[]; el: Element }
  >();
  for (const el of screen.querySelectorAll(".react-flow__node")) {
    const id = el.getAttribute("data-id") as string;
    const label = el.querySelector(".ds-node__label") as Element;
    const labelEnd = label.getBoundingClientRect().right;
    const title = el.querySelector(".ds-node__title") as Element;
    const range = document.createRange();
    range.selectNodeContents(title);
    const glyphs = [...range.getClientRects()]
      .filter((r) => r.width > 0)
      .map((r) =>
        edges(new DOMRect(r.left, r.top, Math.min(r.right, labelEnd) - r.left, r.height)),
      );
    const pills = [...el.querySelectorAll<HTMLElement>(".ds-port__label")]
      .filter(
        (p) => getComputedStyle(p).visibility === "visible" && p.getBoundingClientRect().width > 0,
      )
      .map((p) => edges(p.getBoundingClientRect()));
    nodes.set(id, {
      el,
      card: edges((el.querySelector(".ds-node") as Element).getBoundingClientRect()),
      glyphs,
      handles: [...el.querySelectorAll(".react-flow__handle")].map((h) =>
        edges(h.getBoundingClientRect()),
      ),
      pills,
    });
  }
  // The bar, the badge and the button: parts of the screen that are not a node's.
  const statics: Edges[] = [
    { left: -Infinity, right: Infinity, top: -Infinity, bottom: PHONE_BAR_END },
    ...[...screen.querySelectorAll(".ds-board__mode, .ds-button")]
      .filter((e) => e.getBoundingClientRect().width > 0)
      .map((e) => edges(e.getBoundingClientRect())),
  ];
  const paths = [...screen.querySelectorAll<SVGPathElement>("path.ds-edge__path")];
  expect(
    paths.map((p) => p.closest(".react-flow__edge")?.getAttribute("data-id")).sort(),
    `${name} edges`,
  ).toEqual(Object.keys(PHONE_JOINS).sort());
  for (const path of paths) {
    const id = path.closest(".react-flow__edge")?.getAttribute("data-id") as string;
    const [source, out, target, into] = PHONE_JOINS[id] as readonly [
      string,
      string,
      string,
      string,
    ];
    const port = (node: string, handle: string) =>
      centre(
        (nodes.get(node) as { el: Element }).el.querySelector(
          `.react-flow__handle[data-handleid="${handle}"]`,
        ) as Element,
      );
    const from = port(source, out);
    const to = port(target, into);
    const count = {
      outsideDisplay: 0,
      outsideMeasure: 0,
      underCard: 0,
      underGlyph: 0,
      underPill: 0,
      underBarBadgeButton: 0,
      stepsBack: 0,
    };
    let nearest = Infinity;
    let before: { x: number; y: number } | undefined;
    const toScreen = path.getScreenCTM() as DOMMatrix;
    const length = path.getTotalLength();
    for (let i = 0; i <= EDGE_STEPS; i++) {
      const local = path.getPointAtLength((length * i) / EDGE_STEPS);
      const page = new DOMPoint(local.x, local.y).matrixTransform(toScreen);
      const p = { x: (page.x - s.left) / k, y: (page.y - s.top) / k };
      if (p.x < 0 || p.x > display.w || p.y < 0 || p.y > display.h) count.outsideDisplay++;
      if (p.x < PHONE_MEASURE[0] || p.x > PHONE_MEASURE[1]) count.outsideMeasure++;
      if (before && p.x < before.x - 0.05) count.stepsBack++;
      before = p;
      const near =
        Math.hypot(p.x - from.x, p.y - from.y) <= EDGE_REACH ||
        Math.hypot(p.x - to.x, p.y - to.y) <= EDGE_REACH;
      for (const [node, parts] of nodes) {
        if (!near) {
          if (inside(p, parts.card)) count.underCard++;
          if (parts.glyphs.some((g) => inside(p, g))) count.underGlyph++;
          if (parts.pills.some((g) => inside(p, g))) count.underPill++;
        }
        if (node === source || node === target) continue;
        for (const r of [parts.card, ...parts.glyphs, ...parts.handles, ...parts.pills]) {
          nearest = Math.min(nearest, gap(p, r));
        }
      }
      if (!near && statics.some((r) => inside(p, r))) count.underBarBadgeButton++;
    }
    for (const [what, n] of Object.entries(count)) {
      expect(n, `${name} edge ${id}: ${what} samples of ${EDGE_STEPS + 1}`).toBe(0);
    }
    expect(
      to.x,
      `${name} edge ${id} runs forward: target x ${to.x.toFixed(1)}`,
    ).toBeGreaterThanOrEqual(from.x);
    expect(
      nearest,
      `${name} edge ${id} passes ${nearest.toFixed(1)} design px from a node it does not join`,
    ).toBeGreaterThanOrEqual(EDGE_CLEAR);
  }
}

/**
 * Row 8 of the slice, Thai: every label of the phone in Thai, the line counts of the three text
 * cards, and no mark cut on the brief's text, the audience's and the feeling's lines, the guidebook's
 * title, the badge or the button. `tile` reads the phone as the In use node draws it, about 90 css px
 * wide: the board's "View only" badge has no box there (the recipe hides it in a board that holds a
 * centred dock, and the canvas's own holds one), and the glyph helper reads a corner radius in css px
 * under no scale, so it is read on the large places.
 */
function expectPhoneThai(scope: Element, name: string, tile = false) {
  const { screen } = phoneRead(scope);
  const board = TH.oriviloLanding.board;
  const shown = screen.getBoundingClientRect();
  // What a person reads on the display: text with a box that starts above the display's bottom (the
  // library's attribution sits below it, its keyboard help has no box).
  const leaves = [...screen.querySelectorAll("*:not(style)")]
    .filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.top < shown.bottom;
    })
    .filter((e) => e.children.length === 0 && (e.textContent ?? "").trim() !== "")
    .map((e) => (e.textContent ?? "").trim());
  for (const text of [
    board.brief,
    board.briefText,
    TH.orvCanvas.node.audience,
    TH.orvCanvas.audience.founder,
    TH.orvCanvas.node.personality,
    TH.orvCanvas.node.feeling,
    TH.orvCanvas.sheet.answer.feeling,
    board.logo,
    board.colour,
    board.guidebook,
    board.image,
    board.palette,
    ...(tile ? [] : [TH.board.readOnly]),
    TH.business.board.openGuidebook,
  ]) {
    expect(leaves, `${name} shows "${text}"`).toContain(text);
  }
  // Revision 3 took the brief's meta line and the guidebook card's title off the screen.
  for (const text of [board.briefMeta, board.guideTitle]) {
    expect(leaves, `${name} no longer shows "${text}"`).not.toContain(text);
  }
  const latin = leaves.filter((t) => /[A-Za-z]/.test(t) && t !== BRAND_NAME);
  expect(latin, `${name} shows no English label`).toEqual([]);
  expectPhoneLines(scope, name, "th");
  const text = (id: string) =>
    screen.querySelector(`.react-flow__node[data-id="${id}"] .ds-node__body p`) as Element;
  const title = screen.querySelector(
    '.react-flow__node[data-id="guide"] .ds-node__title',
  ) as Element;
  const mode = screen.querySelector(".ds-board__mode") as Element;
  const button = screen.querySelector('.ds-button[data-variant="intent"]') as Element;
  if (tile) {
    expect(mode.getBoundingClientRect().width, `${name} badge has no box`).toBe(0);
    return;
  }
  for (const el of [text("brief"), text("audience"), text("feeling"), title, mode, button]) {
    expectNoGlyphClip(el, screen);
  }
}

/**
 * Piece C (rows 3.1 and 4.4): one `[data-app-icon]` whose width is 0.15 to 0.17 of the screen's, 19
 * skeleton slots, the mark's ring and dot inside the icon's box, no intent button, and a screen that
 * reads "9:41" and the brand name only. The icon and the slots are `rounded-container`.
 */
function expectHomeScreen(icon: HTMLElement, radii: { round: string; container: string }) {
  const apps = icon.querySelectorAll<HTMLElement>("[data-app-icon]");
  expect(apps, "one app icon").toHaveLength(1);
  const app = (apps[0] as HTMLElement).getBoundingClientRect();
  const screenEl = icon.querySelector<HTMLElement>("[data-home-screen]") as HTMLElement;
  const screen = screenEl.getBoundingClientRect();
  expect(app.width / screen.width, "the icon over the screen").toBeGreaterThanOrEqual(0.15);
  expect(app.width / screen.width, "the icon over the screen").toBeLessThanOrEqual(0.17);
  expect(
    screenEl.querySelectorAll('.ds-skeleton[data-shape="block"]'),
    "the other slots",
  ).toHaveLength(19);
  expect(
    screenEl.querySelectorAll(".ds-skeleton-group, [aria-busy]"),
    "art, not a loading page",
  ).toHaveLength(0);
  const own = apps[0] as HTMLElement;
  for (const part of ["ring", "dot"]) {
    const r = own.querySelector(`.ds-logo__${part}`)?.getBoundingClientRect();
    expect(r, `the mark's ${part}`).toBeDefined();
    expect(r?.left, `${part} left`).toBeGreaterThanOrEqual(app.left - 0.5);
    expect(r?.right, `${part} right`).toBeLessThanOrEqual(app.right + 0.5);
    expect(r?.top, `${part} top`).toBeGreaterThanOrEqual(app.top - 0.5);
    expect(r?.bottom, `${part} bottom`).toBeLessThanOrEqual(app.bottom + 0.5);
  }
  expectPhoneScene(icon, "the home screen", radii);
  expect(icon.querySelectorAll('[data-variant="intent"]'), "no intent button").toHaveLength(0);
  const phoneScreen = icon.querySelector<HTMLElement>("[data-phone-screen]") as HTMLElement;
  const words = [...phoneScreen.querySelectorAll("*")]
    .filter((e) => e.children.length === 0 && (e.textContent ?? "").trim() !== "")
    .map((e) => e.textContent)
    .sort();
  expect(words, "the screen's words").toEqual([BRAND_NAME, CLOCK].sort());
  expect(cornerOf(own), "the icon").toBe(radii.container);
  for (const slot of screenEl.querySelectorAll(".ds-skeleton")) {
    expect(cornerOf(slot.parentElement as Element), "a slot").toBe(radii.container);
  }
}

/**
 * The digital pieces of the In use board (spec ORV-309 row 11, C5, C11), read in `board`: the app in
 * a browser with ORIVILO's live board, the node board on a phone, the app icon on a home screen and the
 * link share card. Exactly one intent button, in the phone, in an inert subtree.
 */
async function expectDigitalPieces(board: Element, words: Messages) {
  const round = radiusOf(board, "rounded-round");
  const container = radiusOf(board, "rounded-container");
  expect(round, "round and container are two radii").not.toBe(container);
  const piece = (id: string) => {
    const el = board.querySelector<HTMLElement>(`[data-piece="${id}"]`);
    if (!el) throw new RangeError(`no piece ${id}`);
    return el;
  };
  const intents = (el: Element) => el.querySelectorAll('.ds-button[data-variant="intent"]');
  const use = words.orvCanvas.use;

  // A: the app in a browser window. C11: a nested board fits only in view, so scroll it there.
  const windowPiece = piece("window");
  windowPiece.scrollIntoView({ block: "nearest" });
  await fontsReady();
  const browser = windowPiece.querySelector<HTMLElement>("[data-browser]");
  expect(browser, "the browser").not.toBeNull();
  const chrome = browser as HTMLElement;
  expect(cornerOf(chrome), "the browser is rounded-container").toBe(container);
  expect(chrome.textContent).toContain(ADDRESS);
  expect(chrome.textContent).toContain(BRAND_NAME);
  expect(chrome.textContent, "its navigation").toContain(words.orvCanvas.sheet.view.board);
  expect(chrome.textContent, "its navigation").toContain(words.orvCanvas.sheet.view.guidebook);
  await waitFor(() => expectAppBoardFitted(chrome, "the window"));
  expect(chrome.querySelectorAll(".ds-node[data-selected]"), "one selected node").toHaveLength(1);
  expect(chrome.querySelector(".ds-node-toolbar"), "its node toolbar").not.toBeNull();
  expect(intents(windowPiece), "the window holds no intent button").toHaveLength(0);
  expect(inertAndHidden(windowPiece.querySelector("[data-live-frame]") as Element)).toBe(true);

  // B: the board on a phone (ORV-312 rows 1, 2, 5 and 11).
  const phone = piece("phone");
  const live = phone.querySelector<HTMLElement>("[data-live-frame]") as HTMLElement;
  expect(inertAndHidden(live)).toBe(true);
  expectPhoneScene(phone, "the phone", { round });
  expect(live.closest("[data-phone-screen]"), "the board is on the phone's screen").not.toBeNull();
  await waitFor(() => expectPhoneBoard(phone, "the phone"));
  expectPhoneIntent(phone, "the phone", words);
  expectPhoneLines(phone, "the phone", words === TH ? "th" : "en");
  expect(intents(phone), "the phone holds the one intent button").toHaveLength(1);
  expect(intents(phone)[0]?.closest("[inert]")).not.toBeNull();

  // C: the app icon on a phone's home screen at true scale (row 3.1).
  expectHomeScreen(piece("icon"), { round, container });

  // E: the link share card: the 1.91 : 1 image over the share tagline and the address.
  const share = piece("share");
  const image = share.querySelector<HTMLElement>("[data-share-image]") as HTMLElement;
  const img = image.getBoundingClientRect();
  expect(img.width / img.height, "the share image is 1.91 : 1").toBeCloseTo(600 / 315, 1);
  expect(image.querySelector('[data-kind="horizontal"]'), "the horizontal logo").not.toBeNull();
  const giant = image.querySelector('[data-kind="mark"]') as Element;
  expect(giant, "the giant mark").not.toBeNull();
  const mark = giant.getBoundingClientRect();
  expect(mark.bottom, "the ring runs off the bottom").toBeGreaterThan(img.bottom);
  expect(mark.right, "and stays inside the end").toBeLessThanOrEqual(img.right + 0.5);
  const card = image.parentElement as HTMLElement;
  expect(cornerOf(card), "the card is rounded-container").toBe(container);
  expect(within(card).getByText(use.shareTagline), "the share tagline is the title").toBeDefined();
  expect(within(card).getByText(ADDRESS), "the address").toBeDefined();
  expect(card.getBoundingClientRect().bottom).toBeGreaterThan(img.bottom);
  expect(intents(share), "the share card holds no intent button").toHaveLength(0);
  // Nothing in the digital pieces is a picture of a page or an app: the window and the share card
  // hold no image, and each phone holds its one picture and none on its screen.
  for (const id of ["window", "share"]) {
    expect(piece(id).querySelectorAll("img, picture, canvas"), `${id} holds no image`).toHaveLength(
      0,
    );
  }
  for (const id of ["phone", "icon"]) {
    expect(
      piece(id).querySelectorAll("img, picture, canvas"),
      `${id} holds one image`,
    ).toHaveLength(1);
  }
}

/** The brand in use chapter: seven pieces, the scenes' faces read back, the live screens and their parts. */
export const InUseChapter: Story = {
  globals: { locale: "en" },
  args: { chapter: "inUse" },
  play: async ({ canvasElement }) =>
    atWindow(1440, 900, async () => {
      const root = canvasElement;
      await ready(root);
      await imagesLoaded(nodeEl(root, "u-board"));
      await waitFor(() => expectChapterInView(root, "inUse", EN));
      await expectDockAgrees(root, "inUse", EN);
      const board = nodeEl(root, "u-board");
      expect(
        [...board.querySelectorAll<HTMLElement>("[data-piece]")].map((p) => p.dataset.piece),
      ).toEqual(["window", "phone", "icon", "hero", "share", "card", "sign"]);
      expectQuadsRead(board);
      expect(expectSceneLockups(board), "both scenes on the board").toBe(2);
      expectMarksAreLogos(board);
      // One label per board (honest-1): the node's meta line says Mockups once, the art says nothing.
      expect(
        within(board).getAllByText(copyOf(EN, "use.badge")),
        "the Mockups label on the node",
      ).toHaveLength(1);
      expect(
        board.querySelector("[data-art-frame]")?.textContent ?? "",
        "the art carries no caption",
      ).not.toMatch(/Mockup/);
      const hero = board.querySelector('[data-photo="brand-hero"]') as HTMLElement;
      expect(hero.children.length, "nothing but the image over the hero").toBe(
        hero.querySelectorAll(":scope > img").length,
      );
      // Every image on the board is a photograph or a scene's lockup (canvas-image-1, row 13).
      for (const img of board.querySelectorAll("img")) {
        expect(
          img.closest("[data-photo]") !== null,
          `${img.getAttribute("src")} sits in a photograph tile`,
        ).toBe(true);
      }
      await expectDigitalPieces(board, EN);
      const intents = board.querySelectorAll('.ds-button[data-variant="intent"]');
      expect(intents, "one intent button on the board").toHaveLength(1);
      expect(intents[0]?.closest("[inert]")).not.toBeNull();
    }),
};

/**
 * ORV-308 rows 1 and 3: the face of each scene in `scope` holds the lockup as an image of the generated
 * file, at the size and tone of the record, and no inline svg (real Chrome draws a stroked inline svg
 * wrongly under the face's perspective matrix). Returns how many scene faces it read.
 */
function expectSceneLockups(scope: Element): number {
  let read = 0;
  for (const piece of PIECES) {
    if (piece.content.kind !== "scene") continue;
    const content = piece.content;
    const tile = scope.querySelector<HTMLElement>(`[data-photo="${content.image}"]`);
    if (!tile) continue;
    const face = tile.querySelector<HTMLElement>("[data-face]");
    if (!face) throw new RangeError(`${piece.id} has no face`);
    expect(face.querySelectorAll("svg"), `${piece.id} face holds no inline svg`).toHaveLength(0);
    const images = face.querySelectorAll<HTMLImageElement>("img");
    expect(images, `${piece.id} face holds the lockup image`).toHaveLength(1);
    const img = images[0] as HTMLImageElement;
    expect(new URL(img.src).pathname, `${piece.id} lockup file`).toBe(content.lockup.file);
    expect(img.getAttribute("alt"), `${piece.id} lockup is decorative`).toBe("");
    const width = content.lockup.width * content.face.w;
    const style = getComputedStyle(img);
    expect(parseFloat(style.width), `${piece.id} lockup width`).toBeCloseTo(width, 1);
    expect(parseFloat(style.height), `${piece.id} lockup height`).toBeCloseTo(
      (width * 150) / 663,
      1,
    );
    read++;
  }
  return read;
}

/** Each scene's four markers lie within 1 px of the measured corners through the cover crop. */
function expectQuadsRead(scope: Element) {
  for (const piece of PIECES) {
    if (piece.content.kind !== "scene") continue;
    const tile = scope.querySelector<HTMLElement>(`[data-photo="${piece.content.image}"]`);
    if (!tile) continue;
    const record = IMAGES.find((i) => i.id === (piece.content as { image: ImageId }).image);
    if (!record?.quad) throw new RangeError(`no quad for ${piece.id}`);
    // The size the tile was drawn at: a one tile page draws at whole design px, not piece.box.
    const drawn = getComputedStyle(tile);
    const size = { w: parseFloat(drawn.width), h: parseFloat(drawn.height) };
    const corners = quadInTile(record.quad, size, { w: record.width, h: record.height });
    const rect = tile.getBoundingClientRect();
    const scale = rect.width / size.w;
    const markers = tile.querySelectorAll<HTMLElement>("[data-quad-marker]");
    expect(markers, `${piece.id} markers`).toHaveLength(4);
    markers.forEach((marker, i) => {
      const r = marker.getBoundingClientRect();
      const [cx, cy] = at(corners, Number(marker.dataset.quadMarker) || i);
      expect(r.left - rect.left, `${piece.id} marker ${i} x`).toBeCloseTo(cx * scale, 0);
      expect(r.top - rect.top, `${piece.id} marker ${i} y`).toBeCloseTo(cy * scale, 0);
    });
  }
}

/**
 * The final book (ORV-323 row 3): the node names carry these page counts and each node opens the
 * preview at these pages, 51, 12, 9 and 17 and 1, 14, 26 and 35, read from the records
 * (the unit test of the book's structure holds the numbers).
 */
const BOOK_NODES = [
  { id: "bb-cover", count: BOOK_LAST, opens: 1 },
  { id: "bb-logo", count: countOfPart("logo"), opens: firstPageOf("logo") },
  { id: "bb-colour", count: countOfPart("colour"), opens: firstPageOf("colour") },
  { id: "bb-use", count: countOfPart("use"), opens: firstPageOf("use") },
] as const;

/**
 * The brandbook chapter: four parts of one size, each showing its first page, each node named with
 * its page count and opening the preview at its first page. The whole book pages through in
 * the `PreviewBrandbook` stories, which page the same pages with the same checks.
 */
async function playBrandbookChapter(root: HTMLElement, words: Messages) {
  await ready(root);
  await waitFor(() => expectChapterInView(root, "brandbook", words));
  await expectDockAgrees(root, "brandbook", words);
  const parts = BOOK_NODES.map((node) => nodeEl(root, node.id));
  const sizes = new Set(parts.map((p) => `${p.offsetWidth}x${p.offsetHeight}`));
  expect(sizes.size, "one size").toBe(1);
  const first = [1, firstPageOf("logo"), firstPageOf("colour"), firstPageOf("use")];
  parts.forEach((part, i) => {
    expect(
      part.querySelector(`[data-book-page="${at(first, i)}"]`),
      `first page of part ${i}`,
    ).not.toBeNull();
  });
  // Each node's name carries its page count, and each opens the preview at its first page.
  for (const node of BOOK_NODES) {
    const title = copyOf(
      words,
      at(
        NODES.filter((n) => n.id === node.id),
        0,
      ).title,
    );
    expect(nodeEl(root, node.id).getAttribute("aria-label"), `${node.id} name`).toBe(
      words.graph.nodeOpenLabel.replace("{title}", title).replace("{count}", String(node.count)),
    );
    expect(first, `${node.id} first page`).toContain(node.opens);
  }
  expectNodeEdges(root, ["bb-cover", "bb-logo", "bb-colour", "bb-use"]);
  for (const node of BOOK_NODES) {
    const dialog = await openNode(root, node.id, words.orvCanvas.preview.book);
    expect(countOf(dialog), `${node.id} opens at its first page`).toBe(
      `${node.opens} / ${BOOK_LAST}`,
    );
    await closeToOpener(root, node.id);
  }
}

export const BrandbookChapter: Story = {
  globals: { locale: "en" },
  args: { chapter: "brandbook" },
  play: ({ canvasElement }) => playBrandbookChapter(canvasElement, EN),
};

/** The brandbook chapter in Thai (ORV-323 row 3): the same checks under the Thai catalog. */
export const BrandbookChapterThai: Story = {
  globals: { locale: "th" },
  args: { chapter: "brandbook" },
  play: ({ canvasElement }) => playBrandbookChapter(canvasElement, TH),
};

/**
 * The Studio's own chapter nodes keep an edge where a swatch or a chip needs one (design 13.3, rows N1
 * and N2): the Studio's `surface.sunken` in the mode the toolbar sets, read from the node itself, since
 * a node follows the toolbar. No hairline in a swatch's own mode draws an outline round a dark swatch.
 */
function expectNodeEdges(root: HTMLElement, ids: readonly string[]) {
  const colour = (el: Element) => getComputedStyle(el);
  const ground = (el: Element): string => {
    for (let e: Element | null = el; e; e = e.parentElement) {
      const bg = getComputedStyle(e).backgroundColor;
      if (bg !== TRANSPARENT) return bg;
    }
    return TRANSPARENT;
  };
  const edged = (node: HTMLElement, selector: string, what: string) => {
    const sunken = resolvedColor(node, "--ds-surface-sunken");
    const els = [...node.querySelectorAll<HTMLElement>(selector)];
    expect(els.length, `${what} exist`).toBeGreaterThan(0);
    for (const el of els) {
      expect(colour(el).borderTopColor, `${what} edge`).toBe(sunken);
      expect(parseFloat(colour(el).borderTopWidth), `${what} edge width`).toBeGreaterThan(0);
    }
  };
  for (const id of ids) {
    const node = nodeEl(root, id);
    const sunken = resolvedColor(node, "--ds-surface-sunken");
    switch (id) {
      case "bb-cover":
      case "bb-logo":
      case "bb-colour":
      case "bb-use": {
        const edges = [...node.querySelectorAll<HTMLElement>("div.h-1\\.5.rounded-t-media")];
        expect(edges, `${id} two page edges`).toHaveLength(2);
        for (const edge of edges) {
          expect(colour(edge).backgroundColor, `${id} edge fill`).toBe(sunken);
          expect(colour(edge).backgroundColor, `${id} edge differs from the node`).not.toBe(
            ground(node.querySelector(".ds-node__media") as Element),
          );
          expect(parseFloat(colour(edge).borderTopWidth), `${id} edge has no border`).toBe(0);
        }
        break;
      }
      case "b-avoid": {
        const chips = [...node.querySelectorAll<HTMLElement>("li.rounded-check")];
        expect(chips, `${id} six chips`).toHaveLength(6);
        for (const chip of chips) {
          expect(parseFloat(colour(chip).borderTopWidth), `${id} chip border`).toBe(0);
          expect(colour(chip).backgroundColor, `${id} chip fill`).toBe(sunken);
        }
        break;
      }
      case "c-hist":
        edged(node, "li > span[aria-hidden='true'] > span", `${id} swatches`);
        break;
      case "c-prop":
        edged(node, "[role='img'] > span", `${id} segments`);
        break;
      case "c-con":
        edged(node, "li > span[aria-hidden='true']", `${id} contrast samples`);
        break;
      case "c-demo":
        edged(node, "[data-demo-point] > span[aria-hidden='true']", `${id} samples`);
        break;
      case "c-pal": {
        const strip = node.querySelector<HTMLElement>(".ds-node__media") as HTMLElement;
        expect(colour(strip).backgroundColor, `${id} strip frame`).toBe(sunken);
        expect(colour(strip).paddingTop, `${id} strip frame width`).toBe("1px");
        const swatches = [...strip.querySelectorAll<HTMLElement>("[data-swatch]")];
        expect(swatches, `${id} five swatches`).toHaveLength(PALETTE.length);
        for (const swatch of swatches)
          expect(parseFloat(colour(swatch).borderTopWidth), `${id} swatch border`).toBe(0);
        break;
      }
    }
  }
}

const ALL_SIDES: readonly Side[] = ["top", "right", "bottom", "left"];

/**
 * A page on the stage shows its bounds (ORV-290 row 28, C4, R28-1, R28-2, R28-3): a 1 px line of
 * `border.control-hover` (the light hairline since ORV-322 comment 10939) that follows the shape of
 * the page. A square sheet keeps one line over the frame's edge. A page of rounded tiles (a board, or
 * one tile) has the frame line off and one untransformed line box per tile laid over the frame, so
 * the browser draws the border on whole device px, the same px as the frame's clip, at every
 * position and device scale; the box carries the tile's radius times the art's scale and a 1 px
 * ring of the stage's fill outside the line. `ink` names the sides
 * read from a screenshot: one line of that colour, 1 px wide, on each. The read runs at the Vitest
 * window, outside `atWindow`, because a pixel read inside it deadlocks on the screenshot lock.
 */
async function expectPaperBounds(
  stage: HTMLElement,
  { ink = [], tiles: roundedTiles = false }: { ink?: readonly Side[]; tiles?: boolean } = {},
) {
  const frame = stage.querySelector<HTMLElement>("[data-art-frame]") as HTMLElement;
  const colour = resolvedColor(frame, "--ds-border-control-hover");
  const frameLine = getComputedStyle(frame, "::after");
  const tiles = Array.from(
    frame.querySelectorAll<HTMLElement>(
      ":scope > * > .rounded-media, :scope > * > [data-board-art] > [data-piece] > .rounded-media",
    ),
  );
  if (!roundedTiles) {
    expect(frameLine.content, "the bounds line exists").not.toBe("none");
    expect(frameLine.position).toBe("absolute");
    expect(frameLine.borderTopWidth).toBe("1px");
    expect(frameLine.borderTopColor).toBe(colour);
    expect(frameLine.pointerEvents).toBe("none");
  } else {
    expect(tiles.length, "the page's tiles are found").toBeGreaterThan(0);
    expect(frameLine.content, "a page of tiles has no frame line").toBe("none");
    const boxes = Array.from(frame.querySelectorAll<HTMLElement>(":scope > [data-page-lines] > *"));
    expect(boxes, "one line box per tile").toHaveLength(tiles.length);
    expect(
      getComputedStyle(frame.querySelector("[data-page-lines]") as HTMLElement).pointerEvents,
      "the line layer takes no pointer",
    ).toBe("none");
    const scale =
      frame.getBoundingClientRect().width / (frame.firstElementChild as HTMLElement).offsetWidth;
    const matte = resolvedColor(frame, "--ds-surface-sunken");
    tiles.forEach((tile, i) => {
      const box = boxes[i] as HTMLElement;
      const own = getComputedStyle(tile);
      expect(getComputedStyle(tile, "::after").content, "the tile draws no line of its own").toBe(
        "none",
      );
      const t = tile.getBoundingClientRect();
      const r = box.getBoundingClientRect();
      for (const edge of ["left", "top", "right", "bottom"] as const) {
        // Layout lays boxes on 1/64 px, so the two boxes differ by a hair, never by a device px.
        expect(
          Math.abs(r[edge] - t[edge]),
          `line box ${i} lies on the tile's ${edge} edge`,
        ).toBeLessThanOrEqual(0.02);
      }
      const line = getComputedStyle(box);
      expect(
        Math.abs(r.width - parseFloat(line.width)),
        `line box ${i} is untransformed in width`,
      ).toBeLessThanOrEqual(0.01);
      expect(
        Math.abs(r.height - parseFloat(line.height)),
        `line box ${i} is untransformed in height`,
      ).toBeLessThanOrEqual(0.01);
      expect(
        [line.borderTopWidth, line.borderRightWidth, line.borderBottomWidth, line.borderLeftWidth],
        `line box ${i} border widths`,
      ).toEqual(["1px", "1px", "1px", "1px"]);
      expect(
        [line.borderTopStyle, line.borderRightStyle, line.borderBottomStyle, line.borderLeftStyle],
        `line box ${i} border styles`,
      ).toEqual(["solid", "solid", "solid", "solid"]);
      expect(
        [line.borderTopColor, line.borderRightColor, line.borderBottomColor, line.borderLeftColor],
        `line box ${i} is the light hairline of the page bounds`,
      ).toEqual([colour, colour, colour, colour]);
      expect(line.boxShadow, `line box ${i} rings the line in the stage's fill`).toBe(
        `${matte} 0px 0px 0px 1px`,
      );
      const radii = [
        line.borderTopLeftRadius,
        line.borderTopRightRadius,
        line.borderBottomRightRadius,
        line.borderBottomLeftRadius,
      ];
      const tileRadii = [
        own.borderTopLeftRadius,
        own.borderTopRightRadius,
        own.borderBottomRightRadius,
        own.borderBottomLeftRadius,
      ];
      radii.forEach((radius, k) => {
        expect(
          Math.abs(parseFloat(radius) - parseFloat(tileRadii[k] as string) * scale),
          `line box ${i} corner ${k} is the tile's radius times the scale`,
        ).toBeLessThanOrEqual(0.01);
      });
      if (tiles.length === 1) {
        // One tile page: whole design px, or Chrome lays the tile off its box inside the scale.
        expect(Number.isInteger(parseFloat(own.width)), `tile width ${own.width} is whole`).toBe(
          true,
        );
        expect(Number.isInteger(parseFloat(own.height)), `tile height ${own.height} is whole`).toBe(
          true,
        );
      }
    });
  }
  if (ink.length > 0 && inVitest) {
    await expectEdgeColour(frame, ink, colour, 1);
  }
}

/** The box of `el` inside `page`, in the page's own 1280 x 800 design px. */
function designBox(el: Element, page: Element) {
  const p = page.getBoundingClientRect();
  const k = p.width / 1280;
  const r = el.getBoundingClientRect();
  return { x: (r.left - p.left) / k, y: (r.top - p.top) / k, w: r.width / k, h: r.height / k };
}

/** A token's colour in a mode of the brand profile `orivilo`, as the browser computes it (a probe in its own boundary). */
function paintRgb(token: string, mode: "light" | "dark"): string {
  const probe = document.createElement("div");
  probe.setAttribute("data-mode", mode);
  probe.setAttribute("data-design-profile", "orivilo");
  probe.style.background = `var(--ds-${token.replaceAll(".", "-")})`;
  document.body.append(probe);
  const value = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return value;
}
/** A hex such as the palette's as the browser writes it, `rgb(r, g, b)`. */
function hexRgb(hex: string): string {
  const n = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `rgb(${n(1)}, ${n(3)}, ${n(5)})`;
}

// ---- the book's lines and grounds draw (ORV-323 design 13: sign-off F1 to F7 of PR 268)

const TRANSPARENT = "rgba(0, 0, 0, 0)";
const SIDES = ["Top", "Right", "Bottom", "Left"] as const;

/**
 * The sweep (design 13.4): outside a live frame no element has a border wider than 0 in transparent,
 * and no SVG shape has a stroke wider than 0 in transparent. A line the page draws with a token that
 * resolves to nothing under the brand profile is the defect; a live frame keeps the Studio's look.
 */
function expectNoInvisibleLine(page: HTMLElement, label: string) {
  const bad: string[] = [];
  // A live frame's subtree is skipped whole, so its many elements cost nothing.
  const walker = document.createTreeWalker(page, NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node) =>
      (node as Element).hasAttribute("data-live-frame")
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node as Element;
    const cs = getComputedStyle(el);
    for (const side of SIDES) {
      if (parseFloat(cs[`border${side}Width`]) > 0 && cs[`border${side}Color`] === TRANSPARENT)
        bad.push(`${el.tagName.toLowerCase()} border-${side.toLowerCase()}`);
    }
    if (
      el instanceof SVGGeometryElement &&
      parseFloat(cs.strokeWidth) > 0 &&
      cs.stroke === TRANSPARENT
    )
      bad.push(`${el.tagName.toLowerCase()} stroke`);
  }
  expect(bad, `${label}: lines that draw nothing`).toEqual([]);
}

/** The thin boxes a `Bar` draws: absolute, aria-hidden, one px high or wide, painted by `background`. */
const bars = (page: HTMLElement, side: "width" | "height") =>
  [...page.querySelectorAll<HTMLElement>("div[aria-hidden='true'].absolute")].filter(
    (el) => el.style[side] === "1px",
  );

/**
 * What every page 01 to 25 draws (design 13.3 and 13.4), under the toolbar mode the story sets: its
 * own ground (page 22 included, so no Studio colour shows through its gaps), the deep ground of the
 * dark pages, and each rule, ring and guide in the paint its row names. Every expected colour is read
 * through `paintRgb`, never typed.
 */
function expectBookLines(page: HTMLElement, record: BookPageRecord) {
  const n = record.n;
  const where = (what: string) => `page ${n} ${what}`;
  const ground = record.ground as { token: string; mode: "light" | "dark" };
  expect(getComputedStyle(page).backgroundColor, where("ground")).toBe(
    paintRgb(ground.token, ground.mode),
  );
  expect(getComputedStyle(page).backgroundColor, where("ground draws")).not.toBe(TRANSPARENT);
  expectNoInvisibleLine(page, where("sweep"));
  const hoverInk = paintRgb("surface.hover", "dark");
  const hoverPaper = paintRgb("surface.hover", "light");
  const board = paintRgb("surface.board", "dark");
  const all = <T extends Element>(selector: string) => [...page.querySelectorAll<T>(selector)];
  const topOf = (el: Element) => getComputedStyle(el).borderTopColor;
  const colours = (els: Element[], pick: (el: Element) => string) => els.map(pick);
  const same = (els: Element[], pick: (el: Element) => string, want: string, what: string) => {
    expect(els.length, where(`${what} exist`)).toBeGreaterThan(0);
    expect(colours(els, pick), where(what)).toEqual(els.map(() => want));
  };
  switch (record.layout) {
    case "essence": {
      same(all("[data-note]"), topOf, hoverInk, "notes' rules");
      const fade = all<HTMLElement>("div[aria-hidden='true']").filter((el) =>
        /linear-gradient\(.*72%/.test(getComputedStyle(el).backgroundImage),
      );
      expect(fade, where("bottom fade")).toHaveLength(1);
      expect(
        getComputedStyle(fade[0] as Element).backgroundImage,
        where("fades into the ground"),
      ).toContain(board);
      break;
    }
    case "vision": {
      const fade = all<HTMLElement>("div[aria-hidden='true']").filter((el) =>
        /linear-gradient\(.*72%/.test(getComputedStyle(el).backgroundImage),
      );
      expect(fade, where("bottom fade")).toHaveLength(1);
      expect(
        getComputedStyle(fade[0] as Element).backgroundImage,
        where("fades into the ground"),
      ).toContain(board);
      break;
    }
    case "market": {
      const ring = all<SVGCircleElement>("circle[fill='none']");
      expect(ring, where("hue ring")).toHaveLength(1);
      expect(getComputedStyle(ring[0] as Element).stroke, where("ring stroke")).toBe(hoverInk);
      const tables = all<HTMLElement>("[data-spec-table]");
      expect(tables, where("spec tables")).toHaveLength(2);
      for (const table of tables) {
        same([...table.children], topOf, hoverInk, "spec table rows");
        expect(getComputedStyle(table).borderBottomColor, where("spec table closing rule")).toBe(
          hoverInk,
        );
      }
      same(
        all<SVGCircleElement>("[data-ring-dot][data-kind='ink'] circle"),
        (el) => getComputedStyle(el).fill,
        board,
        "ink dots",
      );
      expect(all("[data-ring-dot][data-kind='ink']"), where("three ink dots")).toHaveLength(3);
      break;
    }
    case "positioning": {
      same(all("[data-position-list] > div"), topOf, hoverInk, "list rules");
      const card = all("[data-glass-card]");
      expect(card, where("glass card")).toHaveLength(1);
      expect(topOf(card[0] as Element), where("glass card rim")).toBe(
        paintRgb("border.control-hover", "dark"),
      );
      break;
    }
    case "voice": {
      const rules = all(".border-t.pt-3").filter((el) => !el.closest("[data-live-frame]"));
      expect(rules, where("list rules")).toHaveLength(4);
      same(rules, topOf, hoverInk, "list rules");
      break;
    }
    case "idea": {
      const opening = all<HTMLElement>("[data-figure='opening']");
      expect(opening, where("opening figure")).toHaveLength(1);
      const ring = (opening[0] as HTMLElement).querySelector("path") as SVGPathElement;
      expect(getComputedStyle(ring).stroke, where("closed ring")).toBe(hoverInk);
      break;
    }
    case "primary":
      same(all("[data-note]"), topOf, hoverPaper, "notes' rules");
      break;
    case "versions": {
      same(all("[data-note]"), topOf, paintRgb("text.disabled", "light"), "notes' strong rules");
      same(
        bars(page, "height"),
        (el) => getComputedStyle(el).backgroundColor,
        hoverPaper,
        "notes cell hairline",
      );
      break;
    }
    case "clearspace": {
      same(all("[data-note]"), topOf, hoverPaper, "notes' rules");
      const guides = all<SVGLineElement>("svg line").filter(
        (el) => parseFloat(getComputedStyle(el).strokeWidth) === 0.8,
      );
      expect(guides, where("two guides")).toHaveLength(2);
      same(
        guides,
        (el) => getComputedStyle(el).stroke,
        paintRgb("text.disabled", "light"),
        "guides",
      );
      break;
    }
    case "sizes": {
      same(all("[data-note]"), topOf, hoverPaper, "notes' rules");
      const baseline = bars(page, "height");
      expect(baseline, where("ladder baseline")).toHaveLength(1);
      expect(getComputedStyle(baseline[0] as Element).backgroundColor, where("baseline")).toBe(
        paintRgb("text.disabled", "light"),
      );
      break;
    }
    case "history": {
      const dividers = bars(page, "width").filter((el) => el.style.top === "0px");
      expect(dividers, where("four column dividers")).toHaveLength(4);
      same(dividers, (el) => getComputedStyle(el).backgroundColor, hoverInk, "dividers");
      break;
    }
    case "appicon": {
      const tables = all<HTMLElement>("[data-spec-table]");
      expect(tables, where("spec table")).toHaveLength(1);
      same([...(tables[0] as HTMLElement).children], topOf, hoverPaper, "spec table rows");
      for (const frame of all<HTMLElement>("[data-tab-frame]"))
        expectBrowserFrame(frame, frame.dataset.tabFrame as "light" | "dark");
      break;
    }
    case "dot": {
      const tiles = all("[data-step] > div.rounded-media");
      expect(tiles, where("four step tiles")).toHaveLength(4);
      same(tiles, (el) => getComputedStyle(el).backgroundColor, board, "step tiles");
      break;
    }
    case "why": {
      const cards = all("[data-why-card]");
      expect(cards, where("three reason cards")).toHaveLength(3);
      same(cards, topOf, hoverInk, "card edges");
      same(
        cards,
        (el) => getComputedStyle(el).backgroundColor,
        paintRgb("surface.card", "dark"),
        "cards",
      );
      break;
    }
    case "contrast": {
      // The two hairlines between the third column and the second: paper above, ink below.
      const lines = bars(page, "width");
      expect(lines, where("two column hairlines")).toHaveLength(2);
      expect(
        lines.map((el) => getComputedStyle(el).backgroundColor),
        where("column hairlines"),
      ).toEqual([hoverPaper, hoverInk]);
      break;
    }
    case "darkset": {
      const frame = all("[data-darkset-frame]");
      expect(frame, where("the frame's edge")).toHaveLength(1);
      same(frame, topOf, hoverInk, "frame edge");
      same(all("[data-darkset-row]"), topOf, hoverInk, "hex list rows");
      same(
        all("[data-hex-list]"),
        (el) => getComputedStyle(el).borderBottomColor,
        hoverInk,
        "closing rule",
      );
      break;
    }
    case "scale":
      expect(all("[data-scale-row]"), where("six rows")).toHaveLength(6);
      same(all("[data-scale-row]"), topOf, hoverPaper, "row hairlines");
      break;
    case "thailatin":
      expect(all("[data-thai-rule]"), where("five rules")).toHaveLength(5);
      same([...all("[data-thai-rule]"), ...all("[data-pitch]")], topOf, hoverInk, "hairlines");
      break;
  }
}

/**
 * A browser frame's edge, strip, tab and toolbar (design 13.1, row F7): the strip is the frame's
 * ground behind the tab, so the tab and the toolbar stand out of it, and the frame has an edge.
 * `frame` is the tab frame or the window piece, `mode` the mode it is drawn in.
 */
function expectBrowserFrame(frame: HTMLElement, mode: "light" | "dark") {
  const what = `${frame.dataset.tabFrame ? "tab frame" : "window"} ${mode}`;
  const one = (selector: string) => {
    const el = frame.querySelector<HTMLElement>(selector);
    expect(el, `${what} holds ${selector}`).not.toBeNull();
    return el as HTMLElement;
  };
  const card = paintRgb("surface.card", mode);
  expect(getComputedStyle(frame).borderTopColor, `${what} edge`).toBe(
    paintRgb("surface.hover", mode),
  );
  expect(parseFloat(getComputedStyle(frame).borderTopWidth), `${what} edge width`).toBe(1);
  const strip = frame.matches("[data-browser-strip]") ? frame : one("[data-browser-strip]");
  expect(getComputedStyle(strip).backgroundColor, `${what} strip`).toBe(
    paintRgb(mode === "light" ? "surface.hover" : "surface.board", mode),
  );
  expect(getComputedStyle(one("[data-browser-tab]")).backgroundColor, `${what} tab`).toBe(card);
  expect(getComputedStyle(one("[data-browser-toolbar]")).backgroundColor, `${what} toolbar`).toBe(
    card,
  );
}

/**
 * What the Logo part's pages show (ORV-323 rows 12 to 16): every mark is a `.ds-logo` or drawn from the
 * geometry, in its design box, in its token colour, with the numbers the geometry gives. Boxes are read
 * in the page's own 1280 x 800 px, so they hold at any stage size.
 */
function expectLogoPage(page: HTMLElement, record: BookPageRecord, words: Messages) {
  const n = record.n;
  const box = (el: Element) => designBox(el, page);
  const near = (got: number, want: number, tol: number, what: string) =>
    expect(
      Math.abs(got - want),
      `page ${n} ${what}: ${got.toFixed(1)} against ${want.toFixed(1)}`,
    ).toBeLessThanOrEqual(tol);
  const one = <T extends Element>(root: ParentNode, selector: string): T => {
    const el = root.querySelector<T>(selector);
    expect(el, `page ${n} holds ${selector}`).not.toBeNull();
    return el as T;
  };
  const all = <T extends Element>(root: ParentNode, selector: string): T[] => [
    ...root.querySelectorAll<T>(selector),
  ];
  const cx = (el: Element) => box(el).x + box(el).w / 2;
  const cy = (el: Element) => box(el).y + box(el).h / 2;
  const logos = all<SVGElement>(page, ".ds-logo");
  expect(page.querySelectorAll("img"), `page ${n} holds no image`).toHaveLength(
    record.glass?.length ?? 0,
  );
  const stroke = (el: Element) => getComputedStyle(el).stroke;
  const fill = (el: Element) => getComputedStyle(el).fill;
  const ink = paintRgb("text.primary", "dark");
  const violetDark = paintRgb("brand.signature", "dark");
  const violet = paintRgb("brand.signature", "light");
  switch (record.layout) {
    case "idea": {
      const figures = all<HTMLElement>(page, "[data-figure]");
      expect(figures.map((f) => f.dataset.figure)).toEqual(["loop", "opening", "dot", "mark"]);
      figures.forEach((f, i) => {
        near(box(f).w, 230.4, 1, `figure ${i} width`);
        near(box(f).y, 442.4, 1, `figure ${i} top`);
        near(box(f).x, [51.2, 367.4, 682.2, 998.4][i] ?? 0, 1, `figure ${i} left`);
      });
      const [loop, opening, dot, mark] = figures as [
        HTMLElement,
        HTMLElement,
        HTMLElement,
        HTMLElement,
      ];
      expect(one<SVGPathElement>(loop, "path").getAttribute("d")).toBe(closedRingPath());
      expect(stroke(one(loop, "path"))).toBe(ink);
      const paths = all<SVGPathElement>(opening, "path");
      expect(paths.map((p) => p.getAttribute("d"))).toEqual([closedRingPath(), arcPath(0, 110)]);
      expect(paths.map((p) => p.getAttribute("stroke-linecap"))).toEqual(["round", "butt"]);
      expect(stroke(at(paths, 1))).toBe(violetDark);
      expect(stroke(at(paths, 0))).toBe(paintRgb("surface.hover", "dark"));
      expect(stroke(at(paths, 0))).not.toBe(TRANSPARENT);
      expect(dot.querySelector("path")).toBeNull();
      expect(one(dot, "circle").getAttribute("r")).toBe(String(MARK_FACTS.dotRadius));
      expect(fill(one(dot, "circle"))).toBe(violetDark);
      expect(one(mark, ".ds-logo").getAttribute("data-kind")).toBe("mark");
      expect(one(mark, ".ds-logo__ring").getAttribute("d")).toBe(GEOMETRY.mark.ring.d);
      const operators = all<HTMLElement>(page, "[data-operator]");
      expect(operators.map((o) => o.textContent)).toEqual(["−", "+", "="]);
      operators.forEach((o, i) => {
        const left = at(figures, i);
        const right = at(figures, i + 1);
        near(cx(o), (box(left).x + box(left).w + box(right).x) / 2, 1.5, `operator ${i} centre`);
      });
      break;
    }
    case "primary": {
      const lockup = one<SVGElement>(page, '.ds-logo[data-kind="horizontal"]');
      near(box(lockup).w, 665.6, 1, "lockup width");
      near(cx(lockup), 640, 1, "lockup centre");
      near(box(lockup).y, 324.8, 1.5, "lockup top");
      const notes = all<HTMLElement>(page, "[data-note]");
      expect(notes).toHaveLength(2);
      notes.forEach((note, i) => {
        near(box(note).x, [51.2, 659.2][i] ?? 0, 1, `note ${i} left`);
        near(box(note).y, 628.8, 1, `note ${i} top`);
        near(box(note).w, 332.8, 1, `note ${i} width`);
      });
      break;
    }
    case "versions": {
      const cells = all<HTMLElement>(page, "[data-version]");
      expect(cells.map((c) => c.dataset.version)).toEqual([
        "horizontal",
        "stacked",
        "mark",
        "wordmark",
      ]);
      const panels = record.panels ?? [];
      cells.forEach((cell, i) => {
        const p = at(panels, i).box;
        const logo = one<SVGElement>(cell, ".ds-logo");
        near(cx(logo), (p.x + p.w / 2) * 1280, 1.5, `${cell.dataset.version} centre x`);
        near(cy(logo), (p.y + p.h / 2) * 800, 1.5, `${cell.dataset.version} centre y`);
        expect(logo.getAttribute("data-kind")).toBe(cell.dataset.version);
      });
      expect(
        cells.map((c) => c.querySelector(".ds-logo")?.getAttribute("data-tone")),
        "the stacked lockup is one colour on violet",
      ).toEqual(["full", "one-colour", "full", "full"]);
      expect(all(page, "[data-note]")).toHaveLength(3);
      all<HTMLElement>(page, "[data-note]").forEach((note, i) => {
        near(box(note).x, [51.2, 276.5, 501.8][i] ?? 0, 1, `note ${i} left`);
        near(box(note).y, 572.8, 1, `note ${i} top`);
      });
      break;
    }
    case "grounds": {
      const lockups = logos.filter((l) => l.dataset.kind === "horizontal").slice(-3);
      expect(lockups).toHaveLength(3);
      expect(lockups.map((l) => l.getAttribute("data-tone"))).toEqual([
        "one-colour",
        "full",
        "full",
      ]);
      expect(lockups.map((l) => l.closest("[data-mode]")?.getAttribute("data-mode"))).toEqual([
        "dark",
        "dark",
        "light",
      ]);
      lockups.forEach((l, i) => {
        near(cx(l), ((i + 0.5) * 1280) / 3, 1.5, `lockup ${i} centre x`);
        near(cy(l), 368, 1.5, `lockup ${i} centre y`);
        near(box(l).w, 281.6, 1, `lockup ${i} width`);
      });
      expect(fill(one(at(lockups, 1), ".ds-logo__dot"))).toBe(hexRgb(paletteHex("violetDark")));
      expect(fill(one(at(lockups, 2), ".ds-logo__dot"))).toBe(hexRgb(paletteHex("violet")));
      const captions = all<HTMLElement>(page, "[data-ground] [data-art-line]").map(
        (l) => l.textContent,
      );
      expect(captions[1]).toContain(paletteHex("violetDark"));
      expect(captions[2]).toContain(paletteHex("violet"));
      break;
    }
    case "construction": {
      const svg = one<SVGSVGElement>(page, "[data-blueprint]");
      near(box(svg).x, 0, 1, "blueprint left");
      near(box(svg).w, 1280, 1, "blueprint width");
      expect(svg.querySelectorAll("rect"), "twelve control squares").toHaveLength(12);
      expect(svg.querySelectorAll("line[stroke-dasharray]"), "three dashed radii").toHaveLength(3);
      expect(one(svg, "path[d]").getAttribute("d")).toBe(ringBandPath());
      expect(
        all<SVGTextElement>(svg, "text").map((t) => t.textContent),
        "the labels read the geometry",
      ).toEqual([
        `r ${GEOMETRY.mark.ring.radius}`,
        `${MARK_FACTS.opening}°`,
        copyOf(words, "wall.strokeLabel", { value: RING_STROKE.master }),
        `r ${DOT_RADIUS.master}`,
        `${GEOMETRY.mark.viewBox[2]} × ${GEOMETRY.mark.viewBox[3]}`,
      ]);
      // The ring's centre sits where the view box puts it: 74 and 52 units into a 448 by 280 view of 1280 by 800.
      const centre = all<SVGCircleElement>(svg, "circle").find(
        (c) => c.getAttribute("cx") === String(GEOMETRY.mark.ring.centre[0]),
      ) as SVGCircleElement;
      expect(centre, "the ring's centre point").toBeDefined();
      near(cx(centre), ((GEOMETRY.mark.ring.centre[0] + 70) * 1280) / 448, 1, "ring centre x");
      near(cy(centre), ((GEOMETRY.mark.ring.centre[1] + 52) * 800) / 280, 1, "ring centre y");
      const table = one<HTMLElement>(page, "[data-spec-table]");
      near(box(table).x, 742.4, 1, "table left");
      near(box(table).y, 216, 1, "table top");
      near(box(table).w, 435.2, 1, "table width");
      const rows = all<HTMLElement>(table, ".border-t");
      expect(rows).toHaveLength(6);
      rows.forEach((row, i) => near(box(row).h, 41.6, 0.8, `row ${i} height`));
      break;
    }
    case "clearspace": {
      const diagram = one<HTMLElement>(page, "[data-clear-diagram]");
      const svg = one<SVGSVGElement>(diagram, "svg");
      const lockup = one<SVGElement>(diagram, '.ds-logo[data-kind="horizontal"]');
      const view = (svg.getAttribute("viewBox") ?? "").split(" ").map(Number);
      const k = box(svg).w / (view[2] ?? 1);
      const x = MARK_FACTS.clear * k;
      const dashed = one<SVGRectElement>(svg, "rect[stroke-dasharray]");
      const l = box(lockup);
      const r = box(dashed);
      near(l.x - r.x, x, 1.5, "clear space, start");
      near(r.x + r.w - (l.x + l.w), x, 1.5, "clear space, end");
      near(l.y - r.y, x, 1.5, "clear space, top");
      near(r.y + r.h - (l.y + l.h), x, 1.5, "clear space, bottom");
      const texts = all<SVGTextElement>(svg, "text").map((t) => t.textContent);
      expect(texts).toEqual(["X", "X", "X", "X", String(MARK_FACTS.gap)]);
      const gapBox = all<SVGRectElement>(svg, "rect").find(
        (rect) => rect.getAttribute("width") === String(MARK_FACTS.gap),
      ) as SVGRectElement;
      near(box(gapBox).x - l.x, MARK_FACTS.grid * k, 1.5, "gap starts where the mark ends");
      near(box(gapBox).w, MARK_FACTS.gap * k, 1.5, "gap width");
      near(box(gapBox).h, MARK_FACTS.grid * k, 1.5, "gap height");
      const card = one<HTMLElement>(page, "[data-card]");
      expect(box(card).y).toBeLessThan(r.y);
      expect(box(card).y + box(card).h).toBeGreaterThan(r.y + r.h);
      expect(all(page, "[data-note]")).toHaveLength(3);
      break;
    }
    case "sizes": {
      const steps = all<HTMLElement>(page, "[data-size]");
      expect(steps.map((s) => s.dataset.size)).toEqual(SIZE_STEPS.map((s) => String(s.px)));
      const marks = steps.map((s) => one<SVGElement>(s, ".ds-logo"));
      marks.forEach((m, i) => {
        const step = at(SIZE_STEPS, i);
        near(box(m).y + box(m).h, 468, 1, `${step.px} px mark rests on the baseline`);
        near(box(m).w, step.px * 2.56, 0.5, `${step.px} px mark width`);
        expect(m.getAttribute("data-form")).toBe(step.form);
        expect(one(m, ".ds-logo__ring").getAttribute("stroke-width")).toBe(String(step.stroke));
        expect(one(m, ".ds-logo__dot").getAttribute("r")).toBe(String(MARK_FACTS.dotRadius));
        expect(fill(one(m, ".ds-logo__dot"))).toBe(violet);
      });
      const rows = all<HTMLElement>(page, "[data-panel-row]");
      expect(rows.map((row) => row.dataset.panelRow)).toEqual(["master", "24", "16"]);
      rows.forEach((row) => {
        const mark = one<SVGElement>(row, ".ds-logo");
        near(box(mark).w, 134.4, 0.5, `${row.dataset.panelRow} row mark`);
        expect(stroke(one(mark, ".ds-logo__ring"))).toBe(ink);
        expect(fill(one(mark, ".ds-logo__dot")), "one colour: the dot takes the ring's ink").toBe(
          ink,
        );
      });
      expect(rows.map((row) => within(row).getByText(/^Stroke|^เส้น/).textContent)).toEqual(
        ["30", "32", "34"].map((v) => copyOf(words, "book.sizes.stroke", { value: v })),
      );
      break;
    }
    case "misuse": {
      const cells = all<HTMLElement>(page, "[data-misuse]");
      expect(cells.map((c) => c.dataset.misuse)).toEqual([
        "stretch",
        "rotate",
        "ring",
        "dot",
        "close",
        "glow",
        "font",
        "contrast",
      ]);
      expect(page.querySelectorAll("[data-danger]"), "a danger glyph for each").toHaveLength(8);
      const byName = Object.fromEntries(cells.map((c) => [c.dataset.misuse, c])) as Record<
        string,
        HTMLElement
      >;
      const cell = (name: string) => byName[name] as HTMLElement;
      cells.forEach((c, i) => {
        const want = at(record.panels ?? [], i + 1).box;
        near(box(c).x, want.x * 1280, 1, `${c.dataset.misuse} cell left`);
        near(box(c).y, want.y * 800, 1, `${c.dataset.misuse} cell top`);
        const glyph = one(c, "[data-danger]");
        const caption = glyph.parentElement as HTMLElement;
        const foot = i < 5;
        if (foot)
          near(
            box(c).y + box(c).h - (box(caption).y + box(caption).h),
            23,
            1.5,
            `${c.dataset.misuse} caption foot`,
          );
        else near(box(caption).y - box(c).y, 23, 1.5, `${c.dataset.misuse} caption head`);
        near(box(glyph).w, 14, 0.5, "glyph width");
        expect(getComputedStyle(glyph).backgroundColor).toBe(
          paintRgb("feedback.danger.fg", "light"),
        );
        // One start edge down the first column, one inset down the others.
        near(
          box(caption).x - box(c).x,
          i + 1 === 3 || i + 1 === 6 ? 51.2 : 30.7,
          1.5,
          `${c.dataset.misuse} caption inset`,
        );
      });
      const stretched = one<SVGElement>(cell("stretch"), ".ds-logo");
      near(box(stretched).w, 230, 1, "stretch width");
      near(box(stretched).h, 69, 1, "stretch height");
      expect(stretched.getAttribute("preserveAspectRatio")).toBe("none");
      expect(one(cell("rotate"), "g[transform]").getAttribute("transform")).toBe(
        `rotate(140 ${GEOMETRY.mark.ring.centre[0]} ${GEOMETRY.mark.ring.centre[1]})`,
      );
      const recoloured = one(cell("ring"), ".ds-logo");
      expect(stroke(one(recoloured, ".ds-logo__ring"))).toBe(violet);
      expect(fill(one(recoloured, ".ds-logo__dot"))).toBe(paintRgb("text.primary", "light"));
      expect(fill(one(cell("dot"), "circle"))).toBe(hexRgb(paletteHex("lime")));
      expect(one(cell("close"), ".ds-logo__ring").getAttribute("d")).toBe(closedRingPath());
      const glow = all<SVGElement>(cell("glow"), ".ds-logo");
      expect(glow, "a copy under the mark").toHaveLength(2);
      const probe = document.createElement("div");
      probe.setAttribute("data-mode", "light");
      probe.setAttribute("data-design-profile", "neutral");
      probe.style.filter = "blur(var(--ds-elevation-glass-blur))";
      document.body.append(probe);
      const blur = getComputedStyle(probe).filter;
      probe.parentNode?.removeChild(probe);
      expect(blur).toMatch(/^blur\(\d/);
      expect(getComputedStyle(at(glow, 0)).filter, "the glow is the token's blur").toBe(blur);
      const font = one<HTMLElement>(cell("font"), ".ds-logo");
      near(box(font).h, 57.6, 0.5, "the font misuse's mark");
      expect(cell("font").textContent).toContain("orivilo");
      const low = one(cell("contrast"), ".ds-logo");
      expect(stroke(one(low, ".ds-logo__ring"))).toBe(paintRgb("action.primary.disabled", "light"));
      expect(fill(one(low, ".ds-logo__dot"))).toBe(paintRgb("text.brand", "dark"));
      for (const mark of marksOf(cells)) near(box(mark).w, 120.3, 1, "misuse mark width");
      break;
    }
    case "history": {
      const versions = all<HTMLElement>(page, "[data-version]");
      expect(versions.map((v) => v.dataset.version)).toEqual([
        "v1.1",
        "v1.2",
        "v1.3",
        "v1.4",
        "v1.5",
      ]);
      const marks = versions.map((v) => one<SVGElement>(v, ".ds-logo"));
      const tops = marks.map((m) => box(m).y);
      tops.forEach((t) => near(t, tops[0] ?? 0, 0.5, "the five marks share one line"));
      marks.forEach((m, i) => {
        near(box(m).w, 153.6, 0.5, `mark ${i} width`);
        if (i > 0) expect(box(m).x).toBeGreaterThan(box(at(marks, i - 1)).x);
        near(box(m).x, i === 0 ? 51.2 : i * 256 + 25.6, 1, `mark ${i} start`);
      });
      expect(marks.map((m) => one(m, ".ds-logo__ring").getAttribute("d"))).toEqual([
        RING_80,
        RING_80,
        RING_110,
        RING_110,
        RING_110,
      ]);
      expect(marks.map((m) => one(m, "circle").getAttribute("r"))).toEqual([
        "15",
        "15",
        "15",
        "21",
        "19",
      ]);
      expect(fill(one(at(marks, 0), "circle"))).toBe(hexRgb(paletteHex("lime")));
      for (const m of marks.slice(1, 4)) expect(fill(one(m, "circle"))).toBe(violetDark);
      expect(all(page, "[data-current]").map((c) => c.getAttribute("data-version"))).toEqual([
        "v1.5",
      ]);
      expect(one(page, "[data-current] [data-chip]").textContent).toBe(copyOf(words, "inUse"));
      expect(all(page, "[data-chip]")).toHaveLength(1);
      const markers = all<HTMLElement>(page, "[data-marker]");
      expect(markers.map((m) => m.dataset.marker)).toEqual([
        "circle",
        "circle",
        "circle",
        "circle",
        "square",
      ]);
      markers.forEach((m, i) => near(cy(m), 424.8, 1, `marker ${i} sits on the timeline`));
      const current = at(versions, 4);
      const card = all<HTMLElement>(page, "[data-panel]").at(-1) as HTMLElement;
      near(box(card).x, 1024, 1, "the current column's card");
      expect(getComputedStyle(card).backgroundColor).toBe(paintRgb("surface.card", "dark"));
      expect(current.textContent).toContain(copyOf(words, "book.history.v15Why"));
      break;
    }
    case "appicon": {
      const icons = all<HTMLElement>(page, "[data-app-icon]");
      expect(icons).toHaveLength(3);
      icons.forEach((icon, i) => {
        const side = [281.6, 115.2, 56.3][i] ?? 0;
        near(box(icon).w, side, 0.6, `icon ${i} side`);
        near(box(icon).y + box(icon).h, 544, 1, `icon ${i} bottom`);
        const mark = one<SVGElement>(icon, '.ds-logo[data-kind="mark"]');
        near(box(mark).h, (side * APP_ICON.mark) / 100, 0.6, `icon ${i} mark size`);
        near(cx(mark), cx(icon), 0.6, `icon ${i} mark centre`);
        near(cy(mark), cy(icon), 0.6, `icon ${i} mark centre`);
        expect(one(icon, "rect").getAttribute("rx"), "corners of 22.5 percent").toBe(
          String(APP_ICON.radius),
        );
      });
      const frames = all<HTMLElement>(page, "[data-tab-frame]");
      expect(frames.map((f) => f.dataset.tabFrame)).toEqual(["light", "dark"]);
      frames.forEach((frame) => {
        const live = one<HTMLElement>(frame, "[data-live-frame]");
        expect(inertAndHidden(live), "the tab frame is inert and hidden").toBe(true);
        expect(frame.querySelectorAll("img, picture")).toHaveLength(0);
        const boundary = one<HTMLElement>(live, "[data-design-profile]");
        expect(boundary.getAttribute("data-design-profile")).toBe("orivilo");
        expect(boundary.getAttribute("data-mode")).toBe(frame.dataset.tabFrame);
        near(box(live).w, 576, 0.6, "tab frame width");
        near(box(live).h, 92, 0.6, "tab frame height");
        const mark = one<SVGElement>(live, '.ds-logo[data-kind="mark"]');
        expect(mark.getAttribute("data-form"), "the 16 px form").toBe("16");
        near(box(mark).h, 16, 0.3, "tab mark height");
        expect(live.textContent).toContain(BRAND_NAME);
        expect(live.textContent).toContain(ADDRESS);
      });
      const [light, dark] = frames as [HTMLElement, HTMLElement];
      expect(fill(one(light, ".ds-logo__dot")), "violet on a light tab").toBe(violet);
      expect(fill(one(dark, ".ds-logo__dot")), "violet on ink on a dark tab").toBe(violetDark);
      expect(box(dark).y - box(light).y).toBeGreaterThan(100);
      break;
    }
    case "dot": {
      const steps = all<HTMLElement>(page, "[data-step]");
      expect(steps.map((s) => s.dataset.step)).toEqual(["dot", "quarter", "half", "logo"]);
      const root = getComputedStyle(document.documentElement);
      steps.forEach((s, i) => {
        const token = s.dataset.duration ?? "";
        const css = root.getPropertyValue(`--op-${token.replace(".", "-")}`).trim();
        expect(s.textContent, `${token} reads its token ${css}`).toContain(
          copyOf(words, "book.dot.ms", { value: parseFloat(css) }),
        );
        near(
          box(one(s, "[class*='rounded-media']")).x,
          [51.2, 350.7, 649, 948.5][i] ?? 0,
          1,
          `tile ${i} left`,
        );
        const mark = one<SVGElement>(s, ".ds-logo");
        near(box(mark).w, 189.4, 0.6, `tile ${i} mark`);
        expect(fill(one(mark, ".ds-logo__dot"))).toBe(violetDark);
      });
      const arc = (i: number) => at(steps, i).querySelector(".ds-logo__ring")?.getAttribute("d");
      expect(arc(0)).toBeUndefined();
      expect(arc(1)).toBe(arcPath(0, -90));
      expect(arc(2)).toBe(arcPath(0, -180));
      expect(arc(3)).toBe(GEOMETRY.mark.ring.d);
      expect(all(page, "[data-note]")).toHaveLength(3);
      break;
    }
  }
}
/** A text as a page reads it: a hand break or a run of space is one space, so a label matches wherever it breaks. */
const flat = (text: string) => text.replace(/\s+/g, " ").trim();

/**
 * The honesty labels of pages 37 to 51 on their page (ORV-323 row 31, design 15.9, the closed list `LABELS_S3`
 * the unit tests read): each label of page `n` is rendered text of that page in the play's language as many times
 * as its record names it (page 46's Mockup line twice), or not at all when `hidden` is set, which a story of
 * row 32 does for the pages whose scene is missing. A miss names the page, the key and the language.
 */
function expectLabelsOf(page: HTMLElement, n: number, words: Messages, hidden = false) {
  const record = BOOK.find((p) => p.n === n);
  if (!record) throw new RangeError(`no book page ${n}`);
  const text = flat(page.innerText);
  for (const [, key] of LABELS_S3.filter(([p]) => p === n)) {
    const label = flat(copyOf(words, key as never));
    const found = text.split(label).length - 1;
    const wanted = hidden ? 0 : copyKeysOf(record).filter((k) => k === key).length;
    expect(
      found,
      `page ${n} ${hidden ? "hides" : "shows"} the label ${key} ${wanted} time(s) in ${words === TH ? "Thai" : "English"}, found ${found}`,
    ).toBe(wanted);
  }
}

/** The page 02 bounds of design 15.16: a name's ink ends this far above its column's numeral glyph, at the least. */
const CONTENTS_CLEAR = 10;

/**
 * Design 15.16 (R-S3-1), on the contents page in the play's language: in each of the four columns the
 * list box starts at 198 and the numeral's box ends at 740 (within 0.5), and every name's ink ends at
 * least `CONTENTS_CLEAR` page px above the numeral's glyph top. Ink comes from the font's own metrics
 * (a canvas `measureText` in the line's computed font) laid on the line's box in page px, so it moves
 * with no renderer and holds at any stage size.
 */
function expectContentsClear(page: HTMLElement, language: string) {
  const inkOf = (line: HTMLElement) => {
    const style = getComputedStyle(line);
    const ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) throw new RangeError("no 2d canvas");
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const m = ctx.measureText(line.textContent ?? "");
    const box = designBox(line, page);
    const lineHeight = parseFloat(style.lineHeight);
    const baseline =
      box.y +
      (lineHeight - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 +
      m.fontBoundingBoxAscent;
    return {
      top: baseline - m.actualBoundingBoxAscent,
      bottom: baseline + m.actualBoundingBoxDescent,
    };
  };
  const columns = [...page.querySelectorAll<HTMLElement>("[data-contents-column]")];
  expect(columns, `${language} page 02 has four columns`).toHaveLength(4);
  const parts = columns.map((column) => {
    const where = `${language} column ${column.dataset.contentsColumn}`;
    const list = column.children[2] as HTMLElement;
    const names = [...list.querySelectorAll<HTMLElement>("[data-art-line]")];
    const numeral = [...column.querySelectorAll<HTMLElement>("[data-art-line]")].at(
      -1,
    ) as HTMLElement;
    expect(names.length, `${where} lists names`).toBeGreaterThan(0);
    return { where, list, names, numeral };
  });
  // The rule first, in each column: no name's ink comes within `CONTENTS_CLEAR` of the numeral's glyph.
  for (const { where, names, numeral } of parts) {
    const lowest = Math.max(...names.map((name) => inkOf(name).bottom));
    const gap = inkOf(numeral).top - lowest;
    expect(
      gap,
      `${where}: the lowest name ends ${gap.toFixed(1)} above the numeral, at least ${CONTENTS_CLEAR} wanted`,
    ).toBeGreaterThanOrEqual(CONTENTS_CLEAR);
  }
  // Then the two measures it rests on, one grid for the four columns.
  for (const { where, list, numeral } of parts) {
    const listTop = designBox(list, page).y;
    expect(
      Math.abs(listTop - 198),
      `${where} list box top ${listTop.toFixed(1)} against 198`,
    ).toBeLessThanOrEqual(0.5);
    const box = designBox(numeral, page);
    const numeralBottom = box.y + box.h;
    expect(
      Math.abs(numeralBottom - 740),
      `${where} numeral box bottom ${numeralBottom.toFixed(1)} against 740`,
    ).toBeLessThanOrEqual(0.5);
  }
}

/** The marks of the misuse cells that draw the mark alone: their box is the page's .094 of its width. */
const marksOf = (cells: readonly HTMLElement[]): SVGElement[] =>
  cells.flatMap((c) =>
    ["font", "stretch"].includes(c.dataset.misuse ?? "")
      ? []
      : [...c.querySelectorAll<SVGElement>(".ds-logo")].slice(-1),
  );

/**
 * What a v1.6 page must show on the stage (ORV-323 rows 5, 6, 8, 9, 10, 11, 31 and 36): the footer
 * label and the page number on one line each, the part's name at the end of the top row (none on page
 * 1), the glass renders its record lays and no other image, no intent button, and the page's own part.
 */
function expectBookPage(page: HTMLElement, n: number, words: Messages) {
  const record = BOOK.find((p) => p.n === n);
  if (!record) throw new RangeError(`no book page ${n}`);
  expectLabelsOf(page, n, words);
  const bottom = page.querySelector("[data-furniture='bottom']") as HTMLElement;
  expect(bottom.textContent, `page ${n} footer`).toBe(
    `${words.orvCanvas.wall.footer}${String(n).padStart(2, "0")}`,
  );
  const top = page.querySelector("[data-furniture='top']");
  if (record.furniture?.header === false) expect(top, `page ${n} has no top row`).toBeNull();
  else
    expect(top?.textContent, `page ${n} header end`).toContain(
      copyOf(words, record.section as never),
    );
  expectBookLines(page, record);
  // One intent button on page 30 and one on 31, none elsewhere on the v1.6 pages (row 36), each inside
  // an `inert` subtree (ORV-309 `intent-once-1`).
  const intents = [...page.querySelectorAll(".ds-button[data-variant='intent']")];
  expect(intents, `page ${n} intent`).toHaveLength(INTENT_BUTTONS[n] ?? 0);
  for (const button of intents)
    expect(button.closest("[inert]"), `page ${n} intent button is inert`).not.toBeNull();
  // Every image of the page, by its id: the glass its record lays, and on the In use part the scenes and photographs
  // of its row of design 15.1 (`USE_IMAGES`); the lockup files of ORV-308 are not images of a record.
  const images = [...page.querySelectorAll<HTMLImageElement>("img")];
  expect(
    images.map((img) => idOfImage(img)).sort(),
    `page ${n} holds the images its record names, and no other`,
  ).toEqual([...(USE_IMAGES[n] ?? glassOf(record))].sort());
  for (const img of images) {
    const id = idOfImage(img);
    // The band on page 42 is the landing's own picture, so it carries the landing's own alt (the Thai wording of
    // `oriviloLanding.bandAlt` differs from the catalog's `image.alt.direction-making`; the landing is not changed).
    expect(img.alt, `page ${n} ${id} alt`).toBe(
      id.startsWith("lockup:")
        ? ""
        : n === 42 && id === "direction-making"
          ? words.oriviloLanding.bandAlt
          : copyOf(words, `image.alt.${id}` as never),
    );
    expect(img.getAttribute("width"), `page ${n} width`).not.toBeNull();
    expect(img.getAttribute("height"), `page ${n} height`).not.toBeNull();
  }
  expectUsePage(page, record, words);
  expectGlassPageNamesLogo(page, record);
  if (record.layout === "contents") {
    // The contents' columns are the parts of the records: first page, name and the names of its pages.
    const columns = [...page.querySelectorAll<HTMLElement>("[data-contents-column]")];
    expect(columns.map((c) => c.dataset.contentsColumn)).toEqual([
      "brand",
      "logo",
      "colour",
      "use",
    ]);
    columns.forEach((column, i) => {
      const part = PARTS[i + 1];
      if (!part) throw new RangeError("no part");
      const lines = [...column.querySelectorAll("[data-art-line]")].map((l) => l.textContent);
      const names = BOOK.filter((p) => p.part === part.id)
        .slice(1)
        .map((p) => copyOf(words, p.title));
      expect(lines, `column ${part.id}`).toEqual([
        copyOf(words, "wall.page", { page: String(firstPageOf(part.id)).padStart(2, "0") }),
        copyOf(words, part.name),
        ...names,
        part.numeral,
      ]);
    });
    expectContentsClear(page, words === TH ? "Thai" : "English");
  }
  if (record.layout === "section") {
    const rows = [...page.querySelectorAll("[data-section-list] [data-art-line]")].map(
      (l) => l.textContent,
    );
    const names = BOOK.filter((p) => p.part === record.part).slice(1);
    expect(rows.length, `page ${n} lists the part's pages`).toBe(names.length * 2);
    // The list is two columns, the first the longer: the colour part's eight names are four and four.
    const columns = [...page.querySelectorAll("[data-section-list] > div")].map(
      (c) => c.children.length,
    );
    expect(columns, `page ${n} list columns`).toEqual([
      Math.ceil(names.length / 2),
      Math.floor(names.length / 2),
    ]);
    if (n === firstPageOf("colour")) expect(columns, "page 26 lists four and four").toEqual([4, 4]);
    if (n === firstPageOf("use")) expect(columns, "page 35 lists eight and eight").toEqual([8, 8]);
    names.forEach((p, i) => {
      const at2 = (k: number) => rows.indexOf(String(k).padStart(2, "0"));
      expect(at2(p.n), `page ${n} lists ${p.n}`).toBeGreaterThanOrEqual(0);
      expect(rows[at2(p.n) + 1], `page ${n} names ${p.n} (${i})`).toBe(copyOf(words, p.title));
    });
  }
  if (record.layout === "market") {
    expect(page.textContent ?? "", "page 6 shows no price").not.toMatch(/USD|\$\s?\d/);
    const hue = page.querySelector("[data-ring-dot='orivilo']") as Element;
    expect(hue.getAttribute("data-hue")).toBe("272");
    expect(page.textContent).toContain("272°");
    expect(page.querySelectorAll("[data-ring-dot]")).toHaveLength(9);
    expect(page.querySelector("[data-chip]")?.textContent).toBe(
      copyOf(words, "book.market.openQuestion"),
    );
  }
  if (record.layout === "personality") {
    const widths = [...page.querySelectorAll<HTMLElement>("[data-bar]")].map(
      (bar) => bar.getBoundingClientRect().width,
    );
    const first = widths[0] ?? 1;
    expect(widths.map((w) => Math.round((w / first) * 65))).toEqual([65, 70, 80, 70, 65]);
  }
  if (record.layout === "voice") {
    const frames = page.querySelectorAll("[data-live-frame]");
    expect(frames, "one live frame").toHaveLength(1);
    expect(inertAndHidden(frames[0] as Element)).toBe(true);
    expect(page.querySelectorAll("img, picture"), "no image on the live board").toHaveLength(0);
    expect(page.querySelectorAll(".react-flow__node"), "four live nodes").toHaveLength(4);
    expect(page.querySelector("[data-live-frame]")?.closest("[data-book-page]")).toBe(page);
  }
  if (record.layout === "audience") {
    const heights = [...page.querySelectorAll<HTMLElement>("[data-step]")].map(
      (step) => step.getBoundingClientRect().height,
    );
    expect(heights[0], "the first step is the highest").toBeGreaterThan(heights[1] ?? 0);
    expect(heights[1]).toBeGreaterThan(heights[2] ?? 0);
  }
  if (record.layout === "positioning") {
    const card = page.querySelector<HTMLElement>("[data-glass-card]") as HTMLElement;
    expect(["glass", "solid"]).toContain(card.dataset.glassCard);
    // F6: in Thai the claim reads on the three lines its string breaks it into, and the box adds none.
    const claim = card.querySelectorAll<HTMLElement>("[data-art-line]")[1] as HTMLElement;
    expect(claim.textContent, "page 7 claim").toBe(copyOf(words, "book.positioning.gloss"));
    if (words === TH) {
      const lines = copyOf(words, "book.positioning.gloss").split("\n");
      expect(lines, "page 7 claim breaks in three").toHaveLength(3);
      expect(claim.innerText.split("\n"), "page 7 claim lines").toEqual(lines);
      const range = document.createRange();
      range.selectNodeContents(claim);
      const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
      expect(tops.size, "page 7 claim draws on its own lines only").toBe(lines.length);
    }
  }
  if (record.part === "logo") expectLogoPage(page, record, words);
  if (record.layout === "proportion") expectProportion(page);
  if (record.layout === "contrast") expectContrastPage(page, record, words);
  if (record.layout === "darkset") expectDarkSetPage(page, record);
  if (record.layout === "scale") expectScalePage(page, record, words);
  expectBookLookPoints(page, record, words);
  if (record.part === "colour" || record.part === "use") expectLiveFrames(page, record);
  if (record.part === "use") expectUseFrames(page, record, words);
  if (record.layout === "why") expectWhyPage(page);
  if (record.layout === "darkset") expectMiniScreen(page, words);
  if (record.layout === "rules") expectRuleFrames(page, words);
}

// ---- the In use part, pages 35 to 51 (ORV-332, design 15.1, 15.2 and 15.6)

/** The id of an image of a page: its record's, or `lockup:<file>` for one of the ORV-308 lockup files. */
function idOfImage(img: HTMLImageElement): string {
  const path = new URL(img.src).pathname;
  return IMAGES.find((i) => i.file === path)?.id ?? `lockup:${path.split("/").pop()}`;
}

/**
 * Every `img` of a page of the In use part (design 15.1, "Images per page after S3"): the glass its art carries
 * and the pictures it shows; page 42's is the landing's band, inside its frame. A page that is not listed holds the
 * glass its record lays.
 */
const USE_IMAGES: Readonly<Record<number, readonly string[]>> = {
  35: ["glass-side", "glass-side"],
  36: [
    "glass-front",
    "glass-front",
    "glass-front",
    "glass-front",
    "scene-panel",
    "scene-poster",
    "scene-two-phones",
    "scene-badge",
    "scene-sign",
    "lockup:scene-lockup-sign.svg",
  ],
  37: ["glass-hero", "glass-close"],
  41: ["scene-two-phones"],
  42: ["direction-making"],
  43: ["scene-poster", "glass-front"],
  44: ["scene-panel", "glass-front"],
  45: ["brand-hero"],
  46: ["scene-card", "scene-sign", "lockup:scene-lockup-card.svg", "lockup:scene-lockup-sign.svg"],
  47: ["glass-front", "glass-side"],
  48: ["scene-badge", "glass-front"],
};

const near = (a: number, b: number, tol: number, what: string) =>
  expect(Math.abs(a - b), `${what}: ${a} against ${b}`).toBeLessThanOrEqual(tol);

/** A box in fractions of the page, in the page's design px. */
const designOf = (f: { x: number; y: number; w: number; h: number }) => ({
  x: f.x * 1280,
  y: f.y * 800,
  w: f.w * 1280,
  h: f.h * 800,
});

function expectBoxNear(
  got: { x: number; y: number; w: number; h: number },
  want: { x: number; y: number; w: number; h: number },
  tol: number,
  what: string,
) {
  for (const k of ["x", "y", "w", "h"] as const)
    expect(
      Math.abs(got[k] - want[k]),
      `${what} ${k}: ${got[k]} against ${want[k]}`,
    ).toBeLessThanOrEqual(tol);
}

/** The lines a text takes: its box over its own line height. */
function linesOf(el: HTMLElement): number {
  const style = getComputedStyle(el);
  return Math.round(parseFloat(style.height) / parseFloat(style.lineHeight));
}

/** The art laid on a scene, in design px of its tile or page, against the box the record's quad gives (row 26). */
function expectArtOnFace(art: HTMLElement, tile: HTMLElement, id: ImageId, what: string) {
  const scale = tile.getBoundingClientRect().width / parseFloat(getComputedStyle(tile).width);
  const t = tile.getBoundingClientRect();
  const a = art.getBoundingClientRect();
  const placed = artInTile(id as never, {
    w: parseFloat(getComputedStyle(tile).width),
    h: parseFloat(getComputedStyle(tile).height),
  });
  expectBoxNear(
    {
      x: (a.left - t.left) / scale,
      y: (a.top - t.top) / scale,
      w: a.width / scale,
      h: a.height / scale,
    },
    placed,
    1,
    `${what} art on its face`,
  );
}

/**
 * What the pages of the In use part draw beyond the labels and images of `expectBookPage` (rows 21 to 28): each
 * tile and frame box at the record's place, the art on its face within 1 px, the two phones' screens in their
 * devices, the captions on one edge, the halves meeting, the glyphs at one stroke, the arcs ending where the tokens
 * put them, and the four checks open. The live frames themselves are laid in the boxes in the second task.
 */
function expectUsePage(page: HTMLElement, record: BookPageRecord, words: Messages) {
  const n = record.n;
  const where = (what: string) => `page ${n} ${what}`;
  const content = record.content;
  if (record.part !== "use" || !content) return;
  const slots = [...page.querySelectorAll<HTMLElement>("[data-frame-slot]")];
  for (const slot of slots) {
    // A slot holds its one live frame and nothing else, so no word of the page sits in it.
    expect(
      [...slot.children].map((el) => el.hasAttribute("data-live-frame")),
      where(`${slot.dataset.frameSlot} holds its one live frame`),
    ).toEqual([true]);
    expect(
      (slot.firstElementChild as HTMLElement).dataset.frameId,
      where("the frame is the slot's"),
    ).toBe(slot.dataset.frameSlot);
  }
  const slotOf = (id: string) => {
    const el = page.querySelector<HTMLElement>(`[data-frame-slot="${id}"]`);
    expect(el, where(`slot ${id}`)).not.toBeNull();
    return el as HTMLElement;
  };
  const tileOf = (id: string) =>
    page.querySelector<HTMLElement>(`[data-tile="${id}"]`) as HTMLElement;
  switch (content.kind) {
    case "glance": {
      const tiles = [...page.querySelectorAll<HTMLElement>("[data-tile]")];
      expect(
        tiles.map((t) => t.dataset.tile),
        where("tiles"),
      ).toEqual(content.tiles.map((t) => t.id));
      content.tiles.forEach((tile, i) =>
        expectBoxNear(
          designBox(at(tiles, i), page),
          designOf(tile.box),
          1,
          where(`tile ${tile.id}`),
        ),
      );
      const arts = [...page.querySelectorAll<HTMLElement>("[data-scene-art]")];
      expect(
        arts.map((a) => a.dataset.sceneArt),
        where("art"),
      ).toEqual(["panel", "poster", "badge"]);
      for (const art of arts) {
        const rec = SCENE_ART[art.dataset.sceneArt as "panel" | "poster" | "badge"];
        const tile = art.closest<HTMLElement>("[data-tile]") as HTMLElement;
        expectArtOnFace(art, tile, rec.image, where(`tile ${tile.dataset.tile}`));
        // The cover crop of the tile is the image's, so the face and the art stay inside the tile.
        const r = art.getBoundingClientRect();
        const t = tile.getBoundingClientRect();
        expect(r.left, where(`${rec.id} art inside its tile (left)`)).toBeGreaterThanOrEqual(
          t.left - 1,
        );
        expect(r.right, where(`${rec.id} art inside its tile (right)`)).toBeLessThanOrEqual(
          t.right + 1,
        );
      }
      const phones = content.tiles.find((t) => t.id === "T5");
      const record5 = IMAGES.find((i) => i.id === "scene-two-phones");
      const device = record5?.devices?.[0];
      if (!phones || !device || !record5) throw new Error("no phones tile");
      const size = { w: 0.221 * 1280, h: 0.37 * 800 };
      const view = phoneView(size, { w: record5.width, h: record5.height }, device, {
        centre: "phones" in phones.show ? phones.show.phones.height : 0,
      });
      const t5 = designBox(tileOf("T5"), page);
      expectBoxNear(
        designBox(slotOf("F36"), page),
        { x: t5.x + view.screen.x, y: t5.y + view.screen.y, w: view.screen.w, h: view.screen.h },
        1,
        where("the phone tile's screen box"),
      );
      break;
    }
    case "keyvisual": {
      // The two notes are one column: the second never meets the first (a Thai first note has two lines), it begins
      // at the sheet's .767 in English and ends inside the body's .888.
      const notes = [...page.querySelectorAll<HTMLElement>("[data-key-notes] [data-note]")];
      expect(notes, where("two notes")).toHaveLength(2);
      const [a, b] = notes.map((el) => designBox(el, page)) as [
        ReturnType<typeof designBox>,
        ReturnType<typeof designBox>,
      ];
      expect(b.y, where("the second note clear of the first")).toBeGreaterThanOrEqual(
        a.y + a.h - 0.5,
      );
      // A margin of 2 page px, not 0.5: the Thai column sets 3.5 px inside the foot (it began 0.3 px inside, where a
      // renderer's hair of leading would cross it), and the English one 16.9 px.
      expect(b.y + b.h, where("the notes end inside the body, 2 px clear")).toBeLessThanOrEqual(
        0.888 * 800 - 2,
      );
      if (words === EN) near(b.y, 0.767 * 800, 2, where("the second note begins at .767"));
      break;
    }
    case "glass": {
      // The page draws the frame's 1 px edge round the box; the live frame's box lies inside the edge.
      const edge = page.querySelector<HTMLElement>("[data-glass-frame]") as HTMLElement;
      expectBoxNear(designBox(edge, page), designOf(content.frame), 1, where("the frame's edge"));
      expectBoxNear(designBox(slotOf("F38"), page), designOf(content.frame), 1, where("F38"));
      break;
    }
    case "moments": {
      for (const tile of content.tiles)
        if (tile.frame)
          expectBoxNear(
            designBox(slotOf(`F39-${tile.id}`), page),
            designOf(tile.frame),
            1,
            where(`F39-${tile.id}`),
          );
      expect(
        content.tiles.filter((t) => t.frame).map((t) => t.id),
        where("frames"),
      ).toEqual(["A", "B", "D"]);
      break;
    }
    case "screen": {
      const frame = page.querySelector<HTMLElement>("[data-screen-frame]") as HTMLElement;
      expectBoxNear(designBox(frame, page), designOf(content.frame), 1, where("frame"));
      const f = designOf(content.frame);
      const window = PIECES.find((pc) => pc.id === content.piece)?.content;
      // Page 40: the browser sits in its violet tile from `inset` of the tile's width, `span` times as wide, bleeding off
      // the end (the window piece); page 42: the landing fills the frame inside its 1 px edge.
      const want =
        window?.kind === "window"
          ? {
              x: f.x + f.w * window.inset,
              y: f.y + f.w * window.inset,
              w: f.w * window.span,
              h: (f.w * window.span * window.design.h) / window.design.w,
            }
          : f;
      expectBoxNear(designBox(at(slots, 0), page), want, 2.5, where("the slot in its frame"));
      expect(
        slots.map((sl) => sl.dataset.frameSlot),
        where("slot"),
      ).toEqual([content.piece ? "F40" : "F42"]);
      const [x, y] = content.at;
      const caption = [...page.querySelectorAll<HTMLElement>("[data-art-line]")].slice(
        -2,
      )[0] as HTMLElement;
      near(designBox(caption, page).x, x * 1280, 1, where("caption on the start edge"));
      near(designBox(caption, page).y, y * 800, 2, where("caption at the foot"));
      break;
    }
    case "phones": {
      const record2 = IMAGES.find((i) => i.id === "scene-two-phones");
      const devices = record2?.devices;
      if (!record2 || !devices) throw new Error("no devices");
      const image = { w: record2.width, h: record2.height };
      const views = devices.map((d) => phoneView({ w: 1280, h: 800 }, image, d, "whole"));
      ["F41-L", "F41-R"].forEach((id, i) => {
        const v = at(views, i);
        const d = at(devices, i);
        expectBoxNear(designBox(slotOf(id), page), v.screen, 1, where(id));
        // The screen lies inside its device's body on the picture, and takes the display's corner.
        const body = {
          x: v.picture.x + d.body.x * v.s,
          y: v.picture.y + d.body.y * v.s,
          w: d.body.w * v.s,
          h: d.body.h * v.s,
        };
        const f = designBox(slotOf(id), page);
        expect(f.x, where(`${id} inside its body (left)`)).toBeGreaterThan(body.x);
        expect(f.x + f.w, where(`${id} inside its body (right)`)).toBeLessThan(body.x + body.w);
        expect(f.y, where(`${id} inside its body (top)`)).toBeGreaterThan(body.y);
        expect(f.y + f.h, where(`${id} inside its body (bottom)`)).toBeLessThan(body.y + body.h);
        near(
          parseFloat(getComputedStyle(slotOf(id)).borderTopLeftRadius),
          v.radius,
          0.6,
          where(`${id} corner`),
        );
      });
      const blocks = [...page.querySelectorAll<HTMLElement>("[data-caption-block]")];
      expect(blocks, where("two caption blocks")).toHaveLength(2);
      const [a, b] = blocks.map((el) => designBox(el, page)) as [
        ReturnType<typeof designBox>,
        ReturnType<typeof designBox>,
      ];
      near(a.h, b.h, 1, where("the two blocks one height"));
      expect(a.x + a.w, where("left block clear of the left phone")).toBeLessThanOrEqual(
        0.221 * 1280,
      );
      expect(b.x + b.w, where("right block inside the end margin")).toBeLessThanOrEqual(
        0.96 * 1280 + 1,
      );
      // A title is hand-broken (its string holds the break), so its two lines hold on any renderer; a caption block
      // ends inside the box its record gives, 2 px clear, where a label may wrap once more on another renderer.
      blocks.forEach((el, i) => {
        expect(
          linesOf(el.querySelector("[data-art-line]") as HTMLElement),
          where("a title on two lines"),
        ).toBe(2);
        const own = designBox(el, page);
        const box = designOf(at(content.blocks, i).box);
        expect(
          own.y + own.h,
          where(`caption block ${i + 1} ends inside its box, 2 px clear`),
        ).toBeLessThanOrEqual(box.y + box.h - 2);
      });
      break;
    }
    case "scene": {
      const rec = SCENE_ART[content.art];
      const art = page.querySelector<HTMLElement>("[data-scene-art]") as HTMLElement;
      expectArtOnFace(art, page, rec.image, where(content.art));
      const label = page.querySelectorAll<HTMLElement>(
        "[data-caption-block] [data-art-line]",
      )[1] as HTMLElement;
      // Design D-43 counts the badge's English label on four lines. Its widest line is 255.9 of the block's 256
      // px, so the wrap sits on the renderer: this Mac's Chromium sets three, CI's four (run 47504963099). The
      // English badge holds the design's count and its neighbour; every other label keeps its exact count, for each
      // is hand-broken (Thai) or sets 12 px or more inside its block (English: the count held from 12 px narrower
      // to 12 px wider on the page of 1280).
      const ranges: Record<typeof content.art, Record<"en" | "th", readonly [number, number]>> = {
        poster: { en: [2, 2], th: [2, 2] },
        panel: { en: [1, 1], th: [1, 1] },
        badge: { en: [3, 4], th: [3, 3] },
      };
      const range = ranges[content.art][words === TH ? "th" : "en"];
      const lines = linesOf(label);
      expect(lines, where(`the label's lines, at least ${range[0]}`)).toBeGreaterThanOrEqual(
        range[0],
      );
      expect(lines, where(`the label's lines, at most ${range[1]}`)).toBeLessThanOrEqual(range[1]);
      // The block ends inside the box its record gives (.17 high), 2 px clear, however the label wraps.
      const own = designBox(label.closest("[data-caption-block]") as HTMLElement, page);
      const box = designOf(content.block);
      expect(
        own.y + own.h,
        where("the caption block ends inside its box, 2 px clear"),
      ).toBeLessThanOrEqual(box.y + box.h - 2);
      break;
    }
    case "pair": {
      const card = page.querySelector<HTMLElement>("[data-share-card]") as HTMLElement;
      const captions = [...page.querySelectorAll<HTMLElement>("[data-art-line]")];
      const shareTitle = captions.find(
        (l) => l.textContent === words.orvCanvas.use.share,
      ) as HTMLElement;
      near(
        designBox(shareTitle, page).x,
        designBox(card, page).x,
        1,
        where("card caption on the card's edge"),
      );
      near(designBox(card, page).w, 300 * content.card.scale, 1, where("card width"));
      break;
    }
    case "print": {
      const halves = [...page.querySelectorAll<HTMLElement>("[data-print-half]")].map((el) =>
        designBox(el, page),
      );
      expect(
        halves.map((h) => [h.x, h.w]),
        where("halves"),
      ).toEqual([
        [0, 640],
        [640, 640],
      ]);
      for (const photo of page.querySelectorAll<HTMLElement>("[data-print-half] [data-photo]"))
        expect(getComputedStyle(photo).borderTopLeftRadius, where("square at the seam")).toBe(
          "0px",
        );
      break;
    }
    case "stationery": {
      const pieces = [...page.querySelectorAll<HTMLElement>("[data-piece-id]")];
      expect(
        pieces.map((el) => el.dataset.pieceId),
        where("pieces in drawing order"),
      ).toEqual(content.pieces.map((pc) => pc.id));
      content.pieces.forEach((pc, i) =>
        expectBoxNear(designBox(at(pieces, i), page), designOf(pc.box), 1, where(pc.id)),
      );
      for (const pc of content.pieces.filter((x) => x.glass)) {
        const el = page.querySelector<HTMLElement>(`[data-piece-id="${pc.id}"]`) as HTMLElement;
        expect(getComputedStyle(el).overflow, where(`${pc.id} clips its glass`)).toBe("hidden");
        expect(el.querySelectorAll("img"), where(`${pc.id} glass`)).toHaveLength(1);
      }
      break;
    }
    case "icons": {
      const tiles = [...page.querySelectorAll<HTMLElement>("[data-glyph]")];
      expect(
        tiles.map((t) => t.dataset.glyph),
        where("glyphs"),
      ).toEqual([...content.glyphs]);
      const stroke = content.table.map((r) => textOf(words, r.value.text))[1];
      for (const tile of tiles)
        expect(
          tile.querySelector("svg")?.getAttribute("stroke-width"),
          where(`${tile.dataset.glyph} stroke`),
        ).toBe(stroke);
      const xs = new Set(tiles.map((t) => Math.round(designBox(t, page).x)));
      const ys = new Set(tiles.map((t) => Math.round(designBox(t, page).y)));
      expect([xs.size, ys.size], where("4 columns, 4 rows")).toEqual([4, 4]);
      break;
    }
    case "motion": {
      const paths = [...page.querySelectorAll<SVGPathElement>("[data-arc]")];
      expect(paths, where("three arcs")).toHaveLength(content.arcs.length);
      content.arcs.forEach((arc, i) => {
        const sweep = durationMs(arc.duration);
        const t = (sweep * Math.PI) / 180;
        const want = [260 + arc.radius * Math.sin(t), 260 - arc.radius * Math.cos(t)];
        const nums = (at(paths, i).getAttribute("d") ?? "").trim().split(/\s+/).map(Number);
        const end = nums.slice(-2);
        near(at(end, 0), at(want, 0), 0.5, where(`arc ${sweep} end x`));
        near(at(end, 1), at(want, 1), 0.5, where(`arc ${sweep} end y`));
        const label = page.querySelector<HTMLElement>(`[data-arc-label="${sweep}"]`);
        expect(label?.textContent, where(`arc ${sweep} label`)).toBe(String(sweep));
      });
      break;
    }
    case "checks": {
      const checks = [...page.querySelectorAll<HTMLElement>("[data-open-check]")];
      expect(checks, where("four checks")).toHaveLength(4);
      for (const check of checks) {
        const ring = check.querySelector("path.ds-logo__ring") as SVGPathElement;
        expect(ring.getAttribute("d"), where("an open ring")).toBe(RING_110);
        expect(check.querySelectorAll("circle"), where("no closing dot")).toHaveLength(0);
        expect(getComputedStyle(ring).stroke, where("the disabled ring")).toBe(
          paintRgb("action.primary.disabled", "light"),
        );
      }
      // The four loops are the four checks of the record, in order, by their words; "Tested so far" holds the
      // two items a record backs (design 15.8) and no other, under its own label.
      expect(
        checks.map((c) => [...c.querySelectorAll("[data-art-line]")].at(-1)?.textContent),
        where("the four checks by name"),
      ).toEqual(content.checks.map((c) => textOf(words, c.name.text)));
      expect(page.querySelectorAll("[data-tested-item]"), where("tested so far")).toHaveLength(2);
      expect(
        [...page.querySelectorAll("[data-tested-item]")].map((el) => el.textContent),
        where("tested so far holds the two backed items"),
      ).toEqual(content.tested.items.map((item) => textOf(words, item.text)));
      expect(page.textContent, where("tested so far label")).toContain(
        textOf(words, content.tested.label.text),
      );
      break;
    }
    default:
      break;
  }
}

/**
 * The live parts of pages 36 and 38 to 42 (rows 21, 23 to 25 and 36, design 15.7), on top of `expectLiveFrames`
 * (the frames, their modes, their boxes, their scale, their images): what each frame holds. The phone tile and the
 * left phone carry the board screen with its one lime intent button under the clock and the pill; page 38's board
 * carries the command sheet, and its two printed values equal the frame's own resolved glass tokens; page 39 draws a
 * notification with a violet live button, the window's tab bar and a command sheet of three rows; page 40 the browser
 * window; page 41 the home screen with the app at its grid cell; page 42 the landing in the page's language.
 */
function expectUseFrames(page: HTMLElement, record: BookPageRecord, words: Messages) {
  const where = (what: string) => `page ${record.n} ${what}`;
  const lang = words === TH ? "th" : "en";
  const count = (el: Element, selector: string) => el.querySelectorAll(selector).length;
  const clockAndPill = (f: HTMLElement, name: string) => {
    expect(f.querySelector("[data-clock]")?.textContent, where(`${name} clock`)).toBe(CLOCK);
    expect(count(f, "[data-island]"), where(`${name} pill`)).toBe(1);
  };
  const oneIntent = (f: HTMLElement, name: string) => {
    expect(count(f, ".ds-button[data-variant='intent']"), where(`${name} intent`)).toBe(1);
    expectIntentLime(f.querySelector(".ds-button[data-variant='intent']") as HTMLElement, name);
  };
  const sheetRows = (f: HTMLElement, name: string, ids: readonly string[]) => {
    const sheets = f.querySelectorAll<HTMLElement>(".ds-command");
    expect(sheets, where(`${name} one command sheet`)).toHaveLength(1);
    const sheet = sheets[0] as HTMLElement;
    const rows = [...sheet.querySelectorAll<HTMLElement>("[data-command]")];
    expect(
      rows.map((r) => r.dataset.command),
      where(`${name} rows are the registry's`),
    ).toEqual(ids);
    expect(
      rows.map((r) => r.firstElementChild?.textContent),
      where(`${name} labels are the registry's`),
    ).toEqual(ids.map((id) => commandById(id as never).label[lang]));
    expect(
      rows.map((r) => r.hasAttribute("data-active")),
      where(`${name} the first row is active`),
    ).toEqual(rows.map((_, i) => i === 0));
    expect(count(sheet, ".ds-command__kbd"), where(`${name} a key for each row that has one`)).toBe(
      ids.filter((id) => commandById(id as never).shortcuts.length > 0).length,
    );
    expect(count(sheet, ".ds-command__field .ds-kbd"), where(`${name} Esc`)).toBe(1);
    expect(sheet.querySelector(".ds-command__input")?.textContent, where(`${name} field`)).toBe(
      words.commandMenu.placeholderCommands,
    );
    expect(sheet.querySelector(".ds-command__heading")?.textContent, where(`${name} group`)).toBe(
      words.commandMenu.scope.board,
    );
    // The book moves nothing: the sheet is laid in place, with no transform and no animation of its own.
    const cs = getComputedStyle(sheet);
    expect([cs.transform, cs.animationName, cs.position], where(`${name} laid in place`)).toEqual([
      "none",
      "none",
      "absolute",
    ]);
    return sheet;
  };
  const content = record.content;
  switch (content?.kind) {
    case "glance": {
      const f = frameOf(page, "F36");
      oneIntent(f, "F36");
      clockAndPill(f, "F36");
      expect(count(f, ".react-flow__node"), where("F36 board nodes")).toBeGreaterThan(0);
      const tile = page.querySelector<HTMLElement>('[data-tile="T5"]') as HTMLElement;
      const t = designBox(tile, page);
      const b = designBox(f, page);
      expect(b.x, where("F36 inside its tile (left)")).toBeGreaterThanOrEqual(t.x - 0.5);
      expect(b.x + b.w, where("F36 inside its tile (right)")).toBeLessThanOrEqual(t.x + t.w + 0.5);
      expect(b.y, where("F36 inside its tile (top)")).toBeGreaterThanOrEqual(t.y - 0.5);
      expect(b.y + b.h, where("F36 inside its tile (bottom)")).toBeLessThanOrEqual(t.y + t.h + 0.5);
      break;
    }
    case "glass": {
      const f = frameOf(page, "F38");
      expect(count(f, ".react-flow__node"), where("F38 board nodes")).toBeGreaterThanOrEqual(6);
      expect(count(f, "[data-clock], [data-island]"), where("F38 is not a phone")).toBe(0);
      // The two printed values equal the frame's own resolved glass tokens, the numbers of row 23.
      const scope = f.querySelector("[data-design-profile]") as HTMLElement;
      const blur = custom(scope, "--ds-elevation-glass-blur");
      const opacity = custom(scope, "--ds-elevation-glass-opacity");
      const cells = [...page.querySelectorAll("[data-spec-table] > div")].map(
        (row) => row.lastElementChild?.textContent,
      );
      expect(cells.slice(0, 2), where("blur and opacity equal the frame's tokens")).toEqual([
        `${parseFloat(blur)} px`,
        `${Math.round(parseFloat(opacity) * 100)}%`,
      ]);
      expect(cells.slice(0, 2), where("blur and opacity read 20 px and 88%")).toEqual([
        "20 px",
        "88%",
      ]);
      const ids = surfaceCommands("command-menu")
        .filter((c) => c.scope === "board")
        .map((c) => c.id);
      const sheet = sheetRows(f, "F38", ids);
      // The sheet lies over the board at left 170, top 78 and width 640 of the frame's 980, under its 520 limit.
      const fb = designBox(f, page);
      const sb = designBox(sheet, page);
      const k = fb.w / 980;
      near(sb.x - fb.x, 170 * k, 1, where("the sheet's start"));
      near(sb.y - fb.y, 78 * k, 1, where("the sheet's top"));
      near(sb.w, 640 * k, 1, where("the sheet's width"));
      expect(sb.h, where("the sheet's height")).toBeLessThanOrEqual(520 * k + 1);
      break;
    }
    case "moments": {
      const a = frameOf(page, "F39-A");
      expect(count(a, ".ds-button"), where("F39-A one button")).toBe(1);
      const see = buttonOf(a, "primary");
      expect(see.textContent, where("F39-A button")).toBe(copyOf(words, "book.moments.see"));
      expect(
        custom(see, "--ds-action-primary"),
        where("F39-A button resolves the light violet"),
      ).toBe("#7a22c7");
      expect(getComputedStyle(see).backgroundColor, where("F39-A button is violet")).toBe(
        hexRgb("#7A22C7"),
      );
      const text = a.textContent ?? "";
      for (const word of [BRAND_NAME, copyOf(words, "book.moments.now"), NOTIFICATION_SAMPLE])
        expect(text, where(`F39-A says ${word}`)).toContain(word);
      near(
        designBox(a.querySelector("[data-app-tile]") as Element, page).w,
        69,
        1,
        where("F39-A tile"),
      );
      const b = frameOf(page, "F39-B");
      expect(b.querySelector("[data-browser-tab]")?.textContent, where("F39-B tab")).toContain(
        BRAND_NAME,
      );
      expect(b.textContent, where("F39-B address")).toContain(ADDRESS);
      expect(count(b, ".ds-button"), where("F39-B holds no button")).toBe(0);
      const d = content.tiles.find((t) => t.id === "D");
      const sheet = sheetRows(frameOf(page, "F39-D"), "F39-D", d?.rows ?? []);
      // Row 23's words, as the page gives them: the record's order is not the only witness of it.
      expect(
        [...sheet.querySelectorAll("[data-command]")].map((r) => r.firstElementChild?.textContent),
        where("F39-D rows in the order of row 23"),
      ).toEqual(
        words === TH
          ? ["เพิ่ม node", "ค้นหาบนกระดาน", "ซูมให้เห็นทั้งกระดาน"]
          : ["Add node", "Search the board", "Zoom to fit"],
      );
      expect(count(frameOf(page, "F39-D"), "[aria-disabled]"), where("F39-D rows all on")).toBe(0);
      break;
    }
    case "screen": {
      if (content.piece) {
        const f = frameOf(page, "F40");
        expect(count(f, "[data-browser]"), where("F40 the window")).toBe(1);
        expect(count(f, ".react-flow__node"), where("F40 board nodes")).toBeGreaterThanOrEqual(6);
        expect(f.querySelector("[data-browser-tab]")?.textContent, where("F40 tab")).toContain(
          BRAND_NAME,
        );
        // The browser bleeds off the tile's end, as the window piece's does: clipped, not scaled.
        const tile = designOf(content.frame);
        const b = designBox(f, page);
        expect(b.x + b.w, where("F40 bleeds off the tile's end")).toBeGreaterThan(tile.x + tile.w);
      } else {
        const f = frameOf(page, "F42");
        oneIntent(f, "F42");
        expect(
          f.querySelector("[lang]")?.getAttribute("lang"),
          where("F42 follows the canvas's language"),
        ).toBe(lang);
        expect(count(f, "[data-clock], [data-island]"), where("F42 is not a phone")).toBe(0);
      }
      break;
    }
    case "phones": {
      const left = frameOf(page, "F41-L");
      oneIntent(left, "F41-L");
      clockAndPill(left, "F41-L");
      expect(count(left, ".react-flow__node"), where("F41-L board nodes")).toBeGreaterThan(0);
      const right = frameOf(page, "F41-R");
      expect(count(right, ".ds-button"), where("F41-R holds no button")).toBe(0);
      clockAndPill(right, "F41-R");
      expect(count(right, "[data-home-screen]"), where("F41-R the home screen")).toBe(1);
      // The app sits at its grid cell: col 1, row 1 of the icon piece's grid, in design px of the 390 wide screen.
      const icon = PIECES.find((pc) => pc.id === "icon")?.content;
      if (icon?.kind !== "icon") throw new Error("no icon piece");
      const rb = designBox(right, page);
      const k = rb.w / 390;
      const app = designBox(right.querySelector("[data-app-icon]") as Element, page);
      near(
        app.x - rb.x,
        (icon.grid.start + icon.app.col * icon.grid.pitch[0]) * k,
        1,
        where("the app's column"),
      );
      near(
        app.y - rb.y,
        (icon.grid.top + icon.app.row * icon.grid.pitch[1]) * k,
        1,
        where("the app's row"),
      );
      near(app.w, icon.grid.icon * k, 1, where("the app's size"));
      expect(right.textContent, where("F41-R names the app")).toContain(BRAND_NAME);
      break;
    }
    default:
      break;
  }
}

// ---- the Colour and type part (ORV-331, ORV-323 rows 17 to 20 and 31)

/** The content of a page, narrowed to its layout. */
function contentOfPage<K extends BookContent["kind"]>(
  record: BookPageRecord,
  kind: K,
): Extract<BookContent, { kind: K }> {
  if (record.content?.kind !== kind) throw new RangeError(`page ${record.n} holds no ${kind}`);
  return record.content as Extract<BookContent, { kind: K }>;
}

/** An `rgb(r, g, b)` colour as `#RRGGBB`, so a computed colour can be read against a hex. */
function rgbHex(rgb: string): string {
  const [r, g, b] = (rgb.match(/\d+(?:\.\d+)?/g) ?? []).map(Number) as [number, number, number];
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/**
 * Page 27 (row 17): the three fields are in the ratio 60 : 30 : 10 within 0.5 design px, the numerals
 * stand on one top and the roles on another, and the stack is its own width.
 */
function expectProportion(page: HTMLElement) {
  const fields = [...page.querySelectorAll<HTMLElement>("[data-proportion] > [data-share]")];
  expect(
    fields.map((f) => f.dataset.share),
    "page 27 fields",
  ).toEqual(["60", "30", "10"]);
  const [w60, w30, w10] = fields.map((f) => designBox(f, page).w) as [number, number, number];
  expect(Math.abs(w60 - 6 * w10), `60 is ${w60} wide, 10 is ${w10}`).toBeLessThanOrEqual(0.5);
  expect(Math.abs(w30 - 3 * w10), `30 is ${w30} wide, 10 is ${w10}`).toBeLessThanOrEqual(0.5);
  const tops = (selector: string) =>
    fields.map((f) => designBox(f.querySelector(selector) as HTMLElement, page).y);
  const numerals = tops("[data-k]");
  expect(Math.max(...numerals) - Math.min(...numerals), "numerals share one top").toBeLessThan(0.5);
  const stack = page.querySelector<HTMLElement>("[data-stack]") as HTMLElement;
  expect(Math.abs(designBox(stack, page).w - 0.092 * 1280), "the stack's width").toBeLessThan(1);
}

/**
 * Page 29 (row 18): each field's computed ground and its ratio's ink are the paints of its pair, and the
 * ratio shown is the contrast of those two computed colours, so what is drawn is what is computed. The
 * six read 7.3, 16.4, 6.6, 6.1, 14.7 and 7.0; the note's two keys are two lines (the label alone is one).
 */
function expectContrastPage(page: HTMLElement, record: BookPageRecord, words: Messages) {
  const { pairs } = contentOfPage(record, "contrast");
  const fields = [...page.querySelectorAll<HTMLElement>("[data-panel]")];
  expect(fields, "six fields").toHaveLength(6);
  const shown: string[] = [];
  pairs.forEach((pair, i) => {
    const field = at(fields, i);
    const ratio = page.querySelector<HTMLElement>(`[data-pair="${pair.n}"] [data-ratio] [data-k]`);
    expect(ratio, `pair ${pair.n} ratio`).not.toBeNull();
    const ground = getComputedStyle(field).backgroundColor;
    const ink = getComputedStyle(ratio as HTMLElement).color;
    expect(ground, `pair ${pair.n} ground`).toBe(paintRgb(pair.flood.token, pair.flood.mode));
    expect(ink, `pair ${pair.n} ratio ink`).toBe(paintRgb(pair.fg.token, pair.fg.mode));
    const computed = contrastRatio(rgbHex(ink), rgbHex(ground));
    expect(ratio?.textContent, `pair ${pair.n} reads its drawn pair`).toBe(
      (computed ?? 0).toFixed(1),
    );
    shown.push(ratio?.textContent ?? "");
  });
  expect(shown, "the six ratios").toEqual(["7.3", "16.4", "6.6", "6.1", "14.7", "7.0"]);
  const text = page.textContent ?? "";
  expect(text, "the computed label").toContain(copyOf(words, "book.contrast.computed"));
  expect(text, "the note").toContain(copyOf(words, "book.contrast.needs"));
  const label = [...page.querySelectorAll<HTMLElement>("[data-art-line]")].find(
    (l) => l.textContent === copyOf(words, "book.contrast.computed"),
  ) as HTMLElement;
  expect(designBox(label, page).h, "the label is its own line").toBeLessThan(26);
}

/** Page 30 (row 19): each of the six dots is drawn in the colour printed beside it. */
function expectDarkSetPage(page: HTMLElement, record: BookPageRecord) {
  const { rows } = contentOfPage(record, "darkset");
  const dots = [...page.querySelectorAll<HTMLElement>("[data-darkset-row]")];
  expect(dots, "six rows").toHaveLength(6);
  const typed = ["#16151D", "#1E1D26", "#F2F1EC", "#A9A7B3", "#B07FEE", "#D9F66F"];
  dots.forEach((row, i) => {
    const printed = [...row.querySelectorAll<HTMLElement>("[data-art-line]")].at(-1)?.textContent;
    const drawn = rgbHex(
      getComputedStyle(row.querySelector("[data-dot]") as HTMLElement).backgroundColor,
    );
    expect(printed, `row ${i + 1} prints its paint's hex`).toBe(dotHex(at(rows, i).dot));
    expect(drawn, `row ${i + 1} dot is the printed colour`).toBe(printed);
    expect(printed, `row ${i + 1} reads the sheet's hex`).toBe(at(typed, i));
  });
}

/**
 * The baseline of a line: the bottom of a zero size inline box put at its start, which sits on the
 * baseline. The probe is removed again.
 */
function baselineOf(line: HTMLElement): number {
  const probe = document.createElement("span");
  probe.style.cssText = "display:inline-block;width:0;height:0";
  line.prepend(probe);
  const bottom = probe.getBoundingClientRect().bottom;
  probe.remove();
  return bottom;
}

/**
 * Page 33 (row 20): each specimen is drawn through the type token of its step, so its computed size
 * is the step's (56, 32, 24, 20, 16, 14) and its computed leading the step's times that size for steps 1
 * to 5; step 6 keeps the label 14 / 1.6 and is drawn at the 14 px step's own 1.7 (23.8 px), asserted
 * as the known difference so a change of the token is seen. No letter-spacing and no text-transform
 * on a specimen; each is one line on the baseline of its name; the flag's two labels are on the page.
 */
function expectScalePage(page: HTMLElement, record: BookPageRecord, words: Messages) {
  const { rows } = contentOfPage(record, "scale");
  const drawn = [...page.querySelectorAll<HTMLElement>("[data-scale-row]")];
  expect(drawn, "six steps").toHaveLength(6);
  const sizes = [56, 32, 24, 20, 16, 14];
  drawn.forEach((row, i) => {
    const lines = [...row.querySelectorAll<HTMLElement>("[data-art-line]")];
    const [name, , specimen] = lines as [HTMLElement, HTMLElement, HTMLElement];
    const style = getComputedStyle(specimen);
    const px = at(sizes, i);
    expect(parseFloat(style.fontSize), `step ${i + 1} size`).toBe(px);
    if (i < 5) {
      expect(parseFloat(style.lineHeight), `step ${i + 1} leading`).toBeCloseTo(
        px * at(rows, i).leading,
        1,
      );
    } else {
      expect(
        parseFloat(style.lineHeight),
        "step 6 is drawn at body-sm's 1.7, not the label's 1.6",
      ).toBeCloseTo(px * 1.7, 1);
      expect(at(rows, i).leading).toBe(1.6);
    }
    expect(["normal", "0px"], `step ${i + 1} letter-spacing`).toContain(style.letterSpacing);
    expect(style.textTransform, `step ${i + 1} text-transform`).toBe("none");
    // R-S2-5 (design 15.10): the name is `label-md`, 14 px at weight 500, over its value, 14 px at
    // weight 400 (`code-md`): one size, the name heavier, so the name reads first. Both fit the label block (.110).
    const nameStyle = getComputedStyle(name);
    const valueStyle = getComputedStyle(lines[1] as HTMLElement);
    expect(nameStyle.fontSize, `step ${i + 1} name size`).toBe("14px");
    expect(nameStyle.fontWeight, `step ${i + 1} name weight`).toBe("500");
    expect(valueStyle.fontSize, `step ${i + 1} value size`).toBe("14px");
    expect(valueStyle.fontWeight, `step ${i + 1} value weight`).toBe("400");
    expect(nameStyle.letterSpacing, `step ${i + 1} name letter-spacing`).toMatch(/^(normal|0px)$/);
    const text = document.createRange();
    text.selectNodeContents(name);
    expect(
      text.getBoundingClientRect().width,
      `step ${i + 1} name inside the label block`,
    ).toBeLessThanOrEqual(0.11 * page.getBoundingClientRect().width + 0.5);
    // One line: the box less its own top and bottom padding (a display step pads its top) is one line high.
    expect(
      designBox(specimen, page).h - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom),
      `step ${i + 1} is one line`,
    ).toBeLessThanOrEqual(parseFloat(style.lineHeight) + 1);
    expect(
      Math.abs(baselineOf(specimen) - baselineOf(name)),
      `step ${i + 1} specimen and name share a baseline`,
    ).toBeLessThanOrEqual(1);
  });
  const text = page.textContent ?? "";
  expect(text, "under review").toContain(copyOf(words, "book.scale.underReview"));
  // A Thai hand break is a "\n" in the string and in the page's text: both are read without it.
  expect(text.replaceAll("\n", ""), "the flag").toContain(
    copyOf(words, "book.scale.flag").replaceAll("\n", ""),
  );
}

// ---- the brand book's look points (ORV-329 S2-1 to S2-4, S3-2 to S3-5 and M1)

/**
 * The top of `word` inside `phrase` where `phrase` stands in `root`'s text, as a range reads it, so two words that
 * a no-break space ties are shown to share one line (a renderer that breaks between them gives two tops). The
 * check is a shared top, never a count of lines, so it holds on the local Chrome and on the CI runner alike.
 */
function wordTop(root: Element, phrase: string, word: string): number {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    // A no-break space and a plain one are the same length, so the phrase is found either way and the play reads
    // where the line breaks, not which space the string holds (the strings test holds the space).
    const text = (n.textContent ?? "").replaceAll("\u00a0", " ");
    const plain = phrase.replaceAll("\u00a0", " ");
    const i = text.indexOf(plain);
    if (i < 0) continue;
    const from = i + plain.indexOf(word);
    const range = document.createRange();
    range.setStart(n, from);
    range.setEnd(n, from + word.length);
    return range.getBoundingClientRect().top;
  }
  throw new RangeError(`"${phrase}" is not in the text of ${root.tagName}`);
}

/** Two words of one phrase stand on one line: their range tops differ by less than 2 px, a line being 20 px or more. */
function expectOneLineTop(root: Element, phrase: string, a: string, b: string, what: string) {
  expect(
    Math.abs(wordTop(root, phrase, a) - wordTop(root, phrase, b)),
    `${what}: "${a}" and "${b}" share a line top`,
  ).toBeLessThan(2);
}

/** The artwork lines of `page` whose text is exactly `text`. */
const linesWith = (page: Element, text: string) =>
  [...page.querySelectorAll<HTMLElement>("[data-art-line]")].filter((l) => l.textContent === text);

/**
 * R1-F1 (ORV-329): a board's credit stands clear of the rounded corner that clips it. From the credit
 * walk up to the first ancestor with a rounded end corner that clips (a present board, the browser
 * window, the glass frame); the credit's end is at least that radius, drawn at the page's scale, in
 * from the clip's end. A page with no credit has nothing to read.
 */
function expectCreditClearOfCorner(page: HTMLElement, n: number) {
  for (const credit of page.querySelectorAll<HTMLElement>(".react-flow__attribution")) {
    let clip = credit.parentElement;
    while (clip) {
      const style = getComputedStyle(clip);
      if (parseFloat(style.borderBottomRightRadius) > 0 && style.overflow !== "visible") break;
      clip = clip.parentElement;
    }
    if (!clip) continue;
    const scale = clip.getBoundingClientRect().width / clip.offsetWidth;
    const radius = parseFloat(getComputedStyle(clip).borderBottomRightRadius) * scale;
    expect(
      clip.getBoundingClientRect().right - credit.getBoundingClientRect().right,
      `page ${n} credit clears its clip's corner`,
    ).toBeGreaterThanOrEqual(radius - 0.5);
  }
}

/**
 * Pages 28, 32, 33, 34, 37, 39 and 51 after the look points of ORV-329 (k is the page's width over 1280):
 * S2-1 the chip stands 10k or more from its first glyph and "near" and "1.4" share a line; S2-2 the three version
 * keys start on one edge within 0.5; S2-3 "and" and "code." share a line; S2-4 every rule row of page 34 ends by
 * .888 of the page's height plus 0.5; S3-2 page 39's tile B slot ends at its toolbar's foot within 0.5k; S3-4 the
 * lead of page 37 stands 27.4k plus or minus 1.5k under its heading in both languages; S3-5 "and" and "WIPO" share a line.
 */
function expectBookLookPoints(page: HTMLElement, record: BookPageRecord, words: Messages) {
  const n = record.n;
  const k = page.getBoundingClientRect().width / 1280;
  const english = words === EN;
  expectCreditClearOfCorner(page, n);
  if (n === 28) {
    const keys = [...page.querySelectorAll<HTMLElement>("li > span.font-mono")].filter((el) =>
      /^v1(\.\d)?$/.test(el.textContent ?? ""),
    );
    expect(
      keys.map((el) => el.textContent),
      "page 28 shows the three version keys",
    ).toEqual(["v1", "v1.1", "v1.2"]);
    const lefts = keys.map((el) => el.getBoundingClientRect().left);
    expect(Math.max(...lefts) - Math.min(...lefts), "page 28 keys start on one edge").toBeLessThan(
      0.5,
    );
  }
  if (n === 33) {
    const flag = page.querySelector<HTMLElement>("[data-scale-flag]") as HTMLElement;
    const chip = flag.querySelector<HTMLElement>("[data-chip]") as HTMLElement;
    const line = flag.querySelector<HTMLElement>("[data-art-line]") as HTMLElement;
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT, {
      acceptNode: (t) =>
        chip.contains(t) || !/\S/.test(t.textContent ?? "")
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT,
    });
    const first = walker.nextNode() as Text;
    const at0 = (first.textContent ?? "").search(/\S/);
    const glyph = document.createRange();
    glyph.setStart(first, at0);
    glyph.setEnd(first, at0 + 1);
    expect(
      glyph.getBoundingClientRect().left - chip.getBoundingClientRect().right,
      "page 33 chip to first glyph",
    ).toBeGreaterThanOrEqual(10 * k);
    if (english) expectOneLineTop(line, "near\u00a01.4", "near", "1.4", "page 33");
    else expectOneLineTop(line, "ราว\u00a01.4", "ราว", "1.4", "page 33");
  }
  if (n === 32 && english) expectOneLineTop(page, "and\u00a0code.", "and", "code.", "page 32");
  if (n === 34) {
    const rows = [...page.querySelectorAll<HTMLElement>("[data-thai-rule]")];
    expect(rows, "page 34 draws five rule rows").toHaveLength(5);
    for (const row of rows) {
      const box = designBox(row, page);
      expect(
        box.y + box.h,
        `page 34 row ${row.dataset.thaiRule} ends in the body`,
      ).toBeLessThanOrEqual(0.888 * 800 + 0.5);
    }
  }
  if (n === 37 && record.content?.kind === "keyvisual") {
    const [heading] = linesWith(page, textOf(words, record.content.heading.text));
    const [lead] = linesWith(page, textOf(words, record.content.lead.text));
    expect(heading && lead, "page 37 shows its heading and its lead").toBeTruthy();
    const gap =
      designBox(lead as HTMLElement, page).y -
      (designBox(heading as HTMLElement, page).y + designBox(heading as HTMLElement, page).h);
    expect(
      Math.abs(gap - 27.4),
      `page 37 lead under heading, gap ${gap.toFixed(1)}`,
    ).toBeLessThanOrEqual(1.5);
  }
  if (n === 39) {
    const slot = page.querySelector<HTMLElement>('[data-frame-slot="F39-B"]') as HTMLElement;
    const bar = slot.querySelector<HTMLElement>("[data-browser-toolbar]") as HTMLElement;
    expect(
      Math.abs(slot.getBoundingClientRect().bottom - bar.getBoundingClientRect().bottom),
      "page 39 tile B ends at its toolbar's foot",
    ).toBeLessThanOrEqual(0.5 * k);
  }
  if (n === 51 && english) expectOneLineTop(page, "and\u00a0WIPO", "and", "WIPO", "page 51");
}

/**
 * M1 (ORV-329): on a page whose scene is missing the missing line stands on the frame's start edge (51.2k within 0.5k)
 * and ends by the body's foot (710.4k plus 0.5), and its box meets neither the footer nor a title of the page.
 */
function expectMissingLinePlaced(
  page: HTMLElement,
  id: string,
  titles: readonly string[],
  what: string,
) {
  const k = page.getBoundingClientRect().width / 1280;
  const photo = page.querySelector<HTMLElement>(`[data-photo="${id}"]`) as HTMLElement;
  const tag = [...photo.querySelectorAll("span")].find((el) => el.textContent === id);
  const line = tag?.parentElement;
  expect(line, `${what} draws the missing line`).toBeTruthy();
  const box = (line as HTMLElement).getBoundingClientRect();
  const p = page.getBoundingClientRect();
  expect(
    Math.abs(box.left - p.left - 51.2 * k),
    `${what} line on the start edge`,
  ).toBeLessThanOrEqual(0.5 * k);
  expect(box.bottom - p.top, `${what} line ends by the body's foot`).toBeLessThanOrEqual(
    710.4 * k + 0.5,
  );
  const meets = (el: Element) => {
    const r = el.getBoundingClientRect();
    return r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top;
  };
  const footer = page.querySelector("[data-furniture='bottom']") as Element;
  expect(meets(footer), `${what} line clear of the footer`).toBe(false);
  for (const title of titles) {
    const found = linesWith(page, title);
    expect(found.length, `${what} shows the title "${title}"`).toBeGreaterThan(0);
    for (const el of found) expect(meets(el), `${what} line clear of "${title}"`).toBe(false);
  }
}

// ---- the live parts of pages 28, 30 and 31 (ORV-331, ORV-323 rows 17, 19, 34 and 36, design 14.6)

/**
 * The one intent button of pages 30, 31, 36 (the phone tile's board screen), 41 (the board screen) and 42 (the
 * landing), five in the book (row 36); no other page holds one.
 */
const INTENT_BUTTONS: Readonly<Record<number, number>> = { 30: 1, 31: 1, 36: 1, 41: 1, 42: 1 };

/** The modes of the live frames of 28, 30, 31, 36 and 38 to 42, as rows 19, 23 to 25 and 34 give them (read against the records too). */
const FRAME_MODES: Readonly<Record<number, readonly string[]>> = {
  28: ["dark"],
  30: ["dark"],
  31: ["light", "dark", "light"],
  36: ["dark"],
  38: ["dark"],
  39: ["light", "dark", "dark"],
  40: ["dark"],
  41: ["dark", "light"],
  42: ["dark"],
};

function frameOf(page: HTMLElement, id: LiveFrameId): HTMLElement {
  const frame = page.querySelector<HTMLElement>(`[data-frame-id="${id}"]`);
  expect(frame, `frame ${id}`).not.toBeNull();
  return frame as HTMLElement;
}

/**
 * The live frames of a page of the Colour and type part (rows 17, 19 and 34): the frames the page's
 * record names and no others, each in its own mode of the profile `orivilo`, `inert` and hidden from
 * assistive tech, with no image, no CSS `url()` and the box the record gives, in design px.
 */
function expectLiveFrames(page: HTMLElement, record: BookPageRecord) {
  const n = record.n;
  const records = LIVE_FRAMES.filter((f) => f.page === n);
  // The book's frames carry an id: the landing on page 42 draws two frames of its own inside F42 (its board and
  // its guidebook), which are the landing's parts and not frames of the book.
  const frames = [...page.querySelectorAll<HTMLElement>("[data-live-frame][data-frame-id]")];
  expect(
    frames.map((f) => f.dataset.frameId),
    `page ${n} live frames`,
  ).toEqual(records.map((f) => f.id));
  expect(
    records.map((f) => f.mode),
    `page ${n} frame modes of the records`,
  ).toEqual(FRAME_MODES[n] ?? []);
  records.forEach((rec, i) => {
    const frame = at(frames, i);
    const boundary = frame.querySelector<HTMLElement>("[data-design-profile]");
    expect(boundary?.dataset.mode, `${rec.id} mode`).toBe(rec.mode);
    expect(boundary?.dataset.designProfile, `${rec.id} profile`).toBe("orivilo");
    expect(inertAndHidden(frame), `${rec.id} is inert and hidden`).toBe(true);
    // No image in a frame but the landing's band photograph (row 24): page 42's one `img`, `direction-making`.
    expect(
      [...frame.querySelectorAll("img, picture, svg image")].map((el) =>
        el instanceof HTMLImageElement ? idOfImage(el) : el.tagName,
      ),
      `${rec.id} holds no image but the band`,
    ).toEqual(rec.id === "F42" ? ["direction-making"] : []);
    // The tree inside is laid out at the design width, shown at the record's scale (a frame's own scale, not the page's).
    const inner = boundary?.querySelector<HTMLElement>(":scope > div") as HTMLElement;
    const pageScale = page.getBoundingClientRect().width / 1280;
    near(
      inner.getBoundingClientRect().width / inner.offsetWidth / pageScale,
      rec.scale,
      0.002,
      `${rec.id} scale`,
    );
    // CSS images only: the board's own dot pattern is an SVG paint reference (`fill="url(#...)"`), not an image.
    const cssImages = [frame, ...frame.querySelectorAll<HTMLElement>("*")].filter((el) => {
      const cs = getComputedStyle(el);
      return [cs.backgroundImage, cs.maskImage, cs.borderImageSource, cs.listStyleImage].some((v) =>
        /url\(/.test(v),
      );
    });
    expect(cssImages.length, `${rec.id} holds no CSS url()`).toBe(0);
    const box = designBox(frame, page);
    const want = {
      x: rec.box.x * 1280,
      y: rec.box.y * 800,
      w: rec.box.w * 1280,
      h: rec.box.h * 800,
    };
    for (const key of ["x", "y", "w", "h"] as const)
      expect(Math.abs(box[key] - want[key]), `${rec.id} ${key}`).toBeLessThanOrEqual(1.5);
  });
}

/** The centre of a box in design px. */
const centreOf = (el: Element, page: Element) => {
  const b = designBox(el, page);
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
};

/**
 * Page 28 (row 17, design D-28 and 14.6): two live nodes, the palette and the history, in the boxes the
 * design gives; three wires, each from the middle of a reason card's end edge to the centre of its
 * port on the palette node (read from the live handle, within 1.5 design px) with level ends; one
 * dashed connector upright at x .700 from the palette's bottom to the history's top.
 */
function expectWhyPage(page: HTMLElement) {
  const frame = frameOf(page, "F28");
  const nodes = [...frame.querySelectorAll<HTMLElement>(".react-flow__node")];
  expect(
    nodes.map((el) => el.dataset.id),
    "two live nodes",
  ).toEqual(["c-pal", "c-hist"]);
  expect(frame.querySelectorAll(".ds-node"), "two CanvasNodes").toHaveLength(2);
  expect(
    getComputedStyle(frame.querySelector(".ds-board__mode") as Element).display,
    "the View only badge is hidden, as on page 12",
  ).toBe("none");
  const [pal, hist] = nodes.map((el) => designBox(el, page)) as [
    ReturnType<typeof designBox>,
    ReturnType<typeof designBox>,
  ];
  const near = (got: number, want: number, what: string) =>
    expect(Math.abs(got - want), `${what}: ${got} against ${want}`).toBeLessThanOrEqual(2);
  near(pal.x, 0.44 * 1280, "the palette node's x");
  near(pal.y, 0.208 * 800, "the palette node's y");
  near(pal.w, 0.52 * 1280, "the palette node's width");
  expect(pal.h, "the palette node is at most .420 high").toBeLessThanOrEqual(0.42 * 800 + 1);
  near(hist.x, 0.44 * 1280, "the history node's x");
  near(hist.y, 0.703 * 800, "the history node's y");
  near(hist.w, 0.52 * 1280, "the history node's width");
  expect(hist.h, "the history node is at most .183 high").toBeLessThanOrEqual(0.183 * 800 + 1);
  expect(hist.y + hist.h, "the history node ends at or above .888").toBeLessThanOrEqual(
    0.888 * 800 + 1,
  );
  expect(pal.y + pal.h, "the nodes do not touch").toBeLessThan(hist.y);

  const palEl = at(nodes, 0);
  const wires = [...page.querySelectorAll<SVGPathElement>("[data-wire]")];
  expect(wires.length, "three wires").toBe(3);
  wires.forEach((wire, i) => {
    const handle = palEl.querySelector(`.react-flow__handle[data-handleid="in-r${i + 1}"]`);
    expect(handle, `port in-r${i + 1} of the palette node`).not.toBeNull();
    const card = page.querySelector(`[data-why-card="${i}"]`) as Element;
    const cardBox = designBox(card, page);
    const total = wire.getTotalLength();
    const start = wire.getPointAtLength(0);
    const end = wire.getPointAtLength(total);
    const port = centreOf(handle as Element, page);
    expect(Math.abs(end.x - port.x), `wire ${i + 1} ends on its port (x)`).toBeLessThanOrEqual(1.5);
    expect(Math.abs(end.y - port.y), `wire ${i + 1} ends on its port (y)`).toBeLessThanOrEqual(1.5);
    expect(
      Math.abs(start.x - (cardBox.x + cardBox.w)),
      `wire ${i + 1} starts on the card's end edge`,
    ).toBeLessThanOrEqual(1.5);
    expect(
      Math.abs(start.y - (cardBox.y + cardBox.h / 2)),
      `wire ${i + 1} starts mid-edge`,
    ).toBeLessThanOrEqual(1.5);
    // A cubic with level ends: both control points at the middle x, on the end heights.
    const [x1, y1, cx1, cy1, cx2, cy2, x2, y2] = (
      (wire.getAttribute("d") ?? "").match(/-?\d+(?:\.\d+)?/g) ?? []
    ).map(Number) as [number, number, number, number, number, number, number, number];
    expect([cx1, cx2], `wire ${i + 1} control points at the middle x`).toEqual([
      (x1 + x2) / 2,
      (x1 + x2) / 2,
    ]);
    expect([cy1, cy2], `wire ${i + 1} ends are level`).toEqual([y1, y2]);
    expect(wire.getAttribute("stroke-width"), `wire ${i + 1} width`).toBe("1.5");
    const dot = page.querySelector(`[data-wire-dot="${i}"]`);
    expect(dot?.getAttribute("r"), `wire ${i + 1} dot is 6 px across`).toBe("3");
    expect(
      Math.abs(Number(dot?.getAttribute("cx")) - x1),
      `wire ${i + 1} dot on the card end`,
    ).toBeLessThanOrEqual(0.5);
    expect(
      Math.abs(Number(dot?.getAttribute("cy")) - y1),
      `wire ${i + 1} dot on the card end`,
    ).toBeLessThanOrEqual(0.5);
  });
  expect(wires.map((w) => w.closest("svg")?.getAttribute("aria-hidden"))).toEqual([
    "true",
    "true",
    "true",
  ]);
  const ends = wires.map((w) => w.getPointAtLength(w.getTotalLength()).y);
  expect(ends, "the wires end on three ports, top to bottom").toEqual(
    [...ends].sort((a, b) => a - b),
  );

  const link = page.querySelector<SVGLineElement>("[data-connector]");
  expect(link, "the dashed connector").not.toBeNull();
  expect(
    Math.abs(Number(link?.getAttribute("x1")) - 0.7 * 1280),
    "upright at x .700",
  ).toBeLessThanOrEqual(1);
  expect(link?.getAttribute("x2")).toBe(link?.getAttribute("x1"));
  expect(link?.getAttribute("stroke-dasharray"), "dashed 4 4").toBe("4 4");
  expect(
    Math.abs(Number(link?.getAttribute("y1")) - (pal.y + pal.h)),
    "from the palette's bottom",
  ).toBeLessThanOrEqual(1.5);
  expect(
    Math.abs(Number(link?.getAttribute("y2")) - hist.y),
    "to the history's top",
  ).toBeLessThanOrEqual(1.5);
}

/** What a button or a badge of a frame resolves to, read from the browser. */
const buttonOf = (frame: HTMLElement, variant: string) => {
  const button = frame.querySelector<HTMLElement>(`.ds-button[data-variant="${variant}"]`);
  expect(button, `a ${variant} button`).not.toBeNull();
  return button as HTMLElement;
};
const custom = (el: Element, name: string) =>
  getComputedStyle(el).getPropertyValue(name).trim().toLowerCase();

/** The lime intent button reads lime on the Studio's ink, through its neutral scope, never the brand's violet. */
function expectIntentLime(button: HTMLElement, what: string) {
  expect(getComputedStyle(button).backgroundColor, `${what}: the intent button is lime`).toBe(
    hexRgb(paletteHex("lime")),
  );
  expect(
    button.closest("[data-design-profile]")?.getAttribute("data-design-profile"),
    `${what}: in the neutral scope`,
  ).toBe("neutral");
}

/**
 * Page 30 (row 19, design 14.6): the mini screen in its one dark frame, a primary button in the
 * `orivilo` dark action (#B07FEE) and the lime intent button, the heading, the lead and the eyebrow,
 * the dot grid, and the page-drawn edge round the frame.
 */
function expectMiniScreen(page: HTMLElement, words: Messages) {
  const frame = frameOf(page, "F30");
  const primary = buttonOf(frame, "primary");
  expect(custom(primary, "--ds-action-primary"), "the primary action under orivilo dark").toBe(
    "#b07fee",
  );
  expect(getComputedStyle(primary).backgroundColor, "the primary button is drawn in it").toBe(
    hexRgb("#B07FEE"),
  );
  expect(primary.textContent).toBe(words.orvCanvas.book.colour.openGuidebook);
  const intent = buttonOf(frame, "intent");
  expectIntentLime(intent, "page 30");
  expect(intent.textContent).toBe(words.oriviloLanding.start);
  // Both buttons are `md` at scale 1: 40 design px high.
  for (const button of [primary, intent])
    expect(
      Math.abs(designBox(button, page).h - 40),
      "an md button at scale 1 is 40 px",
    ).toBeLessThanOrEqual(2);
  const gap = designBox(intent, page).x - (designBox(primary, page).x + designBox(primary, page).w);
  expect(Math.abs(gap - 12), "the two buttons are 12 px apart").toBeLessThanOrEqual(1.5);
  const text = frame.textContent ?? "";
  for (const key of [
    "Make intent tangible.",
    words.orvCanvas.book.essence.eyebrow,
    words.orvCanvas.book.darkSet.lead,
  ])
    expect(text, key).toContain(key);
  const screen = frame.querySelector<HTMLElement>("[data-mini-screen]");
  expect(screen, "the mini screen").not.toBeNull();
  const grid = getComputedStyle(screen as HTMLElement);
  expect(grid.backgroundSize, "dots every 24 px").toContain("24px");
  expect(grid.backgroundImage, "the dots are a gradient of canvas.grid").toContain(
    "radial-gradient",
  );
  const edge = page.querySelector<HTMLElement>("[data-darkset-frame]") as HTMLElement;
  expect(getComputedStyle(edge).borderTopWidth, "the page draws a 1 px edge round the frame").toBe(
    "1px",
  );
  const f = designBox(frame, page);
  const e = designBox(edge, page);
  for (const key of ["x", "y", "w", "h"] as const)
    expect(Math.abs(f[key] - e[key]), `the edge sits on the frame (${key})`).toBeLessThanOrEqual(1);
  const card = frame.querySelector<HTMLElement>("[data-mini-card]") as HTMLElement;
  const cardBox = designBox(card, page);
  const foot = cardBox.y + cardBox.h - (designBox(intent, page).y + designBox(intent, page).h);
  expect(Math.abs(foot - 32), "the buttons stand 32 px above the card's foot").toBeLessThanOrEqual(
    2,
  );
}

/**
 * The four foreground values of the Badges of frame C, under orivilo light: green, amber, red and blue. The
 * first three are design 14.2's; the info Badge's own foreground is #0C55AB, where the design lists the
 * sheet's #1D6FD6 (the four stay four different values; deviation in the report).
 */
const FEEDBACK_FG = ["#0B6E4F", "#B54708", "#B42318", "#0C55AB"] as const;

/**
 * Page 31 (row 19, design 14.6): frame A holds a primary button that reads the `orivilo` light action
 * (#7A22C7, `book-action-1`) in the light mode of its ground; B the lime intent button in a dark
 * frame; C four Badges that name Success, Warning, Danger and Info, resolving to four different
 * values, on the white quarter's card fill. Rule 4's misuse is drawn and is no button.
 */
function expectRuleFrames(page: HTMLElement, words: Messages) {
  const a = frameOf(page, "F31-A");
  const primary = buttonOf(a, "primary");
  expect(custom(primary, "--ds-action-primary"), "the primary action under orivilo light").toBe(
    "#7a22c7",
  );
  expect(getComputedStyle(primary).backgroundColor, "the primary button is drawn in it").toBe(
    hexRgb("#7A22C7"),
  );
  expect(primary.textContent).toBe(words.orvCanvas.book.colour.openGuidebook);
  expect(a.querySelectorAll(".ds-button"), "frame A holds one button").toHaveLength(1);
  const b = frameOf(page, "F31-B");
  const intent = buttonOf(b, "intent");
  expectIntentLime(intent, "page 31");
  expect(intent.textContent).toBe(words.oriviloLanding.start);
  expect(b.querySelectorAll(".ds-button"), "frame B holds one button").toHaveLength(1);
  // Both buttons are `lg` at scale 1.25: 60 design px high, as tall as their frame.
  for (const button of [primary, intent])
    expect(
      Math.abs(designBox(button, page).h - 60),
      "an lg button at scale 1.25 is 60 px",
    ).toBeLessThanOrEqual(2);
  const c = frameOf(page, "F31-C");
  const badges = [...c.querySelectorAll<HTMLElement>(".ds-badge")];
  expect(
    badges.map((el) => [el.dataset.variant, el.textContent]),
    "four badges naming their roles",
  ).toEqual([
    ["success", words.orvCanvas.book.rules.success],
    ["warning", words.orvCanvas.book.rules.warning],
    ["danger", words.orvCanvas.book.rules.danger],
    ["info", words.orvCanvas.book.rules.info],
  ]);
  const inks = badges.map((el) => getComputedStyle(el).color);
  expect(new Set(inks).size, `four different values: ${inks.join(" ")}`).toBe(4);
  expect(
    inks.map((rgb) => rgbHex(rgb)),
    "green, amber, red and the info Badge's own blue of the orivilo light set",
  ).toEqual([...FEEDBACK_FG]);
  const fill = c.querySelector<HTMLElement>("[data-rule-fill]");
  expect(getComputedStyle(fill as HTMLElement).backgroundColor, "frame C fills with the card").toBe(
    paintRgb("surface.card", "light"),
  );
  expect(
    page.querySelectorAll("[data-misuse-pill] .ds-button, [data-misuse-pill] button"),
    "rule 4 is no button",
  ).toHaveLength(0);
  expect(
    page.querySelector("[data-misuse-pill]")?.closest("[data-live-frame]"),
    "rule 4's pill is drawn, not live",
  ).toBeNull();
}

/**
 * The brandbook walk is read in seven stories, each a range of pages (a page change costs a fixed
 * time, so one story of all 51 ran past the CI time limit). `expectRangesMeet` proves the ranges
 * cover pages 1 to the last once.
 */
const BOOK_WALK: readonly PageRange[] = [
  [1, 8],
  [9, 16],
  [17, 24],
  [25, 31],
  [32, 38],
  [39, 45],
  [46, BOOK_LAST],
];

/**
 * Pages `from` to `to` of the book in the open dialog: fill, one-line furniture, marks, the labels,
 * the part three pages. A walk from page 1 presses Home first; any other starts at the page its
 * story opened at.
 */
async function pageBook(dialog: HTMLElement, from: number, to: number) {
  expectRangesMeet(BOOK_WALK, BOOK_LAST, "the brandbook walk");
  // At 1440 by 900 a page fills the stage height (design: the preview's stage).
  await atWindow(1440, 900, async () => {
    const stage = stageOf(dialog);
    if (from === 1) await userEvent.keyboard("{Home}");
    await waitFor(() => expect(countOf(dialog)).toBe(`${from} / ${BOOK_LAST}`));
    for (let n = from; n <= to; n++) {
      await waitFor(() => expect(stage.querySelector(`[data-book-page="${n}"]`)).not.toBeNull());
      await fontsReady();
      const art = stage.querySelector<HTMLElement>("[data-art-frame]") as HTMLElement;
      const box = stageBox(stage);
      expect(
        Math.abs(art.getBoundingClientRect().height - box.height),
        `page ${n} fills the stage`,
      ).toBeLessThanOrEqual(2);
      await expectPaperBounds(stage);
      const page = stage.querySelector<HTMLElement>(`[data-book-page="${n}"]`) as HTMLElement;
      expectOneLine(page);
      expectOwnStep(page, `page ${n}`);
      expectMarksAreLogos(page);
      expectBookPage(page, n, EN);
      // The caption's second line follows the record: v1.6 draft, or the mockups' line on page 36.
      const record = BOOK.find((p) => p.n === n);
      expect(
        within(dialog).getAllByText(copyOf(EN, record ? secondOf(record) : "preview.bookSub")),
        `page ${n} second line`,
      ).toHaveLength(1);
      if (n === bookOf("print")) {
        await imagesLoaded(page);
        expect(expectSceneLockups(page), "the card and the sign on the print page").toBe(2);
      }
      if (n < to) {
        await userEvent.keyboard("{ArrowRight}");
        await waitFor(() => expect(countOf(dialog)).toBe(`${n + 1} / ${BOOK_LAST}`));
      }
    }
  });
}

/**
 * Spec ORV-309 row 6 (C1, C2): the guidebook node starts at its foundation heading, whole, within 24
 * px of the frame's top, and its cropped bottom fades.
 */
async function expectGuideStart(root: HTMLElement) {
  const guide = nodeEl(root, "p-guide").querySelector<HTMLElement>("[data-live-frame]");
  expect(guide, "the guidebook frame").not.toBeNull();
  const frameEl = guide as HTMLElement;
  const section = await waitFor(() => {
    const el = frameEl.querySelector<HTMLElement>(FOUNDATION);
    expect(el).not.toBeNull();
    return el as HTMLElement;
  });
  await waitFor(() =>
    expect(
      Math.abs(section.getBoundingClientRect().top - frameEl.getBoundingClientRect().top),
      "the heading starts the frame",
    ).toBeLessThanOrEqual(24),
  );
  expectNoGlyphClip(section.querySelector("h2") as Element, frameEl);
  const fade = frameEl.querySelector<HTMLElement>("[data-crop-fade]");
  expect(fade, "the guidebook crop fades").not.toBeNull();
  expect(getComputedStyle(fade as Element).backgroundImage).toContain("gradient");
  expect((fade as Element).getBoundingClientRect().bottom).toBeCloseTo(
    frameEl.getBoundingClientRect().bottom,
    0,
  );
}

/**
 * A sheet node (spec ORV-309 rows 8 and 9): its frame is 540 x 337.5 inside the node's media, and
 * the 1280 x 800 sheet lies whole inside the frame. Sizes are read in board px (rect over zoom).
 */
function expectSheetFrame(root: HTMLElement, id: string) {
  const node = nodeEl(root, id);
  const media = node.querySelector<HTMLElement>(".ds-node__media");
  const frame = node.querySelector<HTMLElement>("[data-live-frame]");
  expect(media, `${id} media`).not.toBeNull();
  expect(frame, `${id} frame`).not.toBeNull();
  const zoom = zoomOf(root);
  const f = (frame as HTMLElement).getBoundingClientRect();
  const m = (media as HTMLElement).getBoundingClientRect();
  expect(f.width / zoom, `${id} frame width`).toBeCloseTo(540, 0);
  expect(f.height / zoom, `${id} frame height`).toBeCloseTo(337.5, 0);
  for (const [side, inside] of [
    ["left", f.left >= m.left - 1],
    ["right", f.right <= m.right + 1],
    ["top", f.top >= m.top - 1],
    ["bottom", f.bottom <= m.bottom + 1],
  ] as const) {
    expect(inside, `${id} frame ${side} edge is inside its media`).toBe(true);
  }
  expect(inertAndHidden(frame as Element), `${id} frame is inert and hidden`).toBe(true);
  const sheet = (frame as HTMLElement).querySelector<HTMLElement>("[data-sheet]");
  expect(sheet, `${id} sheet`).not.toBeNull();
  expect((sheet as HTMLElement).offsetWidth, `${id} sheet width`).toBe(1280);
  expect((sheet as HTMLElement).offsetHeight, `${id} sheet height`).toBe(800);
  return { frame: frame as HTMLElement, sheet: sheet as HTMLElement };
}

/** The sheet's frame is inert: the play lifts it to focus a control, then puts it back. */
function unlock(frame: HTMLElement) {
  frame.inert = false;
  return () => {
    frame.inert = true;
  };
}

/**
 * The base sheet (row 8, base-sheet-1, C9): the 21 catalog entries in three columns, each a live
 * instance under its catalog name, all inside the 1280 x 800 sheet, with no intent button.
 */
function expectBaseSheet(sheet: HTMLElement, words: Messages) {
  const names = SHEETS.base.flatMap((column) => column.entries);
  const items = [...sheet.querySelectorAll<HTMLElement>("[data-catalog]")];
  expect(
    items.map((item) => item.dataset.catalog),
    "the 21 entries, in order",
  ).toEqual(names);
  const box = sheet.getBoundingClientRect();
  for (const item of items) {
    const name = item.dataset.catalog;
    expect(item.firstElementChild?.textContent, `${name} is labelled by its catalog name`).toBe(
      name,
    );
    expect(item.children.length, `${name} has a live instance`).toBeGreaterThan(1);
    const r = item.getBoundingClientRect();
    expect(r.left, `${name} left`).toBeGreaterThanOrEqual(box.left - 1);
    expect(r.right, `${name} right`).toBeLessThanOrEqual(box.right + 1);
    expect(r.top, `${name} top`).toBeGreaterThanOrEqual(box.top - 1);
    expect(r.bottom, `${name} bottom`).toBeLessThanOrEqual(box.bottom + 1);
  }
  expect(sheet.querySelectorAll("[data-column]"), "three columns").toHaveLength(3);
  expect(sheet.querySelector('.ds-button[data-variant="intent"]'), "no intent button").toBeNull();
  expect(sheet.textContent, "C9: the command menu key").toContain(
    words.orvCanvas.sheet.view.command,
  );
  expect(sheet.querySelector(".ds-kbd"), "C9: a Kbd").not.toBeNull();
}

/**
 * Focus on a sheet field is the border form (ORV-192): its own border turns `focus.ring` on every
 * side, the outline stays clear so no second line sits beside it, and a 3 px halo touches it. The
 * ring colour is read beside the field, because an input holds no probe element.
 */
async function expectSheetFocus(frame: HTMLElement, sheet: HTMLElement, label: string) {
  const relock = unlock(frame);
  const control = within(sheet).getByLabelText(new RegExp(label)) as HTMLElement;
  const ring = resolvedColor(control.parentElement as HTMLElement, "--ds-focus-ring");
  control.focus();
  expect(control.matches(":focus-visible"), "the field takes keyboard focus").toBe(true);
  await Promise.all(control.getAnimations().map((a) => a.finished));
  const style = getComputedStyle(control);
  for (const side of ["Top", "Right", "Bottom", "Left"] as const) {
    expect(style[`border${side}Color`], `border ${side} is focus.ring`).toBe(ring);
    expect(parseFloat(style[`border${side}Width`]), `border ${side} width`).toBe(1);
  }
  if (style.outlineStyle !== "none") {
    expect(style.outlineColor, "the outline is transparent").toBe("rgba(0, 0, 0, 0)");
  }
  expect(style.boxShadow, "the halo is 3 px").toMatch(/ 0px 0px 0px 3px$/);
  control.blur();
  relock();
}

/** The composed sheet (row 9): a working Studio, a board, an inspector, a chat by rules, a task bar. */
async function expectComposedSheet(frame: HTMLElement, sheet: HTMLElement, words: Messages) {
  const board = await waitFor(() => {
    const el = sheet.querySelector<HTMLElement>(".ds-board");
    expect(el).not.toBeNull();
    return el as HTMLElement;
  });
  await waitFor(() => expect(board.querySelectorAll(".react-flow__node")).toHaveLength(5));
  expect(board.querySelectorAll(".react-flow__edge"), "four edges").toHaveLength(4);
  await waitFor(() => expectEdgesOnPorts(board, "the composed sheet", 4));
  const selected = board.querySelectorAll<HTMLElement>(".ds-node[data-selected]");
  expect(selected, "one selected node").toHaveLength(1);
  expect(board.querySelector(".ds-node-toolbar"), "its toolbar").not.toBeNull();
  expect(sheet.querySelector(".ds-inspector"), "the inspector").not.toBeNull();
  // The chat holds one sample exchange, seeded when the sheet mounts, and says how it answers.
  const basis = await waitFor(() => {
    const el = sheet.querySelector<HTMLElement>(".ds-chat__basis");
    expect(el).not.toBeNull();
    return el as HTMLElement;
  });
  expect(basis.textContent).toBe(words.taskBar.basisRules);
  expect(sheet.querySelectorAll('.ds-button[data-variant="intent"]').length).toBeLessThanOrEqual(1);
  // C6: the collapsed task bar keeps a space.6 (24) inset above the board's bottom edge, clear of
  // the attribution link. Measured in the sheet's own px: board px times the frame's scale.
  const bar = board.querySelector<HTMLElement>(".ds-taskbar");
  expect(bar, "the task bar").not.toBeNull();
  expect(
    (bar as HTMLElement).querySelector("[aria-expanded]")?.getAttribute("aria-expanded"),
    "the task bar is collapsed",
  ).toBe("false");
  const scale = sheet.getBoundingClientRect().width / 1280;
  const b = board.getBoundingClientRect();
  const t = (bar as HTMLElement).getBoundingClientRect();
  expect((b.bottom - t.bottom) / scale, "the task bar's bottom inset").toBeCloseTo(24, 0);
  const link = board.querySelector<HTMLElement>(".react-flow__attribution a");
  if (link) {
    const a = link.getBoundingClientRect();
    const apart = a.right <= t.left || a.left >= t.right || a.bottom <= t.top || a.top >= t.bottom;
    expect(apart, "the attribution link is clear of the task bar").toBe(true);
  }
  // Selection and focus are two shapes: the node's 1 px outline, the control's line and 3 px halo.
  const relock = unlock(frame);
  const control = sheet.querySelector<HTMLElement>(".ds-chat textarea.ds-control");
  expect(control, "the chat's box").not.toBeNull();
  const field = control as HTMLElement;
  const node = getComputedStyle(selected[0] as HTMLElement);
  const nodeOutline = `${node.outlineStyle} ${node.outlineWidth} ${node.outlineColor}`;
  const nodeShadow = node.boxShadow;
  // The chat's box draws the focus of its textarea: the line on the box and the 3 px halo.
  const box = field.closest<HTMLElement>(".ds-chat__box");
  expect(box, "the chat's box").not.toBeNull();
  const ring = resolvedColor((box as HTMLElement).parentElement as HTMLElement, "--ds-focus-ring");
  field.focus();
  await Promise.all((box as HTMLElement).getAnimations().map((a) => a.finished));
  const focus = getComputedStyle(box as HTMLElement);
  expect(focus.borderTopColor, "the focused box's line is focus.ring").toBe(ring);
  expect(focus.boxShadow, "the focused box has the 3 px halo").toMatch(/ 0px 0px 0px 3px$/);
  expect(`${focus.outlineStyle} ${focus.outlineWidth} ${focus.outlineColor}`).not.toBe(nodeOutline);
  expect(focus.boxShadow).not.toBe(nodeShadow);
  field.blur();
  relock();
}

/** Runs the chapter's checks and returns the mode the base sheet renders in. */
async function playDesignSystemChapter(root: HTMLElement, words: Messages) {
  await ready(root);
  await waitFor(() => expectChapterInView(root, "system", words));
  await expectDockAgrees(root, "system", words);
  // C4: a nested board in a scaled frame fits only when it is in view at mount, so each node is
  // scrolled into view before it is read; the chapter already frames them, so the view must not move.
  const view = viewportOf(root)?.style.transform;
  for (const id of ["p-base", "p-pat"]) nodeEl(root, id).scrollIntoView({ block: "nearest" });
  await fontsReady();
  expect(viewportOf(root)?.style.transform, "scrolling into view leaves the board's view").toBe(
    view,
  );
  const base = expectSheetFrame(root, "p-base");
  const composed = expectSheetFrame(root, "p-pat");
  expectBaseSheet(base.sheet, words);
  for (const sheet of [base.sheet, composed.sheet]) {
    expect(sheet.closest("[data-design-profile]")?.getAttribute("data-design-profile")).toBe(
      "orivilo",
    );
  }
  // The probe takes the sheet's own mode, so the colour check holds under the toolbar's light and dark.
  const sheetMode = base.sheet.closest("[data-mode]")?.getAttribute("data-mode");
  expect(sheetMode).toMatch(/^(light|dark)$/);
  const probe = document.createElement("div");
  probe.setAttribute("data-mode", sheetMode ?? "");
  probe.setAttribute("data-design-profile", "orivilo");
  document.body.append(probe);
  const primary = getComputedStyle(probe).getPropertyValue("--ds-action-primary");
  probe.remove();
  const button = base.sheet.querySelector(".ds-button") as HTMLElement;
  expect(getComputedStyle(button).getPropertyValue("--ds-action-primary")).toBe(primary);
  expect(primary).not.toBe("");
  await expectComposedSheet(composed.frame, composed.sheet, words);
  // Last, because a focus may move the board's view: the focus line with its halo on a sheet field.
  await expectSheetFocus(base.frame, base.sheet, words.orvCanvas.sheet.field.name);
  return sheetMode;
}

/** The design system chapter: the base sheet and the composed Studio, live in the orivilo profile. */
export const DesignSystemChapter: Story = {
  globals: { locale: "en", mode: "light" },
  args: { chapter: "system" },
  play: async ({ canvasElement }) => {
    expect(await playDesignSystemChapter(canvasElement, EN)).toBe("light");
  },
};

/** The same chapter with the toolbar on dark: the probe reads the sheet's dark mode. */
export const DesignSystemChapterDark: Story = {
  globals: { locale: "en", mode: "dark" },
  args: { chapter: "system" },
  play: async ({ canvasElement }) => {
    expect(await playDesignSystemChapter(canvasElement, EN)).toBe("dark");
  },
};

/** The same chapter in Thai: every label, answer and the chat's "ตามกฎ" come from the Thai catalog. */
export const DesignSystemChapterThai: Story = {
  globals: { locale: "th", mode: "light" },
  args: { chapter: "system" },
  play: async ({ canvasElement }) => {
    expect(await playDesignSystemChapter(canvasElement, TH)).toBe("light");
  },
};

/** Page 1 of the design system sequence: the base sheet, whole in the stage. */
async function playPreviewDesignSystem(words: Messages) {
  const dialog = await dialogOf(words.orvCanvas.preview.designSystem);
  expect(countOf(dialog)).toBe("1 / 2");
  const stage = stageOf(dialog);
  const frame = await waitFor(() => {
    const el = stage.querySelector<HTMLElement>("[data-live-frame]");
    expect(el).not.toBeNull();
    return el as HTMLElement;
  });
  const box = frame.getBoundingClientRect();
  expect(box.width / box.height).toBeCloseTo(1280 / 800, 1);
  expectBaseSheet(frame.querySelector("[data-sheet]") as HTMLElement, words);
  expect(within(dialog).getByText(words.orvCanvas.node.base)).toBeDefined();
  await userEvent.keyboard("{ArrowRight}");
  await waitFor(() => expect(countOf(dialog)).toBe("2 / 2"));
  expect(within(dialog).getByText(words.orvCanvas.node.composed)).toBeDefined();
  const second = await waitFor(() => {
    const el = stageOf(dialog).querySelector<HTMLElement>("[data-live-frame]");
    expect(el?.querySelector('[data-sheet="composed"]')).not.toBeNull();
    return el as HTMLElement;
  });
  await waitFor(() => expect(second.querySelectorAll(".react-flow__node")).toHaveLength(5));
  // F3: the composed sheet's edges start and end on their ports in the dialog too.
  await waitFor(() => expectEdgesOnPorts(second, "the composed sheet in the preview", 4));
}

/** The design system sequence: the base sheet, then the composed Studio, at the stage's size. */
export const PreviewDesignSystem: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "system", page: 1 } },
  play: async () => playPreviewDesignSystem(EN),
};

/**
 * The nested board of the app frame in its 1280 x 800 box (ORV-346 design 3.4): the board shows its
 * first view, framed on the next step, so every node is whole inside the box or wholly outside it
 * (no cut node), at least one is inside, and the first ones start near the top (no empty top).
 */
function expectAppBoardFitted(frameEl: Element, name: string) {
  const board = frameEl.querySelector<HTMLElement>(".ds-board");
  expect(board, `${name} holds the board screen's board`).not.toBeNull();
  const box = (board as HTMLElement).getBoundingClientRect();
  const nodes = [...(board as HTMLElement).querySelectorAll(".react-flow__node")];
  expect(nodes.length, `${name} board nodes`).toBeGreaterThan(0);
  const tops: number[] = [];
  for (const node of nodes) {
    const r = node.getBoundingClientRect();
    const outside =
      r.right <= box.left + 1 ||
      r.left >= box.right - 1 ||
      r.bottom <= box.top + 1 ||
      r.top >= box.bottom - 1;
    if (outside) continue;
    tops.push(r.top);
    expect(r.left, `${name} node left`).toBeGreaterThanOrEqual(box.left - 1);
    expect(r.right, `${name} node right`).toBeLessThanOrEqual(box.right + 1);
    expect(r.top, `${name} node top`).toBeGreaterThanOrEqual(box.top - 1);
    expect(r.bottom, `${name} node bottom`).toBeLessThanOrEqual(box.bottom + 1);
  }
  expect(tops.length, `${name} has a node in view`).toBeGreaterThan(0);
  // A stage's name stands in the band over its first card (ORV-346 design 5A.3): when it is in the
  // box it is the first thing at the top, so the empty top is read to it.
  for (const stage of (board as HTMLElement).querySelectorAll("[data-stage-name]")) {
    const r = stage.getBoundingClientRect();
    if (r.top >= box.top && r.bottom <= box.bottom) tops.push(r.top);
  }
  expect(Math.min(...tops) - box.top, `${name} has no empty top`).toBeLessThan(box.height * 0.3);
}

/**
 * The window's board (design row 3.2, sign-off F2): no two nodes intersect and every port row lies
 * inside its node. Boxes are read in the board's own px (a node's transform and size), so a scale or
 * the tilt of page 10's field does not change them.
 */
function expectWindowBoard(browser: HTMLElement, name: string) {
  const nodes = [...browser.querySelectorAll<HTMLElement>(".react-flow__node")];
  expect(nodes.map((n) => n.dataset.id).sort(), `${name} nodes`).toEqual([
    "brief",
    "colour",
    "guide",
    "logo",
    "pos",
    "product",
  ]);
  const boxes = nodes.map((n) => {
    const at = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(n.style.transform);
    return {
      id: n.dataset.id,
      x: Number(at?.[1]),
      y: Number(at?.[2]),
      w: n.offsetWidth,
      h: n.offsetHeight,
    };
  });
  for (const a of boxes) {
    for (const b of boxes) {
      if ((a.id ?? "") >= (b.id ?? "")) continue;
      const area =
        Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
        Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
      expect(area, `${name}: ${a.id} and ${b.id} intersect`).toBe(0);
    }
  }
  for (const node of nodes) {
    const box = node.getBoundingClientRect();
    const ports = node.querySelector(".ds-node__ports")?.getBoundingClientRect();
    expect(ports, `${name}: ${node.dataset.id} has a port row`).toBeDefined();
    expect(ports?.left, `${name}: ${node.dataset.id} ports left`).toBeGreaterThanOrEqual(
      box.left - 1,
    );
    expect(ports?.right, `${name}: ${node.dataset.id} ports right`).toBeLessThanOrEqual(
      box.right + 1,
    );
    expect(ports?.top, `${name}: ${node.dataset.id} ports top`).toBeGreaterThanOrEqual(box.top - 1);
    expect(ports?.bottom, `${name}: ${node.dataset.id} ports bottom`).toBeLessThanOrEqual(
      box.bottom + 1,
    );
  }
}

/** The product chapter's three nodes (spec ORV-309 rows 5 and 7), in the words of one language. */
async function playProductChapter(root: HTMLElement, words: Messages, lang: "en" | "th") {
  // F4: at 1440 x 900 the three product nodes sit 16 px or more above the dock. The window is
  // resized after the board mounted, so the chapter fits again on the new size.
  await atWindow(1440, 900, () => playProductChapterAt(root, words, lang));
  // The fit follows the board: a shorter window frames the chapter again, and there the fractional
  // padding is small (24 px), so the fit's 24 px of margin on top of it is what gives 40.
  await atWindow(1440, 700, async () => {
    await waitFor(() => expectChapterInView(root, "product", words, 40));
  });
}

async function playProductChapterAt(root: HTMLElement, words: Messages, lang: "en" | "th") {
  await ready(root);
  await waitFor(() => expectChapterInView(root, "product", words, 16));
  await expectDockAgrees(root, "product", words);
  // C4: a nested board in a scaled frame fits only when it is in view at mount, so each node is
  // scrolled into view before it is read. The chapter already frames them: the view must not move.
  const view = viewportOf(root)?.style.transform;
  for (const id of PRODUCT_PAGE_IDS) nodeEl(root, id).scrollIntoView({ block: "nearest" });
  await fontsReady();
  expect(viewportOf(root)?.style.transform, "scrolling into view leaves the board's view").toBe(
    view,
  );
  const p = words.orvCanvas.product;
  const tops = PRODUCT_PAGE_IDS.map((id) => nodeEl(root, id).getBoundingClientRect().top);
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  const titles = [
    words.orvCanvas.node.landing,
    words.orvCanvas.node.app,
    words.orvCanvas.node.guide,
  ];
  const notes = [p.landingNote, p.appNote, p.guideNote];
  const badges = [p.landingBadge, p.badge, p.badge];
  const medias: Element[] = [];
  PRODUCT_PAGE_IDS.forEach((id, i) => {
    const node = nodeEl(root, id);
    expect(node.offsetWidth, `${id} is 480 wide`).toBe(480);
    expect(within(node).getByText(at(titles, i)), `${id} title`).toBeDefined();
    const live = node.querySelector<HTMLElement>("[data-live-frame]");
    expect(live, id).not.toBeNull();
    expect(inertAndHidden(live as Element), id).toBe(true);
    expectLivePage(node, id, words, id === "p-landing");
    // One badge row each: one Badge in the media's sibling row, with its note.
    const media = node.querySelector(".ds-node__media") as Element;
    medias.push(media);
    const row = media.nextElementSibling as HTMLElement;
    const badge = row.querySelectorAll(".ds-badge");
    expect(badge, `${id} has one badge`).toHaveLength(1);
    expect(badge[0]?.textContent, `${id} badge`).toBe(at(badges, i));
    expect(within(row).getByText(at(notes, i)), `${id} note`).toBeDefined();
  });
  expectSameHeight(medias[0] as Element, ...medias.slice(1));
  // The landing frame speaks the canvas's language; the app frame keeps its explicit 1280 x 800 box.
  const landing = nodeEl(root, "p-landing").querySelector("[data-live-frame] [lang]");
  expect(landing?.getAttribute("lang")).toBe(lang);
  const app = nodeEl(root, "p-app").querySelector("[data-live-frame]") as HTMLElement;
  const inner = app.querySelector<HTMLElement>('div[style*="width: 1280px"]');
  expect(inner?.offsetWidth, "the app frame is 1280 wide").toBe(1280);
  const screen = inner?.querySelector<HTMLElement>('div[style*="height: 800px"]');
  expect(screen?.offsetHeight, "the app frame is 800 tall").toBe(800);
  await waitFor(() => expectAppBoardFitted(app, "p-app"));
  // Sign-off F3-R1: the board screen in a scaled face draws its edges from the ports, not the corners.
  await waitFor(() => expectEdgesOnPorts(nodeEl(root, "p-app"), "the p-app face", 20));
  await waitFor(() => expectEdgesOnPorts(nodeEl(root, "p-landing"), "the p-landing face", 26));
  await expectGuideStart(root);
}

/** The product chapter: the landing, the app and the guidebook, each live, inert and hidden from the page. */
export const ProductChapter: Story = {
  globals: { locale: "en" },
  args: { chapter: "product" },
  play: async ({ canvasElement }) => playProductChapter(canvasElement, EN, "en"),
};

/** The same chapter with the canvas in Thai: the landing, the board screen and the guidebook follow. */
export const ProductChapterThai: Story = {
  globals: { locale: "th" },
  args: { chapter: "product" },
  play: async ({ canvasElement }) => playProductChapter(canvasElement, TH, "th"),
};

/** The colour part's first page open at the start, then Home and the first range of the book. */
export const PreviewBrandbook: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: firstPageOf("colour") } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    expect(countOf(dialog)).toBe(`${firstPageOf("colour")} / ${BOOK_LAST}`);
    await pageBook(dialog, ...at(BOOK_WALK, 0));
  },
};

const brandbookOpensAt = (i: number) => ({
  preview: { sequence: "book" as const, page: at(BOOK_WALK, i)[0] },
});

async function playBrandbookRange(i: number) {
  const dialog = await dialogOf(EN.orvCanvas.preview.book);
  await pageBook(dialog, ...at(BOOK_WALK, i));
}

/** The second range of the brandbook walk, opened at its first page. */
export const PreviewBrandbookSecond: Story = {
  globals: { locale: "en" },
  args: brandbookOpensAt(1),
  play: () => playBrandbookRange(1),
};

/** The third range of the brandbook walk, opened at its first page. */
export const PreviewBrandbookThird: Story = {
  globals: { locale: "en" },
  args: brandbookOpensAt(2),
  play: () => playBrandbookRange(2),
};

/** The fourth range of the brandbook walk, opened at its first page: the logo's last page and the colour and type part to 31. */
export const PreviewBrandbookFourth: Story = {
  globals: { locale: "en" },
  args: brandbookOpensAt(3),
  play: () => playBrandbookRange(3),
};

/** The fifth range of the brandbook walk, opened at its first page: the type pages and the first of the In use part. */
export const PreviewBrandbookFifth: Story = {
  globals: { locale: "en" },
  args: brandbookOpensAt(4),
  play: () => playBrandbookRange(4),
};

/** The sixth range of the brandbook walk, opened at its first page. */
export const PreviewBrandbookSixth: Story = {
  globals: { locale: "en" },
  args: brandbookOpensAt(5),
  play: () => playBrandbookRange(5),
};

/** The last range of the brandbook walk, opened at its first page: print with the scene lockups, stationery, the badge, icons, motion and Not tested yet. */
export const PreviewBrandbookEnd: Story = {
  globals: { locale: "en" },
  args: brandbookOpensAt(6),
  play: () => playBrandbookRange(6),
};

/**
 * Pages `from` to `to` of the v1.6 book in the open dialog (ORV-323 rows 5, 6, 8 to 12, 31 and 33):
 * each page's furniture on one line, every line at its own type step, every text box inside the page,
 * the labels and the live parts of its record, and one Thai line whole. Waits for conditions only; it
 * runs at the Vitest window, because a pixel read inside `atWindow` deadlocks on the screenshot lock.
 */
/** The Thai pages whose heading marks (ใ ไ ปี ต้) are read from pixels: a read is a screenshot, so a sample. Pages 33 and 34 carry the Thai display marks of the scale specimen and of the `k 1.28` heading. */
const inkChecked: ReadonlySet<number> = inVitest
  ? new Set([1, 4, 7, 9, 13, 15, 22, 33, 34, 37, bookOf("scene") + 1])
  : new Set();

async function playBookPages(words: Messages, from: number, to: number) {
  const dialog = await dialogOf(words.orvCanvas.preview.book);
  {
    const stage = stageOf(dialog);
    await waitFor(() => expect(countOf(dialog)).toBe(`${from} / ${BOOK_LAST}`));
    for (let n = from; n <= to; n++) {
      await waitFor(() => expect(stage.querySelector(`[data-book-page="${n}"]`)).not.toBeNull());
      await fontsReady();
      const page = stage.querySelector<HTMLElement>(`[data-book-page="${n}"]`) as HTMLElement;
      const record = BOOK.find((p) => p.n === n);
      expectOneLine(page);
      expectOwnStep(page, `page ${n}`);
      expectMarksAreLogos(page);
      expectBookPage(page, n, words);
      if (record?.layout === "market") expectFamilyNamesClear(page, `page ${n}`);
      if (record?.layout === "construction") expectStrokeLabelClear(page, words, `page ${n}`);
      if (words === TH) expectThaiLines(page, record, `page ${n}`);
      if (record?.layout !== "voice") {
        expectTextInside(page, page.getBoundingClientRect(), `page ${n}`);
      }
      expect(
        within(dialog).getAllByText(copyOf(words, record ? secondOf(record) : "preview.bookSub")),
        `page ${n} second line`,
      ).toHaveLength(1);
      if (words === TH && inkChecked.has(n)) {
        const thai = [...page.querySelectorAll<HTMLElement>("[data-art-line]")].filter(
          (line) => /[฀-๿]/.test(line.textContent ?? "") && (line.textContent ?? "").length < 40,
        );
        // On the In use part (37 and 44) every Thai heading line, 24 px and over, is read: the key visual's heading,
        // the panel art's headline and the page's title, whose top pad keeps the marks above the line whole
        // (design 15.13: "37's Thai heading marks whole").
        const read =
          n >= USE_OPENER
            ? thai.filter((line) => parseFloat(getComputedStyle(line).fontSize) >= 24)
            : thai.slice(0, 1);
        if (n >= USE_OPENER)
          expect(read.length, `page ${n} has a Thai heading to read`).toBeGreaterThan(0);
        for (const line of read) await expectLabelInkWhole(line);
      }
      if (n < to) {
        await userEvent.keyboard("{ArrowRight}");
        await waitFor(() => expect(countOf(dialog)).toBe(`${n + 1} / ${BOOK_LAST}`));
      }
    }
  }
}

const OPENING = [1, firstPageOf("brand") - 1] as const;
const BRAND = [firstPageOf("brand"), firstPageOf("logo") - 1] as const;
const LOGO = [firstPageOf("logo"), firstPageOf("colour") - 1] as const;

/** The opening of the book: the cover over the glass render and the contents, from the records. */
export const PreviewBookOpening: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: OPENING[0] } },
  play: () => playBookPages(EN, ...OPENING),
};

/** The opening in Thai: the same two pages, the Thai catalog, no glyph clipped. */
export const PreviewBookOpeningThai: Story = {
  globals: { locale: "th" },
  args: { preview: { sequence: "book", page: OPENING[0] } },
  play: () => playBookPages(TH, ...OPENING),
};

/** The opening at 360: each page scaled as one image, nothing cut off. */
export const PreviewBookOpeningAt360: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: OPENING[0] } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    await expectPagesHoldAt360(dialog, OPENING[0], OPENING[1] - OPENING[0] + 1);
  },
};

/** The Brand part, pages 03 to 13: the opener, essence, the name, the market ring, the live voice board. */
export const PreviewBookBrand: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: BRAND[0] } },
  play: () => playBookPages(EN, ...BRAND),
};

/**
 * The Brand part in Thai is read in two stories (the market page's gaps and the Thai checks of
 * eleven pages ran past the CI time limit in one). `expectRangesMeet` proves the two ranges cover
 * the part's pages once.
 */
const BRAND_THAI: readonly PageRange[] = [
  [BRAND[0], BRAND[0] + 4],
  [BRAND[0] + 5, BRAND[1]],
];

async function playBrandThai(i: number) {
  expectRangesMeet(BRAND_THAI, BRAND[1], "the Brand part in Thai", BRAND[0]);
  await playBookPages(TH, ...at(BRAND_THAI, i));
}

/** The Brand part in Thai, the first range: hand breaks, the page's own Thai samples, no heading mark clipped. */
export const PreviewBookBrandThai: Story = {
  globals: { locale: "th" },
  args: { preview: { sequence: "book", page: at(BRAND_THAI, 0)[0] } },
  play: () => playBrandThai(0),
};

/** The Brand part in Thai, the last range, opened at its first page. */
export const PreviewBookBrandThaiEnd: Story = {
  globals: { locale: "th" },
  args: { preview: { sequence: "book", page: at(BRAND_THAI, 1)[0] } },
  play: () => playBrandThai(1),
};

/** The Brand part at 360: every page one scaled image, the document not scrolling sideways. */
export const PreviewBookBrandAt360: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: BRAND[0] } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    await expectPagesHoldAt360(dialog, BRAND[0], BRAND[1] - BRAND[0] + 1);
  },
};

/** The Logo part, pages 14 to 25: the opener, the idea, the forms, the blueprint, the misuses, the history, the live tabs, the dot. */
export const PreviewBookLogo: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: LOGO[0] } },
  play: () => playBookPages(EN, ...LOGO),
};

/**
 * The Logo part in Thai is read in two stories (the stroke label's gaps and the Thai checks of
 * twelve pages come near the CI time limit in one). `expectRangesMeet` proves the two ranges cover
 * the part's pages once.
 */
const LOGO_THAI: readonly PageRange[] = [
  [LOGO[0], LOGO[0] + 5],
  [LOGO[0] + 6, LOGO[1]],
];

async function playLogoThai(i: number) {
  expectRangesMeet(LOGO_THAI, LOGO[1], "the Logo part in Thai", LOGO[0]);
  await playBookPages(TH, ...at(LOGO_THAI, i));
}

/** The Logo part in Thai, the first range: every hand break, the page's own samples, no heading mark clipped. */
export const PreviewBookLogoThai: Story = {
  globals: { locale: "th" },
  args: { preview: { sequence: "book", page: at(LOGO_THAI, 0)[0] } },
  play: () => playLogoThai(0),
};

/** The Logo part in Thai, the last range, opened at its first page. */
export const PreviewBookLogoThaiEnd: Story = {
  globals: { locale: "th" },
  args: { preview: { sequence: "book", page: at(LOGO_THAI, 1)[0] } },
  play: () => playLogoThai(1),
};

/** The Logo part at 360: every page one scaled image, the document not scrolling sideways. */
export const PreviewBookLogoAt360: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: LOGO[0] } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    await expectPagesHoldAt360(dialog, LOGO[0], LOGO[1] - LOGO[0] + 1);
  },
};

/** The Colour and type part, pages 26 to 34 (the records' own range). */
const COLOUR = [firstPageOf("colour"), firstPageOf("use") - 1] as const;

/** The Colour and type part, pages 26 to 34: the opener, the palette, the live board of reasons, the contrast pairs, the dark set, the colour rules, type, scale and the Thai pitch. */
export const PreviewBookColour: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: COLOUR[0] } },
  play: () => playBookPages(EN, ...COLOUR),
};

/**
 * The Colour and type part in Thai is read in two stories (pages 33 and 34 add two ink reads, and the
 * live frames of 28, 30 and 31 cost a mount each). `expectRangesMeet` proves the two ranges cover the
 * part's pages once.
 */
const COLOUR_THAI: readonly PageRange[] = [
  [COLOUR[0], COLOUR[0] + 4],
  [COLOUR[0] + 5, COLOUR[1]],
];

async function playColourThai(i: number) {
  expectRangesMeet(COLOUR_THAI, COLOUR[1], "the Colour and type part in Thai", COLOUR[0]);
  await playBookPages(TH, ...at(COLOUR_THAI, i));
}

/** The Colour and type part in Thai, the first range: the opener to the dark set, hand breaks, no heading mark clipped. */
export const PreviewBookColourThai: Story = {
  globals: { locale: "th" },
  args: { preview: { sequence: "book", page: at(COLOUR_THAI, 0)[0] } },
  play: () => playColourThai(0),
};

/** The Colour and type part in Thai, the last range, opened at its first page: the rules, type, scale and the Thai pitch. */
export const PreviewBookColourThaiEnd: Story = {
  globals: { locale: "th" },
  args: { preview: { sequence: "book", page: at(COLOUR_THAI, 1)[0] } },
  play: () => playColourThai(1),
};

/** The Colour and type part at 360: every page one scaled image, the live frames whole, the document not scrolling sideways. */
export const PreviewBookColourAt360: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: COLOUR[0] } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    await expectPagesHoldAt360(dialog, COLOUR[0], COLOUR[1] - COLOUR[0] + 1);
  },
};

/**
 * Pages 26 to 34 with the dark toolbar: every line and ground draws in the paint its row names (no
 * transparent line outside a live frame), pages 29, 30 and 31 keep their grounds and panels as their
 * records say, and every live frame keeps its own mode (rows 19 and 34).
 */
export const PreviewBookColourDark: Story = {
  globals: { locale: "en", mode: "dark" },
  args: { preview: { sequence: "book", page: COLOUR[0] } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    const stage = stageOf(dialog);
    await waitFor(() => expect(countOf(dialog)).toBe(`${COLOUR[0]} / ${BOOK_LAST}`));
    for (let n = COLOUR[0]; n <= COLOUR[1]; n++) {
      const page = await waitFor(() => {
        const el = stage.querySelector<HTMLElement>(`[data-book-page="${n}"]`);
        expect(el).not.toBeNull();
        return el as HTMLElement;
      });
      const record = BOOK.find((p) => p.n === n) as BookPageRecord;
      expectBookLines(page, record);
      expectLiveFrames(page, record);
      if (n >= 29 && n <= 31) {
        const ground = record.ground as { token: string; mode: "light" | "dark" };
        expect(getComputedStyle(page).backgroundColor, `page ${n} ground`).toBe(
          paintRgb(ground.token, ground.mode),
        );
        (record.panels ?? []).forEach((panel, i) => {
          const el = page.querySelectorAll<HTMLElement>("[data-panel]")[i] as HTMLElement;
          expect(getComputedStyle(el).backgroundColor, `page ${n} panel ${i + 1}`).toBe(
            paintRgb(panel.flood.token, panel.flood.mode),
          );
        });
      }
      if (n < COLOUR[1]) {
        await userEvent.keyboard("{ArrowRight}");
        await waitFor(() => expect(countOf(dialog)).toBe(`${n + 1} / ${BOOK_LAST}`));
      }
    }
  },
};

/** The In use part, pages 35 to 51 (the records' own range). */
const USE = [firstPageOf("use"), BOOK_LAST] as const;

/** The first eight pages of the In use part: the opener, at a glance, the key visual, glass, moments, the board, the phones and the landing. */
export const PreviewBookInUse: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: USE[0] } },
  play: () => playBookPages(EN, USE[0], POSTER - 1),
};

/** The rest of the In use part: poster, panel, photo and share card, print, stationery, the badge, icons, motion and Not tested yet. */
export const PreviewBookInUseEnd: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: POSTER } },
  play: () => playBookPages(EN, POSTER, USE[1]),
};

/**
 * The In use part in Thai is read in three stories (pages 36, 38 to 42 and 45 mount live boards, pages
 * 36 and 46 decode many images, and 37 and 44 add an ink read each). `expectRangesMeet` proves the
 * three ranges cover the part's pages once (design 15.15.1 item 3, row 33).
 */
const USE_THAI: readonly PageRange[] = [
  [USE[0], USE[0] + 5],
  [USE[0] + 6, USE[0] + 11],
  [USE[0] + 12, USE[1]],
];

async function playUseThai(i: number) {
  expectRangesMeet(USE_THAI, USE[1], "the In use part in Thai", USE[0]);
  await playBookPages(TH, ...at(USE_THAI, i));
}

/** The In use part in Thai, the first range: the opener to the board, hand breaks, the key visual's heading marks whole. */
export const PreviewBookInUseThai: Story = {
  globals: { locale: "th" },
  args: { preview: { sequence: "book", page: at(USE_THAI, 0)[0] } },
  play: () => playUseThai(0),
};

/** The In use part in Thai, the second range, opened at its first page: the phones, the landing, the poster, the panel, the photograph and the print. */
export const PreviewBookInUseThaiSecond: Story = {
  globals: { locale: "th" },
  args: { preview: { sequence: "book", page: at(USE_THAI, 1)[0] } },
  play: () => playUseThai(1),
};

/** The In use part in Thai, the last range, opened at its first page: the stationery to the open checks. */
export const PreviewBookInUseThaiEnd: Story = {
  globals: { locale: "th" },
  args: { preview: { sequence: "book", page: at(USE_THAI, 2)[0] } },
  play: () => playUseThai(2),
};

/** The In use part at 360, its first eight pages: each page scaled as one image, nothing cut off. */
export const PreviewBookInUseAt360: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: USE[0] } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    await expectPagesHoldAt360(dialog, USE[0], POSTER - USE[0]);
  },
};

/** The In use part at 360, the rest of its pages. */
export const PreviewBookInUseAt360End: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: POSTER } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    await expectPagesHoldAt360(dialog, POSTER, USE[1] - POSTER + 1);
  },
};

/**
 * Pages 35 to 51 with the dark toolbar (rows 22 and 34, design 13.4 and 15.13): every page keeps the ground its
 * record names (the toolbar never repaints a page), the panels of a record keep their floods, no line or SVG shape
 * outside a live frame draws in transparent (`expectBookLines` runs the sweep), and each live frame keeps its own
 * mode and look (`expectLiveFrames`: the mode of its record, `inert`, no image but the landing's band).
 */
export const PreviewBookInUseDark: Story = {
  globals: { locale: "en", mode: "dark" },
  args: { preview: { sequence: "book", page: USE[0] } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    const stage = stageOf(dialog);
    await waitFor(() => expect(countOf(dialog)).toBe(`${USE[0]} / ${BOOK_LAST}`));
    for (let n = USE[0]; n <= USE[1]; n++) {
      const page = await waitFor(() => {
        const el = stage.querySelector<HTMLElement>(`[data-book-page="${n}"]`);
        expect(el).not.toBeNull();
        return el as HTMLElement;
      });
      const record = BOOK.find((p) => p.n === n) as BookPageRecord;
      expectBookLines(page, record);
      expectLiveFrames(page, record);
      const ground = record.ground as { token: string; mode: "light" | "dark" };
      expect(getComputedStyle(page).backgroundColor, `page ${n} ground`).toBe(
        paintRgb(ground.token, ground.mode),
      );
      (record.panels ?? []).forEach((panel, i) => {
        const el = page.querySelectorAll<HTMLElement>("[data-panel]")[i] as HTMLElement;
        expect(getComputedStyle(el).backgroundColor, `page ${n} panel ${i + 1}`).toBe(
          paintRgb(panel.flood.token, panel.flood.mode),
        );
      });
      // A frame keeps the mode of its record whatever the toolbar says: its own canvas paint resolves in that mode.
      for (const rec of LIVE_FRAMES.filter((f) => f.page === n)) {
        const boundary = frameOf(page, rec.id).querySelector<HTMLElement>("[data-design-profile]");
        const probe = document.createElement("div");
        probe.style.background = "var(--ds-surface-canvas)";
        boundary?.append(probe);
        const resolved = getComputedStyle(probe).backgroundColor;
        probe.parentNode?.removeChild(probe);
        expect(resolved, `${rec.id} paints in its own ${rec.mode} mode`).toBe(
          paintRgb("surface.canvas", rec.mode),
        );
      }
      if (n < USE[1]) {
        await userEvent.keyboard("{ArrowRight}");
        await waitFor(() => expect(countOf(dialog)).toBe(`${n + 1} / ${BOOK_LAST}`));
      }
    }
  },
};

/**
 * A page of the open book by number, one arrow at a time, each waited for by the count. It goes on
 * from the page the book shows when that is before `n` (a walk through rising pages presses each
 * arrow once), and starts from Home only for a page before it.
 */
async function goToBookPage(dialog: HTMLElement, n: number): Promise<HTMLElement> {
  let at = Number(countOf(dialog).split(" / ")[0]);
  if (n < at) {
    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(countOf(dialog)).toBe(`1 / ${BOOK_LAST}`));
    at = 1;
  }
  for (let k = at + 1; k <= n; k++) {
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(countOf(dialog)).toBe(`${k} / ${BOOK_LAST}`));
  }
  return waitFor(() => {
    const el = stageOf(dialog).querySelector<HTMLElement>(`[data-book-page="${n}"]`);
    expect(el).not.toBeNull();
    return el as HTMLElement;
  });
}

/** The pages whose ground the dark toolbar leaves as their record says, with the paint and mode of the record. */
const DARK_GROUNDS = [
  [1, "surface-board", "dark"],
  [firstPageOf("brand") + 10, "brand-signature", "light"],
  [firstPageOf("colour") - 1, "brand-signature", "light"],
] as const;

/**
 * The ground of each of `DARK_GROUNDS[first..last]` in the open dialog, read one page after another
 * (the dialog opened at the first of them). Two stories read the three pages: each page change
 * costs a fixed time, so the 24 arrows to the last page in one story ran long.
 */
async function playDarkGrounds(first: number, last: number) {
  const dialog = await dialogOf(EN.orvCanvas.preview.book);
  const ground = (token: string, mode: "light" | "dark") => {
    const probe = document.createElement("div");
    probe.setAttribute("data-mode", mode);
    probe.setAttribute("data-design-profile", "orivilo");
    probe.style.background = `var(--ds-${token})`;
    document.body.append(probe);
    const value = getComputedStyle(probe).backgroundColor;
    probe.parentNode?.removeChild(probe);
    return value;
  };
  for (const [n, token, mode] of DARK_GROUNDS.slice(first, last + 1)) {
    const page = await goToBookPage(dialog, n);
    expect(getComputedStyle(page).backgroundColor, `page ${n} ground`).toBe(ground(token, mode));
  }
}

/** The dark toolbar mode: the cover's and a brand page's grounds stay as their records say (rows 6 and 34). */
export const PreviewBookDark: Story = {
  globals: { locale: "en", mode: "dark" },
  args: { preview: { sequence: "book", page: 1 } },
  play: () => playDarkGrounds(0, 1),
};

/** The dark toolbar mode: the last logo page's ground stays as its record says, opened at that page. */
export const PreviewBookDarkEnd: Story = {
  globals: { locale: "en", mode: "dark" },
  args: { preview: { sequence: "book", page: at(DARK_GROUNDS, 2)[0] } },
  play: () => playDarkGrounds(2, 2),
};

/**
 * Pages 01 to 25 with the dark toolbar (design 13.4, rows F1 to F5): every rule, ring, guide and
 * ground draws in the paint its row names, the paper pages and page 22's gaps stay paper, and the
 * cover's deep ground stands off the Studio's dark stage. One pass over `from` to `to`, one arrow at
 * a time; the pass is two stories per language so that each stays well under the CI time limit.
 */
async function playLinesDark(words: Messages, from: number, to: number) {
  const dialog = await dialogOf(words.orvCanvas.preview.book);
  const stage = stageOf(dialog);
  await waitFor(() => expect(countOf(dialog)).toBe(`${from} / ${BOOK_LAST}`));
  for (let n = from; n <= to; n++) {
    const page = await waitFor(() => {
      const el = stage.querySelector<HTMLElement>(`[data-book-page="${n}"]`);
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    const record = BOOK.find((p) => p.n === n) as BookPageRecord;
    expectBookLines(page, record);
    if (n === 1)
      expect(getComputedStyle(page).backgroundColor, "the cover stands off the stage").not.toBe(
        getComputedStyle(stage).backgroundColor,
      );
    if (n === 22)
      expect(getComputedStyle(page).backgroundColor, "page 22's gaps with the dark toolbar").toBe(
        paintRgb("surface.hover", "light"),
      );
    if (n < to) {
      await userEvent.keyboard("{ArrowRight}");
      await waitFor(() => expect(countOf(dialog)).toBe(`${n + 1} / ${BOOK_LAST}`));
    }
  }
}

/** Every line and ground of pages 01 to 13 with the dark toolbar, in English. */
export const PreviewBookLinesDarkBrand: Story = {
  globals: { locale: "en", mode: "dark" },
  args: { preview: { sequence: "book", page: 1 } },
  play: () => playLinesDark(EN, 1, 13),
};

/** Every line and ground of pages 14 to 25 with the dark toolbar, in English. */
export const PreviewBookLinesDarkLogo: Story = {
  globals: { locale: "en", mode: "dark" },
  args: { preview: { sequence: "book", page: 14 } },
  play: () => playLinesDark(EN, 14, 25),
};

/** Pages 01 to 13 with the dark toolbar in Thai: no Studio colour shows through a page. */
export const PreviewBookLinesDarkBrandThai: Story = {
  globals: { locale: "th", mode: "dark" },
  args: { preview: { sequence: "book", page: 1 } },
  play: () => playLinesDark(TH, 1, 13),
};

/** Pages 14 to 25 with the dark toolbar in Thai. */
export const PreviewBookLinesDarkLogoThai: Story = {
  globals: { locale: "th", mode: "dark" },
  args: { preview: { sequence: "book", page: 14 } },
  play: () => playLinesDark(TH, 14, 25),
};

// ---- the brand's own material draws under the brand profile (ORV-323 `book-paper-1`, row 40)

/** The brand's paper, #F4F4F0, and the Studio's hue-free canvas, #F4F4F4, as the browser writes them. */
const BRAND_PAPER = "rgb(244, 244, 240)";
const STUDIO_CANVAS = "rgb(244, 244, 244)";

/** A custom property as a probe in one profile and mode reads it; the probe is its own boundary. */
function profileValue(profile: "neutral" | "orivilo", mode: "light" | "dark", property: string) {
  const probe = document.createElement("div");
  probe.setAttribute("data-mode", mode);
  probe.setAttribute("data-design-profile", profile);
  document.body.append(probe);
  const value = getComputedStyle(probe).getPropertyValue(property);
  probe.parentNode?.removeChild(probe);
  return value;
}

/**
 * `book-paper-1` (ORV-323 row 40): page 08, a `paper` page, is the brand's paper #F4F4F0 in both
 * toolbar modes, since the brand profile restates the light value of `surface.canvas` while the
 * Studio's own set stays #F4F4F4. In light mode the Studio's surfaces round the page (the dialog and
 * the stage) are not that value, and the Studio's own primary action is not the page's.
 */
async function playBookPaper(mode: "light" | "dark") {
  const dialog = await dialogOf(EN.orvCanvas.preview.book);
  const record = BOOK.find((p) => p.n === 8);
  expect(record?.layout, "page 08 is the audience page").toBe("audience");
  expect(record?.ground, "page 08 is a paper page").toEqual({
    token: "surface.canvas",
    mode: "light",
  });
  // The canvas emits the brand's CSS itself; a live frame elsewhere on the board emits it too, so
  // the ground below alone would not tell a canvas that forgot it.
  expect(
    document.querySelector("style[data-orivilo-canvas-css]"),
    "the canvas emits the brand profile's CSS",
  ).not.toBeNull();
  const page = await goToBookPage(dialog, 8);
  expect(getComputedStyle(page).backgroundColor, `page 08 ground, ${mode} toolbar`).toBe(
    BRAND_PAPER,
  );
  // Every scope on the page names the brand profile; none names the Studio's set.
  const scopes = [page, ...page.querySelectorAll<HTMLElement>("[data-design-profile]")];
  expect(scopes.length, "page 08 holds scopes").toBeGreaterThan(3);
  for (const el of scopes)
    expect(el.getAttribute("data-design-profile"), "a scope on page 08").toBe("orivilo");
  if (mode === "light") {
    for (const [what, el] of [
      ["the dialog", dialog],
      ["the stage", stageOf(dialog)],
    ] as const) {
      expect(getComputedStyle(el).backgroundColor, `${what} is not the brand's paper`).not.toBe(
        BRAND_PAPER,
      );
    }
    // The Studio's chrome keeps the neutral set: its primary action is ink, the page's is violet.
    const studio = profileValue("neutral", "light", "--ds-action-primary");
    const brand = profileValue("orivilo", "light", "--ds-action-primary");
    expect(studio, "the neutral set and the brand differ in the primary action").not.toBe(brand);
    expect(getComputedStyle(dialog).getPropertyValue("--ds-action-primary")).toBe(studio);
    expect(getComputedStyle(page).getPropertyValue("--ds-action-primary")).toBe(brand);
    expect(getComputedStyle(dialog).getPropertyValue("--ds-surface-canvas")).toBe(
      profileValue("neutral", "light", "--ds-surface-canvas"),
    );
  }
}

/** Page 08's paper in the light toolbar mode. */
export const PreviewBookPaper: Story = {
  globals: { locale: "en", mode: "light" },
  args: { preview: { sequence: "book", page: 8 } },
  play: () => playBookPaper("light"),
};

/** Page 08's paper in the dark toolbar mode: a paper page does not follow the mode. */
export const PreviewBookPaperDark: Story = {
  globals: { locale: "en", mode: "dark" },
  args: { preview: { sequence: "book", page: 8 } },
  play: () => playBookPaper("dark"),
};

/** A page of the open book, opened at it directly, as the brand's paper: the kinds of brand art. */
async function playPaperAt(n: number) {
  const dialog = await dialogOf(EN.orvCanvas.preview.book);
  const page = await waitFor(() => {
    const el = stageOf(dialog).querySelector<HTMLElement>(`[data-book-page="${n}"]`);
    expect(el).not.toBeNull();
    return el as HTMLElement;
  });
  expect(getComputedStyle(page).backgroundColor, `page ${n} ground`).toBe(BRAND_PAPER);
  expect(getComputedStyle(page).backgroundColor).not.toBe(STUDIO_CANVAS);
  return page;
}

/** A Logo part page on paper (16, the primary mark) is the brand's paper, and its dot is the brand's violet. */
export const PreviewBookPaperLogoPage: Story = {
  globals: { locale: "en", mode: "light" },
  args: { preview: { sequence: "book", page: 16 } },
  play: async () => {
    const page = await playPaperAt(16);
    const dot = page.querySelector<SVGElement>(".ds-logo__dot");
    expect(dot, "page 16 draws the mark").not.toBeNull();
    expect(getComputedStyle(dot as SVGElement).fill).toBe(
      resolvedColor(page, "--ds-brand-signature"),
    );
  },
};

/** The direction board's line piece, a paper flood in a node on the board, is the brand's paper. */
export const DirectionPaperPiece: Story = {
  globals: { locale: "en", mode: "light" },
  args: { chapter: "direction" },
  play: async ({ canvasElement }) => {
    const root = canvasElement;
    await ready(root);
    const tile = nodeEl(root, "d-board").querySelector<HTMLElement>(
      '[data-piece="line"] > .rounded-media',
    );
    expect(tile, "the line piece's tile").not.toBeNull();
    expect(getComputedStyle(tile as HTMLElement).backgroundColor).toBe(BRAND_PAPER);
    // The node card round the art is the Studio's own and stays the hue-free set.
    const card = nodeEl(root, "d-board");
    expect(getComputedStyle(card).getPropertyValue("--ds-surface-canvas")).toBe(
      profileValue("neutral", "light", "--ds-surface-canvas"),
    );
  },
};

/**
 * The brand's CSS is emitted once for the canvas, not once per paint: one style element for the
 * profile `orivilo`, holding the profile's own CSS, while many paints name the profile.
 */
export const BrandCssOnce: Story = {
  globals: { locale: "en", mode: "light" },
  args: { preview: { sequence: "book", page: 8 } },
  play: async ({ canvasElement }) => {
    await dialogOf(EN.orvCanvas.preview.book);
    const sheets = document.querySelectorAll("style[data-orivilo-canvas-css]");
    expect(sheets, "the canvas's brand style elements").toHaveLength(1);
    expect(sheets[0]?.textContent).toBe(BRAND_PROFILES[0]?.emitCss());
    expect(
      document.querySelectorAll('[data-design-profile="orivilo"]').length,
      "many paints name the brand profile",
    ).toBeGreaterThan(10);
    expect(canvasElement.querySelectorAll("style[data-orivilo-canvas-css]")).toHaveLength(1);
  },
};

/**
 * A Studio screen inside the prototype keeps the neutral set: the one lime intent button of the
 * phone's board screen sits in its own neutral light scope, so `action.intent` stays the Studio's
 * lime and not the brand's violet that the profile `orivilo` remaps it to.
 */
export const StudioFrameStaysNeutral: Story = {
  globals: { locale: "en", mode: "light" },
  args: { preview: { sequence: "inUse", page: 3 } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.node.inUseBoard);
    const stage = stageOf(dialog);
    await imagesLoaded(stage);
    const button = await waitFor(() => {
      const el = stage.querySelector<HTMLElement>('.ds-button[data-variant="intent"]');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    const scope = button.closest<HTMLElement>("[data-design-profile]");
    expect(scope?.getAttribute("data-design-profile"), "the button's scope").toBe("neutral");
    const studio = profileValue("neutral", "light", "--ds-action-intent");
    const brand = profileValue("orivilo", "light", "--ds-action-intent");
    expect(studio, "the neutral set and the brand differ in action.intent").not.toBe(brand);
    expect(getComputedStyle(button).getPropertyValue("--ds-action-intent")).toBe(studio);
  },
};

const GLASS_IDS = IMAGES.filter((i) => i.treatment === "render").map((i) => i.id);
/** The four scenes of the In use part. */
const SCENE_IDS: ImageId[] = ["scene-two-phones", "scene-poster", "scene-panel", "scene-badge"];

/** A page whose glass renders are missing keeps its ground, its footer and its text, and draws no image. */
function expectGlassMissingKept(page: HTMLElement, record: BookPageRecord) {
  expect(page.querySelectorAll("img"), `page ${record.n} draws no image`).toHaveLength(0);
  expect(page.querySelector("[data-furniture='bottom']")?.textContent).toContain(
    EN.orvCanvas.wall.footer,
  );
  expect((page.textContent ?? "").length, `page ${record.n} keeps its text`).toBeGreaterThan(30);
  const ground = record.ground as { token: string; mode: "light" | "dark" };
  expect(getComputedStyle(page).backgroundColor, `page ${record.n} keeps its ground`).toBe(
    paintRgb(ground.token, ground.mode),
  );
}

/** The glass renders missing: pages 1, 3, 4, 7, 9 and 14 keep their ground and text and draw no image. */
export const MissingGlass: Story = {
  globals: { locale: "en" },
  args: {
    preview: { sequence: "book", page: 1 },
    missingImages: GLASS_IDS,
  },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    // The colour part opens at its own page in `MissingGlassColour`: a walk to it is 25 more arrows.
    const withGlass = BOOK.filter((p) => p.glass && p.n < firstPageOf("colour"));
    expect(withGlass.length).toBeGreaterThan(0);
    for (const record of withGlass) {
      expectGlassMissingKept(await goToBookPage(dialog, record.n), record);
    }
  },
};

/** The glass renders missing on the colour part's opener: page 26 keeps its ground, numeral, name and list. */
export const MissingGlassColour: Story = {
  globals: { locale: "en" },
  args: {
    preview: { sequence: "book", page: firstPageOf("colour") },
    missingImages: GLASS_IDS,
  },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    const withGlass = BOOK.filter(
      (p) => p.glass && p.n >= firstPageOf("colour") && p.n < firstPageOf("use"),
    );
    expect(
      withGlass.map((p) => p.n),
      "the colour part lays glass on its opener only",
    ).toEqual([firstPageOf("colour")]);
    for (const record of withGlass) {
      const page = await bookPageEl(dialog, record.n);
      expectGlassMissingKept(page, record);
      const part = partOf("colour");
      expect(page.textContent, "the numeral").toContain(part.numeral ?? "");
      expect(page.textContent, "the name").toContain(copyOf(EN, part.name));
      for (const name of namesOfPart("colour"))
        expect(page.textContent, `the list names ${name.n}`).toContain(copyOf(EN, name.title));
    }
  },
};

/**
 * A page whose scene is missing (row 32, design D-36, D-41, D-43): the tile or the page shows the ground and the
 * missing line with the image id, no art on a face, no frame's box, no intent button, no AI label and no `img` of that scene.
 */
function expectSceneMissing(
  page: HTMLElement,
  ids: readonly string[],
  what: string,
  words: Messages = EN,
) {
  for (const id of ids) {
    const tiles = [...page.querySelectorAll<HTMLElement>(`[data-photo="${id}"]`)];
    expect(tiles.length, `${what} ${id} slot`).toBeGreaterThan(0);
    for (const tile of tiles) {
      expect(tile.textContent, `${what} ${id} id`).toContain(id);
      expect(tile.textContent, `${what} ${id} line`).toContain(words.orvCanvas.image.missing);
      expect(tile.querySelectorAll("img"), `${what} ${id} no picture`).toHaveLength(0);
    }
  }
  expect(page.querySelectorAll("[data-scene-art]"), `${what} no art`).toHaveLength(0);
  expect(page.querySelectorAll("[data-frame-slot]"), `${what} no screen`).toHaveLength(0);
  expect(page.querySelectorAll(".ds-button"), `${what} no button`).toHaveLength(0);
}

/** The titles a missing scene's page keeps: page 41's two captions, the scene pages' one title. */
function titlesOfScenePage(record: BookPageRecord, words: Messages): string[] {
  const content = record.content;
  if (content?.kind === "scene") return [textOf(words, content.title.text)];
  if (content?.kind === "phones") return content.blocks.map((b) => textOf(words, b.title.text));
  return [];
}

/** The four scenes missing, from page 36 to the station panel: tiles, the phones page, the poster and the panel keep their ground and title. */
export const MissingScenes: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: bookOf("glance") }, missingImages: SCENE_IDS },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    const checked: number[] = [];
    for (let n = bookOf("glance"); n <= bookOf("scene") + 1; n++) {
      const page = await goToBookPage(dialog, n);
      const record = BOOK.find((p) => p.n === n) as BookPageRecord;
      // Row 32: the labels of a scene's page go with its picture (41, 43, 44); every other page keeps its own.
      expectLabelsOf(page, n, EN, record.layout === "phones" || record.layout === "scene");
      if (n === bookOf("glance")) {
        expectSceneMissing(
          page,
          ["scene-panel", "scene-poster", "scene-two-phones", "scene-badge"],
          "page 36",
        );
        // The sign is not one of the four: its picture stays, and the glass tile keeps its render.
        expect(page.querySelector('[data-photo="scene-sign"] img')).not.toBeNull();
      } else if (record.layout === "phones" || record.layout === "scene") {
        const content = record.content;
        const id = content?.kind === "scene" ? SCENE_ART[content.art].image : "scene-two-phones";
        expectSceneMissing(page, [id], `page ${n}`);
        expectMissingLinePlaced(page, id, titlesOfScenePage(record, EN), `page ${n}`);
        const title = content?.kind === "scene" ? content.title : undefined;
        if (title)
          expect(page.textContent, `page ${n} keeps its title`).toContain(textOf(EN, title.text));
        if (content?.kind === "scene")
          expect(page.textContent, `page ${n} hides its label`).not.toContain(
            textOf(EN, content.label.text),
          );
      } else continue;
      checked.push(n);
    }
    expect(checked, "36, 41, 43 and 44 were read").toEqual([36, PHONES, POSTER, POSTER + 1]);
  },
};

/** The badge's scene missing, opened at page 48: the ground and the missing line, the title kept, no art and no label. */
export const MissingScenesBadge: Story = {
  globals: { locale: "en" },
  args: {
    preview: { sequence: "book", page: bookOf("scene") + 5 },
    missingImages: ["scene-badge"],
  },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    const n = bookOf("scene") + 5;
    const page = await bookPageEl(dialog, n);
    expectSceneMissing(page, ["scene-badge"], `page ${n}`);
    expectMissingLinePlaced(
      page,
      "scene-badge",
      titlesOfScenePage(BOOK.find((p) => p.n === n) as BookPageRecord, EN),
      `page ${n}`,
    );
    expectLabelsOf(page, n, EN, true);
    const content = BOOK.find((p) => p.n === n)?.content;
    if (content?.kind !== "scene") throw new Error("page 48 holds no scene");
    expect(page.textContent, "the title is kept").toContain(textOf(EN, content.title.text));
    expect(page.textContent, "the label goes").not.toContain(textOf(EN, content.label.text));
    expect(page.textContent, "no name is shown").not.toMatch(/[A-Z][a-z]+ [A-Z][a-z]+ /);
  },
};

/** M1 in Thai (ORV-329): the missing line of pages 41, 43 and 44 stands where it does in English, clear of the footer and the titles. */
export const MissingScenesThai: Story = {
  globals: { locale: "th" },
  args: { preview: { sequence: "book", page: PHONES }, missingImages: SCENE_IDS },
  play: async () => {
    const dialog = await dialogOf(TH.orvCanvas.preview.book);
    for (const n of [PHONES, POSTER, POSTER + 1]) {
      const page = await goToBookPage(dialog, n);
      const record = BOOK.find((p) => p.n === n) as BookPageRecord;
      const content = record.content;
      const id = content?.kind === "scene" ? SCENE_ART[content.art].image : "scene-two-phones";
      expectSceneMissing(page, [id], `page ${n}`, TH);
      expectMissingLinePlaced(page, id, titlesOfScenePage(record, TH), `page ${n}`);
    }
  },
};

/** M1 in Thai on the badge page (48): the same place and clearance as in English. */
export const MissingScenesBadgeThai: Story = {
  globals: { locale: "th" },
  args: {
    preview: { sequence: "book", page: bookOf("scene") + 5 },
    missingImages: ["scene-badge"],
  },
  play: async () => {
    const dialog = await dialogOf(TH.orvCanvas.preview.book);
    const n = bookOf("scene") + 5;
    const page = await bookPageEl(dialog, n);
    expectSceneMissing(page, ["scene-badge"], `page ${n}`, TH);
    expectMissingLinePlaced(
      page,
      "scene-badge",
      titlesOfScenePage(BOOK.find((p) => p.n === n) as BookPageRecord, TH),
      `page ${n}`,
    );
  },
};

/** The glass renders missing on the In use part: 35, 37 and 47 keep their ground, footer and text and show no glass render. */
export const MissingGlassUse: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: firstPageOf("use") }, missingImages: GLASS_IDS },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    for (const n of [firstPageOf("use"), bookOf("keyvisual"), bookOf("stationery")]) {
      const page = await goToBookPage(dialog, n);
      expectGlassMissingKept(page, BOOK.find((p) => p.n === n) as BookPageRecord);
      // A missing glass render takes no label with it (row 32): 37's and 47's stay.
      expectLabelsOf(page, n, EN);
    }
  },
};

/** The direction board open at page 1: the board fills the stage, the others show one piece each. */
export const PreviewDirectionBoard: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "direction", page: 1 } },
  play: async () => {
    const title = EN.orvCanvas.node.directionBoard;
    const dialog = await dialogOf(title);
    expect(countOf(dialog)).toBe("1 / 6");
    const stage = stageOf(dialog);
    await imagesLoaded(stage);
    const art = stage.querySelector<HTMLElement>("[data-art-frame]") as HTMLElement;
    expect(
      Math.abs(art.getBoundingClientRect().height - stageBox(stage).height),
    ).toBeLessThanOrEqual(2);
    await expectPaperBounds(stage, { ink: ALL_SIDES, tiles: true });
    expect(within(dialog).getByText(copyOf(EN, "image.label"))).toBeDefined();
    const sequence = SEQUENCES.find((s) => s.id === "direction");
    for (let n = 2; n <= 6; n++) {
      await userEvent.keyboard("{ArrowRight}");
      await waitFor(() => expect(countOf(dialog)).toBe(`${n} / 6`));
      await waitFor(() => expect(stage.querySelectorAll("[data-piece]").length).toBe(0));
      const rec = at(sequence?.pages ?? [], n - 1);
      expect(Object.keys(rec.show)[0]).toBe("piece");
      await expectPaperBounds(stage, { ink: ALL_SIDES, tiles: true });
      const footer = within(dialog).getByText(copyOf(EN, rec.caption));
      expect(footer.closest("[data-stage]")).toBeNull();
      expect(stage.textContent).not.toContain(copyOf(EN, rec.caption));
    }
  },
};

/** The direction board in dark mode: the stage and the page still meet at a line of the subtle border (row 28). */
export const PreviewDirectionBoardDark: Story = {
  globals: { locale: "en", mode: "dark" },
  args: { preview: { sequence: "direction", page: 1 } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.node.directionBoard);
    const stage = stageOf(dialog);
    await imagesLoaded(stage);
    await expectPaperBounds(stage, { ink: ALL_SIDES, tiles: true });
  },
};

/** The brand in use board open at page 1 of 8: each scene piece reads its face back. */
export const PreviewInUseBoard: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "inUse", page: 1 } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.node.inUseBoard);
    expect(countOf(dialog)).toBe("1 / 8");
    const stage = stageOf(dialog);
    await imagesLoaded(stage);
    await expectPaperBounds(stage, { ink: ALL_SIDES, tiles: true });
    expectQuadsRead(stage);
    expectMarksAreLogos(stage);
    await expectDigitalPieces(stage, EN);
    // One label (honest-1), in the caption and not on the art.
    expect(within(dialog).getAllByText(copyOf(EN, "use.note"))).toHaveLength(1);
    expect(stage.textContent).not.toContain(copyOf(EN, "use.note"));
    // At 1440 by 900 the board fills the stage height within 2 px (row 29, as row 28 for the direction board).
    await atWindow(1440, 900, async () => {
      await fontsReady();
      const art = stage.querySelector<HTMLElement>("[data-art-frame]") as HTMLElement;
      expect(
        Math.abs(art.getBoundingClientRect().height - stageBox(stage).height),
        "the board fills the stage",
      ).toBeLessThanOrEqual(2);
    });
    const sequence = SEQUENCES.find((s) => s.id === "inUse");
    for (let n = 2; n <= 8; n++) {
      await userEvent.keyboard("{ArrowRight}");
      await waitFor(() => expect(countOf(dialog)).toBe(`${n} / 8`));
      const rec = at(sequence?.pages ?? [], n - 1);
      if ("piece" in rec.show) {
        const piece = PIECES.find((p) => p.id === (rec.show as { piece: string }).piece);
        if (piece?.content.kind === "scene") {
          await imagesLoaded(stage);
          expectQuadsRead(stage);
          expect(expectSceneLockups(stage), `${piece.id} lockup on its page`).toBe(1);
        }
        if (piece?.id === "phone" || piece?.id === "icon") {
          await imagesLoaded(stage);
          // The piece's own page holds the one phone picture (the stage holds nothing else).
          expectPhoneScene(stage, `${piece.id} page`, { round: radiusOf(stage, "rounded-round") });
        }
        // One intent button on the whole board, in the phone: its page holds it, no other does.
        expect(
          stage.querySelectorAll('.ds-button[data-variant="intent"]'),
          `${piece?.id} page intent buttons`,
        ).toHaveLength(piece?.id === "phone" ? 1 : 0);
        if (piece?.id === "window") {
          const browser = stage.querySelector<HTMLElement>("[data-browser]") as HTMLElement;
          await waitFor(() => expectAppBoardFitted(browser, "the window page"));
          expectWindowBoard(browser, "the window page");
          expectEdgesOnPorts(browser, "the window page", 6);
        }
        await expectPaperBounds(stage, { ink: ALL_SIDES, tiles: true });
      }
    }
  },
};

/**
 * The guidebook preview keeps the reader's place after any scroll (ORV-280 C9): a scroll event that
 * the re-apply did not cause itself stops the re-apply. A programmatic `scrollTop` change stands in
 * for a scrollbar drag, which fires no wheel, key, pointer or touch event on the area.
 */
export const PreviewProductPagesScrollbar: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "pages", page: 3 } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.pages);
    const stage = stageOf(dialog);
    const foundation = await waitFor(() => {
      const el = stage.querySelector<HTMLElement>(FOUNDATION);
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    const viewport = stage.querySelector<HTMLElement>(
      "[data-radix-scroll-area-viewport]",
    ) as HTMLElement;
    await waitFor(() => expect(viewport.scrollTop).toBeGreaterThan(0));
    const gapOf = () =>
      foundation.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
    expect(Math.abs(gapOf())).toBeLessThanOrEqual(24);
    // The browser keeps an anchored node in place by itself; switch that off to read the page.
    viewport.style.overflowAnchor = "none";
    // The drag: the position changes by script, and the scroll event is the only sign of it.
    const scrolled = new Promise((done) =>
      viewport.addEventListener("scroll", done, { once: true }),
    );
    const before = viewport.scrollTop;
    viewport.scrollTop = before + 120;
    await scrolled;
    expect(viewport.scrollTop).toBeGreaterThan(before + 100);
    const spacer = document.createElement("div");
    spacer.style.height = "240px";
    foundation.before(spacer);
    await frames(4);
    expect(gapOf(), "the reader's place is kept after a scroll that is theirs").toBeGreaterThan(
      100,
    );
    spacer.remove();
  },
};

/**
 * The product pages (spec ORV-309 rows 6 and 7): the landing, the app, then the guidebook, each live
 * at its design width. The guidebook opens at its foundation heading in both languages, with no
 * Thai mark cut, and keeps the reader's place once they scroll.
 */
async function playPreviewProductPages(canvasElement: HTMLElement, words: Messages) {
  const dialog = await dialogOf(words.orvCanvas.preview.pages);
  expect(countOf(dialog)).toBe("3 / 3");
  const stage = stageOf(dialog);
  const foundation = await waitFor(() => {
    const el = stage.querySelector<HTMLElement>(FOUNDATION);
    expect(el).not.toBeNull();
    return el as HTMLElement;
  });
  const viewport = stage.querySelector<HTMLElement>(
    "[data-radix-scroll-area-viewport]",
  ) as HTMLElement;
  await waitFor(() => expect(viewport.scrollTop).toBeGreaterThan(0));
  const gapOf = () => foundation.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
  expect(Math.abs(gapOf()), "the heading is at the top of the frame").toBeLessThanOrEqual(24);
  expectNoGlyphClip(foundation.querySelector("h2") as Element, viewport);
  // A font that swaps in after mount, or a late image, grows the page above the heading: the
  // guidebook opens at its heading again (review R1-7) until the reader moves the page.
  const spacer = (height: number) => {
    const el = document.createElement("div");
    el.style.height = `${height}px`;
    foundation.before(el);
    return el;
  };
  // The browser keeps an anchored node in place by itself; switch that off to read the page.
  viewport.style.overflowAnchor = "none";
  const above = spacer(240);
  await waitFor(() =>
    expect(Math.abs(gapOf()), "the heading stays at the top").toBeLessThanOrEqual(24),
  );
  viewport.dispatchEvent(new WheelEvent("wheel", { deltaY: 1 }));
  const grown = spacer(240);
  await frames(4);
  expect(gapOf(), "the reader's place is kept once they scroll").toBeGreaterThan(100);
  above.remove();
  grown.remove();
  expect(dialog.querySelector("h2")).not.toBeNull();
  expect(
    [...canvasElement.querySelectorAll("h1")].filter(
      (h) => !h.closest("[data-live-frame], [data-art-frame]"),
    ),
  ).toHaveLength(1);
  // Row 7: page 3 is the guidebook, then the app (page 2) and the landing (page 1), all live.
  await waitFor(() => expectLivePage(stage, "page 3", words));
  await userEvent.keyboard("{ArrowLeft}");
  await waitFor(() => expect(countOf(dialog)).toBe("2 / 3"));
  await waitFor(() => expectLivePage(stage, "page 2", words));
  expect(within(dialog).getByText(words.orvCanvas.node.app)).toBeDefined();
  expect(within(dialog).getByText(words.orvCanvas.product.appNote)).toBeDefined();
  // The app fills its 1280 x 800 box scaled to the stage, whole.
  const app = stage.querySelector<HTMLElement>("[data-live-frame]") as HTMLElement;
  await waitFor(() => expectAppBoardFitted(app, "page 2"));
  await waitFor(() => expectEdgesOnPorts(stage, "product page 2", 20));
  const box = app.getBoundingClientRect();
  expect(box.width / box.height).toBeCloseTo(1280 / 800, 1);
  await userEvent.keyboard("{ArrowLeft}");
  await waitFor(() => expect(countOf(dialog)).toBe("1 / 3"));
  await waitFor(() => expectLivePage(stage, "page 1", words, true));
  await waitFor(() => expectEdgesOnPorts(stage, "product page 1", 26));
  expect(within(dialog).getByText(words.orvCanvas.node.landing)).toBeDefined();
  expect(within(dialog).getByText(words.orvCanvas.product.landingNote)).toBeDefined();
}

/** The product pages in English: the guidebook opens at its foundation heading. */
export const PreviewProductPages: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "pages", page: 3 } },
  play: async ({ canvasElement }) => playPreviewProductPages(canvasElement, EN),
};

/** The same pages in Thai: the heading is at the same place and its marks are whole. */
export const PreviewProductPagesThai: Story = {
  globals: { locale: "th" },
  args: { preview: { sequence: "pages", page: 3 } },
  play: async ({ canvasElement }) => playPreviewProductPages(canvasElement, TH),
};

/**
 * The viewer's focus mark belongs to the viewer's own scroll region only (design R3-I.5, re-check
 * R3). The landing page's ScrollArea sits inside the stage; focused by keyboard it keeps its own
 * inset halo and does not light the viewer's border. Computed styles only.
 */
export const PreviewProductPagesPageFocus: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "pages", page: 1 } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.pages);
    const stage = stageOf(dialog);
    const region = await waitFor(() => {
      const el = stage.querySelector<HTMLElement>(".ds-scroll__viewport");
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    // A key press makes the next focus a keyboard focus; the region then takes it from the pager.
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    if (document.activeElement !== region) region.focus({ preventScroll: true });
    expect(document.activeElement, "the page region holds focus").toBe(region);
    expect(region.matches(":focus-visible"), "the page region shows focus").toBe(true);
    const ring = resolvedColor(dialog, "--ds-focus-ring");
    const style = getComputedStyle(dialog);
    for (const side of ["Top", "Right", "Bottom", "Left"] as const) {
      expect(style[`border${side}Color`], `the viewer's ${side} border is not the ring`).not.toBe(
        ring,
      );
    }
    expect(style.boxShadow, "the viewer holds no inset halo of its own").not.toContain("inset");
    // R1 (ORV-336): the page fills the region edge to edge and paints over anything inside it, so
    // the mark lies outside the page, on the region's root, in the stage's padding.
    expectScrollMarkClear(region);
  },
};

/** The pager sits in the middle of the caption's row: its centre is the footer's centre, within 1 px. */
function expectPagerCentred(dialog: HTMLElement) {
  const group = pagerOf(dialog, "next").parentElement as HTMLElement;
  const footer = group.parentElement as HTMLElement;
  const centre = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return (r.left + r.right) / 2;
  };
  expect(
    Math.abs(centre(group) - centre(footer)),
    `the pager is ${(centre(group) - centre(footer)).toFixed(1)} px off the footer's centre at ${window.innerWidth}`,
  ).toBeLessThanOrEqual(1);
}

/** The first page of the brandbook at 360: the footer is one column, the panel 360 wide (it fills the window below 480), focus on Next, the pager centred (also at 599). */
export const PreviewAt360: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: 1 } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    await atWindow(360, 760, async () => {
      expect(dialog.getBoundingClientRect().width).toBeCloseTo(360, 0);
      await waitFor(() => expect(document.activeElement).toBe(pagerOf(dialog, "next")));
      const footer = pagerOf(dialog, "next").closest("[data-pager]")?.parentElement?.parentElement;
      const columns = getComputedStyle(footer as Element).gridTemplateColumns.split(" ").length;
      expect(columns, "one column").toBe(1);
      const stage = stageOf(dialog);
      const art = stage.querySelector<HTMLElement>("[data-art-frame]") as HTMLElement;
      expect(art.getBoundingClientRect().right).toBeLessThanOrEqual(
        stage.getBoundingClientRect().right + 0.5,
      );
      expectPagerCentred(dialog);
    });
    // Row 30 (C6): just under the 600 px break the pager is still centred, as it is above it.
    await atWindow(599, 760, async () => {
      await fontsReady();
      expectPagerCentred(dialog);
    });
  },
};

/**
 * Spec ORV-309 rows 11 and 12 at 360: every page of the In use preview and of brandbook part 03
 * holds its art inside the stage with no sideways scroll, the pieces inside the art.
 */
async function expectPagesHoldAt360(dialog: HTMLElement, from: number, count: number) {
  await atWindow(360, 760, async () => {
    const stage = stageOf(dialog);
    for (let n = from; n < from + count; n++) {
      await waitFor(() => expect(countOf(dialog)).toMatch(new RegExp(`^${n} / `)));
      await fontsReady();
      const art = stage.querySelector<HTMLElement>("[data-art-frame]") as HTMLElement;
      expect(art.scrollWidth, `page ${n}: the frame's scrollWidth`).toBe(art.clientWidth);
      const frame = art.getBoundingClientRect();
      expect(frame.right, `page ${n}: inside the stage`).toBeLessThanOrEqual(
        stage.getBoundingClientRect().right + 0.5,
      );
      expect(
        document.documentElement.scrollWidth,
        `page ${n}: the document does not scroll sideways`,
      ).toBe(document.documentElement.clientWidth);
      for (const piece of art.querySelectorAll<HTMLElement>("[data-piece], [data-placement]")) {
        const r = piece.getBoundingClientRect();
        const label = piece.dataset.piece ?? piece.dataset.placement;
        expect(r.left, `page ${n} ${label} left`).toBeGreaterThanOrEqual(frame.left - 1);
        expect(r.right, `page ${n} ${label} right`).toBeLessThanOrEqual(frame.right + 1);
        expect(r.bottom, `page ${n} ${label} bottom`).toBeLessThanOrEqual(frame.bottom + 1);
      }
      // The live frames of pages 28, 30 and 31 scale with the page: each at its record's share of the
      // page's width, and every button, badge and node whole inside it (design 14.6, "At 360").
      for (const live of art.querySelectorAll<HTMLElement>("[data-frame-id]")) {
        const rec = LIVE_FRAMES.find(
          (f) => f.id === live.dataset.frameId,
        ) as (typeof LIVE_FRAMES)[number];
        const box = live.getBoundingClientRect();
        expect(box.width / frame.width, `page ${n} ${rec.id} share of the page`).toBeCloseTo(
          rec.box.w,
          2,
        );
        // F40's browser bleeds off its tile and F42's landing is a page longer than its frame: both crop their
        // tree by design, so only their share of the page is held, not each part whole.
        if (rec.id === "F40" || rec.id === "F42") continue;
        // A board lays its nodes out a moment after it mounts, so the parts are read once they are placed.
        await waitFor(() => {
          for (const part of live.querySelectorAll<HTMLElement>(
            ".ds-button, .ds-badge, .ds-node",
          )) {
            const r = part.getBoundingClientRect();
            // A part the frame does not show (the top bar's menu button, which a wide bar hides) has no box.
            if (r.width === 0 && r.height === 0) continue;
            expect(r.left, `page ${n} ${rec.id} part left`).toBeGreaterThanOrEqual(box.left - 1);
            expect(r.right, `page ${n} ${rec.id} part right`).toBeLessThanOrEqual(box.right + 1);
            expect(r.top, `page ${n} ${rec.id} part top`).toBeGreaterThanOrEqual(box.top - 1);
            expect(r.bottom, `page ${n} ${rec.id} part bottom`).toBeLessThanOrEqual(box.bottom + 1);
          }
        });
      }
      // ORV-312 row 10: the phone board scales as one with its picture, nothing reflowed.
      const board = [...art.querySelectorAll("[data-phone-screen]")].some((screen) =>
        screen.querySelector("header"),
      );
      if (board) await waitFor(() => expectPhoneBoard(art, `page ${n} at 360`));
      if (n < from + count - 1) {
        await userEvent.keyboard("{ArrowRight}");
      }
    }
  });
}

/** The In use board at 360: all 8 pages (the board, then each piece) hold. */
export const PreviewInUseBoardAt360: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "inUse", page: 1 } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.node.inUseBoard);
    await expectPagesHoldAt360(dialog, 1, 8);
  },
};

/**
 * Moves the preview off `page` and back, `times` times: each return mounts the piece again. The cards
 * are read at every open and must equal the first (ORV-312 row 4: the board is placed by number, no
 * fit, no measure, no effect).
 */
async function expectSamePhoneOnEveryOpen(
  dialog: HTMLElement,
  page: number,
  count: number,
  first: Record<string, number[]>,
  times = 2,
) {
  const stage = stageOf(dialog);
  for (let open = 1; open <= times; open++) {
    const before = phoneRead(stage).screen;
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(countOf(dialog)).toBe(`${page + 1} / ${count}`));
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(countOf(dialog)).toBe(`${page} / ${count}`));
    let again: Record<string, number[]> = {};
    await waitFor(() => {
      again = expectPhoneBoard(stage, `open ${open + 1}`);
    });
    expect(phoneRead(stage).screen, `open ${open + 1} mounted the phone again`).not.toBe(before);
    for (const [id, box] of Object.entries(first)) {
      (again[id] as number[]).forEach((got, i) => {
        expect(
          Math.abs(got - (box[i] as number)),
          `open ${open + 1} ${id} box ${i} moved by ${Math.abs(got - (box[i] as number)).toFixed(3)}`,
        ).toBeLessThanOrEqual(0.01);
      });
    }
  }
}

/**
 * ORV-312 rows 1 to 5 on piece B's own page: the phone shows the board in English (the app bar, seven
 * nodes, six edges held by the edge rule, one lime button), the caption's new lines,
 * and the same view on three opens.
 */
export const PreviewPhoneBoard: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "inUse", page: 3 } },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.node.inUseBoard);
    expect(countOf(dialog)).toBe("3 / 8");
    const stage = stageOf(dialog);
    await imagesLoaded(stage);
    expect(within(dialog).getByText(EN.orvCanvas.use.phone)).toBeDefined();
    expect(within(dialog).getByText(EN.orvCanvas.use.phoneSub)).toBeDefined();
    // The edges first: they are drawn once every node is measured, and they are the row 3 check.
    await waitFor(() => expectEdgeRule(stage, "page 3"));
    let first: Record<string, number[]> = {};
    await waitFor(() => {
      first = expectPhoneBoard(stage, "page 3");
    });
    expectPhoneIntent(stage, "page 3", EN);
    expectPhoneLines(stage, "page 3", "en");
    await expectSamePhoneOnEveryOpen(dialog, 3, 8, first);
  },
};

/** ORV-312 rows 3, 5 and 8 in Thai, on a dark stage: the edges held by the edge rule, every label Thai and whole. */
export const PreviewPhoneBoardThai: Story = {
  globals: { locale: "th", mode: "dark" },
  args: { preview: { sequence: "inUse", page: 3 } },
  play: async () => {
    const dialog = await dialogOf(TH.orvCanvas.node.inUseBoard);
    expect(countOf(dialog)).toBe("3 / 8");
    const stage = stageOf(dialog);
    await imagesLoaded(stage);
    expect(within(dialog).getByText(TH.orvCanvas.use.phone)).toBeDefined();
    expect(within(dialog).getByText(TH.orvCanvas.use.phoneSub)).toBeDefined();
    await waitFor(() => expectEdgeRule(stage, "page 3 th"));
    expectPhoneThai(stage, "page 3 th");
    await waitFor(() => expectPhoneBoard(stage, "page 3 th"));
    expectPhoneIntent(stage, "page 3 th", TH);
    expectPhoneLines(stage, "page 3 th", "th");
  },
};

/** The page of the open book, once it shows. */
async function bookPageEl(dialog: HTMLElement, n: number) {
  return (await waitFor(() => {
    const el = stageOf(dialog).querySelector<HTMLElement>(`[data-book-page="${n}"]`);
    expect(el).not.toBeNull();
    return el as HTMLElement;
  })) as HTMLElement;
}

/**
 * The two-phones page opened directly (design 15.2.4, row 25): the count "41 / 51", the one scene picture, each
 * phone's screen box where the record's device puts it, and the live screens laid in them: the board at 390 with
 * its one lime intent button on the left, the home screen with the real mark on the right, no image on either.
 */
async function playTwoPhonesPage(words: Messages) {
  const dialog = await dialogOf(words.orvCanvas.preview.book);
  await waitFor(() => expect(countOf(dialog)).toBe(`${PHONES} / ${BOOK_LAST}`));
  const page = await bookPageEl(dialog, PHONES);
  await imagesLoaded(page);
  await fontsReady();
  const record = BOOK.find((p) => p.n === PHONES) as BookPageRecord;
  expectUsePage(page, record, words);
  expectLiveFrames(page, record);
  expectUseFrames(page, record, words);
  expect(page.querySelectorAll("img"), "one picture, no image on a screen").toHaveLength(1);
  expect(
    page.querySelectorAll(".ds-button[data-variant='intent']"),
    "one intent button, in the board screen",
  ).toHaveLength(1);
}

/** The two-phones page opened at 41 of 51 (ORV-332 row 25), in English. */
export const PreviewPhoneBoardBrandbook: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: PHONES } },
  play: () => playTwoPhonesPage(EN),
};

/** The two-phones page at 41 of 51 in Thai, on a dark stage: both captions on two lines, inside the margins. */
export const PreviewPhoneBoardBrandbookThai: Story = {
  globals: { locale: "th", mode: "dark" },
  args: { preview: { sequence: "book", page: PHONES } },
  play: () => playTwoPhonesPage(TH),
};

/** A canvas that mounts again each time its button is pressed: the same board, a fresh mount. */
function Remounting(args: ComponentProps<typeof OriviloCanvas>) {
  const [opens, setOpens] = useState(1);
  return (
    <>
      <button type="button" className="sr-only" data-remount="" onClick={() => setOpens(opens + 1)}>
        remount
      </button>
      <OriviloCanvas key={opens} {...args} />
    </>
  );
}

/** ORV-312 row 4 on the In use board node: three mounts of the canvas show the same phone board. */
export const InUseChapterRemount: Story = {
  globals: { locale: "en" },
  args: { chapter: "inUse" },
  render: (args) => <Remounting {...args} />,
  play: async ({ canvasElement }) =>
    atWindow(1440, 900, async () => {
      const root = canvasElement;
      let first: Record<string, number[]> = {};
      for (let open = 1; open <= 3; open++) {
        await ready(root);
        const board = nodeEl(root, "u-board");
        await imagesLoaded(board);
        let cards: Record<string, number[]> = {};
        await waitFor(() => {
          cards = expectPhoneBoard(board, `u-board open ${open}`);
        });
        if (open === 1) first = cards;
        for (const [id, box] of Object.entries(first)) {
          (cards[id] as number[]).forEach((got, i) => {
            expect(
              Math.abs(got - (box[i] as number)),
              `u-board open ${open} ${id} box ${i}`,
            ).toBeLessThanOrEqual(0.01);
          });
        }
        if (open < 3) {
          const before = board;
          (root.querySelector("[data-remount]") as HTMLButtonElement).click();
          await waitFor(() => expect(before.isConnected).toBe(false));
        }
      }
    }),
};

/** ORV-312 rows 2, 5 and 8 on the In use board node in Thai. */
export const InUseChapterThai: Story = {
  globals: { locale: "th" },
  args: { chapter: "inUse" },
  play: async ({ canvasElement }) =>
    atWindow(1440, 900, async () => {
      const root = canvasElement;
      await ready(root);
      const board = nodeEl(root, "u-board");
      await imagesLoaded(board);
      await waitFor(() => expectPhoneBoard(board, "u-board th"));
      expectPhoneIntent(board, "u-board th", TH);
      expectPhoneLines(board, "u-board th", "th");
      expectPhoneThai(board, "u-board th", true);
    }),
};

const ALL_IMAGES: readonly ImageId[] = IMAGES.map((i) => i.id);

/**
 * Page 41 with `scene-two-phones` missing (row 32, design D-41): the violet ground and the missing line, no screen's
 * box, no picture, no intent button and none of the three labels, and the two titles kept.
 */
export const MissingPhonePicture: Story = {
  globals: { locale: "en" },
  args: { preview: { sequence: "book", page: PHONES }, missingImages: ["scene-two-phones"] },
  play: async () => {
    const dialog = await dialogOf(EN.orvCanvas.preview.book);
    await waitFor(() => expect(countOf(dialog)).toBe(`${PHONES} / ${BOOK_LAST}`));
    const page = await bookPageEl(dialog, PHONES);
    const tile = page.querySelector<HTMLElement>('[data-photo="scene-two-phones"]') as HTMLElement;
    expect(tile.textContent, "the id").toContain("scene-two-phones");
    expect(tile.textContent, "the line").toContain(EN.orvCanvas.image.missing);
    expect(page.querySelectorAll("img"), "no picture").toHaveLength(0);
    expect(page.querySelectorAll("[data-frame-slot]"), "no screen").toHaveLength(0);
    expect(page.querySelectorAll(".ds-button"), "no button").toHaveLength(0);
    expectLabelsOf(page, PHONES, EN, true);
    const content = BOOK.find((p) => p.n === PHONES)?.content;
    if (content?.kind !== "phones") throw new Error("page 41 holds no phones");
    for (const block of content.blocks) {
      expect(page.textContent, "the title is kept").toContain(
        copyOf(EN, (block.title.text as { copy: never }).copy),
      );
      expect(page.textContent, "the label goes").not.toContain(
        copyOf(EN, (block.text.text as { copy: never }).copy),
      );
    }
    expect(page.textContent, "the note goes").not.toContain(EN.orvCanvas.book.phone.note);
    const ground = BOOK.find((p) => p.n === PHONES)?.ground as {
      token: string;
      mode: "light" | "dark";
    };
    expect(getComputedStyle(page).backgroundColor, "the violet ground").toBe(
      paintRgb(ground.token, ground.mode),
    );
  },
};

/**
 * The phone's missing state (design row 4.5): the violet flood with the id and the catalog's line,
 * and nothing drawn on it: no picture, no screen, no pill, no clock, no layout grid, no measure, no
 * live frame, and so no intent button in `scope`.
 */
function expectPhoneMissing(scope: Element, name: string) {
  for (const id of ["phone", "icon"]) {
    const piece = scope.querySelector<HTMLElement>(`[data-piece="${id}"]`) as HTMLElement;
    expect(piece, `${name} ${id}`).not.toBeNull();
    const tile = piece.querySelector<HTMLElement>('[data-photo="scene-phone"]') as HTMLElement;
    expect(tile.textContent, `${name} ${id} id`).toContain("scene-phone");
    expect(tile.textContent, `${name} ${id} line`).toContain(EN.orvCanvas.image.missing);
    for (const part of [
      "img",
      "[data-phone-screen]",
      "[data-island]",
      "[data-clock]",
      "[data-live-frame]",
      // ORV-312: nor the phone board's app bar, board, edges or button.
      "header",
      ".react-flow",
      ".ds-board",
      ".ds-button",
    ]) {
      expect(piece.querySelectorAll(part), `${name} ${id} holds no ${part}`).toHaveLength(0);
    }
  }
  expect(
    scope.querySelectorAll('.ds-button[data-variant="intent"]'),
    `${name} holds no intent button`,
  ).toHaveLength(0);
}

/** Every image missing: flood, id and the catalog line on each photo; the scenes keep the lockup on the face. */
export const MissingImages: Story = {
  globals: { locale: "en" },
  args: { chapter: "inUse", missingImages: ALL_IMAGES },
  play: async ({ canvasElement }) => {
    const root = canvasElement;
    await ready(root);
    // The only images left are the two scene lockups, each on its face (they are files of their own,
    // not the missing photographs): the fallback keeps the lockup on the face as an image.
    expect(
      root.querySelectorAll("img:not([data-face] > img[data-lockup])"),
      "no photograph",
    ).toHaveLength(0);
    const tiles = root.querySelectorAll<HTMLElement>("[data-photo]");
    expect(tiles.length).toBeGreaterThan(0);
    for (const tile of tiles) {
      expect(tile.style.background, `${tile.dataset.photo} flood`).not.toBe("");
      expect(tile.textContent).toContain(tile.dataset.photo ?? "?");
      expect(tile.textContent).toContain(EN.orvCanvas.image.missing);
    }
    for (const piece of PIECES.filter((p) => p.content.kind === "scene")) {
      const tile = nodeEl(root, "u-board").querySelector(`[data-piece="${piece.id}"]`);
      expect(tile?.querySelector("polygon"), `${piece.id} polygon`).not.toBeNull();
    }
    expect(expectSceneLockups(nodeEl(root, "u-board")), "both lockups on the faces").toBe(2);
    // Row 4.5: a phone without its picture is its flood and the missing label, never a screen
    // floating on violet: no screen, no pill, no clock, and so no intent button on the board.
    expectPhoneMissing(nodeEl(root, "u-board"), "the board");
    // ORV-313 row 5 (design row D7): c-demo without brand-hero keeps the flood, the badge, the read
    // row and the note, and draws no ring on nothing.
    const demo = nodeEl(root, "c-demo");
    const slot = demo.querySelector<HTMLElement>('[data-photo="brand-hero"]') as HTMLElement;
    expect(slot.textContent, "the id and the missing line").toContain("brand-hero");
    expect(slot.textContent).toContain(EN.orvCanvas.image.missing);
    expect(slot.querySelectorAll("img"), "no picture in the slot").toHaveLength(0);
    expect(within(demo).getByText(EN.orvCanvas.demo.badge)).toBeDefined();
    expect(demo.querySelectorAll("[data-demo-ring]"), "no ring on a missing picture").toHaveLength(
      0,
    );
    expect(demo.querySelectorAll("[data-demo-point]"), "the read row stays").toHaveLength(4);
    expect(within(demo).getByText(EN.orvCanvas.demo.note)).toBeDefined();
    const dialog = await openNode(root, "u-board", EN.orvCanvas.node.inUseBoard);
    await expectPaperBounds(stageOf(dialog), { ink: ALL_SIDES, tiles: true });
    const sequence = SEQUENCES.find((s) => s.id === ("inUse" satisfies SequenceId));
    for (let n = 2; n <= 8; n++) {
      await userEvent.keyboard("{ArrowRight}");
      await waitFor(() => expect(countOf(dialog)).toBe(`${n} / 8`));
      const rec = at(sequence?.pages ?? [], n - 1);
      if ("piece" in rec.show) {
        const piece = PIECES.find((p) => p.id === (rec.show as { piece: string }).piece);
        const image =
          piece &&
          (piece.content.kind === "photo" ||
            piece.content.kind === "scene" ||
            piece.content.kind === "phone" ||
            piece.content.kind === "icon")
            ? piece.content.image
            : null;
        if (image) {
          expect(
            within(dialog).getByText(image, { selector: "p" }),
            `${piece?.id} second line`,
          ).toBeDefined();
        }
      }
    }
  },
};

// ---- the sign-in stage (ORV-347 `signin-stage-1`, tech notes section 7.3)

/** The stage at a window's size on the dark backdrop, in a box the host owns. */
function StageHost({
  size,
  layoutOf = stageLayout,
  ...options
}: {
  size: { w: number; h: number };
  /** The layout for the window; the screen's own unless a story needs another. */
  layoutOf?: typeof stageLayout;
} & Omit<OriviloStageProps, "layout">) {
  const layout = layoutOf(size);
  return (
    <DesignProfileBoundary profile="neutral" mode="dark">
      <Backdrop variant="stage">
        <div
          data-stage-host=""
          className="relative overflow-hidden"
          style={{ width: size.w, height: layout.height ?? size.h }}
        >
          <OriviloStage layout={layout} {...options} />
        </div>
      </Backdrop>
    </DesignProfileBoundary>
  );
}

const THAI_GLYPH = /[\u0E00-\u0E7F]/;
/** The palette match of `signin-stage-1` clause 12 (W6): a hex code, a colour name or the lime note. */
const PALETTE_MATCH = (text: string) =>
  /#[0-9A-Fa-f]{6}/.test(text) ||
  ["Violet", "Violet on ink", "Ink", "Canvas", "Lime"].some((name) => text.includes(name)) ||
  text.includes(EN.orvCanvas.palette.limeNote) ||
  text.includes(TH.orvCanvas.palette.limeNote);
const STAGE_WAIT = { timeout: 8000 } as const;

/** The elements of the stage's own board, never those of a board drawn inside one of its nodes. */
const ownOf = (pieces: HTMLElement, selector: string) => {
  const root = pieces.querySelector<HTMLElement>('.ds-board[data-ground="none"]');
  return [...pieces.querySelectorAll<HTMLElement>(selector)].filter(
    (el) => root !== null && el.closest(".ds-board") === root,
  );
};

/** The stage's pieces, once every node is measured and drawn, and the ids of its nodes and edges. */
async function stageReady(canvasElement: HTMLElement, nodes: readonly string[]) {
  const host = canvasElement.querySelector<HTMLElement>("[data-stage-host]");
  if (!host) throw new Error("no stage host");
  const pieces = await waitFor(() => {
    const found = host.querySelector<HTMLElement>("[data-stage-pieces]");
    expect(found).not.toBeNull();
    return found as HTMLElement;
  }, STAGE_WAIT);
  await waitFor(() => {
    const drawn = ownOf(pieces, ".react-flow__node");
    expect(drawn.map((n) => n.dataset.id)).toEqual(expect.arrayContaining([...nodes]));
    expect(drawn).toHaveLength(nodes.length);
    for (const n of drawn) expect(n.style.visibility).not.toBe("hidden");
  }, STAGE_WAIT);
  return { host, pieces };
}

/** What every stage story holds: the stage backdrop (tech notes 7.3), English pieces, no Thai glyph, no credit of the library in the stage. */
function expectEnglishPieces(host: HTMLElement, pieces: HTMLElement) {
  expect(
    host.closest(".ds-backdrop"),
    "the stage stories draw on the stage backdrop",
  ).toHaveAttribute("data-variant", "stage");
  expect(pieces).toHaveAttribute("lang", "en");
  expect(pieces).toHaveAttribute("inert");
  expect(pieces).toHaveAttribute("aria-hidden", "true");
  expect(THAI_GLYPH.test(pieces.textContent ?? "")).toBe(false);
  expect(host.querySelectorAll(".react-flow__attribution")).toHaveLength(0);
  expect(host.querySelectorAll('a[href*="reactflow"]')).toHaveLength(0);
}

/** Each `img` of the stage is one of the layout's files, once, with its size and lazy loading set. */
function expectPictures(pieces: HTMLElement, files: readonly string[]) {
  const imgs = [...pieces.querySelectorAll("img")];
  expect(imgs.map((i) => new URL(i.src).pathname).sort()).toEqual([...files].sort());
  for (const img of imgs) {
    expect(img.getAttribute("alt")).toBe("");
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("decoding")).toBe("async");
    expect(Number(img.getAttribute("width"))).toBeGreaterThan(0);
    expect(Number(img.getAttribute("height"))).toBeGreaterThan(0);
  }
}

const WIDE = { w: 1440, h: 900 } as const;
const NARROW = { w: 360, h: 800 } as const;

/**
 * The sample work of the sign-in screen (1440 by 900): the five pieces with the palette as swatches
 * and the brand in use and the two book parts as pictures of the brand book, all in English on the
 * Thai page, every edge flowing, no credit of the board library.
 */
export const Stage: Story = {
  parameters: {
    docs: {
      description: {
        story: "The stage export at 1440 by 900, in the Thai locale. The pieces stay English.",
      },
    },
  },
  render: () => <StageHost size={WIDE} palette="swatches" samples="book" />,
  play: async ({ canvasElement }) => {
    const layout = stageLayout(WIDE);
    const { host, pieces } = await stageReady(
      canvasElement,
      layout.places.map((p) => p.id),
    );
    expectEnglishPieces(host, pieces);
    expectPictures(
      pieces,
      stagePictures(layout).map((f) => f.file),
    );
    const pal = pieces.querySelector<HTMLElement>('.react-flow__node[data-id="c-pal"]');
    expect(pal?.querySelectorAll("[data-swatch]")).toHaveLength(PALETTE.length);
    for (const swatch of pal?.querySelectorAll("[data-swatch]") ?? []) {
      expect(swatch.textContent).toBe("");
    }
    expect(PALETTE_MATCH(pal?.textContent ?? "")).toBe(false);
    await waitFor(() => {
      const edges = ownOf(pieces, ".react-flow__edge");
      expect(edges.map((e) => e.dataset.id ?? e.getAttribute("data-id")).sort()).toEqual([
        "e19",
        "e20",
        "e22",
        "e23",
      ]);
      for (const edge of edges) {
        expect(edge.querySelector(".ds-edge[data-flowing]")).not.toBeNull();
        expect(edge.querySelector(".ds-edge__light")).not.toBeNull();
      }
    }, STAGE_WAIT);
    expect(pieces.querySelectorAll('.ds-node[data-status="running"]')).toHaveLength(0);
    // One running light per edge, the recipe's own animation, and nothing else moves in the stage.
    await waitFor(() => {
      const inside = document
        .getAnimations()
        .filter((a) => a.effect instanceof KeyframeEffect && a.effect.target instanceof Element)
        .filter((a) => pieces.contains((a.effect as KeyframeEffect).target));
      const running = inside.filter((a) => a.playState === "running");
      expect(running.map((a) => (a as CSSAnimation).animationName)).toEqual(
        Array(4).fill("ds-edge-light"),
      );
      expect(running).toHaveLength(inside.length);
    }, STAGE_WAIT);
  },
};

/** The reduced form under 1024 (360 by 800): the brand in use alone, no edge, in a box of its own height. */
export const StageNarrow: Story = {
  name: "Stage, narrow",
  render: () => <StageHost size={NARROW} palette="swatches" samples="book" />,
  play: async ({ canvasElement }) => {
    const layout = stageLayout(NARROW);
    const { host, pieces } = await stageReady(canvasElement, ["u-board"]);
    expectEnglishPieces(host, pieces);
    expectPictures(
      pieces,
      stagePictures(layout).map((f) => f.file),
    );
    expect(pieces.querySelectorAll(".react-flow__edge")).toHaveLength(0);
    expect(host.getBoundingClientRect().height).toBe(layout.height);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  },
};

/**
 * The box a person sees for each piece of the stage's own board: the node and the name drawn above
 * it (the name is a child of the node, outside its box), as one rectangle.
 */
function pieceBoxes(pieces: HTMLElement) {
  return ownOf(pieces, ".react-flow__node").map((node) => {
    const rects = [node, ...node.querySelectorAll<HTMLElement>(".ds-node__label")]
      .filter((el) => el.closest(".react-flow__node") === node)
      .map((el) => el.getBoundingClientRect());
    return {
      id: node.dataset.id ?? "",
      left: Math.min(...rects.map((r) => r.left)),
      top: Math.min(...rects.map((r) => r.top)),
      right: Math.max(...rects.map((r) => r.right)),
      bottom: Math.max(...rects.map((r) => r.bottom)),
    };
  });
}

/** No piece, name included, is drawn over another: no two of the boxes of `pieceBoxes` intersect. */
function expectNoPieceOverAnother(pieces: HTMLElement) {
  const boxes = pieceBoxes(pieces);
  expect(boxes.length, "pieces to compare").toBeGreaterThan(1);
  for (const [i, a] of boxes.entries())
    for (const b of boxes.slice(i + 1)) {
      const apart =
        a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
      expect(apart, `${a.id} and ${b.id} do not overlap`).toBe(true);
    }
}

/**
 * The screen's layout, with the second book part moved for the board bodies. A board body is 243.8
 * flow px tall (the book parts' 193.5 in the design's table), so the book layout leaves 5.8 px between
 * the logo body's foot and the next piece, and the next piece's name is drawn over it. The colour
 * piece moves down by the difference and column B up by half of it, so the column stays centred.
 * `stageLayout` itself, the account screen's, is not changed (ORV-350 V2).
 */
const BOARD_BODY_EXTRA = 243.8 - 193.5;
const boardSamplesLayout: typeof stageLayout = (size) => {
  const layout = stageLayout(size);
  const columnB = ["u-board", "bb-logo", "bb-colour"];
  return {
    ...layout,
    places: layout.places.map((place) => {
      if (!columnB.includes(place.id)) return place;
      const half = BOARD_BODY_EXTRA / 2;
      return { ...place, y: place.y + (place.id === "bb-colour" ? half : -half) };
    }),
  };
};

/**
 * The option's other value (1440 by 900, `samples="board"`): the prototype's own bodies, with the
 * brand in use drawing its nested board. The board inside a node keeps its own ground, its status
 * line and the library's credit; the stage's own board shows no credit and no status line.
 */
export const StageBoardSamples: Story = {
  name: "Stage, board samples",
  render: () => <StageHost size={WIDE} layoutOf={boardSamplesLayout} />,
  play: async ({ canvasElement }) => {
    const layout = stageLayout(WIDE);
    const { host, pieces } = await stageReady(
      canvasElement,
      layout.places.map((p) => p.id),
    );
    const root = pieces.querySelector<HTMLElement>('.ds-board[data-ground="none"]');
    expect(root).not.toBeNull();
    const own = (selector: string) => ownOf(pieces, selector);
    expect(own(".react-flow__attribution")).toHaveLength(0);
    expect(own(".ds-board__status")).toHaveLength(0);
    expect(own(".ds-board__mode")).toHaveLength(0);
    await waitFor(() => {
      const nested = pieces.querySelector<HTMLElement>(
        '.react-flow__node[data-id="u-board"] .ds-board',
      );
      expect(nested, "a board inside the brand in use").not.toBeNull();
      expect(nested?.hasAttribute("data-ground")).toBe(false);
      const credit = nested?.querySelector<HTMLElement>(".react-flow__attribution");
      expect(credit, "the nested board's own credit").not.toBeNull();
      const box = credit?.getBoundingClientRect();
      expect(box?.width).toBeGreaterThan(0);
      expect(box?.height).toBeGreaterThan(0);
      expect(nested?.querySelector(".ds-board__status")).not.toBeNull();
    }, STAGE_WAIT);
    expectNestedStaysSolid(host, pieces);
    // ORV-350 V2: the bodies are taller than the book parts, and no piece or name is drawn over another.
    expectNoPieceOverAnother(pieces);
  },
};

/**
 * Row 12, the part the account screen cannot show (no board is nested there): on the stage backdrop
 * each node of the stage's own board is glass, while each node of the board drawn inside `u-board`
 * keeps its solid ground, with no backdrop filter, and no strip of it paints the inner layer (the
 * `:not()` of tech notes 3.3 and 3.7).
 */
function expectNestedStaysSolid(host: HTMLElement, pieces: HTMLElement) {
  expect(host.closest(".ds-backdrop")).toHaveAttribute("data-variant", "stage");
  const own = ownOf(pieces, ".ds-node");
  expect(own, "the stage's own nodes").toHaveLength(5);
  for (const node of own)
    expect(
      expectGlass(node, "--cmp-node-stage", "--cmp-node-stage-bg"),
      "an own node's share",
    ).toBe(glassClips() ? 0.4 : 1);
  const nested = [
    ...pieces.querySelectorAll<HTMLElement>(
      '.react-flow__node[data-id="u-board"] .ds-board .ds-node',
    ),
  ].filter((node) => !own.includes(node));
  expect(nested.length, "the board inside u-board has nodes").toBeGreaterThan(0);
  for (const node of nested) {
    expect(getComputedStyle(node).backdropFilter, "a nested node holds no filter").toBe("none");
    expect(groundOf(node)[3], "a nested node's ground is opaque").toBe(1);
  }
  const strips = [
    ...pieces.querySelectorAll<HTMLElement>(
      '.react-flow__node[data-id="u-board"] .ds-board .ds-node__media',
    ),
  ].filter((strip) => !ownOf(pieces, ".ds-node__media").includes(strip));
  expect(strips.length, "the nested nodes have strips").toBeGreaterThan(0);
  for (const strip of strips)
    expect(getComputedStyle(strip).backgroundImage, "a nested strip paints no layer").toBe("none");
}

/**
 * ORV-346, `uil-emphasis-1`: a page embedded in another is a view of its own (`data-emphasis-view`,
 * which the live frame of this canvas carries). The canvas holds one emphasis card of its own and
 * each embedded page holds one: no finding, where the live app page's region beside the guidebook
 * made a second emphasis card in the one canvas. A second card inside one page is still a finding,
 * named for that page, so the rule inside each view stays as strict as it was.
 */
export const EmphasisViewBoundary: Story = {
  render: () => (
    <div>
      <Card variant="emphasis">Own plane</Card>
      <div data-emphasis-view="the app page">
        <Card variant="emphasis">Region</Card>
        <Card variant="inverse">Tile</Card>
      </div>
      <div data-emphasis-view="the guidebook page">
        <Card variant="emphasis">Plane</Card>
        <Card variant="inverse">Tile</Card>
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(emphasisFindings(canvasElement)).toEqual([]);
    const page = canvasElement.querySelector('[data-emphasis-view="the guidebook page"]');
    const extra = page?.querySelector('.ds-card[data-variant="emphasis"]')?.cloneNode(true);
    if (page === null || page === undefined || !(extra instanceof Element)) {
      throw new Error("the sample page has no emphasis card");
    }
    page.append(extra);
    try {
      await expect(emphasisFindings(canvasElement)).toEqual([
        "the guidebook page holds 2 emphasis cards, at most 1",
      ]);
    } finally {
      extra.parentElement?.removeChild(extra);
    }
    // A second emphasis card of the canvas itself is still a finding of the canvas.
    const host = canvasElement.firstElementChild;
    const own = host?.firstElementChild?.cloneNode(true);
    if (host === null || host === undefined || !(own instanceof Element)) {
      throw new Error("the sample has no own plane");
    }
    host.append(own);
    try {
      await expect(emphasisFindings(canvasElement)).toEqual([
        "the view holds 2 emphasis cards, at most 1",
      ]);
    } finally {
      own.parentElement?.removeChild(own);
    }
  },
};
