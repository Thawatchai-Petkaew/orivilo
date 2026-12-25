// Two made-up files under 4,000,000 bytes that cost the server far more than their size, and what
// `picture-parts.mjs` does with them. Run: node docs/specs/ORV-383/trial/hostile.mjs
import { createRequire } from "node:module";
import { deflateSync, crc32 } from "node:zlib";
import { jpegParts, pngParts } from "./picture-parts.mjs";

const web = createRequire(new URL("../../../../apps/web/package.json", import.meta.url));
const sharp = createRequire(web.resolve("next/package.json"))("sharp");

const two = (n) => [(n >> 8) & 255, n & 255];

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const length = Buffer.alloc(4);
  const check = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  check.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, check]);
}

/** A PNG of 64 x 64 with `count` text chunks, each 51 KB packed and 50 MB unpacked. */
export async function packedTextPng(count) {
  const picture = { width: 64, height: 64, channels: 3, background: "#33aa77" };
  const png = await sharp({ create: picture }).png().toBuffer();
  const packed = deflateSync(Buffer.alloc(50 * 1024 * 1024 - 64, 0x41), { level: 9 });
  const text = chunk("zTXt", Buffer.concat([Buffer.from("k\0\0", "latin1"), packed]));
  return Buffer.concat([png.subarray(0, 33), ...Array(count).fill(text), png.subarray(33)]);
}

/** Bits, most significant first, with the zero byte a JPEG wants after 0xff. */
function bits() {
  const out = [];
  let byte = 0;
  let held = 0;
  const put = (value, length) => {
    for (let i = length - 1; i >= 0; i -= 1) {
      byte = (byte << 1) | ((value >> i) & 1);
      held += 1;
      if (held < 8) continue;
      out.push(byte);
      if (byte === 255) out.push(0);
      byte = 0;
      held = 0;
    }
  };
  const end = () => {
    while (held > 0) put(1, 1);
    return Buffer.from(out);
  };
  return { put, end };
}

/**
 * A grey progressive JPEG with many scans. No bit of any coefficient is sent twice, so it breaks no
 * rule of the format and no reader warns about it.
 */
export function manyScansJpeg(side, wanted) {
  const blocks = Math.ceil(side / 8) ** 2;
  const ids = [1, 2, 3];
  const segment = (mark, bytes) => Buffer.from([0xff, mark, ...two(bytes.length + 2), ...bytes]);
  const parts = [Buffer.from([0xff, 0xd8])];
  parts.push(segment(0xdb, [0, ...Array(64).fill(1)]));
  parts.push(
    segment(0xc2, [8, ...two(side), ...two(side), 3, ...ids.flatMap((c) => [c, 0x11, 0])]),
  );
  parts.push(segment(0xc4, [0x00, 1, ...Array(15).fill(0), 0]));
  parts.push(segment(0xc4, [0x10, 1, 1, ...Array(14).fill(0), 0xe0, 0x00]));
  const first = bits();
  for (let i = 0; i < blocks * 3; i += 1) first.put(0, 1);
  parts.push(segment(0xda, [3, ...ids.flatMap((c) => [c, 0]), 0, 0, 0]), first.end());
  // "All blocks are empty", in runs of up to 32,767 blocks.
  const empty = bits();
  for (let left = blocks; left > 0;) {
    const run = left >= 16384 ? Math.min(left, 32767) : 1;
    if (run > 1) {
      empty.put(0, 1);
      empty.put(run - 16384, 14);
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
        parts.push(segment(0xda, [1, c, 0, k, k, (high << 4) | low]), body);
        scans += 1;
      }
    }
  }
  parts.push(Buffer.from([0xff, 0xd9]));
  return Buffer.concat(parts);
}

async function read(name, bytes) {
  if (bytes === null) {
    console.log(`${name}: refused before any reader opens it`);
    return;
  }
  const before = process.memoryUsage().rss;
  let peak = before;
  const watch = setInterval(() => (peak = Math.max(peak, process.memoryUsage().rss)), 10);
  const start = performance.now();
  const result = await sharp(bytes, { limitInputPixels: 50_000_000, failOn: "warning" })
    .timeout({ seconds: 10 })
    .resize({ width: 2048, height: 2048, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer()
    .then(
      (made) => `${made.length} bytes made`,
      (error) => `refused (${error.message.split("\n")[0]})`,
    );
  await new Promise((done) => setTimeout(done, 30));
  clearInterval(watch);
  const seconds = ((performance.now() - start) / 1000).toFixed(1);
  const memory = Math.round((peak - before) / 1e6);
  console.log(`${name}: ${bytes.length} bytes, ${seconds} s, ${memory} MB more, ${result}`);
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  sharp.concurrency(1);
  sharp.cache(false);
  const png = await packedTextPng(4);
  await read("PNG with four packed texts", png);
  await read("the same after pngParts", pngParts(png));
  const jpeg = manyScansJpeg(7000, 700);
  await read("JPEG with 700 scans", jpeg);
  await read("the same after jpegParts", jpegParts(jpeg));
  await read("JPEG with 100 scans after jpegParts", jpegParts(manyScansJpeg(7000, 100)));
}
