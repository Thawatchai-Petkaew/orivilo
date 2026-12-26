import { expect, waitFor } from "storybook/test";
import { inVitest } from "./visual-asserts";

const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));

/**
 * Takes the browser's real pointer out of the test page, and waits for the page to draw without it.
 * The pointer keeps its place on the screen while the window is resized back, so a play that
 * parked it at the middle of a 360 px window leaves it over whatever the next file draws there
 * (ORV-353: it kept a node of the chain board in `:hover`, and one edge word stayed hidden). Outside
 * the browser runner (the static Storybook) the pointer is the reader's own and stays.
 */
export async function parkPointer() {
  if (!inVitest) return;
  const { cdp } = await import("vitest/browser");
  await cdp().send("Input.dispatchMouseEvent", { type: "mouseMoved", x: -1, y: -1 });
  await waitFor(() => expect(document.querySelector(":hover")).toBeNull());
  await frame();
}

/**
 * Runs `check` in a browser window of `width` by `height`, and restores the window after, with the
 * pointer taken out of the page (`parkPointer`), so the window state the next file finds is the one
 * this file found (rule orv353-window-1). The resize holds the screenshot lock, which takes one
 * turn at a time inside one file, so a shot of this file never meets a window that is being moved. Outside the browser runner (the static
 * Storybook) the window is the reader's own and `check` runs as it is.
 */
export async function atWindow(width: number, height: number, check: () => Promise<void>) {
  if (!inVitest) return check();
  const { page } = await import("vitest/browser");
  const before = { width: window.innerWidth, height: window.innerHeight };
  const resized = async (w: number, h: number) => {
    await page.viewport(w, h);
    await waitFor(() => expect([window.innerWidth, window.innerHeight]).toEqual([w, h]));
    await frame();
    await frame();
  };
  await navigator.locks.request("orivilo-screenshot", async () => {
    await resized(width, height);
    try {
      await check();
    } finally {
      await resized(before.width, before.height);
      await parkPointer();
    }
  });
}

/**
 * Runs `check` with one CSS media feature emulated at `value` (`withMedia("prefers-reduced-transparency",
 * "reduce", check)`), through the browser's own emulation, so a `@media` block in the recipes
 * applies as it does for a person who set it. It asserts the feature reads as set before `check`
 * runs and puts the emulation back after, even when `check` throws. Outside the browser runner (the
 * static Storybook) the page keeps the reader's setting and `check` still runs.
 */
export async function withMedia(feature: string, value: string, check: () => Promise<void>) {
  if (!inVitest) return check();
  const { cdp } = await import("vitest/browser");
  const session = cdp();
  const emulate = (to: string) =>
    session.send("Emulation.setEmulatedMedia", { features: [{ name: feature, value: to }] });
  await emulate(value);
  try {
    expect(matchMedia(`(${feature}: ${value})`).matches, `${feature} reads ${value}`).toBe(true);
    await check();
  } finally {
    await emulate("");
  }
}
