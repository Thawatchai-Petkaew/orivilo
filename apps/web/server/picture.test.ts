import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import sharp, { type Sharp } from "sharp";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { MadePicture } from "./picture";
import {
  chunksOf,
  exifBlock,
  jpegSegment,
  jpegWith,
  manyFramesWebp,
  manyScansJpeg,
  noiseBytes,
  packedTexts,
  PNG_SIGNATURE,
  pngChunk,
  pngHeader,
  pngProfile,
  pngWith,
  riffChunk,
  stepsProfile,
  WEBP_FLAGS,
  webpExtended,
  webpOf,
} from "./picture-parts.fixtures";

// ORV-383 rows 2 and 3, tech notes section 2: what the server makes of a file that a person sent. Every
// file is made here, by sharp or by picture-parts.fixtures.ts; none comes from a person or a camera.

const cap = vi.hoisted(() => ({ bytes: 4_194_304 }));
vi.mock("server-only", () => ({}));
vi.mock("@orivilo/intent-engine", async (importOriginal) => {
  const real = await importOriginal<typeof import("@orivilo/intent-engine")>();
  return {
    ...real,
    get IMAGE_MAX_BYTES() {
      return cap.bytes;
    },
  };
});

const { makePicture } = await import("./picture");

/** The timeout of a test that opens a hostile file: above its own bound, so vitest never stops it first. */
const HEAVY_TIMEOUT = 60_000;

type Made = Extract<MadePicture, { ok: true }>;
const taken = (made: MadePicture): Made => {
  if (!made.ok) throw new Error(`The picture was refused: ${made.reason}.`);
  return made;
};
const take = async (file: Uint8Array): Promise<Made> => taken(await makePicture(file));

const flat = (width: number, height: number, background = "#33aa77"): Sharp =>
  sharp({ create: { width, height, channels: 3, background } });
const noise = (width: number, height: number): Sharp =>
  sharp(noiseBytes(width * height * 3), { raw: { width, height, channels: 3 } });
const pixel = async (file: Uint8Array, left: number, top: number): Promise<number[]> => {
  const area = { left, top, width: 1, height: 1 };
  return [...(await sharp(file).extract(area).ensureAlpha().raw().toBuffer())];
};
/** The same colour but for what WebP rounds off. */
const near = (seen: number[], wanted: number[]) => {
  for (const [i, value] of wanted.entries()) {
    expect(Math.abs((seen[i] ?? -1) - value), `${seen} is near ${wanted}`).toBeLessThanOrEqual(4);
  }
};
const latin1 = (text: string) => Buffer.from(text, "latin1");
const typesOf = (webp: Uint8Array): string[] => {
  const file = Buffer.from(webp);
  const types: string[] = [];
  for (let at = 12; at < file.length;) {
    types.push(file.toString("latin1", at, at + 4));
    const size = file.readUInt32LE(at + 4);
    at += 8 + size + (size % 2);
  }
  return types;
};

/** One picture of 90 x 60, red on the left and blue on the right, in each of the three kinds. */
const files = {} as Record<"png" | "jpeg" | "webp", Buffer>;
beforeAll(async () => {
  const halves = () =>
    flat(90, 60, "#dc1e1e").composite([
      {
        input: { create: { width: 45, height: 60, channels: 3, background: "#1e1edc" } },
        left: 45,
        top: 0,
      },
    ]);
  files.png = await halves().png().toBuffer();
  files.jpeg = await halves().jpeg({ quality: 95 }).toBuffer();
  files.webp = await halves().webp({ quality: 95 }).toBuffer();
});
const KINDS = ["png", "jpeg", "webp"] as const;
const RED = [220, 30, 30, 255];
const BLUE = [30, 30, 220, 255];

afterEach(() => {
  cap.bytes = 4_194_304;
  vi.restoreAllMocks();
});

describe("a file is judged by its content", () => {
  it.each(KINDS)(
    "takes in a %s and answers with a WebP, its size and its fingerprint",
    async (kind) => {
      const made = await take(files[kind]);
      expect(await sharp(made.bytes).metadata()).toMatchObject({
        format: "webp",
        width: 90,
        height: 60,
      });
      expect([made.width, made.height]).toEqual([90, 60]);
      expect(made.sha256).toBe(createHash("sha256").update(made.bytes).digest("hex"));
      near(await pixel(made.bytes, 10, 30), RED);
      near(await pixel(made.bytes, 80, 30), BLUE);
    },
  );

  it("is told nothing but the bytes: no name and no type to believe", () => {
    expect(makePicture).toHaveLength(1);
  });

  it("reads the bytes it was given and no others of the memory they lie in", async () => {
    const wide = Buffer.concat([latin1("before"), files.png, latin1("behind")]);
    const file = new Uint8Array(wide.buffer, wide.byteOffset + 6, files.png.length);
    expect((await take(file)).sha256).toBe((await take(files.png)).sha256);
  });

  const others: [string, () => Promise<Buffer> | Buffer][] = [
    ["an SVG", () => latin1('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>')],
    ["an HTML page", () => latin1("<!doctype html><title>a page</title>")],
    ["a GIF", () => flat(9, 9).gif().toBuffer()],
    ["a TIFF", () => flat(9, 9).tiff().toBuffer()],
    ["an AVIF", () => flat(9, 9).avif().toBuffer()],
    ["an empty file", () => Buffer.alloc(0)],
    ["the first 7 bytes of a PNG", () => files.png.subarray(0, 7)],
  ];
  it.each(others)("refuses %s for its type", async (_name, file) => {
    expect(await makePicture(await file())).toEqual({ ok: false, reason: "type" });
  });

  const page = latin1("<!doctype html><script>made up</script>".padEnd(400));
  const damaged: [string, () => Promise<Buffer> | Buffer][] = [
    ["a page that starts like a PNG", () => Buffer.concat([PNG_SIGNATURE, page])],
    ["a page that starts like a JPEG", () => Buffer.concat([files.jpeg.subarray(0, 4), page])],
    ["a page that starts like a WebP", () => Buffer.concat([files.webp.subarray(0, 12), page])],
    ["the first half of a PNG", () => files.png.subarray(0, files.png.length / 2)],
    ["the first half of a JPEG", () => files.jpeg.subarray(0, files.jpeg.length / 2)],
    ["the first half of a WebP", () => files.webp.subarray(0, files.webp.length / 2)],
    [
      "a PNG with other bytes inside its picture",
      async () => {
        const file = await noise(90, 60).png().toBuffer();
        const middle = Math.floor(file.length / 2);
        return file.fill(0x55, middle, middle + 20);
      },
    ],
  ];
  it.each(damaged)("refuses %s as unreadable", async (_name, file) => {
    expect(await makePicture(await file())).toEqual({ ok: false, reason: "unreadable" });
  });

  it("refuses a JPEG with 500 bytes missing, wherever they are missing", async () => {
    const file = await noise(400, 300).jpeg().toBuffer();
    const scan = file.indexOf(Buffer.from([0xff, 0xda])) + 14;
    for (const part of [0.1, 0.5, 0.9]) {
      const at = Math.round(scan + (file.length - scan - 502) * part);
      const cut = Buffer.concat([file.subarray(0, at), file.subarray(at + 500)]);
      expect(await makePicture(cut), `${part}`).toEqual({ ok: false, reason: "unreadable" });
    }
    expect((await makePicture(file)).ok).toBe(true);
  });

  it("takes in the photo of a Samsung phone, with a field that the reader alone refuses", async () => {
    const file = Buffer.from(files.jpeg);
    const scan = file.indexOf(Buffer.from([0xff, 0xda]));
    file.set([0, 0, 0], scan + 2 + file.readUInt16BE(scan + 2) - 3);
    await expect(sharp(file, { failOn: "warning" }).toBuffer()).rejects.toThrow(/SOS/);
    expect((await take(file)).sha256).toBe((await take(files.jpeg)).sha256);
  });

  it("refuses more than 50 million pixels before it reads one, and says so", async () => {
    const sized = (width: number, height: number) =>
      Buffer.concat([
        PNG_SIGNATURE,
        pngHeader(width, height),
        pngChunk("IDAT", deflateSync(Buffer.alloc(9))),
        pngChunk("IEND"),
      ]);
    expect(await makePicture(sized(10_000, 5_001))).toEqual({
      ok: false,
      reason: "too-many-pixels",
    });
    // Exactly 50 million is read, and this one then turns out to hold next to nothing.
    expect(await makePicture(sized(10_000, 5_000))).toEqual({ ok: false, reason: "unreadable" });
  });

  it("refuses a picture that is over the store's cap once it is made again", async () => {
    const made = await take(files.png);
    cap.bytes = made.bytes.byteLength;
    expect(await makePicture(files.png)).toEqual(made);
    cap.bytes = made.bytes.byteLength - 1;
    expect(await makePicture(files.png)).toEqual({ ok: false, reason: "too-large" });
  });

  it("gives a picture ten seconds, and one that takes longer is unreadable", async () => {
    const timeout = vi.spyOn(sharp.prototype as Sharp, "timeout");
    await take(files.png);
    expect(timeout.mock.calls).toEqual([[{ seconds: 10 }]]);
    vi.spyOn(sharp.prototype as Sharp, "toBuffer").mockRejectedValueOnce(
      new Error("timeout: 43% complete"),
    );
    expect(await makePicture(files.png)).toEqual({ ok: false, reason: "unreadable" });
  });
});

describe("the picture is drawn again", () => {
  const WORDS = "made-up-words";
  const exif = exifBlock(6, `${WORDS} of a camera`);
  const note = latin1(`${WORDS} in a note`);
  const about = latin1(`<x:xmpmeta xmlns:x="adobe:ns:meta/">${WORDS}</x:xmpmeta>`);
  const behind = latin1(`${WORDS} behind the end`);
  /** Each kind with an Exif block (text, place, preview, a turn by 90 degrees), XMP, notes and a tail. */
  const talking = {
    png: () =>
      Buffer.concat([
        pngWith(
          files.png,
          pngChunk("eXIf", exif),
          pngChunk("iTXt", Buffer.concat([latin1("XML:com.adobe.xmp\0\0\0\0\0"), about])),
          pngChunk("tEXt", Buffer.concat([latin1("Comment\0"), note])),
        ),
        behind,
      ]),
    jpeg: () =>
      Buffer.concat([
        jpegWith(
          files.jpeg,
          jpegSegment(0xe1, Buffer.concat([latin1("Exif\0\0"), exif])),
          jpegSegment(0xe1, Buffer.concat([latin1("http://ns.adobe.com/xap/1.0/\0"), about])),
          jpegSegment(0xfe, note),
        ),
        behind,
      ]),
    webp: () =>
      Buffer.concat([
        webpOf(
          webpExtended(WEBP_FLAGS.exif | WEBP_FLAGS.xmp, 90, 60),
          chunksOf(files.webp),
          riffChunk("EXIF", exif),
          riffChunk("XMP ", about),
          riffChunk("NOTE", note),
        ),
        behind,
      ]),
  };

  it.each(KINDS)("keeps no word of a %s: camera, place, preview, notes, tail", async (kind) => {
    const file = talking[kind]();
    expect(file.toString("latin1").split(WORDS)).toHaveLength(5);
    const made = await take(file);
    expect(Buffer.from(made.bytes).includes(WORDS)).toBe(false);
    // Nothing but the picture is in the file, so nothing is there in a packed form either.
    expect(typesOf(made.bytes)).toEqual(["VP8 "]);
  });

  it.each(KINDS)("turns a %s upright that was stored lying on its side", async (kind) => {
    const made = await take(talking[kind]());
    expect([made.width, made.height]).toEqual([60, 90]);
    near(await pixel(made.bytes, 30, 10), RED);
    near(await pixel(made.bytes, 30, 80), BLUE);
  });

  it.each([
    ["a wide one", [3000, 1500], [2048, 1024]],
    ["a high one", [1200, 2400], [1024, 2048]],
    ["one at the bound", [2048, 20], [2048, 20]],
    ["a small one, which is never enlarged", [100, 50], [100, 50]],
  ])("fits %s into 2,048 x 2,048", async (_name, [width = 0, height = 0], size) => {
    const made = await take(await flat(width, height).png().toBuffer());
    expect([made.width, made.height]).toEqual(size);
    const { width: w, height: h } = await sharp(made.bytes).metadata();
    expect([w, h]).toEqual(size);
  });

  it("is WebP at quality 85", async () => {
    const file = await noise(200, 100).png().toBuffer();
    const wanted = await sharp(file).webp({ quality: 85 }).toBuffer();
    expect(Buffer.from((await take(file)).bytes).equals(wanted)).toBe(true);
  });

  it("stays see-through where it was", async () => {
    const half = sharp({ create: { width: 40, height: 40, channels: 4, background: "#33aa7780" } });
    const made = await take(await half.png().toBuffer());
    expect(typesOf(made.bytes)).toEqual(["VP8X", "ALPH", "VP8 "]);
    near(await pixel(made.bytes, 20, 20), [51, 170, 119, 128]);
  });

  // Measured: 16 bits with a profile came out as 212, 61, 52 in place of 230, 40, 40.
  const bits8 = () => flat(40, 40, "#e62828");
  const bits16 = () => bits8().toColourspace("rgb16");
  const red = [230, 40, 40, 255];
  const coloured: [string, () => Sharp, number[]][] = [
    ["8 bits", () => bits8().png(), red],
    ["8 bits and a wide colour profile", () => bits8().withIccProfile("p3").png(), red],
    ["16 bits", () => bits16().png(), red],
    ["16 bits and an sRGB profile", () => bits16().withIccProfile("srgb").png(), red],
    ["16 bits and a wide colour profile", () => bits16().withIccProfile("p3").png(), red],
    ["grey", () => flat(40, 40, "#777777").toColourspace("b-w").png(), [119, 119, 119, 255]],
  ];
  it.each(coloured)("has the colours it had, with %s", async (_name, file, wanted) => {
    const made = await take(await file().toBuffer());
    near(await pixel(made.bytes, 20, 20), wanted);
    expect(typesOf(made.bytes)).toEqual(["VP8 "]);
  });

  it("has the colours that any reader sees in a picture of four inks", async () => {
    const inks = await flat(40, 40, "#b46450")
      .toColourspace("cmyk")
      .jpeg({ quality: 100 })
      .toBuffer();
    const made = await take(inks);
    near(await pixel(made.bytes, 20, 20), await pixel(inks, 20, 20));
    expect(typesOf(made.bytes)).toEqual(["VP8 "]);
  });
});

describe("a small file cannot make the server work for long", () => {
  /** How long the making took, and by how much the memory of this process grew at most. */
  const measured = async (file: Buffer) => {
    const before = process.memoryUsage().rss;
    let most = before;
    const watch = setInterval(() => (most = Math.max(most, process.memoryUsage().rss)), 5);
    const start = performance.now();
    const made = await makePicture(file);
    const ms = performance.now() - start;
    clearInterval(watch);
    return { made, ms, megabytes: (Math.max(most, process.memoryUsage().rss) - before) / 1e6 };
  };

  it(
    "a PNG of 200 KB that holds 200 MB of packed text: read, with less than 100 MB",
    async () => {
      const file = pngWith(files.png, ...packedTexts(4));
      expect(file.length).toBeLessThan(250_000);
      const { made, megabytes } = await measured(file);
      expect(taken(made).sha256).toBe((await take(files.png)).sha256);
      expect(megabytes).toBeLessThan(100);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "a JPEG with 700 scans of 49 million pixels: refused, in less than a second",
    async () => {
      const file = manyScansJpeg(7000, 700);
      expect(file.length).toBeLessThan(4_000_000);
      const { made, ms } = await measured(file);
      expect(made).toEqual({ ok: false, reason: "unreadable" });
      expect(ms).toBeLessThan(1_000);
    },
    HEAVY_TIMEOUT,
  );

  it.each([
    ["one behind the other", false],
    ["one inside the other", true],
  ])(
    "a WebP with 60,000 frames, %s: its first frame, in less than a second",
    async (_name, nested) => {
      const pixels = { width: 1, height: 1, channels: 4 as const, background: "#33aa77ff" };
      const dot = await sharp({ create: pixels }).webp({ lossless: true }).toBuffer();
      const file = manyFramesWebp(chunksOf(dot), 60_000, nested);
      expect(file.length).toBeLessThan(4_000_000);
      const { made, ms } = await measured(file);
      expect([taken(made).width, taken(made).height]).toEqual([64, 64]);
      expect(ms).toBeLessThan(1_000);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "a PNG of 100 KB that is 1 pixel wide and 50 million high: refused, in less than a second",
    async () => {
      // 8 bit grey: each row is its filter byte and one pixel.
      const header = Buffer.alloc(13);
      header.writeUInt32BE(1, 0);
      header.writeUInt32BE(49_999_999, 4);
      header[8] = 8;
      const file = Buffer.concat([
        PNG_SIGNATURE,
        pngChunk("IHDR", header),
        pngChunk("IDAT", deflateSync(Buffer.alloc(2 * 49_999_999))),
        pngChunk("IEND"),
      ]);
      expect(file.length).toBeLessThan(110_000);
      const { made, ms } = await measured(file);
      expect(made).toEqual({ ok: false, reason: "unreadable" });
      expect(ms).toBeLessThan(1_000);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "a PNG of 1 KB whose colour profile lists 8,000 steps: read without it, in less than a second",
    async () => {
      const wide = await sharp(await flat(9, 9).withIccProfile("p3").png().toBuffer()).metadata();
      const profile = stepsProfile(wide.icc ?? Buffer.alloc(0), 8_000);
      const file = pngWith(files.png, pngProfile(profile));
      expect(file.length).toBeLessThan(files.png.length + 1_000);
      const { made, ms } = await measured(file);
      expect(taken(made).sha256).toBe((await take(files.png)).sha256);
      expect(ms).toBeLessThan(1_000);
    },
    HEAVY_TIMEOUT,
  );
});

describe("the reader is set up again for every picture", () => {
  const opens = (file: Buffer) =>
    sharp(file)
      .metadata()
      .then(
        () => true,
        () => false,
      );

  it("reads three kinds and no other, whatever another part of the process switched on", async () => {
    const gif = await flat(9, 9).gif().toBuffer();
    const svg = latin1('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>');
    sharp.unblock({ operation: ["VipsForeignLoad"] });
    expect([await opens(gif), await opens(svg)]).toEqual([true, true]);
    await take(files.png);
    expect([await opens(gif), await opens(svg)]).toEqual([false, false]);
    for (const kind of KINDS) expect(await opens(files[kind]), kind).toBe(true);
    sharp.unblock({ operation: ["VipsForeignLoad"] });
  });

  it("works on one thread and keeps nothing for later", async () => {
    sharp.concurrency(3);
    sharp.cache(true);
    expect(sharp.cache().memory.max).toBeGreaterThan(0);
    await take(files.png);
    expect(sharp.concurrency()).toBe(1);
    expect(sharp.cache()).toMatchObject({
      memory: { max: 0 },
      files: { max: 0 },
      items: { max: 0 },
    });
  });

  it("draws one picture at a time, in the order they came", async () => {
    const lengths: number[] = [];
    const note = (length: number) => lengths.push(length);
    sharp.queue.on("change", note);
    const kinds = [...KINDS, ...KINDS];
    const alone = await Promise.all(KINDS.map((kind) => take(files[kind])));
    const made = await Promise.all(kinds.map((kind) => take(files[kind])));
    sharp.queue.off("change", note);
    expect(made).toEqual([...alone, ...alone]);
    expect(lengths.length).toBeGreaterThanOrEqual(9);
    expect(Math.max(...lengths)).toBe(1);
  });

  it("goes on with the next picture after one that is refused and after one that breaks", async () => {
    const all = await Promise.allSettled([
      makePicture(latin1("no picture")),
      makePicture(null as unknown as Uint8Array),
      makePicture(files.png),
    ]);
    expect(all.map(({ status }) => status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
    expect(all[2]).toMatchObject({ value: { ok: true, width: 90 } });
  });
});

// "One module", as for the S3 client (logo-storage.test.ts). The closed list of forms the scan finds:
// (a) a single-line `import sharp from "sharp"`, (b) the same broken over several lines, (c) a
// side-effect `import "sharp"`, (d) a dynamic `import("sharp")`, (e) `export { x } from "sharp"`,
// (f) `require("sharp")` and (g) a path inside the package. The word alone is not enough: `"sharp"` is
// also the name of a corner in the design system. A specifier built by joining strings is not claimed.
const FORMS = {
  "a single-line import": `import sharp from "sharp";`,
  "a multi-line import": `import {\n  cache,\n  concurrency,\n} from "sharp";`,
  "a side-effect import": `import "sharp";`,
  "a dynamic import()": `const { default: sharp } = await import("sharp");`,
  "a dynamic import() over several lines": `const sharp = await import(\n  "sharp"\n);`,
  "an export ... from": `export { default } from "sharp";`,
  "a require()": `const sharp = require('sharp');`,
  "a path inside the package": `import sharp from "sharp/lib/index.js";`,
} as const;

const importsSharp = (text: string): boolean =>
  /\b(?:from|import|import\s*\(|require\s*\()\s*["'`]sharp["'`/]/.test(text);

const SOURCE = /\.(?:[cm]?[jt]sx?)$/;
const TEST = /\.test\.[cm]?[jt]sx?$/;
const SKIPPED_DIRS = new Set(["node_modules", ".next", "dist", "coverage", "test-results"]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return SKIPPED_DIRS.has(name) ? [] : sourceFiles(full);
    return SOURCE.test(name) && !TEST.test(name) ? [full] : [];
  });
}

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../..");

describe("one module", () => {
  it.each(Object.entries(FORMS))("the scan finds %s", (_form, text) => {
    expect(importsSharp(text)).toBe(true);
  });

  it.each([
    `const corner = "sharp";`,
    `import { sharp } from "./corners";`,
    `import type { Corner } from "@orivilo/sharp";`,
    `import { crisp } from "sharpen";`,
    `export const corners = ["sharp", "soft"];`,
  ])("the scan leaves %s alone", (text) => {
    expect(importsSharp(text)).toBe(false);
  });

  it("the scan reads every kind of source file and skips tests and installed packages", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "picture-scan-"));
    try {
      const names = ["a.ts", "b.tsx", "c.js", "d.jsx", "e.mjs", "f.cjs", "g.mts"];
      for (const name of [...names, "h.test.ts", "i.json"]) writeFileSync(path.join(dir, name), "");
      for (const skipped of SKIPPED_DIRS) {
        mkdirSync(path.join(dir, skipped));
        writeFileSync(path.join(dir, skipped, "j.ts"), "");
      }
      expect(sourceFiles(dir).map((file) => path.basename(file))).toEqual(names);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("holds: of every source file under apps and packages only picture.ts imports sharp", () => {
    const all = [
      ...sourceFiles(path.join(repo, "apps")),
      ...sourceFiles(path.join(repo, "packages")),
    ];
    expect(all.length).toBeGreaterThan(100);
    const found = all.filter((file) => importsSharp(readFileSync(file, "utf8")));
    expect(found.map((file) => path.relative(repo, file))).toEqual(["apps/web/server/picture.ts"]);
  });

  it("there is one sharp in the lockfile, the one Next.js brings: two would be two native libraries", () => {
    const lock = readFileSync(path.join(repo, "pnpm-lock.yaml"), "utf8");
    const app = JSON.parse(readFileSync(path.join(repo, "apps/web/package.json"), "utf8")) as {
      dependencies: Record<string, string>;
    };
    const packages = [...lock.matchAll(/^ {2}sharp@([^:(]+):$/gm)].map(([, version]) => version);
    expect(packages).toEqual([app.dependencies["sharp"]]);
  });
});
