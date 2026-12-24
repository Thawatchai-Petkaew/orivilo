#!/usr/bin/env node
/**
 * Writes `packages/intent-engine/src/business/book-advances.ts`: the letter widths, in em, that
 * `book-fit-1` (ORV-361 design section 5) counts with, read from the repo's own font files. No
 * dependency: WOFF2 is opened with node's Brotli, then `cmap`, `hmtx` and, for a variable font at a
 * weight that is not its default, `fvar`, `avar` and `HVAR` are read. Run it after a font changes:
 *
 *   node scripts/probe/book-advances.mjs && pnpm exec prettier --write packages/intent-engine/src/business/book-advances.ts
 *
 * `book-fit.test.ts` imports this module and fails when a font file differs from the one the table
 * was made from.
 */
import { createHash } from "node:crypto";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { brotliDecompressSync } from "node:zlib";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const FONT_DIR = path.join(ROOT, "packages/design-system/src/tokens/fonts");
const OUT = path.join(ROOT, "packages/intent-engine/src/business/book-advances.ts");

const INTER = ["inter-latin.woff2", "inter-latin-ext.woff2"];
/** A face is a Thai family and the Latin one behind it, at one weight (`fonts.css`). */
export const FACES = {
  heading: ["anuphan-thai.woff2", ...INTER],
  reading: ["sarabun-400-thai.woff2", ...INTER],
  readingBold: ["sarabun-600-thai.woff2", ...INTER],
};
const WEIGHT = { heading: 600, reading: 400, readingBold: 600 };

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
/** ASCII, Latin-1, Thai and the punctuation a person types. Any other letter counts one em. */
const CODES = [
  ...range(0x20, 0x7e),
  ...range(0xa0, 0xff),
  ...range(0x0e01, 0x0e3a),
  ...range(0x0e3f, 0x0e5b),
  0x2013,
  0x2014,
  0x2018,
  0x2019,
  0x201c,
  0x201d,
  0x2022,
  0x2026,
  0x20ac,
  0x2122,
];

export const hashOf = (file) =>
  createHash("sha256")
    .update(readFileSync(path.join(FONT_DIR, file)))
    .digest("hex");

const KNOWN_TAGS = (
  "cmap head hhea hmtx maxp name OS/2 post cvt. fpgm glyf loca prep CFF. VORG EBDT EBLC gasp " +
  "hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL " +
  "SVG. sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx " +
  "opbd prop trak Zapf Silf Glat Gloc Feat Sill"
)
  .split(" ")
  .map((tag) => tag.replace(".", " "));

/** The tables of a WOFF2 file by tag, with whether `hmtx` is stored transformed. */
function tablesOf(file) {
  const data = readFileSync(path.join(FONT_DIR, file));
  if (data.toString("latin1", 0, 4) !== "wOF2") throw new Error(`${file} is no WOFF2 file`);
  const count = data.readUInt16BE(12);
  const compressed = data.readUInt32BE(20);
  let at = 48;
  const base128 = () => {
    let value = 0;
    for (;;) {
      const byte = data[at++];
      value = value * 128 + (byte & 0x7f);
      if ((byte & 0x80) === 0) return value;
    }
  };
  const directory = [];
  for (let i = 0; i < count; i += 1) {
    const flags = data[at++];
    let tag = KNOWN_TAGS[flags & 0x3f];
    if ((flags & 0x3f) === 0x3f) {
      tag = data.toString("latin1", at, at + 4);
      at += 4;
    }
    const version = flags >> 6;
    let length = base128();
    const transformed =
      tag === "glyf" || tag === "loca" ? version !== 3 : tag === "hmtx" && version !== 0;
    if (transformed) length = base128();
    directory.push({ tag, length, transformed });
  }
  const stream = brotliDecompressSync(data.subarray(at, at + compressed));
  const tables = new Map();
  let offset = 0;
  for (const { tag, length, transformed } of directory) {
    tables.set(tag, { data: stream.subarray(offset, offset + length), transformed });
    offset += length;
  }
  return tables;
}

/** Code point to glyph, from the Unicode subtables of format 4 and 12. */
function cmapOf(cmap) {
  const glyphs = new Map();
  for (let i = 0; i < cmap.readUInt16BE(2); i += 1) {
    const offset = cmap.readUInt32BE(8 + i * 8);
    const format = cmap.readUInt16BE(offset);
    if (format === 4) {
      const segments = cmap.readUInt16BE(offset + 6) / 2;
      const ends = offset + 14;
      const starts = ends + segments * 2 + 2;
      const deltas = starts + segments * 2;
      const offsets = deltas + segments * 2;
      for (let s = 0; s < segments; s += 1) {
        const start = cmap.readUInt16BE(starts + s * 2);
        const end = cmap.readUInt16BE(ends + s * 2);
        const delta = cmap.readUInt16BE(deltas + s * 2);
        const rangeOffset = cmap.readUInt16BE(offsets + s * 2);
        for (let code = start; code <= end && code !== 0xffff; code += 1) {
          let glyph =
            rangeOffset === 0
              ? code
              : cmap.readUInt16BE(offsets + s * 2 + rangeOffset + (code - start) * 2);
          if (rangeOffset === 0 || glyph !== 0) glyph = (glyph + delta) & 0xffff;
          if (glyph !== 0) glyphs.set(code, glyph);
        }
      }
    }
    if (format === 12) {
      for (let g = 0; g < cmap.readUInt32BE(offset + 12); g += 1) {
        const group = offset + 16 + g * 12;
        const start = cmap.readUInt32BE(group);
        for (let code = start; code <= cmap.readUInt32BE(group + 4); code += 1) {
          glyphs.set(code, cmap.readUInt32BE(group + 8) + code - start);
        }
      }
    }
  }
  return glyphs;
}

/** The axes of a variable font at `weight`, normalised to -1..1 and passed through `avar`. */
function coordsOf(fvar, avar, weight) {
  const first = fvar.readUInt16BE(4);
  const count = fvar.readUInt16BE(8);
  const size = fvar.readUInt16BE(10);
  const fixed = (at) => fvar.readInt32BE(at) / 65536;
  const coords = [];
  for (let i = 0; i < count; i += 1) {
    const at = first + i * size;
    const [min, def, max] = [fixed(at + 4), fixed(at + 8), fixed(at + 12)];
    const value =
      fvar.toString("latin1", at, at + 4) === "wght" ? Math.min(max, Math.max(min, weight)) : def;
    coords.push(
      value === def ? 0 : value < def ? (value - def) / (def - min) : (value - def) / (max - def),
    );
  }
  if (avar === undefined) return coords;
  let at = 8;
  return coords.map((coord) => {
    const pairs = avar.readUInt16BE(at);
    const map = range(0, pairs - 1).map((p) => [
      avar.readInt16BE(at + 2 + p * 4) / 16384,
      avar.readInt16BE(at + 4 + p * 4) / 16384,
    ]);
    at += 2 + pairs * 4;
    for (let p = 1; p < map.length; p += 1) {
      const [[a, b], [c, d]] = [map[p - 1], map[p]];
      if (coord >= a && coord <= c) return c === a ? b : b + ((coord - a) / (c - a)) * (d - b);
    }
    return coord;
  });
}

/** What `HVAR` adds to a glyph's advance, in font units, at the given coordinates. */
function deltaOf(hvar, coords) {
  const storeAt = hvar.readUInt32BE(4);
  const mapAt = hvar.readUInt32BE(8);
  const regionsAt = storeAt + hvar.readUInt32BE(storeAt + 2);
  const axisCount = hvar.readUInt16BE(regionsAt);
  const scalars = range(0, hvar.readUInt16BE(regionsAt + 2) - 1).map((r) => {
    let scalar = 1;
    for (let a = 0; a < axisCount; a += 1) {
      const at = regionsAt + 4 + (r * axisCount + a) * 6;
      const [start, peak, end] = [0, 2, 4].map((o) => hvar.readInt16BE(at + o) / 16384);
      const v = coords[a] ?? 0;
      if (peak === 0 || v === peak) continue;
      if (v <= start || v >= end) return 0;
      scalar *= v < peak ? (v - start) / (peak - start) : (end - v) / (end - peak);
    }
    return scalar;
  });
  return (glyph) => {
    let outer = 0;
    let inner = glyph;
    if (mapAt !== 0) {
      const format = hvar.readUInt8(mapAt);
      const entryFormat = hvar.readUInt8(mapAt + 1);
      const count = format === 0 ? hvar.readUInt16BE(mapAt + 2) : hvar.readUInt32BE(mapAt + 2);
      const size = ((entryFormat >> 4) & 3) + 1;
      const bits = (entryFormat & 0x0f) + 1;
      const at = mapAt + (format === 0 ? 4 : 6) + Math.min(glyph, count - 1) * size;
      let entry = 0;
      for (let i = 0; i < size; i += 1) entry = entry * 256 + hvar[at + i];
      outer = entry >>> bits;
      inner = entry & ((1 << bits) - 1);
    }
    const item = storeAt + hvar.readUInt32BE(storeAt + 8 + outer * 4);
    const wordCount = hvar.readUInt16BE(item + 2);
    const long = (wordCount & 0x8000) !== 0;
    const words = wordCount & 0x7fff;
    const regions = range(0, hvar.readUInt16BE(item + 4) - 1).map((i) =>
      hvar.readUInt16BE(item + 6 + i * 2),
    );
    const widths = regions.map((_, i) => (i < words ? (long ? 4 : 2) : long ? 2 : 1));
    let at = item + 6 + regions.length * 2 + inner * widths.reduce((n, w) => n + w, 0);
    return regions.reduce((sum, region, i) => {
      const delta = hvar.readIntBE(at, widths[i]);
      at += widths[i];
      return sum + delta * scalars[region];
    }, 0);
  };
}

/** Advance width in em by code point, for the listed codes the file holds. */
function fileAdvances(file, weight) {
  const tables = tablesOf(file);
  const table = (tag) => tables.get(tag)?.data;
  const unitsPerEm = table("head").readUInt16BE(18);
  const metrics = table("hhea").readUInt16BE(34);
  const { data: hmtx, transformed } = tables.get("hmtx");
  // Transformed `hmtx` is one flags byte and then the advances; else advance and bearing pairs.
  const advance = (glyph) => {
    const i = Math.min(glyph, metrics - 1);
    return hmtx.readUInt16BE(transformed ? 1 + i * 2 : i * 4);
  };
  const variable = tables.has("fvar") && tables.has("HVAR");
  const delta = variable
    ? deltaOf(table("HVAR"), coordsOf(table("fvar"), table("avar"), weight))
    : () => 0;
  const glyphs = cmapOf(table("cmap"));
  return new Map(
    CODES.flatMap((code) => {
      const glyph = glyphs.get(code);
      if (glyph === undefined) return [];
      const em = (advance(glyph) + delta(glyph)) / unitsPerEm;
      return [[code, Math.round(em * 1000) / 1000]];
    }),
  );
}

/** The widths of one face by letter: the first file that holds a letter gives it. */
export function advancesOf(files) {
  const face = Object.keys(FACES).find((key) => FACES[key].join() === files.join());
  const out = {};
  for (const file of files) {
    for (const [code, em] of fileAdvances(file, WEIGHT[face])) {
      const c = String.fromCodePoint(code);
      if (out[c] === undefined) out[c] = em;
    }
  }
  return out;
}

function write() {
  const files = [...new Set(Object.values(FACES).flat())].sort();
  const hashes = Object.fromEntries(files.map((file) => [file, hashOf(file)]));
  const widths = Object.fromEntries(
    Object.entries(FACES).map(([face, of]) => [face, advancesOf(of)]),
  );
  writeFileSync(
    OUT,
    `// Made by scripts/probe/book-advances.mjs from the fonts in
// packages/design-system/src/tokens/fonts. Do not edit by hand. To make it again:
//   node scripts/probe/book-advances.mjs && pnpm exec prettier --write packages/intent-engine/src/business/book-advances.ts

/** SHA-256 of each font file the widths were read from. */
export const BOOK_FONT_HASHES: Readonly<Record<string, string>> = ${JSON.stringify(hashes)};

/** Advance widths in em by letter: Anuphan or Sarabun for Thai, Inter for the rest. */
export const BOOK_ADVANCES: Readonly<
  Record<${Object.keys(FACES)
    .map((f) => JSON.stringify(f))
    .join(" | ")}, Readonly<Record<string, number>>>
> = ${JSON.stringify(widths)};
`,
  );
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) write();
