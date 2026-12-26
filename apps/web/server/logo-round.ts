import "server-only";
import { logoService, type NewLogoRound } from "@orivilo/auth";
import {
  AI_MODELS,
  LOGO_IMAGE_ADAPTER,
  LOGO_PROMPT_VERSION,
  LOGO_ROUND_ABORT_MS,
  LOGO_ROUND_REQUESTS,
  type LogoFrameReady,
  runLogoRound,
} from "@orivilo/intent-engine";
import { accessDeps } from "./auth";
import { drawPictures, type Refusal } from "./picture-round";

/**
 * Steps 5 to 12 of `logo-round-1` (ORV-339 tech notes section 6.2): the round of four logo drafts,
 * run by the shared steps of `picture-round.ts` with the logo's job, deadline and save. The model
 * is reached only here, through the engine's round runner, which takes the ready frame and builds
 * the prompts itself.
 */

export type Drawn =
  | {
      /** Stored: 0 to 4 drafts came back and were written. */
      saved: { roundId: string; draftIds: string[]; returned: number };
    }
  | Refusal;

export async function drawRound(
  headers: Headers,
  workspaceId: string,
  userId: string,
  projectId: string,
  frame: LogoFrameReady,
): Promise<Drawn> {
  const drawn = await drawPictures(headers, workspaceId, userId, {
    job: "logo-image",
    step: "logo-round",
    requests: LOGO_ROUND_REQUESTS,
    abortMs: LOGO_ROUND_ABORT_MS,
    run: async (deps) => (await runLogoRound(frame, deps)).drafts,
    save: (written, { estimateMicroUsd, reportedMicroUsd }) => {
      const record: NewLogoRound = {
        projectId,
        frame,
        modelId: AI_MODELS["logo-image"],
        adapter: { id: LOGO_IMAGE_ADAPTER.id, version: LOGO_IMAGE_ADAPTER.version },
        promptVersion: LOGO_PROMPT_VERSION,
        requested: LOGO_ROUND_REQUESTS,
        estimateMicroUsd,
        reportedMicroUsd,
        drafts: written.map(({ picture, storageKey, byteCount, sha256 }) => ({
          variation: picture.variation,
          storageKey,
          mediaType: picture.mediaType,
          byteCount,
          sha256,
          costMicroUsd: picture.costMicroUsd,
        })),
      };
      return logoService(accessDeps()).saveRound(headers, workspaceId, record);
    },
  });
  return "saved" in drawn ? { saved: { ...drawn.saved, returned: drawn.returned } } : drawn;
}
