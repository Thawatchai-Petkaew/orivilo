import "server-only";
import { createHash } from "node:crypto";
import { IMAGE_MAX_BYTES, mediaTypeOf } from "@orivilo/intent-engine";
import sharp, { type Sharp } from "sharp";
import { isSlowProfile, jpegParts, pngParts, webpParts } from "./picture-parts";

/**
 * The one module that opens a picture a person sent (ORV-383 tech notes section 2), and the only file
 * that imports `sharp` (the test "one module"). A picture is judged by its content alone: this takes no
 * name and no type from a caller. It is drawn again as WebP, so no byte that was sent is stored, and
 * what a camera or an editor leaves in a file (the place, the camera, a preview, notes) is gone.
 */

/** Why a file is not taken in: not one of the three kinds, damaged, or too large in one of two ways. */
export type PictureRefusal = "type" | "unreadable" | "too-many-pixels" | "too-large";

export type MadePicture =
  | { ok: true; bytes: Uint8Array; width: number; height: number; sha256: string }
  | { ok: false; reason: PictureRefusal };

const MAX_SIDE = 2_048;

const PARTS = { "image/png": pngParts, "image/jpeg": jpegParts, "image/webp": webpParts } as const;

/**
 * `parts` with the three readers we need and every other one off, on one thread and with no cache. These
 * settings are the whole process's and Next.js's own picture optimizer changes them, so they are set
 * again before every open. Nothing is read yet when this returns.
 */
function open(parts: Buffer, ignoreIcc = false): Sharp {
  sharp.concurrency(1);
  sharp.cache(false);
  sharp.block({ operation: ["VipsForeignLoad"] });
  sharp.unblock({
    operation: [
      "VipsForeignLoadJpegBuffer",
      "VipsForeignLoadPngBuffer",
      "VipsForeignLoadWebpBuffer",
    ],
  });
  return sharp(parts, {
    limitInputPixels: 50_000_000,
    failOn: "warning",
    animated: false,
    ignoreIcc,
  });
}

async function make(file: Uint8Array): Promise<MadePicture> {
  const type = mediaTypeOf(file);
  if (type === null) return { ok: false, reason: "type" };
  const parts = PARTS[type](Buffer.from(file.buffer, file.byteOffset, file.byteLength));
  if (parts === null) return { ok: false, reason: "unreadable" };
  try {
    const { icc, space } = await open(parts).metadata();
    const picture = open(parts, icc !== undefined && isSlowProfile(icc))
      .timeout({ seconds: 10 })
      .autoOrient()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85 });
    // Without this a picture of 16 bits with a colour profile comes out in other colours.
    if (space === "rgb16") picture.pipelineColourspace("srgb");
    const { data, info } = await picture.toBuffer({ resolveWithObject: true });
    if (data.byteLength > IMAGE_MAX_BYTES) return { ok: false, reason: "too-large" };
    const sha256 = createHash("sha256").update(data).digest("hex");
    return { ok: true, bytes: data, width: info.width, height: info.height, sha256 };
  } catch (error) {
    // The reader has one kind of error for everything, a picture that takes over 10 seconds included.
    const tooMany = error instanceof Error && error.message.includes("pixel limit");
    return { ok: false, reason: tooMany ? "too-many-pixels" : "unreadable" };
  }
}

let last = Promise.resolve();

/**
 * One picture at a time in one server instance: drawing a large one takes the process to about 720 MB.
 * That is the most measured (on a Mac, from 93 MB, in under 1.5 s) with the pixel bound and the bound on
 * a PNG's side: a PNG of 65,535 x 762 in 16 bits, interlaced, with a colour profile.
 */
export function makePicture(file: Uint8Array): Promise<MadePicture> {
  const made = last.then(() => make(file));
  // The next one starts after this one ends, however it ends, and nothing here holds on to its bytes.
  const done = () => undefined;
  last = made.then(done, done);
  return made;
}
