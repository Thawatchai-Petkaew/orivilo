import { expect } from "storybook/test";
import { atWindow } from "../testing/window";
import { exactContrast, parseCssColor, type Rgb } from "../testing/visual-asserts";
import { held } from "./brand-book-text";

/**
 * The audit of a drawn page of the Brand Book (ORV-361 design sections 2, 9 and 15), read from the
 * screen: every text is at least 14 units (13 px on a phone), stays on its page and in its field,
 * stands on no other text, and reads at 4.5 to 1 or more on the lightest and on the darkest pixel
 * under it. The pixels come from one screenshot of the page with its letters made clear.
 */

export type Form = "sheet" | "phone";

/** Shown whether they read or not: the pair itself on page 29, the large proof of rule 3. */
const SPECIMENS = "[data-book-sample]";
/** The fields of a page: a text that starts in one ends in it. */
const FIELDS =
  ".panel, .col, .cell, .third, .pair, .quarter, .fld, .step, .claim, .scene, .band, .bar > span";

type Run = {
  el: Element;
  text: string;
  rects: DOMRect[];
  colour: string;
  size: number;
  /** The line height in px, so a letter's box is no taller than its line where lines meet. */
  line: number;
};

function runsOf(page: Element): Run[] {
  const found = new Map<Element, Run>();
  const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const el = node.parentElement;
    const text = node.textContent?.replaceAll("\u200B", "").trim() ?? "";
    if (el === null || text === "" || el.closest(".sr, .defs, style") !== null) continue;
    const list = el.closest(".colour-list");
    if (list !== null && getComputedStyle(list).position === "absolute") continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    let rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
    // A clamped or a clipped line hides what runs past its box, and the name of page 5 is one line
    // drawn three times, each shown inside its own field.
    const clip =
      el.closest(".run") !== null
        ? el.closest(".panel")
        : el.closest(".cut, .one, .whose bdi, .hs bdi");
    if (clip !== null) {
      const box = clip.getBoundingClientRect();
      rects = rects.flatMap((r) => {
        const left = Math.max(r.left, box.left);
        const right = Math.min(r.right, box.right);
        if (right - left < 2 || r.top + r.height / 2 > box.bottom) return [];
        return [new DOMRect(left, r.top, right - left, r.height)];
      });
    }
    if (rects.length === 0) continue;
    const style = getComputedStyle(el);
    const svg = el instanceof SVGElement;
    const scale = svg ? ((el as unknown as SVGGraphicsElement).getScreenCTM()?.a ?? 1) : 1;
    const held = found.get(el);
    if (held) {
      held.rects.push(...rects);
      held.text += text;
    } else {
      found.set(el, {
        el,
        text,
        rects,
        colour: svg ? style.fill : style.color,
        size: parseFloat(style.fontSize) * scale,
        line: svg ? Infinity : parseFloat(style.lineHeight) || Infinity,
      });
    }
  }
  return [...found.values()];
}

const CLEAR = `
  [data-book-audit-now], [data-book-audit-now] * {
    -webkit-text-fill-color: transparent !important;
    text-decoration-color: transparent !important;
  }
  [data-book-audit-now] svg text { fill: transparent !important; }
`;

async function pixelsOf(page: Element): Promise<ImageData> {
  const { page: browser } = await import("vitest/browser");
  const style = document.createElement("style");
  style.textContent = CLEAR;
  document.head.append(style);
  page.setAttribute("data-book-audit-now", "");
  try {
    const png = await browser.screenshot({ element: page, save: false });
    const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = held(canvas.getContext("2d", { willReadFrequently: true }));
    context.drawImage(bitmap, 0, 0);
    return context.getImageData(0, 0, bitmap.width, bitmap.height);
  } finally {
    page.removeAttribute("data-book-audit-now");
    style.remove();
  }
}

const overlaps = (a: DOMRect, b: DOMRect) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
  // A line box of large Thai reaches into the room of the line beside it.
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.height, b.height) * 0.3;

const trimmed = (r: DOMRect, line: number) =>
  r.height <= line ? r : new DOMRect(r.left, r.top + (r.height - line) / 2, r.width, line);

/** The lowest ratio of a colour on any pixel under the rects, the rim of each left out. */
function lowest(image: ImageData, frame: DOMRect, rects: DOMRect[], colour: Rgb): number {
  const scale = image.width / frame.width;
  let low = Infinity;
  for (const r of rects) {
    const x0 = Math.max(0, Math.ceil((r.left - frame.left + 1) * scale));
    const x1 = Math.min(image.width, Math.floor((r.right - frame.left - 1) * scale));
    const y0 = Math.max(0, Math.ceil((r.top - frame.top + r.height * 0.15) * scale));
    const y1 = Math.min(image.height, Math.floor((r.bottom - frame.top - r.height * 0.15) * scale));
    for (let y = y0; y < y1; y += 2) {
      for (let x = x0; x < x1; x += 2) {
        const at = (y * image.width + x) * 4;
        const under: Rgb = [
          held(image.data[at]),
          held(image.data[at + 1]),
          held(image.data[at + 2]),
        ];
        low = Math.min(low, exactContrast(colour, under));
      }
    }
  }
  return low;
}

export async function findingsOf(page: Element, form: Form): Promise<string[]> {
  const out: string[] = [];
  const id = page.getAttribute("data-book-page");
  const say = (what: string) => out.push(`${id}: ${what}`);
  page.scrollIntoView({ block: "start" });
  const image = await pixelsOf(page);
  const frame = page.getBoundingClientRect();
  const unit = frame.width / 1280;
  const runs = runsOf(page);
  for (const run of runs) {
    const shown = `"${run.text.slice(0, 28)}"`;
    const floor = form === "sheet" ? 14 * unit : 13;
    if (run.size < floor - 0.05) say(`${shown} is set at ${run.size.toFixed(1)}, under ${floor}`);
    const field =
      run.el.closest(".run") === null ? run.el.closest(FIELDS)?.getBoundingClientRect() : undefined;
    for (const r of run.rects.map((held) => trimmed(held, run.line))) {
      if (r.left < frame.left - 1 || r.right > frame.right + 1) say(`${shown} leaves it sideways`);
      if (r.top < frame.top - r.height * 0.2 || r.bottom > frame.bottom + 1) say(`${shown} leaves`);
      if (
        field &&
        (r.left < field.left - 1 || r.right > field.right + 1 || r.bottom > field.bottom + 1)
      ) {
        say(`${shown} is swallowed by its field`);
      }
    }
    if (run.el.closest(SPECIMENS) !== null) continue;
    const colour = parseCssColor(run.colour).slice(0, 3) as unknown as Rgb;
    const ratio = lowest(image, frame, run.rects, colour);
    if (ratio < 4.5) say(`${shown} reads ${ratio.toFixed(2)}`);
  }
  for (const [i, a] of runs.entries()) {
    for (const b of runs.slice(i + 1)) {
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      // The copies of the name of page 5 stand on one line.
      if (a.el.closest(".run") !== null && b.el.closest(".run") !== null) continue;
      const beside = b.rects.map((r) => trimmed(r, b.line));
      if (a.rects.some((r) => beside.some((s) => overlaps(trimmed(r, a.line), s)))) {
        say(`"${a.text.slice(0, 16)}" stands on "${b.text.slice(0, 16)}"`);
      }
    }
  }
  return [...new Set(out)];
}

/** The pages under `root`, each audited in a window that holds it whole. */
export async function expectPagesRead(root: HTMLElement, form: Form, count: number) {
  await document.fonts.ready;
  const pages = [...root.querySelectorAll<HTMLElement>("[data-book-page]")];
  await expect(pages).toHaveLength(count);
  // A screenshot holds only what the window holds, so the window is as tall as the tallest page.
  const tallest = Math.ceil(Math.max(...pages.map((page) => page.getBoundingClientRect().height)));
  await atWindow(form === "sheet" ? 1320 : 360, Math.max(900, tallest + 40), async () => {
    const out: string[] = [];
    for (const page of pages) out.push(...(await findingsOf(page, form)));
    await expect(out).toEqual([]);
  });
}
