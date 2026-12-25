/**
 * The lock of the pictures (`visual-asserts.ts` and the plays that take it). Vitest opens each story
 * file in a browser context of its own and the lock is not shared between them, so it takes one
 * picture at a time inside one file (ORV-391).
 *
 * A turn that never ends would cost every later story of its file its whole time limit. The story
 * that took the turn fails at its own limit; importing this module makes each later story that asks
 * for the lock fail at once, naming that story. Only in a Vitest browser run, and only for the
 * two-argument `navigator.locks.request(name, callback)`, the form the repo writes.
 */

export const SCREENSHOT_LOCK = "orivilo-screenshot";

/** A running story: one object for one story, and its name. */
export interface Story {
  name: string;
}

type Grant = (lock: Lock | null) => unknown;
type Request = (name: string, callback: Grant) => Promise<unknown>;

/**
 * `request` for the screenshot lock: it rejects at once when the turn is still held by a story other
 * than the one asking. Stories of a file run one after another, so such a holder has already ended.
 */
export function guardLock(request: Request, current: () => Story | undefined): Request {
  let holder: Story | undefined;
  return async (name, callback) => {
    const asking = current();
    if (holder && holder !== asking) {
      throw new Error(
        `The screenshot lock is still held by the story "${holder.name}", which has ended. A picture or a wait inside its turn never finished.`,
      );
    }
    return request(name, async (lock) => {
      holder = asking;
      try {
        return await callback(lock);
      } finally {
        holder = undefined;
      }
    });
  };
}

type VitestState = {
  __vitest_worker__?: { current?: Story };
  orivilo_lock_guarded?: true;
};

/** The running story, where Vitest keeps it (private to Vitest; `ScreenshotLockHeld` watches it). */
export const currentStory = () => (window as unknown as VitestState).__vitest_worker__?.current;

function install() {
  if (typeof window === "undefined" || !("locks" in navigator)) return;
  const run = window as unknown as VitestState;
  // No worker in the static Storybook: the lock is left as the browser gives it.
  if (!run.__vitest_worker__ || run.orivilo_lock_guarded) return;
  run.orivilo_lock_guarded = true;
  const original = navigator.locks.request.bind(navigator.locks) as (
    ...args: unknown[]
  ) => Promise<unknown>;
  const guarded = guardLock(original as Request, currentStory);
  navigator.locks.request = ((...args: unknown[]) => {
    const [name, callback] = args;
    if (name !== SCREENSHOT_LOCK || args.length !== 2) return original(...args);
    return guarded(SCREENSHOT_LOCK, callback as Grant);
  }) as LockManager["request"];
}

install();
