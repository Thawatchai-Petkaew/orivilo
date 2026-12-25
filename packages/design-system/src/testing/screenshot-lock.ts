/**
 * The one lock of the pictures (`visual-asserts.ts`), and what waiting for it costs a story
 * (ORV-391). Vitest runs story files in parallel frames and one lock takes their pictures one at a
 * time, so on a busy machine a story's 60 s ran out while other files held the lock. Importing this
 * module makes every `navigator.locks.request(SCREENSHOT_LOCK, callback)` in a Vitest browser run
 * give the wait back to the running story. Its own time, the callback included, is judged as before,
 * and all its waits together have a bound of their own.
 *
 * Vitest 5.0.5 has no public way to extend a running test, so this moves the end of its private
 * task deadline (`runner._deadline`). The story `ScreenshotLockWait` goes red when an upgrade
 * changes that shape.
 */

export const SCREENSHOT_LOCK = "orivilo-screenshot";

/** All the waits of one story for the lock, together. Past it the lock is taken for stuck. */
export const LOCK_WAIT_LIMIT_MS = 180_000;

/** The parts of Vitest's task deadline this relies on: its end, and what its timer asks on firing. */
export interface Deadline {
  endTime: number;
  settle: () => unknown;
}

interface Waits {
  /** Requests of this story that are queued now; overlapping waits are given back once. */
  queued: number;
  since: number;
  total: number;
}

type Grant = (lock: Lock | null) => unknown;
type Request = (name: string, options: LockOptions, callback: Grant) => Promise<unknown>;

// Taken at load, so a story that fakes the timers does not stop these two.
const later = globalThis.setTimeout.bind(globalThis);
const cancel = globalThis.clearTimeout.bind(globalThis);
const now = () => performance.now();

const waitsOf = new WeakMap<Deadline, Waits>();

/** Resolves when the story's own time is up: not while it is queued, and not before its moved end. */
async function ownTimeUp(deadline: Deadline, waits: Waits) {
  while (waits.queued > 0 || now() < deadline.endTime) {
    await new Promise<void>((done) => later(done, Math.max(deadline.endTime - now(), 100)));
  }
}

function track(deadline: Deadline): Waits {
  const known = waitsOf.get(deadline);
  if (known) return known;
  const waits: Waits = { queued: 0, since: 0, total: 0 };
  waitsOf.set(deadline, waits);
  // The deadline's timer still fires at the first end; it asks `settle` and fails after its promise.
  const settle = deadline.settle.bind(deadline);
  deadline.settle = () => ownTimeUp(deadline, waits).then(settle);
  return waits;
}

/**
 * `request` for the screenshot lock: the time until the grant is added to `deadline`, and a request
 * that is not granted within what is left of `limit` rejects, naming the lock.
 */
export async function requestCredited(
  request: Request,
  deadline: Deadline | undefined,
  callback: Grant,
  limit = LOCK_WAIT_LIMIT_MS,
): Promise<unknown> {
  const waits = deadline && track(deadline);
  const abort = new AbortController();
  const bound = later(() => abort.abort(), Math.max(limit - (waits?.total ?? 0), 0));
  if (waits && waits.queued++ === 0) waits.since = now();
  let queued = true;
  const leave = () => {
    if (!queued) return;
    queued = false;
    cancel(bound);
    if (!deadline || !waits || --waits.queued > 0) return;
    const waited = now() - waits.since;
    waits.total += waited;
    deadline.endTime += waited;
  };
  try {
    return await request(SCREENSHOT_LOCK, { signal: abort.signal }, (lock) => {
      leave();
      return callback(lock);
    });
  } catch (error) {
    if (!queued || !abort.signal.aborted) throw error;
    throw new Error(
      `Waited ${limit / 1000} s in all for the screenshot lock and its holder never let it go. This is not the story's own time limit: another story holds the lock and hangs, or the machine is stuck.`,
      { cause: error },
    );
  } finally {
    leave();
  }
}

type BrowserState = { __vitest_browser_runner__?: { runner?: { _deadline?: Deadline } } };

/** The deadline of the running story, where Vitest's browser mode keeps it; none outside a run. */
export const storyDeadline = () =>
  (window as unknown as BrowserState).__vitest_browser_runner__?.runner?._deadline;

/** Sends the screenshot lock of a Vitest browser run through `requestCredited`. */
function install() {
  if (typeof window === "undefined" || !("locks" in navigator)) return;
  const run = window as unknown as BrowserState & { orivilo_lock_installed?: true };
  // No runner in the static Storybook: the lock is left as the browser gives it.
  if (!run.__vitest_browser_runner__ || run.orivilo_lock_installed) return;
  run.orivilo_lock_installed = true;
  const original = navigator.locks.request.bind(navigator.locks) as (
    ...args: unknown[]
  ) => Promise<unknown>;
  navigator.locks.request = ((...args: unknown[]) => {
    const [name, callback] = args;
    // Only the two-argument form, which is all the repo writes; anything else passes through.
    if (name !== SCREENSHOT_LOCK || args.length !== 2) return original(...args);
    return requestCredited(original as Request, storyDeadline(), callback as Grant);
  }) as LockManager["request"];
}

install();
