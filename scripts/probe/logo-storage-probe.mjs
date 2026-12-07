#!/usr/bin/env node
// ORV-340 (ORV-339 tech notes section 8.4): the staging storage probe. Does the S3 access key pair
// reach the private bucket `logo-drafts` from a server, with the client the app uses?
//
// Not part of `pnpm test`: run by hand, once, after the owner's steps of tech notes section 2.6
// (the S3 connection on, one key pair, the bucket), with the four variables from an uncommitted
// local env file that Node reads for this one run:
//
//   node --env-file=<an uncommitted file outside git> scripts/probe/logo-storage-probe.mjs
//
// It does one put of a 1 by 1 PNG under `probe/<random UUID>`, one get, and compares the SHA-256 of
// what it sent with what came back. It prints `ok` or the name of the step that failed, and never
// the endpoint, the keys, the region or the key of the object. It reads no env file itself, writes
// no file, deletes nothing (the object stays; no row names it, so the app's route never reaches it)
// and sends nothing anywhere but the endpoint the variables name. Without all four variables it
// exits before any request. The result goes on the ORV-340 card before slice S3 starts.
import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";

const VARIABLES = [
  "SUPABASE_S3_ENDPOINT",
  "SUPABASE_S3_REGION",
  "SUPABASE_S3_ACCESS_KEY_ID",
  "SUPABASE_S3_SECRET_ACCESS_KEY",
];
const BUCKET = "logo-drafts";
const TIMEOUT_MS = 10_000;
// A 1 by 1 RGB PNG (one black pixel): a signature, IHDR, one IDAT and IEND, each chunk's CRC checked.
const PNG = Buffer.from(
  "89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c49444154789c63606060000000040001f61738550000000049454e44ae426082",
  "hex",
);

const missing = VARIABLES.filter((name) => (process.env[name] ?? "").trim() === "");
if (missing.length > 0) {
  console.error(`missing: ${missing.join(", ")}`);
  process.exit(2);
}

// The client is installed for apps/web only: resolve it from there, as the app does.
const { S3Client, PutObjectCommand, GetObjectCommand } = createRequire(
  new URL("../../apps/web/package.json", import.meta.url),
)("@aws-sdk/client-s3");

const client = new S3Client({
  endpoint: process.env.SUPABASE_S3_ENDPOINT,
  region: process.env.SUPABASE_S3_REGION,
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.SUPABASE_S3_ACCESS_KEY_ID,
    secretAccessKey: process.env.SUPABASE_S3_SECRET_ACCESS_KEY,
  },
  maxAttempts: 1,
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const Key = `probe/${randomUUID()}`;

/** Runs one step; on failure prints the step's name only, never the error, which may name the endpoint. */
async function step(name, work) {
  try {
    return await work();
  } catch {
    console.log(`failed: ${name}`);
    process.exit(1);
  }
}

await step("put", () =>
  client.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key,
      Body: PNG,
      ContentType: "image/png",
      ContentLength: PNG.byteLength,
    }),
    { abortSignal: AbortSignal.timeout(TIMEOUT_MS) },
  ),
);
const got = await step("get", async () => {
  const out = await client.send(new GetObjectCommand({ Bucket: BUCKET, Key }), {
    abortSignal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return Buffer.from(await out.Body.transformToByteArray());
});
if (sha(got) !== sha(PNG)) {
  console.log("failed: compare");
  process.exit(1);
}
console.log("ok");
