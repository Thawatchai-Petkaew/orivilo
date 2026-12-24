"use client";

import { RUN_CLAIM_LIVE_MS, type RunStepId, type RunView } from "@orivilo/intent-engine";
import { useEffect, useReducer, useRef, useState } from "react";
import type {
  readRun as readRunAction,
  runStep as runStepAction,
  setRun as setRunAction,
} from "../run-actions";

const READ_EVERY_MS = 3_000;
const MAX_UNANSWERED = 3;

/** The views a call was made on, or that were on screen when one was answered: page wide, so a
 * second hook and a second run of an effect start nothing from them. */
const spent = new WeakSet<RunView>();

/** What `runStep` and `setRun` answer; a rejected promise is no answer. */
type StepAnswer = Awaited<ReturnType<typeof runStepAction>>;
type SetAnswer = Awaited<ReturnType<typeof setRunAction>>;
/** What `readRun` answers: how many events the run of the newest answers holds. */
type ReadAnswer = Awaited<ReturnType<typeof readRunAction>>;

export interface UseBrandRunArgs {
  projectId: string;
  /** `view.run`: a new object on every read of the page's data. */
  run: RunView;
  runStep: (input: {
    projectId: string;
    step: RunStepId;
    by: "run";
    seen: number;
  }) => Promise<StepAnswer>;
  setRun: (input: {
    projectId: string;
    to: "on" | "stopped";
    offered?: RunStepId[];
  }) => Promise<SetAnswer>;
  readRun: (input: { projectId: string }) => Promise<ReadAnswer>;
  /** Reads the page's data again. Never called with no answer from the server: it would navigate. */
  refresh: () => void;
}

export interface BrandRun {
  /** Why the hook gave up until a press: no answer from the server, or a refusal. */
  halted: "unreachable" | "refused" | null;
  /** The press under way. */
  pending: "stop" | "go" | null;
  stop: () => void;
  /** Also the button after `halted`. */
  goOn: () => void;
  /** The offer of a run that is not agreed yet, with the steps whose cost it showed. */
  offer: (steps: RunStepId[]) => void;
}

type Call = {
  step: RunStepId;
  status: "flying" | "answered" | "wait" | "retry";
  /** The events of the view the call was made on. */
  seen: number;
  /** The server claimed nothing: the view was old, so a newer count may call again. */
  notNow?: boolean;
};

/**
 * Drives the run from the open board (ORV-368 tech notes section 3): the run is on and names a next
 * step, it calls it; a step is running, it asks `readRun` every 3 s and reads the page again only
 * when the number of events has changed; otherwise it does nothing. A step that has read as running
 * for as long as a claim lives reads the page once more, so a claim nobody will end reads as failed.
 *
 * Money is behind the call, so one view starts one call. The only repeat is a call with no answer,
 * tried again after 3 s; three calls or asks in a row with no answer end it. An answered step the
 * views still name is not called again: the hook only asks until they move. One answered `not-now`
 * claimed nothing, so it is called again once the run has another number of events. A press of stop
 * holds every call until a view shows the run stopped.
 */
export function useBrandRun(args: UseBrandRunArgs): BrandRun {
  const { run } = args;
  const [halted, setHalted] = useState<{
    why: "unreachable" | "refused";
    from: "call" | "read" | "press";
    /** The step that was called; null for an ask and a press. */
    step: RunStepId | null;
  } | null>(null);
  /** The press that holds every call, with the view it was made on. */
  const [hold, setHold] = useState<{ press: "stop" | "go"; on: RunView } | null>(null);
  const [turn, again] = useReducer((n: number) => n + 1, 0);
  const call = useRef<Call | null>(null);
  const unanswered = useRef(0);
  const reading = useRef(false);
  /** The steps that read as running, since when, and whether their silence has been read. */
  const silent = useRef<{ steps: string; since: number; read: boolean } | null>(null);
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
      const old = call.current.notNow === true && run.events !== call.current.seen;
      if (run.next !== call.current.step || old) {
        call.current = null;
        unanswered.current = 0;
      }
    }
    const step = run.state === "on" && hold === null && halted === null ? run.next : null;

    const retry = call.current?.status === "retry";
    if (step !== null && (retry || (call.current === null && !spent.has(run)))) {
      const mine: Call = { step, status: "flying", seen: run.events };
      call.current = mine;
      spent.add(run);
      const { projectId, runStep } = latest.current;
      const settle = (answer: StepAnswer | null) => {
        if (!alive.current) return;
        spent.add(latest.current.run);
        unanswered.current = answer === null ? unanswered.current + 1 : 0;
        const over = unanswered.current >= MAX_UNANSWERED;
        mine.status = answer === null && !over ? "wait" : "answered";
        mine.notNow = answer?.ok === true && answer.value.status === "not-now";
        if (over) setHalted({ why: "unreachable", from: "call", step });
        else if (answer?.ok === false) setHalted({ why: "refused", from: "call", step });
        if (answer !== null) latest.current.refresh();
        again();
      };
      runStep({ projectId, step, by: "run", seen: run.events }).then(settle, () => settle(null));
    }

    const current = call.current;
    if (current?.status === "wait") {
      const timer = setTimeout(() => {
        current.status = "retry";
        again();
      }, READ_EVERY_MS);
      return () => clearTimeout(timer);
    }
    const under = run.steps.filter((s) => s.state === "running").map((s) => s.id);
    const running = under.length > 0;
    if (silent.current?.steps !== under.join()) {
      silent.current = running ? { steps: under.join(), since: Date.now(), read: false } : null;
    }
    // A step the view names that this hook may not call: only a newer view can move it.
    const unmoved = step !== null && current?.status !== "flying";
    // Given up: nothing more is asked until a press.
    const gaveUp =
      halted !== null &&
      (halted.from === "read" || (halted.from === "call" && halted.why === "unreachable"));
    if ((running || unmoved) && !gaveUp && !reading.current) {
      const read = (answer: ReadAnswer | null) => {
        reading.current = false;
        if (!alive.current) return;
        unanswered.current = answer === null ? unanswered.current + 1 : 0;
        if (unanswered.current >= MAX_UNANSWERED)
          setHalted({ why: "unreachable", from: "read", step: null });
        else if (answer?.ok === false) setHalted({ why: "refused", from: "read", step: null });
        else if (answer !== null) {
          // Only on an answer: a read of the page with no server would leave it.
          const quiet = silent.current;
          const overdue =
            quiet !== null && !quiet.read && Date.now() - quiet.since >= RUN_CLAIM_LIVE_MS;
          if (overdue) quiet.read = true;
          if (overdue || answer.events !== latest.current.run.events) latest.current.refresh();
        }
        again();
      };
      const timer = setTimeout(() => {
        reading.current = true;
        const { projectId, readRun } = latest.current;
        readRun({ projectId }).then(read, () => read(null));
      }, READ_EVERY_MS);
      return () => clearTimeout(timer);
    }
  }, [run, hold, halted, turn]);

  const send = (to: "on" | "stopped", offered?: RunStepId[]) => {
    const mine = ++press.current.count;
    press.current.flying = to;
    setHalted(null);
    setHold({ press: to === "on" ? "go" : "stop", on: run });
    const settle = (answer: SetAnswer | null) => {
      // A later press has the say.
      if (!alive.current || mine !== press.current.count) return;
      press.current.flying = null;
      if (answer === null) setHalted({ why: "unreachable", from: "press", step: null });
      else if (!answer.ok) setHalted({ why: "refused", from: "press", step: null });
      else if (to === "on") setHold(null);
      if (answer !== null) latest.current.refresh();
    };
    const { projectId, setRun } = latest.current;
    const input = { projectId, to, ...(offered === undefined ? {} : { offered }) };
    setRun(input).then(settle, () => settle(null));
  };

  return {
    halted: halted?.why ?? null,
    pending: halted === null ? (hold?.press ?? null) : null,
    stop: () => {
      if (press.current.flying !== "stopped") send("stopped");
    },
    offer: (steps) => {
      if (press.current.flying !== "on") send("on", steps);
    },
    goOn: () => {
      if (press.current.flying === "on") return;
      if (call.current?.status !== "flying") call.current = null;
      unanswered.current = 0;
      // A call or an ask that was given up on, with the run still on, needs no event: only go again.
      if (halted !== null && halted.from !== "press" && run.state === "on" && hold === null) {
        spent.delete(run);
        setHalted(null);
        again();
      } else send("on");
    },
  };
}
