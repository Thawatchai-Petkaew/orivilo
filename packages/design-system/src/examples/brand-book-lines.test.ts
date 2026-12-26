import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BOOK_PAGE_BOXES, bookLeadOf, bookRingOf, bookSetIn } from "@orivilo/intent-engine";
import { describe, expect, it } from "vitest";

/**
 * A line of Thai keeps its own marks, however a system rounds a letter's bounds (ORV-361). Held here,
 * without a browser: two lines of one style (each line height of `book.css` needs the highest tone
 * mark of its face over its lowest vowel, and a little room), the lines of large Thai the record
 * sets, the lines of a label of the ring, and the brand's name under the row at the foot. Every
 * other pair of texts, one over the other, is held by the audit of the drawn pages
 * (`brand-book-audit.ts`) on the pages its stories draw, and by nothing on a brand they do not.
 */

const here = path.dirname(fileURLToPath(import.meta.url));

/**
 * Read from the repo's own fonts, in em, at the heaviest weight the book uses (600): the highest ink
 * above the baseline (a tone mark on a vowel over ป ฝ ฟ ฬ or ก) and the lowest under it (ุ ู).
 * Clusters that are no Thai word (ฤุ, ฎู) are left out. `heading` is Anuphan, `reading` Sarabun.
 */
const MARKS = { heading: { up: 1.106, down: 0.296 }, reading: { up: 1.275, down: 0.345 } };
const ROOM = 0.06;
/**
 * At 16 units or px and under, one pixel is a large part of a letter: Linux rounds marks to whole
 * pixels, and two lines with 1.9 px between their marks here met there. So small type has 3 px.
 */
const SMALL_ROOM = 0.18;
const NEEDS = {
  heading: MARKS.heading.up + MARKS.heading.down + ROOM,
  reading: MARKS.reading.up + MARKS.reading.down + ROOM,
  smallHeading: MARKS.heading.up + MARKS.heading.down + SMALL_ROOM,
  smallReading: MARKS.reading.up + MARKS.reading.down + SMALL_ROOM,
  /**
   * The row at the foot (16) and the label of a picture (14), under the small measure on purpose:
   * their words are the book's own and model ids, never a text of the person's but the name, which
   * has its own check below, and no two of them come near in the audit. Their line heights are
   * also what pages built on this book count the foot by.
   */
  foot: MARKS.reading.up + MARKS.reading.down + ROOM,
};
type Face = keyof typeof NEEDS;
const needOf = (face: Face) => NEEDS[face];

/** The files the measures were read from: a new font file asks for new measures. */
const FONTS: Record<string, string> = {
  "anuphan-thai.woff2": "6966233243092b0ca96f875793aa1dd12fdb6193317abf6bbf7b658d3dc431ad",
  "sarabun-400-thai.woff2": "7255a0ff175fc2330ee58fb2e55efc5edbc54d2f4546220b7b639c1fe601b443",
  "sarabun-500-thai.woff2": "1a35f22ee94681b7d7216b1d03261f18775f1f2b89c4293d098b017df0e33777",
  "sarabun-600-thai.woff2": "70ff14667d6156cb5ae880b5b626ab9d00d7e0cfc39d5688571a9d160fb76c06",
};

/**
 * Every `line-height` of `book.css`, by its selector: the face its Thai is set in, or why it needs no
 * room. A selector with no row fails, so a new style says which it is.
 */
const STYLES: Record<string, Face | { why: string }> = {
  ".bk-page": "reading",
  "phone .bk-page": "smallReading",
  ".t16": "smallReading",
  ".t17": "reading",
  ".t18": "reading",
  ".t21": "heading",
  ".t27": { why: "English: the Thai line height of this size is in its own rule" },
  ".t33": { why: "English: the Thai line height of this size is in its own rule" },
  ".t40": { why: "English: the Thai line height of this size is in its own rule" },
  ".t52": { why: "English: the Thai line height of this size is in its own rule" },
  ".t56": { why: "English: the Thai line height of this size is in its own rule" },
  ":is(.t27, .t33, .t40, .t52, .t56):is(:lang(th), :has(:lang(th)))": "heading",
  ".big": { why: "the record's own, held below" },
  ".ans": "smallReading",
  ".ans.hd": "smallHeading",
  ".num": { why: "figures" },
  ".head": "reading",
  ".foot": "foot",
  ".foot .made-by": "foot",
  ".sum .op": { why: "a sign" },
  ".bar .leans, .bar .even": "heading",
  ".typed": "smallReading",
  ".letters": { why: "two letters with no mark" },
  ".sample": { why: "one line on a sheet: it does not wrap there" },
  ".giant": { why: "Latin letters" },
  ".pair .aa": { why: "the sample letters, one line" },
  "phone .t16": "smallReading",
  "phone .t17, .t18": "smallReading",
  "phone .t21": "heading",
  "phone .ans": "smallReading",
  "phone .foot": "smallReading",
  "phone .letters": { why: "two letters with no mark" },
  "phone .sample": "reading",
  "phone .bar .even": "smallHeading",
  "phone .bar .rest": "smallReading",
  "phone .cell .cap": "smallReading",
};

type Declared = { key: string; value: string; size: number | null };

/** Every `line-height` of a stylesheet, with the size its rule sets, in the order written. */
function lineHeightsOf(css: string): Declared[] {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const phone = bare.indexOf("@container room");
  const print = bare.indexOf("@page");
  return [...bare.matchAll(/([^{};@]+)\{([^{}]*)\}/g)].flatMap((rule) => {
    const [, selector = "", body = ""] = rule;
    const value = /(?<![\w-])line-height:\s*([^;]+);/.exec(body)?.[1]?.trim();
    if (value === undefined) return [];
    const size = /(?<![\w-])font-size:\s*(?:calc\(var\(--u\) \* (\d+)\)|(\d+)px)/.exec(body);
    const at = rule.index ?? 0;
    const name = selector.replace(/:where\(\.bk-page\)\s*/g, "").replace(/\s+/g, " ");
    return [
      {
        key: `${at > phone && at < print ? "phone " : ""}${name.trim()}`,
        value,
        size: size ? Number(size[1] ?? size[2]) : null,
      },
    ];
  });
}

/** The sizes of the styles whose line height is a length and whose rule sets no size. */
const SIZES: Record<string, number> = { ".t17": 17, ".head": 16, ".foot": 16 };

const css = readFileSync(path.join(here, "../recipes/book.css"), "utf8");

describe("the line heights of the book (ORV-361)", () => {
  it("were measured on the fonts the book holds", () => {
    const dir = path.join(here, "../tokens/fonts");
    const thai = readdirSync(dir).filter((file) => file.endsWith("-thai.woff2"));
    expect(thai.sort()).toEqual(Object.keys(FONTS).sort());
    for (const file of thai) {
      const hash = createHash("sha256").update(readFileSync(path.join(dir, file)));
      expect(hash.digest("hex"), file).toBe(FONTS[file]);
    }
  });

  const declared = lineHeightsOf(css);

  it("has a face, or a reason, for every line height of book.css", () => {
    const unnamed = declared.filter((found) => !(found.key in STYLES)).map((found) => found.key);
    expect(unnamed).toEqual([]);
    const gone = Object.keys(STYLES).filter((key) => !declared.some((found) => found.key === key));
    expect(gone).toEqual([]);
  });

  it("gives every Thai style the room its marks need", () => {
    const short = declared.flatMap(({ key, value, size }) => {
      const face = STYLES[key];
      if (typeof face !== "string") return [];
      const length = /^calc\(var\(--u\) \* ([\d.]+)\)$/.exec(value)?.[1];
      const of = size ?? SIZES[key.replace("phone ", "")];
      // `max(var(--bk-lh), 1.47)`: never less than its floor, whatever the record says.
      const floor = /^max\(var\(--bk-lh\), ([\d.]+)\)$/.exec(value)?.[1] ?? value;
      const ratio = length === undefined ? Number(floor) : Number(length) / (of ?? Number.NaN);
      return ratio >= needOf(face)
        ? []
        : [`${key}: ${ratio.toFixed(3)} under ${needOf(face).toFixed(3)}`];
    });
    expect(short).toEqual([]);
  });

  it("sets the name at the foot 3 px under the row of the state", () => {
    const margin = /\.whose \{[^}]*margin-top: calc\(var\(--u\) \* (\d+)\)/.exec(css)?.[1];
    const line = declared.find((found) => found.key === ".foot")?.value ?? "";
    const pitch = Number(/(\d+)\)$/.exec(line)?.[1]) + Number(margin);
    expect(pitch / 16).toBeGreaterThanOrEqual(needOf("smallReading") - 0.001);
  });

  it("sets large Thai far enough apart for the highest mark over the lowest vowel", () => {
    // ปี้ under a ู: the worst a line of large Thai can hold.
    expect(bookLeadOf("กู้ภัยปี้")).toBeGreaterThanOrEqual(needOf("heading"));
    expect(bookSetIn("น้ำซุปและเนื้อ", BOOK_PAGE_BOXES.idea).leading).toBeGreaterThanOrEqual(
      needOf("heading"),
    );
    // The typed name of page 22 is set in the reading face.
    const typed = BOOK_PAGE_BOXES.typed;
    expect(bookSetIn("ชา", typed).leading).toBeGreaterThanOrEqual(needOf("smallReading"));
  });

  it("sets two names of one label of the ring far enough apart, when they are Thai", () => {
    const ring = bookRingOf("หมอกเช้า", "#3F7D4E", [
      { name: "ร้านน้ำเต้าหู้", hex: "#C98A4B" },
      { name: "ชาคุณปู่", hex: "#C98A4B" },
    ]);
    const [label] = ring.labels;
    expect(label?.names).toHaveLength(2);
    expect((label?.line ?? 0) / 14.4).toBeGreaterThanOrEqual(needOf("smallReading"));
  });

  it("sets the count under a label of the ring as far apart, for it is Thai on a Thai page", () => {
    const ring = bookRingOf("Morning Mist", "#3F7D4E", [
      { name: "Morning Warehouse", hex: "#C98A4B" },
      { name: "Corner Cafe", hex: "#C98A4B" },
      { name: "Uncle Milk Tea", hex: "#C98A4B" },
    ]);
    const [label] = ring.labels;
    expect(label?.more).toBeGreaterThan(0);
    expect((label?.line ?? 0) / 14.4).toBeGreaterThanOrEqual(needOf("smallReading"));
  });

  it("draws no large size of its own without the heading face", () => {
    // `.t21` to `.t52` are Anuphan, so each carries `hd`: a Thai line of them needs no more.
    const loose = readdirSync(here)
      .filter((file) => file.startsWith("brand-book") && /(?<!\.stories)\.tsx$/.test(file))
      .flatMap((file) =>
        [
          ...readFileSync(path.join(here, file), "utf8").matchAll(
            /"([^"\n]*\bt(?:21|27|33|40|52)\b[^"\n]*)"/g,
          ),
        ]
          .map((found) => found[1] ?? "")
          .filter((name) => /\s/.test(name) && !/\bhd\b/.test(name))
          .map((name) => `${file}: ${name}`),
      );
    expect(loose).toEqual([]);
  });
});
