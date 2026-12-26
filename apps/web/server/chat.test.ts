import type { OpenedProject } from "@orivilo/auth";
import { captureLines } from "@orivilo/auth/log-testing";
import { chatBoardOf } from "@orivilo/intent-engine";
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
const { viewOfOpened } = await import("../app/business/data");

const INTAKE_ID = "22222222-2222-4222-8222-222222222222";
const opened = {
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
} as unknown as OpenedProject;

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
  it("holds the fourteen nodes and what is saved", () => {
    const board = chatBoardFor(opened, null);
    expect(board).toHaveLength(14);
    expect(JSON.stringify(board)).toContain("fresh coffee");
  });

  // ORV-385 row 12: a draft that waits for the person's word is on the page and in the chat alike.
  it("is made of the view the page shows, with its drafts as drafts", () => {
    const made = { intakeId: INTAKE_ID, modelId: "m", adapter: { id: "a", version: "1" } };
    const drafted = {
      ...opened,
      intake: { version: "intake-1", idea: "fresh coffee", value: "same day" },
      positioning: {
        intakeId: INTAKE_ID,
        choice: null,
        draft: {
          ...made,
          id: "d-1",
          job: "positioning-draft",
          promptVersion: "p",
          options: [{ statement: "Fresh every day", quotes: [] }],
        },
      },
      logo: { newest: null, picked: null },
    } as unknown as OpenedProject;
    const board = chatBoardFor(drafted, null);
    expect(board).toEqual(chatBoardOf(viewOfOpened(drafted), null));
    expect(board.find((n) => n.id === "positioning")).toMatchObject({
      status: "ai-draft",
      values: { aiDraftStatement1: "Fresh every day" },
    });
    expect(board.find((n) => n.id === "architecture")).toMatchObject({ status: "rule" });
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
