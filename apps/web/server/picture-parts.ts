/**
 * What a picture file is made of (ORV-383 tech notes section 2, step 2). Each function takes a whole
 * file whose first bytes say its kind, and gives the parts that the picture is drawn from, or null when
 * the list of parts does not add up. Pure: no picture is opened here. A small file can cost its reader 45
 * seconds or gigabytes, and the reader's own timer does not stop it there, so this runs first.
 */

const PNG_DRAWN: ReadonlySet<string> = new Set([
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

/**
 * The most pixels along a side of a PNG, which is as many as a JPEG can say. The reader's time grows with
 * the rows and its timer does not stop it: 1 x 49,999,999 in 97 KB held it for up to 19 seconds.
 */
const PNG_MAX_SIDE = 65_535;

/** Whether the data of the IHDR chunk at `at` is its 13 bytes, with no side over the bound. */
const isPngHeader = (file: Buffer, at: number): boolean =>
  file.readUInt32BE(at) === 13 &&
  file.readUInt32BE(at + 8) <= PNG_MAX_SIDE &&
  file.readUInt32BE(at + 12) <= PNG_MAX_SIDE;

/**
 * A PNG of the chunks it is drawn from, each once but for the picture data. Text chunks go: they can be
 * packed, and the reader unpacks each to 50 MB before any limit of ours.
 */
export function pngParts(file: Buffer): Buffer | null {
  const kept = [file.subarray(0, 8)];
  const seen = new Set<string>();
  let at = 8;
  while (at + 12 <= file.length) {
    const type = file.toString("latin1", at + 4, at + 8);
    const end = at + 12 + file.readUInt32BE(at);
    if (end > file.length || (at === 8) !== (type === "IHDR")) return null;
    if (type === "IHDR" && !isPngHeader(file, at)) return null;
    if (PNG_DRAWN.has(type) && (type === "IDAT" || !seen.has(type))) {
      kept.push(file.subarray(at, end));
      seen.add(type);
    }
    if (type === "IEND") return Buffer.concat(kept);
    at = end;
  }
  return null;
}

/** An ordinary photo has one scan, a progressive one about ten. */
export const MAX_SCANS = 100;

/** Where the bits of a scan end: at the next mark that is not a restart. -1 when there is none. */
function endOfScan(file: Buffer, from: number): number {
  let at = file.indexOf(0xff, from);
  while (at >= 0 && at + 1 < file.length) {
    const mark = file.readUInt8(at + 1);
    if (mark === 0xff) at += 1;
    else if (mark === 0 || (mark >= 0xd0 && mark <= 0xd7)) at = file.indexOf(0xff, at + 2);
    else return at;
  }
  return -1;
}

/**
 * A JPEG up to its first end mark. Every scan makes the reader walk the whole picture again, so one with
 * more than `MAX_SCANS` is refused. So is one with a mark that this walk and the reader would take in two
 * ways, because scans could be hidden from the count behind it.
 */
export function jpegParts(file: Buffer): Buffer | null {
  const out = Buffer.from(file);
  let at = 2;
  let scans = 0;
  let sequential: boolean | null = null;
  while (at + 1 < out.length) {
    if (out[at] !== 0xff) return null;
    const mark = out.readUInt8(at + 1);
    if (mark === 0xff) {
      at += 1;
      continue;
    }
    if (mark === 0xd9) return scans > 0 ? out.subarray(0, at + 2) : null;
    // These have no length: the reader skips the mark alone and goes on with the very next byte.
    if (mark < 0xc0 || (mark >= 0xd0 && mark <= 0xd8)) return null;
    if (at + 4 > out.length) return null;
    const length = out.readUInt16BE(at + 2);
    const end = at + 2 + length;
    if (end > out.length) return null;
    if (mark <= 0xcf && mark !== 0xc4 && mark !== 0xc8 && mark !== 0xcc) {
      if (mark > 0xc2 || sequential !== null) return null;
      sequential = mark !== 0xc2;
    }
    if (mark === 0xda) {
      scans += 1;
      if (sequential === null || scans > MAX_SCANS) return null;
      if (length !== 6 + 2 * (out[at + 4] ?? 0)) return null;
      // A reader ignores these three numbers here. Samsung phones write other ones, and the reader's
      // strict level refuses their photos for it.
      if (sequential) out.set([0, 63, 0], end - 3);
      at = endOfScan(out, end);
      if (at < 0) return null;
    } else {
      at = end;
    }
  }
  return null;
}

const WEBP_DRAWN: ReadonlySet<string> = new Set([
  "VP8X",
  "ICCP",
  "ANIM",
  "ANMF",
  "ALPH",
  "VP8 ",
  "VP8L",
  "EXIF",
]);
const FRAME_DRAWN: ReadonlySet<string> = new Set(["ALPH", "VP8 ", "VP8L"]);

/** `list` with the first chunk of each kind that `drawn` names, behind its own head of `head` bytes. */
function riffParts(list: Buffer, head: number, drawn: ReadonlySet<string>): Buffer | null {
  if (list.length < head) return null;
  const kept = [list.subarray(0, head)];
  const seen = new Set<string>();
  let at = head;
  while (at < list.length) {
    if (at + 8 > list.length) return null;
    const type = list.toString("latin1", at, at + 4);
    const size = list.readUInt32LE(at + 4);
    const end = at + 8 + size + (size % 2);
    if (end > list.length) return null;
    if (drawn.has(type) && !seen.has(type)) {
      const chunk = list.subarray(at, end);
      const part = type === "ANMF" ? riffParts(chunk, 24, FRAME_DRAWN) : chunk;
      if (part === null) return null;
      kept.push(part);
      seen.add(type);
    }
    at = end;
  }
  const made = Buffer.concat(kept);
  made.writeUInt32LE(made.length - 8, 4);
  return made;
}

/**
 * A WebP of the chunks it is drawn from, each once, so a moving picture is its first frame. The reader
 * counts the frames of a file before it draws one, in a time that grows with their square, and it also
 * finds frames that lie inside another: so a frame keeps its picture and nothing else.
 */
export function webpParts(file: Buffer): Buffer | null {
  const end = 8 + file.readUInt32LE(4);
  return end > file.length ? null : riffParts(file.subarray(0, end), 12, WEBP_DRAWN);
}

/**
 * True when a colour profile lists steps to work through for each colour. A list has no upper bound, and
 * 30,000 steps in a PNG of 1 KB cost the reader 45 seconds. Only the tags D2B0 to D2B3 hold one for a
 * picture that is read. Tags are named behind a head of 132 bytes, at most 100 of them, 12 bytes each.
 */
export const isSlowProfile = (icc: Buffer): boolean =>
  /D2B[0-3]/.test(icc.toString("latin1", 132, 132 + 100 * 12));
