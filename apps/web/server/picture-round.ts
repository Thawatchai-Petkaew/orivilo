import "server-only";
import { createHash } from "node:crypto";
import { type Charge, LIMITS, logStep, type UsageEntry } from "@orivilo/auth";
import { AI_MODELS, estimateRound, type FetchLike } from "@orivilo/intent-engine";
import { recordUsage } from "./ai-usage";
import { type LogoMediaType, logoKeyOf, logoStorage, logoStorageConfigured } from "./logo-storage";
import { limiter } from "./rate-limit";
import { spendCap } from "./spend-cap";

/**
 * The steps of a paid press for pictures, from the key on, shared by the logo round (ORV-339
 * `logo-round-1` steps 5 to 12) and the mood board (ORV-370 tech notes section 5), so the order
 * that guards the money stands once: the key and the Storage settings, the estimate, the one
 * `consume` of the job's limit, the spend cap with the estimate, the requests, the writes, the save
 * and the usage records. It runs after the project was read and the frame was found ready, and
 * never throws: it answers what was saved, or the reason nothing was, for the caller to word. Model
 * output is bytes: written as returned after the engine's checks, never parsed as markup or run. No
 * prompt, storage key, URL, key or provider message reaches a line or an answer: the only thing a
 * catch keeps is which step it was.
 */

type Word = Parameters<typeof logStep<"logo-round">>[0]["outcome"];

export type Refusal = {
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

export type Written<T> = {
  picture: T;
  storageKey: string;
  byteCount: number;
  sha256: string;
};

export interface PictureJob<T, S> {
  /** The job of the price, the limit and the usage records; its limit carries the same name. */
  job: "logo-image" | "mood-image";
  step: "logo-round" | "mood-round";
  /** How many requests are sent. */
  requests: number;
  /** The one deadline of the requests. */
  abortMs: number;
  /** Sends the requests. It builds its own prompts, so none is handed in here. */
  run: (deps: {
    apiKey: string;
    fetch: FetchLike;
    deadline: { signal: unknown; reached: Promise<void> };
    onCall: (call: { costMicroUsd: number | null }) => void;
  }) => Promise<T[]>;
  /** Saves the pictures that were written, in one transaction. */
  save: (
    written: Written<T>[],
    money: { estimateMicroUsd: number; reportedMicroUsd: number | null },
  ) => Promise<S>;
}

export async function drawPictures<T extends { bytes: Uint8Array; mediaType: LogoMediaType }, S>(
  headers: Headers,
  workspaceId: string,
  userId: string,
  job: PictureJob<T, S>,
): Promise<{ saved: S; returned: number } | Refusal> {
  const started = performance.now();
  const line = (outcome: Word) =>
    logStep({
      step: job.step,
      outcome,
      level: outcome === "drawn" || outcome === "partial" ? "info" : "warn",
      ...(outcome === "limited" ? { limit: job.job } : {}),
      durationMs: performance.now() - started,
    });

  // 5. The key and the four Storage variables: with any missing, nothing is counted.
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!logoStorageConfigured() || !apiKey) {
    line("not-configured");
    return { reason: "ai-not-configured" };
  }

  // 6. The estimate; a job with no price, or a price for another model, does not run.
  const estimate = estimateRound(job.job, job.requests);
  if (!estimate.ok) {
    line("no-price");
    return { reason: "ai-failed" };
  }

  // 7. One `consume` of the job's limit. A store that cannot count fails closed.
  try {
    const counted = await limiter().consume(LIMITS[job.job], { user: userId });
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

  // 8. The spend cap with the estimate. The unit of step 7 stays consumed.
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
    // 9. The requests in parallel under one deadline, no retry, the pinned model only.
    const signal = AbortSignal.timeout(job.abortMs);
    const reached = new Promise<void>((resolve) =>
      signal.addEventListener("abort", () => resolve(), { once: true }),
    );
    const pictures = await job.run({
      apiKey,
      fetch: (url, init) => fetch(url, init as RequestInit),
      deadline: { signal, reached },
      onCall: (call) =>
        calls.push({
          job: job.job,
          model: AI_MODELS[job.job],
          costMicroUsd: call.costMicroUsd,
        }),
    });

    // 10. Each allowed image is written, in parallel, under a key made here from the workspace the
    // session resolved. A write that fails counts that image as not come back.
    const written = await Promise.all(
      pictures.map(async (picture) => {
        try {
          const key = logoKeyOf(workspaceId);
          await logoStorage().put(key, picture.bytes, picture.mediaType);
          return {
            picture,
            storageKey: key,
            byteCount: picture.bytes.byteLength,
            sha256: createHash("sha256").update(picture.bytes).digest("hex"),
          };
        } catch {
          logStep({ step: "logo-storage", outcome: "put-failed", level: "warn", durationMs: 0 });
          return null;
        }
      }),
    );
    const stored = written.filter((one) => one !== null);

    // 11. The save, in one transaction. A failed save leaves the written objects with no row,
    // unreachable; the unit stays counted.
    const reported = calls.flatMap((call) =>
      call.costMicroUsd === null ? [] : [call.costMicroUsd],
    );
    let saved: S;
    try {
      saved = await job.save(stored, {
        estimateMicroUsd: estimate.microUsd,
        // None reported: null, never 0.
        reportedMicroUsd: reported.length === 0 ? null : reported.reduce((a, b) => a + b, 0),
      });
    } catch {
      line("save-failed");
      return { reason: "failed" };
    }
    line(stored.length === job.requests ? "drawn" : stored.length === 0 ? "failed" : "partial");
    return { saved, returned: stored.length };
  } catch {
    line("failed");
    return { reason: "failed" };
  } finally {
    // One entry per request sent, whatever happened after the send (ORV-121).
    await recordUsage(charge, calls);
  }
}
