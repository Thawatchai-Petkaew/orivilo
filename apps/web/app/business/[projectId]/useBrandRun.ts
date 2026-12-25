"use client";

import { RUN_CLAIM_LIVE_MS, type RunStepId, type RunView } from "@orivilo/intent-engine";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type {
  readRun as readRunAction,
  runStep as runStepAction,
  setRun as setRunAction,
} from "../run-actions";

const READ_EVERY_MS = 3_000;
const MAX_UNANSWERED = 3;
/** The refusals no later ask can change; any other counts as no answer (D19). */
const FINAL = new Set<string>(["signed-out", "forbidden", "not-found"]);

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
  /**
   * The server did not take the person's stop (D21): the run is still on, and this page starts no
   * step. A stop that did not get through has the say over a lost ask, so `halted` is then null.
   */
  stopLost: boolean;
  /**
   * The act that did not get through, which the main button repeats (D19, D21): a `retry` that only
   * asks the server, `go` that goes on, or `stop`. Null with nothing lost.
   */
  again: "retry" | "go" | "stop" | null;
  /** The `retry` press is waiting for its answer. */
  looking: boolean;
  /** The press under way. */
  pending: "stop" | "go" | null;
  stop: () => void;
  /** Also the button after `halted`: where `again` is `retry` it asks, and starts nothing. */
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
  /** The third try with no answer: a page that was read again may call anew. */
  gaveUp?: boolean;
};

type Halt = {
  why: "unreachable" | "refused";
  from: "call" | "read" | "press";
  /** The step that was called; null for an ask and a press. */
  step: RunStepId | null;
  /** The view on screen when it was set. */
  on: RunView;
};

/** A halt that says the server was not reached or would not read: the next answer clears it. */
const isLost = (halt: Halt | null): boolean =>
  halt !== null && (halt.from === "read" || (halt.from === "call" && halt.why === "unreachable"));

/**
 * Drives the run from the open board (ORV-368 tech notes section 3): the run is on and names a next
 * step, it calls it; a step is running, it asks `readRun` every 3 s and reads the page again only
 * when the number of events has changed; otherwise it does nothing. A step that has read as running
 * for as long as a claim lives reads the page once more, so a claim nobody will end reads as failed.
 *
 * Money is behind the call, so one view starts one call. The only repeat is a call with no answer,
 * tried again after 3 s; three calls or asks in a row with no answer end it, until a press, a page
 * that was read again, or an answer (D19). An answered step the views still name is not called again:
 * the hook only asks until they move. One answered `not-now` claimed nothing, so it is called again
 * once the run has another number of events. A press of stop holds every call until a view shows the
 * run stopped; one that gets no answer is sent up to three times (D21). Back online, or back in
 * view, the page asks once (D20). The page is read again only after an answer that was taken (D22).
 */
export function useBrandRun(args: UseBrandRunArgs): BrandRun {
  const { run } = args;
  const [halted, setHalted] = useState<Halt | null>(null);
  const [stopLost, setStopLost] = useState(false);
  const [looking, setLooking] = useState(false);
  /** The press that holds every call, with the view it was made on. */
  const [hold, setHold] = useState<{ press: "stop" | "go"; on: RunView } | null>(null);
  const [turn, again] = useReducer((n: number) => n + 1, 0);
  const call = useRef<Call | null>(null);
  const unanswered = useRef(0);
  const reading = useRef(false);
  /** The steps that read as running, since when, and whether their silence has been read. */
  const silent = useRef<{ steps: string; since: number; read: boolean } | null>(null);
  const press = useRef({ count: 0, flying: null as "on" | "stopped" | null });
  /** The wait before a stop is sent again. */
  const resend = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The view the count of no answers belongs to. */
  const viewed = useRef(args.run);
  const alive = useRef(false);
  const latest = useRef(args);

  // State that a new view settles, adjusted during render.
  if (halted !== null && halted.step !== null && run.next !== halted.step) setHalted(null);
  // A page that was read again is an answer from the server.
  if (isLost(halted) && run !== halted?.on) setHalted(null);
  // A go on whose answer was lost was taken after all once a newer view reads on (D19).
  const goLost = halted?.from === "press" && halted.why === "unreachable";
  // Read against the view the press was made on: the newer one may be here before the loss.
  if (goLost && hold !== null && run !== hold.on && run.state === "on") {
    setHalted(null);
    setHold(null);
  }
  // Only a view newer than the press shows that the stop was written.
  if (hold?.press === "stop" && run !== hold.on && run.state === "stopped") {
    setHold(null);
    setHalted(null);
    setStopLost(false);
  }

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(resend.current);
    };
  }, []);

  useEffect(() => {
    latest.current = args;
  });

  /** One answer to `readRun`, or none. It reads only refs and setters, so it never goes stale. */
  const read = useCallback((answer: ReadAnswer | null) => {
    reading.current = false;
    if (!alive.current) return;
    setLooking(false);
    const final = answer?.ok === false && FINAL.has(answer.error);
    const lost = answer === null || (!answer.ok && !final);
    unanswered.current = lost ? unanswered.current + 1 : 0;
    const on = latest.current.run;
    if (final) setHalted({ why: "refused", from: "read", step: null, on });
    else if (lost) {
      if (unanswered.current >= MAX_UNANSWERED)
        setHalted({ why: "unreachable", from: "read", step: null, on });
    } else if (answer?.ok) {
      setHalted((halt) => (isLost(halt) ? null : halt));
      const moved = answer.events !== on.events;
      // Calls given up on start over on the same view; on a newer one they start by themselves.
      if (call.current?.gaveUp && !moved) {
        call.current = null;
        spent.delete(on);
      }
      // Only on an answer: a read of the page with no server would leave it.
      const quiet = silent.current;
      const overdue =
        quiet !== null && !quiet.read && Date.now() - quiet.since >= RUN_CLAIM_LIVE_MS;
      if (overdue) quiet.read = true;
      if (overdue || moved) latest.current.refresh();
    }
    again();
  }, []);

  /** Asks the server once, unless an ask is under way. */
  const look = useCallback(() => {
    if (reading.current) return;
    reading.current = true;
    const { projectId, readRun } = latest.current;
    readRun({ projectId }).then(read, () => read(null));
  }, [read]);

  useEffect(() => {
    const back = () => {
      if (document.visibilityState === "visible") look();
    };
    window.addEventListener("online", look);
    document.addEventListener("visibilitychange", back);
    return () => {
      window.removeEventListener("online", look);
      document.removeEventListener("visibilitychange", back);
    };
  }, [look]);

  useEffect(() => {
    if (viewed.current !== run) {
      viewed.current = run;
      unanswered.current = 0;
      if (call.current?.gaveUp) call.current = null;
    }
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
        mine.gaveUp = over;
        const on = latest.current.run;
        if (over) setHalted({ why: "unreachable", from: "call", step, on });
        else if (answer?.ok === false) setHalted({ why: "refused", from: "call", step, on });
        if (answer?.ok) latest.current.refresh();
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
    // Given up: nothing more is asked until a press, a newer view or an answer.
    if ((running || unmoved) && !isLost(halted) && !reading.current) {
      const timer = setTimeout(look, READ_EVERY_MS);
      return () => clearTimeout(timer);
    }
  }, [run, hold, halted, turn, look]);

  const send = (to: "on" | "stopped", offered?: RunStepId[]) => {
    const mine = ++press.current.count;
    press.current.flying = to;
    clearTimeout(resend.current);
    setHalted(null);
    setStopLost(false);
    setHold({ press: to === "on" ? "go" : "stop", on: run });
    const { projectId } = latest.current;
    const input = { projectId, to, ...(offered === undefined ? {} : { offered }) };
    const attempt = (tries: number) => {
      const settle = (answer: SetAnswer | null) => {
        // A later press has the say.
        if (!alive.current || mine !== press.current.count) return;
        const unsent = answer === null || (!answer.ok && answer.error === "failed");
        // Three times and no more: each answered press counts toward the limit on saves.
        if (to === "stopped" && unsent && tries < MAX_UNANSWERED) {
          resend.current = setTimeout(() => attempt(tries + 1), READ_EVERY_MS);
          return;
        }
        press.current.flying = null;
        if (answer?.ok) {
          if (to === "on") setHold(null);
          latest.current.refresh();
        } else if (to === "stopped") setStopLost(true);
        else {
          const why = answer === null ? "unreachable" : "refused";
          setHalted({ why, from: "press", step: null, on: latest.current.run });
        }
      };
      latest.current.setRun(input).then(settle, () => settle(null));
    };
    attempt(1);
  };

  // A run that has ended has nothing left to stop (D21). The press still holds every call, so a run
  // that is on again starts nothing and says the lost stop again.
  const stopStands = stopLost && run.state !== "ended";

  let failed: BrandRun["again"] = null;
  if (stopStands) failed = "stop";
  else if (halted !== null) failed = isLost(halted) ? "retry" : "go";

  return {
    halted: stopStands ? null : (halted?.why ?? null),
    stopLost: stopStands,
    again: failed,
    looking,
    pending: halted === null && !stopLost ? (hold?.press ?? null) : null,
    stop: () => {
      if (press.current.flying !== "stopped") send("stopped");
    },
    offer: (steps) => {
      if (press.current.flying !== "on") send("on", steps);
    },
    goOn: () => {
      // After a lost ask the button only asks: it starts nothing and lifts no stop.
      if (isLost(halted)) {
        setLooking(true);
        look();
        return;
      }
      if (press.current.flying === "on") return;
      if (call.current?.status !== "flying") call.current = null;
      unanswered.current = 0;
      // A call that was refused, with the run still on, needs no event: only go again.
      if (halted !== null && halted.from !== "press" && run.state === "on" && hold === null) {
        spent.delete(run);
        setHalted(null);
        again();
      } else send("on");
    },
  };
}
