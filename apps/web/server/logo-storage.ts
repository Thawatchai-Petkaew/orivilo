import "server-only";
import { randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { requireEnv } from "@orivilo/db";

/**
 * The one module that reaches Supabase Storage (ORV-339 tech notes section 2.3, ORV-340). The server
 * holds one S3 access key pair, which reaches every object of every bucket of the project: the code
 * narrows what the pair is used for, not what it can do. So this module has one store for each bucket:
 * the logo drafts, with the write of one object and the read of one object, and the pictures that
 * people send (ORV-383), with the delete of one object as well. No store lists objects, and each is
 * used only after `withWorkspace` resolved the caller's workspace. No other file names a
 * `SUPABASE_S3_` variable or imports the S3 client (the test "one module"). No key, endpoint, object
 * key or byte reaches an error text from here: a caller logs which step failed and nothing else.
 */

export const LOGO_BUCKET = "logo-drafts";
export const PICTURE_BUCKET = "board-pictures";

export type LogoMediaType = "image/png" | "image/jpeg" | "image/webp";

/** `<workspaceId>/<UUID v4>`; only `logoKeyOf` makes one. */
export type LogoKey = string & { readonly logoKey: unique symbol };

/** `<workspaceId>/<UUID v4>`; only `pictureKeyOf` makes one. */
export type PictureKey = string & { readonly pictureKey: unique symbol };

/** The one time bound of a write, of a read and of a delete (tech notes section 6.5). */
export const STORAGE_TIMEOUT_MS = 10_000;

const VARIABLES = [
  "SUPABASE_S3_ENDPOINT",
  "SUPABASE_S3_REGION",
  "SUPABASE_S3_ACCESS_KEY_ID",
  "SUPABASE_S3_SECRET_ACCESS_KEY",
] as const;

/** A workspace id that can lead a key: no slash, no dot, no space, at most 64 characters. */
const WORKSPACE_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** True when all four variables hold text. Reads no value into any line. */
export function logoStorageConfigured(): boolean {
  return VARIABLES.every((name) => (process.env[name] ?? "").trim() !== "");
}

/** `workspaceId` must match `/^[A-Za-z0-9_-]{1,64}$/`, else this throws; the rest is `crypto.randomUUID()`. */
function keyOf(workspaceId: string): string {
  if (!WORKSPACE_ID.test(workspaceId)) throw new Error("A workspace id cannot lead a key.");
  return `${workspaceId}/${randomUUID()}`;
}
export const logoKeyOf = (workspaceId: string): LogoKey => keyOf(workspaceId) as LogoKey;
export const pictureKeyOf = (workspaceId: string): PictureKey => keyOf(workspaceId) as PictureKey;

export interface LogoStorage {
  /** One PutObject to `LOGO_BUCKET` with its type and length; 10 s abort; no retry. Throws on any failure. */
  put(key: LogoKey, bytes: Uint8Array, mediaType: LogoMediaType): Promise<void>;
  /** One GetObject; 10 s abort; reads at most `byteCount + 1` bytes and throws when the length differs. */
  get(key: string, byteCount: number): Promise<Uint8Array<ArrayBuffer>>;
}

export interface PictureStorage {
  /** As `LogoStorage`, to `PICTURE_BUCKET`, whose objects are all the server's own WebP. */
  put(key: PictureKey, bytes: Uint8Array): Promise<void>;
  get: LogoStorage["get"];
  /** One DeleteObject; 10 s abort; no retry. An object that is not there counts as removed; throws on any other failure. */
  remove(key: string): Promise<void>;
}

const isChunks = (body: unknown): body is AsyncIterable<Uint8Array> =>
  typeof body === "object" && body !== null && Symbol.asyncIterator in body;

function build(): S3Client {
  return new S3Client({
    endpoint: requireEnv("SUPABASE_S3_ENDPOINT"),
    region: requireEnv("SUPABASE_S3_REGION"),
    forcePathStyle: true,
    credentials: {
      accessKeyId: requireEnv("SUPABASE_S3_ACCESS_KEY_ID"),
      secretAccessKey: requireEnv("SUPABASE_S3_SECRET_ACCESS_KEY"),
    },
    // One attempt, so the time bounds of tech notes section 6.5 hold.
    maxAttempts: 1,
    // Checksum headers only where the operation requires one: the Supabase endpoint's support for
    // the newer default is not recorded anywhere (tech notes section 2.3; the staging probe shows it).
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}

let shared: S3Client | undefined;

/** Lazy: builds the S3 client on first use from the four variables; a missing one throws `MissingEnvError`. */
const client = (): S3Client => (shared ??= build());

async function putObject(
  bucket: string,
  key: string,
  bytes: Uint8Array,
  mediaType: LogoMediaType,
): Promise<void> {
  await client().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: bytes,
      ContentType: mediaType,
      ContentLength: bytes.byteLength,
    }),
    { abortSignal: AbortSignal.timeout(STORAGE_TIMEOUT_MS) },
  );
}

async function getObject(
  bucket: string,
  key: string,
  byteCount: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const signal = AbortSignal.timeout(STORAGE_TIMEOUT_MS);
  const out = await client().send(new GetObjectCommand({ Bucket: bucket, Key: key }), {
    abortSignal: signal,
  });
  const body: unknown = out.Body;
  if (!isChunks(body)) throw new Error("Storage gave no body.");
  const parts: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of body) {
    signal.throwIfAborted();
    total += chunk.byteLength;
    // One byte past the count is enough to know the object is not the one stored.
    if (total > byteCount) throw new Error("Storage gave more bytes than stored.");
    parts.push(chunk);
  }
  if (total !== byteCount) throw new Error("Storage gave fewer bytes than stored.");
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.byteLength;
  }
  return bytes;
}

export function logoStorage(): LogoStorage {
  return {
    put: (key, bytes, mediaType) => putObject(LOGO_BUCKET, key, bytes, mediaType),
    get: (key, byteCount) => getObject(LOGO_BUCKET, key, byteCount),
  };
}

export function pictureStorage(): PictureStorage {
  return {
    put: (key, bytes) => putObject(PICTURE_BUCKET, key, bytes, "image/webp"),
    get: (key, byteCount) => getObject(PICTURE_BUCKET, key, byteCount),
    async remove(key) {
      try {
        await client().send(new DeleteObjectCommand({ Bucket: PICTURE_BUCKET, Key: key }), {
          abortSignal: AbortSignal.timeout(STORAGE_TIMEOUT_MS),
        });
      } catch (error) {
        // Not `NotFound`: that is a 404 without a code, which says nothing about the object.
        if (!(error instanceof Error && error.name === "NoSuchKey")) throw error;
      }
    },
  };
}
