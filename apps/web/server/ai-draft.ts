import "server-only";
import { type Charge, LIMITS, type UsageEntry } from "@orivilo/auth";
import { type Complete, openRouterComplete } from "@orivilo/intent-engine";
import { recordUsage } from "./ai-usage";
import { limiter } from "./rate-limit";
import { spendCap } from "./spend-cap";

/**
 * The server steps every text draft job shares (ORV-362 tech notes section 3), in the order of
 * `positioning-draft-key-1` (ORV-292): the key is read first, then the `ai-read` limit, the spend cap
 * and the one model call with its checks, then the usage record. With no key nothing is counted,
 * checked, called or recorded. It never throws: it answers the record to save, or the reason no draft
 * was made and the word of the step line, for the action to word. No answer, option, quote, model
 * text, provider message or key reaches a line: the only thing a catch keeps is which step it was.
 */

/**
 * How long the model may take before the person writes their own (ADR 0009 point 3), for a job that
 * sets no `timeoutMs` of its own.
 */
const AI_TIMEOUT_MS = 20_000;

export type TextDrafted<T> =
  | { record: T }
  | {
      /** The `ActionError` the person is told, and the word of the step line. */
      reason: "ai-rate-limited" | "ai-spend-cap" | "ai-not-configured" | "ai-failed";
      outcome: "refused" | "failed" | "not-configured" | "limited" | "spend-cap" | "unavailable";
      /** Set with `ai-rate-limited`: how long to wait. */
      retryAfter?: number;
      /** Set when a store that counts could not answer, so the action says the service is down. */
      unavailable?: "rate-limit" | "spend-cap";
    };

export type TextDraftJob<T> = {
  job: UsageEntry["job"];
  /** The one pinned model of the job. */
  model: string;
  maxTokens: number;
  timeoutMs?: number;
  /** The job's one model call with its checks. */
  draft: (complete: Complete) => Promise<T>;
  /** Whether the error says the answer broke a check, and not that the call failed. */
  refused: (error: unknown) => boolean;
};

export async function runTextDraft<T>(
  headers: Headers,
  workspaceId: string,
  userId: string,
  { job, model, maxTokens, timeoutMs = AI_TIMEOUT_MS, draft, refused }: TextDraftJob<T>,
): Promise<TextDrafted<T>> {
  // The key is read before the limit: with none, no limit is consumed and no cap is read.
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return { reason: "ai-not-configured", outcome: "not-configured" };

  // The `ai-read` limit. A store that cannot count fails closed.
  try {
    const counted = await limiter().consume(LIMITS["ai-read"], { user: userId });
    if (!counted.ok) {
      return counted.reason === "unavailable"
        ? { reason: "ai-failed", outcome: "unavailable", unavailable: "rate-limit" }
        : {
            reason: "ai-rate-limited",
            outcome: "limited",
            retryAfter: counted.retryAfter,
          };
    }
  } catch {
    return { reason: "ai-failed", outcome: "unavailable", unavailable: "rate-limit" };
  }

  // The spend cap, read before the call.
  let charge: Charge;
  try {
    const checked = await spendCap().check(headers, workspaceId);
    if (!checked.ok) {
      return checked.reason === "capped"
        ? { reason: "ai-spend-cap", outcome: "spend-cap" }
        : { reason: "ai-failed", outcome: "unavailable", unavailable: "spend-cap" };
    }
    charge = checked.charge;
  } catch {
    return { reason: "ai-failed", outcome: "unavailable", unavailable: "spend-cap" };
  }

  // The model call, with the one pinned model and no other.
  const calls: UsageEntry[] = [];
  try {
    const record = await draft(
      openRouterComplete({
        apiKey,
        model,
        fetch: (url, init) => fetch(url, init as RequestInit),
        signal: () => AbortSignal.timeout(timeoutMs),
        maxTokens,
        onCall: (c) => calls.push({ job, model, costMicroUsd: c.costMicroUsd }),
      }),
    );
    return { record };
  } catch (error) {
    // A refused answer and a failed call differ only in the word of the line.
    return { reason: "ai-failed", outcome: refused(error) ? "refused" : "failed" };
  } finally {
    await recordUsage(charge, calls);
  }
}
