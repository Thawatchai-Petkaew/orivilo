"use server";

import {
  atBoundary,
  BusinessError,
  Denied,
  LIMITS,
  moodService,
  requestIdOf,
  UUID_FORM,
} from "@orivilo/auth";
import { MissingEnvError } from "@orivilo/db";
import { headers } from "next/headers";
import { z } from "zod";
import { accessDeps, auth } from "../../server/auth";
import {
  ERROR_OF_DENIED,
  errorNameOf,
  type MoodUnavailable,
  signedOut,
  wording,
} from "../../server/mood-words";
import { limiter } from "../../server/rate-limit";
import { mayRead } from "../../server/read-access";
import type { Outcome } from "../directions/actions";

/**
 * The mood board's action that calls no model (ORV-370 tech notes section 7):
 * `putBackMoodPicture` follows `pickLogoDraft`: the session, the approved list, one `write` unit,
 * the input, then one row. The paid door is `server/mood-round.ts` and is named by no
 * 'use server' file.
 */

export type MoodPutBack = Outcome<{ pickId: string }> | MoodUnavailable;

// Each id is a UUID before any query or `withWorkspace` call.
const uuid = z.string().regex(UUID_FORM);
const putBackSchema = z.object({ projectId: uuid, pictureId: uuid }).strict();

export async function putBackMoodPicture(input: unknown): Promise<MoodPutBack> {
  const h = await headers();
  const requestId = requestIdOf(h);
  const say = wording(requestId);

  return atBoundary<MoodPutBack>({ requestId, route: "business/putBackMoodPicture" }, async () => {
    try {
      // 1. The session, read on the server.
      const session = await auth().api.getSession({ headers: h });
      if (!session) return signedOut(h, requestId);
      // 2. The approved list.
      if (!mayRead(session.user.email)) return say.refused("forbidden");
      // 3. The `write` limit. A store that cannot count fails closed.
      try {
        const counted = await limiter().consume(LIMITS.write, { user: session.user.id });
        if (!counted.ok) {
          return counted.reason === "unavailable"
            ? say.unavailable("rate-limit")
            : say.limited(counted.retryAfter, "rate-limited");
        }
      } catch {
        return say.unavailable("rate-limit");
      }
      // 4. The input, then the row in the session's active workspace. A picture of another project
      // or workspace and an unknown id are the one 404 body.
      const request = putBackSchema.safeParse(input);
      if (!request.success) return say.refused("invalid-input");
      try {
        const { pickId } = await moodService(accessDeps()).putBack(
          h,
          session.session.activeOrganizationId ?? "",
          request.data,
        );
        return {
          value: { ok: true, value: { pickId } },
          ending: { level: "info", outcome: "ok" },
        };
      } catch (error) {
        if (error instanceof BusinessError) {
          if (error.reason === "not-found") return say.refused("not-found");
          if (error.reason === "invalid-input") return say.refused("invalid-input");
          return {
            value: say.fail("failed"),
            ending: { level: "error", outcome: "failed", reason: "failed" },
          };
        }
        throw error;
      }
    } catch (error) {
      if (error instanceof Denied) return say.refused(ERROR_OF_DENIED[error.status]);
      if (error instanceof MissingEnvError) {
        return {
          value: say.fail("not-configured"),
          ending: { level: "error", outcome: "failed", reason: "not-configured" },
        };
      }
      return {
        value: say.fail("failed"),
        ending: {
          level: "error",
          outcome: "failed",
          reason: "unexpected",
          errorName: errorNameOf(error),
        },
      };
    }
  });
}
