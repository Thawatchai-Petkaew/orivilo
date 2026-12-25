import { describe, expect, it } from "vitest";
import { guardLock, SCREENSHOT_LOCK, type Story } from "./screenshot-lock";

/** A one-at-a-time queue standing in for `navigator.locks`, which Node does not have here. */
function queue() {
  let tail: Promise<unknown> = Promise.resolve();
  return (_name: string, callback: (lock: null) => unknown) => {
    const turn = tail.then(() => callback(null));
    tail = turn.catch(() => {});
    return turn;
  };
}

const never = () => new Promise<void>(() => {});

function harness() {
  let story: Story = { name: "First" };
  const request = guardLock(queue(), () => story);
  return {
    ask: (callback: () => unknown) => request(SCREENSHOT_LOCK, callback),
    next: (name: string) => (story = { name }),
  };
}

describe("the screenshot lock guard (ORV-391)", () => {
  it("fails each later story at once, naming the story whose turn never ended", async () => {
    const { ask, next } = harness();
    void ask(never);
    await Promise.resolve();
    for (const name of ["Second", "Third"]) {
      next(name);
      await expect(ask(() => "shot")).rejects.toThrow('still held by the story "First"');
    }
  });

  it("queues a second request of the story that holds the turn", async () => {
    const { ask } = harness();
    let free = () => {};
    let held: Promise<unknown> = Promise.resolve();
    await new Promise<void>((granted) => {
      held = ask(() => {
        granted();
        return new Promise<void>((done) => (free = done));
      });
    });
    const queued = ask(() => "shot");
    queued.catch(() => {});
    free();
    await held;
    await expect(queued).resolves.toBe("shot");
  });

  it("lets a later story in after a turn that ended, by return or by throw", async () => {
    const { ask, next } = harness();
    await ask(() => "shot");
    next("Second");
    await expect(ask(() => Promise.reject(new Error("no box")))).rejects.toThrow("no box");
    next("Third");
    await expect(ask(() => "shot")).resolves.toBe("shot");
  });
});
