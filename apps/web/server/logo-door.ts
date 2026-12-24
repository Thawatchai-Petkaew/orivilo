import "server-only";
import {
  atBoundary,
  BusinessError,
  businessService,
  Denied,
  failureFields,
  requestIdOf,
  UUID_FORM,
} from "@orivilo/auth";
import { MissingEnvError } from "@orivilo/db";
import { logoFrameOf, toBusinessView } from "@orivilo/intent-engine";
import { headers } from "next/headers";
import { z } from "zod";
import type { Outcome } from "../app/directions/actions";
import { accessDeps, auth } from "./auth";
import {
  ERROR_OF_DENIED,
  errorNameOf,
  type LogoUnavailable,
  signedOut,
  wording,
} from "./logo-answers";
import { drawRound } from "./logo-round";
import { mayRead } from "./read-access";

export type LogoRoundAnswer = {
  roundId: string;
  /** The draft ids of the images that came back, in variation order. */
  draftIds: string[];
  returned: number;
  /** `drawn` (4), `partial` (1 to 3) or `failed` (0, a stored round). */
  status: "drawn" | "partial" | "failed";
};

export type LogoDrawn = Outcome<LogoRoundAnswer> | LogoUnavailable;

const drawSchema = z.object({ projectId: z.string().regex(UUID_FORM) }).strict();

/**
 * Draws one round of four logo drafts for a project (`logo-round-1`) and answers the round's id, the
 * draft ids and how many came back. The order is fixed and no call goes to the model before the
 * checks have passed: session, approved list, input, project, frame (this file), then the key and
 * Storage settings, estimate, limit, spend cap, requests, writes, save and usage records
 * (`server/logo-round.ts`). It is no server action: `run-step.ts` alone calls it, so no client reaches
 * it without a claim of the run (ORV-368 SEC-5).
 */
export async function drawLogoDrafts(input: unknown): Promise<LogoDrawn> {
  const h = await headers();
  const requestId = requestIdOf(h);
  const say = wording(requestId);

  return atBoundary<LogoDrawn>({ requestId, route: "business/drawLogoDrafts" }, async () => {
    try {
      // 1. The session, read on the server.
      const session = await auth().api.getSession({ headers: h });
      if (!session) return signedOut(h, requestId);
      // 2. The approved list, before anything is parsed, opened or counted; then the input.
      if (!mayRead(session.user.email)) return say.refused("forbidden");
      const request = drawSchema.safeParse(input);
      if (!request.success) return say.refused("invalid-input");

      // 3. The project, through `withWorkspace`, in the session's active workspace.
      const workspaceId = session.session.activeOrganizationId ?? "";
      let opened: Awaited<ReturnType<ReturnType<typeof businessService>["open"]>>;
      try {
        opened = await businessService(accessDeps()).open(h, workspaceId, request.data.projectId);
      } catch (error) {
        if (error instanceof BusinessError) {
          // One body for another workspace's project and an unknown id (security rule 9).
          if (error.reason === "not-found") return say.refused("not-found");
          // The project could not be opened: no unit was consumed, so the person is told the draw
          // is unavailable and never that the round counted (`logo-round-1`, "The counted line").
          return say.notRun({ level: "error", outcome: "failed", reason: "failed" });
        }
        throw error;
      }

      // 4. The frame, from the board's view only. A waiting frame is refused, nothing counted.
      const frame = logoFrameOf(
        toBusinessView({
          project: {
            id: opened.project.id,
            name: opened.project.name,
            createdAt: opened.savedAt.toISOString(),
          },
          intake: opened.intake,
          reading: opened.reading,
          positioning: opened.positioning,
          brandDraft: opened.brandDraft,
          foundation: opened.foundation,
        }),
      );
      if (frame.status !== "ready") return say.refused("invalid-input");

      // 5 to 12. The key, the estimate, the limit, the cap, the round, the writes and the save.
      const drawn = await drawRound(h, workspaceId, session.user.id, opened.project.id, frame);
      if ("saved" in drawn) {
        const { roundId, draftIds, returned } = drawn.saved;
        const status = returned === 4 ? "drawn" : returned === 0 ? "failed" : "partial";
        return {
          value: { ok: true, value: { roundId, draftIds, returned, status } },
          ending:
            status === "failed"
              ? { level: "warn", outcome: "failed", reason: "ai-failed" }
              : { level: "info", outcome: "ok" },
        };
      }
      switch (drawn.reason) {
        case "ai-rate-limited":
          return say.limited(drawn.retryAfter ?? 0, "ai-rate-limited");
        case "ai-spend-cap":
          return {
            value: {
              ok: false,
              error: "ai-spend-cap",
              ...failureFields("AI_SPEND_CAP", requestId),
            },
            ending: { level: "warn", outcome: "limited", reason: "ai-spend-cap" },
          };
        case "unavailable":
          return say.unavailable(drawn.store ?? "rate-limit");
        case "ai-not-configured":
        case "ai-failed":
        case "failed":
          return {
            value: say.fail(drawn.reason),
            ending: { level: "error", outcome: "failed", reason: drawn.reason },
          };
      }
    } catch (error) {
      if (error instanceof Denied) return say.refused(ERROR_OF_DENIED[error.status]);
      if (error instanceof MissingEnvError) {
        return {
          value: say.fail("not-configured"),
          ending: { level: "error", outcome: "failed", reason: "not-configured" },
        };
      }
      // `drawRound` never throws, so what reaches here ran before step 7: nothing was counted.
      return say.notRun({
        level: "error",
        outcome: "failed",
        reason: "unexpected",
        errorName: errorNameOf(error),
      });
    }
  });
}
