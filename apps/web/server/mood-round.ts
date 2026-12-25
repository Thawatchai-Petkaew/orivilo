import "server-only";
import {
  atBoundary,
  BusinessError,
  businessService,
  Denied,
  failureFields,
  moodService,
  type OpenedProject,
  requestIdOf,
  UUID_FORM,
} from "@orivilo/auth";
import { MissingEnvError } from "@orivilo/db";
import {
  AI_MODELS,
  MOOD_IMAGE_ADAPTER,
  MOOD_PROMPT_VERSION,
  MOOD_ROUND_ABORT_MS,
  MOOD_SHOTS,
  moodFactsOf,
  moodFrameOf,
  type MoodFrameReady,
  moodOutOfDate,
  type MoodShot,
  newestByNode,
  runMoodRound,
} from "@orivilo/intent-engine";
import { headers } from "next/headers";
import { z } from "zod";
import { accessDeps, auth } from "./auth";
import {
  ERROR_OF_DENIED,
  errorNameOf,
  type MoodUnavailable,
  signedOut,
  wording,
} from "./mood-words";
import { drawPictures } from "./picture-round";
import { mayRead } from "./read-access";
import type { Outcome } from "../app/directions/actions";

/**
 * `drawMoodPictures`, the door of the mood board (ORV-370 tech notes section 7): the order is that
 * of `logo-round-1`, session, approved list, input, project, the preconditions of `mood-chain-1`,
 * then `picture-round.ts`. What is drawn from is read from the database and never taken from the
 * caller, who names a project and either the shots whose price the press showed, of which only
 * those with no picture from what holds now are drawn, or one shot to draw again. No answer,
 * frame, prompt, id or key reaches a log line or a refusal.
 *
 * No server action (ORV-368 SEC-5): a page reaches it through `runStep` alone, after its claim,
 * which stops paying twice, so no client may reach it (`color-door-reach.test.ts`). Nothing calls
 * it before the run has its `mood` step (ORV-370 task U1).
 */

export type MoodDrawn =
  | Outcome<{
      /** `held`: every shot has a picture from what holds now, so nothing was sent. */
      status: "held" | "drawn" | "partial" | "failed";
      /** The new pictures, or with `held` the current ones, in the order of the shots. */
      pictureIds: string[];
    }>
  | MoodUnavailable;

const projectId = z.string().regex(UUID_FORM);
const drawSchema = z.union([
  z
    .object({
      projectId,
      shots: z
        .array(z.enum(MOOD_SHOTS))
        .min(1)
        .refine((shots) => new Set(shots).size === shots.length),
    })
    .strict(),
  z.object({ projectId, again: z.enum(MOOD_SHOTS) }).strict(),
]);

/** The newest stored picture of the shot drawn from what holds now, else undefined. */
const currentOf = (opened: OpenedProject, frame: MoodFrameReady, shot: MoodShot) =>
  opened.mood.pictures.find((p) => p.shot === shot && !moodOutOfDate(p.frame, frame));

export async function drawMoodPictures(input: unknown): Promise<MoodDrawn> {
  const h = await headers();
  const requestId = requestIdOf(h);
  const say = wording(requestId);

  return atBoundary<MoodDrawn>({ requestId, route: "business/drawMoodPictures" }, async () => {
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
      let opened: OpenedProject;
      try {
        opened = await businessService(accessDeps()).open(h, workspaceId, request.data.projectId);
      } catch (error) {
        if (error instanceof BusinessError) {
          // One body for another workspace's project and an unknown id (security rule 9).
          if (error.reason === "not-found") return say.refused("not-found");
          return say.notRun({ level: "error", outcome: "failed", reason: "failed" });
        }
        throw error;
      }

      // 4. `mood-chain-1`. A waiting frame is refused and held pictures are answered, nothing
      // counted for either.
      const frame = moodFrameOf(
        moodFactsOf(opened.intake, newestByNode(opened.foundation), opened.brandDraft),
      );
      if (frame.status !== "ready") return say.refused("invalid-input");
      // In the order of the shots, whatever order the press named them in.
      const again = "again" in request.data ? request.data.again : null;
      const named = "shots" in request.data ? request.data.shots : [request.data.again];
      const asked = MOOD_SHOTS.filter((s) => named.includes(s));
      const shots = again ? asked : asked.filter((s) => !currentOf(opened, frame, s));
      if (shots.length === 0) {
        const pictureIds = asked.flatMap((s) => currentOf(opened, frame, s)?.id ?? []);
        return {
          value: { ok: true, value: { status: "held", pictureIds } },
          ending: { level: "info", outcome: "ok" },
        };
      }

      // 5 to 12. The key, the estimate, the limit, the cap, the requests, writes and save.
      const drawn = await drawPictures(h, workspaceId, session.user.id, {
        job: "mood-image",
        step: "mood-round",
        requests: shots.length,
        abortMs: MOOD_ROUND_ABORT_MS,
        run: async (deps) => (await runMoodRound(frame, shots, deps)).pictures,
        save: async (written, { estimateMicroUsd }) => {
          // A request that failed leaves no row, so with none back there is nothing to save.
          if (written.length === 0) return { pictureIds: [] };
          return moodService(accessDeps()).savePictures(h, workspaceId, {
            projectId: opened.project.id,
            frame,
            alone: again !== null,
            // A picture drawn again counts from its press (`mood-carry-1`).
            ...(again === null ? {} : { pressedAt: opened.run.now }),
            modelId: AI_MODELS["mood-image"],
            adapter: { id: MOOD_IMAGE_ADAPTER.id, version: MOOD_IMAGE_ADAPTER.version },
            promptVersion: MOOD_PROMPT_VERSION,
            // The round's estimate is this many times one picture's, a whole number.
            estimateMicroUsd: estimateMicroUsd / shots.length,
            pictures: written.map(({ picture, storageKey, byteCount, sha256 }) => ({
              shot: picture.shot,
              storageKey,
              mediaType: picture.mediaType,
              byteCount,
              sha256,
              costMicroUsd: picture.costMicroUsd,
            })),
          });
        },
      });
      if ("saved" in drawn) {
        const { pictureIds } = drawn.saved;
        const status =
          drawn.returned === shots.length ? "drawn" : drawn.returned === 0 ? "failed" : "partial";
        return {
          value: { ok: true, value: { status, pictureIds } },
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
      // `drawPictures` never throws, so what reaches here ran before the limit: nothing was counted.
      return say.notRun({
        level: "error",
        outcome: "failed",
        reason: "unexpected",
        errorName: errorNameOf(error),
      });
    }
  });
}
