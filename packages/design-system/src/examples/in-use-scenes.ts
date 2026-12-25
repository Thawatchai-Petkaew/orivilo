"use client";

import { type RefObject, useCallback, useEffect, useSyncExternalStore } from "react";
import type { SceneAsk, SceneShades } from "./in-use-paint";
import type { SceneAnswer } from "./in-use-scenes.worker";

/**
 * The photographs of the brand in use (ORV-371 design section 8): one queue for the open page, one
 * scene at a time, in a worker. A painting is kept by its scene and its colour for the life of the
 * page, so every page, tile and viewer that shows it shares one. A scene that cannot be read or
 * painted leaves the flat thing for good, and says nothing.
 */
export type SceneState =
  { is: "waiting" } | { is: "painted"; src: string; shades: SceneShades } | { is: "failed" };

export type ScenePainted = { src: string; shades: SceneShades };

const WAITING: SceneState = { is: "waiting" };
/** How far a picture is from the screen, 0 while any of it shows. */
type Distance = () => number;
type Entry = {
  ask: SceneAsk;
  state: SceneState;
  asked: boolean;
  shownBy: Set<Distance>;
  listeners: Set<() => void>;
  done: Promise<void>;
  settle: (state: SceneState) => void;
};

export const sceneKeyOf = (ask: SceneAsk): string => JSON.stringify(ask);

export function sceneQueue(paint: (ask: SceneAsk) => Promise<ScenePainted>) {
  const entries = new Map<string, Entry>();
  let busy = false;

  function entryOf(ask: SceneAsk): Entry {
    const key = sceneKeyOf(ask);
    const held = entries.get(key);
    if (held !== undefined) return held;
    let finish = () => {};
    const entry: Entry = {
      ask,
      state: WAITING,
      asked: false,
      shownBy: new Set(),
      listeners: new Set(),
      done: new Promise((resolve) => (finish = resolve)),
      settle: (state) => {
        entry.state = state;
        for (const listener of entry.listeners) listener();
        finish();
      },
    };
    entries.set(key, entry);
    return entry;
  }

  /** The next scene: what is on the screen, else what is nearest to it. Nobody's scene waits on. */
  function next(): Entry | undefined {
    const waiting = [...entries.values()].filter(
      (entry) => entry.asked && entry.state.is === "waiting" && entry.shownBy.size > 0,
    );
    const away = (entry: Entry) => Math.min(...[...entry.shownBy].map((distance) => distance()));
    return waiting.map((entry) => ({ entry, away: away(entry) })).sort((a, b) => a.away - b.away)[0]
      ?.entry;
  }

  function run() {
    if (busy) return;
    const entry = next();
    if (entry === undefined) return;
    busy = true;
    paint(entry.ask)
      .then(
        (painted) => entry.settle({ is: "painted", ...painted }),
        () => entry.settle({ is: "failed" }),
      )
      .finally(() => {
        busy = false;
        run();
      });
  }

  return {
    stateOf: (ask: SceneAsk): SceneState => entries.get(sceneKeyOf(ask))?.state ?? WAITING,
    listen(ask: SceneAsk, listener: () => void): () => void {
      const { listeners } = entryOf(ask);
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** A picture of this scene stands on the page. It is painted once `ask` says so. */
    show(ask: SceneAsk, distance: Distance): () => void {
      const { shownBy } = entryOf(ask);
      shownBy.add(distance);
      return () => void shownBy.delete(distance);
    },
    ask(ask: SceneAsk): void {
      entryOf(ask).asked = true;
      run();
    },
    /** Paints every scene that stands on the page, for paper; ends with them or after `wait`. */
    async all(wait: number): Promise<void> {
      const shown = [...entries.values()].filter((entry) => entry.shownBy.size > 0);
      for (const entry of shown) entry.asked = true;
      run();
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        Promise.all(shown.map((entry) => entry.done)),
        new Promise((done) => (timer = setTimeout(done, wait))),
      ]);
      clearTimeout(timer);
    },
  };
}

let worker: Worker | null = null;

/** The queue asks for one scene at a time, so one answer is always the answer to the last ask. */
async function paintInWorker(ask: SceneAsk): Promise<ScenePainted> {
  const answer = await new Promise<SceneAnswer>((resolve, reject) => {
    worker ??= new Worker(new URL("./in-use-scenes.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = ({ data }: MessageEvent<SceneAnswer>) => resolve(data);
    worker.onerror = () => {
      worker?.terminate();
      worker = null;
      reject(new Error("the painter stopped"));
    };
    worker.postMessage({ ...ask, src: new URL(ask.src, document.baseURI).href });
  });
  if (answer === null) throw new Error("the scene could not be painted");
  const src = URL.createObjectURL(answer.picture);
  const image = new Image();
  image.src = src;
  // Read before it is shown, so the flat thing and the photograph change places in one frame.
  await image.decode();
  return { src, shades: answer.shades };
}

const scenes = sceneQueue(paintInWorker);

/** Waits until every scene on the page is painted, or for `wait`: what is not ready prints flat. */
export const scenesPainted = (wait: number): Promise<void> => scenes.all(wait);

const distanceOf = (el: Element): number => {
  const { top, bottom, width } = el.getBoundingClientRect();
  if (width === 0) return Infinity;
  return Math.max(0, top - window.innerHeight, -bottom);
};

/** The painting of a scene; it is asked for once the picture is within a screen of the window. */
export function useScene(ask: SceneAsk | null, ref: RefObject<Element | null>): SceneState {
  const key = ask === null ? null : sceneKeyOf(ask);
  const subscribe = useCallback(
    (listener: () => void) =>
      key === null ? () => undefined : scenes.listen(JSON.parse(key) as SceneAsk, listener),
    [key],
  );
  const state = useSyncExternalStore(
    subscribe,
    () => (ask === null ? WAITING : scenes.stateOf(ask)),
    () => WAITING,
  );
  useEffect(() => {
    const el = ref.current;
    if (key === null || el === null) return;
    const wanted = JSON.parse(key) as SceneAsk;
    const leave = scenes.show(wanted, () => distanceOf(el));
    const near = new IntersectionObserver(
      (found) => {
        if (!found.some((entry) => entry.isIntersecting)) return;
        near.disconnect();
        scenes.ask(wanted);
      },
      { rootMargin: "100% 0px" },
    );
    near.observe(el);
    return () => {
      near.disconnect();
      leave();
    };
  }, [key, ref]);
  return state;
}
