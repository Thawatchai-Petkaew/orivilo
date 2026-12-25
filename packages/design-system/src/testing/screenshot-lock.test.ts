import { describe, expect, it } from "vitest";
import { type Deadline, requestCredited } from "./screenshot-lock";

type Request = Parameters<typeof requestCredited>[0];

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** One FIFO lock that drops an aborted request, as `navigator.locks` does (Node 22 has none). */
function queue(): Request {
  let tail: Promise<unknown> = Promise.resolve();
  return (_name, { signal }, callback) => {
    const turn = tail;
    const run = new Promise((resolve, reject) => {
      signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      void turn.then(async () => {
        if (signal?.aborted) return;
        try {
          resolve(await callback(null));
        } catch (error) {
          reject(error);
        }
      });
    });
    tail = Promise.allSettled([turn, run]);
    return run;
  };
}

/** Takes the lock and holds it until the returned function is called. */
function heldTurn(request: Request) {
  let free = () => {};
  const released = request("held", {}, () => new Promise<void>((done) => (free = done)));
  return async () => {
    await sleep(0);
    free();
    await released;
  };
}

/** A story's deadline with `ms` of its own time left, and `up()`: what its timer waits for. */
function story(ms: number) {
  const deadline: Deadline = { endTime: performance.now() + ms, settle: () => undefined };
  const first = deadline.endTime;
  const up = async () => {
    await deadline.settle();
    return performance.now();
  };
  return { deadline, first, up };
}

describe("the screenshot lock with a held turn (ORV-391)", () => {
  it("gives the wait back to the story: its limit does not run while it is queued", async () => {
    const request = queue();
    const free = heldTurn(request);
    const { deadline, first, up } = story(50);
    const shot = requestCredited(request, deadline, () => "shot");
    let failed = false;
    // The deadline's timer fires at the first end, with the turn still held.
    await sleep(50);
    const ownTime = up().then((at) => {
      failed = true;
      return at;
    });
    await sleep(300);
    expect(failed, "the story failed while it was queued").toBe(false);
    await free();
    await expect(shot).resolves.toBe("shot");
    expect(deadline.endTime - first).toBeGreaterThanOrEqual(340);
    // And it still fails: at the moved end.
    expect(await ownTime).toBeGreaterThanOrEqual(deadline.endTime - 5);
  });

  it("still fails a story that hangs by itself, at its own end, holding the lock or not", async () => {
    const request = queue();
    const { deadline, first, up } = story(100);
    let free = () => {};
    const hung = requestCredited(
      request,
      deadline,
      () => new Promise<void>((done) => (free = done)),
    );
    const at = await up();
    expect(at).toBeGreaterThanOrEqual(first - 5);
    expect(at - first).toBeLessThan(1_000);
    expect(deadline.endTime - first, "time inside the lock was given back").toBeLessThan(50);
    free();
    await hung;
  });

  it("fails the wait for a lock that is never let go, and names the lock", async () => {
    const request = queue();
    const free = heldTurn(request);
    const { deadline } = story(50);
    await expect(requestCredited(request, deadline, () => "shot", 200)).rejects.toThrow(
      /Waited 0\.2 s in all for the screenshot lock and its holder never let it go/,
    );
    await free();
  });

  it("bounds the waits of one story together, not each by itself", async () => {
    const request = queue();
    const { deadline } = story(50);
    let free = heldTurn(request);
    const one = requestCredited(request, deadline, () => "one", 400);
    await sleep(300);
    await free();
    await expect(one).resolves.toBe("one");
    free = heldTurn(request);
    const began = performance.now();
    await expect(requestCredited(request, deadline, () => "two", 400)).rejects.toThrow(
      /screenshot lock/,
    );
    expect(performance.now() - began).toBeLessThan(300);
    await free();
  });

  it("keeps the error of the shot itself", async () => {
    const request = queue();
    const { deadline } = story(50);
    await expect(
      requestCredited(request, deadline, () => Promise.reject(new Error("no picture"))),
    ).rejects.toThrow("no picture");
  });
});
