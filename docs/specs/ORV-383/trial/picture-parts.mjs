// BEHIND THE CODE, kept as the first trial only: a JPEG can still hide scans from it. Read and build from
// apps/web/server/picture-parts.ts, which U1 of ORV-383 brings.
// Trial code of ORV-383 tech notes, section 2 step 2: what a file is made of, looked at before any reader opens it.
// Pure, no dependency. Each function gives the bytes to hand to the reader, or null when the file is refused.

/** The chunks a PNG is drawn from. Text chunks can be packed, and the reader unpacks them before any limit of ours. */
const DRAWN = new Set([
  "IHDR",
  "PLTE",
  "tRNS",
  "IDAT",
  "IEND",
  "iCCP",
  "sRGB",
  "gAMA",
  "cHRM",
  "cICP",
  "eXIf",
]);

/** A PNG with only the chunks it is drawn from, each once but for IDAT, and nothing behind its end. */
export function pngParts(file) {
  const kept = [file.subarray(0, 8)];
  const seen = new Set();
  let at = 8;
  while (at + 12 <= file.length) {
    const type = file.toString("latin1", at + 4, at + 8);
    const end = at + 12 + file.readUInt32BE(at);
    if (end > file.length || (at === 8) !== (type === "IHDR")) return null;
    if (DRAWN.has(type) && (type === "IDAT" || !seen.has(type))) {
      kept.push(file.subarray(at, end));
      seen.add(type);
    }
    if (type === "IEND") return Buffer.concat(kept);
    at = end;
  }
  return null;
}

/** Real progressive photos hold about ten scans. Each scan makes the reader walk the whole picture again. */
export const MAX_SCANS = 100;

/**
 * A JPEG up to its first end mark. Refused: anything that is not a list of segments, a frame that is
 * not baseline, extended or progressive, and more than MAX_SCANS scans. In a sequential frame the
 * three last bytes of a scan's header can only be 0, 63 and 0, and readers ignore them; some Samsung
 * phones write others, which the strict reader refuses, so they are set right here.
 */
export function jpegParts(file) {
  const out = Buffer.from(file);
  let at = 2;
  let scans = 0;
  let sequential = null;
  while (at + 1 < out.length) {
    if (out[at] !== 0xff) return null;
    const mark = out[at + 1];
    if (mark === 0xff) {
      at += 1;
      continue;
    }
    if (mark === 0xd9) return scans > 0 ? out.subarray(0, at + 2) : null;
    if (at + 4 > out.length) return null;
    const end = at + 2 + out.readUInt16BE(at + 2);
    if (end < at + 4 || end > out.length) return null;
    const frame = mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark);
    if (frame) {
      if (mark > 0xc2 || sequential !== null) return null;
      sequential = mark !== 0xc2;
    }
    at = end;
    if (mark !== 0xda) continue;
    scans += 1;
    if (sequential === null || scans > MAX_SCANS) return null;
    if (sequential) out.set([0, 63, 0], end - 3);
    at = nextMark(out, end);
    if (at < 0) return null;
  }
  return null;
}

/** Where the packed picture data ends: 0xff is there only before 0x00 or a restart mark. */
function nextMark(bytes, from) {
  let at = from;
  for (;;) {
    at = bytes.indexOf(0xff, at);
    if (at < 0 || at + 1 >= bytes.length) return -1;
    const next = bytes[at + 1];
    if (next !== 0x00 && !(next >= 0xd0 && next <= 0xd7)) return at;
    at += 2;
  }
}
