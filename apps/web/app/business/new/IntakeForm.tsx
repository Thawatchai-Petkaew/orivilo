"use client";

import { useMessages } from "@orivilo/design-system";
import { BusinessIntakeScreen } from "@orivilo/design-system/examples";
import { type Intake, RUN_STEP_IDS, runEstimate } from "@orivilo/intent-engine";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { WebMessages } from "../../../i18n/messages";
import { errorLine, failureLines } from "../../../i18n/wait";
import { createProject, type IntakeRefused } from "../actions";

type Saved = Awaited<ReturnType<typeof createProject>>;

/** What the last call gave: the server's answer, or no answer at all. */
type Last = { kind: "answer"; outcome: Saved } | { kind: "rejected" };

type Labels = {
  errors: WebMessages["saved"]["errors"];
  wait: WebMessages["wait"];
  failure: WebMessages["failure"];
};

/** A rejected call has no answer to show. It is never retried: a server action has no idempotency key. */
async function settle(call: () => Promise<Saved>): Promise<Last> {
  try {
    return { kind: "answer", outcome: await call() };
  } catch {
    return { kind: "rejected" };
  }
}

const isRefusal = (outcome: Saved): outcome is IntakeRefused =>
  !outcome.ok && outcome.error === "invalid-input" && "problems" in outcome;

/**
 * The line for a call that did not save, or undefined. The state keeps the outcome and not this
 * text, so a language switch redraws the line too. A refusal of the intake shows on its fields and
 * has no line of its own, and a lost answer is the screen's own alert.
 */
function failureOf(
  last: Last | null,
  labels: Labels,
  m: ReturnType<typeof useMessages>,
): string | undefined {
  if (last === null || last.kind === "rejected") return undefined;
  const { outcome } = last;
  if (outcome.ok || isRefusal(outcome)) return undefined;
  switch (outcome.error) {
    // The form checks first, so the server refusing with no field to point at is not the person's to fix.
    case "invalid-input":
      return labels.errors.failed;
    case "not-configured":
      return m.business.notConfigured;
    // The address left the list after the form opened (business-door-1 step 2).
    case "forbidden":
      return m.business.notAllowed;
    case "rate-limited":
      return errorLine(labels.errors, labels.wait, outcome.error, outcome.retryAfter);
    default:
      return failureLines(labels, { ...outcome, error: outcome.error }).join(" ");
  }
}

/**
 * The form wiring of the intake (ORV-281 tech notes section 6.1): it renders the screen, keeps the
 * last outcome in state, and calls `createProject` in a transition. The screen checks the intake
 * before it calls out, so a missing name, a missing idea and an answer over its bound make no
 * server call, and it owns the field text, so it stays after any outcome. On a saved project it
 * goes to the board and stays disabled until the page changes, so a second press never saves a
 * second project. Its `errors`, `wait` and `failure` come from the page. A send with no answer may
 * have been saved, so the screen is told it is lost, until the next send (ORV-374 D25).
 *
 * The cost of the run after the form stands beside the button (ORV-374 row 1), and the save says it
 * was shown, which starts the run. With no price there is no line, no consent and no run.
 */
export function IntakeForm({ errors, wait, failure }: Labels) {
  const m = useMessages();
  const router = useRouter();
  const [last, setLast] = useState<Last | null>(null);
  const [pending, startTransition] = useTransition();

  const estimate = runEstimate(RUN_STEP_IDS, { formRead: true });
  const runCents = estimate.ok ? estimate.cents : undefined;

  const save = (intake: Intake) => {
    // Before the transition, so the last send's line or alert leaves at this press.
    setLast(null);
    startTransition(async () => {
      const next = await settle(() =>
        runCents === undefined ? createProject(intake) : createProject(intake, { run: true }),
      );
      setLast(next);
      if (next.kind === "answer" && next.outcome.ok) {
        router.push(`/business/${next.outcome.value.projectId}`);
      }
    });
  };

  const saved = last?.kind === "answer" && last.outcome.ok;
  const refusal = last?.kind === "answer" && isRefusal(last.outcome) ? last.outcome : undefined;
  return (
    <BusinessIntakeScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      pending={pending || saved}
      problems={refusal?.problems}
      runCents={runCents}
      failure={failureOf(last, { errors, wait, failure }, m)}
      lost={last?.kind === "rejected"}
      onSubmit={save}
    />
  );
}
