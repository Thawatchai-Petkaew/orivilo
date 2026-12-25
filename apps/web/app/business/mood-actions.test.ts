import { type Limit, type Subject } from "@orivilo/auth";
import { captureLines, expectLineShape } from "@orivilo/auth/log-testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ORV-370 tech notes section 7: `putBackMoodPicture` follows `pickLogoDraft`: a `write` unit, one
// row, no model. The service is a fake that refuses as the real one does (the real one is proven
// against a database in `mood.integration.test.ts`).

const state = vi.hoisted(() => ({
  session: null as {
    user: { id: string; email?: string };
    session: { activeOrganizationId: string | null };
  } | null,
  order: [] as string[],
  limiter: "ok" as "ok" | "limited" | "unavailable" | "throws",
  consumed: [] as string[],
  /** The pictures of the fake service: the workspace and project each sits in. */
  pictures: [] as { id: string; workspaceId: string; projectId: string }[],
  picks: [] as string[],
  throws: null as unknown,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("../../server/auth", () => ({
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
vi.mock("../../server/rate-limit", () => ({
  subjectFromHeaders: () => "ip-1",
  limiter: () => ({
    async consume(limit: Limit, subject: Subject) {
      state.order.push("consume");
      if (state.limiter === "throws") throw new Error("the store is down");
      if (state.limiter === "unavailable") return { ok: false, reason: "unavailable" };
      if (state.limiter === "limited") return { ok: false, reason: "limited", retryAfter: 42 };
      state.consumed.push(`${limit.name}:${"ip" in subject ? subject.ip : subject.user}`);
      return { ok: true };
    },
  }),
}));
vi.mock("@orivilo/auth", async (importOriginal) => {
  const real = await importOriginal<typeof import("@orivilo/auth")>();
  return {
    ...real,
    moodService: () => ({
      async putBack(
        _h: Headers,
        workspaceId: string,
        input: { projectId: string; pictureId: string },
      ) {
        state.order.push("put-back");
        if (state.throws !== null) throw state.throws;
        const found = state.pictures.find(
          (p) =>
            p.id === input.pictureId &&
            p.projectId === input.projectId &&
            p.workspaceId === workspaceId,
        );
        if (!found) throw new real.BusinessError("not-found");
        state.picks.push(found.id);
        return { pickId: "pick-1" };
      },
    }),
  };
});

const { putBackMoodPicture } = await import("./mood-actions");
const { BusinessError, Denied } = await import("@orivilo/auth");

const person = {
  user: { id: "P", email: "reader@example.com" },
  session: { activeOrganizationId: "ws-1" },
};
const PROJECT = "11111111-1111-4111-8111-111111111111";
const OTHER_PROJECT = "33333333-3333-4333-8333-333333333333";
const MINE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER_PROJECTS = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const FOREIGN = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const UNKNOWN = "99999999-9999-4999-8999-999999999999";
const put = (pictureId = MINE, projectId = PROJECT) => putBackMoodPicture({ projectId, pictureId });

let capture: ReturnType<typeof captureLines>;

beforeEach(() => {
  vi.stubEnv("READ_ALLOWED_EMAILS", "reader@example.com");
  Object.assign(state, {
    session: person,
    order: [],
    limiter: "ok",
    consumed: [],
    pictures: [
      { id: MINE, workspaceId: "ws-1", projectId: PROJECT },
      { id: OTHER_PROJECTS, workspaceId: "ws-1", projectId: OTHER_PROJECT },
      { id: FOREIGN, workspaceId: "ws-2", projectId: PROJECT },
    ],
    picks: [],
    throws: null,
  });
  capture = captureLines();
});
afterEach(() => {
  capture.restore();
  vi.unstubAllEnvs();
});

describe("putBackMoodPicture", () => {
  it("counts one write and saves one pick", async () => {
    expect(await put()).toEqual({ ok: true, value: { pickId: "pick-1" } });
    expect(state.order).toEqual(["session", "consume", "put-back"]);
    expect(state.consumed).toEqual(["write:P"]);
    expect(state.picks).toEqual([MINE]);
    expect(capture.lines.map((line) => expectLineShape(line))).toMatchObject([
      { route: "business/putBackMoodPicture", outcome: "ok" },
    ]);
  });

  it("answers another project's, another workspace's and an unknown picture as one not-found", async () => {
    const answers = [];
    for (const id of [OTHER_PROJECTS, FOREIGN, UNKNOWN]) {
      const out = await put(id);
      answers.push(out.ok ? out : { ...out, requestId: "x" });
    }
    expect(answers[0]).toMatchObject({ ok: false, error: "not-found" });
    expect(answers[1]).toEqual(answers[0]);
    expect(answers[2]).toEqual(answers[0]);
    expect(state.picks).toEqual([]);
  });

  it("refuses the signed out, the unapproved and a bad input", async () => {
    state.session = null;
    expect(await put()).toMatchObject({ ok: false, error: "signed-out" });
    expect(state.consumed).toEqual(["signed-out:ip-1"]);
    state.session = { ...person, user: { id: "P", email: "other@example.com" } };
    expect(await put()).toMatchObject({ ok: false, error: "forbidden" });
    state.session = person;
    expect(await put("x")).toMatchObject({ ok: false, error: "invalid-input" });
    expect(state.order).not.toContain("put-back");
  });

  it.each([
    ["limited", "rate-limited"],
    ["unavailable", "unavailable"],
    ["throws", "unavailable"],
  ] as const)("saves nothing when the write limit is %s", async (limiter, error) => {
    state.limiter = limiter;
    expect(await put()).toMatchObject({ ok: false, error });
    expect(state.picks).toEqual([]);
  });

  it.each([
    ["not-saved", () => new BusinessError("not-saved"), "failed"],
    ["invalid-input", () => new BusinessError("invalid-input"), "invalid-input"],
    ["denied", () => new Denied(404, "not-a-member"), "workspace-not-found"],
    ["a throw", () => new Error("driver text"), "failed"],
  ] as const)("words a service that answers %s", async (_, thrown, error) => {
    state.throws = thrown();
    expect(await put()).toMatchObject({ ok: false, error });
    expect(capture.lines.join("\n")).not.toContain("driver text");
  });
});
