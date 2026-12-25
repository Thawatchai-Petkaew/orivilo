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
import { MissingEnvError } from "@orivilo/db";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ORV-340 T20 (one module) and the Storage module's own contract (tech notes section 2.3). The S3
// client is a fake: no test reaches Storage or the network, and none waits on a timer (the abort
// signal of a call is a fake the test fires).

const seen = vi.hoisted(() => ({
  configs: [] as Record<string, unknown>[],
  sent: [] as { name: string; input: Record<string, unknown>; abortSignal: unknown }[],
  /** What the next `send` answers. */
  answer: (() => ({})) as (name: string, input: Record<string, unknown>) => unknown,
  failure: null as Error | null,
  uuids: [] as string[],
}));

vi.mock("server-only", () => ({}));
vi.mock("node:crypto", async (importOriginal) => {
  const real = await importOriginal<typeof import("node:crypto")>();
  return {
    ...real,
    randomUUID: () => {
      const made = real.randomUUID();
      seen.uuids.push(made);
      return made;
    },
  };
});
vi.mock("@aws-sdk/client-s3", () => {
  class Command {
    constructor(
      readonly name: string,
      readonly input: Record<string, unknown>,
    ) {}
  }
  return {
    PutObjectCommand: class extends Command {
      constructor(input: Record<string, unknown>) {
        super("put", input);
      }
    },
    GetObjectCommand: class extends Command {
      constructor(input: Record<string, unknown>) {
        super("get", input);
      }
    },
    DeleteObjectCommand: class extends Command {
      constructor(input: Record<string, unknown>) {
        super("remove", input);
      }
    },
    S3Client: class {
      constructor(config: Record<string, unknown>) {
        seen.configs.push(config);
      }
      async send(command: Command, options: { abortSignal?: unknown }) {
        seen.sent.push({
          name: command.name,
          input: command.input,
          abortSignal: options.abortSignal,
        });
        if (seen.failure) throw seen.failure;
        return seen.answer(command.name, command.input);
      }
    },
  };
});

const storage = await import("./logo-storage");

const ENV = {
  SUPABASE_S3_ENDPOINT: "https://storage.example.test/storage/v1/s3",
  SUPABASE_S3_REGION: "test-region-1",
  SUPABASE_S3_ACCESS_KEY_ID: "key-id-not-real",
  SUPABASE_S3_SECRET_ACCESS_KEY: "secret-not-real",
} as const;
const setEnv = () => {
  for (const [name, value] of Object.entries(ENV)) vi.stubEnv(name, value);
};
const UUID_V4 = "[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";

/** An async body of the given chunks, counting how many it handed out. */
const chunked = (chunks: Uint8Array[]) => {
  const handed = { count: 0 };
  return {
    handed,
    body: (async function* () {
      for (const chunk of chunks) {
        handed.count += 1;
        yield chunk;
      }
    })(),
  };
};

let timeouts: number[];
let fired: AbortController;
beforeEach(() => {
  seen.configs.length = 0;
  seen.sent.length = 0;
  seen.uuids.length = 0;
  seen.failure = null;
  seen.answer = () => ({});
  timeouts = [];
  fired = new AbortController();
  vi.spyOn(AbortSignal, "timeout").mockImplementation((ms: number) => {
    timeouts.push(ms);
    return fired.signal;
  });
  setEnv();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("the four variables", () => {
  it("is configured when all four hold text", () => {
    expect(storage.logoStorageConfigured()).toBe(true);
  });

  it.each(Object.keys(ENV))("is not configured without %s", (name) => {
    vi.stubEnv(name, "");
    expect(storage.logoStorageConfigured()).toBe(false);
  });

  it.each(Object.keys(ENV))("is not configured when %s is blank spaces", (name) => {
    vi.stubEnv(name, "   ");
    expect(storage.logoStorageConfigured()).toBe(false);
  });

  it("names the missing variable and never a value when the client is first used", async () => {
    vi.stubEnv("SUPABASE_S3_SECRET_ACCESS_KEY", "");
    const error = await storage
      .logoStorage()
      .put(storage.logoKeyOf("ws1"), new Uint8Array([1]), "image/png")
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(MissingEnvError);
    expect((error as MissingEnvError).variable).toBe("SUPABASE_S3_SECRET_ACCESS_KEY");
    expect(JSON.stringify(Object.values(ENV).map((v) => String(error).includes(v)))).not.toContain(
      "true",
    );
    expect(seen.configs).toHaveLength(0);
  });
});

describe("the key", () => {
  it("is the workspace id, a slash and a random UUID v4 from the cryptographic source", () => {
    const key = storage.logoKeyOf("ws_Abc-123");
    expect(key).toMatch(new RegExp(`^ws_Abc-123/${UUID_V4}$`));
    expect(seen.uuids).toEqual([key.slice("ws_Abc-123/".length)]);
  });

  it("is a new key every time", () => {
    expect(storage.logoKeyOf("ws1")).not.toBe(storage.logoKeyOf("ws1"));
  });

  it.each([
    ["a slash", "ws/evil"],
    ["a dot", "ws.1"],
    ["a space", "ws 1"],
    ["a backslash", "ws\\1"],
    ["no text", ""],
    ["65 characters", "a".repeat(65)],
    ["a letter outside the set", "wsé"],
  ])("refuses a workspace id with %s", (_name, id) => {
    expect(() => storage.logoKeyOf(id)).toThrow();
  });

  it.each([
    ["one character", "a"],
    ["64 characters", "a".repeat(64)],
    ["every allowed kind", "AZaz09_-"],
  ])("accepts a workspace id of %s", (_name, id) => {
    expect(storage.logoKeyOf(id).startsWith(`${id}/`)).toBe(true);
  });
});

describe("the client", () => {
  it("is built once, on first use, with path style, one attempt and checksums only where required", async () => {
    expect(seen.configs).toHaveLength(0);
    const s = storage.logoStorage();
    await s.put(storage.logoKeyOf("ws1"), new Uint8Array([1]), "image/png");
    await s.put(storage.logoKeyOf("ws1"), new Uint8Array([1]), "image/png");
    expect(seen.configs).toEqual([
      {
        endpoint: ENV.SUPABASE_S3_ENDPOINT,
        region: ENV.SUPABASE_S3_REGION,
        forcePathStyle: true,
        credentials: {
          accessKeyId: ENV.SUPABASE_S3_ACCESS_KEY_ID,
          secretAccessKey: ENV.SUPABASE_S3_SECRET_ACCESS_KEY,
        },
        maxAttempts: 1,
        requestChecksumCalculation: "WHEN_REQUIRED",
        responseChecksumValidation: "WHEN_REQUIRED",
      },
    ]);
  });

  it("builds nothing when the module loads, even with the variables set", async () => {
    vi.resetModules();
    const before = seen.configs.length;
    const fresh = await import("./logo-storage");
    expect(fresh.logoStorageConfigured()).toBe(true);
    fresh.logoStorage();
    expect(seen.configs.length).toBe(before);
  });

  it("offers a write and a read of one object and nothing else: no delete, no list", () => {
    expect(Object.keys(storage.logoStorage()).sort()).toEqual(["get", "put"]);
    expect(storage.LOGO_BUCKET).toBe("logo-drafts");
  });
});

describe("put", () => {
  it("sends one write to the bucket with the key, the bytes, the type and the length", async () => {
    const key = storage.logoKeyOf("ws1");
    const bytes = new Uint8Array([1, 2, 3, 4, 5]);
    await storage.logoStorage().put(key, bytes, "image/webp");
    expect(seen.sent).toEqual([
      {
        name: "put",
        input: {
          Bucket: "logo-drafts",
          Key: key,
          Body: bytes,
          ContentType: "image/webp",
          ContentLength: 5,
        },
        abortSignal: fired.signal,
      },
    ]);
    expect(timeouts).toEqual([10_000]);
  });

  it("throws when Storage fails and does not try again", async () => {
    seen.failure = new Error("denied");
    await expect(
      storage.logoStorage().put(storage.logoKeyOf("ws1"), new Uint8Array([1]), "image/png"),
    ).rejects.toThrow("denied");
    expect(seen.sent).toHaveLength(1);
  });
});

describe("get", () => {
  const key = "ws1/11111111-1111-4111-8111-111111111111";

  it("reads the one object by key and joins its chunks", async () => {
    const body = chunked([new Uint8Array([1, 2]), new Uint8Array([3]), new Uint8Array([4, 5])]);
    seen.answer = () => ({ Body: body.body });
    const bytes = await storage.logoStorage().get(key, 5);
    expect(Array.from(bytes)).toEqual([1, 2, 3, 4, 5]);
    expect(seen.sent).toEqual([
      { name: "get", input: { Bucket: "logo-drafts", Key: key }, abortSignal: fired.signal },
    ]);
    expect(timeouts).toEqual([10_000]);
  });

  it("stops at the first chunk that passes the stored length and keeps nothing", async () => {
    const body = chunked([new Uint8Array(3), new Uint8Array(3), new Uint8Array(3)]);
    seen.answer = () => ({ Body: body.body });
    await expect(storage.logoStorage().get(key, 5)).rejects.toThrow();
    expect(body.handed.count).toBe(2);
  });

  it("throws when the object is one byte longer", async () => {
    seen.answer = () => ({ Body: chunked([new Uint8Array(6)]).body });
    await expect(storage.logoStorage().get(key, 5)).rejects.toThrow();
  });

  it("throws when the object is one byte shorter", async () => {
    seen.answer = () => ({ Body: chunked([new Uint8Array(4)]).body });
    await expect(storage.logoStorage().get(key, 5)).rejects.toThrow();
  });

  it("throws when Storage gives no body", async () => {
    seen.answer = () => ({});
    await expect(storage.logoStorage().get(key, 5)).rejects.toThrow();
  });

  it("throws when the time bound fires while the body is read", async () => {
    seen.answer = () => ({
      Body: (async function* () {
        yield new Uint8Array(2);
        fired.abort();
        yield new Uint8Array(3);
      })(),
    });
    await expect(storage.logoStorage().get(key, 5)).rejects.toThrow();
  });

  it("throws when Storage fails and does not try again", async () => {
    seen.failure = new Error("missing");
    await expect(storage.logoStorage().get(key, 5)).rejects.toThrow("missing");
    expect(seen.sent).toHaveLength(1);
  });
});

// ORV-383 tech notes section 3: the second store, for the pictures that people send. It shares the
// client, the key form and the read above, and it is the only one that can take an object away.
describe("the store of the pictures that people send", () => {
  const key = "ws1/11111111-1111-4111-8111-111111111111";
  /** An error as the S3 client gives it: the storage server's code is its name. */
  const named = (name: string) => Object.assign(new Error("made up"), { name });

  it("has its own bucket, and a write, a read and a delete of one object: no list", () => {
    expect(storage.PICTURE_BUCKET).toBe("board-pictures");
    expect(Object.keys(storage.pictureStorage()).sort()).toEqual(["get", "put", "remove"]);
  });

  it("gives a picture a key of the workspace id, a slash and a random UUID v4", () => {
    const made = storage.pictureKeyOf("ws_Abc-123");
    expect(made).toMatch(new RegExp(`^ws_Abc-123/${UUID_V4}$`));
    expect(seen.uuids).toEqual([made.slice("ws_Abc-123/".length)]);
    for (const id of ["ws/evil", "ws.1", "ws 1", "", "a".repeat(65)]) {
      expect(() => storage.pictureKeyOf(id)).toThrow();
    }
  });

  it("writes one object, always as WebP", async () => {
    const made = storage.pictureKeyOf("ws1");
    const bytes = new Uint8Array([1, 2, 3]);
    await storage.pictureStorage().put(made, bytes);
    expect(seen.sent).toEqual([
      {
        name: "put",
        input: {
          Bucket: "board-pictures",
          Key: made,
          Body: bytes,
          ContentType: "image/webp",
          ContentLength: 3,
        },
        abortSignal: fired.signal,
      },
    ]);
    expect(timeouts).toEqual([10_000]);
  });

  it("reads one object and holds its length against the one stored", async () => {
    seen.answer = () => ({ Body: chunked([new Uint8Array([1, 2]), new Uint8Array([3])]).body });
    expect(Array.from(await storage.pictureStorage().get(key, 3))).toEqual([1, 2, 3]);
    expect(seen.sent).toEqual([
      { name: "get", input: { Bucket: "board-pictures", Key: key }, abortSignal: fired.signal },
    ]);
    expect(timeouts).toEqual([10_000]);
    seen.answer = () => ({ Body: chunked([new Uint8Array(3)]).body });
    await expect(storage.pictureStorage().get(key, 2)).rejects.toThrow();
  });

  it("removes one object by its key, with one call and ten seconds", async () => {
    await expect(storage.pictureStorage().remove(key)).resolves.toBeUndefined();
    expect(seen.sent).toEqual([
      { name: "remove", input: { Bucket: "board-pictures", Key: key }, abortSignal: fired.signal },
    ]);
    expect(timeouts).toEqual([10_000]);
  });

  it("counts an object that is not there as removed", async () => {
    seen.failure = named("NoSuchKey");
    await expect(storage.pictureStorage().remove(key)).resolves.toBeUndefined();
    expect(seen.sent).toHaveLength(1);
  });

  // `NotFound` is a 404 with no code in it, as a wrong address would answer: nothing says that the
  // object is gone, so it stays a failure and the row that names the object stays too.
  it.each(["NoSuchBucket", "NotFound", "AccessDenied", "InternalError", "TimeoutError", "Error"])(
    "throws when the delete fails with %s, and does not try again",
    async (name) => {
      seen.failure = named(name);
      await expect(storage.pictureStorage().remove(key)).rejects.toThrow("made up");
      expect(seen.sent).toHaveLength(1);
    },
  );
});

// T20, "one module". The closed list of forms the scan finds, each of which holds the text of a
// variable name or of the client's package name: (a) `import { S3Client } from "@aws-sdk/client-s3"`
// on one line, (b) the same import broken over several lines, (c) a side-effect `import
// "@aws-sdk/client-s3"`, (d) a dynamic `await import("@aws-sdk/client-s3")`, (e) `export { x } from
// "@aws-sdk/client-s3"`, (f) `require("@aws-sdk/client-s3")`, (g) another package of the same scope
// such as `@aws-sdk/s3-request-presigner`, (h) `process.env.SUPABASE_S3_ENDPOINT` and (i) a
// destructured read of a `SUPABASE_S3_` name. A specifier or a name built by joining strings is not
// claimed.
const FORMS = {
  "a single-line import": `import { S3Client } from "@aws-sdk/client-s3";`,
  "a multi-line import": `import {\n  S3Client,\n  GetObjectCommand,\n} from "@aws-sdk/client-s3";`,
  "a side-effect import": `import "@aws-sdk/client-s3";`,
  "a dynamic import()": `const { S3Client } = await import("@aws-sdk/client-s3");`,
  "an export ... from": `export { S3Client } from "@aws-sdk/client-s3";`,
  "a require()": `const s3 = require("@aws-sdk/client-s3");`,
  "another package of the scope": `import { getSignedUrl } from "@aws-sdk/s3-request-presigner";`,
  "a read of a variable": `const endpoint = process.env.SUPABASE_S3_ENDPOINT;`,
  "a destructured read": `const { SUPABASE_S3_ACCESS_KEY_ID: id } = process.env;`,
} as const;

/** The reasons a file's text breaks the one-module rule; empty when it keeps it. */
export function breaksOneModule(text: string): string[] {
  const found: string[] = [];
  if (/@aws-sdk\//.test(text)) found.push("imports an @aws-sdk package");
  if (/SUPABASE_S3_/.test(text)) found.push("names a SUPABASE_S3_ variable");
  return found;
}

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
const THE_MODULE = path.join(here, "logo-storage.ts");

describe("one module", () => {
  it.each(Object.entries(FORMS))("the scan finds %s", (_form, text) => {
    expect(breaksOneModule(text)).not.toEqual([]);
  });

  it("reads .ts, .tsx, .js, .jsx, .mjs, .cjs and .mts files and skips tests and installed packages", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "logo-scan-"));
    try {
      const bad = `import "@aws-sdk/client-s3";`;
      for (const name of ["a.ts", "b.tsx", "c.js", "d.jsx", "e.mjs", "f.cjs", "g.mts"]) {
        writeFileSync(path.join(dir, name), bad);
      }
      writeFileSync(path.join(dir, "h.test.ts"), bad);
      writeFileSync(path.join(dir, "i.json"), bad);
      for (const skipped of ["node_modules", ".next", "dist", "coverage", "test-results"]) {
        mkdirSync(path.join(dir, skipped));
        writeFileSync(path.join(dir, skipped, "j.ts"), bad);
      }
      expect(
        sourceFiles(dir)
          .map((file) => path.basename(file))
          .sort(),
      ).toEqual(["a.ts", "b.tsx", "c.js", "d.jsx", "e.mjs", "f.cjs", "g.mts"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("finds nothing in a file that has neither", () => {
    expect(breaksOneModule(`import { z } from "zod";\nconst a = process.env.OTHER;`)).toEqual([]);
  });

  it("holds on the head: only logo-storage.ts, of every source file under apps and packages, names them", () => {
    const files = [
      ...sourceFiles(path.join(repo, "apps")),
      ...sourceFiles(path.join(repo, "packages")),
    ];
    expect(files.length).toBeGreaterThan(100);
    expect(files).toContain(THE_MODULE);
    const offenders = files
      .filter((file) => file !== THE_MODULE)
      .filter((file) => breaksOneModule(readFileSync(file, "utf8")).length > 0)
      .map((file) => path.relative(repo, file));
    expect(offenders).toEqual([]);
    expect(breaksOneModule(readFileSync(THE_MODULE, "utf8"))).toEqual([
      "imports an @aws-sdk package",
      "names a SUPABASE_S3_ variable",
    ]);
  });
});
