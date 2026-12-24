"use client";

import type { RunStepId, RunView } from "@orivilo/intent-engine";
import { useEffect, useReducer, useRef, useState } from "react";

const READ_EVERY_MS = 3_000;
const MAX_UNANSWERED = 3;

/** The views a call was made on, or that were on screen when one was answered: page wide, so a
 * second hook and a second run of an effect start nothing from them. */
const spent = new WeakSet<RunView>();

/** An answer of `runStep` or `setRun`; a rejected promise is no answer. */
type Answer = { ok: boolean };

export interface UseBrandRunArgs {
  projectId: string;
  /** `view.run`: a new object on every read of the page's data. */
  run: RunView;
  runStep: (input: { projectId: string; step: RunStepId; by: "run" }) => Promise<Answer>;
  setRun: (input: { projectId: string; to: "on" | "stopped" }) => Promise<Answer>;
  /** Reads the page's data again. */
  refresh: () => void;
}

export interface BrandRun {
  /** Why the hook gave up until a press: no answer from the server, or a refusal. */
  halted: "unreachable" | "refused" | null;
  /** The press under way. */
  pending: "stop" | "go" | null;
  stop: () => void;
  /** Also the offer of a run that is not agreed yet, and the button after `halted`. */
  goOn: () => void;
}

type Call = { step: RunStepId; status: "flying" | "answered" | "wait" | "retry" };

/**
 * Drives the run from the open board (ORV-368 tech notes section 3): the run is on and names a next
 * step, it calls it; a step is running, it reads every 3 s; otherwise it does nothing.
 *
 * Money is behind the call, so one view starts one call. The only repeat is a call with no answer,
 * tried again after 3 s, on the view read meanwhile or, when none arrived, on the same one; three in
 * a row end it. An answered step the views still name is not called again: the hook only reads until
 * they move. A press of stop holds every call until a view shows the run stopped.
 */
export function useBrandRun(args: UseBrandRunArgs): BrandRun {
  const { run } = args;
  const [halted, setHalted] = useState<{
    why: "unreachable" | "refused";
    /** Null for a press. */
    step: RunStepId | null;
  } | null>(null);
  /** The press that holds every call, with the view it was made on. */
  const [hold, setHold] = useState<{ press: "stop" | "go"; on: RunView } | null>(null);
  const [turn, again] = useReducer((n: number) => n + 1, 0);
  const call = useRef<Call | null>(null);
  const unanswered = useRef(0);
  const press = useRef({ count: 0, flying: null as "on" | "stopped" | null });
  const alive = useRef(false);
  const latest = useRef(args);

  // State that a new view settles, adjusted during render.
  if (halted !== null && halted.step !== null && run.next !== halted.step) setHalted(null);
  // Only a view newer than the press shows that the stop was written.
  if (hold?.press === "stop" && run !== hold.on && run.state === "stopped") {
    setHold(null);
    setHalted(null);
  }

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    latest.current = args;
  });

  useEffect(() => {
    if (call.current !== null && call.current.status !== "flying") {
      if (run.next !== call.current.step) {
        call.current = null;
        unanswered.current = 0;
      }
    }
    const step = run.state === "on" && hold === null && halted === null ? run.next : null;

    const retry = call.current?.status === "retry";
    if (step !== null && (retry || (call.current === null && !spent.has(run)))) {
      const mine: Call = { step, status: "flying" };
      call.current = mine;
      spent.add(run);
      const { projectId, runStep } = latest.current;
      const settle = (answer: Answer | null) => {
        if (!alive.current) return;
        spent.add(latest.current.run);
        // An answer needs no reset here: every way to a next call starts the count again.
        if (answer === null) unanswered.current += 1;
        const over = unanswered.current >= MAX_UNANSWERED;
        mine.status = answer === null && !over ? "wait" : "answered";
        if (over) setHalted({ why: "unreachable", step });
        else if (answer?.ok === false) setHalted({ why: "refused", step });
        latest.current.refresh();
        again();
      };
      runStep({ projectId, step, by: "run" }).then(settle, () => settle(null));
    }

    const current = call.current;
    if (current?.status === "wait") {
      const timer = setTimeout(() => {
        current.status = "retry";
        again();
      }, READ_EVERY_MS);
      return () => clearTimeout(timer);
    }
    const running = run.steps.some((s) => s.state === "running");
    // A step the view names that this hook may not call: only a newer view can move it.
    const unmoved = step !== null && current?.status !== "flying";
    if (running || unmoved) {
      const timer = setTimeout(() => {
        latest.current.refresh();
        again();
      }, READ_EVERY_MS);
      return () => clearTimeout(timer);
    }
  }, [run, hold, halted, turn]);

  const send = (to: "on" | "stopped") => {
    const mine = ++press.current.count;
    press.current.flying = to;
    setHalted(null);
    setHold({ press: to === "on" ? "go" : "stop", on: run });
    const settle = (answer: Answer | null) => {
      // A later press has the say.
      if (!alive.current || mine !== press.current.count) return;
      press.current.flying = null;
      if (answer === null) setHalted({ why: "unreachable", step: null });
      else if (!answer.ok) setHalted({ why: "refused", step: null });
      else if (to === "on") setHold(null);
      latest.current.refresh();
    };
    const { projectId, setRun } = latest.current;
    setRun({ projectId, to }).then(settle, () => settle(null));
  };

  return {
    halted: halted?.why ?? null,
    pending: halted === null ? (hold?.press ?? null) : null,
    stop: () => {
      if (press.current.flying !== "stopped") send("stopped");
    },
    goOn: () => {
      if (press.current.flying === "on") return;
      if (call.current?.status !== "flying") call.current = null;
      unanswered.current = 0;
      // A call that was given up on, with the run still on, needs no event: only call again.
      if (halted?.step != null && run.state === "on" && hold === null) {
        spent.delete(run);
        setHalted(null);
        again();
      } else send("on");
    },
  };
}
