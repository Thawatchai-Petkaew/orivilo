import { type Db, type Tx } from "@orivilo/db/client";
import { describe, expect, it, vi } from "vitest";
import { Denied, withWorkspace } from "./access.ts";
import { AI_SPEND_CAP_MICRO_USD, type Charge, createSpendCap, monthOf } from "./spend-cap.ts";

// The estimate tests below stand in for the helper's transaction; every other test in this file
// keeps the real `withWorkspace`.
vi.mock("./access.ts", async (importActual) => {
  const actual = await importActual<typeof import("./access.ts")>();
  return { ...actual, withWorkspace: vi.fn(actual.withWorkspace) };
});

/** A database that fails the test if anything touches it. */
const untouchable = new Proxy({} as Db, {
  get(_, key) {
    throw new Error(`the database was used (${String(key)})`);
  },
});

const iso = (nowIso: string) => {
  const { start, end } = monthOf(Date.parse(nowIso));
  return `${start.toISOString()} ${end.toISOString()}`;
};

// ORV-121 spend-cap-2, worked example 1.
describe("monthOf (the Bangkok calendar month)", () => {
  it("gives the two lines of worked example 1", () => {
    expect(iso("2026-10-31T16:59:59Z")).toBe("2026-09-30T17:00:00.000Z 2026-10-31T17:00:00.000Z");
    expect(iso("2026-10-31T17:00:00Z")).toBe("2026-10-31T17:00:00.000Z 2026-11-30T17:00:00.000Z");
  });

  it("starts the month at its first instant and ends it exclusive", () => {
    expect(iso("2026-09-30T17:00:00Z")).toBe("2026-09-30T17:00:00.000Z 2026-10-31T17:00:00.000Z");
    expect(iso("2026-09-30T16:59:59.999Z")).toBe(
      "2026-08-31T17:00:00.000Z 2026-09-30T17:00:00.000Z",
    );
  });

  it("rolls December into January of the next year", () => {
    expect(iso("2026-12-15T05:00:00Z")).toBe("2026-11-30T17:00:00.000Z 2026-12-31T17:00:00.000Z");
    expect(iso("2026-12-31T17:00:00Z")).toBe("2026-12-31T17:00:00.000Z 2027-01-31T17:00:00.000Z");
  });
});

describe("the cap", () => {
  it("is 5 US dollars in millionths", () => {
    expect(AI_SPEND_CAP_MICRO_USD).toBe(5_000_000);
  });
});

// The paths that never reach a workspace query, so no database is needed.
describe("createSpendCap before any query", () => {
  const forged = { workspaceId: "ws-a", userId: "u-1" } as unknown as Charge;
  const entry = { job: "interpret", model: "m", costMicroUsd: 1 } as const;

  it("check throws Denied without a session", async () => {
    const cap = createSpendCap({ access: { db: untouchable, getSession: async () => null } });
    await expect(cap.check(new Headers(), "ws-a")).rejects.toMatchObject({
      status: 401,
      reason: "no-session",
    });
    await expect(cap.check(new Headers(), "ws-a")).rejects.toBeInstanceOf(Denied);
  });

  it.each([null, undefined, ""])("check throws Denied for the workspace %s", async (id) => {
    const cap = createSpendCap({
      access: { db: untouchable, getSession: async () => ({ user: { id: "u-1" } }) },
    });
    await expect(cap.check(new Headers(), id)).rejects.toMatchObject({
      status: 403,
      reason: "no-workspace",
    });
  });

  it("check answers unavailable when the session read hangs past timeoutMs", async () => {
    const cap = createSpendCap({
      access: { db: untouchable, getSession: () => new Promise(() => {}) },
      timeoutMs: 50,
    });
    expect(await cap.check(new Headers(), "ws-a")).toEqual({ ok: false, reason: "unavailable" });
  });

  it("check answers unavailable when the session read fails", async () => {
    const cap = createSpendCap({
      access: {
        db: untouchable,
        getSession: async () => {
          throw new Error("boom");
        },
      },
    });
    expect(await cap.check(new Headers(), "ws-a")).toEqual({ ok: false, reason: "unavailable" });
  });

  // Only `check` makes a charge (tech.md section 4): the cast below is test code forging one.
  it("record refuses a charge check did not issue and touches no database", async () => {
    const getSession = vi.fn();
    const cap = createSpendCap({ access: { db: untouchable, getSession } });
    await expect(cap.record(forged, [entry])).rejects.toThrow("not issued");
    await expect(cap.record(forged, [])).rejects.toThrow("not issued");
    expect(getSession).not.toHaveBeenCalled();
  });

  it("record refuses a copy of a real-looking charge shape too", async () => {
    const cap = createSpendCap({ access: { db: untouchable, getSession: vi.fn() } });
    await expect(cap.record({ ...forged }, [entry])).rejects.toThrow("not issued");
  });
});

// ORV-339 T21 (row 12, `logo-estimate-1`, W2): the check takes the round's estimate. The month's
// total is read through a stand-in for `withWorkspace`'s transaction, so no database is needed.
describe("the estimate", () => {
  const CAP = AI_SPEND_CAP_MICRO_USD;
  const ESTIMATE = 134_400;
  const usingTotal = (total: number | string) =>
    vi.mocked(withWorkspace).mockImplementationOnce(async (_deps, _headers, _id, _role, fn) =>
      fn({
        userId: "u-1",
        workspaceId: "ws-a",
        role: "member",
        tx: {
          execute: async () => undefined,
          select: () => ({ from: () => ({ where: async () => [{ total }] }) }),
        } as unknown as Tx,
      }),
    );
  const check = async (total: number | string, estimate?: number) => {
    usingTotal(total);
    const cap = createSpendCap({ access: { db: untouchable, getSession: vi.fn() } });
    const answer = await cap.check(new Headers(), "ws-a", estimate);
    return answer.ok ? "run" : answer.reason === "capped" ? "refused" : answer.reason;
  };

  it("gives W2: run refused refused run", async () => {
    const answers = [];
    for (const total of [4_865_600, 4_865_601, 5_000_000, 0]) {
      answers.push(await check(total, ESTIMATE));
    }
    expect(answers.join(" ")).toBe("run refused refused run");
  });

  it("refuses a total at the cap, with an estimate of 0 and with none (the first half)", async () => {
    expect(await check(CAP, 0)).toBe("refused");
    expect(await check(CAP)).toBe("refused");
    expect(await check(CAP + 1)).toBe("refused");
  });

  it("refuses a total plus the estimate past the cap, and runs one that lands on it (the second half)", async () => {
    expect(await check(CAP - ESTIMATE + 1, ESTIMATE)).toBe("refused");
    expect(await check(CAP - ESTIMATE, ESTIMATE)).toBe("run");
    expect(await check(CAP - 1, 1)).toBe("run");
    expect(await check(CAP - 1, 2)).toBe("refused");
  });

  it("keeps today's answer when no estimate is passed", async () => {
    expect(await check(CAP - 1)).toBe("run");
    expect(await check(0)).toBe("run");
    expect(await check(CAP - 1, undefined)).toBe("run");
  });

  it.each([
    ["negative", -1],
    ["a fraction", 1.5],
    ["not a number", Number.NaN],
    ["infinite", Number.POSITIVE_INFINITY],
    ["past the safe integers", Number.MAX_SAFE_INTEGER + 1],
    ["a string", "134400" as unknown as number],
  ])("answers unavailable for an estimate that is %s, and reads nothing", async (_label, bad) => {
    vi.mocked(withWorkspace).mockClear();
    const cap = createSpendCap({ access: { db: untouchable, getSession: vi.fn() } });
    expect(await cap.check(new Headers(), "ws-a", bad)).toEqual({
      ok: false,
      reason: "unavailable",
    });
    expect(withWorkspace).not.toHaveBeenCalled();
  });

  it("accepts the largest safe integer as an estimate and refuses it as past the cap", async () => {
    expect(await check(0, Number.MAX_SAFE_INTEGER)).toBe("refused");
  });
});
