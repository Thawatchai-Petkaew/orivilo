import "server-only";
import { type Charge, logStep, type OpenedProject, type UsageEntry } from "@orivilo/auth";
import {
  CHAT_JOB,
  CHAT_MAX_TOKENS,
  CHAT_MODEL,
  CHAT_TIMEOUT_MS,
  type ChatBoard,
  chatBoardOf,
  chatEvents,
  type ChatEvent,
  type ChatInput,
  chatRequestOf,
  openRouterStream,
  toBusinessView,
} from "@orivilo/intent-engine";
import { recordUsage } from "./ai-usage";

/**
 * The `chat` job on the server (ORV-369 tech notes sections 2 and 3): the board of an opened project,
 * and one model call whose answer is written to the browser a line at a time. The read of the model
 * does not depend on the browser: when it stops or leaves, the model is still read to its end, so
 * the charge is known and counted. No question, answer, value or id reaches a line.
 */

/** The first line is padded to this size: a browser may hold back a smaller response. */
const START_BYTES = 1_024;

/** What the chat knows of the project, from the same view the screen shows. */
export function chatBoardFor(opened: OpenedProject, scope: ChatInput["scope"]): ChatBoard {
  const view = toBusinessView({
    project: {
      id: opened.project.id,
      name: opened.project.name,
      createdAt: opened.savedAt.toISOString(),
    },
    intake: opened.intake,
    reading: opened.reading,
    positioning: opened.positioning,
    brandDraft: opened.brandDraft,
    draftModels: opened.draftModels,
    foundation: opened.foundation,
    logo: opened.logo,
  });
  return chatBoardOf(view, scope);
}

const encoder = new TextEncoder();
const line = (event: ChatEvent) => encoder.encode(`${JSON.stringify(event)}\n`);
const startLine = () =>
  line({ t: "start", pad: " ".repeat(START_BYTES - line({ t: "start", pad: "" }).length) });

/**
 * Starts the one call. `body` is the answer on the wire; `done` settles once the model has been read
 * to its end, the usage recorded and the step line written, whatever became of `body`.
 */
export function streamChatAnswer({
  apiKey,
  charge,
  board,
  input,
  requestSignal,
}: {
  apiKey: string;
  charge: Charge;
  board: ChatBoard;
  input: ChatInput;
  /** Only tells whether the browser left; it never reaches the model call. */
  requestSignal: AbortSignal;
}): { body: ReadableStream<Uint8Array>; done: Promise<void> } {
  const started = performance.now();
  let cancelled = false;
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
    cancel() {
      cancelled = true;
    },
  });
  // A cancelled stream takes nothing more.
  const send = (bytes: Uint8Array) => {
    if (!cancelled) controller.enqueue(bytes);
  };
  send(startLine());

  async function read(): Promise<void> {
    // Before the call, a reader who has left costs nothing, where the server is told that they left:
    // Vercel tells a function only when it opts in, and this one does not (ORV-369 tech notes
    // section 7). After the call has begun, the answer is read to its end.
    if (requestSignal.aborted) {
      logStep({
        step: "chat",
        outcome: "stopped",
        level: "info",
        durationMs: performance.now() - started,
      });
      controller.close();
      return;
    }
    const calls: UsageEntry[] = [];
    // One signal over the whole call, its stream included.
    const timeout = AbortSignal.timeout(CHAT_TIMEOUT_MS);
    const call = openRouterStream({
      apiKey,
      model: CHAT_MODEL,
      fetch: (url, init) => fetch(url, init as RequestInit),
      signal: () => timeout,
      maxTokens: CHAT_MAX_TOKENS,
      onCall: (c) => calls.push({ job: CHAT_JOB, model: CHAT_MODEL, costMicroUsd: c.costMicroUsd }),
    });
    let cut = false;
    let failure: "timeout" | "failed" | undefined;
    try {
      for await (const event of chatEvents(call(chatRequestOf(board, input)))) {
        if (event.t === "end") cut = event.cut;
        send(line(event));
      }
    } catch {
      // The error's own text may hold words of the turn or of the provider: only its kind is kept.
      failure = timeout.aborted ? "timeout" : "failed";
      send(line({ t: "error", code: failure === "timeout" ? "TIMEOUT" : "UPSTREAM_FAILED" }));
    }
    await recordUsage(charge, calls);
    const stopped = cancelled || requestSignal.aborted;
    logStep({
      step: "chat",
      outcome: failure ?? (stopped ? "stopped" : cut ? "cut" : "answered"),
      level: failure ? "warn" : "info",
      durationMs: performance.now() - started,
    });
    if (!cancelled) controller.close();
  }

  return { body, done: read() };
}
