import { crc32, deflateSync } from "node:zlib";

// Made-up picture files for the upload tests (ORV-383 tech notes sections 2 and 10): the parts the
// three formats are built from, and small files that would cost a reader far more than their size.
// An ordinary picture comes from the test, which makes it with sharp: outside a test only picture.ts
// may import that package. Test-only: nothing outside a test imports this file.

const be16 = (n: number): Buffer => Buffer.from([n >> 8, n & 0xff]);
const be32 = (n: number): Buffer => {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(n);
  return bytes;
};
const le24 = (n: number): Buffer => {
  const bytes = Buffer.alloc(3);
  bytes.writeUIntLE(n, 0, 3);
  return bytes;
};
const le32 = (n: number): Buffer => {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32LE(n);
  return bytes;
};
const ascii = (text: string): Buffer => Buffer.from(text, "latin1");

/** Noise, the same in every run: a picture of it is a file of some length, and a change in it shows. */
export function noiseBytes(count: number): Buffer {
  const bytes = Buffer.alloc(count);
  let seed = 1;
  for (let i = 0; i < count; i += 1) {
    seed = (seed * 48_271) % 2_147_483_647;
    bytes[i] = 96 + (seed % 64);
  }
  return bytes;
}

// PNG: a signature, then chunks of length, type, data and checksum.

export const PNG_SIGNATURE = Buffer.from("89504e470d0a1a0a", "hex");
/** The signature and the IHDR chunk, which every PNG starts with. */
const PNG_HEAD_BYTES = 33;

export function pngChunk(type: string, data: Uint8Array = Buffer.alloc(0)): Buffer {
  const body = Buffer.concat([ascii(type), data]);
  return Buffer.concat([be32(data.byteLength), body, be32(crc32(body))]);
}

/** The IHDR chunk of an 8 bit RGB picture. */
export const pngHeader = (width: number, height: number): Buffer =>
  pngChunk("IHDR", Buffer.concat([be32(width), be32(height), Buffer.from([8, 2, 0, 0, 0])]));

/** `png` with more chunks right behind its header. */
export const pngWith = (png: Buffer, ...chunks: Buffer[]): Buffer =>
  Buffer.concat([png.subarray(0, PNG_HEAD_BYTES), ...chunks, png.subarray(PNG_HEAD_BYTES)]);

/** An iCCP chunk that holds `profile`. */
export const pngProfile = (profile: Buffer): Buffer =>
  pngChunk("iCCP", Buffer.concat([ascii("made up\0\0"), deflateSync(profile)]));

/** Text chunks of 51 KB, each of which a reader unpacks to 50 MB. */
export function packedTexts(count: number): Buffer[] {
  const packed = deflateSync(Buffer.alloc(50 * 1024 * 1024 - 64, 0x41), { level: 9 });
  const text = pngChunk("zTXt", Buffer.concat([ascii("k\0\0"), packed]));
  return Array.from({ length: count }, () => text);
}

// JPEG: a start mark, then segments of mark, length and data, with the picture's bits behind each scan.

export const JPEG_START = Buffer.from([0xff, 0xd8]);
export const JPEG_END = Buffer.from([0xff, 0xd9]);

export const jpegSegment = (mark: number, data: Uint8Array | readonly number[]): Buffer =>
  Buffer.concat([Buffer.from([0xff, mark]), be16(data.length + 2), Buffer.from(data)]);

/** `jpeg` with more segments right behind its start mark. */
export const jpegWith = (jpeg: Buffer, ...segments: Buffer[]): Buffer =>
  Buffer.concat([JPEG_START, ...segments, jpeg.subarray(2)]);

/** Bits, most significant first, with the zero byte a JPEG wants behind 0xff. */
function bits() {
  const out: number[] = [];
  let byte = 0;
  let held = 0;
  const put = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i -= 1) {
      byte = (byte << 1) | ((value >> i) & 1);
      held += 1;
      if (held < 8) continue;
      out.push(byte);
      if (byte === 0xff) out.push(0);
      byte = 0;
      held = 0;
    }
  };
  const end = (): Buffer => {
    while (held > 0) put(1, 1);
    return Buffer.from(out);
  };
  return { put, end };
}

/**
 * A grey progressive JPEG of `side` x `side` pixels with `wanted` scans, at most 2,647. No bit of any
 * coefficient is sent twice, so it breaks no rule of the format and no reader warns about it.
 */
export function manyScansJpeg(side: number, wanted: number): Buffer {
  const blocks = Math.ceil(side / 8) ** 2;
  const ids = [1, 2, 3];
  const zeros = (count: number) => Array<number>(count).fill(0);
  const parts = [
    JPEG_START,
    jpegSegment(0xdb, [0, ...Array<number>(64).fill(1)]),
    jpegSegment(0xc2, [8, ...be16(side), ...be16(side), 3, ...ids.flatMap((c) => [c, 0x11, 0])]),
    jpegSegment(0xc4, [0x00, 1, ...zeros(15), 0]),
    jpegSegment(0xc4, [0x10, 1, 1, ...zeros(14), 0xe0, 0x00]),
  ];
  const first = bits();
  for (let i = 0; i < blocks * 3; i += 1) first.put(0, 1);
  parts.push(jpegSegment(0xda, [3, ...ids.flatMap((c) => [c, 0]), 0, 0, 0]), first.end());
  // "All blocks are empty", in runs of up to 32,767 blocks.
  const empty = bits();
  for (let left = blocks; left > 0;) {
    const run = left >= 16_384 ? Math.min(left, 32_767) : 1;
    if (run > 1) {
      empty.put(0, 1);
      empty.put(run - 16_384, 14);
    } else {
      empty.put(0b10, 2);
    }
    left -= run;
  }
  const body = empty.end();
  let scans = 1;
  for (let k = 1; k < 64; k += 1) {
    for (const c of ids) {
      for (let low = 13; low >= 0 && scans < wanted; low -= 1) {
        const high = low === 13 ? 0 : low + 1;
        parts.push(jpegSegment(0xda, [1, c, 0, k, k, (high << 4) | low]), body);
        scans += 1;
      }
    }
  }
  return Buffer.concat([...parts, JPEG_END]);
}

// WebP: a RIFF head, then chunks of type, length and data, padded to an even length.

export function riffChunk(type: string, data: Uint8Array): Buffer {
  const pad = Buffer.alloc(data.byteLength % 2);
  return Buffer.concat([ascii(type), le32(data.byteLength), data, pad]);
}

export function webpOf(...chunks: Buffer[]): Buffer {
  const body = Buffer.concat([ascii("WEBP"), ...chunks]);
  return Buffer.concat([ascii("RIFF"), le32(body.byteLength), body]);
}

/** The chunks of a WebP file, without its head. */
export const chunksOf = (webp: Buffer): Buffer => webp.subarray(12);

/** What a WebP says of itself in its extended head. */
export const WEBP_FLAGS = { moves: 0x02, xmp: 0x04, exif: 0x08, seeThrough: 0x10, profile: 0x20 };

export const webpExtended = (flags: number, width: number, height: number): Buffer =>
  riffChunk(
    "VP8X",
    Buffer.concat([Buffer.from([flags, 0, 0, 0]), le24(width - 1), le24(height - 1)]),
  );

export const webpLoop = (): Buffer => riffChunk("ANIM", Buffer.alloc(6));

/** One frame of 10 ms at the top left corner, `width` x `height`; `inside` is its picture. */
export const webpFrame = (width: number, height: number, ...inside: Buffer[]): Buffer =>
  riffChunk(
    "ANMF",
    Buffer.concat([
      le24(0),
      le24(0),
      le24(width - 1),
      le24(height - 1),
      le24(10),
      Buffer.from([0]),
      ...inside,
    ]),
  );

/**
 * A moving WebP of `count` frames that each hold `dot`, the chunk of a picture of one pixel. With
 * `nested` the frames lie inside the first one, where the format's own reader finds them as well.
 */
export function manyFramesWebp(dot: Buffer, count: number, nested: boolean): Buffer {
  const head = [webpExtended(WEBP_FLAGS.moves | WEBP_FLAGS.seeThrough, 64, 64), webpLoop()];
  const one = webpFrame(1, 1, dot);
  const more = Buffer.concat(Array.from({ length: count - 1 }, () => one));
  return nested ? webpOf(...head, webpFrame(1, 1, dot, more)) : webpOf(...head, one, more);
}

// What a camera or an editor leaves in a file.

/** An Exif block that says how the picture is turned, with `words` as its text, its place and its preview. */
export function exifBlock(orientation: number, words: string): Buffer {
  const text = ascii(`${words}\0`);
  const entry = (tag: number, type: number, count: number, value: Buffer) =>
    Buffer.concat([be16(tag), be16(type), be32(count), value]);
  const table = (next: number, ...entries: Buffer[]) =>
    Buffer.concat([be16(entries.length), ...entries, be32(next)]);
  // Three tables behind the 8 bytes of the head: the picture's, the place's and the preview's.
  const place = 8 + 2 + 3 * 12 + 4;
  const preview = place + 2 + 12 + 4;
  const data = preview + 2 + 3 * 12 + 4;
  return Buffer.concat([
    ascii("MM\0*"),
    be32(8),
    table(
      preview,
      entry(0x010e, 2, text.length, be32(data)),
      entry(0x0112, 3, 1, Buffer.from([0, orientation, 0, 0])),
      entry(0x8825, 4, 1, be32(place)),
    ),
    table(0, entry(0x0012, 2, text.length, be32(data))),
    table(
      0,
      entry(0x0103, 3, 1, Buffer.from([0, 6, 0, 0])),
      entry(0x0201, 4, 1, be32(data)),
      entry(0x0202, 4, 1, be32(text.length)),
    ),
    text,
  ]);
}

/**
 * `profile`, a colour profile, with one more tag of `name` that lists `steps` steps to work through for
 * every colour. All of them name the same 60 bytes, so 30,000 of them pack into a PNG of 1 KB.
 */
export function stepsProfile(profile: Buffer, steps: number, name = "D2B0"): Buffer {
  const tags = profile.readUInt32BE(128);
  const table = Buffer.from(profile.subarray(132, 132 + tags * 12));
  // The table grows by one row, so everything behind it moves by 12 bytes.
  for (let at = 4; at < table.length; at += 12)
    table.writeUInt32BE(table.readUInt32BE(at) + 12, at);
  const rest = profile.subarray(132 + tags * 12);
  const numbers = Buffer.alloc(48);
  for (const i of [0, 4, 8]) numbers.writeFloatBE(1, i * 4);
  const matrix = Buffer.concat([ascii("matf"), be32(0), be16(3), be16(3), numbers]);
  const row = Buffer.concat([be32(16 + steps * 8), be32(matrix.length)]);
  const list = Buffer.concat([
    ascii("mpet"),
    be32(0),
    be16(3),
    be16(3),
    be32(steps),
    ...Array.from({ length: steps }, () => row),
    matrix,
  ]);
  const made = Buffer.concat([
    profile.subarray(0, 128),
    be32(tags + 1),
    table,
    ascii(name),
    be32(132 + table.length + 12 + rest.length),
    be32(list.length),
    rest,
    list,
  ]);
  made.writeUInt32BE(made.length, 0);
  return made;
}
