"use client";

import { type BookCut, cutLogo, LOGO_BOUNDS, type LogoKit } from "@orivilo/intent-engine";
import { useCallback, useSyncExternalStore } from "react";

/**
 * The pieces of a logo picture (ORV-361 tech notes, "The pieces of the logo on a page"): the browser
 * cuts each picture once. The picture is read through its own address, drawn on a canvas, scaled down
 * to `LOGO_BOUNDS.longSidePx` when it is larger, and handed to `cutLogo` with what the board knows of
 * the picture (`BookPages.cuts`). The answer is kept for the life of the page by `src` and by that, so
 * every page, card and viewer shares one reading. Nothing is stored.
 */
export type LogoRead =
  | { state: "loading" }
  | { state: "ready"; kit: LogoKit }
  /** Cut for longer than `LOGO_WAIT_MS`: the form of a cut that found nothing. */
  | { state: "slow" }
  | { state: "failed" };

export const LOGO_WAIT_MS = 4000;

const LOADING: LogoRead = { state: "loading" };
type Entry = { read: LogoRead; done: Promise<void>; listeners: Set<() => void> };
const entries = new Map<string, Entry>();

async function arrivedOf(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

async function kitOf(image: HTMLImageElement, about: BookCut | undefined): Promise<LogoKit> {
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
  return cutLogo(data, canvas.width, canvas.height, about);
}

/** The cut of a picture that has arrived; the wait is counted from its arrival, never before. */
async function cutInTime(image: HTMLImageElement, about: BookCut | undefined): Promise<LogoRead> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<LogoRead>((done) => {
    timer = setTimeout(() => done({ state: "slow" }), LOGO_WAIT_MS);
  });
  const cut = kitOf(image, about).then((kit): LogoRead => ({ state: "ready", kit }));
  try {
    return await Promise.race([cut, slow]);
  } finally {
    clearTimeout(timer);
  }
}

function entryOf(src: string, about: BookCut | undefined): Entry {
  const key = JSON.stringify([src, about?.nameAlone, about?.name]);
  const held = entries.get(key);
  if (held !== undefined) return held;
  const entry: Entry = { read: LOADING, done: Promise.resolve(), listeners: new Set() };
  entries.set(key, entry);
  // Settled once: a form a page has taken stays until the book is opened again.
  const settle = (read: LogoRead) => {
    entry.read = read;
    for (const listener of entry.listeners) listener();
  };
  entry.done = arrivedOf(src)
    .then((image) => cutInTime(image, about))
    // A picture a person may not read any more is a 404: it reads as not there, and no error of the
    // route reaches the page.
    .catch((): LogoRead => ({ state: "failed" }))
    .then(settle);
  return entry;
}

/** The reading of one picture; a kit handed in wins, so stories and tests need no canvas. */
export function useLogoKit(src: string | undefined, handed?: LogoKit, about?: BookCut): LogoRead {
  const read = src !== undefined && handed === undefined;
  const subscribe = useCallback(
    (listener: () => void) => {
      if (!read) return () => undefined;
      const { listeners } = entryOf(src, about);
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    [read, src, about],
  );
  const held = useSyncExternalStore(
    subscribe,
    () => (read ? entryOf(src, about).read : LOADING),
    () => LOADING,
  );
  if (handed !== undefined) return { state: "ready", kit: handed };
  return src === undefined ? { state: "failed" } : held;
}

/** Waits until every reading has ended, or for `wait`: else a page prints with an empty place. */
export async function logosRead(
  pictures: ReadonlyArray<{ src: string; about: BookCut | undefined }>,
  wait: number,
): Promise<void> {
  await Promise.race([
    Promise.all(pictures.map(({ src, about }) => entryOf(src, about).done)),
    new Promise((done) => setTimeout(done, wait)),
  ]);
}
