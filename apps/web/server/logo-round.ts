import "server-only";
import { createHash } from "node:crypto";
import {
  type Charge,
  LIMITS,
  logoService,
  logStep,
  type NewLogoRound,
  type UsageEntry,
} from "@orivilo/auth";
import {
  AI_MODELS,
  estimateRound,
  LOGO_IMAGE_ADAPTER,
  LOGO_PROMPT_VERSION,
  LOGO_ROUND_ABORT_MS,
  LOGO_ROUND_REQUESTS,
  type LogoFrameReady,
  logoPromptsOf,
  runLogoRound,
} from "@orivilo/intent-engine";
import { recordUsage } from "./ai-usage";
import { accessDeps } from "./auth";
import { logoKeyOf, logoStorage, logoStorageConfigured } from "./logo-storage";
import { limiter } from "./rate-limit";
import { spendCap } from "./spend-cap";

/**
 * Steps 5 to 12 of `logo-round-1` (ORV-339 tech notes section 6.2), as `positioning-draft.ts` holds
 * the positioning steps: the key and the Storage settings, the estimate, the one `consume` of
 * `logo-image`, the spend cap with the estimate, the four requests, the writes, the save and the
 * usage records. It runs after the project was read and the frame was found ready, and never
 * throws: it answers the saved round, or the reason no round was stored, for the action to word.
 * The model is reached only here, through the engine's round runner with the engine's prompts of the
 * frame. Model output is bytes: written as returned after the engine's checks, never parsed as
 * markup or run. No name, core idea, prompt, storage key, URL, key or provider message reaches a
 * line or an answer: the only thing a catch keeps is which step it was.
 */

type Word = Parameters<typeof logStep<"logo-round">>[0]["outcome"];

export type Drawn =
  | {
      /** Stored: 0 to 4 drafts came back and were written. */
      saved: { roundId: string; draftIds: string[]; returned: number };
    }
  | {
      /** The answer the person is told, and the word of the step line. */
      reason:
        | "ai-not-configured"
        | "ai-failed"
        | "ai-rate-limited"
        | "ai-spend-cap"
        | "unavailable"
        | "failed";
      /** Set with `ai-rate-limited`: how long to wait. */
      retryAfter?: number;
      /** Set with `unavailable`: which store could not answer. */
      store?: "rate-limit" | "spend-cap";
    };

export async function drawRound(
  headers: Headers,
  workspaceId: string,
  userId: string,
  projectId: string,
  frame: LogoFrameReady,
): Promise<Drawn> {
  const started = performance.now();
  const line = (outcome: Word) =>
    logStep({
      step: "logo-round",
      outcome,
      level: outcome === "drawn" || outcome === "partial" ? "info" : "warn",
      ...(outcome === "limited" ? { limit: "logo-image" } : {}),
      durationMs: performance.now() - started,
    });

  // 5. The key and the four Storage variables: with any missing, nothing is counted.
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!logoStorageConfigured() || !apiKey) {
    line("not-configured");
    return { reason: "ai-not-configured" };
  }

  // 6. The estimate; a job with no price, or a price for another model, does not run.
  const estimate = estimateRound("logo-image", LOGO_ROUND_REQUESTS);
  if (!estimate.ok) {
    line("no-price");
    return { reason: "ai-failed" };
  }

  // 7. One `consume` of `logo-image` for the round. A store that cannot count fails closed.
  try {
    const counted = await limiter().consume(LIMITS["logo-image"], { user: userId });
    if (!counted.ok) {
      if (counted.reason === "unavailable") {
        line("unavailable");
        return { reason: "unavailable", store: "rate-limit" };
      }
      line("limited");
      return { reason: "ai-rate-limited", retryAfter: counted.retryAfter };
    }
  } catch {
    line("unavailable");
    return { reason: "unavailable", store: "rate-limit" };
  }

  // 8. The spend cap with the round's estimate. The unit of step 7 stays consumed.
  let charge: Charge;
  try {
    const checked = await spendCap().check(headers, workspaceId, estimate.microUsd);
    if (!checked.ok) {
      if (checked.reason === "capped") {
        line("spend-cap");
        return { reason: "ai-spend-cap" };
      }
      line("unavailable");
      return { reason: "unavailable", store: "spend-cap" };
    }
    charge = checked.charge;
  } catch {
    line("unavailable");
    return { reason: "unavailable", store: "spend-cap" };
  }

  const calls: UsageEntry[] = [];
  try {
    // 9. Four requests in parallel under one deadline, no retry, the pinned model only.
    const signal = AbortSignal.timeout(LOGO_ROUND_ABORT_MS);
    const reached = new Promise<void>((resolve) =>
      signal.addEventListener("abort", () => resolve(), { once: true }),
    );
    const round = await runLogoRound(logoPromptsOf(frame), {
      apiKey,
      fetch: (url, init) => fetch(url, init as RequestInit),
      deadline: { signal, reached },
      onCall: (call) =>
        calls.push({
          job: "logo-image",
          model: AI_MODELS["logo-image"],
          costMicroUsd: call.costMicroUsd,
        }),
    });

    // 10. Each allowed image is written, in parallel, under a key made here from the workspace the
    // session resolved. A write that fails counts that image as not come back.
    const written = await Promise.all(
      round.drafts.map(async (draft) => {
        try {
          const key = logoKeyOf(workspaceId);
          await logoStorage().put(key, draft.bytes, draft.mediaType);
          return {
            variation: draft.variation,
            storageKey: key,
            mediaType: draft.mediaType,
            byteCount: draft.bytes.byteLength,
            sha256: createHash("sha256").update(draft.bytes).digest("hex"),
            costMicroUsd: draft.costMicroUsd,
          };
        } catch {
          logStep({ step: "logo-storage", outcome: "put-failed", level: "warn", durationMs: 0 });
          return null;
        }
      }),
    );
    const drafts = written.filter((draft) => draft !== null);

    // 11. The round and its drafts, in one transaction. A failed save leaves the written objects
    // with no row, unreachable; the round stays counted.
    const reported = calls.flatMap((call) =>
      call.costMicroUsd === null ? [] : [call.costMicroUsd],
    );
    const record: NewLogoRound = {
      projectId,
      frame,
      modelId: AI_MODELS["logo-image"],
      adapter: { id: LOGO_IMAGE_ADAPTER.id, version: LOGO_IMAGE_ADAPTER.version },
      promptVersion: LOGO_PROMPT_VERSION,
      requested: LOGO_ROUND_REQUESTS,
      estimateMicroUsd: estimate.microUsd,
      // None reported: null, never 0.
      reportedMicroUsd: reported.length === 0 ? null : reported.reduce((a, b) => a + b, 0),
      drafts,
    };
    let saved: { roundId: string; draftIds: string[] };
    try {
      saved = await logoService(accessDeps()).saveRound(headers, workspaceId, record);
    } catch {
      line("save-failed");
      return { reason: "failed" };
    }
    line(
      drafts.length === LOGO_ROUND_REQUESTS ? "drawn" : drafts.length === 0 ? "failed" : "partial",
    );
    return { saved: { ...saved, returned: drafts.length } };
  } catch {
    line("failed");
    return { reason: "failed" };
  } finally {
    // One entry per request sent, whatever happened after the send (ORV-121).
    await recordUsage(charge, calls);
  }
}
