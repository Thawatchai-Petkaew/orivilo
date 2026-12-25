import type { ChatReply, ChatRequest } from "@orivilo/design-system";
import {
  CHAT_ANSWER_ERROR_CODES,
  type ChatEvent,
  chatEventSchema,
  type ChatNodeId,
} from "@orivilo/intent-engine";

/**
 * The browser's end of the chat (ORV-369 tech notes sections 2, 3 and 9; ORV-385 task B3): sends ids
 * and words to `POST /api/chat`, reads the answer a line at a time and gives the chat a snapshot
 * after each read. A question is never sent again by itself: only the person's press does that.
 */

/** The refusals the page has a line of its own for. */
const REFUSED_CODES = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "RATE_LIMITED",
  "AI_SPEND_CAP",
  "SERVICE_UNAVAILABLE",
  "AI_NOT_SET_UP",
] as const;

/** Why there is no answer. `OFFLINE`: the door was not reached. `OTHER`: nothing the page can word. */
export type ChatStoppedCode =
  (typeof REFUSED_CODES)[number] | (typeof CHAT_ANSWER_ERROR_CODES)[number] | "OFFLINE" | "OTHER";

/** What `askChat` throws. It holds a closed code and no text of the server's or the browser's. */
export class ChatStopped extends Error {
  constructor(
    readonly code: ChatStoppedCode,
    /**
     * When the question may be sent again, in ms since 1970, or null. A time and not a wait, because
     * the line that says it stays on the screen.
     */
    readonly retryAt: number | null = null,
  ) {
    super(code);
    this.name = "ChatStopped";
  }
}

/** The answer in pieces: words, and a node where its name stands. */
export type AnswerPart = string | { node: string };
export type Answer = ChatReply & { parts: readonly AnswerPart[] };

/** What `chatInputSchema` takes back of the conversation: so many exchanges, so many characters. */
const EARLIER_MAX = 6;
const EARLIER_MAX_CHARS = 12_000;

type Exchange = { scope: string | null; question: string; answer: string };

/** The newest finished exchanges that fit, oldest first. None is left out between two that are sent. */
function newestThatFit(finished: readonly Exchange[]): Exchange[] {
  const sent: Exchange[] = [];
  let chars = 0;
  for (const exchange of finished.slice(-EARLIER_MAX).reverse()) {
    chars += exchange.question.length + exchange.answer.length;
    if (chars > EARLIER_MAX_CHARS) break;
    sent.unshift(exchange);
  }
  return sent;
}

/** The refusal of an error answer: its closed code, and when to come back. */
async function refusalOf(response: Response): Promise<ChatStopped> {
  let code: unknown;
  try {
    code = ((await response.json()) as { error?: { code?: unknown } }).error?.code;
  } catch {
    // Not our error body: a page of the platform, or one that broke off.
  }
  const wait = response.headers.get("retry-after");
  return new ChatStopped(
    REFUSED_CODES.find((known) => known === code) ?? "OTHER",
    wait !== null && /^\d+$/.test(wait) ? Date.now() + Number(wait) * 1_000 : null,
  );
}

/** The events of one read of the answer. A line may be split over two reads. */
async function* eventsOf(body: ReadableStream<Uint8Array>): AsyncGenerator<ChatEvent[]> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let held = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      const lines = (held + decoder.decode(value, { stream: true })).split("\n");
      held = lines.pop() ?? "";
      yield lines.map((line) => chatEventSchema.parse(JSON.parse(line)));
    }
  } finally {
    // The person stopped, or the answer broke: nothing more is read. A stream that failed rejects.
    reader.cancel().catch(() => {});
  }
}

/**
 * The chat's `onAsk` for one project. It keeps the finished exchanges of the open page, with each
 * node's name as its marker, and sends the newest that fit; a stopped or failed one is not kept. One
 * is made per open page, so a language switch must not make a new one: `nodeTitle` is read at each
 * snapshot.
 */
export function askChat({
  projectId,
  nodeTitle,
}: {
  projectId: string;
  nodeTitle: (id: ChatNodeId) => string;
}) {
  const finished: Exchange[] = [];

  return async function* ask(request: ChatRequest, signal: AbortSignal): AsyncGenerator<Answer> {
    const { text: question, scope = null } = request;
    let response: Response;
    try {
      response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectId, scope, question, earlier: newestThatFit(finished) }),
        cache: "no-store",
        signal,
      });
    } catch {
      throw new ChatStopped("OFFLINE");
    }
    if (!response.ok || response.body === null) throw await refusalOf(response);

    const parts: (string | { node: ChatNodeId })[] = [];
    let cut: boolean | undefined;
    const snapshot = (): Answer => ({
      text: parts.map((part) => (typeof part === "string" ? part : nodeTitle(part.node))).join(""),
      basis: "ai",
      nodeIds: [...new Set(parts.flatMap((part) => (typeof part === "string" ? [] : part.node)))],
      parts: [...parts],
      ...(cut ? { cut } : {}),
    });

    try {
      for await (const events of eventsOf(response.body)) {
        for (const event of events) {
          if (event.t === "error") throw new ChatStopped(event.code);
          if (event.t === "end") cut = event.cut;
          else if (event.t === "node") parts.push({ node: event.id });
          else if (event.t === "text") {
            const last = parts.at(-1);
            if (typeof last === "string") parts[parts.length - 1] = last + event.v;
            else parts.push(event.v);
          }
        }
        if (cut !== undefined) break;
        if (parts.length > 0) yield snapshot();
      }
    } catch (error) {
      if (error instanceof ChatStopped) throw error;
      // The connection broke off, or a line was none of ours.
      throw new ChatStopped("UPSTREAM_FAILED");
    }
    // It closed without its end, or it ended with nothing to show.
    if (cut === undefined || parts.length === 0) throw new ChatStopped("UPSTREAM_FAILED");
    yield snapshot();
    // Reached only when the chat took the whole answer: a press of Stop ends this before it.
    finished.push({
      scope,
      question,
      answer: parts.map((p) => (typeof p === "string" ? p : `[[${p.node}]]`)).join(""),
    });
  };
}
