import { expect, userEvent } from "storybook/test";
import { SCREENSHOT_LOCK } from "./screenshot-lock";

/**
 * Shared play helpers that assert what the user sees (L-0018, ORV-108). A play that checks the one
 * CSS property a fix sets passes whenever the CSS is as written; these read the rendered result:
 * the ink drawn at an edge, the height of siblings in a row, glyph boxes inside a rounded clip, and
 * where a label sits in its control. The pure parts (`inkWidth`, `outsideCorner`, `inkCentreOf`,
 * `bodyOf`, `offCentreReport`) take plain numbers or strings so they are tested in node.
 */

export type Side = "top" | "right" | "bottom" | "left";
type Side4 = "Top" | "Right" | "Bottom" | "Left";
export type Rgb = readonly [number, number, number];

/** A pixel counts as ink when it differs from both backgrounds by more than this (sum over RGB). */
const INK_DISTANCE = 48;

const distance = (a: Rgb, b: Rgb) =>
  Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);

/**
 * The width, in CSS px, of the ink in one pixel line that runs across an edge from outside to
 * inside. The first pixel is the outside background and the last the inside background; every
 * pixel that differs from both is ink. A 1 px border plus a 1 px outline drawn next to it reads 2.
 */
export function inkWidth(line: readonly Rgb[], devicePixelRatio: number): number {
  const outside = line[0];
  const inside = line[line.length - 1];
  if (!outside || !inside) throw new Error("inkWidth needs a pixel line with a start and an end");
  const ink = line.filter(
    (px) => distance(px, outside) > INK_DISTANCE && distance(px, inside) > INK_DISTANCE,
  );
  return ink.length / devicePixelRatio;
}

/**
 * The runs of colour along one pixel line: each pixel takes the name of the nearest colour in
 * `palette`, equal neighbours join, and a run shorter than `minPx` CSS px (the antialiased sliver
 * between two colours) is dropped into the run before it. Returns `[name, CSS px]` pairs in order.
 */
export function colourRuns(
  line: readonly Rgb[],
  palette: Readonly<Record<string, Rgb>>,
  devicePixelRatio: number,
  minPx = 0.4,
): [name: string, px: number][] {
  const names = Object.keys(palette);
  const nearest = (px: Rgb) =>
    names.reduce((best, name) =>
      distance(px, palette[name] as Rgb) < distance(px, palette[best] as Rgb) ? name : best,
    );
  const raw: [string, number][] = [];
  for (const px of line) {
    const name = nearest(px);
    const last = raw[raw.length - 1];
    if (last && last[0] === name) last[1] += 1;
    else raw.push([name, 1]);
  }
  const runs: [string, number][] = [];
  for (const [name, count] of raw) {
    const last = runs[runs.length - 1];
    if (count / devicePixelRatio < minPx && last) last[1] += count;
    else if (last && last[0] === name) last[1] += count;
    else runs.push([name, count]);
  }
  return runs.map(([name, count]) => [name, count / devicePixelRatio]);
}

/**
 * The index of the first row that holds a pixel more than `INK_DISTANCE` from `ground`, or null
 * when every row is plain ground. Used to find where a line of text starts to draw.
 */
export function firstInkRow(rows: readonly (readonly Rgb[])[], ground: Rgb): number | null {
  const at = rows.findIndex((row) => row.some((px) => distance(px, ground) > INK_DISTANCE));
  return at === -1 ? null : at;
}

export interface Corner {
  /** Horizontal radius in px. */
  x: number;
  /** Vertical radius in px. */
  y: number;
}
export interface Radii {
  topLeft: Corner;
  topRight: Corner;
  bottomRight: Corner;
  bottomLeft: Corner;
}
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Which corner of the box the point sits outside of, or null when the point is inside the rounded box. */
export function outsideCorner(
  point: { x: number; y: number },
  box: Box,
  radii: Radii,
  tolerance = 0.5,
): keyof Radii | null {
  if (
    point.x < box.left - tolerance ||
    point.x > box.right + tolerance ||
    point.y < box.top - tolerance ||
    point.y > box.bottom + tolerance
  ) {
    return point.y < (box.top + box.bottom) / 2
      ? point.x < (box.left + box.right) / 2
        ? "topLeft"
        : "topRight"
      : point.x < (box.left + box.right) / 2
        ? "bottomLeft"
        : "bottomRight";
  }
  const corners: [keyof Radii, number, number][] = [
    ["topLeft", box.left + radii.topLeft.x, box.top + radii.topLeft.y],
    ["topRight", box.right - radii.topRight.x, box.top + radii.topRight.y],
    ["bottomRight", box.right - radii.bottomRight.x, box.bottom - radii.bottomRight.y],
    ["bottomLeft", box.left + radii.bottomLeft.x, box.bottom - radii.bottomLeft.y],
  ];
  for (const [name, cx, cy] of corners) {
    const r = radii[name];
    if (r.x <= 0 || r.y <= 0) continue;
    const inCornerX = name.endsWith("Left") ? point.x < cx : point.x > cx;
    const inCornerY = name.startsWith("top") ? point.y < cy : point.y > cy;
    if (!inCornerX || !inCornerY) continue;
    const dx = (point.x - cx) / (r.x + tolerance);
    const dy = (point.y - cy) / (r.y + tolerance);
    if (dx * dx + dy * dy > 1) return name;
  }
  return null;
}

async function pixelsOf(
  png: string,
): Promise<{ data: Uint8ClampedArray; width: number; height: number }> {
  const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("no 2d canvas to read the screenshot");
  context.drawImage(bitmap, 0, 0);
  const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
  return { data, width: bitmap.width, height: bitmap.height };
}

/**
 * One screenshot of `el`, decoded to pixels. A screenshot waits on the page, so the lock
 * (`screenshot-lock.ts`) takes one picture at a time inside one file; story files run in browser
 * contexts of their own and do not share it. It needs Vitest browser mode (see `inVitest`).
 */
async function shoot(el: Element) {
  const { page } = await import("vitest/browser");
  const shot = await navigator.locks.request(SCREENSHOT_LOCK, () =>
    page.screenshot({ element: el, save: false }),
  );
  return pixelsOf(shot);
}

/** One screenshot of `scope` with its frame and `scale`, the screenshot width over the element's CSS width. */
async function screenshotOf(scope: Element) {
  const { data, width } = await shoot(scope);
  const frame = scope.getBoundingClientRect();
  return { data, width, frame, scale: width / frame.width };
}

const label = (el: Element) =>
  `<${el.localName}${el.className && typeof el.className === "string" ? `.${el.className.split(" ").join(".")}` : ""}>`;

/** True under Vitest browser mode; false on the static Storybook, where `vitest/browser` is missing. */
export const inVitest = Boolean(
  (globalThis as Record<string, unknown>)["__vitest_browser__"] === true,
);

/**
 * The browser's own pointer and keys (Playwright), under Vitest only (see `inVitest`). A press made
 * by script does not go through the browser's steps for a press, so it cannot show what a button
 * that changes under the press does (ORV-369 Q1).
 */
export async function realUser() {
  const { userEvent } = await import("vitest/browser");
  return userEvent;
}

/**
 * A real finger: `times` taps on the middle of `el`, through the browser's own touch input. The
 * point is worked out in the top page, where the test frame may stand moved and scaled. Each tap is
 * a touch start and a touch end sent as input events, because `Input.synthesizeTapGesture` gave no
 * click on GitHub's Linux runner (ORV-369 R4-1). Vitest only.
 */
export async function realTap(el: Element, times = 1) {
  const { cdp } = await import("vitest/browser");
  const rect = el.getBoundingClientRect();
  const frame = window.frameElement?.getBoundingClientRect();
  const scale = frame ? frame.width / window.innerWidth : 1;
  const x = (frame?.left ?? 0) + (rect.left + rect.width / 2) * scale;
  const y = (frame?.top ?? 0) + (rect.top + rect.height / 2) * scale;
  for (let tap = 0; tap < times; tap += 1) {
    await cdp().send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await cdp().send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
}

/**
 * The screenshot clips to one element, so this returns the nearest ancestor (or `el` itself) whose
 * box holds the box of `el` and `reach` CSS px of margin on every side.
 */
function scopeHolding(el: Element, reach: number): Element {
  const holds = (a: DOMRect, r: DOMRect) =>
    a.left <= r.left - reach &&
    a.top <= r.top - reach &&
    a.right >= r.right + reach &&
    a.bottom >= r.bottom + reach;
  let scope: Element = el;
  while (scope.parentElement && !holds(scope.getBoundingClientRect(), el.getBoundingClientRect())) {
    scope = scope.parentElement;
  }
  return scope;
}

/**
 * A CSS colour as an opaque RGB over `ground`, read through a canvas so every colour syntax the
 * browser computes (`color(srgb ...)`, a colour with alpha) comes out as the pixel it draws.
 */
function paintedOver(css: string, ground: string): Rgb {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("no 2d canvas to read a colour");
  context.fillStyle = ground;
  context.fillRect(0, 0, 1, 1);
  context.fillStyle = css;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return [r ?? 0, g ?? 0, b ?? 0];
}

/**
 * The colour runs across a path at `fraction` of its length, read from a screenshot: one pixel line
 * perpendicular to the path (for a path that is straight there), `reach` CSS px to each side of it.
 * `palette` names the colours as CSS strings, each painted over `ground`. It runs where Vitest
 * browser mode runs, so a play guards the call with `inVitest`. `within` is the element to shoot
 * when it is not the path's nearest ancestor that holds the path and its margin.
 */
export async function colourRunsAcross(
  path: SVGGeometryElement,
  fraction: number,
  reach: number,
  palette: Readonly<Record<string, string>>,
  ground: string,
  within?: Element,
): Promise<[name: string, px: number][]> {
  const scope = within ?? scopeHolding(path, reach);
  const { data, width, frame, scale } = await screenshotOf(scope);
  // The point is read after the shot: the shot may scroll the page, and the frame is read with it.
  const matrix = path.getScreenCTM();
  if (!matrix) throw new Error("the path has no screen matrix");
  const at = path.getPointAtLength(path.getTotalLength() * fraction);
  const x = matrix.a * at.x + matrix.c * at.y + matrix.e;
  const y = matrix.b * at.x + matrix.d * at.y + matrix.f;
  const column = Math.round((x - frame.left) * scale);
  const line: Rgb[] = [];
  for (
    let i = Math.round((y - reach - frame.top) * scale);
    i <= Math.round((y + reach - frame.top) * scale);
    i++
  ) {
    const index = (i * width + column) * 4;
    line.push([data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0]);
  }
  const painted = Object.fromEntries(
    Object.entries(palette).map(([name, css]) => [name, paintedOver(css, ground)]),
  );
  return colourRuns(line, painted, scale);
}

/**
 * Asserts the ink drawn at one edge of `el` (or at each of several, from one screenshot) is `px` CSS px wide, read from a screenshot (a pixel
 * line through the middle of the edge, 4 CSS px outside to 4 inside). Computed style does not
 * decide the result, so a border and an outline drawn side by side count as the two they are.
 * It runs where Vitest browser mode runs (the Storybook test project); `vitest/browser` does not
 * exist on the static Storybook, so a play guards the call with `inVitest` and skips it there.
 */
export async function expectEdgeInk(
  el: Element,
  sides: Side | readonly Side[],
  px: number,
  reach = 4,
) {
  const scope = scopeHolding(el, reach);
  const { data, width, frame, scale } = await screenshotOf(scope);
  const rect = el.getBoundingClientRect();
  for (const side of typeof sides === "string" ? [sides] : sides) {
    const horizontal = side === "left" || side === "right";
    const edge = { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right }[side];
    const across = (horizontal ? edge - frame.left : edge - frame.top) * scale;
    const along =
      (horizontal
        ? (rect.top + rect.bottom) / 2 - frame.top
        : (rect.left + rect.right) / 2 - frame.left) * scale;
    const from = Math.round(across - reach * scale);
    const to = Math.round(across + reach * scale);
    const line: Rgb[] = [];
    for (let i = from; i <= to; i++) {
      const x = horizontal ? i : Math.round(along);
      const y = horizontal ? Math.round(along) : i;
      const at = (y * width + x) * 4;
      line.push([data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0]);
    }
    // Read outside to inside for every side.
    if (side === "bottom" || side === "right") line.reverse();
    const read = inkWidth(line, scale);
    expect(
      Math.abs(read - px),
      `${side} edge of ${label(el)} draws ${read} px of ink, expected ${px} px`,
    ).toBeLessThanOrEqual(0.25);
  }
}

/**
 * Asserts a line of one named colour, `px` CSS px wide, is drawn at each of `sides` of `el`, read
 * from a screenshot (ORV-290 row 28). `expectEdgeInk` counts a pixel as ink only when it is far from
 * both grounds, which a subtle line beside a near white stage is not (a gap of 46 over RGB against
 * a threshold of 48). This one names the colour instead: a pixel line runs across the edge from
 * `reach` CSS px outside to `reach` inside, every pixel takes the name of the nearest of the outside
 * ground, `colour` and the inside ground, and the run of `colour` between the two grounds must be
 * `px` wide, within 0.25 px. When the two grounds are the same colour (a rule on a page) the run
 * after the line is the inside. `colour` is a computed CSS colour, painted over `ground`. It runs where
 * Vitest browser mode runs, so a play guards the call with `inVitest`.
 */
export async function expectEdgeColour(
  el: Element,
  sides: Side | readonly Side[],
  colour: string,
  px: number,
  ground = "#ffffff",
  reach = 4,
) {
  const scope = scopeHolding(el, reach);
  const { data, width, frame, scale } = await screenshotOf(scope);
  const rect = el.getBoundingClientRect();
  const wanted = paintedOver(colour, ground);
  for (const side of typeof sides === "string" ? [sides] : sides) {
    const horizontal = side === "left" || side === "right";
    const edge = { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right }[side];
    const across = (horizontal ? edge - frame.left : edge - frame.top) * scale;
    const along =
      (horizontal
        ? (rect.top + rect.bottom) / 2 - frame.top
        : (rect.left + rect.right) / 2 - frame.left) * scale;
    const line: Rgb[] = [];
    for (let i = Math.round(across - reach * scale); i <= Math.round(across + reach * scale); i++) {
      const at =
        ((horizontal ? Math.round(along) : i) * width + (horizontal ? i : Math.round(along))) * 4;
      line.push([data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0]);
    }
    // Read outside to inside for every side.
    if (side === "bottom" || side === "right") line.reverse();
    const outside = line[0] as Rgb;
    const inside = line[line.length - 1] as Rgb;
    const found = colourRuns(line, { outside, line: wanted, inside }, scale);
    // A line between two equal grounds (a rule on a page, ORV-322) has no nearest "inside": the
    // pixels past the line take the name `outside` as the first of two equal colours, so the run
    // after the line is the inside by its place.
    const afterLine = found.findIndex(([name]) => name === "line");
    const runs = found.map(([name, px], i): [string, number] =>
      distance(outside, inside) === 0 && afterLine !== -1 && i > afterLine && name === "outside"
        ? ["inside", px]
        : [name, px],
    );
    const names = runs.map(([name]) => name);
    const drawn = runs.find(([name]) => name === "line")?.[1] ?? 0;
    expect(
      names,
      `${side} edge of ${label(el)} reads ${names.join(", ")}, expected outside, line, inside`,
    ).toEqual(["outside", "line", "inside"]);
    expect(
      Math.abs(drawn - px),
      `${side} edge of ${label(el)} draws ${drawn} px of ${colour}, expected ${px} px`,
    ).toBeLessThanOrEqual(0.25);
  }
}

export type ViewBox = readonly [minX: number, minY: number, width: number, height: number];
export interface PaintProbe {
  /** A point in the svg's `viewBox` units. */
  x: number;
  y: number;
  /** The colour the pixel there must be, as `#rrggbb`. */
  hex: string;
}

/** A pixel passes when the summed RGB difference from the expected colour is at most this. */
const PAINT_TOLERANCE = 12;

/** `#rrggbb` as RGB. Throws on anything else, so a mistyped expectation is not read as black. */
export function hexToRgb(hex: string): Rgb {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) throw new Error(`hexToRgb needs #rrggbb, got "${hex}"`);
  return [parseInt(m[1] as string, 16), parseInt(m[2] as string, 16), parseInt(m[3] as string, 16)];
}

/** True when the pixel is within the paint tolerance (a summed RGB difference of 12) of the hex colour. */
export function paintMatches(pixel: Rgb, hex: string): boolean {
  return distance(pixel, hexToRgb(hex)) <= PAINT_TOLERANCE;
}

/**
 * Maps a point in `viewBox` units to CSS px from the top left of the svg's box. The svg draws with
 * `preserveAspectRatio="xMidYMid meet"` (the default): one uniform scale, the drawing centred in
 * the box. Parameters are plain numbers so the mapping is tested in node.
 */
export function viewBoxToBox(
  point: { x: number; y: number },
  viewBox: ViewBox,
  size: { width: number; height: number },
): { x: number; y: number } {
  const [minX, minY, vbWidth, vbHeight] = viewBox;
  if (vbWidth <= 0 || vbHeight <= 0) throw new Error("viewBoxToBox needs a viewBox with a size");
  const scale = Math.min(size.width / vbWidth, size.height / vbHeight);
  return {
    x: (size.width - vbWidth * scale) / 2 + (point.x - minX) * scale,
    y: (size.height - vbHeight * scale) / 2 + (point.y - minY) * scale,
  };
}

const hexOf = (px: Rgb) =>
  `#${px
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;

export interface SvgPaint {
  svg: SVGSVGElement;
  probes: readonly PaintProbe[];
}

/** The nearest element that holds every one of `els` (the element itself when there is one). */
function commonAncestor(els: readonly Element[]): Element {
  let scope: Element | null = els[0] ?? null;
  while (scope && !els.every((el) => scope?.contains(el))) scope = scope.parentElement;
  if (!scope) throw new Error("expectPaintsAt needs svgs that share an ancestor");
  return scope;
}

/** Moves `el` by less than a pixel so its box starts on the pixel grid; it moves nothing else. */
function snapToGrid(el: HTMLElement | SVGElement) {
  el.style.translate = "none";
  const box = el.getBoundingClientRect();
  el.style.translate = `${Math.round(box.x) - box.x}px ${Math.round(box.y) - box.y}px`;
}

/**
 * Asserts the rendered pixel at each probe point of each svg is the expected colour, within a
 * summed RGB difference of 12, from ONE screenshot of the nearest ancestor that holds all the svgs.
 * Each screenshot costs a turn of the lock and a picture by the browser, so a play with many svgs
 * takes one shot rather than one per svg (ORV-118 R2). A box at a half pixel is painted snapped to
 * the grid but screenshotted from its floor, so the scope and then each svg are moved by less than
 * a pixel onto the grid first. Probe points are in `viewBox` units; they must sit wholly inside the
 * part they probe (further than a pixel's diagonal from its edge), so no antialiasing reaches them.
 * It reads a screenshot, so computed style does not decide the result. It runs where Vitest browser
 * mode runs; a play guards the call with `inVitest`.
 */
export async function expectPaintsAt(entries: readonly SvgPaint[]) {
  const scope = commonAncestor(entries.map((entry) => entry.svg));
  if (scope instanceof HTMLElement || scope instanceof SVGElement) snapToGrid(scope);
  for (const { svg } of entries) if (svg !== scope) snapToGrid(svg);
  const { data, width, height } = await shoot(scope);
  const frame = scope.getBoundingClientRect();
  const scale = scope === entries[0]?.svg ? width / frame.width : window.devicePixelRatio;
  for (const { svg, probes } of entries) {
    const viewBox = svg.viewBox.baseVal;
    const rect = svg.getBoundingClientRect();
    for (const probe of probes) {
      const at = viewBoxToBox(probe, [viewBox.x, viewBox.y, viewBox.width, viewBox.height], rect);
      const x = Math.floor((rect.x - frame.x + at.x) * scale);
      const y = Math.floor((rect.y - frame.y + at.y) * scale);
      expect(
        x >= 0 && y >= 0 && x < width && y < height,
        `probe (${probe.x}, ${probe.y}) of ${label(svg)} falls outside the screenshot`,
      ).toBe(true);
      const i = (y * width + x) * 4;
      const pixel: Rgb = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
      expect(
        paintMatches(pixel, probe.hex),
        `${label(svg)} paints ${hexOf(pixel)} at (${probe.x}, ${probe.y}), expected ${probe.hex.toUpperCase()}`,
      ).toBe(true);
    }
  }
}

/** One svg of `expectPaintsAt`. */
export function expectPaintAt(svg: SVGSVGElement, probes: readonly PaintProbe[]) {
  return expectPaintsAt([{ svg, probes }]);
}

/** Asserts chips, tags or controls in one row have the same rendered height, within 0.5 px. */
export function expectSameHeight(el: Element, ...siblings: Element[]) {
  const height = el.getBoundingClientRect().height;
  for (const other of siblings) {
    const otherHeight = other.getBoundingClientRect().height;
    expect(
      Math.abs(height - otherHeight),
      `${label(el)} is ${height} px tall but ${label(other)} is ${otherHeight} px`,
    ).toBeLessThanOrEqual(0.5);
  }
}

/** Asserts panels or tiles meant to be one width have the same rendered width, within 1 px. */
export function expectSameWidth(el: Element, ...siblings: Element[]) {
  const width = el.getBoundingClientRect().width;
  for (const other of siblings) {
    const otherWidth = other.getBoundingClientRect().width;
    expect(
      Math.abs(width - otherWidth),
      `${label(el)} is ${width} px wide but ${label(other)} is ${otherWidth} px`,
    ).toBeLessThanOrEqual(1);
  }
}

/**
 * Asserts three top panels stand in one row (ORV-329 P6): one width, one height and one top. The
 * story runs it at a wide window; at 360 the same panels take `expectPanelsInColumn`.
 */
export function expectPanelsInRow(panels: readonly Element[]) {
  const [first, ...rest] = panels as [Element, ...Element[]];
  expect(rest.length, "three panels").toBe(2);
  expectSameWidth(first, ...rest);
  expectSameHeight(first, ...rest);
  for (const other of rest) {
    expect(
      Math.abs(other.getBoundingClientRect().top - first.getBoundingClientRect().top),
      `${label(other)} shares the top of ${label(first)}`,
    ).toBeLessThanOrEqual(0.5);
  }
}

/** Asserts the panels stand in one column of one width, each under the one before (ORV-329 P6). */
export function expectPanelsInColumn(panels: readonly Element[]) {
  const [first, ...rest] = panels as [Element, ...Element[]];
  expectSameWidth(first, ...rest);
  let above = first;
  for (const other of rest) {
    expect(
      other.getBoundingClientRect().top,
      `${label(other)} stands under ${label(above)}`,
    ).toBeGreaterThanOrEqual(above.getBoundingClientRect().bottom - 0.5);
    above = other;
  }
}

/**
 * Asserts a title over its supporting text (ORV-192 row 17): the text starts `gap` px under the
 * title (within 0.5), the title is 500 and the text 400, and their inks differ. A compact pair has
 * one size; a header pair (`header: true`) has a 20 px title over 16 px text. `titleBottom` is for a
 * title that is a bare text node (the Tooltip's content): pass the bottom of its line box.
 */
export function expectTitleOverText(
  title: Element,
  text: Element,
  { gap, header = false, titleBottom }: { gap: number; header?: boolean; titleBottom?: number },
) {
  // A one-line label pads its clip box and cancels it with a negative margin (ORV-194 row 7), so
  // its border box reaches past its line: read the gap between the two lines, inside the padding.
  const bottom =
    titleBottom ??
    title.getBoundingClientRect().bottom - parseFloat(getComputedStyle(title).paddingBottom);
  const actual =
    text.getBoundingClientRect().top + parseFloat(getComputedStyle(text).paddingTop) - bottom;
  expect(
    Math.abs(actual - gap),
    `${label(text)} starts ${actual} px under its title, not ${gap} px`,
  ).toBeLessThanOrEqual(0.5);
  const t = getComputedStyle(title);
  const x = getComputedStyle(text);
  expect(t.fontWeight, `${label(title)} weight`).toBe("500");
  expect(x.fontWeight, `${label(text)} weight`).toBe("400");
  if (header) {
    expect(parseFloat(t.fontSize), `${label(title)} size`).toBe(20);
    expect(parseFloat(x.fontSize), `${label(text)} size`).toBe(16);
  } else {
    expect(x.fontSize, `${label(text)} is the size of its title`).toBe(t.fontSize);
  }
  expect(x.color, `${label(text)} reads in a different ink than its title`).not.toBe(t.color);
}

/**
 * The colour a semantic token resolves to at `el`, as the browser computes it (`rgb(...)`). A
 * control that draws no children (`input`, `textarea`, `select`) is read at its parent: a probe
 * inside it is never rendered and reads black whatever the token holds.
 */
export function resolvedColor(el: Element, token: string): string {
  const probe = document.createElement("span");
  probe.style.color = `var(${token})`;
  const holder = el.matches("input, textarea, select") ? (el.parentElement ?? el) : el;
  holder.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

/**
 * The border form of focus (ORV-192 row 9, DESIGN.md "Every focusable control"): under keyboard
 * focus the element's own border turns `focus.ring` on each of `sides` (all four by default), the
 * other sides stay 0 px wide so no second line sits anywhere (the side sheet has one border, on its
 * open edge: `["Left"]` in a left-to-right page), the outline stays transparent so no line sits
 * beside the border, and a 3 px halo touches the border. The element's rest elevation, if it has
 * one, stays first in the shadow list. Puts focus back where it was.
 */
export async function expectFocusBorderForm(
  el: HTMLElement,
  sides: readonly Side4[] = ["Top", "Right", "Bottom", "Left"],
) {
  const rest = getComputedStyle(el).boxShadow;
  const before = document.activeElement;
  el.focus();
  expect(el.matches(":focus-visible"), `${label(el)} matches :focus-visible`).toBe(true);
  // A border-color transition (Card) is still running right after focus; read the settled look.
  await Promise.all(el.getAnimations().map((a) => a.finished));
  const style = getComputedStyle(el);
  const ring = resolvedColor(el, "--ds-focus-ring");
  for (const side of ["Top", "Right", "Bottom", "Left"] as const) {
    if (sides.includes(side)) {
      expect(style[`border${side}Color`], `${label(el)} border ${side} is focus.ring`).toBe(ring);
      expect(parseFloat(style[`border${side}Width`]), `${label(el)} border ${side} width`).toBe(1);
    } else {
      expect(parseFloat(style[`border${side}Width`]), `${label(el)} border ${side} width`).toBe(0);
    }
  }
  // No second line beside the border: the outline is transparent, or a library already set it to none.
  if (style.outlineStyle !== "none") {
    expect(style.outlineColor, `${label(el)} outline is transparent`).toBe("rgba(0, 0, 0, 0)");
  }
  expect(style.boxShadow, `${label(el)} halo is 3 px`).toMatch(/ 0px 0px 0px 3px$/);
  if (rest !== "none")
    expect(style.boxShadow.startsWith(rest), `${label(el)} keeps its elevation`).toBe(true);
  if (before instanceof HTMLElement && before !== document.body) before.focus();
  else el.blur();
}

export type Rgba = readonly [r: number, g: number, b: number, a: number];

/**
 * A computed CSS colour as red, green and blue on 0 to 255 and alpha on 0 to 1. Reads the forms a
 * browser serialises: `rgb(...)`, `rgba(...)` (comma or space separated) and `color(srgb ...)`.
 */
export function parseCssColor(value: string): Rgba {
  const text = value.trim();
  const srgb = /^color\(srgb\s+([^)]+)\)$/.exec(text);
  const legacy = /^rgba?\(([^)]+)\)$/.exec(text);
  const body = (srgb ?? legacy)?.[1];
  if (!body) throw new Error(`Not a colour the helper reads: ${value}`);
  const [channels = "", alpha] = body.split("/");
  const parts = channels.split(/[\s,]+/).filter(Boolean);
  const alphaText = alpha ?? (legacy && parts.length === 4 ? parts.pop() : undefined);
  if (parts.length !== 3) throw new Error(`Not a colour the helper reads: ${value}`);
  const scale = srgb ? 255 : 1;
  const [r, g, b] = parts.map((part) => parseFloat(part) * scale) as [number, number, number];
  const a =
    alphaText === undefined ? 1 : parseFloat(alphaText) / (alphaText.includes("%") ? 100 : 1);
  return [r, g, b, a];
}

/**
 * A computed CSS colour as `#rrggbb` (the form `contrastRatio` takes), or `null` when its alpha is
 * under 1: a colour that lets the ground through has no single hex, so a transparent highlight
 * fails the play that compares it (ORV-194 row 9).
 */
export function cssColorToHex(value: string): string | null {
  const [r, g, b, a] = parseCssColor(value);
  if (a < 1) return null;
  return `#${[r, g, b]
    .map((channel) => Math.round(channel).toString(16).padStart(2, "0"))
    .join("")}`;
}

/** The colour of the last shadow in a computed `box-shadow` list (the colour comes first in it). */
export function lastShadowColor(boxShadow: string): string {
  const shadows: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < boxShadow.length; i += 1) {
    const ch = boxShadow[i];
    if (ch === "(") depth += 1;
    else if (ch === ")") depth -= 1;
    else if (ch === "," && depth === 0) {
      shadows.push(boxShadow.slice(start, i));
      start = i + 1;
    }
  }
  shadows.push(boxShadow.slice(start));
  const last = shadows[shadows.length - 1]?.trim() ?? "";
  const colour = /^(?:rgba?|color)\([^)]*\)/.exec(last);
  if (!colour) throw new Error(`No colour leads the last shadow: ${boxShadow}`);
  return colour[0];
}

/** Two colours within 1.5 on a 0 to 255 channel (serialisation rounding) and 0.015 on alpha. */
export function colorsMatch(a: Rgba, b: Rgba): boolean {
  return (
    Math.abs(a[0] - b[0]) <= 1.5 &&
    Math.abs(a[1] - b[1]) <= 1.5 &&
    Math.abs(a[2] - b[2]) <= 1.5 &&
    Math.abs(a[3] - b[3]) <= 0.015
  );
}

/** A value split at the commas outside every bracket: the layers of a background, the stops of a gradient. */
function splitTopLevel(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i];
    if (ch === "(") depth += 1;
    else if (ch === ")") depth -= 1;
    else if (ch === "," && depth === 0) {
      parts.push(value.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(value.slice(start).trim());
  return parts;
}

/**
 * The colour stops of one `linear-gradient(...)` layer as colours, or `null` for any other layer.
 * A direction or an angle before the first stop is skipped, whether the browser keeps it in the
 * computed value or not, and a stop's position (`0%`) is dropped.
 */
function stopsOf(layer: string): Rgba[] | null {
  const inner = /^linear-gradient\((.*)\)$/s.exec(layer)?.[1];
  if (inner === undefined) return null;
  return splitTopLevel(inner).flatMap((arg) => {
    const colour = /^(?:rgba?|color)\([^)]*\)/.exec(arg);
    return colour ? [parseCssColor(colour[0])] : [];
  });
}

/**
 * The colour a host draws as its ground (tech notes 36.1). A host with a rim (`uil-rim-1`) paints
 * `background: var(--_rim)`, two gradient layers and no colour layer, so its `background-color` is
 * transparent; its ground is the first stop of the first gradient. A host with no gradient has its
 * ground in `background-color`. `backgroundImage` and `backgroundColor` are the computed values.
 */
export function groundFromBackground(backgroundImage: string, backgroundColor: string): Rgba {
  if (backgroundImage !== "none") {
    const first = stopsOf(splitTopLevel(backgroundImage)[0] ?? "")?.[0];
    if (first) return first;
  }
  return parseCssColor(backgroundColor);
}

/**
 * The rim a host draws (tech notes 36.1): `null` unless `backgroundImage` holds two layers and the
 * second is a `linear-gradient` whose first stop differs from its last, else those two stops.
 */
export function rimFromBackground(backgroundImage: string): { start: Rgba; end: Rgba } | null {
  const layers = splitTopLevel(backgroundImage);
  if (layers.length !== 2) return null;
  const stops = stopsOf(layers[1] ?? "");
  const start = stops?.[0];
  const end = stops?.[stops.length - 1];
  if (!start || !end || colorsMatch(start, end)) return null;
  return { start, end };
}

/** The ground of a host as the browser computed it, rim hosts included: see `groundFromBackground`. */
export function groundOf(el: Element): Rgba {
  const style = getComputedStyle(el);
  return groundFromBackground(style.backgroundImage, style.backgroundColor);
}

/** The rim a host draws, or `null` when it draws none: see `rimFromBackground`. */
export function rimOf(el: Element): { start: Rgba; end: Rgba } | null {
  return rimFromBackground(getComputedStyle(el).backgroundImage);
}

/**
 * Asserts the host's ground (`groundOf`) is the colour `token` resolves to at the host, within the
 * serialisation rounding of `colorsMatch`. The expected colour is read from the token, never typed.
 */
export function expectGround(el: Element, token: `--${string}`) {
  const ground = groundOf(el);
  const wanted = parseCssColor(resolvedColor(el, token));
  expect(
    colorsMatch(ground, wanted),
    `${label(el)} ground is rgba(${ground.join(", ")}), ${token} is rgba(${wanted.join(", ")})`,
  ).toBe(true);
}

/** A number token as the browser computes it at `el` (`--cmp-toolbar-opacity` reads `0.93`). */
export function numberToken(el: Element, token: `--${string}`): number {
  const value = parseFloat(getComputedStyle(el).getPropertyValue(token));
  if (Number.isNaN(value)) throw new Error(`${token} is not a number at ${label(el)}`);
  return value;
}

/**
 * A length token in pixels as the browser computes it at `el`. A length token resolves through
 * other custom properties and may be written in `rem`, so it is read through a probe's padding,
 * never parsed from the property.
 */
export function lengthToken(el: Element, token: `--${string}`): number {
  const probe = document.createElement("span");
  probe.style.paddingInlineStart = `var(${token})`;
  el.append(probe);
  const px = parseFloat(getComputedStyle(probe).paddingInlineStart);
  probe.remove();
  if (Number.isNaN(px)) throw new Error(`${token} is not a length at ${label(el)}`);
  return px;
}

/**
 * True where the browser can both blur a backdrop and clip a background to the border area, the
 * two features the glass needs (tech notes 32). Where it is false every glass member takes its
 * widened fallback and its ground is solid, so the share a play expects is 1. Read lazily: the unit
 * tests import this module in node, where `CSS` does not exist.
 */
export const glassClips = () =>
  CSS.supports("(backdrop-filter: blur(1px)) and (background-clip: border-area)");

/**
 * One glass member (`uil-glass-1`, spec row 18), read from the browser. `member` is the component
 * token prefix (`--cmp-toolbar`), `solid` the member's solid ground token (`--cmp-toolbar-bg`) and
 * `reduced` is true under `prefers-reduced-transparency: reduce`. The ground is the solid token at
 * the member's share (`<member>-opacity`; the share is 1 when reduced, so the ground is solid), and
 * the backdrop filter holds the member's blur and saturate, or is `none` when reduced. Every
 * expected value is read from the token, so a recipe that reads another share, or one that keeps
 * the blur under reduced transparency, fails. Returns the share, for a play that also names it.
 */
export function expectGlass(
  el: Element,
  member: `--cmp-${string}`,
  solid: `--cmp-${string}`,
  reduced = false,
): number {
  // Where the browser cannot blur or cannot clip a background to the border area, the member's
  // fallback makes its ground solid and the share it reads is 1 (tech notes 32, 36.2).
  const clips = glassClips();
  const share = reduced || !clips ? 1 : numberToken(el, `${member}-opacity`);
  const [r, g, b, a] = groundOf(el);
  const [wr, wg, wb] = parseCssColor(resolvedColor(el, solid));
  const name = label(el);
  expect(
    colorsMatch([r, g, b, 1], [wr, wg, wb, 1]),
    `${name} ground is ${solid} (rgb ${wr}, ${wg}, ${wb}), read rgb ${r}, ${g}, ${b}`,
  ).toBe(true);
  expect(a, `${name} ground has the alpha ${share}`).toBeCloseTo(share, 2);
  // The rim layer is clipped to the border area where the clip exists, so nothing of it paints
  // under the translucent padding box (design R2-A.2a): reduced transparency keeps the clip.
  if (clips) expectRimBox(el, "border-box border-area");
  const filter = getComputedStyle(el).backdropFilter;
  if (reduced) {
    expect(filter, `${name} blurs nothing under reduced transparency`).toBe("none");
  } else {
    const blur = getComputedStyle(el).getPropertyValue(`${member}-blur`).trim();
    const saturate = getComputedStyle(el).getPropertyValue(`${member}-saturate`).trim();
    expect(filter, `${name} blurs by ${member}-blur and saturates by ${member}-saturate`).toBe(
      `blur(${blur}) saturate(${saturate})`,
    );
  }
  return share;
}

/**
 * The share spec row 18 names for a glass member in a Matrix cell: 0.93 in light; in dark 1 for the
 * two dock members (TaskBar and MiniMap, opaque), else 0.88 under neutral and 0.98 under
 * Professional and Friendly (tech notes 34.2). `expectGlass` reads the share from the token; this
 * is the number the spec puts on it, so a token that drifts from the spec fails too. It is 1 in a
 * browser that cannot clip a background to the border area, where every member is solid.
 */
export function glassShare(cell: Element, dock: boolean): number {
  if (!glassClips()) return 1;
  const mode = cell.getAttribute("data-matrix-mode");
  const profile = cell.getAttribute("data-matrix-profile");
  if (mode === "light") return 0.93;
  if (mode !== "dark" || profile === null) throw new Error("not a Matrix cell");
  return dock ? 1 : profile === "neutral" ? 0.88 : 0.98;
}

/**
 * `saturate(amount)` of the Filter Effects spec on sRGB channels, 0 to 255, clamped and unrounded:
 * the backdrop a glass member shows is its backdrop after this matrix (tech notes 36.2).
 */
export function saturateRgb(rgb: Rgb, amount: number): Rgb {
  const [r, g, b] = rgb;
  const s = amount;
  const clamp = (channel: number) => Math.min(255, Math.max(0, channel));
  return [
    clamp((0.213 + 0.787 * s) * r + (0.715 - 0.715 * s) * g + (0.072 - 0.072 * s) * b),
    clamp((0.213 - 0.213 * s) * r + (0.715 + 0.285 * s) * g + (0.072 - 0.072 * s) * b),
    clamp((0.213 - 0.213 * s) * r + (0.715 - 0.715 * s) * g + (0.072 + 0.928 * s) * b),
  ];
}

/**
 * The colour a glass member's padding box renders (tech notes 36.2, design R2-B.4a): per channel
 * `share * solid + (1 - share) * saturate(ground)`, rounded. `ground` is what sits behind the member.
 */
export function glassOver(solid: Rgb, share: number, ground: Rgb, saturate: number): Rgb {
  const behind = saturateRgb(ground, saturate);
  const channel = (i: 0 | 1 | 2) => Math.round(share * solid[i] + (1 - share) * behind[i]);
  return [channel(0), channel(1), channel(2)];
}

/**
 * The part of `el`'s border box that is not clipped by an ancestor's overflow, in CSS px from the
 * element's own top left. A member can hang over the edge of its board (the node toolbar sits above
 * its node, so a node near the top of the board leaves its top rows under the board's clip), and
 * a pixel there is the page, not the glass.
 */
function visibleBoxOf(el: Element) {
  const own = el.getBoundingClientRect();
  let { left, top, right, bottom } = own;
  for (let n = el.parentElement; n; n = n.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(n);
    if (overflowX === "visible" && overflowY === "visible") continue;
    const box = n.getBoundingClientRect();
    left = Math.max(left, box.left);
    top = Math.max(top, box.top);
    right = Math.min(right, box.right);
    bottom = Math.min(bottom, box.bottom);
  }
  return {
    left: left - own.left,
    top: top - own.top,
    right: right - own.left,
    bottom: bottom - own.top,
  };
}

/** The one rule the glass probe adds: everything but the member is hidden over one flat ground. */
const GLASS_PROBE_CSS = `body * { visibility: hidden !important; }
[data-glass-probe] { visibility: visible !important; position-visibility: always !important; }
html, body { background: var(--_probe-ground) !important; }`;

/** The most one channel of a rendered pixel may differ from the value due. */
const GLASS_TOLERANCE = 2;

/**
 * The glass as it renders (`uil-glass-1`, spec row 18, design R2-A.2a and R2-A.5). `expectGlass`
 * reads computed values, which were right while the pixels were wrong; this reads pixels. Every
 * element but the member is hidden and the page is one flat ground, so the member's padding box
 * holds nothing but the glass: the solid ground at its share over that ground after the saturate.
 * It reads three pixels on the middle column of the member's border box, as far as no ancestor
 * clips it (4 CSS px under the top edge, half height, 5 px over the bottom edge), over the page's ink and over its paper, and each
 * channel is within 2 of `glassOver`. A rim layer that paints under the padding box reads a
 * different value (255 where 239 is due over ink in light), so that defect fails here. Returns at
 * once outside Vitest browser mode. `member` is the token prefix, `solid` the solid ground token.
 */
export async function expectGlassRendered(
  el: HTMLElement,
  member: `--cmp-${string}`,
  solid: `--cmp-${string}`,
) {
  if (!inVitest) return;
  // Without the clip the member is solid (the widened fallback): the ground due is the solid colour.
  const share = glassClips() ? numberToken(el, `${member}-opacity`) : 1;
  const saturate = numberToken(el, `${member}-saturate`);
  const [sr, sg, sb] = parseCssColor(resolvedColor(el, solid));
  const grounds = (["--ds-text-primary", "--ds-surface-canvas"] as const).map((token) => {
    const [r, g, b] = parseCssColor(resolvedColor(el, token));
    return { token, rgb: [r, g, b] as const };
  });
  const style = document.createElement("style");
  style.textContent = GLASS_PROBE_CSS;
  document.head.append(style);
  el.setAttribute("data-glass-probe", "");
  const root = document.documentElement;
  try {
    for (const { token, rgb } of grounds) {
      root.style.setProperty("--_probe-ground", `rgb(${rgb.join(", ")})`);
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const { data, width } = await shoot(el);
      const scale = width / el.getBoundingClientRect().width;
      const seen = visibleBoxOf(el);
      const x = Math.floor(((seen.left + seen.right) / 2) * scale);
      const due = glassOver([sr, sg, sb], share, rgb, saturate);
      const rows = [
        ["4 px under the top edge", Math.round((seen.top + 4) * scale)],
        ["half height", Math.round(((seen.top + seen.bottom) / 2) * scale)],
        ["5 px over the bottom edge", Math.round((seen.bottom - 5) * scale)],
      ] as const;
      for (const [where, y] of rows) {
        const at = (y * width + x) * 4;
        const read = [data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0];
        const worst = Math.max(...read.map((channel, i) => Math.abs(channel - (due[i] ?? 0))));
        expect(
          worst,
          `${label(el)} renders rgb ${read.join(", ")} ${where} over ${token}, ${due.join(", ")} is due (${share} of ${solid} over the ground, saturate ${saturate})`,
        ).toBeLessThanOrEqual(GLASS_TOLERANCE);
      }
    }
  } finally {
    style.remove();
    el.removeAttribute("data-glass-probe");
    root.style.removeProperty("--_probe-ground");
  }
}

/**
 * The rim layer's box (tech notes 31.1, 36.2): the host's local `--_rim-box` is `box`, the rim layer
 * starts at the border box (`background-origin` is `padding-box, border-box`), and it is clipped to
 * the border box, or to the border area where `box` says so. The ground layer is the padding box
 * either way. An opaque host reads `border-box`, so its pixels are the ones it had before the clip.
 */
function expectRimBox(el: Element, box: string) {
  const style = getComputedStyle(el);
  const name = label(el);
  expect(style.getPropertyValue("--_rim-box").trim(), `${name} --_rim-box`).toBe(box);
  expect(style.backgroundOrigin, `${name} background-origin`).toBe("padding-box, border-box");
  expect(style.backgroundClip, `${name} background-clip`).toBe(
    box === "border-box" ? "padding-box, border-box" : "padding-box, border-area",
  );
}

/**
 * The rim at rest (`uil-rim-1`, spec rows 14 and 16, design R2-A.5): the host draws two background
 * layers whose second is a gradient from one colour to another (`rimOf`), and its 1 px border is
 * the colour `borderToken` resolves to, transparent in the Studio sets and Professional's
 * `border.card` where the recipe reads it. The rim sits under that border, never beside it.
 */
export function expectRimAtRest(el: Element, borderToken: `--${string}`) {
  expect(rimOf(el), `${label(el)} draws a rim`).not.toBeNull();
  const box = getComputedStyle(el).getPropertyValue("--_rim-box").trim();
  expect(
    ["border-box", "border-box border-area"],
    `${label(el)} --_rim-box is border-box or border-box border-area, read "${box}"`,
  ).toContain(box);
  expectRimBox(el, box);
  expect(getComputedStyle(el).borderTopColor, `${label(el)} border at rest is ${borderToken}`).toBe(
    resolvedColor(el, borderToken),
  );
}

/**
 * The elevation form of focus (ORV-192 row 9): the element keeps its rest shadow, first in the list,
 * and gains a 4 px halo after it, with a 1 px outline in `ink` (`focus.ring` unless the element sits
 * on a ground where the brand is not readable). The halo's colour is that `ink` at
 * `focus.halo-opacity` (ORV-194 row 2), so a halo drawn in another ink is red. Puts focus back where
 * it was.
 */
export async function expectFocusElevationForm(
  el: HTMLElement,
  ink = resolvedColor(el, "--ds-focus-ring"),
) {
  const rest = getComputedStyle(el).boxShadow;
  expect(rest, `${label(el)} has an elevation at rest`).not.toBe("none");
  const before = document.activeElement;
  el.focus();
  expect(el.matches(":focus-visible"), `${label(el)} matches :focus-visible`).toBe(true);
  // A border-color transition (Card) is still running right after focus; read the settled look.
  await Promise.all(el.getAnimations().map((a) => a.finished));
  const style = getComputedStyle(el);
  expect(style.boxShadow.startsWith(rest), `${label(el)} keeps its elevation`).toBe(true);
  expect(style.boxShadow, `${label(el)} adds the halo`).toMatch(/ 0px 0px 0px 4px$/);
  const probe = document.createElement("span");
  probe.style.color = `color-mix(in srgb, ${ink} calc(var(--ds-focus-halo-opacity) * 100%), transparent)`;
  el.append(probe);
  const haloInk = getComputedStyle(probe).color;
  probe.remove();
  const halo = lastShadowColor(style.boxShadow);
  expect(
    colorsMatch(parseCssColor(halo), parseCssColor(haloInk)),
    `${label(el)} halo is ${ink} at focus.halo-opacity (${haloInk}), not ${halo}`,
  ).toBe(true);
  expect(style.outlineWidth, `${label(el)} outline width`).toBe("1px");
  expect(style.outlineStyle, `${label(el)} outline style`).toBe("solid");
  expect(style.outlineColor, `${label(el)} outline colour`).toBe(ink);
  if (before instanceof HTMLElement && before !== document.body) before.focus();
  else el.blur();
}

const px = (value: string, basis: number) => {
  const n = parseFloat(value);
  return value.trim().endsWith("%") ? (n / 100) * basis : n;
};

function paddingBoxOf(clip: Element): { box: Box; radii: Radii } {
  const rect = clip.getBoundingClientRect();
  const style = getComputedStyle(clip);
  const borders = {
    top: parseFloat(style.borderTopWidth),
    right: parseFloat(style.borderRightWidth),
    bottom: parseFloat(style.borderBottomWidth),
    left: parseFloat(style.borderLeftWidth),
  };
  const box: Box = {
    left: rect.left + borders.left,
    top: rect.top + borders.top,
    right: rect.right - borders.right,
    bottom: rect.bottom - borders.bottom,
  };
  const corner = (value: string, bx: number, by: number): Corner => {
    const [rx = "0", ry = rx] = value.split(" ");
    return {
      x: Math.max(0, px(rx, rect.width) - bx),
      y: Math.max(0, px(ry, rect.height) - by),
    };
  };
  const radii: Radii = {
    topLeft: corner(style.borderTopLeftRadius, borders.left, borders.top),
    topRight: corner(style.borderTopRightRadius, borders.right, borders.top),
    bottomRight: corner(style.borderBottomRightRadius, borders.right, borders.bottom),
    bottomLeft: corner(style.borderBottomLeftRadius, borders.left, borders.bottom),
  };
  // Radii that overlap are scaled down together, as the browser does.
  const scale = Math.min(
    1,
    rect.width / Math.max(1, radii.topLeft.x + radii.topRight.x),
    rect.width / Math.max(1, radii.bottomLeft.x + radii.bottomRight.x),
    rect.height / Math.max(1, radii.topLeft.y + radii.bottomLeft.y),
    rect.height / Math.max(1, radii.topRight.y + radii.bottomRight.y),
  );
  if (scale < 1) {
    for (const c of Object.values(radii)) {
      c.x *= scale;
      c.y *= scale;
    }
  }
  return { box, radii };
}

const clips = (style: CSSStyleDeclaration) =>
  style.overflowX !== "visible" || style.overflowY !== "visible";

/**
 * Asserts that, for each text node under `el`, every glyph box (a `Range` client rect) lies inside
 * its nearest clipping ancestor's padding box and inside that box's rounded corners. Text that an
 * ellipsis truncates is judged on the part that shows. Use it with a Thai sample that has stacked
 * marks (`fixtures.thaiMarks`). A mark drawn above the font's own ascent is outside every Range
 * rect, so this cannot see it; a designer screenshot is the catch for that. The clipping
 * ancestors counted are those from the text up to `el`'s parent, so a clip that holds `el` is not
 * seen; `through` names the outermost ancestor whose clip counts (it and everything under it), for a
 * text whose clip is its frame (ORV-290 row 29). `through` defaults to `el`.
 */
export function expectNoGlyphClip(el: Element, through: Element = el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let checked = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent?.trim() ?? "";
    if (!text) continue;
    // Ink shows only inside every clipping ancestor, so each one is checked, innermost first.
    const clipsOf: Element[] = [];
    for (let up = node.parentElement; up && up !== through.parentElement; up = up.parentElement) {
      if (clips(getComputedStyle(up))) clipsOf.push(up);
    }
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      if (rect.width === 0 || rect.height === 0) continue;
      let right = rect.right;
      for (const clip of clipsOf) {
        checked++;
        const { box, radii } = paddingBoxOf(clip);
        // Text that an ellipsis truncates is judged on the part that shows.
        if (getComputedStyle(clip).textOverflow === "ellipsis") right = Math.min(right, box.right);
        const corners = [
          { x: rect.left, y: rect.top },
          { x: right, y: rect.top },
          { x: right, y: rect.bottom },
          { x: rect.left, y: rect.bottom },
        ];
        for (const point of corners) {
          const out = outsideCorner(point, box, radii);
          expect(
            out,
            `"${text}" in ${label(clip)}: the glyph box corner (${Math.round(point.x)}, ${Math.round(point.y)}) is outside the clip${out ? ` at the ${out} corner` : ""}`,
          ).toBeNull();
        }
      }
    }
  }
  expect(checked, `${label(el)} has no text under a clipping ancestor to check`).toBeGreaterThan(0);
}

/**
 * Pass bound of ink-centre-1 (spec ORV-111 v1.1, clause 9): the body's ink centre is this close to
 * the control centre, in CSS px. It is the 1 px target plus the half device pixel that text snaps
 * to at device scale factor 1 while the box may sit at a fractional y.
 */
const INK_CENTRE_BOUND = 1.5;

/**
 * The body of a label (ink-centre-1): the label with the Thai marks above and below the consonant
 * removed, U+0E31, U+0E34 to U+0E3A and U+0E47 to U+0E4E. A Latin label is its own body.
 */
export const bodyOf = (text: string) => text.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, "");

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * One control box and its label, in CSS px from the top-left corner of the screenshot. The label
 * columns and the padding box rows make the region that is read (clause 3).
 */
export interface InkBox {
  /** The border box: its top edge and its height. */
  top: number;
  height: number;
  /** The widths of the top and bottom borders; the rows between them are the padding box. */
  borderTop: number;
  borderBottom: number;
  /** The columns of the label text, from its left edge to its right edge. */
  textLeft: number;
  textRight: number;
  /**
   * The box's left edge and width with its border-box corner radii (ink-corner-1). Absent for a box
   * with square corners. The columns a corner curve reaches are not read.
   */
  corners?: { left: number; width: number; radii: Radii };
}

export interface InkCentre {
  /** Top of the ink band, in CSS px below the top of the border box. */
  inkTop: number;
  /** Bottom of the ink band, one row past the last ink row, in CSS px below the top of the border box. */
  inkBottom: number;
  /** Ink centre minus control centre, in CSS px to 2 decimals. A negative offset is above the centre. */
  offset: number;
  /** True when the offset, as reported, is at most `INK_CENTRE_BOUND` (1.5) CSS px either way. */
  centred: boolean;
}

/**
 * Where the ink of a label sits in its control box, read from a decoded screenshot (RGBA bytes,
 * `width` px wide, at `scale` device px per CSS px). This is ink-centre-1 of the ORV-111 spec,
 * clauses 3 to 9, with the region cut at the corner curves by ink-corner-1 of the ORV-198 spec, on whatever ink the region holds (the caller decides whether that is the body or
 * the whole label); null when the region holds no ink.
 */
export function inkCentreOf(
  image: { data: ArrayLike<number>; width: number },
  scale: number,
  box: InkBox,
): InkCentre | null {
  const { data, width } = image;
  const height = data.length / 4 / width;
  // Clause 3: the columns of the label, rounded outward, and the rows of the padding box, rounded
  // inward so a row that is half border is not read; all of it inside the image.
  let leftColumn = Math.floor(box.textLeft * scale);
  let rightColumn = Math.ceil(box.textRight * scale);
  // ink-corner-1: a bound a cut sets rounds inward, so a column the curve's antialiasing touches
  // is not read. A side with no radius has no cut and keeps the label's bound.
  if (box.corners) {
    const { left: edge, width: span, radii } = box.corners;
    const leftRadius = Math.max(radii.topLeft.x, radii.bottomLeft.x);
    const rightRadius = Math.max(radii.topRight.x, radii.bottomRight.x);
    if (leftRadius > 0) leftColumn = Math.max(leftColumn, Math.ceil((edge + leftRadius) * scale));
    if (rightRadius > 0) {
      rightColumn = Math.min(rightColumn, Math.floor((edge + span - rightRadius) * scale));
    }
  }
  const left = Math.max(0, leftColumn);
  const right = Math.min(width, rightColumn);
  const top = Math.max(0, Math.ceil((box.top + box.borderTop) * scale));
  const bottom = Math.min(height, Math.floor((box.top + box.height - box.borderBottom) * scale));
  const at = (x: number, y: number): Rgb => {
    const i = (y * width + x) * 4;
    return [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
  };
  // Clause 4: the ground is the most frequent colour of the region (a tie goes to the colour that
  // reaches the top count first).
  const counts = new Map<number, number>();
  let ground: Rgb | undefined;
  let most = 0;
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const px = at(x, y);
      const key = (px[0] << 16) | (px[1] << 8) | px[2];
      const n = (counts.get(key) ?? 0) + 1;
      counts.set(key, n);
      if (n > most) {
        most = n;
        ground = px;
      }
    }
  }
  if (!ground) return null;
  // Clauses 5 and 6: ink is a pixel over INK_DISTANCE from the ground; the band runs from the first
  // row that holds ink to the last such row, plus one row.
  let first: number | undefined;
  let last = 0;
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      if (distance(at(x, y), ground) > INK_DISTANCE) {
        first ??= y;
        last = y;
        break;
      }
    }
  }
  if (first === undefined) return null;
  // Clauses 7 and 8: the control centre is the top of the border box plus half its height. The
  // offset is reported to 2 decimals, and clause 9 judges it as reported.
  const inkTop = first / scale - box.top;
  const inkBottom = (last + 1) / scale - box.top;
  const offset = round2((inkTop + inkBottom) / 2 - box.height / 2);
  return {
    inkTop: round2(inkTop),
    inkBottom: round2(inkBottom),
    offset,
    centred: Math.abs(offset) <= INK_CENTRE_BOUND,
  };
}

/** What a label is judged by: its body (the rule), or its whole ink. */
export type InkMeasure = "body" | "ink";

export interface InkReading {
  /** The box, its label and its height, so a failure line names it. */
  name: string;
  /** The reading of the label's body (clause 9 judges this one). */
  body: InkCentre;
  /** The reading of the whole ink, Thai marks included: reported beside the body. */
  ink: InkCentre;
}

/**
 * The failure message of `expectInkCentred`: each box whose `measure` reading is off the centre,
 * with the body offset and the whole-ink offset beside it. Empty when none is.
 */
export function offCentreReport(readings: readonly InkReading[], measure: InkMeasure): string {
  const off = readings.filter((reading) => !reading[measure].centred);
  if (off.length === 0) return "";
  return [
    `${off.length} of ${readings.length} labels have a ${measure === "body" ? "body" : "whole ink"} more than ${INK_CENTRE_BOUND} px from the centre of their control (a negative offset is above it):`,
    ...off.map(
      (r) =>
        `${r.name}: body offset ${r.body.offset.toFixed(2)} px, whole-ink offset ${r.ink.offset.toFixed(2)} px`,
    ),
  ].join("\n");
}

/** The text nodes under `box` that hold characters. */
function textNodesOf(box: Element): Text[] {
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent?.trim()) nodes.push(node as Text);
  }
  return nodes;
}

/**
 * The element whose text is the label of `box` (ink-group-1): an `<input>` is read by its own value;
 * a box that holds exactly one `<input>` is read by that input, whatever text its other descendants
 * hold (an addon such as "THB"); a box that holds more than one `<input>` throws; a box that holds
 * none is `box` itself.
 */
function labelHolder(box: Element): Element {
  if (box instanceof HTMLInputElement) return box;
  const inputs = box.querySelectorAll("input");
  if (inputs.length > 1) throw new Error(`${label(box)}: holds more than one input to measure`);
  return inputs[0] ?? box;
}

/** The runs of label text in `box`, each with the font that sets it. An `<input>` has one run: its value. */
function runsOf(container: Element): { text: string; font: string }[] {
  const box = labelHolder(container);
  const fontOf = (el: Element) => {
    const style = getComputedStyle(el);
    return `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  };
  if (box instanceof HTMLInputElement) return [{ text: box.value, font: fontOf(box) }];
  return textNodesOf(box).map((node) => ({
    text: node.data,
    font: fontOf(node.parentElement ?? box),
  }));
}

/** The columns of the label (clause 3): the client rects of a Range over its text, or an `<input>`'s content box. */
function columnsOf(container: Element): { left: number; right: number } {
  const box = labelHolder(container);
  if (box instanceof HTMLInputElement) {
    const style = getComputedStyle(box);
    const rect = box.getBoundingClientRect();
    return {
      left: rect.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft),
      right: rect.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight),
    };
  }
  let left = Infinity;
  let right = -Infinity;
  for (const node of textNodesOf(box)) {
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const part of range.getClientRects()) {
      left = Math.min(left, part.left);
      right = Math.max(right, part.right);
    }
  }
  if (left > right) throw new Error(`${label(box)} has no text to measure`);
  return { left, right };
}

/** The label of `box` as the screenshot shows it, with the text nodes (or the input value) set by `text`. */
function setLabelText(container: Element, text: (current: string) => string): () => void {
  const box = labelHolder(container);
  if (box instanceof HTMLInputElement) {
    const before = box.value;
    box.value = text(before);
    return () => {
      box.value = before;
    };
  }
  const nodes = textNodesOf(box).map((node) => ({ node, before: node.data }));
  for (const { node, before } of nodes) node.data = text(before);
  return () => {
    for (const { node, before } of nodes) node.data = before;
  };
}

/** The border-box corner radii of a box as the browser draws them (ink-corner-1 clause 1). */
function borderRadiiOf(rect: DOMRect, style: CSSStyleDeclaration): Radii {
  const corner = (value: string): Corner => {
    const [rx = "0", ry = rx] = value.split(" ");
    return { x: Math.max(0, px(rx, rect.width)), y: Math.max(0, px(ry, rect.height)) };
  };
  const radii: Radii = {
    topLeft: corner(style.borderTopLeftRadius),
    topRight: corner(style.borderTopRightRadius),
    bottomRight: corner(style.borderBottomRightRadius),
    bottomLeft: corner(style.borderBottomLeftRadius),
  };
  // Radii that overlap are scaled down together, as the browser does (a pill reads half the height).
  const scale = Math.min(
    1,
    rect.width / Math.max(1, radii.topLeft.x + radii.topRight.x),
    rect.width / Math.max(1, radii.bottomLeft.x + radii.bottomRight.x),
    rect.height / Math.max(1, radii.topLeft.y + radii.bottomLeft.y),
    rect.height / Math.max(1, radii.topRight.y + radii.bottomRight.y),
  );
  if (scale < 1) {
    for (const c of Object.values(radii)) {
      c.x *= scale;
      c.y *= scale;
    }
  }
  return radii;
}

/** One box as the page lays it out, in CSS px from the top-left corner of the viewport. */
export interface BoxGeometry {
  /** The border box. */
  rect: { left: number; top: number; width: number; height: number };
  borderTop: number;
  borderBottom: number;
  /** The columns of the label. */
  textLeft: number;
  textRight: number;
  radii: Radii;
}

/**
 * The pure part of one pass (clauses 3 to 8 with ink-corner-1): the ink of each box in a decoded
 * screenshot whose top-left corner is `frame`. The scale is the window's `devicePixelRatio`, chosen
 * here and not the screenshot width over `frame.width`, which drifts off the ratio when the frame
 * has a fractional width (clause 2). A box whose region holds no ink reads null.
 */
export function readGeometries(
  image: { data: ArrayLike<number>; width: number },
  frame: Pick<DOMRect, "left" | "top" | "width">,
  geometries: readonly BoxGeometry[],
  view: { devicePixelRatio: number },
): (InkCentre | null)[] {
  const scale = view.devicePixelRatio;
  return geometries.map((g) =>
    inkCentreOf(image, scale, {
      top: g.rect.top - frame.top,
      height: g.rect.height,
      borderTop: g.borderTop,
      borderBottom: g.borderBottom,
      textLeft: g.textLeft - frame.left,
      textRight: g.textRight - frame.left,
      corners: { left: g.rect.left - frame.left, width: g.rect.width, radii: g.radii },
    }),
  );
}

/** One pass of clauses 2 to 8: a screenshot of `scope`, then the ink of each box as it renders now. */
async function readBoxes(scope: Element, boxes: readonly Element[], names: readonly string[]) {
  const { data, width, frame } = await screenshotOf(scope);
  const geometries = boxes.map((box): BoxGeometry => {
    const rect = box.getBoundingClientRect();
    const style = getComputedStyle(box);
    const columns = columnsOf(box);
    return {
      rect,
      borderTop: parseFloat(style.borderTopWidth),
      borderBottom: parseFloat(style.borderBottomWidth),
      textLeft: columns.left,
      textRight: columns.right,
      radii: borderRadiiOf(rect, style),
    };
  });
  return readGeometries({ data, width }, frame, geometries, window).map((found, i) => {
    if (!found) throw new Error(`${names[i]}: the region of its label holds no ink to measure`);
    return found;
  });
}

/**
 * Where the ink of each label sits in its control (spec ORV-111 v1.1, rule ink-centre-1), from a
 * screenshot of `scope`, which holds every box. It waits for the faces of the labels first (clause
 * 1), shoots `scope` the way `expectEdgeInk` does (clause 2) and reads each box (clauses 3 to 8):
 * that is the whole-ink reading. When a label holds Thai marks, it then takes the marks out of the
 * text, shoots again, reads the body, and puts the label back; a label with no marks has the one
 * reading for both. A rounded box loses the columns its corner curves reach, and a box that holds one
 * `<input>` is read by that input (ORV-198 ink-corner-1, ORV-199 ink-group-1). It runs where Vitest
 * browser mode runs; a play guards the call with `inVitest`.
 */
export async function measureInkCentre(
  scope: Element,
  boxes: readonly Element[],
): Promise<InkReading[]> {
  const runs = boxes.map(runsOf);
  await Promise.all(
    runs
      .flat()
      .flatMap(({ font, text }) => [
        document.fonts.load(font, text),
        document.fonts.load(font, bodyOf(text)),
      ]),
  );
  await document.fonts.ready;
  const names = boxes.map((box, i) => {
    const boundary = box.closest("[data-design-profile]");
    return `${label(box)} "${(runs[i] ?? []).map((run) => run.text.trim()).join(" ")}", ${box.getBoundingClientRect().height} px tall${
      boundary
        ? `, in ${boundary.getAttribute("data-design-profile")} ${boundary.getAttribute("data-mode")}`
        : ""
    }`;
  });
  const whole = await readBoxes(scope, boxes, names);
  const marked = runs.map((box) => box.some(({ text }) => bodyOf(text) !== text));
  let stripped = whole;
  if (marked.some(Boolean)) {
    const restores = boxes.map((box) => setLabelText(box, bodyOf));
    try {
      stripped = await readBoxes(scope, boxes, names);
    } finally {
      for (const restore of restores) restore();
    }
  }
  return boxes.map((_, i) => ({
    name: names[i] ?? "",
    body: marked[i] ? (stripped[i] as InkCentre) : (whole[i] as InkCentre),
    ink: whole[i] as InkCentre,
  }));
}

/**
 * Asserts the label of each of `boxes` sits at the vertical centre of its control (ink-centre-1),
 * read from screenshots of `scope`, the element that holds them all: one for the whole ink and one
 * for the body. `measure` names the reading that is judged, within 1.5 CSS px: `"body"` for a
 * Thai label whose marks rise freely above the consonants, `"ink"` for the whole ink. Each box is
 * one assertion, and a failure lists every box that is off with its body offset and its whole-ink
 * offset. Computed style does not decide the result, so a face whose glyphs ride high in its line
 * shows. Use it with the Thai and the English sample of `fixtures.ts`. It runs where Vitest browser
 * mode runs; a play guards the call with `inVitest`.
 */
export async function expectInkCentred(
  scope: Element,
  boxes: readonly Element[],
  { measure }: { measure: InkMeasure },
) {
  expect(boxes.length, `${label(scope)} has no box to measure`).toBeGreaterThan(0);
  const readings = await measureInkCentre(scope, boxes);
  const report = offCentreReport(readings, measure);
  for (const reading of readings) expect(reading[measure].centred, report).toBe(true);
}

/** A box of the layout: the four numbers of a `getBoundingClientRect` that a shot depends on. */
export interface LayoutBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** How far a box may move between the read before a shot and the read after it, in CSS px. */
const LAYOUT_MOVE_PX = 0.5;

/** How many times a shot is taken again after the layout moved under it; one more shot than this fails. */
const SHOT_RETRIES = 3;

const boxText = (box: LayoutBox) => `[${box.left}, ${box.top}, ${box.width} x ${box.height}]`;

/**
 * Takes `shot` with the layout standing still: `read` gives the boxes the result is judged against,
 * once before the shot and once after it. When any box moved by more than `LAYOUT_MOVE_PX` the shot
 * is taken again, up to `SHOT_RETRIES` times; then it throws with a message that names the layout
 * move and the boxes, never a reading taken from a shot that does not line up with them (ORV-325 C2:
 * a scroll or a late font between the read and the shot gave an ink reading of -52 px).
 */
export async function shootSettled<T>(
  names: readonly string[],
  read: () => readonly LayoutBox[],
  shot: () => Promise<T>,
  retries = SHOT_RETRIES,
): Promise<{ shot: T; boxes: readonly LayoutBox[] }> {
  for (let attempt = 0; ; attempt++) {
    const before = read();
    const taken = await shot();
    const after = read();
    const moves = after.flatMap((box, i) => {
      const was = before[i];
      const moved =
        !was ||
        (["left", "top", "width", "height"] as const).some(
          (side) => Math.abs(box[side] - was[side]) > LAYOUT_MOVE_PX,
        );
      return moved
        ? [`${names[i]} was ${was ? boxText(was) : "absent"} and is ${boxText(box)}`]
        : [];
    });
    if (moves.length === 0) return { shot: taken, boxes: after };
    if (attempt >= retries) {
      throw new Error(
        `the layout moved during each of ${retries + 1} shots, so no reading was taken: ${moves.join("; ")}`,
      );
    }
  }
}

/**
 * How far below the bottom of `above` the first ink of a line starts, in CSS px to one decimal, or
 * null when the line draws no ink. `shot` is the screenshot of the element at `frame`; the ground is
 * the pixel 1 CSS px inside the top left of `above`, and the rows from the top of `above` down to
 * `firstLineBottom` are scanned over `columns`. A negative value means the ink starts inside `above`.
 */
export function inkClearance(
  shot: { data: Uint8ClampedArray; width: number },
  frame: { left: number; top: number; width: number },
  above: { left: number; top: number; bottom: number },
  columns: { left: number; right: number },
  firstLineBottom: number,
): number | null {
  const { data, width } = shot;
  const scale = width / frame.width;
  const pixel = (x: number, y: number): Rgb => {
    const at = (y * width + x) * 4;
    return [data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0];
  };
  const ground = pixel(
    Math.round((above.left + 1 - frame.left) * scale),
    Math.round((above.top + 1 - frame.top) * scale),
  );
  const top = Math.round((above.top - frame.top) * scale);
  const bottom = Math.round((firstLineBottom - frame.top) * scale);
  const left = Math.round((columns.left - frame.left) * scale);
  const right = Math.round((columns.right - frame.left) * scale);
  const rows: Rgb[][] = [];
  for (let y = top; y < bottom; y++) {
    const row: Rgb[] = [];
    for (let x = left; x < right; x++) row.push(pixel(x, y));
    rows.push(row);
  }
  const found = firstInkRow(rows, ground);
  if (found === null) return null;
  const gap = (top + found) / scale + frame.top - above.bottom;
  return Math.round(gap * 10) / 10;
}

/**
 * Asserts the first ink of `el`'s first line starts at least `px` CSS px below the bottom of
 * `above` (ORV-192 row 19). Thai marks such as the ฟื้ stack rise above the line box, so a box
 * check cannot see them; this reads them. `above` is hidden while one screenshot of the nearest
 * ancestor holding both boxes is taken (restored in `finally`), the ground is the pixel 1 CSS px
 * inside the top left of `above`, and the rows from the top of `above` down to the bottom of
 * `el`'s first line are scanned over `el`'s columns (`inkClearance`). The layout settles first: the
 * faces of both texts load and `document.fonts.ready` resolves before any box is read, and the boxes
 * are read again after the shot; a shot the layout moved under is taken again (`shootSettled`), and
 * the call fails naming the move when it keeps moving. It runs where Vitest browser mode runs; a
 * play guards the call with `inVitest`.
 */
export async function expectInkClearsAbove(el: Element, above: Element, px = 4) {
  await Promise.all(
    [...runsOf(el), ...runsOf(above)].map(({ font, text }) => document.fonts.load(font, text)),
  );
  await document.fonts.ready;
  const holds = (a: DOMRect, r: DOMRect) =>
    a.left <= r.left && a.top <= r.top && a.right >= r.right && a.bottom >= r.bottom;
  const scopeOf = () => {
    const aboveRect = above.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    const both = new DOMRect(
      Math.min(rect.left, aboveRect.left),
      Math.min(rect.top, aboveRect.top),
      Math.max(rect.right, aboveRect.right) - Math.min(rect.left, aboveRect.left),
      Math.max(rect.bottom, aboveRect.bottom) - Math.min(rect.top, aboveRect.top),
    );
    let scope: Element = el;
    while (scope.parentElement && !holds(scope.getBoundingClientRect(), both)) {
      scope = scope.parentElement;
    }
    return scope;
  };
  const hidden = above as HTMLElement;
  const { shot, boxes } = await shootSettled(
    [label(above), label(el), "the frame of the shot"],
    () => [
      above.getBoundingClientRect(),
      el.getBoundingClientRect(),
      scopeOf().getBoundingClientRect(),
    ],
    async () => {
      const previous = hidden.style.visibility;
      hidden.style.visibility = "hidden";
      try {
        return await shoot(scopeOf());
      } finally {
        hidden.style.visibility = previous;
      }
    },
  );
  const [aboveRect, rect, frame] = boxes as [DOMRect, DOMRect, DOMRect];
  const style = getComputedStyle(el);
  const lineHeight = parseFloat(style.lineHeight);
  const firstLineBottom = Number.isNaN(lineHeight)
    ? rect.bottom
    : Math.min(rect.bottom, rect.top + parseFloat(style.paddingTop) + lineHeight);
  const read = inkClearance(shot, frame, aboveRect, rect, firstLineBottom);
  expect(read, `${label(el)} draws no ink in its first line`).not.toBeNull();
  expect(
    read,
    `${label(el)} ink starts ${read} px under ${label(above)}, expected at least ${px} px`,
  ).toBeGreaterThanOrEqual(px);
}

/** The strength of the test paint of `expectLinesClear`: its red is rgb(224, 0, 0), its blue rgb(0, 0, 224). */
const LINES_INK = 224;

/** Below this share of a pixel covered, the pixel is ground: raster noise, not ink. */
const LINES_MIN_COVERAGE = 0.05;

/**
 * The share of a pixel the test paint covers, 0 to 1, from how far its channel `main` (0 red, 2
 * blue) stands above both others. A red of 224 over any ground gives the difference `224 * share`
 * with the others at `ground * (1 - share)`, so the share needs no ground colour.
 */
const coverage = (px: Rgb, main: 0 | 2) => {
  const others = main === 0 ? [px[1], px[2]] : [px[0], px[1]];
  return Math.min(1, Math.max(0, (px[main] - Math.max(...others)) / LINES_INK));
};

/**
 * The smallest gap, over every pixel column, from the bottom edge of the lowest red ink to the top
 * edge of the highest blue ink, in CSS px. An edge is read inside its pixel row from the share the
 * ink covers: the lowest red row holds ink down to `row + share`, the highest blue row from
 * `row + 1 - share`. Whole rows would not do. Counting a row as ink from a fifth of coverage, they
 * read a gap of 0.7 px as 0 where the rasteriser hints a face, so a gap that clears the floor failed
 * it (ORV-221: Linux, device scale 1, 0.71 px read as 0, the Mac read 1.8). A negative value means
 * the two inks overlap. A column with only one of the two colours is skipped; null when no column
 * has both.
 */
export function linesGap(rows: readonly (readonly Rgb[])[], devicePixelRatio: number) {
  const width = rows[0]?.length ?? 0;
  let smallest: number | null = null;
  for (let x = 0; x < width; x++) {
    let redBottom: number | null = null;
    let blueTop: number | null = null;
    for (let y = 0; y < rows.length; y++) {
      const px = rows[y]?.[x];
      if (!px) continue;
      const red = coverage(px, 0);
      const blue = coverage(px, 2);
      if (red > LINES_MIN_COVERAGE) redBottom = y + red;
      else if (blue > LINES_MIN_COVERAGE && blueTop === null) blueTop = y + 1 - blue;
    }
    if (redBottom === null || blueTop === null) continue;
    const gap = (blueTop - redBottom) / devicePixelRatio;
    if (smallest === null || gap < smallest) smallest = gap;
  }
  return smallest;
}

/** The floor of `lines-clear-1`: `px` less one device pixel, which antialiasing may take. */
export const linesFloor = (px: number, devicePixelRatio: number) => px - 1 / devicePixelRatio;

/**
 * Asserts a wrapped title keeps at least `px` CSS px between the lowest ink of one line and the
 * highest ink of the next (ORV-194 row 6, rule `lines-clear-1`), within one device pixel. A shallow
 * clone of `el` (same classes, recipe and line height, same width) is put after it and filled with
 * two forced lines of the tallest Thai stacks, the first in red and the second in blue (test paint,
 * never shipped), painted in grey antialiasing. One screenshot of the clone is read; the clone is
 * taken out in `finally`. It runs where Vitest browser mode runs; a play guards the call with
 * `inVitest`.
 */
export async function expectLinesClear(el: HTMLElement, px = 1.5) {
  const clone = el.cloneNode(false) as HTMLElement;
  clone.removeAttribute("id");
  clone.style.width = `${el.getBoundingClientRect().width}px`;
  // A composited layer with no opaque ground is painted in grey antialiasing. Without it the Linux
  // runner paints coloured subpixel fringes (715 fringed pixels in this clone, 0 with it), and the
  // reading takes its share of ink from the colour channels.
  clone.style.willChange = "transform";
  const line = (text: string, color: string) => {
    const span = document.createElement("span");
    span.style.color = color;
    span.textContent = text;
    return span;
  };
  clone.append(
    line("ฟูฟูฟูปู่ปู่ฟูฟู", "rgb(224, 0, 0)"),
    document.createElement("br"),
    line("ฟื้ฟื้ฟื้ปี๊ปี๊ฟื้ฟื้", "rgb(0, 0, 224)"),
  );
  el.after(clone);
  try {
    const { data, width, height } = await shoot(clone);
    const scale = width / clone.getBoundingClientRect().width;
    const rows: Rgb[][] = [];
    for (let y = 0; y < height; y++) {
      const row: Rgb[] = [];
      for (let x = 0; x < width; x++) {
        const at = (y * width + x) * 4;
        row.push([data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0]);
      }
      rows.push(row);
    }
    const gap = linesGap(rows, scale);
    expect(gap, `${label(el)} draws no red line above a blue line`).not.toBeNull();
    const floor = linesFloor(px, scale);
    expect(
      gap ?? 0,
      `${label(el)} lines are ${Math.round((gap ?? 0) * 100) / 100} px apart, expected at least ${floor} px (${px} px less one device pixel)`,
    ).toBeGreaterThanOrEqual(floor);
  } finally {
    clone.remove();
  }
}

/**
 * How far, in CSS px, the highest ink that `visible` draws above row `aboveRow` and `shipped` does
 * not, measured up from that row (ORV-194 row 7). Both shots cover the same region, so a row index
 * in one is the same place in the other. A row differs when a pixel in it is more than
 * `INK_DISTANCE` from the same pixel of the other shot. 0 means the shipped label cuts nothing
 * above `aboveRow`. Anything the two shots share (a tag's border, a tile's edge) never counts.
 */
export function inkCutAbove(
  shipped: readonly (readonly Rgb[])[],
  visible: readonly (readonly Rgb[])[],
  aboveRow: number,
  devicePixelRatio: number,
) {
  for (let y = 0; y < Math.min(aboveRow, shipped.length, visible.length); y++) {
    const a = shipped[y] ?? [];
    const b = visible[y] ?? [];
    if (b.some((px, x) => a[x] && distance(px, a[x]) > INK_DISTANCE)) {
      return (aboveRow - y) / devicePixelRatio;
    }
  }
  return 0;
}

/**
 * The row of a region shot, counted from its top, where the clip box of a label starts: the
 * region reaches `reach` CSS px above the border box, and `overflow: hidden` clips at the padding
 * box, `borderTop` CSS px inside it. Rows above this one are the only rows the clip can change; a
 * row below it, in the label's own block padding, shows the same in both shots by CSS and can
 * differ only by raster noise (ORV-205).
 */
export function clipEdgeRow(reach: number, borderTop: number, devicePixelRatio: number) {
  return Math.round((reach + borderTop) * devicePixelRatio);
}

/** What a page reports about itself just before a shot, kept so a failure message carries its own evidence (ORV-269). */
type Settled = {
  fonts: string;
  animations: number;
  box: string;
  frames: number;
  control: string;
};

/**
 * The state of the control that holds a label, as one line: its computed `border-top-color`, and
 * whether it matches `:hover` and `:focus-visible`. A control that changes its border on hover
 * (`.ds-control:hover`, `recipes.css`) draws a different row at its top edge in two shots taken
 * under a pointer that did not move while the first shot scrolled the scope (ORV-269 cause (e)).
 */
const controlState = (control: Element | null) =>
  control
    ? `border-top-color ${getComputedStyle(control).borderTopColor}, hover ${control.matches(":hover")}, focus-visible ${control.matches(":focus-visible")}`
    : "no .ds-control";

/**
 * True while `control` still matches `:hover` or `:focus-visible`: the two states that change a
 * control's border and that a scroll of the scope can start under a pointer or a focus that does
 * not move.
 */
const stirred = (control: Element | null) =>
  Boolean(control?.matches(":hover") || control?.matches(":focus-visible"));

/**
 * The clone's box in the scope's own frame, then the scope's size. A screenshot scrolls the scope
 * into view, which moves both by the same amount and changes nothing in the shot, so the page
 * offset is left out.
 */
const boxOf = (clone: Element, scope: Element) => {
  const c = clone.getBoundingClientRect();
  const s = scope.getBoundingClientRect();
  return `${c.left - s.left},${c.top - s.top},${c.width},${c.height} in ${s.width}x${s.height}`;
};

/** Animations under `scope` that end: an endless one (a spinner) never finishes and is no reason to wait. */
const finiteAnimations = (scope: Element) =>
  scope
    .getAnimations({ subtree: true })
    .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity);

/** The most animation frames `settle` waits for a box to hold still, so a page that never does fails on its assertion and does not hang. */
const SETTLE_FRAMES = 120;

/**
 * Takes the pointer and the focus off the scope, so that `:hover` and `:focus-visible` of the
 * control are false before the first shot and a scroll of the scope cannot start them between the
 * two shots (ORV-269 cause (e), rule `settle-wait-1`). Focus inside the scope is blurred; the
 * pointer is moved, by the browser, onto a 4 px probe fixed in the top left corner of the viewport,
 * which is taken out again at once. The wait is the state read: it ends when the control reports
 * neither state, or after `SETTLE_FRAMES` frames, so a page that never lets go fails on its
 * assertion with the state in its message.
 */
async function standApart(scope: Element, control: Element | null) {
  const active = document.activeElement;
  if (active instanceof HTMLElement && scope.contains(active)) active.blur();
  // Always move the pointer: one that rests elsewhere now can sit over the control after a scroll.
  const { userEvent } = await import("vitest/browser");
  const probe = document.createElement("div");
  probe.style.cssText =
    "position:fixed;left:0;top:0;width:4px;height:4px;z-index:2147483647;pointer-events:auto";
  document.body.append(probe);
  try {
    await userEvent.hover(probe);
  } finally {
    probe.remove();
  }
  for (let frames = 0; stirred(control) && frames < SETTLE_FRAMES; frames++) {
    await new Promise<void>((done) => requestAnimationFrame(() => done()));
  }
}

/**
 * Waits for the page to report that the clone is ready to be shot (ORV-269, rule `settle-wait-1`),
 * never for a fixed time: the pointer and the focus are off the control (see `standApart`), every
 * animation under `scope` that ends has ended, and the box of the clone in the scope and the size
 * of the scope are the same across two animation frames. A
 * transition still running or a box still moving between the two shots of `expectLabelInkWhole`
 * makes the shots differ with no clip involved. A face still loading needs no wait here: the
 * screenshot itself waits for it (ORV-269, probed with a face that loads 1.5 s late).
 */
async function settle(
  scope: Element,
  clone: HTMLElement,
  control: Element | null,
): Promise<Settled> {
  await standApart(scope, control);
  const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));
  let box = boxOf(clone, scope);
  let still = 0;
  let frames = 0;
  while (still < 2 && frames < SETTLE_FRAMES) {
    await Promise.all(finiteAnimations(scope).map((a) => a.finished.catch(() => undefined)));
    await frame();
    frames++;
    const now = boxOf(clone, scope);
    still = now === box && finiteAnimations(scope).length === 0 ? still + 1 : 0;
    box = now;
  }
  return {
    fonts: document.fonts.status,
    animations: finiteAnimations(scope).length,
    box,
    frames,
    control: controlState(control),
  };
}

/**
 * Asserts a one-line label shows the whole stack of Thai marks (ORV-194 row 7): a shallow clone of
 * `el` (same classes, same parent, so the same recipe applies) holding `sample` is put after it and
 * shot twice over a region from 8 px above to 8 px below its border box, once as shipped and once
 * with `overflow: visible` set inline. No row above the clone's clip box (its padding box) may
 * differ between the two shots, so the clip cuts no mark. Rows in the padding below that edge are
 * not read (ORV-205): the clip never touches them, and Chromium on Linux sometimes leaves the faint
 * top row of a tone mark out of the `overflow: visible` raster, which read as a 2 px cut. Before
 * each shot the pointer and the focus are taken off the control and the page is waited for (see
 * `settle`), and a failure names the differing row, the state of the page and of the control before
 * and after each shot, and the mode (ORV-269). The clone is taken out in `finally`. It runs
 * where Vitest browser mode runs; a play guards the call with `inVitest`. `expectNoGlyphClip`
 * cannot do this: it cannot see marks above the font ascent.
 */
export async function expectLabelInkWhole(el: HTMLElement, sample = "ฟื้ปั้ปี๊ฟื้") {
  const reach = 8;
  const clone = el.cloneNode(false) as HTMLElement;
  clone.removeAttribute("id");
  clone.textContent = sample;
  el.after(clone);
  const control = el.closest(".ds-control");
  try {
    const region = async () => {
      const scope = scopeHolding(clone, reach);
      const before = await settle(scope, clone, control);
      const { data, width } = await shoot(scope);
      const frame = scope.getBoundingClientRect();
      const rect = clone.getBoundingClientRect();
      const scale = width / frame.width;
      const top = Math.round((rect.top - reach - frame.top) * scale);
      const bottom = Math.round((rect.bottom + reach - frame.top) * scale);
      const left = Math.round((rect.left - frame.left) * scale);
      const right = Math.round((rect.right - frame.left) * scale);
      const rows: Rgb[][] = [];
      for (let y = top; y < bottom; y++) {
        const row: Rgb[] = [];
        for (let x = left; x < right; x++) {
          const at = (y * width + x) * 4;
          row.push([data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0]);
        }
        rows.push(row);
      }
      const movedBy = boxOf(clone, scope) !== before.box;
      return { rows, scale, before, movedBy, after: controlState(control) };
    };
    const shipped = await region();
    clone.style.overflow = "visible";
    const visible = await region();
    const line = Math.round(
      (reach + parseFloat(getComputedStyle(clone).paddingTop)) * shipped.scale,
    );
    const edge = clipEdgeRow(
      reach,
      parseFloat(getComputedStyle(clone).borderTopWidth),
      shipped.scale,
    );
    const ground = visible.rows[line]?.[0];
    expect(
      ground && firstInkRow(visible.rows.slice(line), ground),
      `${label(el)} draws no ink for the sample ${sample}`,
    ).not.toBeNull();
    const cut = inkCutAbove(shipped.rows, visible.rows, edge, shipped.scale);
    const boundary = el.closest("[data-design-profile]");
    const evidence = (shot: typeof shipped) =>
      `fonts ${shot.before.fonts}, ${shot.before.animations} running animations, ${shot.before.frames} frames, clone ${shot.before.box}${shot.movedBy ? ", moved during the shot" : ""}, control before the shot (${shot.before.control}), after (${shot.after})`;
    expect(
      cut,
      `${label(el)} cuts ${cut} px of its Thai stack above the clip box (row ${edge - Math.round(cut * shipped.scale)} of the region, edge row ${edge}, ${boundary?.getAttribute("data-design-profile")} ${boundary?.getAttribute("data-mode")}; shipped shot: ${evidence(shipped)}; visible shot: ${evidence(visible)})`,
    ).toBe(0);
  } finally {
    clone.remove();
  }
}

/**
 * A speck is faint: no pixel of it differs from the other shot by more than this (twice
 * `INK_DISTANCE`). The Linux speck of ORV-252 read 75; the ink of a mark cut by 2 px read up to 433.
 */
const SPECK_DISTANCE = 2 * INK_DISTANCE;

/** A speck is small: at most this many pixels that touch, edges and corners. The one of ORV-252 was 1. */
const SPECK_PIXELS = 3;

/**
 * The first pixel of `a` that a clip cut, as `[x, y]` in device pixels, or null when the two shots
 * show the same ink. Both must cover the same region. A pixel differs when it is more than
 * `INK_DISTANCE` from the same pixel of `b`; the differing pixels that touch (edges and corners)
 * form one group. A group of at most `SPECK_PIXELS` pixels, none over `SPECK_DISTANCE`, is a speck
 * and is not a cut (ORV-205, ORV-252): Chromium on Linux rasters the faint top row of a Thai tone
 * mark one pixel differently between `overflow: hidden` and `overflow: visible`, and no clip is
 * there. A mark cut by 2 px differs in two rows, 21 pixels in ORV-252, and the ink of its lower row
 * is far over `SPECK_DISTANCE`; a line cut in a row is wider than a speck.
 */
export function firstInkCut(
  a: readonly (readonly Rgb[])[],
  b: readonly (readonly Rgb[])[],
): readonly [x: number, y: number] | null {
  const width = Math.max(0, ...a.map((row) => row.length));
  const key = (x: number, y: number) => y * width + x;
  const differing = new Map<number, number>();
  for (let y = 0; y < Math.min(a.length, b.length); y++) {
    const rowA = a[y] ?? [];
    const rowB = b[y] ?? [];
    rowB.forEach((px, x) => {
      const other = rowA[x];
      const apart = other ? distance(px, other) : 0;
      if (apart > INK_DISTANCE) differing.set(key(x, y), apart);
    });
  }
  const seen = new Set<number>();
  // Map keeps insertion order, which is row by row, so the first group found starts the earliest row.
  for (const [start, apart] of differing) {
    if (seen.has(start)) continue;
    seen.add(start);
    const group = [{ at: start, apart }];
    for (let next = 0; next < group.length; next++) {
      const x = (group[next] as { at: number }).at % width;
      const y = Math.floor((group[next] as { at: number }).at / width);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const near = key(x + dx, y + dy);
          const nearApart = differing.get(near);
          if (x + dx < 0 || x + dx >= width || nearApart === undefined || seen.has(near)) continue;
          seen.add(near);
          group.push({ at: near, apart: nearApart });
        }
      }
    }
    const speck =
      group.length <= SPECK_PIXELS && group.every(({ apart: far }) => far <= SPECK_DISTANCE);
    if (!speck) {
      const first = group.reduce((lowest, px) => (px.at < lowest.at ? px : lowest));
      return [first.at % width, Math.floor(first.at / width)];
    }
  }
  return null;
}

/**
 * Asserts nothing from `el` up to and including `frame` clips ink (ORV-222 rows 4 and 18): the
 * frame is shot twice over its box and 8 CSS px past it on every side, once as shipped and once
 * with `overflow: visible` set inline on `el` and on every ancestor up to `frame`. Any pixel more
 * than `INK_DISTANCE` from the same pixel of the other shot is ink a clip cut, except a speck:
 * a group of up to three touching pixels, none over twice that distance, is ignored (see
 * `firstInkCut`, ORV-205). Chromium on Linux rasters the faint top row of a Thai tone mark one
 * pixel differently between the two overflow modes, in a shot where no clip touches the mark, and
 * that read as a cut (ORV-252); a mark really cut by 2 px or more differs in far more pixels, and
 * strongly. The region reaches past the frame because a clip cuts ink outside its own box, so a
 * shot of the frame alone would match. `expectLabelInkWhole` cannot see this: it forces only its
 * own clone visible, so a clip from an ancestor cuts both its shots alike. The inline values are
 * put back in `finally`. It runs where Vitest browser mode runs; a play guards the call with
 * `inVitest`.
 */
export async function expectFrameCutsNoInk(el: HTMLElement, frame: HTMLElement) {
  const reach = 8;
  const chain: HTMLElement[] = [];
  for (let node: HTMLElement | null = el; node; node = node === frame ? null : node.parentElement) {
    chain.push(node);
  }
  if (!chain.includes(frame)) throw new Error(`${label(frame)} is not an ancestor of ${label(el)}`);
  const region = async () => {
    const scope = scopeHolding(frame, reach);
    const { data, width } = await shoot(scope);
    const origin = scope.getBoundingClientRect();
    const rect = frame.getBoundingClientRect();
    const scale = width / origin.width;
    const top = Math.round((rect.top - reach - origin.top) * scale);
    const bottom = Math.round((rect.bottom + reach - origin.top) * scale);
    const left = Math.round((rect.left - reach - origin.left) * scale);
    const right = Math.round((rect.right + reach - origin.left) * scale);
    const rows: Rgb[][] = [];
    for (let y = top; y < bottom; y++) {
      const row: Rgb[] = [];
      for (let x = left; x < right; x++) {
        const at = (y * width + x) * 4;
        row.push([data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0]);
      }
      rows.push(row);
    }
    return { rows, scale };
  };
  const shipped = await region();
  const inline = chain.map((node) => node.style.overflow);
  try {
    for (const node of chain) node.style.overflow = "visible";
    const visible = await region();
    const at = firstInkCut(shipped.rows, visible.rows);
    const x = at ? Math.round((at[0] / shipped.scale - reach) * 100) / 100 : 0;
    const y = at ? Math.round((at[1] / shipped.scale - reach) * 100) / 100 : 0;
    expect(
      at,
      `${label(frame)} or an ancestor of ${label(el)} cuts ink: the pixel at x ${x}, y ${y} px from the frame's top left shows with overflow visible and not as shipped`,
    ).toBeNull();
  } finally {
    chain.forEach((node, i) => {
      node.style.overflow = inline[i] ?? "";
    });
  }
}

/** CSS px of page read around a disc's box, so ink that strays past the edge shows. */
const PAINT_MARGIN = 2;

export interface PaintShot {
  data: Uint8ClampedArray;
  width: number;
}

/**
 * The pixel rows of `rect` plus `PAINT_MARGIN` CSS px on every side, read from a shot of the box
 * `frame`. The box paints on the rounded pixel, so the region is anchored at `Math.round` of the
 * box's position in the frame: `Math.floor` reads one row off at a half or three quarters of a
 * pixel and goes red on good CSS. Plain numbers, so the anchor is tested in node.
 */
export function paintRegion(
  shot: PaintShot,
  frame: { left: number; top: number; width: number },
  rect: { left: number; top: number; width: number; height: number },
): Rgb[][] {
  const scale = shot.width / frame.width;
  const margin = Math.round(PAINT_MARGIN * scale);
  const left = Math.round((rect.left - frame.left) * scale) - margin;
  const top = Math.round((rect.top - frame.top) * scale) - margin;
  const width = Math.round(rect.width * scale) + 2 * margin;
  const height = Math.round(rect.height * scale) + 2 * margin;
  const rows: Rgb[][] = [];
  for (let y = top; y < top + height; y++) {
    const row: Rgb[] = [];
    for (let x = left; x < left + width; x++) {
      const at = (y * shot.width + x) * 4;
      row.push([shot.data[at] ?? 0, shot.data[at + 1] ?? 0, shot.data[at + 2] ?? 0]);
    }
    rows.push(row);
  }
  return rows;
}

/**
 * How many pixels of `a` differ from the same pixel of `b` by more than `PAINT_TOLERANCE` (the
 * summed RGB distance). It is not `INK_DISTANCE`: at 48 a faint fault in a light disc reads 0 and
 * the play passes on it. Both regions must be the same size.
 */
export function paintDifference(
  a: readonly (readonly Rgb[])[],
  b: readonly (readonly Rgb[])[],
): number {
  if (a.length !== b.length || a.some((row, y) => row.length !== b[y]?.length)) {
    throw new Error("paintDifference needs two regions of the same size");
  }
  let differing = 0;
  a.forEach((row, y) => {
    row.forEach((px, x) => {
      if (distance(px, b[y]?.[x] as Rgb) > PAINT_TOLERANCE) differing++;
    });
  });
  return differing;
}

/** The part of `n` after the point, 0 to under 1. */
const fractionOf = (n: number) => n - Math.floor(n);

/** True when `n` sits within 0.02 px of a position that is `offset` after a whole pixel. */
function sitsAt(n: number, offset: number): boolean {
  const gap = Math.abs(fractionOf(n) - offset);
  return Math.min(gap, 1 - gap) <= 0.02;
}

/**
 * Asserts each of `discs` keeps the paint it has on a whole pixel when it sits `offsets` of a
 * pixel off the grid in both axes (ORV-224 row R1). `frame` is shot at offset 0, then once per
 * offset; the discs move by layout, with `padding-block-start` and `padding-inline-start` of
 * `4 + offset` px and `padding-block-end` of `4 - offset` px, so the shot keeps its size. A
 * transform would carry the box and its clip together and show no fault, so none is used. The
 * frame must start on a whole pixel and each disc must sit at `offset` after one, so an offset that
 * did nothing is red. Every disc, plus a margin, must differ from its offset-0 region by no pixel
 * over `PAINT_TOLERANCE`. The inline padding is put back in `finally`. It reads device scale 1, the
 * Storybook project's. It runs where Vitest browser mode runs; a play guards the call with `inVitest`.
 */
export async function expectPaintHolds(
  frame: HTMLElement,
  discs: readonly HTMLElement[],
  offsets: readonly number[],
) {
  expect(discs.length, `${label(frame)} holds no disc to read`).toBeGreaterThan(0);
  const saved = {
    paddingBlockStart: frame.style.paddingBlockStart,
    paddingInlineStart: frame.style.paddingInlineStart,
    paddingBlockEnd: frame.style.paddingBlockEnd,
  };
  const read = async (offset: number) => {
    frame.style.paddingBlockStart = `${4 + offset}px`;
    frame.style.paddingInlineStart = `${4 + offset}px`;
    frame.style.paddingBlockEnd = `${4 - offset}px`;
    const box = frame.getBoundingClientRect();
    expect(
      sitsAt(box.left, 0) && sitsAt(box.top, 0),
      `${label(frame)} sits at ${box.left}, ${box.top}, not on a whole pixel`,
    ).toBe(true);
    for (const disc of discs) {
      const at = disc.getBoundingClientRect();
      expect(
        sitsAt(at.left, offset) && sitsAt(at.top, offset),
        `${label(disc)} sits at ${at.left}, ${at.top}, not ${offset} px after a whole pixel`,
      ).toBe(true);
    }
    const shot = await shoot(frame);
    return discs.map((disc) => paintRegion(shot, box, disc.getBoundingClientRect()));
  };
  try {
    const whole = await read(0);
    for (const offset of offsets) {
      const moved = await read(offset);
      moved.forEach((region, i) => {
        const differing = paintDifference(whole[i] ?? [], region);
        expect(
          differing,
          `${label(discs[i] as HTMLElement)} paints ${differing} px unlike its whole-pixel paint at an offset of ${offset} px`,
        ).toBe(0);
      });
    }
  } finally {
    Object.assign(frame.style, saved);
  }
}

/**
 * Asserts `a` and `b` paint the same, disc and margin, from one shot of `scope` (ORV-224 row R2):
 * a line a link draws through the letter in `b` and not in `a` shows as differing pixels. Each
 * region is anchored as `paintRegion` does. It runs where Vitest browser mode runs; a play guards
 * the call with `inVitest`.
 */
export async function expectSamePaint(scope: Element, a: Element, b: Element) {
  const shot = await shoot(scope);
  const frame = scope.getBoundingClientRect();
  const differing = paintDifference(
    paintRegion(shot, frame, a.getBoundingClientRect()),
    paintRegion(shot, frame, b.getBoundingClientRect()),
  );
  expect(differing, `${label(b)} paints ${differing} px unlike ${label(a)}`).toBe(0);
}

/** A part `expectCoversInk` reads: an element, or a `Range` over text that has a box and no element of its own. */
export type PaintPart = Element | Pick<Range, "getBoundingClientRect">;

/** The name of a part in a failure message: an element by its tag and classes, a range as a text range. */
export const partLabel = (part: PaintPart) =>
  "localName" in part ? label(part) : "the text range";

/**
 * Asserts nothing of `layer` shows through `parts` (ORV-250 row 36): `scope` is shot as shipped and
 * with `layer` at `opacity: 0`, and each part's region (`paintRegion`) must differ by no pixel
 * (`paintDifference`). The layer is hidden by opacity and never by `visibility`, because React Flow
 * writes `visibility: visible` on every node, so a hidden viewport would leave the nodes shown and
 * the two shots would match on the defect. The caller holds any ring still (`withRingsStill`), or the
 * shots differ by its angle. The inline value is put back in `finally`. It runs where Vitest browser
 * mode runs; a play guards the call with `inVitest`. A part may be a `Range` over text, which
 * is how a play asks whether the words of a clipped line paint (`Range.getBoundingClientRect` reads
 * the text's layout box, whatever clips it).
 */
export async function expectCoversInk(
  scope: Element,
  parts: readonly PaintPart[],
  layer: HTMLElement,
) {
  const saved = layer.style.opacity;
  try {
    const shipped = await shoot(scope);
    layer.style.opacity = "0";
    const bare = await shoot(scope);
    // The second shot must be of a layer that is really hidden, or two equal shots prove nothing.
    expect(getComputedStyle(layer).opacity, `${label(layer)} is hidden by opacity`).toBe("0");
    const frame = scope.getBoundingClientRect();
    for (const part of parts) {
      const box = part.getBoundingClientRect();
      const differing = paintDifference(
        paintRegion(shipped, frame, box),
        paintRegion(bare, frame, box),
      );
      expect(
        differing,
        `${differing} px of ${label(layer)} show through ${partLabel(part)}: the shots with and without it differ`,
      ).toBe(0);
    }
  } finally {
    layer.style.opacity = saved;
  }
}

/** The largest of the four gaps between two rects: negative when they overlap, as in `expectPillsClear`. */
const rectClearance = (a: DOMRect, b: DOMRect) =>
  Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);

/**
 * Asserts no drawn pill of `board` sits under, or within `px` of, a card, a card's title line or a
 * port dot, or of another pill (ORV-274 sign-off 2 R1; ORV-280 rows 20 and 21). The pills are the
 * edge pills (`.ds-edge__label`), the port name pills (`.ds-port__label`) and the source pills
 * (`.ds-node__source`). A pill is drawn when it has a width (a `display: none` pill has none), is
 * not `visibility: hidden`, and its rect meets the `.react-flow` rect; a hidden or scrolled-away
 * pill covers nothing. An edge pill is checked against every `.ds-node`, `.ds-node__label` and
 * `.ds-port__handle` of the board that has a width; a port or source pill sits beside its own card
 * and dot by design, so it is checked against other pills only. Every pill is checked against every
 * other drawn pill, except two of one node (`.react-flow__node`): a node's pills are its own rows
 * and do not hide each other. The clearance is the largest of the four gaps between the two rects
 * (negative when they overlap), so it holds whatever the width of the font: it reads
 * `getBoundingClientRect` only, no text width, and holds on Linux chromium. A failure names the
 * pill's text, the thing it touches and the clearance. `px` is allowed 0.5 px of rounding. It
 * returns how many pills were read.
 */
export function expectPillsClear(board: Element, px = 4) {
  const flow = board.matches(".react-flow") ? board : (board.querySelector(".react-flow") ?? board);
  const frame = flow.getBoundingClientRect();
  const meets = (r: DOMRect) =>
    r.left < frame.right && r.right > frame.left && r.top < frame.bottom && r.bottom > frame.top;
  const others = [...board.querySelectorAll(".ds-node, .ds-node__label, .ds-port__handle")].filter(
    (o) => o.getBoundingClientRect().width > 0,
  );
  const drawnIn = (selector: string) =>
    [...board.querySelectorAll<HTMLElement>(selector)].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && getComputedStyle(el).visibility !== "hidden" && meets(r);
    });
  const edgePills = drawnIn(".ds-edge__label");
  const pills = [...edgePills, ...drawnIn(".ds-port__label, .ds-node__source")];
  const ownerOf = (pill: Element) => pill.closest(".react-flow__node");
  for (const pill of edgePills) {
    const p = pill.getBoundingClientRect();
    for (const other of others) {
      const clearance = rectClearance(p, other.getBoundingClientRect());
      expect(
        clearance,
        `the pill "${pill.textContent}" is ${clearance.toFixed(1)} px from ${label(other)}, expected at least ${px}`,
      ).toBeGreaterThanOrEqual(px - 0.5);
    }
  }
  pills.forEach((pill, i) => {
    for (const other of pills.slice(i + 1)) {
      const owner = ownerOf(pill);
      if (owner !== null && owner === ownerOf(other)) continue;
      const clearance = rectClearance(pill.getBoundingClientRect(), other.getBoundingClientRect());
      expect(
        clearance,
        `the pill "${pill.textContent}" is ${clearance.toFixed(1)} px from the pill "${other.textContent}", expected at least ${px}`,
      ).toBeGreaterThanOrEqual(px - 0.5);
    }
  });
  return pills.length;
}

/**
 * Asserts nothing that matches `covers` is drawn over any of `pills` (ORV-280 row 22): at the centre
 * of a pill and 2 px inside each end of its middle line, the browser's paint order puts the pill
 * above every element that sits under `covers`. A pill has `pointer-events: none`, so
 * `elementsFromPoint` would skip it; it takes `auto` for the read and gets its own value back in
 * `finally`. That is a style change, so call it outside `waitFor`, whose observer would run it again
 * on the change. A pill with a point outside the window throws, so none is skipped silently. A
 * failure names the pill and the element drawn over it.
 */
export function expectPillsAbove(pills: readonly HTMLElement[], covers: string) {
  expect(pills.length, "no pill to read").toBeGreaterThan(0);
  for (const pill of pills) {
    const r = pill.getBoundingClientRect();
    const y = (r.top + r.bottom) / 2;
    const saved = pill.style.pointerEvents;
    pill.style.pointerEvents = "auto";
    try {
      for (const x of [(r.left + r.right) / 2, r.left + 2, r.right - 2]) {
        expect(
          x >= 0 && x < window.innerWidth && y >= 0 && y < window.innerHeight,
          `the pill "${pill.textContent}" has a point (${Math.round(x)}, ${Math.round(y)}) outside the window`,
        ).toBe(true);
        const stack = document.elementsFromPoint(x, y);
        const own = stack.findIndex((el) => pill.contains(el));
        const over = stack.findIndex((el) => el.closest(covers));
        expect(
          over === -1 || (own !== -1 && own < over),
          `the pill "${pill.textContent}" is under ${over === -1 ? "nothing" : label(stack[over] as Element)} at (${Math.round(x)}, ${Math.round(y)})`,
        ).toBe(true);
      }
    } finally {
      pill.style.pointerEvents = saved;
    }
  }
}

/**
 * Asserts the drawn port name pills of one board node keep their distance (ORV-282, design row D4):
 * every pill of `node` (a `.react-flow__node`) is at least `px` world px from the cards (`.ds-node`),
 * title lines (`.ds-node__label`) and port dots (`.ds-port__handle`) of the board's other nodes, and
 * at least `between` world px from every other drawn pill of `node`. A pill is drawn when it has a
 * width, is not `visibility: hidden` and its rect meets the `.react-flow` rect; a hidden pill covers
 * nothing. The rects are screen pixels, so each bound is scaled by the zoom of
 * `.react-flow__viewport` (1 with no viewport) and takes 0.5 px of rounding. `between` is 7.5 because
 * a present card puts its side ports 40 world px apart and a pill is 32.1 tall (7.9 between them).
 * It reads `getBoundingClientRect` only, no text width. A failure names the pill, the thing it is
 * near and the clearance. It returns how many pills of `node` were read.
 */
export function expectPortPillsClear(node: Element, px = 8, between = 7.5) {
  const flow = node.closest(".react-flow") ?? node;
  const board = flow.getBoundingClientRect();
  const matrix = new DOMMatrix(
    getComputedStyle(flow.querySelector(".react-flow__viewport") ?? flow).transform,
  );
  const zoom = matrix.a;
  const meets = (r: DOMRect) =>
    r.left < board.right && r.right > board.left && r.top < board.bottom && r.bottom > board.top;
  const drawn = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && getComputedStyle(el).visibility !== "hidden" && meets(r);
  };
  const pills = [...node.querySelectorAll<HTMLElement>(".ds-port__label")].filter(drawn);
  const others = [...flow.querySelectorAll(".react-flow__node")]
    .filter((n) => n !== node)
    .flatMap((n) => [...n.querySelectorAll(".ds-node, .ds-node__label, .ds-port__handle")])
    .filter((o) => o.getBoundingClientRect().width > 0);
  for (const pill of pills) {
    const p = pill.getBoundingClientRect();
    for (const other of others) {
      const clearance = rectClearance(p, other.getBoundingClientRect());
      expect(
        clearance,
        `the port pill "${pill.textContent}" is ${(clearance / zoom).toFixed(1)} world px from ${label(other)}, expected at least ${px}`,
      ).toBeGreaterThanOrEqual(px * zoom - 0.5);
    }
    for (const neighbour of pills.filter((q) => q !== pill)) {
      const clearance = rectClearance(p, neighbour.getBoundingClientRect());
      expect(
        clearance,
        `the port pill "${pill.textContent}" is ${(clearance / zoom).toFixed(1)} world px from the pill "${neighbour.textContent}", expected at least ${between}`,
      ).toBeGreaterThanOrEqual(between * zoom - 0.5);
    }
  }
  return pills.length;
}

/**
 * Asserts the chrome a board draws in its own corners keeps clear of the nodes (ORV-290 row 10): each
 * element of `chrome` (by default the corner badge `.ds-board__mode` and every status pill
 * `[role=status]`) that holds text lies at least `px` screen px from every card (`.ds-node`) and
 * port dot (`.ds-port__handle`) of `board` that has a width. The clearance is the largest of the four
 * gaps between the two rects, negative when they overlap, so it reads `getBoundingClientRect` only
 * and holds on Linux chromium. An empty status line has no pill and is skipped. A failure names the
 * chrome, the thing it meets and the clearance. It returns how many chrome elements were read, so a
 * board with no badge cannot pass.
 */
export function expectBoardChromeClear(
  board: Element,
  px = 0,
  chrome = ".ds-board__mode, [role=status]",
) {
  const read = [...board.querySelectorAll<HTMLElement>(chrome)].filter(
    (el) => (el.textContent ?? "").trim() !== "" && el.getBoundingClientRect().width > 0,
  );
  const others = [...board.querySelectorAll(".ds-node, .ds-port__handle")].filter(
    (o) => o.getBoundingClientRect().width > 0,
  );
  for (const el of read) {
    for (const other of others) {
      const clearance = rectClearance(el.getBoundingClientRect(), other.getBoundingClientRect());
      expect(
        clearance,
        `"${el.textContent}" is ${clearance.toFixed(1)} px from ${label(other)}, expected at least ${px}`,
      ).toBeGreaterThanOrEqual(px);
    }
  }
  return read.length;
}

/** The distance, in px, from a point to the nearest point of a rect: 0 inside or on its edge. */
export function pointRectDistance(
  point: { x: number; y: number },
  rect: { left: number; right: number; top: number; bottom: number },
): number {
  return Math.hypot(
    Math.max(rect.left - point.x, 0, point.x - rect.right),
    Math.max(rect.top - point.y, 0, point.y - rect.bottom),
  );
}

/**
 * Asserts every edge of every React Flow board in `scope` ends on a port (ORV-309 F3, L-0018): each
 * `.ds-edge__path`, its start and its end taken with `getPointAtLength` and carried to the
 * screen through `getScreenCTM`, lies within `px` screen px of the box of a handle of its own board.
 * An edge is drawn to the outer edge of its handle, so the box and not the centre is the target. The
 * boxes are `getBoundingClientRect`, so a handle under an ancestor scale or turn is read where the
 * person sees it. Boards nested in a board (a live frame's screen, a node's face) are read on their
 * own handles. `count` is how many edges the scope holds, so a board that lost its edges, or none at
 * all, cannot pass. `name` says which surface a failure belongs to.
 */
export function expectEdgesOnPorts(scope: Element, name: string, count: number, px = 2) {
  const boards = [
    ...(scope.matches(".react-flow") ? [scope] : []),
    ...scope.querySelectorAll(".react-flow"),
  ];
  expect(boards.length, `${name} holds a board`).toBeGreaterThan(0);
  let checked = 0;
  for (const board of boards) {
    const own = (el: Element) => el.closest(".react-flow") === board;
    const boxes = [...board.querySelectorAll(".react-flow__handle")]
      .filter(own)
      .map((handle) => handle.getBoundingClientRect());
    for (const path of [...board.querySelectorAll<SVGPathElement>("path.ds-edge__path")].filter(
      own,
    )) {
      const edge = path.closest(".react-flow__edge")?.getAttribute("data-id") ?? "an edge";
      const toScreen = path.getScreenCTM();
      expect(toScreen, `${name} edge ${edge} has a screen matrix`).not.toBeNull();
      const length = path.getTotalLength();
      for (const [end, at] of [
        ["start", 0],
        ["end", length],
      ] as const) {
        const local = path.getPointAtLength(at);
        const point = new DOMPoint(local.x, local.y).matrixTransform(toScreen as DOMMatrix);
        const gap = Math.min(...boxes.map((box) => pointRectDistance(point, box)));
        expect(
          gap,
          `${name} edge ${edge} ${end} is ${gap.toFixed(1)} px from its nearest port dot, expected at most ${px}`,
        ).toBeLessThanOrEqual(px);
      }
      checked++;
    }
  }
  expect(checked, `${name} edges checked`).toBe(count);
}

/** The WCAG contrast ratio of two opaque colours, unrounded (`contrastRatio` rounds to one decimal, which hides 2.96 as 3.0). */
export function exactContrast(a: Rgb | Rgba, b: Rgb | Rgba): number {
  const luminanceOf = ([r, g, bl]: Rgb | Rgba) => {
    const lin = (v: number) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(bl);
  };
  const [x, y] = [luminanceOf(a), luminanceOf(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const rgbText = ([r, g, b]: Rgba) => `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;

export interface DisabledLook {
  /** The disabled control's own fill and the fill of its enabled neighbour; both absent when it draws none. */
  fill?: Rgba;
  restFill?: Rgba;
  /** The colour the disabled label, glyph, dot or thumb is drawn in, and the one `text.disabled` resolves to. */
  ink: Rgba;
  disabledInk: Rgba;
  /** The ink of the enabled twin, read from the same property; the disabled ink must differ from it. */
  restInk?: Rgba;
  /** What the ink sits on: the control's own fill, or the page or track behind it. */
  ground: Rgba;
}

/**
 * `uil-disabled-1` (ORV-322 design R1-A.4), as a list of what is wrong: a disabled control keeps its
 * rest fill (never a louder step), draws its label in `text.disabled`, never in the enabled control's
 * ink (when `restInk` is given), and that label holds 3.0 on its ground. An empty list is the look. Pure, so the judgement is tested in node.
 */
export function disabledLookFindings(look: DisabledLook): string[] {
  const found: string[] = [];
  if (look.fill && look.restFill && !colorsMatch(look.fill, look.restFill))
    found.push(
      `the disabled fill ${rgbText(look.fill)} is not the rest fill ${rgbText(look.restFill)}`,
    );
  if (!colorsMatch(look.ink, look.disabledInk))
    found.push(
      `the label ${rgbText(look.ink)} is not the disabled label ${rgbText(look.disabledInk)}`,
    );
  if (look.restInk && colorsMatch(look.ink, look.restInk))
    found.push(`the label ${rgbText(look.ink)} is the enabled control's ink, not a quieter one`);
  if (look.ground[3] < 1) {
    found.push("the ground is not opaque");
  } else {
    const ratio = exactContrast(look.ink, look.ground);
    if (ratio < 3) found.push(`the label is ${ratio.toFixed(4)} to 1 on its ground, needs 3`);
  }
  return found;
}

/**
 * Plays `uil-disabled-1` on one disabled control in a Matrix cell, from computed styles. `rest` is the
 * enabled control whose fill the disabled one keeps (an element, or a token name when the rest form
 * has no fill of its own, such as an off switch's hairline track). `ink` is the element drawn in the
 * disabled label colour (default the control) and `inkProperty` the property that carries it. The
 * ground the label sits on is `ground` (an element) or the control's own fill. `restInk` is the
 * enabled twin's ink element, read from the same property as `ink`: the disabled ink must not match it.
 * Every fill is read through `groundOf`, so an enabled twin with a rim (`uil-rim-1`) gives its ground,
 * not the transparent `background-color` its two gradient layers leave.
 */
export function expectDisabledQuieter(
  cell: Element,
  disabled: Element,
  options: {
    rest?: Element | `--${string}`;
    ink?: Element;
    inkProperty?: "color" | "backgroundColor";
    ground?: Element;
    /** The enabled twin's ink element: the disabled one must not read in the same colour (finding F2). */
    restInk?: Element;
  } = {},
) {
  const fill = groundOf(disabled);
  const restFill =
    options.rest === undefined
      ? undefined
      : typeof options.rest === "string"
        ? parseCssColor(resolvedColor(cell, options.rest))
        : groundOf(options.rest);
  const inkProperty = options.inkProperty ?? "color";
  const findings = disabledLookFindings({
    ...(restFill ? { fill, restFill } : {}),
    ink: parseCssColor(getComputedStyle(options.ink ?? disabled)[inkProperty]),
    ...(options.restInk
      ? { restInk: parseCssColor(getComputedStyle(options.restInk)[inkProperty]) }
      : {}),
    disabledInk: parseCssColor(resolvedColor(cell, "--ds-text-disabled")),
    ground: groundOf(options.ground ?? disabled),
  });
  expect(
    findings,
    `${label(disabled)} in ${cell.getAttribute("aria-label") ?? "its cell"}`,
  ).toEqual([]);
}

/**
 * A row tile read from the browser (`uil-row-1`, spec row 23): its ground is the colour
 * `groundToken` resolves to at the host, it draws a rim (never a line: its bottom border is
 * transparent) and its radius is the tile radius, `--cmp-row-radius`. Every expected value is read
 * from the token. A host with `data-current` draws no rim, so it is read with `expectGround` alone.
 */
export function expectRowTile(el: Element, groundToken: `--${string}`) {
  const name = label(el);
  expectGround(el, groundToken);
  expect(rimOf(el), `${name} draws the container rim`).not.toBeNull();
  const style = getComputedStyle(el);
  const bottom = parseCssColor(style.borderBottomColor);
  expect(bottom[3], `${name} draws no bottom line: its border is transparent`).toBe(0);
  expect(parseFloat(style.borderTopLeftRadius), `${name} takes the tile radius`).toBeCloseTo(
    lengthToken(el, "--cmp-row-radius"),
    1,
  );
}

/** What the emphasis rule needs to know of one view (`uil-emphasis-1`), as plain numbers. */
export interface EmphasisView {
  /** A name for the finding: the Matrix cell's label, or "the story". */
  name: string;
  emphasis: number;
  inverse: number;
}

/**
 * The counting half of `emphasisFindings`: a view holds at most one emphasis card and at most one
 * inverse card. Pure, so it is tested in node.
 */
export function emphasisCountFindings(views: readonly EmphasisView[]): string[] {
  return views.flatMap((view) => [
    ...(view.emphasis > 1 ? [`${view.name} holds ${view.emphasis} emphasis cards, at most 1`] : []),
    ...(view.inverse > 1 ? [`${view.name} holds ${view.inverse} inverse cards, at most 1`] : []),
  ]);
}

/** One element inside an emphasis card, as plain values. */
export interface PlaneChild {
  tag: string;
  /** The `tabindex` attribute, or `null` when it has none. */
  tabindex: string | null;
  /** The computed `color`. */
  color: string;
}

/**
 * The content half of `emphasisFindings`: an emphasis card holds text only. A control or a link, a
 * tab stop other than `-1` and a colour other than the plane's own (a coloured Badge, a
 * `text-text-secondary` utility, a link) are each a finding. Pure, so it is tested in node.
 */
export function planeContentFindings(
  planeColor: string,
  children: readonly PlaneChild[],
): string[] {
  const controls = new Set(["a", "button", "input", "select", "textarea"]);
  return children.flatMap((child) => [
    ...(controls.has(child.tag) ? [`<${child.tag}> sits inside an emphasis card`] : []),
    ...(child.tabindex !== null && child.tabindex !== "-1"
      ? [`<${child.tag} tabindex="${child.tabindex}"> is a tab stop inside an emphasis card`]
      : []),
    ...(child.color !== planeColor
      ? [`<${child.tag}> reads ${child.color} inside an emphasis card whose ink is ${planeColor}`]
      : []),
  ]);
}

/**
 * The attribute that makes an element a view of its own for `emphasisFindings`: a page embedded in
 * another (the live pages in the prototype canvas) is a view with its own one emphasis card and one
 * inverse card, and its cards no longer count toward the page around it. Its value names the view in
 * a finding. A Matrix cell is a view by `data-matrix-cell` and needs no other attribute.
 */
export const EMPHASIS_VIEW = "data-emphasis-view";

/**
 * Reads `uil-emphasis-1` from a rendered `root` (spec row 26): per view (each `[data-matrix-cell]`
 * when the root holds a Matrix, else the root itself, and every `[data-emphasis-view]` inside it) at
 * most one emphasis and one inverse card, and inside an emphasis card text only, in the card's own
 * ink. A card belongs to the nearest view around it, so a view inside another is read on its own.
 * Returns the findings, `[]` when none.
 */
export function emphasisFindings(root: Element, rootName = "the view"): string[] {
  const boundary = `[data-matrix-cell], [${EMPHASIS_VIEW}]`;
  const cells = Array.from(root.querySelectorAll("[data-matrix-cell]"));
  const embedded = Array.from(root.querySelectorAll(`[${EMPHASIS_VIEW}]`));
  const scopes = [
    ...(cells.length > 0 ? cells : [root]),
    ...embedded.filter((v) => !cells.includes(v)),
  ];
  const views: EmphasisView[] = [];
  const planes: string[] = [];
  for (const scope of scopes) {
    const name =
      scope === root
        ? rootName
        : (scope.getAttribute("aria-label") ??
          (scope.getAttribute(EMPHASIS_VIEW) ||
            (scope.getAttribute("data-matrix-cell") ?? "a cell")));
    // The root's own cards are the ones no view around them claims.
    const owner = scope === root && !scope.matches(boundary) ? null : scope;
    const own = (variant: string) =>
      Array.from(scope.querySelectorAll(`.ds-card[data-variant="${variant}"]`)).filter(
        (card) => card.parentElement?.closest(boundary) === owner,
      );
    const emphasis = own("emphasis");
    views.push({ name, emphasis: emphasis.length, inverse: own("inverse").length });
    for (const card of emphasis) {
      const planeColor = getComputedStyle(card).color;
      const children: PlaneChild[] = Array.from(card.querySelectorAll("*")).map((child) => ({
        tag: child.localName,
        tabindex: child.getAttribute("tabindex"),
        color: getComputedStyle(child).color,
      }));
      planes.push(...planeContentFindings(planeColor, children).map((f) => `${name}: ${f}`));
    }
  }
  return [...emphasisCountFindings(views), ...planes];
}

/**
 * `emphasisFindings` over every layer a story shows (spec rows 26 and 28): the canvas, and each open
 * `[role="dialog"]` in the document that the canvas does not already hold. A Dialog portals to
 * `document.body`, so a view that renders only inside the viewer (the positioning view) is read
 * here and nowhere else. A dialog nested in another dialog is read with its parent.
 */
export function emphasisFindingsInDocument(canvas: Element): string[] {
  const dialogs = Array.from(canvas.ownerDocument.body.querySelectorAll('[role="dialog"]')).filter(
    (dialog) =>
      !canvas.contains(dialog) && dialog.parentElement?.closest('[role="dialog"]') == null,
  );
  return [
    ...emphasisFindings(canvas),
    ...dialogs.flatMap((dialog) => emphasisFindings(dialog, "the open dialog")),
  ];
}

/**
 * The backdrop reaches the window's foot (design R3-I.3, spec row 29): on a page shell the `.ds-backdrop`
 * grows to the rest of the shell, so its bottom edge is the window's, never a hard edge above plain
 * canvas, and the page holds no scroll the backdrop does not own. A page taller than the window
 * keeps its content height and the document ends with it.
 */
export function expectBackdropReachesFoot(scope: Element) {
  const backdrop = scope.querySelector(".ds-backdrop");
  if (!backdrop) throw new Error("expectBackdropReachesFoot needs a .ds-backdrop in the scope");
  const bottom = backdrop.getBoundingClientRect().bottom;
  const foot = window.innerHeight;
  expect(bottom, `the backdrop ends at ${bottom} of ${foot}`).toBeGreaterThanOrEqual(foot - 0.5);
  const scroll = document.documentElement.scrollHeight;
  expect(
    scroll,
    `the document is ${scroll} high, the backdrop ends at ${bottom}`,
  ).toBeLessThanOrEqual(Math.max(foot, bottom) + 0.5);
}

/**
 * A Backdrop that is not on a page shell keeps its content height (design R3-I.3): its bottom is
 * its last child's bottom plus the Backdrop's own block padding.
 */
export function expectBackdropKeepsContentHeight(backdrop: Element) {
  const last = backdrop.lastElementChild;
  if (!last) throw new Error("expectBackdropKeepsContentHeight needs a child in the backdrop");
  const pad = parseFloat(getComputedStyle(backdrop).paddingBottom);
  const gap = backdrop.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom;
  expect(
    Math.abs(gap - pad),
    `the backdrop ends ${gap} under its content, padding ${pad}`,
  ).toBeLessThanOrEqual(0.5);
}

/**
 * A stretched Panel packs its lines at its head (design R3-I.2, spec row 29): for the Panels of one
 * grid row (the same top) the second child, the value under the label, sits the same distance from
 * its Panel's top, so the shorter Panel's extra height stays empty at its foot. Throws when the
 * scope holds no row of two Panels, so the check cannot pass on a layout that has none.
 */
export function expectPanelLinesAtHead(scope: Element) {
  const rows = new Map<number, HTMLElement[]>();
  for (const panel of scope.querySelectorAll<HTMLElement>(".ds-panel")) {
    const top = Math.round(panel.getBoundingClientRect().top);
    rows.set(top, [...(rows.get(top) ?? []), panel]);
  }
  const pairs = [...rows.values()].filter((row) => row.length > 1);
  if (pairs.length === 0) throw new Error("expectPanelLinesAtHead needs a row of two Panels");
  for (const row of pairs) {
    const offsets = row.map((panel) => {
      const second = panel.children[1];
      if (!second) throw new Error("expectPanelLinesAtHead needs a second child in each Panel");
      return second.getBoundingClientRect().top - panel.getBoundingClientRect().top;
    });
    for (const offset of offsets) {
      expect(
        Math.abs(offset - (offsets[0] as number)),
        `the second lines sit ${offsets.join(" and ")} under their Panels' tops`,
      ).toBeLessThanOrEqual(0.5);
    }
  }
}

/** The text of an element with each run of white space read as one space. */
const textOf = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ");

/**
 * The parts of a block that `Phrases` breaks between (design A20), read from the same render and
 * compared with each other, never with a number measured on one machine (`lh` is the block's own
 * computed `line-height`): the text is the child spans' texts joined with single spaces; no part
 * wraps inside itself, so no word is cut; no part ends in a bare number unless it is a ratio, so no
 * count leaves its unit; and no line ends on a lone short Thai word.
 */
export function expectPhraseLines(block: HTMLElement) {
  const spans = [...block.children] as HTMLElement[];
  const parts = spans.map(textOf);
  const lh = parseFloat(getComputedStyle(block).lineHeight);
  const name = textOf(block);
  expect(Number.isFinite(lh), `${name}: a computed line height`).toBe(true);
  expect(spans.length, `${name}: the block holds parts`).toBeGreaterThan(0);
  expect(name, "the text is the parts joined with single spaces").toBe(parts.join(" "));
  for (const span of spans) {
    expect(
      span.getBoundingClientRect().height,
      `${textOf(span)}: no part wraps inside itself`,
    ).toBeLessThan(1.5 * lh);
  }
  const bare = /^\d[\d.,]*$/;
  for (const part of parts) {
    const tokens = part.split(" ");
    const last = tokens[tokens.length - 1] as string;
    const ratio = tokens.length === 3 && bare.test(tokens[0] as string) && bare.test(last);
    expect(bare.test(last) && !ratio, `${part}: a count stays with its unit`).toBe(false);
  }
  const lines: HTMLElement[][] = [];
  let top = Number.NEGATIVE_INFINITY;
  for (const span of spans) {
    const spanTop = span.getBoundingClientRect().top;
    if (spanTop - top > lh / 2) {
      lines.push([]);
      top = spanTop;
    }
    (lines[lines.length - 1] as HTMLElement[]).push(span);
  }
  for (const line of lines) {
    const last = textOf(line[line.length - 1] as HTMLElement);
    expect(/^\p{Script=Thai}{1,4}$/u.test(last), `${last}: no line ends on a lone short word`).toBe(
      false,
    );
  }
}

/** The layers of a computed `box-shadow`, split at the commas outside a colour's parentheses. */
const shadowLayers = (value: string) => value.split(/,(?![^(]*\))/).map((layer) => layer.trim());

/**
 * What is wrong with a focused viewer's computed `box-shadow` (design R3-I.5): exactly one inset
 * layer, the 3 px halo inside the border; and below a 480 window nothing else, so the shadow is that
 * one layer and no elevation lies under it.
 */
export function viewerHaloFindings(boxShadow: string, narrow: boolean): string[] {
  const layers = shadowLayers(boxShadow);
  const inset = layers.filter((layer) => layer.includes("inset"));
  const findings: string[] = [];
  if (inset.length !== 1) findings.push(`${inset.length} inset layers, not one`);
  else if (!/\b0px 0px 0px 3px\b/.test(inset[0] ?? "")) findings.push(`the halo is not 3 px`);
  if (narrow && layers.length !== 1) findings.push(`${layers.length} layers, not the halo alone`);
  return findings;
}

/**
 * The viewer shows its scroll region's focus on its own border (design R3-I.5, spec row 29): the
 * region holds focus by keyboard, the viewer's border is `focus.ring` on all four sides with an
 * inset 3 px halo in its shadow, the region draws no shadow of its own, and the first Panel starts
 * at least 16 px inside the viewer's edge, so nothing of the view covers the mark. Below 480 the
 * halo is the viewer's whole shadow.
 */
export function expectViewerFocusOnEdge(viewer: HTMLElement) {
  const region = viewer.querySelector<HTMLElement>(".ds-scroll__viewport");
  if (!region) throw new Error("expectViewerFocusOnEdge needs the viewer's scroll region");
  expect(document.activeElement, "the region holds focus").toBe(region);
  expect(region.matches(":focus-visible"), "the region shows focus").toBe(true);
  const ring = resolvedColor(viewer, "--ds-focus-ring");
  const style = getComputedStyle(viewer);
  for (const side of ["Top", "Right", "Bottom", "Left"] as const) {
    expect(style[`border${side}Color`], `the viewer's ${side} border is the ring`).toBe(ring);
  }
  const narrow = window.matchMedia("(max-width: 479.98px)").matches;
  expect(viewerHaloFindings(style.boxShadow, narrow), "the viewer's shadow").toEqual([]);
  expect(getComputedStyle(region).boxShadow, "the region draws no halo").toBe("none");
  const panel = region.querySelector(".ds-panel");
  if (panel) {
    const edge = viewer.getBoundingClientRect();
    const box = panel.getBoundingClientRect();
    expect(
      box.left - edge.left,
      "the first Panel is clear of the left edge",
    ).toBeGreaterThanOrEqual(16);
    expect(
      edge.right - box.right,
      "the first Panel is clear of the right edge",
    ).toBeGreaterThanOrEqual(16);
  }
}

/**
 * Moves focus to `region` with the Tab key: at least one press (so the browser takes the focus for
 * a keyboard focus and `:focus-visible` matches), at most `presses`, stopping once the region holds
 * focus. A region that already holds focus is left and reached again.
 */
export async function tabToRegion(region: HTMLElement, presses = 20) {
  for (let i = 0; i < presses; i++) {
    await userEvent.tab();
    if (document.activeElement === region) break;
  }
  expect(document.activeElement, `Tab reaches ${label(region)} within ${presses} presses`).toBe(
    region,
  );
}

/** The lines `expectScrollMarkClear` reads: a glyph box or a painted box and where it starts. */
interface MarkedBox {
  what: string;
  kind: "text" | "surface";
  rect: DOMRect;
}

/** True when a computed colour paints: it is not fully transparent. */
const paints = (colour: string) => parseCssColor(colour)[3] > 0;

/** The visible glyph boxes (Range client rects) of the text under `region`. */
function glyphBoxes(region: HTMLElement): MarkedBox[] {
  const found: MarkedBox[] = [];
  const walker = document.createTreeWalker(region, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent?.trim() ?? "";
    const holder = node.parentElement;
    if (!text || !holder) continue;
    if (getComputedStyle(holder).visibility === "hidden") continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      // A visually hidden label is 1 px wide or high; a glyph is more.
      if (rect.width <= 1 || rect.height <= 1) continue;
      found.push({ what: `"${text.slice(0, 24)}"`, kind: "text", rect });
    }
  }
  return found;
}

/** The painted boxes under `region`: a fill, an image, a visible border or a shadow. */
function paintedBoxes(region: HTMLElement): MarkedBox[] {
  const found: MarkedBox[] = [];
  for (const el of region.querySelectorAll<HTMLElement>("*")) {
    const style = getComputedStyle(el);
    if (style.visibility === "hidden" || style.display === "none") continue;
    const border = (["Top", "Right", "Bottom", "Left"] as const).some(
      (side) =>
        parseFloat(style[`border${side}Width`]) > 0 &&
        style[`border${side}Style`] !== "none" &&
        paints(style[`border${side}Color`]),
    );
    const painted =
      paints(style.backgroundColor) ||
      style.backgroundImage !== "none" ||
      style.boxShadow !== "none" ||
      border;
    const rect = el.getBoundingClientRect();
    if (painted && rect.width > 1 && rect.height > 1) {
      found.push({ what: label(el), kind: "surface", rect });
    }
  }
  return found;
}

/**
 * The focus mark of a plain scroll region is clear (ORV-336 rule R1, ORV-329 P9). The region holds
 * focus by keyboard. Inside a `[data-stage]`, where the page fills the region edge to edge, the
 * mark is the outside form: the region draws no outline and no shadow, and its `.ds-scroll` root
 * draws the 1 px `focus.ring` line at offset 0 with the 4 px halo, in room that no clipping
 * ancestor takes (at least 5 px inside each). Elsewhere it is the inside form: the line at offset
 * -1 px with the 4 px inset halo, and the content is clear of both, which is `text` px for every
 * glyph box and `surface` px for every painted box from the region's start edge, and, while the
 * region rests at `scrollTop` 0, `textTop` px for every glyph box and `surface` px for every
 * painted box from its top edge, within 0.5 px. A glyph box (a Range rect) is the font's content
 * area, which starts about a pixel above the ink of a row, so the top bound for text is one less
 * than the start bound: the Scroll area rows (`py-2`) read 11.0. Bounds only; no count of lines.
 */
export function expectScrollMarkClear(
  region: HTMLElement,
  {
    text = 12,
    textTop = text - 1,
    surface = 4,
  }: { text?: number; textTop?: number; surface?: number } = {},
) {
  expect(document.activeElement, `${label(region)} holds focus`).toBe(region);
  expect(region.matches(":focus-visible"), `${label(region)} shows focus`).toBe(true);
  const ring = resolvedColor(region, "--ds-focus-ring");
  const style = getComputedStyle(region);
  if (region.closest("[data-stage]")) {
    expect(style.outlineStyle, "the page region draws no line of its own").toBe("none");
    expect(style.boxShadow, "the page region draws no halo of its own").toBe("none");
    const root = region.closest<HTMLElement>(".ds-scroll");
    if (!root) throw new Error("expectScrollMarkClear needs the region's .ds-scroll root");
    const rootStyle = getComputedStyle(root);
    expect(rootStyle.outlineStyle, "the root draws a solid line").toBe("solid");
    expect(rootStyle.outlineWidth, "the line is 1 px").toBe("1px");
    expect(rootStyle.outlineColor, "the line is focus.ring").toBe(ring);
    expect(rootStyle.outlineOffset, "the line lies on the root's edge").toBe("0px");
    expect(rootStyle.boxShadow, "the halo is 4 px").toMatch(/ 0px 0px 0px 4px$/);
    expect(rootStyle.boxShadow, "the halo lies outside").not.toContain("inset");
    const box = root.getBoundingClientRect();
    for (let up = root.parentElement; up && up !== document.body; up = up.parentElement) {
      if (!clips(getComputedStyle(up))) continue;
      const clip = up.getBoundingClientRect();
      const room = Math.min(
        box.left - clip.left,
        box.top - clip.top,
        clip.right - box.right,
        clip.bottom - box.bottom,
      );
      expect(
        room,
        `${label(up)} leaves room for the mark on all four sides`,
      ).toBeGreaterThanOrEqual(5);
    }
    return;
  }
  expect(style.outlineStyle, "the region's line is solid").toBe("solid");
  expect(style.outlineWidth, "the line is 1 px").toBe("1px");
  expect(style.outlineColor, "the line is focus.ring").toBe(ring);
  expect(style.outlineOffset, "the line lies inside the edge").toBe("-1px");
  expect(style.boxShadow, "the halo is 4 px").toMatch(/inset/);
  expect(style.boxShadow, "the halo is 4 px").toContain("4px");
  const edge = region.getBoundingClientRect();
  const atTop = region.scrollTop === 0;
  for (const part of [...glyphBoxes(region), ...paintedBoxes(region)]) {
    const bound = part.kind === "text" ? text : surface;
    // A box above or below the window is scrolled away; its start edge is still read.
    const start = part.rect.left - edge.left;
    expect(
      start,
      `${part.what} starts ${start.toFixed(1)} px from the region's start edge, needs ${bound}`,
    ).toBeGreaterThanOrEqual(bound - 0.5);
    if (atTop && part.rect.bottom > edge.top && part.rect.top < edge.bottom) {
      const top = part.rect.top - edge.top;
      const topBound = part.kind === "text" ? textTop : surface;
      expect(
        top,
        `${part.what} starts ${top.toFixed(1)} px from the region's top edge, needs ${topBound}`,
      ).toBeGreaterThanOrEqual(topBound - 0.5);
    }
  }
}
