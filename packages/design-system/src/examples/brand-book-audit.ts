import { BOOK_PHONE_STEPS } from "@orivilo/intent-engine";
import { expect } from "storybook/test";
import { atWindow } from "../testing/window";
import { exactContrast, inVitest, parseCssColor, type Rgb } from "../testing/visual-asserts";
import { held } from "./brand-book-text";

/**
 * The audit of a drawn page of the Brand Book (ORV-361 design sections 2, 9 and 15), read from the
 * screen: every text is at least 14 units (13 px on a phone), stays on its page and in its field,
 * reads at 4.5 to 1 or more on the lightest and on the darkest pixel under it, and puts its ink on
 * no other text's, so no mark reaches the label over it. A line of large Thai starts where the record
 * says and nowhere else, no line parts a word (Thai, or Latin unless the word is wider than its
 * line), and nothing is cut without a sign: an ellipsis only where the record calls the text cut, or
 * on the brand's name in the head and the foot, and no box cuts without drawing one. The pixels come
 * from a screenshot of the page with its letters made clear.
 *
 * Where the boxes of two lines meet by no more than a glyph's bounds can be rounded (Linux rounds
 * them out to whole pixels), the pixels decide: a screenshot of each text alone.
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
  /** The boxes of the text before a cut box clips them. */
  all: DOMRect[];
  colour: string;
  size: number;
  /** The line height in px, so a letter's box is no taller than its line where lines meet. */
  line: number;
  /** Where the letters and their marks really are, one box for each line. */
  ink: DOMRect[];
};

/** The characters of a text node by the line they stand on. */
function linesOf(node: Text): Array<{ text: string; rect: DOMRect }> {
  const lines: Array<{ text: string; rect: DOMRect }> = [];
  const range = document.createRange();
  for (let i = 0; i < node.length; i += 1) {
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    const rect = [...range.getClientRects()].at(-1);
    if (rect === undefined || rect.height < 2) continue;
    const held = lines.at(-1);
    if (held && Math.abs(held.rect.top - rect.top) < rect.height / 2) {
      held.text += node.data[i];
      const left = Math.min(held.rect.left, rect.left);
      const right = Math.max(held.rect.right, rect.right);
      held.rect = new DOMRect(left, held.rect.top, right - left, held.rect.height);
    } else lines.push({ text: node.data[i] ?? "", rect });
  }
  return lines;
}

/** The ink of one line: what its own letters reach above and below their baseline. */
function inkOf(
  context: CanvasRenderingContext2D,
  style: CSSStyleDeclaration,
  size: number,
  { text, rect }: { text: string; rect: DOMRect },
): DOMRect | null {
  context.font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
  const m = context.measureText(text.trim());
  const above = (rect.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
  const baseline = rect.top + above + m.fontBoundingBoxAscent;
  const top = baseline - m.actualBoundingBoxAscent;
  const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  return text.trim() === "" ? null : new DOMRect(rect.left, top, rect.width, height);
}

function runsOf(page: Element): Run[] {
  const found = new Map<Element, Run>();
  const context = held(document.createElement("canvas").getContext("2d"));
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
    const all = rects;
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
    const size = parseFloat(style.fontSize) * scale;
    const ink = linesOf(node as Text).flatMap((line) => {
      const box = inkOf(context, style, size, line);
      // A line that is not shown has no ink, and a clipped one only what its box shows.
      const shown = rects.find((r) => Math.abs(r.top - line.rect.top) < r.height / 2);
      if (box === null || shown === undefined) return [];
      const left = Math.max(box.left, shown.left);
      const right = Math.min(box.right, shown.right);
      return right > left ? [new DOMRect(left, box.top, right - left, box.height)] : [];
    });
    const run = found.get(el);
    if (run) {
      run.rects.push(...rects);
      run.all.push(...all);
      run.ink.push(...ink);
      run.text += text;
    } else {
      found.set(el, {
        el,
        text,
        rects,
        all,
        ink,
        colour: svg ? style.fill : style.color,
        size,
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

/** The letters of the elements marked by `INK` alone are painted. */
const INK = "data-book-audit-ink";
const INKED = `
  [data-book-audit-now] [${INK}] { -webkit-text-fill-color: currentcolor !important; }
  [data-book-audit-now] svg :is(text, tspan)[${INK}] { fill: #f0f !important; }
`;

async function pixelsOf(page: Element): Promise<ImageData> {
  const { page: browser } = await import("vitest/browser");
  const style = document.createElement("style");
  style.textContent = CLEAR + INKED;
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

/** More than this and two lines stand on each other, however bounds and line places are rounded. */
const ROUNDED = 4;
/** By how much two boxes of ink meet; 0 where they do not. */
const depthOf = (a: DOMRect, b: DOMRect) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1
    ? Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
    : 0;

/** The pixels that the letters of these elements change. */
async function inkOfElements(page: Element, bare: ImageData, elements: Element[]) {
  for (const el of elements) el.setAttribute(INK, "");
  try {
    const shown = await pixelsOf(page);
    return (x: number, y: number) => {
      const at = (y * bare.width + x) * 4;
      return [0, 1, 2].some(
        (i) => Math.abs((shown.data[at + i] ?? 0) - (bare.data[at + i] ?? 0)) > 48,
      );
    };
  } finally {
    for (const el of elements) el.removeAttribute(INK);
  }
}

/**
 * Of pairs whose boxes barely meet, the ones whose letters do meet: both paint the same pixel. One
 * screenshot for each set of elements that no pair ties together.
 */
async function touching(page: Element, bare: ImageData, pairs: Array<[Run, Run]>) {
  const sets: Array<Set<Run>> = [];
  for (const run of new Set(pairs.flat())) {
    const tied = (other: Run) =>
      pairs.some(([a, b]) => (a === run && b === other) || (b === run && a === other));
    const free = sets.find((set) => ![...set].some(tied));
    if (free) free.add(run);
    else sets.push(new Set([run]));
  }
  const painted = new Map<Run, (x: number, y: number) => boolean>();
  for (const set of sets) {
    const elements = [...set].map((run) => run.el);
    const read = await inkOfElements(page, bare, elements);
    for (const run of set) painted.set(run, read);
  }
  const frame = page.getBoundingClientRect();
  const scale = bare.width / frame.width;
  return pairs.filter(([a, b]) => {
    const [first, second] = [held(painted.get(a)), held(painted.get(b))];
    return a.ink.some((r) =>
      b.ink.some((s) => {
        if (depthOf(r, s) <= 0.5) return false;
        const x0 = Math.floor((Math.max(r.left, s.left) - frame.left) * scale);
        const x1 = Math.ceil((Math.min(r.right, s.right) - frame.left) * scale);
        const y0 = Math.floor((Math.max(r.top, s.top) - frame.top - 1) * scale);
        const y1 = Math.ceil((Math.min(r.bottom, s.bottom) - frame.top + 1) * scale);
        for (let y = Math.max(0, y0); y < Math.min(bare.height, y1); y += 1) {
          for (let x = Math.max(0, x0); x < Math.min(bare.width, x1); x += 1) {
            if (first(x, y) && second(x, y)) return true;
          }
        }
        return false;
      }),
    );
  });
}

const words = new Intl.Segmenter("th", { granularity: "word" });
/** What holds a text of its own: a line of it is read as one, over its spans. */
const BLOCKS = "p, h2, h3, li, dt, dd, figcaption, .traits > .big";
const THAI = /[\u0E00-\u0E7F]/;

/** Where the lines of a block start, as indexes into its text. */
function lineStartsOf(block: Element): { text: string; starts: number[] } {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  const range = document.createRange();
  const starts: number[] = [];
  let text = "";
  let top: number | null = null;
  for (let found = walker.nextNode(); found !== null; found = walker.nextNode()) {
    // A typed break ends a word too.
    if (found.nodeName === "BR") text += "\n";
    if (!(found instanceof Text)) continue;
    const node = found;
    if (node.parentElement?.closest(".sr") !== null) continue;
    for (let i = 0; i < node.length; i += 1) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = [...range.getClientRects()].at(-1);
      // A space that hangs at the end of a line, and a place to break, start no line.
      if (!rect || rect.width < 0.5 || /[\s\u200B]/.test(node.data[i] ?? "")) continue;
      if (top !== null && rect.top - top > rect.height / 2) starts.push(text.length + i);
      if (top === null || Math.abs(rect.top - top) > rect.height / 2) top = rect.top;
    }
    text += node.data;
  }
  return { text, starts };
}

const LATIN = /[A-Za-z0-9\u00C0-\u024F]/;
/** The smallest step of a large text on a phone: a word wider than its line there may break. */
const PHONE_FLOOR = Math.min(...BOOK_PHONE_STEPS);

/** The Latin word round `at`, when a line that starts there starts inside it. */
function latinWordAt(text: string, at: number): string | null {
  if (!LATIN.test(text[at - 1] ?? "") || !LATIN.test(text[at] ?? "")) return null;
  let [from, to] = [at, at];
  while (LATIN.test(text[from - 1] ?? "")) from -= 1;
  while (LATIN.test(text[to] ?? "")) to += 1;
  return text.slice(from, to);
}

/** A word that no line of the block could hold, so a browser has to break it. */
function widerThanLine(block: Element, word: string, form: Form): boolean {
  const style = getComputedStyle(block);
  const context = held(document.createElement("canvas").getContext("2d"));
  const size = parseFloat(style.fontSize);
  const least = block.matches(".big") && form === "phone" ? Math.min(size, PHONE_FLOOR) : size;
  context.font = `${style.fontStyle} ${style.fontWeight} ${least}px ${style.fontFamily}`;
  // The word as it is drawn, with the space between its letters.
  if (style.letterSpacing !== "normal") context.letterSpacing = style.letterSpacing;
  const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  return context.measureText(word).width > block.getBoundingClientRect().width - padding - 1;
}

/** No line starts inside a word or with the mark of repetition. */
function partedWords(page: Element, form: Form): string[] {
  return [...page.querySelectorAll(BLOCKS)].flatMap((block) => {
    if (block.closest(".sr, .run") !== null) return [];
    if (block.querySelector("p, li, .fam") !== null) return [];
    const thai = THAI.test(block.textContent ?? "");
    const { text, starts } = lineStartsOf(block);
    const at = new Set([...words.segment(text)].map((word) => word.index));
    return starts
      .filter((start) => {
        const latin = latinWordAt(text, start);
        if (latin !== null) return !widerThanLine(block, latin, form);
        return thai && (!at.has(start) || text[start] === "\u0E46");
      })
      .map(
        (start) =>
          `a line parts "${text.slice(Math.max(0, start - 8), start)}|${text.slice(start, start + 8)}"`,
      );
  });
}

/** The lines of large Thai are those of the record: each starts at its piece and at no other. */
function linesOffRecord(page: Element, form: Form): string[] {
  return [...page.querySelectorAll('.big[lang="th"], .typed[lang="th"]')].flatMap((block) => {
    const pieces = [...block.querySelectorAll<HTMLElement>(".nb, [data-line]")];
    let top: number | null = null;
    return pieces.flatMap((piece, i) => {
      const rect = [...piece.getClientRects()].at(-1);
      if (!rect) return [];
      const starts = top !== null && rect.top - top > rect.height / 2;
      top = rect.top;
      const line = piece.dataset["line"];
      const chosen = i > 0 && (line === form || line === "both");
      return starts === chosen
        ? []
        : [
            `"${piece.textContent}" ${starts ? "starts a line the record did not" : "starts no line"}`,
          ];
    });
  });
}

/** An ellipsis only where the record calls the text cut, or on the brand's name in the frame. */
function unsaidCuts(page: Element): string[] {
  return [...page.querySelectorAll<HTMLElement>("*")].flatMap((el) => {
    const style = getComputedStyle(el);
    if (style.textOverflow !== "ellipsis" || el.matches(".whose bdi, .hs bdi")) return [];
    if (el.scrollWidth <= el.clientWidth + 1 || el.closest("[data-book-cut]") !== null) return [];
    return [`"${(el.textContent ?? "").slice(0, 28)}" ends in an ellipsis nobody said`];
  });
}

/** The boxes that may cut a text, where they draw an ellipsis. */
const CUTS = ".cut, .one, .whose bdi, .hs bdi";

/** A clamp draws its ellipsis only on a box it works on. */
const clamps = (style: CSSStyleDeclaration) =>
  style.webkitLineClamp !== "none" && style.display === "-webkit-box";

/** A box that hides what runs past it, with no sign that it does. */
function hiddenBy(el: Element, page: Element, rects: DOMRect[]): boolean {
  if (el.closest(".run") !== null) return false;
  for (let at: Element | null = el; at !== null && at !== page; at = at.parentElement) {
    const style = getComputedStyle(at);
    // A box that clips nothing hides nothing: the phone form shows the whole text.
    if (style.overflowX === "visible" && style.overflowY === "visible") continue;
    if (at.matches(CUTS)) {
      const box = at.getBoundingClientRect();
      const sideways = rects.some((r) => r.left < box.left - 1 || r.right > box.right + 1);
      const below = rects.some((r) => r.bottom > box.bottom + r.height * 0.2);
      return (sideways && style.textOverflow !== "ellipsis") || (below && !clamps(style));
    }
    const box = at.getBoundingClientRect();
    const past = rects.some(
      (r) =>
        r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + r.height * 0.2,
    );
    if (past) return true;
  }
  return false;
}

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

/**
 * The note under the columns of the drafts is a text of its own: it starts at least its own line
 * distance under the last line of the brief over it, or it reads as more of that brief.
 */
function crowdedNote(page: Element, form: Form): string[] {
  const note = page.querySelector('.p-history > .at.up, [data-book-page="history"] > .at.up');
  if (form !== "sheet" || note === null) return [];
  const linesIn = (el: Element) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return [...range.getClientRects()].filter((r) => r.width > 1);
  };
  const middle = (r: DOMRect) => (r.top + r.bottom) / 2;
  const first = linesIn(note).sort((a, b) => a.top - b.top)[0];
  const apart = parseFloat(getComputedStyle(note).lineHeight);
  if (first === undefined) return [];
  return [...page.querySelectorAll(".draft .told")].flatMap((told) => {
    const over = linesIn(told).filter((r) => r.left < first.right && first.left < r.right);
    const gap = middle(first) - Math.max(...over.map(middle));
    return gap >= apart - 0.5
      ? []
      : [`the note stands ${gap.toFixed(1)} under a brief, under its ${apart.toFixed(1)}`];
  });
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
    if (hiddenBy(run.el, page, run.all)) say(`${shown} is cut with no sign`);
    if (run.el.closest(SPECIMENS) !== null) continue;
    const colour = parseCssColor(run.colour).slice(0, 3) as unknown as Rgb;
    const ratio = lowest(image, frame, run.rects, colour);
    if (ratio < 4.5) say(`${shown} reads ${ratio.toFixed(2)}`);
  }
  const stands = ([a, b]: [Run, Run]) =>
    say(`"${a.text.slice(0, 16)}" stands on "${b.text.slice(0, 16)}"`);
  const close: Array<[Run, Run]> = [];
  for (const [i, a] of runs.entries()) {
    for (const b of runs.slice(i + 1)) {
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      // The copies of the name of page 5 stand on one line.
      if (a.el.closest(".run") !== null && b.el.closest(".run") !== null) continue;
      const depth = Math.max(0, ...a.ink.flatMap((r) => b.ink.map((s) => depthOf(r, s))));
      if (depth > ROUNDED) stands([a, b]);
      else if (depth > 0.5) close.push([a, b]);
    }
  }
  for (const pair of await touching(page, image, close)) stands(pair);
  const read = [
    ...partedWords(page, form),
    ...linesOffRecord(page, form),
    ...unsaidCuts(page),
    ...crowdedNote(page, form),
  ];
  for (const what of read) say(what);
  return [...new Set(out)];
}

/** The pages under `root`, each audited in a window that holds it whole. */
export async function expectPagesRead(root: HTMLElement, form: Form, count: number) {
  await document.fonts.ready;
  const pages = [...root.querySelectorAll<HTMLElement>("[data-book-page]")];
  await expect(pages).toHaveLength(count);
  // The pixels are read by the browser runner; the built Storybook shows the pages and no more.
  if (!inVitest) return;
  // A screenshot holds only what the window holds, so the window is as tall as the tallest page.
  const tallest = Math.ceil(Math.max(...pages.map((page) => page.getBoundingClientRect().height)));
  await atWindow(form === "sheet" ? 1320 : 360, Math.max(900, tallest + 40), async () => {
    const out: string[] = [];
    for (const page of pages) out.push(...(await findingsOf(page, form)));
    await expect(out).toEqual([]);
  });
}
