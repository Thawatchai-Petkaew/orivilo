import {
  atBoundary,
  boardService,
  BusinessError,
  Denied,
  type Ended,
  type ErrorCode,
  errorResponse,
  type Limit,
  LIMITS,
  type Reason,
  REQUEST_ID_HEADER,
  requestIdOf,
  type Subject,
} from "@orivilo/auth";
import { MissingEnvError } from "@orivilo/db";
import {
  type BoardAnswer,
  boardSaveSchema,
  BodyTooLargeError,
  readBounded,
} from "@orivilo/intent-engine";
import { accessDeps, auth } from "../../../server/auth";
import { sweepAfterAnswer } from "../../../server/picture-sweep";
import { limiter, subjectFromHeaders } from "../../../server/rate-limit";
import { mayRead } from "../../../server/read-access";

/**
 * `POST /api/board`, the door that saves the board of a brand (ORV-382 tech notes section 3). A route
 * and not a server action, because actions are sent one at a time and a save must also leave with a
 * page that closes. The order is fixed: session, approved list, request, the list's form,
 * `board-save` limit, then the save in the session's active workspace. An unknown project, another
 * workspace's and no active workspace are the one 404 body (security rule 9). No id, place or text
 * reaches a log line. It calls no model. A save that names a picture starts the sweep (ORV-383).
 */

export const maxDuration = 15;

/** The most bytes of a request body; more is not read. */
const BODY_MAX_BYTES = 64 * 1024;

export async function POST(request: Request): Promise<Response> {
  const h = request.headers;
  const requestId = requestIdOf(h);
  const ended = (
    code: ErrorCode,
    ending: Ended<Response>["ending"],
    extra: Record<string, string> = {},
  ): Ended<Response> => ({
    value: errorResponse(code, requestId, { headers: { "cache-control": "no-store", ...extra } }),
    ending,
  });
  const refused = (code: ErrorCode, reason: Reason) =>
    ended(code, { level: "info", outcome: "refused", reason });

  /** Counts one unit. Null when it was counted, else the answer; no count is a refusal too. */
  const counted = async (limit: Limit, subject: () => Subject): Promise<Ended<Response> | null> => {
    const result = await Promise.resolve()
      .then(() => limiter().consume(limit, subject()))
      .catch(() => ({ ok: false, reason: "unavailable" }) as const);
    if (result.ok) return null;
    return result.reason === "limited"
      ? ended(
          "RATE_LIMITED",
          { level: "warn", outcome: "limited", reason: "rate-limited" },
          { "retry-after": String(result.retryAfter) },
        )
      : ended("SERVICE_UNAVAILABLE", {
          level: "error",
          outcome: "unavailable",
          reason: "rate-limit",
        });
  };

  return atBoundary<Response>({ requestId, route: "api/board" }, async () => {
    try {
      // 1. The session. With none, the `signed-out` limit by address is counted.
      const session = await auth().api.getSession({ headers: h });
      if (!session) {
        const stopped = await counted(LIMITS["signed-out"], () => ({ ip: subjectFromHeaders(h) }));
        return stopped ?? refused("UNAUTHENTICATED", "signed-out");
      }
      // 2. The approved list.
      if (!mayRead(session.user.email)) return refused("FORBIDDEN", "forbidden");

      // 3. The request. Next.js checks no origin for a route handler: another site cannot send JSON
      // without a preflight this app never allows, and a browser says where it is.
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
      // 4. The list's form. A change that breaks its own bounds is refused alone, by the save.
      const list = boardSaveSchema.safeParse(body);
      if (!list.success) return refused("INVALID_INPUT", "invalid-input");

      // 5. The limit, by person.
      const limited = await counted(LIMITS["board-save"], () => ({ user: session.user.id }));
      if (limited) return limited;

      // 6. The save.
      const answer: BoardAnswer = await boardService(accessDeps(), {
        picture: sweepAfterAnswer,
      }).save(h, session.session.activeOrganizationId, list.data);
      return {
        value: Response.json(answer, {
          headers: { "cache-control": "no-store", [REQUEST_ID_HEADER]: requestId },
        }),
        ending: { level: "info", outcome: "ok" },
      };
    } catch (error) {
      if (error instanceof Denied) {
        return error.status === 401
          ? refused("UNAUTHENTICATED", "signed-out")
          : refused("NOT_FOUND", "not-found");
      }
      if (error instanceof BusinessError && error.reason === "not-found") {
        return refused("NOT_FOUND", "not-found");
      }
      const failed = { level: "error", outcome: "failed" } as const;
      if (error instanceof BusinessError) {
        return ended("INTERNAL_ERROR", { ...failed, reason: "failed" });
      }
      if (error instanceof MissingEnvError) {
        return ended("INTERNAL_ERROR", { ...failed, reason: "not-configured" });
      }
      return ended("INTERNAL_ERROR", {
        ...failed,
        reason: "unexpected",
        errorName: error instanceof Error ? error.name : "unknown",
      });
    }
  });
}
