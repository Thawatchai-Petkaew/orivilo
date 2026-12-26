import type { OpenedProject } from "@orivilo/auth";
import { captureLines } from "@orivilo/auth/log-testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ORV-369 tech notes sections 2 and 3: the board of an opened project, and the answer on the wire.

const state = vi.hoisted(() => ({ records: 0 }));
vi.mock("server-only", () => ({}));
vi.mock("./ai-usage", () => ({
  recordUsage: async () => {
    state.records += 1;
  },
}));

const fetchSpy = vi.fn<() => Promise<Response>>();
vi.stubGlobal("fetch", fetchSpy);

const { chatBoardFor, streamChatAnswer } = await import("./chat");

const INTAKE_ID = "22222222-2222-4222-8222-222222222222";
const opened: OpenedProject = {
  project: { id: "p-1", name: "Shop Name", createdAt: new Date("2026-11-19T03:15:00Z") },
  intakeId: INTAKE_ID,
  intake: { version: "intake-1", idea: "fresh coffee" },
  savedAt: new Date("2026-11-19T03:15:00Z"),
  reading: null,
  positioning: { intakeId: INTAKE_ID, choice: null, draft: null },
  brandDraft: null,
  brandDraftUnreadable: false,
  draftModels: {},
  foundation: [],
  logo: { newest: null, picked: null },
  run: { events: [], count: 0, now: 0 },
};

const chunk = (content: string, finish: string | null = null) =>
  `data: ${JSON.stringify({
    model: "anthropic/claude-sonnet-5.5",
    choices: [{ delta: { content }, finish_reason: finish }],
  })}\n\n`;

const answer = () =>
  streamChatAnswer({
    apiKey: "sk-or-test-not-a-real-key",
    charge: { workspaceId: "ws-1", userId: "P" } as never,
    board: chatBoardFor(opened, null),
    input: { projectId: "p-1", scope: null, question: "who", earlier: [] },
    requestSignal: new AbortController().signal,
  });

let capture: ReturnType<typeof captureLines>;
beforeEach(() => {
  capture = captureLines();
  state.records = 0;
  fetchSpy.mockReset();
  fetchSpy.mockResolvedValue(new Response(chunk("hello", "stop")));
});
afterEach(() => capture.restore());

describe("chatBoardFor", () => {
  it("holds the thirteen nodes and what is saved", () => {
    const board = chatBoardFor(opened, null);
    expect(board).toHaveLength(13);
    expect(JSON.stringify(board)).toContain("fresh coffee");
  });

  it("says making of a node whose step holds a live claim", () => {
    const events: OpenedProject["run"]["events"] = [
      { kind: "claimed", id: "c1", step: "brand", by: "person", at: 1_000 },
    ];
    const board = chatBoardFor({ ...opened, run: { events, count: 1, now: 2_000 } }, null);
    expect(board.find((n) => n.id === "core-idea")).toMatchObject({ status: "making" });
  });
});

describe("streamChatAnswer", () => {
  it("starts with a line padded to 1,024 bytes", async () => {
    const [first] = (await new Response(answer().body).text()).split("\n");
    expect(new TextEncoder().encode(`${first}\n`)).toHaveLength(1_024);
    expect(JSON.parse(first!)).toMatchObject({ t: "start" });
  });

  it("is done, with the usage written once, though nobody reads the body", async () => {
    await answer().done;
    expect(state.records).toBe(1);
  });

  it("is done, and writes no more, after the body is cancelled at once", async () => {
    const { body, done } = answer();
    await body.cancel();
    await expect(done).resolves.toBeUndefined();
    expect(state.records).toBe(1);
  });
});
