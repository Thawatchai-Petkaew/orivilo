import "server-only";
import { randomUUID } from "node:crypto";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { requireEnv } from "@orivilo/db";

/**
 * The one module that reaches Supabase Storage (ORV-339 tech notes section 2.3, ORV-340). The server
 * holds one S3 access key pair, which reaches every object of every bucket of the project: the code
 * narrows what the pair is used for, not what it can do. So this module has one bucket constant,
 * the write of one object and the read of one object, no delete and no list, and it is used only
 * after `withWorkspace` resolved the caller's workspace. No other file names a `SUPABASE_S3_`
 * variable or imports the S3 client (the test "one module"). No key, endpoint, object key or byte
 * reaches an error text from here: a caller logs which step failed and nothing else.
 */

export const LOGO_BUCKET = "logo-drafts";

export type LogoMediaType = "image/png" | "image/jpeg" | "image/webp";

/** `<workspaceId>/<UUID v4>`; only `logoKeyOf` makes one. */
export type LogoKey = string & { readonly logoKey: unique symbol };

/** The one time bound of a write and of a read (tech notes section 6.5). */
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
export function logoKeyOf(workspaceId: string): LogoKey {
  if (!WORKSPACE_ID.test(workspaceId)) throw new Error("A workspace id cannot lead a key.");
  return `${workspaceId}/${randomUUID()}` as LogoKey;
}

export interface LogoStorage {
  /** One PutObject to `LOGO_BUCKET` with its type and length; 10 s abort; no retry. Throws on any failure. */
  put(key: LogoKey, bytes: Uint8Array, mediaType: LogoMediaType): Promise<void>;
  /** One GetObject; 10 s abort; reads at most `byteCount + 1` bytes and throws when the length differs. */
  get(key: string, byteCount: number): Promise<Uint8Array<ArrayBuffer>>;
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
export function logoStorage(): LogoStorage {
  const client = () => (shared ??= build());
  return {
    async put(key, bytes, mediaType) {
      await client().send(
        new PutObjectCommand({
          Bucket: LOGO_BUCKET,
          Key: key,
          Body: bytes,
          ContentType: mediaType,
          ContentLength: bytes.byteLength,
        }),
        { abortSignal: AbortSignal.timeout(STORAGE_TIMEOUT_MS) },
      );
    },
    async get(key, byteCount) {
      const signal = AbortSignal.timeout(STORAGE_TIMEOUT_MS);
      const out = await client().send(new GetObjectCommand({ Bucket: LOGO_BUCKET, Key: key }), {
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
    },
  };
}
