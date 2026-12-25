import {
  atBoundary,
  BusinessError,
  businessService,
  Denied,
  type Ended,
  type ErrorCode,
  errorResponse,
  LIMITS,
  logStep,
  type OpenedProject,
  type Reason,
  REQUEST_ID_HEADER,
  requestIdOf,
} from "@orivilo/auth";
import { MissingEnvError } from "@orivilo/db";
import { BodyTooLargeError, chatInputSchema, readBounded } from "@orivilo/intent-engine";
import { after } from "next/server";
import { openAiCall } from "../../../server/ai-draft";
import { accessDeps, auth } from "../../../server/auth";
import { chatBoardFor, streamChatAnswer } from "../../../server/chat";
import { limiter, subjectFromHeaders } from "../../../server/rate-limit";
import { mayRead } from "../../../server/read-access";

/**
 * `POST /api/chat`, the door of the chat (ORV-369 tech notes sections 2, 3 and 6). A route and not a
 * server action, because actions are sent one at a time and an answer would hold up every save.
 * The order is fixed: session, approved list, request and input, project, key, `chat` limit, spend
 * cap, then the stream with one model call. A refusal before the call is an ordinary error body; a
 * failure after it is an event in the stream. It writes nothing but the limit's counter and the
 * usage record.
 */

/** Holds the 60 s of the model call and what comes before and after it. */
export const maxDuration = 75;

/** The most bytes of a request body; more is not read. */
const BODY_MAX_BYTES = 96 * 1024;

function ended(
  requestId: string,
  code: ErrorCode,
  ending: Ended<Response>["ending"],
  retryAfter?: number,
): Ended<Response> {
  return {
    value: errorResponse(code, requestId, {
      headers: {
        "cache-control": "no-store",
        ...(retryAfter === undefined ? {} : { "retry-after": String(retryAfter) }),
      },
    }),
    ending,
  };
}

export async function POST(request: Request): Promise<Response> {
  const h = request.headers;
  const requestId = requestIdOf(h);
  const started = performance.now();
  const refused = (code: ErrorCode, reason: Reason) =>
    ended(requestId, code, { level: "info", outcome: "refused", reason });
  const failed = (reason: Reason, errorName?: string) =>
    ended(requestId, "INTERNAL_ERROR", {
      level: "error",
      outcome: "failed",
      reason,
      ...(errorName === undefined ? {} : { errorName }),
    });
  const down = (reason: Reason) =>
    ended(requestId, "SERVICE_UNAVAILABLE", { level: "error", outcome: "unavailable", reason });
  /** `Denied` by its status, as the actions word it: a 404 is the one 404 (security rule 9). */
  const denied = (status: Denied["status"]) =>
    status === 401
      ? refused("UNAUTHENTICATED", "signed-out")
      : status === 403
        ? refused("FORBIDDEN", "forbidden")
        : refused("NOT_FOUND", "not-found");

  return atBoundary<Response>({ requestId, route: "api/chat" }, async () => {
    try {
      // 1. The session. With none, the `signed-out` limit by address is counted.
      const session = await auth().api.getSession({ headers: h });
      if (!session) {
        try {
          const counted = await limiter().consume(LIMITS["signed-out"], {
            ip: subjectFromHeaders(h),
          });
          if (!counted.ok) {
            if (counted.reason === "unavailable") return down("rate-limit");
            return ended(
              requestId,
              "RATE_LIMITED",
              { level: "warn", outcome: "limited", reason: "rate-limited" },
              counted.retryAfter,
            );
          }
        } catch {
          return down("rate-limit");
        }
        return refused("UNAUTHENTICATED", "signed-out");
      }
      // 2. The approved list.
      if (!mayRead(session.user.email)) return refused("FORBIDDEN", "forbidden");

      // 3. The request and the input. Next.js checks no origin for a route handler: another site
      // cannot send JSON without a preflight this app never allows, and a browser says where it is.
      const site = h.get("sec-fetch-site");
      if (site !== null && site !== "same-origin") return refused("FORBIDDEN", "forbidden");
      const type = h.get("content-type")?.split(";")[0]?.trim().toLowerCase();
      if (type !== "application/json") return refused("BAD_REQUEST", "invalid-input");
      let body: unknown;
      try {
        const bytes = await readBounded(request.body, BODY_MAX_BYTES);
        body = JSON.parse(new TextDecoder().decode(bytes));
      } catch (error) {
        return refused(
          error instanceof BodyTooLargeError ? "PAYLOAD_TOO_LARGE" : "BAD_REQUEST",
          "invalid-input",
        );
      }
      const input = chatInputSchema.safeParse(body);
      if (!input.success) return refused("INVALID_INPUT", "invalid-input");

      // 4. The project, in the session's active workspace, and its board.
      const workspaceId = session.session.activeOrganizationId ?? "";
      let opened: OpenedProject;
      try {
        opened = await businessService(accessDeps()).open(h, workspaceId, input.data.projectId);
      } catch (error) {
        if (error instanceof BusinessError) {
          return error.reason === "not-found"
            ? refused("NOT_FOUND", "not-found")
            : failed("failed");
        }
        throw error;
      }
      const board = chatBoardFor(opened, input.data.scope);

      // 5 to 7. The key, the `chat` limit and the spend cap.
      const call = await openAiCall(h, workspaceId, session.user.id, LIMITS.chat);
      if (!("charge" in call)) {
        logStep({
          step: "chat",
          outcome: call.outcome,
          level: "warn",
          ...(call.outcome === "limited" ? { limit: "chat" } : {}),
          durationMs: performance.now() - started,
        });
        if (call.reason === "ai-rate-limited") {
          return ended(
            requestId,
            "RATE_LIMITED",
            { level: "warn", outcome: "limited", reason: call.reason },
            call.retryAfter,
          );
        }
        if (call.reason === "ai-spend-cap") {
          return ended(requestId, "AI_SPEND_CAP", {
            level: "warn",
            outcome: "limited",
            reason: call.reason,
          });
        }
        if (call.unavailable) return down(call.unavailable);
        // Its own code, so the page can say that AI is not set up and not offer to send again.
        return call.reason === "ai-not-configured"
          ? ended(requestId, "AI_NOT_SET_UP", {
              level: "error",
              outcome: "failed",
              reason: call.reason,
            })
          : failed(call.reason);
      }

      // 8 to 10. The one call. `after` keeps the function alive until the model is read and the
      // usage written, though the browser may have gone.
      const answer = streamChatAnswer({
        ...call,
        board,
        input: input.data,
        requestSignal: request.signal,
      });
      after(answer.done);
      return {
        value: new Response(answer.body, {
          status: 200,
          headers: {
            "content-type": "application/x-ndjson; charset=utf-8",
            "cache-control": "no-store, no-transform",
            [REQUEST_ID_HEADER]: requestId,
          },
        }),
        // The answer began; its step line says how it ended.
        ending: { level: "info", outcome: "ok" },
      };
    } catch (error) {
      if (error instanceof Denied) return denied(error.status);
      if (error instanceof MissingEnvError) return failed("not-configured");
      return failed("unexpected", error instanceof Error ? error.name : "unknown");
    }
  });
}
