"use server";

import {
  atBoundary,
  BusinessError,
  businessService,
  Denied,
  LIMITS,
  logoService,
  requestIdOf,
  UUID_FORM,
} from "@orivilo/auth";
import { MissingEnvError } from "@orivilo/db";
import { logoFrameOf } from "@orivilo/intent-engine";
import { headers } from "next/headers";
import { z } from "zod";
import { accessDeps, auth } from "../../server/auth";
import {
  ERROR_OF_DENIED,
  errorNameOf,
  type LogoUnavailable,
  signedOut,
  wording,
} from "../../server/logo-answers";
import { limiter } from "../../server/rate-limit";
import { mayRead } from "../../server/read-access";
import type { Outcome } from "../directions/actions";
import { viewOfOpened } from "./data";

/**
 * The logo pick of a business project (ORV-339 `logo-pick-1`, tech notes section 6.3, ORV-340).
 * `pickLogoDraft` saves one pick and calls no model. Every refusal comes before anything is counted.
 * Ids and storage keys never reach a line or an answer: the boundary line carries closed words only.
 * The draw door is `server/logo-door.ts`.
 */

export type LogoPicked = Outcome<{ pickId: string }> | LogoUnavailable;

// Each id is a UUID before any query, `withWorkspace` call, unit or `fetch` (`logo-ids-1`).
const uuid = z.string().regex(UUID_FORM);
const pickSchema = z.object({ projectId: uuid, draftId: uuid }).strict();

/**
 * Saves one pick of a draft of the project (`logo-pick-1`): the session, the approved list, one
 * `write` unit, the input, the frame of the board now, then one transaction. The frame is worked out
 * here from the board's one view, as the draw door does (`keep-1`, ORV-381), and is never taken from
 * the caller; one that waits is none. No model is called, and a draft of another project, another
 * workspace's draft and an unknown id are the one 404 body.
 */
export async function pickLogoDraft(input: unknown): Promise<LogoPicked> {
  const h = await headers();
  const requestId = requestIdOf(h);
  const say = wording(requestId);

  return atBoundary<LogoPicked>({ requestId, route: "business/pickLogoDraft" }, async () => {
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
      // 4. The input, then the pick in the session's active workspace.
      const request = pickSchema.safeParse(input);
      if (!request.success) return say.refused("invalid-input");
      const workspaceId = session.session.activeOrganizationId ?? "";
      const { projectId, draftId } = request.data;
      try {
        const opened = await businessService(accessDeps()).open(h, workspaceId, projectId);
        const frame = logoFrameOf(viewOfOpened(opened));
        const { pickId } = await logoService(accessDeps()).pick(h, workspaceId, {
          projectId,
          draftId,
          frame: frame.status === "ready" ? frame : null,
        });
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
