import "server-only";
import {
  Denied,
  type Ended,
  type Ending,
  type ErrorCode,
  failureFields,
  LIMITS,
} from "@orivilo/auth";
import { limiter, subjectFromHeaders } from "./rate-limit";
import type { Failed, RateLimited } from "../app/directions/actions";

/**
 * How the two entries of the mood board word a stop, as the logo's actions word theirs: the closed
 * error words with their codes, and the line each ends with.
 */

/** A store that counts or caps could not answer: the caller fails closed. */
export type MoodUnavailable = {
  ok: false;
  error: "unavailable";
  code: "SERVICE_UNAVAILABLE";
  requestId: string;
  retryable: true;
};

/** The `satisfies` makes a new reason without a code fail `pnpm typecheck`. */
const CODE_OF = {
  "signed-out": "UNAUTHENTICATED",
  forbidden: "FORBIDDEN",
  "workspace-not-found": "NOT_FOUND",
  "not-found": "NOT_FOUND",
  "invalid-input": "INVALID_INPUT",
  "not-configured": "INTERNAL_ERROR",
  "ai-not-configured": "INTERNAL_ERROR",
  "ai-failed": "INTERNAL_ERROR",
  failed: "INTERNAL_ERROR",
} satisfies Partial<Record<Failed["error"], ErrorCode>>;

/** `Denied` maps by its status alone; a new status without a row fails `pnpm typecheck`. */
export const ERROR_OF_DENIED = {
  401: "signed-out",
  403: "forbidden",
  404: "workspace-not-found",
} as const satisfies Record<Denied["status"], keyof typeof CODE_OF>;

export const errorNameOf = (error: unknown) => (error instanceof Error ? error.name : "unknown");

export function wording(requestId: string) {
  const fail = (error: keyof typeof CODE_OF, code: ErrorCode = CODE_OF[error]): Failed => ({
    ok: false,
    error,
    ...failureFields(code, requestId),
  });
  const refused = (error: keyof typeof CODE_OF): Ended<Failed> => ({
    value: fail(error),
    ending: { level: "info", outcome: "refused", reason: error },
  });
  /** The answer of a call that could not run, with the line `ending` says; nothing was counted. */
  const notRun = (ending: Ending): Ended<MoodUnavailable> => ({
    value: { ok: false, error: "unavailable", ...failureFields("SERVICE_UNAVAILABLE", requestId) },
    ending,
  });
  const unavailable = (reason: "rate-limit" | "spend-cap"): Ended<MoodUnavailable> =>
    notRun({ level: "error", outcome: "unavailable", reason });
  const limited = (retryAfter: number, reason: RateLimited["error"]): Ended<RateLimited> => ({
    value: { ok: false, error: reason, ...failureFields("RATE_LIMITED", requestId), retryAfter },
    ending: { level: "warn", outcome: "limited", reason },
  });
  return { fail, refused, unavailable, notRun, limited };
}

/** The `signed-out` limit by address for a call with no session, as every action does. */
export async function signedOut(
  h: Headers,
  requestId: string,
): Promise<Ended<Failed | RateLimited | MoodUnavailable>> {
  const say = wording(requestId);
  try {
    const counted = await limiter().consume(LIMITS["signed-out"], { ip: subjectFromHeaders(h) });
    if (!counted.ok) {
      return counted.reason === "unavailable"
        ? say.unavailable("rate-limit")
        : say.limited(counted.retryAfter, "rate-limited");
    }
  } catch {
    return say.unavailable("rate-limit");
  }
  return say.refused("signed-out");
}
