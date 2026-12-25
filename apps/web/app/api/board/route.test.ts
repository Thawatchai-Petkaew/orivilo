import {
  type BoardHooks,
  BusinessError,
  Denied,
  type ErrorCode,
  errorResponse,
  type Limit,
  type Subject,
} from "@orivilo/auth";
import { captureLines, expectLineShape } from "@orivilo/auth/log-testing";
import { MissingEnvError } from "@orivilo/db";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ORV-382 tech notes sections 3 and 10: the door that saves the board. The service and the limiter
// are fakes that keep what they were given, so no test reaches a database or the internet.

const state = vi.hoisted(() => ({
  session: null as {
    user: { id: string; email?: string };
    session: { activeOrganizationId?: string | null };
  } | null,
  sessionThrows: null as unknown,
  order: [] as string[],
  mode: "ok" as "ok" | "limited" | "unavailable" | "throws",
  consumed: [] as [string, unknown][],
  saved: [] as { workspaceId: unknown; input: unknown }[],
  saveThrows: null as unknown,
  swept: [] as string[],
}));

vi.mock("server-only", () => ({}));
vi.mock("../../../server/auth", () => ({
  accessDeps: () => ({}),
  auth: () => ({
    api: {
      getSession: async () => {
        state.order.push("session");
        if (state.sessionThrows !== null) throw state.sessionThrows;
        return state.session;
      },
    },
  }),
}));
// The real check, wrapped so a test sees when it runs.
vi.mock("../../../server/read-access", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../../server/read-access")>();
  return {
    mayRead: (email: string | null | undefined) => {
      state.order.push("allow-list");
      return real.mayRead(email);
    },
  };
});
vi.mock("../../../server/rate-limit", () => ({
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
vi.mock("../../../server/picture-sweep", () => ({
  sweepAfterAnswer: (workspaceId: string) => void state.swept.push(workspaceId),
}));
vi.mock("@orivilo/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@orivilo/auth")>()),
  boardService: (_deps: unknown, hooks: BoardHooks) => ({
    async save(_h: Headers, workspaceId: unknown, input: unknown) {
      state.order.push("save");
      state.saved.push({ workspaceId, input });
      if (state.saveThrows !== null) throw state.saveThrows;
      // The service calls it only for a save that names a picture (`board-picture.integration.test.ts`).
      hooks.picture?.("ws-checked");
      return { refused: [{ id: "not-a-node", why: "unknown" }] };
    },
  }),
}));

const { maxDuration, POST } = await import("./route");

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const NOTE_ID = "22222222-2222-4222-8222-222222222222";
const NOTE = "คำลับในโน้ต";
// Fixtures only: addresses under example.com (ORV-268).
const person = {
  user: { id: "P", email: "reader@example.com" },
  session: { activeOrganizationId: "ws-1" },
};
const input = {
  projectId: PROJECT_ID,
  changes: [
    { do: "set", id: "not-a-node", at: { x: 19_431, y: 0 } },
    { do: "add", id: NOTE_ID, at: { x: 1, y: 2 }, text: NOTE },
  ],
};

function send(
  body: unknown = input,
  headers: Record<string, string | null> = {},
): Promise<Response> {
  const all = new Headers({ "content-type": "application/json", "sec-fetch-site": "same-origin" });
  for (const [name, value] of Object.entries(headers)) {
    if (value === null) all.delete(name);
    else all.set(name, value);
  }
  return POST(
    new Request("https://app.example.com/api/board", {
      method: "POST",
      headers: all,
      body: new TextEncoder().encode(typeof body === "string" ? body : JSON.stringify(body)),
    }),
  );
}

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
    sessionThrows: null,
    order: [],
    mode: "ok",
    consumed: [],
    saved: [],
    saveThrows: null,
    swept: [],
  });
});
afterEach(() => {
  capture.restore();
  vi.unstubAllEnvs();
});

describe("POST /api/board", () => {
  it("saves the list in the session's workspace and answers what was refused", async () => {
    const response = await send();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ refused: [{ id: "not-a-node", why: "unknown" }] });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-request-id")).toBe(lines()[0]?.["requestId"]);
    expect(state.saved).toEqual([{ workspaceId: "ws-1", input }]);
    expect(state.consumed).toEqual([["board-save", { user: "P" }]]);
    expect(state.order).toEqual(["session", "allow-list", "board-save", "save"]);
    expect(lines()).toMatchObject([{ route: "api/board", level: "info", outcome: "ok" }]);
  });

  it("a save that names a picture starts the sweep of the workspace it checked (ORV-383)", async () => {
    await send();
    expect(state.swept).toEqual(["ws-checked"]);
  });

  it("has 15 seconds", () => {
    expect(maxDuration).toBe(15);
  });

  it("without a session is 401, counted by address, and nothing else is read", async () => {
    state.session = null;
    expect(await refusal(await send())).toEqual([401, "UNAUTHENTICATED"]);
    expect(state.consumed).toEqual([["signed-out", { ip: "ip-1" }]]);
    expect(state.order).toEqual(["session", "signed-out"]);
    expect(lines()).toMatchObject([{ outcome: "refused", reason: "signed-out" }]);
  });

  it("a person who is not on the approved list is 403 before the body is read", async () => {
    state.session = { ...person, user: { id: "Q", email: "other@example.com" } };
    expect(await refusal(await send("not json"))).toEqual([403, "FORBIDDEN"]);
    expect(state.order).toEqual(["session", "allow-list"]);
  });

  it.each(["cross-site", "same-site", "none"])("a request from %s is 403", async (site) => {
    expect(await refusal(await send(input, { "sec-fetch-site": site }))).toEqual([
      403,
      "FORBIDDEN",
    ]);
    expect(state.saved).toEqual([]);
  });

  it("takes a client that does not say where it is, and a content type with a charset", async () => {
    const headers = { "sec-fetch-site": null, "content-type": "Application/JSON; charset=utf-8" };
    expect((await send(input, headers)).status).toBe(200);
  });

  it.each([
    ["another content type", input, { "content-type": "text/plain" }, 400, "BAD_REQUEST"],
    ["no content type", input, { "content-type": null }, 400, "BAD_REQUEST"],
    ["a body that is not JSON", "{", {}, 400, "BAD_REQUEST"],
    ["a body over 64 KB", " ".repeat(64 * 1024 + 1), {}, 413, "PAYLOAD_TOO_LARGE"],
    ["no change", { ...input, changes: [] }, {}, 422, "INVALID_INPUT"],
    ["a field more", { ...input, workspaceId: "ws-2" }, {}, 422, "INVALID_INPUT"],
  ] as const)("%s is refused before the limit", async (_name, body, headers, status, code) => {
    expect(await refusal(await send(body, headers))).toEqual([status, code]);
    expect(state.order).toEqual(["session", "allow-list"]);
    expect(lines()).toMatchObject([{ outcome: "refused", reason: "invalid-input" }]);
  });

  it("reads a body of 64 KB", async () => {
    const text = JSON.stringify(input);
    const pad = 64 * 1024 - new TextEncoder().encode(text).length;
    expect((await send(text + " ".repeat(pad))).status).toBe(200);
  });

  it.each([
    ["board-save", person],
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
      expect(state.saved).toEqual([]);
      expect(lines()).toMatchObject([
        { level: "warn", outcome: "limited", reason: "rate-limited" },
        { level: "error", outcome: "unavailable", reason: "rate-limit" },
        { level: "error", outcome: "unavailable", reason: "rate-limit" },
      ]);
    },
  );

  // Row 9: whose project it is, or whether it is there at all, does not show.
  it("an unknown project, another workspace's and no workspace are the one 404 body", async () => {
    const bodies = [];
    for (const error of [
      new BusinessError("not-found"),
      new Denied(404, "not-a-member"),
      new Denied(403, "no-workspace"),
      new Denied(403, "role-too-low"),
    ]) {
      state.saveThrows = error;
      const response = await send(input, { "x-request-id": NOTE_ID });
      bodies.push(await response.clone().text());
      expect(await refusal(response)).toEqual([404, "NOT_FOUND"]);
    }
    expect(new Set(bodies).size).toBe(1);
    for (const line of lines()) expect(line).toMatchObject({ level: "info", reason: "not-found" });
  });

  it("a session with no active workspace gives the save none", async () => {
    state.session = { ...person, session: { activeOrganizationId: null } };
    await send();
    expect(state.saved).toMatchObject([{ workspaceId: null }]);
  });

  it("a session that ends on the way is 401", async () => {
    state.saveThrows = new Denied(401, "no-session");
    expect(await refusal(await send())).toEqual([401, "UNAUTHENTICATED"]);
    expect(lines()).toMatchObject([{ outcome: "refused", reason: "signed-out" }]);
  });

  it("a failure is 500, and its line says which with closed words", async () => {
    for (const [error, line] of [
      [new BusinessError("not-saved"), { reason: "failed" }],
      [new MissingEnvError("DATABASE_URL"), { reason: "not-configured" }],
      [new RangeError(NOTE), { reason: "unexpected", errorName: "RangeError" }],
      ["thrown text", { reason: "unexpected", errorName: "unknown" }],
    ] as const) {
      capture.lines.length = 0;
      state.saveThrows = error;
      expect(await refusal(await send())).toEqual([500, "INTERNAL_ERROR"]);
      expect(lines()).toMatchObject([{ level: "error", outcome: "failed", ...line }]);
    }
    state.sessionThrows = new Error(NOTE);
    expect(await refusal(await send())).toEqual([500, "INTERNAL_ERROR"]);
  });

  it("no id, place or word of a note is in any line", async () => {
    await send();
    state.saveThrows = new Error(NOTE);
    await send();
    await send({ ...input, changes: [] });
    const all = JSON.stringify(capture.lines);
    for (const never of [PROJECT_ID, NOTE_ID, "not-a-node", "19431", NOTE, "ws-1"]) {
      expect(all).not.toContain(never);
    }
  });
});
