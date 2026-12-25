"use client";

import { useMessages } from "@orivilo/design-system";
import {
  type BoardFoundationControls,
  BusinessBoardScreen,
  type ChoiceRequest,
  type FoundationId,
  type LogoDrawAnswer,
  type LogoMarkControls,
  type LogoPickAnswer,
  logoDrawAnswerOf,
  logoPickAnswerOf,
} from "@orivilo/design-system/examples";
import {
  type BusinessView,
  checkChoice,
  checkEntry,
  type EntryProblem,
  type EntryRequest,
} from "@orivilo/intent-engine";
import { useRouter } from "next/navigation";
import { startTransition as asTransition, useEffect, useRef, useState, useTransition } from "react";
import type { WebMessages } from "../../../i18n/messages";
import { errorLine, failureLines } from "../../../i18n/wait";
import { enterFoundation } from "../foundation-actions";
import { draftBrand } from "../brand-draft-actions";
import { drawLogoDrafts, pickLogoDraft } from "../logo-actions";
import { choosePositioning, draftPositioning } from "../positioning-actions";

/** What either action answers; the one outcome a request leaves in state. */
type Answered =
  Awaited<ReturnType<typeof choosePositioning>> | Awaited<ReturnType<typeof draftPositioning>>;

/** The four reasons a draft request stops (`positioning-honest-1`): the screen has a line for each. */
type Stopped = "ai-not-configured" | "ai-failed" | "ai-rate-limited" | "ai-spend-cap";
const isStop = (error: string): error is Stopped =>
  error === "ai-not-configured" ||
  error === "ai-failed" ||
  error === "ai-rate-limited" ||
  error === "ai-spend-cap";

type Entered = Awaited<ReturnType<typeof enterFoundation>>;
type Drafted = Awaited<ReturnType<typeof draftBrand>>;

/**
 * What the last request gave: the server's answer, no answer at all, or the wrapper's own check
 * refusing the statement before any call. One state, so a language switch redraws the line too.
 */
type Last =
  | { kind: "answer"; outcome: Answered }
  | { kind: "rejected" }
  | { kind: "stopped"; reason: Stopped }
  | { kind: "invalid"; problem: "required" | "too-long" }
  | { kind: "running"; request: "saving" | "drafting" };

/** The same for a foundation entry: the server's answer, no answer, or the wrapper's own refusal. */
type EntryLast =
  | { kind: "answer"; outcome: Entered | Drafted }
  | { kind: "rejected" }
  | { kind: "drafting" }
  | { kind: "stopped" }
  | { kind: "invalid"; problems: EntryProblem[] };

type Labels = {
  errors: WebMessages["saved"]["errors"];
  wait: WebMessages["wait"];
  failure: WebMessages["failure"];
};

/** The last entry's outcome of each step that asked. */
type Entries = Partial<Record<FoundationId, EntryLast>>;

const withoutStep = (all: Entries | null, step: FoundationId): Entries =>
  Object.fromEntries(Object.entries(all ?? {}).filter(([id]) => id !== step));

/** A rejected call has no answer to show. It is never retried: a server action has no idempotency key. */
async function settle(call: () => Promise<Answered>, rejected: Last): Promise<Last> {
  try {
    const outcome = await call();
    return !outcome.ok && isStop(outcome.error)
      ? { kind: "stopped", reason: outcome.error }
      : { kind: "answer", outcome };
  } catch {
    return rejected;
  }
}

async function settleEntry(call: () => Promise<Entered>): Promise<EntryLast> {
  try {
    return { kind: "answer", outcome: await call() };
  } catch {
    return { kind: "rejected" };
  }
}

/**
 * A brand draft's outcome: null once it is stored. A call, a limit or a cap that gave none is one
 * stop with one line (ORV-362 tech notes section 3); any other refusal keeps its own line. A
 * rejected call is a stop too, and is not tried again.
 */
async function settleDraft(call: () => Promise<Drafted>): Promise<EntryLast | null> {
  try {
    const outcome = await call();
    if (outcome.ok) return null;
    return isStop(outcome.error) || outcome.error === "failed"
      ? { kind: "stopped" }
      : { kind: "answer", outcome };
  } catch {
    return { kind: "stopped" };
  }
}

/** The statement's own problem, which the field shows: the wrapper's check or the server's refusal. */
function problemOf(last: Last | null): "required" | "too-long" | null {
  if (last === null || last.kind === "rejected" || last.kind === "stopped") return null;
  if (last.kind === "running") return null;
  if (last.kind === "invalid") return last.problem;
  const { outcome } = last;
  if (outcome.ok || !("problems" in outcome)) return null;
  const found = outcome.problems.find((p) => p.path === "statement");
  return found?.kind === "too-long" ? "too-long" : found === undefined ? null : "required";
}

/**
 * The line for a request that did not save, or undefined. The state keeps the outcome and not this
 * text, so a language switch redraws the line. A refusal of the statement shows on its field and has
 * no line of its own.
 */
function failureOf(
  last: Last | null,
  labels: Labels,
  m: ReturnType<typeof useMessages>,
): string | undefined {
  if (last === null || last.kind === "invalid" || last.kind === "stopped") return undefined;
  if (last.kind === "running") return undefined;
  if (last.kind === "rejected") return labels.errors.failed;
  const { outcome } = last;
  if (outcome.ok || problemOf(last) !== null) return undefined;
  return lineOfRefused(outcome, labels, m);
}

/** The line for a refusal that points at no field, in the person's language. */
function lineOfRefused(
  outcome: Extract<Answered | Entered | Drafted, { ok: false }>,
  labels: Labels,
  m: ReturnType<typeof useMessages>,
): string {
  switch (outcome.error) {
    // The screen checks first, so the server refusing with no field to point at is not the person's to fix:
    // it is a project already agreed, or a stale page.
    case "invalid-input":
      return labels.errors.failed;
    case "not-configured":
      return m.business.notConfigured;
    // The address left the list after the page opened (`positioning-door-1` step 2).
    case "forbidden":
      return m.business.notAllowed;
    case "rate-limited":
      return errorLine(labels.errors, labels.wait, outcome.error, outcome.retryAfter);
    default:
      return failureLines(labels, { ...outcome, error: outcome.error }).join(" ");
  }
}

/** The fields an entry's refusal names, or null when nothing was refused by field. */
function problemsOf(last: EntryLast | null): EntryProblem[] | null {
  if (last?.kind === "invalid") return last.problems;
  if (last?.kind !== "answer") return null;
  const { outcome } = last;
  return !outcome.ok && "problems" in outcome ? outcome.problems : null;
}

/** The line for an entry that did not save, or undefined; a refusal that names a field shows on it. */
function entryFailureOf(
  last: EntryLast | null,
  labels: Labels,
  m: ReturnType<typeof useMessages>,
): string | undefined {
  if (last === null || last.kind === "invalid") return undefined;
  if (last.kind === "drafting" || last.kind === "stopped") return undefined;
  if (last.kind === "rejected") return labels.errors.failed;
  const { outcome } = last;
  if (outcome.ok || "problems" in outcome) return undefined;
  return lineOfRefused(outcome, labels, m);
}

/** What a logo call gave: the answer the view reads, and whether the page must build the view again. */
type LogoCall<T> = { answer: T; refresh: boolean };

/**
 * The wiring of the Positioning gate (ORV-285 tech notes section 5.3, ORV-292): it renders the board,
 * keeps the last outcome in state, and calls `choosePositioning` or `draftPositioning` in a
 * transition. It checks a choice before it calls out, so an empty statement and one past its bound
 * make no server call, and a second press while a request runs is ignored. On a saved choice or a
 * stored draft it asks the page to build the view again, inside the same transition, so the buttons
 * stay disabled until the new view arrives. The view holds keys and values, so a language switch
 * redraws with no second load. Cancel in a step and closing the step call `onDismiss`, which drops
 * the outcome, so a failure never outlives its editor. ORV-367: a foundation outcome is kept by the
 * step that asked, until that step cancels or the panel closes. An answer that arrives after the viewer closed is
 * dropped too (spec row 29), and a stopped positioning draft is never kept past the view it came in
 * (row 24): it is a reason, not text, so the screen draws its line in the language it has. Its `errors`, `wait`
 * and `failure` come from the page. ORV-291: the foundation entries run the same way through
 * `enterFoundation`, in a transition of their own with their own outcome; a request of either kind
 * is ignored while the other runs, an unchosen scale and an answer past its bound make no call.
 * ORV-362, ORV-373: `draftBrand` runs in the same transition as an entry, so neither runs beside the
 * other; its step keeps "drafting" until it ends, also while the panel is closed.
 * ORV-339 (`logo-round-1`, `logo-pick-1`): the logo mark's draw and pick run through `drawLogoDrafts`
 * and `pickLogoDraft` in a transition of their own. Each answer is mapped to what the view reads by
 * the design system's own maps, never rejects, and, once it stored something, asks the page to build
 * the view again inside the same transition. The promise the view waits on settles only when that
 * transition has ended, so the view stays busy until the node with the stored round has arrived and
 * no second round can start in between. The image paths come from the page as they are: nothing here
 * builds one, and nothing here imports a module that is the server's.
 */
export function ProjectBoard({
  view,
  logoSources,
  projectId,
  guidebookHref,
  errors,
  wait,
  failure,
}: Labels & {
  view: BusinessView;
  /** The image path of each draft shown, by draft id, as the server built them. */
  logoSources: Readonly<Record<string, string>>;
  projectId: string;
  guidebookHref: string;
}) {
  const m = useMessages();
  const router = useRouter();
  const [last, setLast] = useState<Last | null>(null);
  const [pending, startTransition] = useTransition();
  const [entered, setEntered] = useState<Entries | null>(null);
  const [entering, startEntering] = useTransition();
  // How many times the viewer was closed since the page opened: an answer that finds the count
  // changed belongs to a view that is gone. Read in handlers only, never in render.
  const closed = useRef(0);
  const [logoPending, startLogo] = useTransition();
  // The logo calls whose transition has not ended yet, each settling its promise once it has.
  const logoWaiting = useRef<Array<() => void>>([]);
  useEffect(() => {
    if (logoPending) return;
    for (const settle of logoWaiting.current.splice(0)) settle();
  });

  const start = (request: "saving" | "drafting", call: () => Promise<Answered>, rejected: Last) => {
    const closedThen = closed.current;
    setLast({ kind: "running", request });
    startTransition(async () => {
      const next = await settle(call, rejected);
      setLast(closed.current === closedThen ? next : null);
      if (next.kind === "answer" && next.outcome.ok) router.refresh();
    });
  };

  const onChoose = (request: ChoiceRequest) => {
    if (pending || entering) return;
    const checked = checkChoice({ ...request, projectId });
    if (!checked.ok) {
      const tooLong = checked.problems.some((p) => p.path === "statement" && p.kind === "too-long");
      setLast({ kind: "invalid", problem: tooLong ? "too-long" : "required" });
      return;
    }
    start("saving", () => choosePositioning(checked.choice), { kind: "rejected" });
  };

  const onDraft = () => {
    if (pending || entering) return;
    start("drafting", () => draftPositioning({ projectId }), {
      kind: "stopped",
      reason: "ai-failed",
    });
  };

  const onEnter = (request: EntryRequest, from: FoundationId) => {
    if (pending || entering) return;
    const keep = (last: EntryLast) => setEntered((all) => ({ ...all, [from]: last }));
    const checked = checkEntry({ ...request, projectId });
    if (!checked.ok) {
      keep({ kind: "invalid", problems: checked.problems });
      return;
    }
    setEntered((all) => withoutStep(all, from));
    startEntering(async () => {
      const next = await settleEntry(() => enterFoundation(checked.entry));
      keep(next);
      if (next.kind === "answer" && next.outcome.ok) router.refresh();
    });
  };

  const onDraftBrand = (from: FoundationId) => {
    if (pending || entering) return;
    setEntered((all) => ({ ...all, [from]: { kind: "drafting" } }));
    startEntering(async () => {
      const next = await settleDraft(() => draftBrand({ projectId }));
      // A stop is kept by its step, as a failed save is, also while the viewer is closed.
      if (next !== null) {
        setEntered((all) => ({ ...all, [from]: next }));
        return;
      }
      // The step stays "drafting" until the view with the draft has arrived: one update with it.
      // The steps share the stored draft, so it ends the stop of every one of them.
      asTransition(() => {
        router.refresh();
        setEntered((all) =>
          Object.fromEntries(
            Object.entries(withoutStep(all, from)).filter(([, last]) => last.kind !== "stopped"),
          ),
        );
      });
    });
  };
  const drafting = Object.values(entered ?? {}).some((last) => last.kind === "drafting");

  /** Runs a logo call in its own transition and answers when the transition has ended. */
  const inLogoTransition = <T,>(call: () => Promise<LogoCall<T>>): Promise<T> =>
    new Promise<T>((resolve) => {
      startLogo(async () => {
        const { answer, refresh } = await call();
        if (refresh) router.refresh();
        logoWaiting.current.push(() => resolve(answer));
      });
    });

  const logo: LogoMarkControls = {
    sources: logoSources,
    onDraw: () =>
      inLogoTransition<LogoDrawAnswer>(async () => {
        try {
          const outcome = await drawLogoDrafts({ projectId });
          return { answer: logoDrawAnswerOf(outcome, Date.now()), refresh: outcome.ok };
        } catch {
          return { answer: { kind: "unavailable" }, refresh: false };
        }
      }),
    onPick: (draftId) =>
      inLogoTransition<LogoPickAnswer>(async () => {
        try {
          const outcome = await pickLogoDraft({ projectId, draftId });
          return { answer: logoPickAnswerOf(outcome), refresh: outcome.ok };
        } catch {
          return { answer: { kind: "failed" }, refresh: false };
        }
      }),
  };

  return (
    <BusinessBoardScreen
      access="ready"
      view={view}
      logo={logo}
      signInHref="/account"
      listHref="/business"
      guidebookHref={guidebookHref}
      positioning={{
        pending: pending ? (last?.kind === "running" ? last.request : "saving") : null,
        problem: problemOf(last),
        failure: failureOf(last, { errors, wait, failure }, m),
        stopped: last?.kind === "stopped" ? last.reason : undefined,
        onChoose,
        onDraft,
        onDismiss: () => {
          closed.current += 1;
          // A request still running keeps its state, so a reopened viewer shows it busy.
          setLast(last?.kind === "running" ? last : null);
        },
      }}
      foundation={{
        pending: entering ? (drafting ? "drafting" : "saving") : null,
        outcomes: Object.fromEntries(
          Object.entries(entered ?? {}).map(([step, last]) => [
            step,
            {
              problems: problemsOf(last),
              failure: entryFailureOf(last, { errors, wait, failure }, m),
              stopped: last.kind === "stopped" || undefined,
            },
          ]),
        ) as BoardFoundationControls["outcomes"],
        onEnter,
        onDraft: onDraftBrand,
        // A draft still running keeps its state, so a reopened step shows it busy.
        onDismiss: (step) =>
          setEntered((all) =>
            Object.fromEntries(
              Object.entries(all ?? {}).filter(
                ([id, last]) => (step !== undefined && id !== step) || last.kind === "drafting",
              ),
            ),
          ),
      }}
    />
  );
}
