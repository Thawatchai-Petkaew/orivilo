import { afterEach, beforeEach, expect, it, vi } from "vitest";

// ORV-383 tech notes section 6: the sweep starts after the answer, for the one workspace it was given.
const state = vi.hoisted(() => ({
  later: [] as (() => unknown)[],
  swept: [] as [{ db: unknown; remove: (key: string) => Promise<void> }, string][],
  removed: [] as string[],
  configured: true,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (task: () => unknown) => void state.later.push(task) }));
vi.mock("./auth", () => ({ accessDeps: () => ({ db: "the db" }) }));
vi.mock("./logo-storage", () => ({
  logoStorageConfigured: () => state.configured,
  pictureStorage: () => ({ remove: async (key: string) => void state.removed.push(key) }),
}));
vi.mock("@orivilo/auth", () => ({
  sweepPictures: async (...given: (typeof state.swept)[number]) => void state.swept.push(given),
}));
const { sweepAfterAnswer } = await import("./picture-sweep");

beforeEach(() => {
  Object.assign(state, { later: [], swept: [], removed: [], configured: true });
});
afterEach(() => vi.clearAllMocks());

it("waits for the answer, then sweeps the workspace with the pictures' own delete", async () => {
  sweepAfterAnswer("ws-1");
  expect(state.swept).toEqual([]);
  await state.later[0]?.();
  expect(state.swept).toMatchObject([[{ db: "the db" }, "ws-1"]]);
  await state.swept[0]?.[0].remove("ws-1/key");
  expect(state.removed).toEqual(["ws-1/key"]);
});

it("does not start with no storage set up", () => {
  state.configured = false;
  sweepAfterAnswer("ws-1");
  expect(state.later).toEqual([]);
});
