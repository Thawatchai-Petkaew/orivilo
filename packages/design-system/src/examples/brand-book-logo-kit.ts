"use client";

import { cutLogo, LOGO_BOUNDS, type LogoKit } from "@orivilo/intent-engine";
import { useCallback, useSyncExternalStore } from "react";

/**
 * The pieces of a logo picture (ORV-361 tech notes, "The pieces of the logo on a page"): the browser
 * cuts each picture once. The picture is read through its own address, drawn on a canvas, scaled down
 * to `LOGO_BOUNDS.longSidePx` when it is larger, and handed to `cutLogo`. The answer is kept for the
 * life of the page by `src`, so every page, card and viewer shares one reading. Nothing is stored.
 */
export type LogoRead =
  | { state: "loading" }
  | { state: "ready"; kit: LogoKit }
  /** Longer than `LOGO_WAIT_MS`: the form of a cut that found nothing. */
  | { state: "slow" }
  | { state: "failed" };

export const LOGO_WAIT_MS = 4000;

const LOADING: LogoRead = { state: "loading" };
type Entry = { read: LogoRead; done: Promise<void>; listeners: Set<() => void> };
const entries = new Map<string, Entry>();

async function kitOf(src: string): Promise<LogoKit> {
  const image = new Image();
  image.src = src;
  await image.decode();
  const scale = Math.min(
    1,
    LOGO_BOUNDS.longSidePx / Math.max(image.naturalWidth, image.naturalHeight),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) throw new Error("no canvas");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  return cutLogo(data, canvas.width, canvas.height);
}

function entryOf(src: string): Entry {
  const held = entries.get(src);
  if (held !== undefined) return held;
  const entry: Entry = { read: LOADING, done: Promise.resolve(), listeners: new Set() };
  entries.set(src, entry);
  const settle = (read: LogoRead) => {
    entry.read = read;
    for (const listener of entry.listeners) listener();
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<void>((done) => {
    timer = setTimeout(() => {
      settle({ state: "slow" });
      done();
    }, LOGO_WAIT_MS);
  });
  const cut = kitOf(src)
    .then((kit) => settle({ state: "ready", kit }))
    // A picture a person may not read any more is a 404: it reads as not there, and no error of the
    // route reaches the page.
    .catch(() => settle({ state: "failed" }))
    .finally(() => clearTimeout(timer));
  entry.done = Promise.race([cut, slow]);
  return entry;
}

/** The reading of one picture; a kit handed in wins, so stories and tests need no canvas. */
export function useLogoKit(src: string | undefined, handed?: LogoKit): LogoRead {
  const read = src !== undefined && handed === undefined;
  const subscribe = useCallback(
    (listener: () => void) => {
      if (!read) return () => undefined;
      const { listeners } = entryOf(src);
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    [read, src],
  );
  const held = useSyncExternalStore(
    subscribe,
    () => (read ? entryOf(src).read : LOADING),
    () => LOADING,
  );
  if (handed !== undefined) return { state: "ready", kit: handed };
  return src === undefined ? { state: "failed" } : held;
}

/** Waits until every reading has ended, or for `wait`: else a page prints with an empty place. */
export async function logosRead(sources: readonly string[], wait: number): Promise<void> {
  await Promise.race([
    Promise.all(sources.map((src) => entryOf(src).done)),
    new Promise((done) => setTimeout(done, wait)),
  ]);
}
