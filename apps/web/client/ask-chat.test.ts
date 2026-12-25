import type { ChatRequest } from "@orivilo/design-system";
import { chatInputSchema, type ChatEvent } from "@orivilo/intent-engine";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Answer, askChat, ChatStopped, type ChatStoppedCode } from "./ask-chat";

// ORV-385 task B3, the page's end of the wire (ORV-369 tech notes sections 2, 3 and 9).

const PROJECT = "11111111-1111-4111-8111-111111111111";
const TITLES: Record<string, string> = { positioning: "จุดยืน", name: "ชื่อ" };

const fetchSpy = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
beforeEach(() => {
  fetchSpy.mockReset();
  vi.stubGlobal("fetch", fetchSpy);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const START: ChatEvent = { t: "start", pad: "  " };
const END: ChatEvent = { t: "end", cut: false };
const text = (v: string): ChatEvent => ({ t: "text", v });
const node = (id: "positioning" | "name"): ChatEvent => ({ t: "node", id });
const lines = (...events: ChatEvent[]) => events.map((e) => `${JSON.stringify(e)}\n`).join("");

/** An answer whose body arrives in exactly these reads. */
function reads(...pieces: (string | Uint8Array | Error)[]) {
  const cancel = vi.fn();
  const left = [...pieces];
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        const next = left.shift();
        if (next === undefined) controller.close();
        else if (next instanceof Error) controller.error(next);
        else controller.enqueue(typeof next === "string" ? new TextEncoder().encode(next) : next);
      },
      cancel,
    },
    { highWaterMark: 0 },
  );
  return { response: new Response(body), cancel };
}
const answers = (...pieces: Parameters<typeof reads>) =>
  fetchSpy.mockResolvedValueOnce(reads(...pieces).response);

const ask = () => askChat({ projectId: PROJECT, nodeTitle: (id) => TITLES[id] ?? id });
const request = (question: string, scope?: string | null): ChatRequest => ({
  text: question,
  mentions: [],
  ...(scope === undefined ? {} : { scope }),
});
async function all(answer: AsyncIterable<Answer>): Promise<Answer[]> {
  const got: Answer[] = [];
  for await (const snapshot of answer) got.push(snapshot);
  return got;
}
const open = () => new AbortController().signal;
/** The error an answer ends with. */
async function stopped(answer: AsyncIterable<Answer>): Promise<ChatStopped> {
  const error = await all(answer).then(
    () => undefined,
    (e: unknown) => e,
  );
  if (!(error instanceof ChatStopped)) throw new Error(`not a ChatStopped: ${String(error)}`);
  return error;
}
/** What the chat does when the person stops: it takes no more of the answer. */
async function stopAfterFirst(answer: AsyncGenerator<Answer>) {
  expect((await answer.next()).done).toBe(false);
  await answer.return(undefined);
}
const sentBody = (call: number) => JSON.parse(fetchSpy.mock.calls[call]![1].body as string);

describe("what is sent", () => {
  it("is one JSON question to the door, with ids and words only", async () => {
    answers(lines(START, text("ok"), END));
    const signal = open();
    await all(
      ask()({ ...request("ทำไม", "positioning"), mentions: ["x"], contextNodeId: "y" }, signal),
    );
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("/api/chat");
    expect(init).toMatchObject({
      method: "POST",
      headers: { "content-type": "application/json" },
    });
    expect(init.signal).toBe(signal);
    expect(sentBody(0)).toEqual({
      projectId: PROJECT,
      scope: "positioning",
      question: "ทำไม",
      earlier: [],
    });
    expect(chatInputSchema.safeParse(sentBody(0)).success).toBe(true);
  });

  it("is about the whole brand when the chat has no scope", async () => {
    answers(lines(START, text("ok"), END));
    await all(ask()(request("q"), open()));
    expect(sentBody(0).scope).toBeNull();
  });
});

describe("the answer", () => {
  it("gives a snapshot for each read, with each name at its place", async () => {
    answers(
      lines(START),
      lines(text("ดูที่ "), node("positioning")),
      lines(text(" ก่อน"), text(" แล้ว "), node("name"), node("positioning")),
      lines(END),
    );
    const got = await all(ask()(request("q", null), open()));
    const whole = {
      text: "ดูที่ จุดยืน ก่อน แล้ว ชื่อจุดยืน",
      basis: "ai",
      nodeIds: ["positioning", "name"],
      parts: [
        "ดูที่ ",
        { node: "positioning" },
        " ก่อน แล้ว ",
        { node: "name" },
        { node: "positioning" },
      ],
    };
    expect(got).toEqual([
      {
        text: "ดูที่ จุดยืน",
        basis: "ai",
        nodeIds: ["positioning"],
        parts: ["ดูที่ ", { node: "positioning" }],
      },
      whole,
      whole,
    ]);
  });

  it("puts together an event, and a Thai letter, split over two reads", async () => {
    const bytes = new TextEncoder().encode(lines(START, text("จุดยืน"), END));
    const inLetter = bytes.indexOf(0xe0) + 1;
    answers(bytes.slice(0, inLetter), bytes.slice(inLetter, -4), bytes.slice(-4));
    expect((await all(ask()(request("q"), open()))).at(-1)?.text).toBe("จุดยืน");
  });

  it("says that it was cut on its last snapshot only", async () => {
    answers(lines(START, text("a")), lines({ t: "end", cut: true }));
    const got = await all(ask()(request("q"), open()));
    expect(got.map((a) => a.cut)).toEqual([undefined, true]);
  });

  it("reads no more after the end", async () => {
    const { response, cancel } = reads(lines(START, text("a"), END), lines(text("b")));
    fetchSpy.mockResolvedValueOnce(response);
    expect((await all(ask()(request("q"), open()))).at(-1)?.text).toBe("a");
    expect(cancel).toHaveBeenCalledTimes(1);
  });
});

describe("no answer", () => {
  const refusal = (status: number, body: string, headers: Record<string, string> = {}) =>
    fetchSpy.mockResolvedValueOnce(new Response(body, { status, headers }));
  const errorOf = (code: string) =>
    JSON.stringify({ error: { code, message: "m", requestId: "r", retryable: false } });

  it.each<[number, ChatStoppedCode]>([
    [401, "UNAUTHENTICATED"],
    [403, "FORBIDDEN"],
    [404, "NOT_FOUND"],
    [429, "RATE_LIMITED"],
    [429, "AI_SPEND_CAP"],
    [503, "SERVICE_UNAVAILABLE"],
    [503, "AI_NOT_SET_UP"],
  ])("a refusal %i %s keeps its code", async (status, code) => {
    refusal(status, errorOf(code));
    expect(await stopped(ask()(request("q"), open()))).toMatchObject({ code, retryAt: null });
    // Only the person's press sends it again.
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("a limit says when to come back, from the wait the server gave", async () => {
    vi.useFakeTimers({ now: 1_000_000, toFake: ["Date"] });
    refusal(429, errorOf("RATE_LIMITED"), { "retry-after": "90" });
    expect((await stopped(ask()(request("q"), open()))).retryAt).toBe(1_090_000);
    refusal(429, errorOf("RATE_LIMITED"), { "retry-after": "Wed, 21 Oct 2026 07:28:00 GMT" });
    expect((await stopped(ask()(request("q"), open()))).retryAt).toBeNull();
  });

  it.each([
    ["a code with no line of its own", errorOf("INVALID_INPUT")],
    ["a page that is not ours", "<html>504</html>"],
    ["an empty JSON body", "null"],
  ])("%s is OTHER, with none of its words", async (_, body) => {
    refusal(500, body);
    const error = await stopped(ask()(request("q"), open()));
    expect(error.code).toBe("OTHER");
    expect(error.message).toBe("OTHER");
  });

  it("a door that is not reached is OFFLINE", async () => {
    fetchSpy.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect((await stopped(ask()(request("q"), open()))).code).toBe("OFFLINE");
  });

  it.each(["TIMEOUT", "UPSTREAM_FAILED"] as const)(
    "a failure %s after the first words keeps its code",
    async (code) => {
      answers(lines(START, text("a")), lines({ t: "error", code }));
      expect((await stopped(ask()(request("q"), open()))).code).toBe(code);
    },
  );

  it.each<[string, Parameters<typeof reads>]>([
    ["closes with no end", [lines(START, text("a"))]],
    ["breaks off", [lines(START, text("a")), new TypeError("network error")]],
    ["holds a line that is not JSON", [lines(START), "oops\n", lines(END)]],
    ["names a node of no closed list", [lines(START), '{"t":"node","id":"x"}\n', lines(END)]],
    ["ends with no words", [lines(START, END)]],
  ])("an answer that %s has failed", async (_, pieces) => {
    answers(...pieces);
    expect((await stopped(ask()(request("q"), open()))).code).toBe("UPSTREAM_FAILED");
  });
});

describe("what goes back in `earlier`", () => {
  it("is each finished exchange with its scope, the names as markers, oldest first", async () => {
    const chat = ask();
    answers(lines(START, text("ดู "), node("positioning"), END));
    await all(chat(request("one", "name"), open()));
    answers(lines(START, text("b"), { t: "end", cut: true }));
    await all(chat(request("two", null), open()));
    answers(lines(START, text("c"), END));
    await all(chat(request("three", null), open()));
    expect(sentBody(2).earlier).toEqual([
      { scope: "name", question: "one", answer: "ดู [[positioning]]" },
      { scope: null, question: "two", answer: "b" },
    ]);
  });

  it("leaves out one that failed and one that was stopped, also at its last words", async () => {
    const chat = ask();
    answers(lines(START, text("a")), lines({ t: "error", code: "TIMEOUT" }));
    await stopped(chat(request("failed"), open()));

    const { response, cancel } = reads(lines(START, text("a")), lines(text("b"), END));
    fetchSpy.mockResolvedValueOnce(response);
    await stopAfterFirst(chat(request("stopped"), open()));
    expect(cancel).toHaveBeenCalledTimes(1);

    answers(lines(START, text("a"), END));
    await stopAfterFirst(chat(request("stopped at the end"), open()));

    answers(lines(START, text("a"), END));
    await all(chat(request("next"), open()));
    expect(sentBody(3).earlier).toEqual([]);
  });

  it("is the newest six", async () => {
    const chat = ask();
    for (let i = 0; i < 8; i += 1) {
      answers(lines(START, text("a"), END));
      await all(chat(request(`q${i}`, null), open()));
    }
    expect(sentBody(7).earlier.map((e: { question: string }) => e.question)).toEqual([
      "q1",
      "q2",
      "q3",
      "q4",
      "q5",
      "q6",
    ]);
    expect(chatInputSchema.safeParse(sentBody(7)).success).toBe(true);
  });

  // The question takes 1 of the characters.
  it.each([
    [5_999, ["b", "c"]],
    [6_000, ["c"]],
  ])("is what the door takes in all: 6,000 and then %i characters", async (length, sent) => {
    const chat = ask();
    for (const [question, answer] of [
      ["a", "x"],
      ["b", "x".repeat(length)],
      ["c", "x".repeat(5_999)],
    ] as const) {
      answers(lines(START, text(answer), END));
      await all(chat(request(question, null), open()));
    }
    answers(lines(START, text("d"), END));
    await all(chat(request("d", null), open()));
    expect(sentBody(3).earlier.map((e: { question: string }) => e.question)).toEqual(sent);
    expect(chatInputSchema.safeParse(sentBody(3)).success).toBe(true);
  });

  it("is kept for one open page only", async () => {
    answers(lines(START, text("a"), END));
    await all(ask()(request("one"), open()));
    answers(lines(START, text("a"), END));
    await all(ask()(request("two"), open()));
    expect(sentBody(1).earlier).toEqual([]);
  });
});
