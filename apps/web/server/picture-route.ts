import "server-only";
import { createHash } from "node:crypto";
import {
  atBoundary,
  BusinessError,
  Denied,
  type Ended,
  type ErrorCode,
  failureFields,
  LIMITS,
  type Limit,
  type LogoMediaType,
  logStep,
  REQUEST_ID_HEADER,
  requestIdOf,
  type Route,
  type Subject,
  UUID_FORM,
} from "@orivilo/auth";
import { mediaTypeOf } from "@orivilo/intent-engine";
import { auth } from "./auth";
import { type LogoStorage, logoStorage } from "./logo-storage";
import { limiter, subjectFromHeaders } from "./rate-limit";
import { mayRead } from "./read-access";

/**
 * The one way a browser reads a stored picture: a logo draft (`GET /api/logo-drafts/<draft id>`,
 * ORV-339 `logo-store-1`, ORV-340) and a reference picture of a board
 * (`GET /api/board-pictures/<project id>/<picture id>`, ORV-383). No signed URL exists: the handler finds the picture's row in the caller's workspace through
 * `withWorkspace` on every read, reads the object from the private bucket, checks its length, its
 * SHA-256 and its magic bytes against the row, and only then sends it, with the type the row
 * stored, `nosniff` and a content security policy that lets nothing run. The order is fixed:
 * session, approved list, read limit, id, row, Storage, integrity. An unknown id, another
 * workspace's picture, no active workspace and a non-member are the one 404 body (security rule 9).
 * The logo's limit, step name and bucket hold where a route names no other (`PictureDoor`). No id, key, URL or byte reaches a log line:
 * the boundary line carries a closed word.
 */

/**
 * The text of each error code this route answers, copied from `ERROR_CODES` in
 * `packages/auth/src/errors.ts`, which the package does not export (`route.test.ts` compares each
 * with the original, so a change there fails here).
 */
const MESSAGES = {
  UNAUTHENTICATED: "Sign in to continue.",
  FORBIDDEN: "This action is not allowed.",
  NOT_FOUND: "Not found.",
  RATE_LIMITED: "Too many requests. Try again later.",
  INTERNAL_ERROR: "Something went wrong on our side.",
  SERVICE_UNAVAILABLE: "Service unavailable. Try again later.",
} as const satisfies Partial<Record<ErrorCode, string>>;
const STATUS = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
} as const satisfies Record<keyof typeof MESSAGES, number>;

/** An error answer in the body of ORV-144, never cached. */
function refusal(
  code: keyof typeof MESSAGES,
  requestId: string,
  extra: Record<string, string> = {},
): Response {
  const { retryable } = failureFields(code, requestId);
  return new Response(
    JSON.stringify({ error: { code, message: MESSAGES[code], requestId, retryable } }),
    {
      status: STATUS[code],
      headers: {
        ...extra,
        "content-type": "application/json",
        "cache-control": "no-store",
        [REQUEST_ID_HEADER]: requestId,
      },
    },
  );
}

const done = (response: Response, ending: Ended<Response>["ending"]): Ended<Response> => ({
  value: response,
  ending,
});

/** The row of a picture in one workspace: what the handler needs to read and check its object. */
export type PictureRow = {
  storageKey: string;
  mediaType: LogoMediaType;
  byteCount: number;
  sha256: string;
};

/** What a route has of its own; the logo drafts' where it is left out. */
export type PictureDoor = {
  limit?: Limit;
  step?: "logo-storage" | "board-picture";
  /** Called only for a row that was found. */
  store?: () => Pick<LogoStorage, "get">;
};

export async function servePicture(
  request: Request,
  route: Route,
  /** The id as the path holds it, read only after the session and the limit. */
  idOf: () => Promise<string>,
  /** The row of that id in the workspace; throws `not-found` for one that is not there. */
  rowOf: (headers: Headers, workspaceId: string, id: string) => Promise<PictureRow>,
  {
    limit: readLimit = LIMITS["logo-draft-read"],
    step: stepName = "logo-storage",
    store = logoStorage,
  }: PictureDoor = {},
): Promise<Response> {
  const h = request.headers;
  const requestId = requestIdOf(h);
  const started = performance.now();
  const step = (outcome: "get-failed" | "integrity") =>
    logStep({
      step: stepName,
      outcome,
      level: "warn",
      durationMs: performance.now() - started,
    });

  /**
   * Counts one unit of `limit` for `subject`. Null when it was counted; else the answer that ends
   * the request: 429 with the wait over a window, 503 when the store cannot count (fail closed).
   */
  const counted = async (limit: Limit, subject: Subject): Promise<Ended<Response> | null> => {
    const unavailable = () =>
      done(refusal("SERVICE_UNAVAILABLE", requestId), {
        level: "error",
        outcome: "unavailable",
        reason: "rate-limit",
      });
    try {
      const result = await limiter().consume(limit, subject);
      if (result.ok) return null;
      if (result.reason === "unavailable") return unavailable();
      return done(
        refusal("RATE_LIMITED", requestId, { "retry-after": String(result.retryAfter) }),
        {
          level: "warn",
          outcome: "limited",
          reason: "rate-limit",
        },
      );
    } catch {
      return unavailable();
    }
  };

  return atBoundary<Response>({ requestId, route }, async () => {
    try {
      // 1. The session. With none, the `signed-out` limit by address is counted.
      const session = await auth().api.getSession({ headers: h });
      if (!session) {
        const stopped = await counted(LIMITS["signed-out"], { ip: subjectFromHeaders(h) });
        return (
          stopped ??
          done(refusal("UNAUTHENTICATED", requestId), {
            level: "info",
            outcome: "refused",
            reason: "signed-out",
          })
        );
      }
      // 2. The approved list.
      if (!mayRead(session.user.email)) {
        return done(refusal("FORBIDDEN", requestId), {
          level: "info",
          outcome: "refused",
          reason: "forbidden",
        });
      }
      // 3. The read limit, by person, before the id is read (`logo-limit-1`). A read that ends in
      // the one 404 body counts too. A store that cannot count fails closed.
      const limited = await counted(readLimit, { user: session.user.id });
      if (limited) return limited;
      const notFound = done(refusal("NOT_FOUND", requestId), {
        level: "info",
        outcome: "refused",
        reason: "not-found",
      });
      // 4. The id. One that is not in UUID form reads nothing.
      const id = await idOf();
      if (!UUID_FORM.test(id)) return notFound;

      // 5. The row, in the caller's workspace.
      let row: PictureRow;
      try {
        row = await rowOf(h, session.session.activeOrganizationId ?? "", id);
      } catch (error) {
        if (error instanceof Denied) {
          return error.status === 401
            ? done(refusal("UNAUTHENTICATED", requestId), {
                level: "info",
                outcome: "refused",
                reason: "signed-out",
              })
            : notFound;
        }
        if (error instanceof BusinessError && error.reason === "not-found") return notFound;
        throw error;
      }

      // 6. Storage: the one object of that key. A failure or the 10 s abort is a 503.
      let bytes: Uint8Array<ArrayBuffer>;
      try {
        bytes = await store().get(row.storageKey, row.byteCount);
      } catch {
        step("get-failed");
        return done(refusal("SERVICE_UNAVAILABLE", requestId), {
          level: "error",
          outcome: "unavailable",
          reason: "failed",
        });
      }

      // 7. Integrity: the object is the one stored. Nothing of it is sent otherwise.
      if (
        bytes.byteLength !== row.byteCount ||
        createHash("sha256").update(bytes).digest("hex") !== row.sha256 ||
        mediaTypeOf(bytes) !== row.mediaType
      ) {
        step("integrity");
        return done(refusal("INTERNAL_ERROR", requestId), {
          level: "error",
          outcome: "failed",
          reason: "failed",
        });
      }

      // 8. The bytes, as the type the row stored, and nothing a browser may run.
      return done(
        new Response(bytes, {
          status: 200,
          headers: {
            "content-type": row.mediaType,
            "content-length": String(bytes.byteLength),
            "x-content-type-options": "nosniff",
            "cache-control": "private, max-age=300",
            "content-security-policy": "default-src 'none'; sandbox",
            "cross-origin-resource-policy": "same-origin",
            // The bytes depend on who asks, so a shared cache must key on the session cookie.
            vary: "Cookie",
            [REQUEST_ID_HEADER]: requestId,
          },
        }),
        { level: "info", outcome: "ok" },
      );
    } catch (error) {
      return done(refusal("INTERNAL_ERROR", requestId), {
        level: "error",
        outcome: "failed",
        reason: "unexpected",
        errorName: error instanceof Error ? error.name : "unknown",
      });
    }
  });
}
