import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { isSlowProfile, jpegParts, MAX_SCANS, pngParts, webpParts } from "./picture-parts";
import {
  chunksOf,
  exifBlock,
  JPEG_END,
  JPEG_START,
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
  webpFrame,
  webpLoop,
  webpOf,
} from "./picture-parts.fixtures";

// ORV-383 rows 2 and 3, tech notes section 2 step 2: what a file is made of, before any reader opens
// it. A refusal here is `null`. The files are made up; sharp makes and compares the ordinary ones.

const noise = (channels: 3 | 4 = 3) => {
  const [width, height] = [48, 32];
  return sharp(noiseBytes(width * height * channels), { raw: { width, height, channels } });
};
/** The colours of a picture, as any reader sees them. */
const colours = (file: Buffer) => sharp(file).toColourspace("srgb").raw().toBuffer();

const u8 = (...bytes: number[]) => Buffer.from(bytes);

/** The timeout of a test that builds a heavy file: the CI runner is far slower than one file here. */
const HEAVY_TIMEOUT = 60_000;

describe("a PNG", () => {
  const data = pngChunk("IDAT", u8(1, 2, 3));
  const more = pngChunk("IDAT", u8(4, 5));
  const end = pngChunk("IEND");
  const head = pngHeader(8, 8);
  const png = (...chunks: Buffer[]) => Buffer.concat([PNG_SIGNATURE, ...chunks]);

  it("keeps every chunk that the picture is drawn from, in its order", () => {
    const drawn = ["iCCP", "sRGB", "gAMA", "cHRM", "cICP", "eXIf", "PLTE", "tRNS"];
    const file = png(head, ...drawn.map((type) => pngChunk(type, u8(7))), data, more, end);
    expect(pngParts(file)).toEqual(file);
  });

  it.each(["tEXt", "zTXt", "iTXt", "tIME", "acTL", "fcTL", "fdAT", "prVt", "HIDE"])(
    "leaves a %s chunk out",
    (type) => {
      const file = png(head, pngChunk(type, u8(7)), data, pngChunk(type, u8(8)), more, end);
      expect(pngParts(file)).toEqual(png(head, data, more, end));
    },
  );

  it("keeps the first of two profiles and all of the picture data", () => {
    const [first, second] = [pngChunk("iCCP", u8(1)), pngChunk("iCCP", u8(2))];
    expect(pngParts(png(head, first, second, data, more, end))).toEqual(
      png(head, first, data, more, end),
    );
  });

  it("ends with its last chunk: what stands behind it is gone", () => {
    const file = png(head, data, end);
    expect(pngParts(Buffer.concat([file, pngChunk("IDAT", u8(9)), end]))).toEqual(file);
  });

  it.each([
    ["does not start with its header", png(data, head, end)],
    ["has no header", png(data, end)],
    ["has a second header", png(head, data, pngHeader(9, 9), end)],
    ["stops before its last chunk", png(head, data)],
    ["stops inside its last chunk", png(head, data, end).subarray(0, -1)],
    [
      "has a last chunk that says it is longer than the file",
      png(head, data, u8(0, 0, 0, 1), end.subarray(4)),
    ],
    ["is a signature and nothing else", png()],
    ["has a header of 12 bytes", png(pngChunk("IHDR", Buffer.alloc(12)), data, end)],
    ["has a header of 14 bytes", png(pngChunk("IHDR", Buffer.alloc(14)), data, end)],
    ["has an empty header and ends there", png(pngChunk("IHDR"))],
  ])("is refused when it %s", (_name, file) => {
    expect(pngParts(file)).toBeNull();
  });
});

describe("a JPEG", () => {
  const tables = jpegSegment(0xdb, [0, 1]);
  const frame = (mark = 0xc0) => jpegSegment(mark, [8, 0, 8, 0, 8, 1, 1, 0x11, 0]);
  /** One scan of one component, with the three numbers that a sequential reader takes as 0, 63 and 0. */
  const scan = (...numbers: number[]) =>
    Buffer.concat([
      jpegSegment(0xda, [1, 1, 0, ...(numbers.length ? numbers : [0, 63, 0])]),
      u8(0x12, 0xff, 0x00, 0x34),
    ]);
  const jpeg = (...parts: Buffer[]) => Buffer.concat([JPEG_START, ...parts, JPEG_END]);
  const again = (count: number) => Array.from({ length: count }, () => scan());

  it.each([0xc0, 0xc1, 0xc2])("stays as it is with a frame of kind %i", (mark) => {
    const file = jpeg(jpegSegment(0xe0, u8(74, 70, 73, 70)), tables, frame(mark), scan());
    expect(jpegParts(file)).toEqual(file);
  });

  it("stays as it is with restart marks inside a scan and fill bytes before any mark", () => {
    const restarts = Array.from({ length: 8 }, (_, n) => u8(0xff, 0xff, 0xd0 + n, 5));
    const fill = u8(0xff, 0xff);
    const file = jpeg(tables, fill, frame(), scan(), ...restarts, fill, scan(), fill);
    expect(jpegParts(file)).toEqual(file);
  });

  it("ends at its first end mark: what stands behind it is gone", () => {
    const file = jpeg(tables, frame(), scan());
    expect(jpegParts(Buffer.concat([file, scan(), JPEG_END]))).toEqual(file);
  });

  it("is not cut at the end mark of a small preview inside", () => {
    const file = jpeg(jpegSegment(0xe1, jpeg(tables, frame(), scan())), tables, frame(), scan());
    expect(jpegParts(file)).toEqual(file);
  });

  it("gets the three numbers of a scan set right where readers ignore them (Samsung phones)", () => {
    for (const mark of [0xc0, 0xc1]) {
      expect(jpegParts(jpeg(tables, frame(mark), scan(0, 0, 0), scan(1, 2, 3)))).toEqual(
        jpeg(tables, frame(mark), scan(), scan()),
      );
    }
  });

  it("keeps the three numbers of a progressive scan, which readers do use", () => {
    const file = jpeg(tables, frame(0xc2), scan(1, 5, 0x21));
    expect(jpegParts(file)).toEqual(file);
  });

  it("does not change the file it was given", () => {
    const file = jpeg(tables, frame(), scan(0, 0, 0));
    const before = Buffer.from(file);
    jpegParts(file);
    expect(file).toEqual(before);
  });

  it("may have 100 scans and not one more", () => {
    expect(MAX_SCANS).toBe(100);
    for (const mark of [0xc0, 0xc2]) {
      expect(jpegParts(jpeg(tables, frame(mark), ...again(100)))).not.toBeNull();
      expect(jpegParts(jpeg(tables, frame(mark), ...again(101)))).toBeNull();
    }
  });

  // A reader skips such a mark alone and goes on with the next byte, so scans behind it would be hidden
  // from the count above. Measured: 400 scans behind `ff 01` cost the reader 4 seconds.
  it.each([0x00, 0x01, 0x4f, 0xbf, 0xd0, 0xd7, 0xd8])(
    "is refused with a mark that has no length between its parts: %i",
    (mark) => {
      const hidden = Buffer.concat(again(101));
      const behindFrame = jpeg(tables, frame(), jpegSegment(mark, hidden), scan());
      const withFrame = jpeg(tables, jpegSegment(mark, Buffer.concat([frame(), hidden])), scan());
      expect(jpegParts(behindFrame)).toBeNull();
      expect(jpegParts(withFrame)).toBeNull();
    },
  );

  it.each([
    ["has no scan", jpeg(tables, frame())],
    ["has no end mark", jpeg(tables, frame(), scan()).subarray(0, -2)],
    ["ends inside a segment", Buffer.concat([JPEG_START, tables.subarray(0, -1)])],
    ["ends inside the length of a segment", Buffer.concat([JPEG_START, tables.subarray(0, 3)])],
    ["ends inside the head of a scan", Buffer.concat([JPEG_START, frame(), scan().subarray(0, 9)])],
    ["ends behind a segment", Buffer.concat([JPEG_START, tables])],
    ["has a segment shorter than its own length", jpeg(u8(0xff, 0xdb, 0, 1), frame(), scan())],
    ["has bytes between two segments", jpeg(tables, u8(1), frame(), scan())],
    ["has a scan before its frame", jpeg(tables, scan(), frame(), scan())],
    ["has two frames", jpeg(tables, frame(), frame(), scan())],
    ["has a lossless frame", jpeg(tables, frame(0xc3), scan())],
    ["has a frame of an arithmetic coder", jpeg(tables, frame(0xc9), scan())],
    ["has a scan head without its three numbers", jpeg(frame(), jpegSegment(0xda, [1, 1, 0]))],
    ["has a scan head that is too long", jpeg(frame(), jpegSegment(0xda, [1, 1, 0, 0, 63, 0, 0]))],
    ["has an empty scan head", jpeg(frame(), jpegSegment(0xda, []))],
  ])("is refused when it %s", (_name, file) => {
    expect(jpegParts(file)).toBeNull();
  });

  it("may name up to four components in a scan head", () => {
    const four = jpegSegment(0xda, [4, 1, 0, 2, 0, 3, 0, 4, 0, 0, 63, 0]);
    const file = jpeg(tables, frame(), four);
    expect(jpegParts(file)).toEqual(file);
  });
});

describe("a WebP", () => {
  const { exif, moves, profile, seeThrough, xmp } = WEBP_FLAGS;
  const picture = riffChunk("VP8 ", u8(1, 2, 3));
  const lossless = riffChunk("VP8L", u8(1, 2, 3, 4));
  const alpha = riffChunk("ALPH", u8(5));

  it.each([
    ["one plain picture", webpOf(picture)],
    ["one lossless picture", webpOf(lossless)],
    [
      "a profile, see-through parts and a turn",
      webpOf(
        webpExtended(profile | seeThrough | exif, 8, 8),
        riffChunk("ICCP", u8(7)),
        alpha,
        picture,
        riffChunk("EXIF", u8(8)),
      ),
    ],
    [
      "a first frame",
      webpOf(webpExtended(moves, 8, 8), webpLoop(), webpFrame(8, 8, alpha, picture)),
    ],
  ])("stays as it is with %s", (_name, file) => {
    expect(webpParts(file)).toEqual(file);
  });

  it("leaves out XMP, chunks nobody knows and the second of each kind", () => {
    const head = webpExtended(xmp, 8, 8);
    const [note, about] = [riffChunk("NOTE", u8(1)), riffChunk("XMP ", u8(2))];
    expect(webpParts(webpOf(head, note, picture, about, riffChunk("VP8 ", u8(9)), head))).toEqual(
      webpOf(head, picture),
    );
  });

  it("keeps the first frame of a moving picture and nothing else that moves", () => {
    const head = [webpExtended(moves, 8, 8), webpLoop()];
    const [first, second] = [webpFrame(8, 8, lossless), webpFrame(8, 8, picture)];
    expect(webpParts(webpOf(...head, first, second, second))).toEqual(webpOf(...head, first));
  });

  // The format's own reader goes on inside a frame where the frame's picture ends, so frames that lie
  // there count as frames of the file. Measured: 20,000 of them are 20,000 pages.
  it("keeps the picture of a frame, once, and nothing else that lies in it", () => {
    const head = [webpExtended(moves, 8, 8), webpLoop()];
    const inner = webpFrame(8, 8, picture);
    const note = riffChunk("NOTE", u8(1));
    expect(
      webpParts(webpOf(...head, webpFrame(8, 8, note, alpha, picture, inner, picture, inner))),
    ).toEqual(webpOf(...head, webpFrame(8, 8, alpha, picture)));
  });

  it("ends where its head says: what stands behind it is gone", () => {
    const file = webpOf(picture);
    expect(webpParts(Buffer.concat([file, riffChunk("ICCP", u8(1))]))).toEqual(file);
  });

  it.each([
    ["lost its last chunk", webpOf(picture, riffChunk("EXIF", u8(1, 2))).subarray(0, -10)],
    ["ends inside the head of a chunk", webpOf(picture, u8(86, 80, 56, 76))],
    [
      "has a chunk that says it is longer than the file",
      webpOf(Buffer.from("VP8 \xff\0\0\0abcd", "latin1")),
    ],
    ["misses the byte that makes a length even", webpOf(picture.subarray(0, -1))],
    ["has a frame too short for its own head", webpOf(riffChunk("ANMF", Buffer.alloc(14)))],
    ["has a frame whose parts do not add up", webpOf(webpFrame(8, 8, picture.subarray(0, -2)))],
  ])("is refused when it %s", (_name, file) => {
    expect(webpParts(file)).toBeNull();
  });
});

describe("a colour profile", () => {
  let plain: Buffer;
  beforeAll(async () => {
    const file = await noise().withIccProfile("p3").png().toBuffer();
    plain = (await sharp(file).metadata()).icc ?? Buffer.alloc(0);
  });

  it("is an ordinary one without a list of steps", () => {
    expect(plain.length).toBeGreaterThan(400);
    expect(isSlowProfile(plain)).toBe(false);
    expect(isSlowProfile(stepsProfile(plain, 1, "A2B0"))).toBe(false);
    expect(isSlowProfile(stepsProfile(plain, 1, "D2B4"))).toBe(false);
  });

  it.each(["D2B0", "D2B1", "D2B2", "D2B3"])("is a slow one with a %s tag", (name) => {
    expect(isSlowProfile(stepsProfile(plain, 1, name))).toBe(true);
  });

  it("is looked at where its tags are listed: the first row and the hundredth, not behind it", () => {
    const rows = (at: number) => {
      const file = Buffer.alloc(3000);
      file.write("D2B0", 132 + at * 12, "latin1");
      return file;
    };
    expect(isSlowProfile(rows(0))).toBe(true);
    expect(isSlowProfile(rows(99))).toBe(true);
    expect(isSlowProfile(rows(100))).toBe(false);
  });

  it("may be too short to list anything", () => {
    expect(isSlowProfile(Buffer.alloc(0))).toBe(false);
    expect(isSlowProfile(plain.subarray(0, 100))).toBe(false);
  });
});

describe("an ordinary picture looks the same", () => {
  /** An Exif block with a small preview inside, upright. */
  const exif = exifBlock(1, "a camera");
  const app1 = jpegSegment(0xe1, Buffer.concat([Buffer.from("Exif\0\0", "latin1"), exif]));

  const pngs: [string, () => Promise<Buffer>][] = [
    ["plain", () => noise().png().toBuffer()],
    ["see-through", () => noise(4).png().toBuffer()],
    ["with a palette", () => noise().png({ palette: true }).toBuffer()],
    ["with a colour profile", () => noise().withIccProfile("p3").png().toBuffer()],
    ["interlaced", () => noise().png({ progressive: true }).toBuffer()],
    ["with 16 bits", () => noise().toColourspace("rgb16").png().toBuffer()],
    [
      "with a small preview and a text inside",
      async () =>
        pngWith(
          await noise().png().toBuffer(),
          pngChunk("eXIf", exif),
          pngChunk("tEXt", Buffer.from("Comment\0made up", "latin1")),
        ),
    ],
  ];
  it.each(pngs)("a PNG, %s", async (_name, make) => {
    const file = await make();
    const parts = pngParts(file);
    expect(parts).not.toBeNull();
    expect(await colours(parts as Buffer)).toEqual(await colours(file));
  });

  const jpegs: [string, () => Promise<Buffer>][] = [
    ["plain", () => noise().jpeg().toBuffer()],
    ["progressive", () => noise().jpeg({ progressive: true }).toBuffer()],
    ["with a colour profile", () => noise().withIccProfile("p3").jpeg().toBuffer()],
    ["with four inks", () => noise().toColourspace("cmyk").jpeg().toBuffer()],
    ["grey", () => noise().greyscale().jpeg().toBuffer()],
    ["with a small preview inside", async () => jpegWith(await noise().jpeg().toBuffer(), app1)],
  ];
  it.each(jpegs)("a JPEG, %s, byte for byte", async (_name, make) => {
    const file = await make();
    expect(jpegParts(file)).toEqual(file);
  });

  const webps: [string, () => Promise<Buffer>][] = [
    ["plain", () => noise().webp().toBuffer()],
    ["lossless", () => noise().webp({ lossless: true }).toBuffer()],
    ["see-through", () => noise(4).webp().toBuffer()],
    ["with a colour profile", () => noise().withIccProfile("p3").webp().toBuffer()],
  ];
  it.each(webps)("a WebP, %s, byte for byte", async (_name, make) => {
    const file = await make();
    expect(webpParts(file)).toEqual(file);
  });
});

describe("the hostile files", () => {
  const dot = async () => {
    const pixel = { width: 1, height: 1, channels: 4 as const, background: "#33aa7780" };
    return chunksOf(await sharp({ create: pixel }).webp({ lossless: true }).toBuffer());
  };

  it(
    "a PNG with packed texts loses them",
    async () => {
      const png = await noise().png().toBuffer();
      expect(pngParts(pngWith(png, ...packedTexts(4)))).toEqual(pngParts(png));
    },
    HEAVY_TIMEOUT,
  );

  // The reader's time grows with the rows, and neither the pixel bound nor its timer stops it in time:
  // 1 x 49,999,999 in 97 KB held it for 12 to 19 seconds. A JPEG cannot say more than 65,535.
  it.each([
    ["wide", 65_536, 1],
    ["high", 1, 65_536],
  ])("a PNG that is too %s is refused, and one a pixel less is not", (_name, width, height) => {
    const png = (w: number, h: number) =>
      Buffer.concat([PNG_SIGNATURE, pngHeader(w, h), pngChunk("IDAT", u8(1)), pngChunk("IEND")]);
    expect(pngParts(png(width, height))).toBeNull();
    const within = png(Math.min(width, 65_535), Math.min(height, 65_535));
    expect(pngParts(within)).toEqual(within);
  });

  it("a JPEG with 700 scans is refused", () => {
    expect(jpegParts(manyScansJpeg(64, 100))).not.toBeNull();
    expect(jpegParts(manyScansJpeg(64, 700))).toBeNull();
  });

  it.each([
    ["one behind the other", false],
    ["one inside the other", true],
  ])("a WebP of 1,000 frames, %s, keeps one", async (_name, nested) => {
    const file = manyFramesWebp(await dot(), 1000, nested);
    expect((await sharp(file).metadata()).pages).toBe(1000);
    const parts = webpParts(file);
    expect(parts).toEqual(manyFramesWebp(await dot(), 1, nested));
    expect((await sharp(parts as Buffer).metadata()).pages).toBe(1);
  });

  it("a PNG with a slow profile keeps it, and the profile is found by its tag", async () => {
    const file = await noise().withIccProfile("p3").png().toBuffer();
    const profile = (await sharp(file).metadata()).icc ?? Buffer.alloc(0);
    const png = await noise().png().toBuffer();
    const parts = pngParts(pngWith(png, pngProfile(stepsProfile(profile, 1))));
    const { icc } = await sharp(parts as Buffer).metadata();
    expect(isSlowProfile(icc ?? Buffer.alloc(0))).toBe(true);
  });
});
