import {
  centsRoundedUp,
  estimateRound,
  LOGO_ROUND_REQUESTS,
  type LogoFrameReady,
} from "@orivilo/intent-engine";
import { formatBangkokClock, formatUsd } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { fill, type Messages } from "../i18n/messages/index";
import { familyWord, foundationFieldLabel, logoTypeWord, styleWord } from "./business-text";

/**
 * The words of the logo mark node (ORV-339 design sections 5 to 7). The engine holds keys and
 * values; these functions look them up in the catalog and fill them. The person's own text (the
 * working name, the core idea) is returned as data with a flag, never filled into a template, so the
 * view puts it in a text node of its own.
 */

/**
 * What a draw call answers, as the view reads it (spec row 24). `drawn` says a round came back with
 * one or more drafts (the node it is shown on is rebuilt by the caller); the other kinds stop the
 * round or end it with no draft. `retryAt` is the ISO time the limit lets the next round start.
 */
export type LogoDrawAnswer =
  | { kind: "drawn" }
  | { kind: "failed" }
  | { kind: "ai-not-configured" }
  | { kind: "ai-rate-limited"; retryAt: string }
  | { kind: "ai-spend-cap" }
  | { kind: "unavailable" }
  | { kind: "ai-failed" };

export type LogoStop = Exclude<LogoDrawAnswer, { kind: "drawn" }>;

/**
 * What a pick call answers, as the view reads it (`logo-pick-1`, spec row 25): `picked` says a pick
 * was stored (the caller rebuilds the node with it); `failed` says none was, for any reason, and the
 * view shows one line under the pressed draft and stays as it was.
 */
export type LogoPickAnswer = { kind: "picked" } | { kind: "failed" };

/** The shape of `drawLogoDrafts`'s answer the map reads; `LogoDrawn` of `apps/web` is assignable to it. */
export type LogoDrawOutcome =
  | { ok: true; value: { status: "drawn" | "partial" | "failed" } }
  | { ok: false; error: string; retryAfter?: number };

/**
 * The view's answer for what `drawLogoDrafts` answered (`logo-round-1`, spec row 24). A round that
 * came back with drafts, whole or partial, is `drawn`; a stored round with no draft and a failed
 * save are `failed`, since both rounds counted; `ai-failed` (no price for the model, nothing counted)
 * is `ai-failed`, never `failed`; an error this map does not name is `unavailable`. It never throws.
 * `now` is the time in milliseconds.
 */
export function logoDrawAnswerOf(outcome: LogoDrawOutcome, now: number): LogoDrawAnswer {
  if (outcome.ok) return { kind: outcome.value.status === "failed" ? "failed" : "drawn" };
  switch (outcome.error) {
    case "failed":
      return { kind: "failed" };
    case "ai-failed":
      return { kind: "ai-failed" };
    case "ai-not-configured":
      return { kind: "ai-not-configured" };
    case "ai-spend-cap":
      return { kind: "ai-spend-cap" };
    case "ai-rate-limited": {
      // A time `Date` cannot hold is no time to wait for, and `toISOString` would throw on it.
      const at = new Date(now + (outcome.retryAfter ?? 0) * 1000);
      return Number.isNaN(at.getTime())
        ? { kind: "unavailable" }
        : { kind: "ai-rate-limited", retryAt: at.toISOString() };
    }
    default:
      return { kind: "unavailable" };
  }
}

/** `ok` is `picked`; every other answer is `failed` (`logo-pick-1`). */
export function logoPickAnswerOf(outcome: { ok: boolean }): LogoPickAnswer {
  return { kind: outcome.ok ? "picked" : "failed" };
}

/**
 * The two lines of the estimate (`logo-estimate-1`, design C1): the amount for a round of four
 * images, then the caveat. The amount comes from the engine's own estimate, rounded up to the cent as
 * the run's offer is, and formatted by `Intl` in the page's locale with the dollar as its currency.
 */
export function logoEstimateLines(m: Messages, locale: Locale): { line: string; note: string } {
  const estimate = estimateRound("logo-image", LOGO_ROUND_REQUESTS);
  if (!estimate.ok) throw new Error("logoEstimateLines: the pinned logo model has no price");
  return {
    line: fill(m.business.logoMark.estimate, {
      amount: formatUsd(centsRoundedUp(estimate.microUsd) / 100, locale),
      count: LOGO_ROUND_REQUESTS,
    }),
    note: m.business.logoMark.estimateNote,
  };
}

/**
 * The outcome of a stopped round (design R5): danger when something broke, info when a rule stopped
 * the round before it ran. A description of `""` is a title-only alert.
 */
export function logoStopLines(
  m: Messages,
  locale: Locale,
  stop: LogoStop,
): { variant: "danger" | "info"; title: string; description: string } {
  const errors = m.business.logoMark.errors;
  switch (stop.kind) {
    case "failed":
      return {
        variant: "danger",
        title: errors.aiFailed,
        description: m.business.logoMark.counted,
      };
    case "unavailable":
    case "ai-failed":
      // A model with no price is not something the person can act on: the unavailable line, and never
      // the counted line, since the round did not run (`logo-round-1` step 6).
      return { variant: "danger", title: errors.unavailable, description: "" };
    case "ai-not-configured":
      return { variant: "info", title: errors.aiNotConfigured, description: "" };
    case "ai-rate-limited":
      return {
        variant: "info",
        title: fill(errors.aiRateLimited, { time: formatBangkokClock(stop.retryAt, locale) }),
        description: "",
      };
    case "ai-spend-cap":
      return { variant: "info", title: errors.aiSpendCap, description: "" };
  }
}

/** "Logo draft 2 for ORIVILO, drawn by AI": the name is the person's text, set in an attribute. */
export function logoDraftAlt(m: Messages, n: number, name: string): string {
  return fill(m.business.logoMark.alt, { n, name });
}

/**
 * One line of the frame: its field name and its value; `own` marks the person's own text, `drafted`
 * a value that was still a draft when the frame was made.
 */
export type FrameRow = {
  id: "logoType" | "workingName" | "coreIdea" | "offer" | "signature" | "displayFace";
  label: string;
  text: string;
  own: boolean;
  drafted: boolean;
};

/** The node each row's value comes from, as `frame.drafts` names it. The offer is never a draft. */
const DRAFT_OF = {
  logoType: "logo-type",
  workingName: "name",
  coreIdea: "core-idea",
  signature: "color",
  displayFace: "typography",
} as const satisfies Record<Exclude<FrameRow["id"], "offer">, string>;

/**
 * The rows of "Drawn from:" in design F3's order: the logo type, the working name, the core idea
 * (or `business.state.skipped`, then what the person sells when the frame holds it), the brand
 * colour's hex (an older frame's signature colour family, or the one-colour sentence), and the
 * headlines' style only when the frame holds one.
 */
export function logoFrameRows(m: Messages, frame: LogoFrameReady): FrameRow[] {
  const rows: Array<Omit<FrameRow, "drafted">> = [
    {
      id: "logoType",
      label: foundationFieldLabel(m, "logoType"),
      text: logoTypeWord(m, frame.logoType),
      own: false,
    },
    {
      id: "workingName",
      label: foundationFieldLabel(m, "workingName"),
      text: frame.name,
      own: true,
    },
    frame.coreIdea.skipped
      ? {
          id: "coreIdea",
          label: foundationFieldLabel(m, "coreIdea"),
          text: m.business.state.skipped,
          own: false,
        }
      : {
          id: "coreIdea",
          label: foundationFieldLabel(m, "coreIdea"),
          text: frame.coreIdea.statement,
          own: true,
        },
  ];
  if (frame.offer !== undefined) {
    rows.push({ id: "offer", label: m.business.field.offer, text: frame.offer, own: true });
  }
  rows.push(
    frame.colour !== undefined
      ? { id: "signature", label: m.business.logoMark.frame.colour, text: frame.colour, own: false }
      : {
          id: "signature",
          label: foundationFieldLabel(m, "signature"),
          text:
            frame.signature === null
              ? m.business.logoMark.frame.oneColour
              : familyWord(m, frame.signature),
          own: false,
        },
  );
  if (frame.displayStyle !== null) {
    rows.push({
      id: "displayFace",
      label: foundationFieldLabel(m, "displayFace"),
      text: styleWord(m, frame.displayStyle),
      own: false,
    });
  }
  return rows.map((row) => ({
    ...row,
    drafted: row.id !== "offer" && frame.drafts?.includes(DRAFT_OF[row.id]) === true,
  }));
}
