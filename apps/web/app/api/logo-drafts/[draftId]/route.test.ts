import { createHash } from "node:crypto";
import { type Limit, LIMITS, type Subject } from "@orivilo/auth";
import { captureLines, expectLineShape } from "@orivilo/auth/log-testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES } from "../../../../../../packages/auth/src/errors";

// ORV-340 rows 14 (T15): `GET /api/logo-drafts/<draft id>`. The row service and Storage are fakes
// that keep what they were asked, so these tests prove the order (session, approved list, id, row,
// Storage, integrity), the one 404 body, every header of a 200, and that an object that is not the
// one stored (its length, its SHA-256 or its type) is never sent. The service itself is proven
// against a database in `business.integration.test.ts` "logo drafts stay private".

const state = vi.hoisted(() => ({
  session: null as {
    user: { id: string; email?: string };
    session: { activeOrganizationId: string | null };
  } | null,
  order: [] as string[],
  limiter: "count" as "count" | "limited" | "unavailable" | "throws",
  consumed: [] as string[],
  /**
   * The windows the fake shared store holds as used up, as `<limit name>@<seconds>`: a limit that
   * lists a window of this name and length is refused with that window's length as the wait.
   */
  usedUp: new Set<string>(),
  /** The draft rows the fake service holds, by workspace. */
  rows: [] as {
    workspaceId: string;
    id: string;
    storageKey: string;
    mediaType: "image/png" | "image/jpeg" | "image/webp";
    byteCount: number;
    sha256: string;
  }[],
  /** The objects the fake Storage holds, by key. */
  objects: new Map<string, Uint8Array>(),
  rowThrows: null as unknown,
  storageThrows: false,
  /** The workspace ids the row service was asked in, and what Storage was asked for. */
  asked: [] as string[],
  gets: [] as [string, number][],
}));

vi.mock("server-only", () => ({}));
vi.mock("../../../../server/auth", () => ({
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
vi.mock("../../../../server/read-access", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../../../server/read-access")>();
  return {
    mayRead: (email: string | null | undefined) => {
      state.order.push("allow-list");
      return real.mayRead(email);
    },
  };
});
vi.mock("../../../../server/rate-limit", () => ({
  subjectFromHeaders: () => "ip-1",
  limiter: () => ({
    async consume(limit: Limit, subject: Subject) {
      state.order.push("consume");
      state.consumed.push(`${limit.name}:${"ip" in subject ? subject.ip : subject.user}`);
      if (state.limiter === "throws") throw new Error("the store is down");
      if (state.limiter === "unavailable") return { ok: false, reason: "unavailable" };
      if (state.limiter === "limited") return { ok: false, reason: "limited", retryAfter: 42 };
      // As the real limiter over a shared store: each window the limit lists is looked up by name.
      for (const window of limit.windows) {
        if (state.usedUp.has(`${limit.name}@${window.seconds}`)) {
          return { ok: false, reason: "limited", retryAfter: window.seconds };
        }
      }
      return { ok: true };
    },
  }),
}));
vi.mock("../../../../server/logo-storage", () => ({
  logoStorage: () => ({
    async get(key: string, byteCount: number) {
      state.order.push("storage");
      state.gets.push([key, byteCount]);
      if (state.storageThrows) throw new Error("storage is down");
      const object = state.objects.get(key);
      if (!object) throw new Error("no such object");
      // The real module reads at most the stored length and refuses another; the fake hands the
      // object over whole, so the route's own checks are the ones under test.
      return object;
    },
  }),
}));
vi.mock("@orivilo/auth", async (importOriginal) => {
  const real = await importOriginal<typeof import("@orivilo/auth")>();
  return {
    ...real,
    logoService: () => ({
      async draftForRead(_h: Headers, workspaceId: string, draftId: string) {
        state.order.push("row");
        state.asked.push(workspaceId);
        if (state.rowThrows !== null) throw state.rowThrows;
        const row = state.rows.find((r) => r.id === draftId && r.workspaceId === workspaceId);
        if (!row) throw new real.BusinessError("not-found");
        return row;
      },
    }),
  };
});

const { GET, maxDuration } = await import("./route");
const route = await import("./route");
const { BusinessError, Denied } = await import("@orivilo/auth");

const LIST = "reader@example.com,second@example.test";
const person = {
  user: { id: "P", email: "reader@example.com" },
  session: { activeOrganizationId: "ws-1" },
};
const REQUEST_ID = "55555555-5555-4555-8555-555555555555";
const DRAFT = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER_DRAFT = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const KEY = "ws-1/cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 9, 9, 9, 9, 0x57, 0x45, 0x42, 0x50, 1, 2]);
const HTML = new TextEncoder().encode("<html><script>alert(document.cookie)</script></html>");
/** A PNG signature followed by HTML (SEC-5): a PNG by its magic bytes, a page by anything else. */
const POLYGLOT = new Uint8Array([...PNG.subarray(0, 8), ...HTML]);

const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const rowOf = (
  bytes: Uint8Array,
  mediaType: "image/png" | "image/jpeg" | "image/webp" = "image/png",
  over: { workspaceId?: string; id?: string; storageKey?: string } = {},
) => ({
  workspaceId: "ws-1",
  id: DRAFT,
  storageKey: KEY,
  mediaType,
  byteCount: bytes.byteLength,
  sha256: sha(bytes),
  ...over,
});
const store = (bytes: Uint8Array, key = KEY) => state.objects.set(key, bytes);

const ask = (id = DRAFT, headers: Record<string, string> = { "x-request-id": REQUEST_ID }) =>
  GET(new Request(`http://localhost/api/logo-drafts/${id}`, { headers }), {
    params: Promise.resolve({ draftId: id }),
  });
const json = async (response: Response) => (await response.json()) as Record<string, unknown>;

let capture: ReturnType<typeof captureLines>;
const written = () => capture.lines.map((line) => expectLineShape(line));

beforeEach(() => {
  capture = captureLines();
  vi.stubEnv("READ_ALLOWED_EMAILS", LIST);
  state.session = person;
  state.order = [];
  state.limiter = "count";
  state.usedUp.clear();
  state.consumed = [];
  state.rows = [rowOf(PNG)];
  state.objects = new Map([[KEY, PNG]]);
  state.rowThrows = null;
  state.storageThrows = false;
  state.asked = [];
  state.gets = [];
});
afterEach(() => {
  capture.restore();
  vi.unstubAllEnvs();
});

describe("the draft route", () => {
  it("answers a member of the workspace 200 with the stored bytes and every header", async () => {
    const response = await ask();
    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG);
    expect(Object.fromEntries(response.headers)).toEqual({
      "content-type": "image/png",
      "content-length": String(PNG.byteLength),
      "x-content-type-options": "nosniff",
      "cache-control": "private, max-age=300",
      "content-security-policy": "default-src 'none'; sandbox",
      "cross-origin-resource-policy": "same-origin",
      vary: "Cookie",
      "x-request-id": REQUEST_ID,
    });
  });

  it.each([
    ["image/jpeg", JPEG],
    ["image/webp", WEBP],
  ] as const)("sends a stored %s as that type", async (type, bytes) => {
    state.rows = [rowOf(bytes, type)];
    store(bytes);
    const response = await ask();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(type);
    expect(response.headers.get("content-security-policy")).toBe("default-src 'none'; sandbox");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
  });

  it("checks the session, the approved list, the limit, the row and Storage, in that order", async () => {
    await ask();
    expect(state.order).toEqual(["session", "allow-list", "consume", "row", "storage"]);
  });

  it("asks the row service in the session's workspace and Storage for the row's key and length", async () => {
    await ask();
    expect(state.asked).toEqual(["ws-1"]);
    expect(state.gets).toEqual([[KEY, PNG.byteLength]]);
  });

  it("asks in no workspace, not in a guessed one, when the session has none", async () => {
    state.session = { ...person, session: { activeOrganizationId: null } };
    await ask();
    expect(state.asked).toEqual([""]);
  });

  it("answers another workspace's draft and an unknown id with one 404 body, and reads no object", async () => {
    state.rows = [rowOf(PNG, "image/png", { workspaceId: "ws-2", id: OTHER_DRAFT })];
    const other = await ask(OTHER_DRAFT);
    const otherBody = await other.text();
    const unknown = await ask("99999999-9999-4999-8999-999999999999");
    const unknownBody = await unknown.text();
    expect(other.status).toBe(404);
    expect(unknown.status).toBe(404);
    expect(otherBody).toBe(unknownBody);
    expect(JSON.parse(otherBody)).toEqual({
      error: { code: "NOT_FOUND", message: "Not found.", requestId: REQUEST_ID, retryable: false },
    });
    expect(Object.fromEntries(other.headers)).toEqual(Object.fromEntries(unknown.headers));
    expect(other.headers.get("cache-control")).toBe("no-store");
    expect(state.order.filter((step) => step === "storage")).toEqual([]);
  });

  it("answers an id that is not a UUID with the same 404 body and asks nobody", async () => {
    const response = await ask("not-an-id");
    expect(response.status).toBe(404);
    expect((await json(response)).error).toMatchObject({ code: "NOT_FOUND" });
    expect(state.order).toEqual(["session", "allow-list", "consume"]);
  });

  it("looks up an id written in capitals like any other UUID", async () => {
    const response = await ask(DRAFT.toUpperCase().replace(/-/g, "-"));
    expect(response.status).toBe(404);
    expect(state.order).toEqual(["session", "allow-list", "consume", "row"]);
  });

  it.each([
    ["text before it", `x${DRAFT}`],
    ["text after it", `${DRAFT}x`],
    ["a path after it", `${DRAFT}/../${DRAFT}`],
  ])("answers a UUID with %s as a 404 and asks nobody", async (_name, id) => {
    const response = await ask(id);
    expect(response.status).toBe(404);
    expect(state.order).toEqual(["session", "allow-list", "consume"]);
  });

  it.each([
    ["no active workspace", new Denied(404, "no-workspace")],
    ["a non-member", new Denied(403, "not-a-member")],
  ])("answers %s with the one 404 body", async (_name, denied) => {
    state.rowThrows = denied;
    const response = await ask();
    expect(response.status).toBe(404);
    expect((await json(response)).error).toMatchObject({
      code: "NOT_FOUND",
      message: "Not found.",
    });
    expect(state.order).toEqual(["session", "allow-list", "consume", "row"]);
  });

  it("answers 401 when the service finds no session after one was read", async () => {
    state.rowThrows = new Denied(401, "no-session");
    const response = await ask();
    expect(response.status).toBe(401);
    expect((await json(response)).error).toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("answers 500 for any other failure and writes only its name", async () => {
    state.rowThrows = new TypeError("secret detail of the failure");
    const response = await ask();
    expect(response.status).toBe(500);
    expect(JSON.stringify(await json(response))).not.toContain("secret detail");
    expect(written()).toMatchObject([
      { outcome: "failed", reason: "unexpected", errorName: "TypeError", level: "error" },
    ]);
    expect(JSON.stringify(capture.lines)).not.toContain("secret detail");
  });

  it("answers 500 when the stored row no longer parses, and nothing of it", async () => {
    state.rowThrows = new BusinessError("invalid-stored");
    const response = await ask();
    expect(response.status).toBe(500);
    expect((await json(response)).error).toMatchObject({ code: "INTERNAL_ERROR" });
    expect(state.order).toEqual(["session", "allow-list", "consume", "row"]);
  });

  it("answers signed out 401 UNAUTHENTICATED, counting the signed-out limit by address first", async () => {
    state.session = null;
    const response = await ask();
    expect(response.status).toBe(401);
    expect((await json(response)).error).toEqual({
      code: "UNAUTHENTICATED",
      message: "Sign in to continue.",
      requestId: REQUEST_ID,
      retryable: false,
    });
    expect(state.consumed).toEqual([`${LIMITS["signed-out"].name}:ip-1`]);
    expect(state.order).toEqual(["session", "consume"]);
  });

  it("answers a signed-out call over the limit 429 RATE_LIMITED with Retry-After", async () => {
    state.session = null;
    state.limiter = "limited";
    const response = await ask();
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("42");
    expect((await json(response)).error).toMatchObject({ code: "RATE_LIMITED", retryable: true });
    expect(written()).toMatchObject([
      { route: "api/logo-drafts", outcome: "limited", reason: "rate-limit", level: "warn" },
    ]);
  });

  it.each(["unavailable", "throws"] as const)(
    "fails closed with 503 when the signed-out limit's store is %s",
    async (mode) => {
      state.session = null;
      state.limiter = mode;
      const response = await ask();
      expect(response.status).toBe(503);
      expect((await json(response)).error).toMatchObject({
        code: "SERVICE_UNAVAILABLE",
        retryable: true,
      });
      expect(written()).toMatchObject([
        { route: "api/logo-drafts", outcome: "unavailable", reason: "rate-limit", level: "error" },
      ]);
    },
  );

  it("answers an email not on the approved list 403 FORBIDDEN and goes no further", async () => {
    state.session = { ...person, user: { id: "P", email: "stranger@example.com" } };
    const response = await ask();
    expect(response.status).toBe(403);
    expect((await json(response)).error).toMatchObject({ code: "FORBIDDEN" });
    expect(state.order).toEqual(["session", "allow-list"]);
  });

  it("answers 503 retryable when Storage fails, with no byte, and says only which step", async () => {
    state.storageThrows = true;
    const response = await ask();
    expect(response.status).toBe(503);
    expect((await json(response)).error).toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      retryable: true,
    });
    expect(written().filter((line) => line["step"] === "logo-storage")).toMatchObject([
      { outcome: "get-failed" },
    ]);
  });

  it("answers 503 when the object is not there", async () => {
    state.objects.clear();
    expect((await ask()).status).toBe(503);
  });
});

// ORV-341 row 34 (`logo-store-1`): the 200 varies by the session cookie.
describe("the draft route varies by cookie", () => {
  it("sends Vary: Cookie on a 200 of each stored type, beside the headers it had", async () => {
    for (const [type, bytes] of [
      ["image/png", PNG],
      ["image/jpeg", JPEG],
      ["image/webp", WEBP],
    ] as const) {
      state.rows = [rowOf(bytes, type)];
      store(bytes);
      const response = await ask();
      expect(response.status).toBe(200);
      expect(response.headers.get("vary")).toBe("Cookie");
      expect(response.headers.get("content-type")).toBe(type);
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response.headers.get("cache-control")).toBe("private, max-age=300");
      expect(response.headers.get("content-security-policy")).toBe("default-src 'none'; sandbox");
      expect(response.headers.get("cross-origin-resource-policy")).toBe("same-origin");
    }
  });

  it("sends no Vary on an error answer, which is never cached", async () => {
    const response = await ask("not-an-id");
    expect(response.status).toBe(404);
    expect(response.headers.get("vary")).toBeNull();
  });
});

// ORV-341 row 35 (`logo-limit-1`): a signed-in person's reads are counted in the shared store.
describe("draft reads are counted per person", () => {
  const nothingRead = () => {
    expect(state.order).not.toContain("row");
    expect(state.order).not.toContain("storage");
    expect(state.asked).toEqual([]);
    expect(state.gets).toEqual([]);
  };

  it("counts each read of a member once, as logo-draft-read by the session user id", async () => {
    await ask();
    await ask("not-an-id");
    await ask(OTHER_DRAFT);
    expect(state.consumed).toEqual(["logo-draft-read:P", "logo-draft-read:P", "logo-draft-read:P"]);
  });

  it("counts after the approved list, so a person not on it counts nothing", async () => {
    state.session = { ...person, user: { id: "P", email: "stranger@example.com" } };
    await ask();
    expect(state.consumed).toEqual([]);
  });

  // The 10-minute window and the hour window of `LIMITS["logo-draft-read"]`, each used up alone in
  // the fake shared store: a route that counts a limit without that window reads on and is red.
  it.each([
    ["the 10-minute window", 600],
    ["the hour window", 3_600],
  ])(
    "answers 429 RATE_LIMITED with Retry-After and no-store over %s, reading nothing",
    async (_name, seconds) => {
      state.usedUp.add(`logo-draft-read@${seconds}`);
      const response = await ask();
      expect(response.status).toBe(429);
      expect(response.headers.get("retry-after")).toBe(String(seconds));
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("vary")).toBeNull();
      expect((await json(response)).error).toEqual({
        code: "RATE_LIMITED",
        message: ERROR_CODES.RATE_LIMITED.message,
        requestId: REQUEST_ID,
        retryable: true,
      });
      expect(state.order).toEqual(["session", "allow-list", "consume"]);
      nothingRead();
      expect(written()).toMatchObject([
        { route: "api/logo-drafts", outcome: "limited", reason: "rate-limit", level: "warn" },
      ]);
    },
  );

  it.each(["unavailable", "throws"] as const)(
    "answers 503 SERVICE_UNAVAILABLE when the store is %s, reading nothing",
    async (mode) => {
      state.limiter = mode;
      const response = await ask();
      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect((await json(response)).error).toMatchObject({
        code: "SERVICE_UNAVAILABLE",
        retryable: true,
      });
      expect(state.order).toEqual(["session", "allow-list", "consume"]);
      nothingRead();
      expect(written()).toMatchObject([
        { route: "api/logo-drafts", outcome: "unavailable", reason: "rate-limit", level: "error" },
      ]);
    },
  );

  it("counts a read with no session under signed-out by address only", async () => {
    state.session = null;
    await ask();
    expect(state.consumed).toEqual(["signed-out:ip-1"]);
  });
});

describe("a swapped object is not served", () => {
  const refused = async (response: Response, bytes: Uint8Array) => {
    expect(response.status).toBe(500);
    expect(response.headers.get("content-type")).toBe("application/json");
    expect(response.headers.get("content-security-policy")).toBeNull();
    const text = await response.text();
    expect(JSON.parse(text).error).toMatchObject({ code: "INTERNAL_ERROR" });
    expect(text).not.toContain(String(Array.from(bytes.subarray(0, 4))));
    expect(written().filter((line) => line["step"] === "logo-storage")).toMatchObject([
      { outcome: "integrity" },
    ]);
  };

  it("refuses an object of another length", async () => {
    const longer = new Uint8Array([...PNG, 5]);
    store(longer);
    await refused(await ask(), longer);
  });

  it("refuses an object of the same length and another hash", async () => {
    const other = new Uint8Array(PNG);
    other[11] = 99;
    store(other);
    await refused(await ask(), other);
  });

  it("refuses an object whose bytes are not the stored type, though its length and hash match", async () => {
    state.rows = [rowOf(JPEG, "image/png")];
    store(JPEG);
    await refused(await ask(), JPEG);
  });

  it("refuses an object that is no allowed image at all, though its length and hash match", async () => {
    state.rows = [rowOf(HTML, "image/png")];
    store(HTML);
    await refused(await ask(), HTML);
  });

  it("refuses one stored as WebP whose bytes are PNG", async () => {
    state.rows = [rowOf(PNG, "image/webp")];
    await refused(await ask(), PNG);
  });
});

describe("a PNG that holds HTML", () => {
  it("is sent as image/png with nosniff and the sandbox policy, never as text/html", async () => {
    state.rows = [rowOf(POLYGLOT)];
    store(POLYGLOT);
    const response = await ask();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("content-type")).not.toMatch(/html/i);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-security-policy")).toBe("default-src 'none'; sandbox");
    expect(response.headers.get("content-disposition")).toBeNull();
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(POLYGLOT);
  });
});

describe("what the lines and the bodies hold", () => {
  it("writes one boundary line per request, with closed words and none of the ids, keys or bytes", async () => {
    const answers = [await ask(), await ask("not-an-id"), await ask(OTHER_DRAFT)];
    state.storageThrows = true;
    answers.push(await ask());
    const seeded = [DRAFT, KEY, "ws-1", "reader@example.com", "89504e47", "http://localhost"];
    const lines = written();
    expect(lines.filter((line) => line["step"] === undefined)).toMatchObject([
      { route: "api/logo-drafts", outcome: "ok", level: "info" },
      { route: "api/logo-drafts", outcome: "refused", reason: "not-found" },
      { route: "api/logo-drafts", outcome: "refused", reason: "not-found" },
      { route: "api/logo-drafts", outcome: "unavailable" },
    ]);
    const everything = JSON.stringify([capture.lines.map((l) => l.args)]);
    for (const text of seeded) expect(everything).not.toContain(text);
    for (const response of answers.slice(1)) {
      const body = await response.text();
      for (const text of seeded) expect(body).not.toContain(text);
    }
  });

  it.each([
    "UNAUTHENTICATED",
    "FORBIDDEN",
    "NOT_FOUND",
    "RATE_LIMITED",
    "INTERNAL_ERROR",
    "SERVICE_UNAVAILABLE",
  ] as const)("words %s as the one writer of error bodies does", async (code) => {
    // The route copies the texts, since the package does not export its writer; a change there fails here.
    const cases = {
      UNAUTHENTICATED: () => ((state.session = null), ask()),
      FORBIDDEN: () => (
        (state.session = { ...person, user: { id: "P", email: "x@example.com" } }),
        ask()
      ),
      NOT_FOUND: () => ask("not-an-id"),
      RATE_LIMITED: () => ((state.session = null), (state.limiter = "limited"), ask()),
      INTERNAL_ERROR: () => ((state.rowThrows = new BusinessError("invalid-stored")), ask()),
      SERVICE_UNAVAILABLE: () => ((state.storageThrows = true), ask()),
    };
    const response = await cases[code]();
    expect(response.status).toBe(ERROR_CODES[code].status);
    expect(response.headers.get("x-request-id")).toBe(REQUEST_ID);
    expect(response.headers.get("content-type")).toBe("application/json");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect((await json(response)).error).toEqual({
      code,
      message: ERROR_CODES[code].message,
      requestId: REQUEST_ID,
      retryable: ERROR_CODES[code].retryable,
    });
  });

  it("makes its own request id when the header is missing", async () => {
    const response = await ask(DRAFT, {});
    expect(response.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
    expect(response.headers.get("x-request-id")).not.toBe(REQUEST_ID);
  });
});

describe("the route's settings", () => {
  it("allows 15 seconds and answers GET only", () => {
    expect(maxDuration).toBe(15);
    expect(Object.keys(route).filter((name) => /^[A-Z]+$/.test(name))).toEqual(["GET"]);
  });
});
