import { createHash } from "node:crypto";
import {
  BusinessError,
  Denied,
  type ErrorCode,
  errorResponse,
  type Limit,
  type NewPicture,
  type Subject,
} from "@orivilo/auth";
import { captureLines, expectLineShape } from "@orivilo/auth/log-testing";
import { MissingEnvError } from "@orivilo/db";
import { mediaTypeOf } from "@orivilo/intent-engine";
import sharp from "sharp";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { exifBlock, jpegSegment, jpegWith } from "../../../../../server/picture-parts.fixtures";

// ORV-383 tech notes sections 4 and 5: sending and reading a reference picture. The service, the
// limiter and storage are fakes that keep what they were given; the file is really opened and drawn.
// What the service does with its rows is proven in `board-picture.integration.test.ts`.

const HEAVY_TIMEOUT = 60_000;
type Looked = { state: string; [more: string]: unknown };

const state = vi.hoisted(() => ({
  session: null as {
    user: { id: string; email?: string };
    session: { activeOrganizationId?: string | null };
  } | null,
  order: [] as string[],
  mode: "ok" as "ok" | "limited" | "unavailable" | "throws",
  consumed: [] as [string, unknown][],
  configured: true,
  /** What each step of the service answers, or throws when it is an error. */
  look: null as unknown,
  reserve: null as unknown,
  confirm: null as unknown,
  read: null as unknown,
  asked: [] as unknown[][],
  /** What storage holds. */
  objects: new Map<string, Uint8Array>(),
  storageThrows: null as unknown,
  swept: [] as string[],
}));
const answer = <T>(value: unknown): T => {
  if (value instanceof Error) throw value;
  return value as T;
};

vi.mock("server-only", () => ({}));
vi.mock("../../../../../server/auth", () => ({
  accessDeps: () => ({}),
  auth: () => ({
    api: {
      getSession: async () => {
        state.order.push("session");
        return state.session;
      },
    },
  }),
}));
vi.mock("../../../../../server/read-access", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../../../../server/read-access")>();
  return {
    mayRead: (email: string | null | undefined) => {
      state.order.push("allow-list");
      return real.mayRead(email);
    },
  };
});
vi.mock("../../../../../server/rate-limit", () => ({
  subjectFromHeaders: () => "ip-1",
  limiter: () => ({
    async consume(limit: Limit, subject: Subject) {
      state.order.push(limit.name);
      state.consumed.push([limit.name, subject]);
      if (state.mode === "throws") throw new Error("the store is down");
      if (state.mode === "limited") return { ok: false, reason: "limited", retryAfter: 42 };
      if (state.mode === "unavailable") return { ok: false, reason: "unavailable" };
      return { ok: true };
    },
  }),
}));
vi.mock("../../../../../server/picture-sweep", () => ({
  sweepAfterAnswer: (workspaceId: string) => void state.swept.push(workspaceId),
}));
vi.mock("../../../../../server/logo-storage", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../../../../server/logo-storage")>();
  return {
    pictureKeyOf: real.pictureKeyOf,
    logoStorageConfigured: () => state.configured,
    logoStorage: () => {
      throw new Error("the drafts' bucket is not this route's");
    },
    pictureStorage: () => ({
      async put(key: string, bytes: Uint8Array) {
        state.order.push("put");
        if (state.storageThrows !== null) throw state.storageThrows;
        state.objects.set(key, bytes);
      },
      async get(key: string) {
        state.order.push("get");
        if (state.storageThrows !== null) throw state.storageThrows;
        return state.objects.get(key);
      },
    }),
  };
});
// The real one, with the cap of what is stored in a test's hands.
const cap = vi.hoisted(() => ({ bytes: 4_194_304 }));
vi.mock("@orivilo/intent-engine", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@orivilo/intent-engine")>()),
  get IMAGE_MAX_BYTES() {
    return cap.bytes;
  },
}));
vi.mock("@orivilo/auth", async (importOriginal) => {
  const step =
    (name: "look" | "reserve" | "confirm" | "read") =>
    async (_h: Headers, ...given: unknown[]) => {
      state.order.push(name);
      state.asked.push([name, ...given]);
      const set = state[name];
      if (name !== "reserve" || set !== null) return answer(set);
      const { storageKey } = given[1] as NewPicture;
      return { state: "coming", storageKey };
    };
  return {
    ...(await importOriginal<typeof import("@orivilo/auth")>()),
    boardPictureService: () => ({
      look: step("look"),
      reserve: step("reserve"),
      confirm: step("confirm"),
      forRead: step("read"),
    }),
  };
});

const route = await import("./route");
const { GET, PUT, maxDuration } = route;

const PROJECT = "11111111-1111-4111-8111-111111111111";
const PICTURE = "22222222-2222-4222-8222-222222222222";
const KEY = "ws-1/33333333-3333-4333-8333-333333333333";
const REQUEST_ID = "55555555-5555-4555-8555-555555555555";
const PLACE = "?x=-19431&y=240";
const SECRET = "13.7563N 100.5018E";
// Fixtures only: addresses under example.com (ORV-268).
const person = {
  user: { id: "P", email: "reader@example.com" },
  session: { activeOrganizationId: "ws-1" },
};
const ALL = ["session", "allow-list", "board-upload", "look", "reserve", "put", "confirm"];

let png: Buffer;
let jpeg: Buffer;
beforeAll(async () => {
  const plain = sharp({
    create: { width: 40, height: 20, channels: 3, background: { r: 200, g: 40, b: 40 } },
  });
  png = await plain.clone().png().toBuffer();
  // As a camera writes it: on its side, with the place where it was taken.
  jpeg = jpegWith(
    await plain.clone().jpeg().toBuffer(),
    jpegSegment(0xe1, Buffer.concat([Buffer.from("Exif\0\0"), exifBlock(6, SECRET)])),
  );
}, HEAVY_TIMEOUT);

interface Sent {
  body?: Uint8Array | ReadableStream<Uint8Array> | null;
  headers?: Record<string, string>;
  project?: string;
  picture?: string;
  place?: string;
}
const send = ({
  body = png,
  headers = {},
  project = PROJECT,
  picture = PICTURE,
  place = PLACE,
}: Sent = {}): Promise<Response> =>
  PUT(
    new Request(`https://app.example.com/api/board-pictures/${PROJECT}/${PICTURE}${place}`, {
      method: "PUT",
      headers: { "sec-fetch-site": "same-origin", "x-request-id": REQUEST_ID, ...headers },
      body: body as BodyInit | null,
      duplex: "half",
    } as RequestInit),
    { params: Promise.resolve({ projectId: project, pictureId: picture }) },
  );
const open = (project = PROJECT, picture = PICTURE): Promise<Response> =>
  GET(
    new Request(`https://app.example.com/api/board-pictures/${PROJECT}/${PICTURE}`, {
      headers: { "x-request-id": REQUEST_ID },
    }),
    { params: Promise.resolve({ projectId: project, pictureId: picture }) },
  );
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

let capture: ReturnType<typeof captureLines>;
const lines = () => capture.lines.map((line) => expectLineShape(line));

/** The status and code of a refusal, after the shape check of the whole body. */
async function refusal(response: Response) {
  const body = (await response.json()) as { error: { code: ErrorCode; requestId: string } };
  const { code, requestId } = body.error;
  const written = errorResponse(code, requestId);
  expect(body).toEqual(await written.json());
  expect(response.status).toBe(written.status);
  expect(response.headers.get("x-request-id")).toBe(requestId);
  expect(response.headers.get("cache-control")).toBe("no-store");
  return [response.status, code];
}

beforeEach(() => {
  capture = captureLines();
  vi.stubEnv("READ_ALLOWED_EMAILS", "reader@example.com");
  Object.assign(state, {
    session: person,
    order: [],
    mode: "ok",
    consumed: [],
    configured: true,
    look: { state: "open" } satisfies Looked,
    reserve: null,
    confirm: undefined,
    read: null,
    asked: [],
    objects: new Map(),
    storageThrows: null,
    swept: [],
  });
});
afterEach(() => {
  capture.restore();
  vi.unstubAllEnvs();
});

describe("sending a picture", () => {
  it(
    "draws it again as WebP, and stores the row, the file and the place in that order",
    async () => {
      const response = await send({ body: jpeg });
      expect(response.status).toBe(200);
      const [[key, file] = ["", new Uint8Array()]] = [...state.objects];
      // On its side in the file, upright here.
      const size = { width: 20, height: 40, bytes: file.byteLength };
      expect(await response.json()).toEqual(size);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("x-request-id")).toBe(REQUEST_ID);
      expect(state.order).toEqual(ALL);
      expect(state.consumed).toEqual([["board-upload", { user: "P" }]]);
      expect(key).toMatch(/^ws-1\/[0-9a-f-]{36}$/);
      const where = { projectId: PROJECT, id: PICTURE };
      expect(state.asked).toEqual([
        ["look", "ws-1", where],
        ["reserve", "ws-1", { ...where, ...size, sha256: sha(file), storageKey: key }],
        ["confirm", "ws-1", { ...where, at: { x: -19431, y: 240 }, sha256: sha(file) }],
      ]);
      expect(mediaTypeOf(file)).toBe("image/webp");
      expect(Buffer.from(jpeg).includes(SECRET)).toBe(true);
      expect(Buffer.from(file).includes(SECRET)).toBe(false);
      expect(state.swept).toEqual(["ws-1"]);
      expect(lines()).toMatchObject([
        { step: "board-picture", outcome: "stored", level: "info" },
        { route: "api/board-pictures", outcome: "ok", level: "info" },
      ]);
    },
    HEAVY_TIMEOUT,
  );

  it("has 60 seconds, and answers PUT and GET only", () => {
    expect(maxDuration).toBe(60);
    expect(Object.keys(route).sort()).toEqual(["GET", "PUT", "maxDuration"]);
  });

  it("without a session is 401, counted by address, and nothing else is read", async () => {
    state.session = null;
    expect(await refusal(await send())).toEqual([401, "UNAUTHENTICATED"]);
    expect(state.consumed).toEqual([["signed-out", { ip: "ip-1" }]]);
    expect(state.order).toEqual(["session", "signed-out"]);
    expect(lines()).toMatchObject([{ outcome: "refused", reason: "signed-out" }]);
  });

  it("a person who is not on the approved list is 403", async () => {
    state.session = { ...person, user: { id: "Q", email: "other@example.com" } };
    expect(await refusal(await send())).toEqual([403, "FORBIDDEN"]);
    expect(state.order).toEqual(["session", "allow-list"]);
  });

  it.each(["cross-site", "same-site", "none"])("a request from %s is 403", async (site) => {
    expect(await refusal(await send({ headers: { "sec-fetch-site": site } }))).toEqual([
      403,
      "FORBIDDEN",
    ]);
    expect(state.order).toEqual(["session", "allow-list"]);
  });

  it("takes a client that does not say where it is", async () => {
    const request = new Request(`https://app.example.com/${PLACE}`, {
      method: "PUT",
      body: new Uint8Array(png),
    });
    const params = Promise.resolve({ projectId: PROJECT, pictureId: PICTURE });
    expect((await PUT(request, { params })).status).toBe(200);
  });

  it.each(["image/svg+xml", "text/html", ""])(
    "the type the browser says does not count: %j",
    async (type) => {
      expect((await send({ headers: { "content-type": type } })).status).toBe(200);
    },
  );

  it.each([
    ["a project that is no UUID", { project: "p" }, 404, "NOT_FOUND"],
    ["a picture that is no UUID", { picture: "color" }, 404, "NOT_FOUND"],
    ["a picture in capitals", { picture: PICTURE.replace("8", "A") }, 404, "NOT_FOUND"],
    ["no place", { place: "" }, 422, "INVALID_INPUT"],
    ["no x", { place: "?y=1" }, 422, "INVALID_INPUT"],
    ["no y", { place: "?x=1" }, 422, "INVALID_INPUT"],
    ["an empty x", { place: "?x=&y=1" }, 422, "INVALID_INPUT"],
    ["a part of a pixel", { place: "?x=1.5&y=1" }, 422, "INVALID_INPUT"],
    ["a number in another form", { place: "?x=1e3&y=1" }, 422, "INVALID_INPUT"],
    ["off the board", { place: "?x=20001&y=1" }, 422, "INVALID_INPUT"],
  ] as const)("%s is refused before the limit", async (_name, sent, status, code) => {
    expect(await refusal(await send(sent))).toEqual([status, code]);
    expect(state.order).toEqual(["session", "allow-list"]);
    expect(state.swept).toEqual([]);
  });

  it.each([
    ["board-upload", person],
    ["signed-out", null],
  ] as const)(
    "over the %s limit is 429 with the wait, and a store that is down is 503",
    async (name, session) => {
      state.session = session;
      state.mode = "limited";
      const limited = await send();
      expect(limited.headers.get("retry-after")).toBe("42");
      expect(await refusal(limited)).toEqual([429, "RATE_LIMITED"]);
      for (const mode of ["unavailable", "throws"] as const) {
        state.mode = mode;
        expect(await refusal(await send())).toEqual([503, "SERVICE_UNAVAILABLE"]);
      }
      expect(state.consumed.map(([limit]) => limit)).toEqual([name, name, name]);
      expect(state.asked).toEqual([]);
      expect(lines()).toMatchObject([
        { level: "warn", outcome: "limited", reason: "rate-limited" },
        { level: "error", outcome: "unavailable", reason: "rate-limit" },
        { level: "error", outcome: "unavailable", reason: "rate-limit" },
      ]);
    },
  );

  // Row 8: whose project it is, or whether it is there at all, does not show.
  it.each(["look", "reserve", "confirm"] as const)(
    "not found at the step %s is the one 404 body",
    async (at) => {
      const bodies = [await (await send({ project: "p" })).text()];
      for (const error of [
        new BusinessError("not-found"),
        new Denied(404, "not-a-member"),
        new Denied(403, "no-workspace"),
      ]) {
        state[at] = error;
        const response = await send();
        bodies.push(await response.clone().text());
        expect(await refusal(response)).toEqual([404, "NOT_FOUND"]);
      }
      expect(new Set(bodies).size).toBe(1);
      expect(state.objects.size).toBe(at === "confirm" ? 3 : 0);
      // Only a workspace that was checked is swept.
      expect(state.swept).toHaveLength(at === "look" ? 0 : 3);
    },
  );

  it("a session with no active workspace asks in none", async () => {
    state.session = { ...person, session: { activeOrganizationId: null } };
    state.look = new Denied(403, "no-workspace");
    expect(await refusal(await send())).toEqual([404, "NOT_FOUND"]);
    expect(state.asked[0]?.slice(0, 2)).toEqual(["look", ""]);
  });

  it("a session that ends on the way is 401", async () => {
    state.look = new Denied(401, "no-session");
    expect(await refusal(await send())).toEqual([401, "UNAUTHENTICATED"]);
  });

  it("a full brand is 409 before the body is read, and after it", async () => {
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>(
      { pull: (to) => (pulled++, to.enqueue(new Uint8Array(png)), to.close()) },
      { highWaterMark: 0 },
    );
    state.look = { state: "full" };
    expect(await refusal(await send({ body }))).toEqual([409, "CONFLICT"]);
    expect(pulled).toBe(0);
    state.look = { state: "open" };
    state.reserve = { state: "full" };
    expect(await refusal(await send())).toEqual([409, "CONFLICT"]);
    expect(state.objects.size).toBe(0);
    expect(state.swept).toEqual(["ws-1", "ws-1"]);
    expect(lines()).toMatchObject([
      { step: "board-picture", outcome: "full" },
      { level: "info", outcome: "refused" },
      { step: "board-picture", outcome: "full" },
      { level: "info", outcome: "refused" },
    ]);
  });

  it("a repeat of a stored picture is answered as stored, before its body and after it", async () => {
    const stored = { state: "stored", width: 7, height: 8, bytes: 9 };
    state.look = stored;
    const first = await send({ body: null });
    expect([first.status, await first.json()]).toEqual([200, { width: 7, height: 8, bytes: 9 }]);
    state.look = { state: "open" };
    state.reserve = stored;
    const second = await send();
    expect([second.status, await second.json()]).toEqual([200, { width: 7, height: 8, bytes: 9 }]);
    expect(state.objects.size).toBe(0);
    expect(state.asked.map(([name]) => name)).toEqual(["look", "look", "reserve"]);
  });

  it("a repeat of one that was coming writes its file under the key of its row", async () => {
    state.reserve = { state: "coming", storageKey: KEY };
    expect((await send()).status).toBe(200);
    expect([...state.objects.keys()]).toEqual([KEY]);
  });

  it("reads 4,000,000 bytes and not one more", async () => {
    // A picture with bytes after its end, which the server leaves out.
    const padded = (length: number) => Buffer.concat([png, Buffer.alloc(length - png.length)]);
    const most = await send({ body: padded(4_000_000) });
    expect(most.status).toBe(200);
    state.order = [];
    expect(await refusal(await send({ body: padded(4_000_001) }))).toEqual([
      413,
      "PAYLOAD_TOO_LARGE",
    ]);
    expect(state.order).toEqual(ALL.slice(0, 4));
    expect(lines().slice(-2)).toMatchObject([
      { step: "board-picture", outcome: "refused" },
      { outcome: "refused", reason: "invalid-file" },
    ]);
  });

  it("over 50 million pixels is 413", async () => {
    const huge = await sharp({
      create: { width: 10_000, height: 5_001, channels: 3, background: "white" },
      limitInputPixels: false,
    })
      .png()
      .toBuffer();
    expect(await refusal(await send({ body: huge }))).toEqual([413, "PAYLOAD_TOO_LARGE"]);
  }, 60_000);

  it("over the store's cap once it is made again is 413", async () => {
    cap.bytes = 1;
    try {
      expect(await refusal(await send())).toEqual([413, "PAYLOAD_TOO_LARGE"]);
    } finally {
      cap.bytes = 4_194_304;
    }
  });

  it.each([
    ["an SVG, sent as a PNG,", () => Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ["a page", () => Buffer.from("<html><script>alert(1)</script></html>")],
    ["nothing", () => Buffer.alloc(0)],
    ["half a PNG", () => png.subarray(0, png.length / 2)],
  ])("%s is 422, and no row is written", async (_name, file) => {
    expect(
      await refusal(await send({ body: file(), headers: { "content-type": "image/png" } })),
    ).toEqual([422, "INVALID_INPUT"]);
    expect(state.order).toEqual(ALL.slice(0, 4));
    expect(lines()).toMatchObject([
      { step: "board-picture", outcome: "refused", level: "info" },
      { outcome: "refused", reason: "invalid-file", level: "info" },
    ]);
  });

  it("a body that breaks off is 400", async () => {
    const body = new ReadableStream<Uint8Array>({ pull: (to) => to.error(new Error(SECRET)) });
    expect(await refusal(await send({ body }))).toEqual([400, "BAD_REQUEST"]);
    expect(state.order).toEqual(ALL.slice(0, 4));
  });

  it("storage that fails is 502, says so in one word, and the picture does not go on the board", async () => {
    state.storageThrows = new Error(`${KEY} is down`);
    expect(await refusal(await send())).toEqual([502, "UPSTREAM_FAILED"]);
    expect(state.order).toEqual(ALL.slice(0, -1));
    expect(lines()).toMatchObject([
      { step: "board-picture", outcome: "put-failed", level: "warn" },
      { level: "error", outcome: "failed", reason: "failed" },
    ]);
  });

  it("with no storage set up it is 500 before a row is written", async () => {
    state.configured = false;
    expect(await refusal(await send())).toEqual([500, "INTERNAL_ERROR"]);
    expect(state.asked).toEqual([]);
    expect(lines()).toMatchObject([{ level: "error", reason: "not-configured" }]);
  });

  it("a failure is 500, and its line says which with closed words", async () => {
    for (const [error, line] of [
      [new BusinessError("not-saved"), { reason: "failed" }],
      [new MissingEnvError("DATABASE_URL"), { reason: "not-configured" }],
      [new RangeError(SECRET), { reason: "unexpected", errorName: "RangeError" }],
    ] as const) {
      capture.lines.length = 0;
      state.look = error;
      expect(await refusal(await send())).toEqual([500, "INTERNAL_ERROR"]);
      expect(lines()).toMatchObject([{ level: "error", outcome: "failed", ...line }]);
    }
  });

  it("no id, key, place, size or byte is in any line", async () => {
    await send({ body: jpeg });
    const [key = "", file] = [...state.objects][0] ?? [];
    state.storageThrows = new Error(key);
    await send();
    await send({ body: Buffer.from(SECRET) });
    state.look = new Error(key);
    await send();
    const all = JSON.stringify(capture.lines);
    for (const never of [PROJECT, PICTURE, key, "ws-1", "19431", SECRET, sha(file ?? png)]) {
      expect(all).not.toContain(never);
    }
  });
});

describe("reading a picture", () => {
  const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 9, 9, 9, 9, 0x57, 0x45, 0x42, 0x50, 1, 2]);
  const hold = (bytes: Uint8Array) => {
    state.objects.set(KEY, bytes);
    state.read = { storageKey: KEY, byteCount: bytes.byteLength, sha256: sha(bytes) };
  };
  beforeEach(() => hold(WEBP));

  it("sends the stored bytes with every header, after the check of this request", async () => {
    const response = await open();
    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(WEBP);
    expect(Object.fromEntries(response.headers)).toEqual({
      "content-type": "image/webp",
      "content-length": String(WEBP.byteLength),
      "x-content-type-options": "nosniff",
      "cache-control": "private, max-age=300",
      "content-security-policy": "default-src 'none'; sandbox",
      "cross-origin-resource-policy": "same-origin",
      vary: "Cookie",
      "x-request-id": REQUEST_ID,
    });
    expect(state.order).toEqual(["session", "allow-list", "board-picture-read", "read", "get"]);
    expect(state.consumed).toEqual([["board-picture-read", { user: "P" }]]);
    expect(state.asked).toEqual([["read", "ws-1", { projectId: PROJECT, id: PICTURE }]]);
    expect(lines()).toMatchObject([{ route: "api/board-pictures", outcome: "ok" }]);
  });

  // ADR 0015 decision 11: what a person sends can never come back as a page or an SVG.
  it.each([
    ["an SVG", Buffer.from("<svg onload='alert(1)'/>")],
    ["a page", Buffer.from("<html><script>alert(1)</script></html>")],
    ["a PNG", Buffer.from("89504e470d0a1a0a00", "hex")],
    ["a JPEG", Buffer.from("ffd8ffe000", "hex")],
  ])("can answer nothing but image/webp: %s in storage is not sent", async (_name, bytes) => {
    hold(new Uint8Array(bytes));
    const response = await open();
    expect(response.headers.get("content-type")).toBe("application/json");
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("alert");
    expect(lines()).toMatchObject([
      { step: "board-picture", outcome: "integrity", level: "warn" },
      { level: "error", outcome: "failed" },
    ]);
  });

  it("a file that is not the one stored is not sent", async () => {
    state.objects.set(KEY, new Uint8Array([...WEBP.subarray(0, 13), 3]));
    expect((await open()).status).toBe(500);
  });

  it("an unknown one, another workspace's and a wrong id are one 404 body", async () => {
    const bodies = [];
    for (const [project, picture] of [
      ["p", PICTURE],
      [`${PROJECT}x`, PICTURE],
      [PROJECT, "color"],
    ] as const) {
      bodies.push(await (await open(project, picture)).text());
    }
    expect(state.asked).toEqual([]);
    for (const error of [new BusinessError("not-found"), new Denied(404, "not-a-member")]) {
      state.read = error;
      const response = await open();
      expect(response.status).toBe(404);
      bodies.push(await response.text());
    }
    expect(new Set(bodies).size).toBe(1);
  });

  it("over its limit it is 429, and storage that fails is 503 with its own step", async () => {
    state.mode = "limited";
    expect((await open()).status).toBe(429);
    state.mode = "ok";
    state.storageThrows = new Error(KEY);
    expect((await open()).status).toBe(503);
    expect(lines().slice(-2)).toMatchObject([
      { step: "board-picture", outcome: "get-failed" },
      { level: "error", outcome: "unavailable" },
    ]);
    expect(JSON.stringify(capture.lines)).not.toContain(KEY);
  });

  it("signed out is 401, and not on the list is 403", async () => {
    state.session = null;
    expect((await open()).status).toBe(401);
    state.session = { ...person, user: { id: "Q", email: "other@example.com" } };
    expect((await open()).status).toBe(403);
    expect(state.asked).toEqual([]);
  });
});
