"use client";

import { type Locale, useLocale, useMessages } from "@orivilo/design-system";
import {
  type BoardChatControls,
  type BoardFoundationControls,
  type BoardRunControls,
  BusinessBoardScreen,
  type BusinessBoardScreenProps,
  type ChoiceRequest,
  formatBangkokClock,
  type FoundationId,
  type LogoDrawAnswer,
  type LogoMarkControls,
  type LogoPickAnswer,
  logoDrawAnswerOf,
  logoPickAnswerOf,
  nodeTitle,
} from "@orivilo/design-system/examples";
import {
  type BusinessView,
  checkChoice,
  checkEntry,
  type EntryProblem,
  type EntryRequest,
  type RunStepId,
  type RunView,
} from "@orivilo/intent-engine";
import { useRouter } from "next/navigation";
import { startTransition as asTransition, useEffect, useRef, useState, useTransition } from "react";
import { askChat, ChatStopped, type ChatStoppedCode } from "../../../client/ask-chat";
import { setLocale } from "../../../i18n/actions";
import type { WebMessages } from "../../../i18n/messages";
import { errorLine, failureLines } from "../../../i18n/wait";
import { useCanvasTheme } from "../../ShellTheme";
import { enterFoundation } from "../foundation-actions";
import { pickLogoDraft } from "../logo-actions";
import { choosePositioning } from "../positioning-actions";
import { readRun, runStep, setRun } from "../run-actions";
import { useBrandRun } from "./useBrandRun";

/** What a person's press of a step answers: the claim, or why none was made. */
type Asked = Awaited<ReturnType<typeof runStep>>;

/** What a choice or a step's press answers; the one outcome a request leaves in state. */
type Answered = Awaited<ReturnType<typeof choosePositioning>> | Asked;

type Entered = Awaited<ReturnType<typeof enterFoundation>> | Asked;

/**
 * What the last request gave: the server's answer, no answer at all, or the wrapper's own check
 * refusing the statement before any call. One state, so a language switch redraws the line too.
 */
type Last =
  | { kind: "answer"; outcome: Answered }
  | { kind: "rejected" }
  | { kind: "invalid"; problem: "required" | "too-long" }
  | { kind: "running"; request: "saving" | "drafting" };

/** The same for a foundation entry: the server's answer, no answer, or the wrapper's own refusal. */
type EntryLast =
  | { kind: "answer"; outcome: Entered }
  | { kind: "rejected" }
  | { kind: "drafting" }
  | { kind: "invalid"; problems: EntryProblem[] };

/** A press from a step's slot or a run's alert: under way, or why it was not taken. */
type Pressed = { step: RunStepId; refused?: Extract<Asked, { ok: false }> | "rejected" };

/** A board whose page was read with no run. */
const NO_RUN: RunView = {
  state: "none",
  events: 0,
  filled: 0,
  total: 10,
  steps: [],
  next: null,
  asked: null,
  offer: null,
};

type Messages = ReturnType<typeof useMessages>;

type Labels = {
  errors: WebMessages["saved"]["errors"];
  wait: WebMessages["wait"];
  failure: WebMessages["failure"];
};

/** The last entry's outcome of each step that asked. */
type Entries = Partial<Record<FoundationId, EntryLast>>;

const withoutStep = (all: Entries | null, step: FoundationId): Entries =>
  Object.fromEntries(Object.entries(all ?? {}).filter(([id]) => id !== step));

/** The chat's line for each closed code; `OTHER` keeps the chat's own (ORV-385 row 9). */
const CHAT_LINES = {
  TIMEOUT: "timeout",
  UPSTREAM_FAILED: "failed",
  OFFLINE: "offline",
  RATE_LIMITED: "limit",
  AI_SPEND_CAP: "cap",
  SERVICE_UNAVAILABLE: "down",
  AI_NOT_SET_UP: "notSetUp",
  UNAUTHENTICATED: "signedOut",
  FORBIDDEN: "gone",
  NOT_FOUND: "gone",
  OTHER: null,
} as const satisfies Record<ChatStoppedCode, keyof Messages["business"]["chat"]["errors"] | null>;

/** What no new try can mend: the month's budget, a site with no AI, a project that cannot be opened. */
const NO_RETRY: ReadonlySet<ChatStoppedCode> = new Set<ChatStoppedCode>([
  "AI_SPEND_CAP",
  "AI_NOT_SET_UP",
  "FORBIDDEN",
  "NOT_FOUND",
]);

/** Why there is no answer, in words; a limit names the time, so it is said only when one came. */
function chatLineOf(m: Messages, locale: Locale, cause: unknown): string | undefined {
  if (!(cause instanceof ChatStopped)) return undefined;
  const key = CHAT_LINES[cause.code];
  if (key === null) return undefined;
  const line = m.business.chat.errors[key];
  if (key !== "limit") return line;
  if (cause.retryAt === null) return undefined;
  const time = formatBangkokClock(new Date(cause.retryAt).toISOString(), locale);
  return line.replace("{time}", time);
}

/** A rejected call has no answer to show. It is never retried: a server action has no idempotency key. */
async function settle(call: () => Promise<Answered>): Promise<Last> {
  try {
    return { kind: "answer", outcome: await call() };
  } catch {
    return { kind: "rejected" };
  }
}

async function settleEntry(call: () => Promise<Entered>): Promise<EntryLast> {
  try {
    return { kind: "answer", outcome: await call() };
  } catch {
    return { kind: "rejected" };
  }
}

/** The statement's own problem, which the field shows: the wrapper's check or the server's refusal. */
function problemOf(last: Last | null): "required" | "too-long" | null {
  if (last === null || last.kind === "rejected") return null;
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
  if (last === null || last.kind === "invalid") return undefined;
  if (last.kind === "running") return undefined;
  if (last.kind === "rejected") return labels.errors.failed;
  const { outcome } = last;
  if (outcome.ok || problemOf(last) !== null) return undefined;
  return lineOfRefused(outcome, labels, m);
}

/** The line for a refusal that points at no field, in the person's language. */
function lineOfRefused(
  outcome: Extract<Answered | Entered, { ok: false }>,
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
  if (last.kind === "drafting") return undefined;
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
 * ORV-362, ORV-373: the brand draft is asked in the same transition as an entry, so neither runs
 * beside the other; its step keeps "drafting" until it ends, also while the panel is closed, and a
 * refusal of it is kept by the step until that step closes.
 * ORV-374: `useBrandRun` drives the run from the open board, and every button that starts an AI call
 * claims its step through `runStep` with `by: "person"` (draft, draft again, draw, try again), so a
 * press and the run never pay for the same step. The action answers at once: the view then says the
 * step is being made, or why it gave nothing.
 * ORV-339 (`logo-round-1`, `logo-pick-1`): the logo mark's draw and pick run through `runStep` and
 * `pickLogoDraft` in a transition of their own. Each answer is mapped to what the view reads by
 * the design system's own maps, never rejects, and, once it stored something, asks the page to build
 * the view again inside the same transition. The promise the view waits on settles only when that
 * transition has ended, so the view stays busy until the node with the stored round has arrived and
 * no second round can start in between. The image paths come from the page as they are: nothing here
 * builds one, and nothing here imports a module that is the server's.
 * ORV-379: the theme button changes the shell's canvas theme, which keeps it on the device, and the
 * brand's menu switches the language through `setLocale`; a switch that fails leaves the board as it
 * is. The other brands come from the page.
 * ORV-385: the chat's box gets the model's name from the page and one `askChat` for the open page,
 * made at the first question, which holds the finished exchanges; a language switch keeps it.
 */
export function ProjectBoard({
  view,
  logoSources,
  projectId,
  chatModel,
  guidebookHref,
  brands,
  errors,
  wait,
  failure,
}: Labels & {
  view: BusinessView;
  /** The image path of each draft shown, by draft id, as the server built them. */
  logoSources: Readonly<Record<string, string>>;
  projectId: string;
  /** The name of the model that answers the chat, for the line under its field (ORV-385). */
  chatModel?: string | undefined;
  guidebookHref: string;
  /** The person's other brands, newest first, for the brand's menu. */
  brands: NonNullable<BusinessBoardScreenProps["brands"]>;
}) {
  const m = useMessages();
  const locale = useLocale();
  const canvas = useCanvasTheme();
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

  const brand = useBrandRun({
    projectId,
    run: view.run ?? NO_RUN,
    runStep,
    setRun,
    readRun,
    refresh: () => router.refresh(),
  });
  /** A person's press of a step: every button that starts an AI call goes through here. */
  const ask = (step: RunStepId) =>
    runStep({ projectId, step, by: "person", seen: view.run?.events ?? 0 });

  const [pressed, setPressed] = useState<Pressed | null>(null);
  const asking = useRef(false);
  const chatAsk = useRef<ReturnType<typeof askChat> | null>(null);
  // The words on screen now: a name in an answer is read at each snapshot.
  const words = useRef(m);
  useEffect(() => {
    words.current = m;
  });
  const chat: BoardChatControls = {
    model: chatModel,
    onAsk: (request, signal) => {
      chatAsk.current ??= askChat({ projectId, nodeTitle: (id) => nodeTitle(words.current, id) });
      return chatAsk.current(request, signal);
    },
    failureLine: (cause) => chatLineOf(m, locale, cause),
    canRetry: (cause) => !(cause instanceof ChatStopped && NO_RETRY.has(cause.code)),
  };
  const onStep = async (step: RunStepId) => {
    if (asking.current) return;
    asking.current = true;
    setPressed({ step });
    try {
      const outcome = await ask(step);
      // One update with the view of the claimed step, so the pressed button never goes idle between.
      if (outcome.ok) {
        asTransition(() => {
          router.refresh();
          setPressed(null);
        });
      } else setPressed({ step, refused: outcome });
    } catch {
      setPressed({ step, refused: "rejected" });
    }
    asking.current = false;
  };
  const refusedLine = (refused: NonNullable<Pressed["refused"]>) =>
    refused === "rejected" ? errors.failed : lineOfRefused(refused, { errors, wait, failure }, m);

  const start = (request: "saving" | "drafting", call: () => Promise<Answered>) => {
    const closedThen = closed.current;
    setLast({ kind: "running", request });
    startTransition(async () => {
      const next = await settle(call);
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
    start("saving", () => choosePositioning(checked.choice));
  };

  const onDraft = () => {
    if (pending || entering) return;
    start("drafting", () => ask("positioning"));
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
      const next = await settleEntry(() => ask("brand"));
      // A refusal is kept by its step, as a failed save is, also while the viewer is closed.
      if (next.kind !== "answer" || !next.outcome.ok) {
        setEntered((all) => ({ ...all, [from]: next }));
        return;
      }
      // The step stays "drafting" until the view of the claimed step has arrived: one update with it.
      // What a brand draft stops at is the run's, one record for both steps, so the view ends it.
      asTransition(() => {
        router.refresh();
        setEntered((all) => withoutStep(all, from));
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
          // The round runs after the answer: the view then says it is being drawn, or why not.
          const outcome = await ask("logo");
          return outcome.ok
            ? { answer: { kind: "drawn" }, refresh: true }
            : { answer: logoDrawAnswerOf(outcome), refresh: false };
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

  const onLanguage = (locale: Locale) => {
    const form = new FormData();
    form.set("locale", locale);
    // A rejection left in a transition would take the board down with it.
    asTransition(async () => {
      await setLocale(form).catch(() => {});
    });
  };

  return (
    // The board screen fills the box it is given (ORV-379): here the window.
    <div className="h-dvh">
      <BusinessBoardScreen
        access="ready"
        view={view}
        logo={logo}
        signInHref="/account"
        listHref="/business"
        guidebookHref={guidebookHref}
        brands={brands}
        theme={
          canvas === null
            ? undefined
            : {
                mode: canvas.theme,
                onToggle: () => canvas.setTheme(canvas.theme === "dark" ? "light" : "dark"),
              }
        }
        onLanguage={onLanguage}
        chat={chat}
        run={
          {
            held: { halted: brand.halted, pending: brand.pending },
            stopLost: brand.stopLost,
            again: brand.again,
            looking: brand.looking,
            busy: pressed !== null && pressed.refused === undefined ? pressed.step : null,
            failure:
              pressed?.refused === undefined
                ? undefined
                : { step: pressed.step, line: refusedLine(pressed.refused) },
            // A refusal is over only when the step it is for closes (D23).
            onClosed: (step) =>
              setPressed((now) => (now?.refused !== undefined && now.step === step ? null : now)),
            onStop: brand.stop,
            onGo: brand.goOn,
            onOffer: brand.offer,
            onStep: (step) => void onStep(step),
          } satisfies BoardRunControls
        }
        positioning={{
          pending: pending ? (last?.kind === "running" ? last.request : "saving") : null,
          problem: problemOf(last),
          failure: failureOf(last, { errors, wait, failure }, m),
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
    </div>
  );
}
