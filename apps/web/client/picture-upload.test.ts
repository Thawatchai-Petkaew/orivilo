import { describe, expect, it, vi } from "vitest";
import { pictureUploads, type PictureChange, type PictureUpload } from "./picture-upload";

// ORV-383 tech notes section 7: what the page does with a file a person chose, until the server holds
// it. Every answer of the server is made here, and no test waits on a clock.

const PROJECT = "22222222-2222-4222-8222-222222222222";
const STORED = { width: 2048, height: 1365, bytes: 341_000 };

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
const stored = () => json(200, STORED);
/** An error body as the server writes it (ORV-144). */
const refusal = (status: number, retryable = false, headers: Record<string, string> = {}) =>
  json(status, { error: { code: "X", message: "m", requestId: "r", retryable } }, headers);

const file = (name = "cat.png") => new File([`the bytes of ${name}`], name, { type: "image/png" });

/** A board with a fake server: each request waits until the test answers it. */
function board() {
  const requests: { url: string; init: RequestInit; answer: (with_: Response | Error) => void }[] =
    [];
  const saved: PictureChange[] = [];
  const shown: (readonly PictureUpload[])[] = [];
  let made = 0;
  const uploads = pictureUploads({
    projectId: PROJECT,
    changed: (list) => shown.push(list),
    save: (change) => saved.push(change),
    newId: () => `id-${(made += 1)}`,
    fetch: (input, init = {}) =>
      new Promise((resolve, reject) => {
        const answer = (with_: Response | Error) =>
          with_ instanceof Error ? reject(with_) : resolve(with_);
        requests.push({ url: String(input), init, answer });
      }),
    sleep: () => Promise.resolve(),
    random: () => 0.5,
  });
  /** Answers the newest request and waits until the page has taken the answer in. */
  const answer = async (...answers: (Response | Error)[]) => {
    for (const next of answers) {
      const before = shown.length + requests.length;
      requests.at(-1)?.answer(next);
      await vi.waitFor(() => expect(shown.length + requests.length).toBeGreaterThan(before), {
        interval: 1,
      });
    }
  };
  const states = () => uploads.list().map(({ id, state }) => `${id} ${state}`);
  return { uploads, requests, saved, shown, answer, states };
}

const HERE = { x: 40, y: -80 };
const THERE = { x: 264, y: 120 };
const AWAY = { x: -400, y: 0 };

describe("a chosen file", () => {
  it("stands on the board at once, with its name, and is sent", () => {
    const { uploads, requests, shown } = board();
    expect(uploads.add(file(), HERE)).toBe("id-1");
    const wanted = [{ id: "id-1", name: "cat.png", at: HERE, state: "sending" }];
    expect(uploads.list()).toEqual(wanted);
    expect(shown.at(-1)).toBe(uploads.list());
    expect(requests).toHaveLength(1);
  });

  it("goes to the one address of its project and its id, with its place, as raw bytes", async () => {
    const { uploads, requests } = board();
    const chosen = file();
    uploads.add(chosen, HERE);
    const [request] = requests;
    expect(request?.url).toBe(`/api/board-pictures/${PROJECT}/id-1?x=40&y=-80`);
    expect(request?.init.method).toBe("PUT");
    expect(request?.init.body).toBe(chosen);
    expect(new Headers(request?.init.headers).get("idempotency-key")).toBe("id-1");
  });

  it("never sends its own name", async () => {
    const { uploads, requests } = board();
    uploads.add(file("my-secret-name.png"), HERE);
    const { url, init } = requests[0] ?? { url: "", init: {} };
    const request = new Request(new URL(url, "https://app.example.test"), init);
    const sent = [request.url, ...[...request.headers].flat()].join("\n");
    expect(sent).toContain("id-1");
    expect(sent).not.toContain("my-secret-name");
    expect(await request.text()).toBe("the bytes of my-secret-name.png");
  });

  it("is stored with the size the server made of it, and then no save is needed", async () => {
    const { uploads, answer, saved } = board();
    uploads.add(file(), HERE);
    await answer(stored());
    expect(uploads.list()).toEqual([
      { id: "id-1", name: "cat.png", at: HERE, state: "stored", ...STORED },
    ]);
    expect(saved).toEqual([]);
  });

  it("makes a UUID v4 for itself when the page gives no other way", () => {
    const uploads = pictureUploads({
      projectId: PROJECT,
      changed: () => undefined,
      save: () => undefined,
      fetch: () => new Promise(() => undefined),
    });
    expect(uploads.add(file(), HERE)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});

describe("several files", () => {
  it("are sent one at a time, in the order they were chosen", async () => {
    const { uploads, requests, answer, states } = board();
    for (const name of ["a.png", "b.png", "c.png"]) uploads.add(file(name), HERE);
    expect(states()).toEqual(["id-1 sending", "id-2 waiting", "id-3 waiting"]);
    expect(requests).toHaveLength(1);
    await answer(stored());
    expect(states()).toEqual(["id-1 stored", "id-2 sending", "id-3 waiting"]);
    expect(requests).toHaveLength(2);
    await answer(stored(), stored());
    expect(states()).toEqual(["id-1 stored", "id-2 stored", "id-3 stored"]);
    expect(requests.map(({ url }) => url.split("/").at(-1)?.split("?")[0])).toEqual([
      "id-1",
      "id-2",
      "id-3",
    ]);
  });

  it("go on after one that failed, and start again after the last was done", async () => {
    const { uploads, answer, states, requests } = board();
    uploads.add(file("a.png"), HERE);
    uploads.add(file("b.png"), HERE);
    await answer(refusal(422), stored());
    expect(states()).toEqual(["id-1 failed", "id-2 stored"]);
    uploads.add(file("c.png"), HERE);
    expect(requests).toHaveLength(3);
    await answer(stored());
    expect(states()).toEqual(["id-1 failed", "id-2 stored", "id-3 stored"]);
  });

  it("are the same list for as long as nothing changes", async () => {
    const { uploads, answer, shown } = board();
    const none = uploads.list();
    expect(uploads.list()).toBe(none);
    uploads.add(file(), HERE);
    const one = uploads.list();
    expect(one).not.toBe(none);
    expect(uploads.list()).toBe(one);
    await answer(stored());
    expect(uploads.list()).not.toBe(one);
    expect(one).toEqual([{ id: "id-1", name: "cat.png", at: HERE, state: "sending" }]);
    expect(shown.at(-1)).toBe(uploads.list());
  });
});

describe("an answer that is not a stored picture", () => {
  const failing: [string, Response[] | Error[], object][] = [
    ["signed out", [refusal(401)], { reason: "signed-out" }],
    ["not on the approved list", [refusal(403)], { reason: "forbidden" }],
    ["a full board", [refusal(409)], { reason: "full" }],
    ["too large", [refusal(413)], { reason: "too-large" }],
    ["not a picture by its content", [refusal(422)], { reason: "unreadable" }],
    [
      "over the limit for an hour",
      [refusal(429, true, { "retry-after": "3600" })],
      { reason: "rate-limited", retryAfter: 3600 },
    ],
    [
      "over the limit, four times, with no wait",
      [429, 429, 429, 429].map((status) => refusal(status, true)),
      { reason: "rate-limited" },
    ],
    [
      "over the limit with a wait that is no number",
      [429, 429, 429, 429].map((status) => refusal(status, true, { "retry-after": "soon" })),
      { reason: "rate-limited" },
    ],
    ["a fault of the server", [refusal(500)], { reason: "failed" }],
    [
      "the store fails four times",
      [503, 502, 504, 503].map((status) => refusal(status, true)),
      { reason: "failed" },
    ],
    [
      "no answer four times",
      [1, 2, 3, 4].map(() => new TypeError("fetch failed")),
      { reason: "network" },
    ],
    ["a page of somebody else", [new Response("<html>", { status: 200 })], { reason: "failed" }],
    ["no size", [json(200, { width: 10, height: 10 })], { reason: "failed" }],
    ["a size of nothing", [json(200, { ...STORED, width: 0 })], { reason: "failed" }],
    ["half a pixel", [json(200, { ...STORED, height: 1.5 })], { reason: "failed" }],
    ["no content", [new Response(null, { status: 204 })], { reason: "failed" }],
  ];
  it.each(failing)("%s: the file stays, with the reason", async (_name, answers, failure) => {
    const { uploads, answer, requests, saved } = board();
    uploads.add(file(), HERE);
    await answer(...answers);
    expect(uploads.list()).toEqual([
      { id: "id-1", name: "cat.png", at: HERE, state: "failed", ...failure },
    ]);
    expect(requests).toHaveLength(answers.length);
    expect(saved).toEqual([]);
  });

  it("is tried again by itself under the same id when the store was away for a moment", async () => {
    const { uploads, answer, requests, states } = board();
    uploads.add(file(), HERE);
    await answer(refusal(503, true), new TypeError("fetch failed"), stored());
    expect(states()).toEqual(["id-1 stored"]);
    const [first, ...more] = requests.map(({ url, init }) => [url, init.headers, init.body]);
    expect(more).toEqual([first, first]);
  });
});

describe("try again", () => {
  it("sends the same file under the same id", async () => {
    const { uploads, answer, requests, states } = board();
    uploads.add(file(), HERE);
    await answer(refusal(409));
    expect(uploads.tryAgain("id-1")).toBe(true);
    expect(states()).toEqual(["id-1 sending"]);
    expect(requests[1]?.url).toBe(requests[0]?.url);
    expect(requests[1]?.init.body).toBe(requests[0]?.init.body);
    await answer(stored());
    expect(states()).toEqual(["id-1 stored"]);
  });

  it("waits its turn while another file is sent", async () => {
    const { uploads, answer, requests, states } = board();
    uploads.add(file("a.png"), HERE);
    uploads.add(file("b.png"), HERE);
    await answer(refusal(409));
    uploads.tryAgain("id-1");
    expect(states()).toEqual(["id-1 waiting", "id-2 sending"]);
    expect(requests).toHaveLength(2);
    await answer(stored(), stored());
    expect(states()).toEqual(["id-1 stored", "id-2 stored"]);
  });

  it("does nothing to a file that did not fail", async () => {
    const { uploads, answer, requests, states } = board();
    uploads.add(file("a.png"), HERE);
    uploads.add(file("b.png"), HERE);
    for (const id of ["id-1", "id-2"]) expect(uploads.tryAgain(id)).toBe(true);
    expect(states()).toEqual(["id-1 sending", "id-2 waiting"]);
    await answer(stored(), stored());
    expect(uploads.tryAgain("id-1")).toBe(true);
    expect(states()).toEqual(["id-1 stored", "id-2 stored"]);
    expect(requests).toHaveLength(2);
  });
});

describe("a 404: the server has let go of the id", () => {
  it("sends the file once more under a new id, and the page finds it by both", async () => {
    const { uploads, answer, requests, saved, states } = board();
    uploads.add(file(), HERE);
    await answer(refusal(404));
    expect(states()).toEqual(["id-2 sending"]);
    expect(requests[1]?.url).toBe(`/api/board-pictures/${PROJECT}/id-2?x=40&y=-80`);
    expect(new Headers(requests[1]?.init.headers).get("idempotency-key")).toBe("id-2");
    await answer(stored());
    expect(states()).toEqual(["id-2 stored"]);
    expect(uploads.takeAway("id-1")).toBe(true);
    expect(saved).toEqual([{ do: "remove", id: "id-2" }]);
  });

  it("fails after a second one, and one press gives it one more new id", async () => {
    const { uploads, answer, states, requests } = board();
    uploads.add(file(), HERE);
    await answer(refusal(404), refusal(404));
    expect(uploads.list()).toMatchObject([{ id: "id-2", state: "failed", reason: "not-found" }]);
    uploads.tryAgain("id-2");
    await answer(refusal(404));
    expect(states()).toEqual(["id-3 sending"]);
    await answer(refusal(404));
    expect(states()).toEqual(["id-3 failed"]);
    expect(requests).toHaveLength(4);
  });

  it("forgets what was true of the old id: a move before it needs no save", async () => {
    const { uploads, answer, requests, saved } = board();
    uploads.add(file(), HERE);
    uploads.move("id-1", THERE);
    await answer(refusal(404));
    expect(requests[1]?.url).toContain("/id-2?x=264&y=120");
    await answer(stored());
    expect(saved).toEqual([]);
  });

  it("sends nothing more when the file was taken away meanwhile, until it is put back", async () => {
    const { uploads, answer, requests, saved, states } = board();
    uploads.add(file(), HERE);
    uploads.takeAway("id-1");
    await answer(refusal(404));
    // The new id was never sent, so another press has nothing to remove either.
    uploads.takeAway("id-1");
    expect(requests).toHaveLength(1);
    expect(saved).toEqual([]);
    uploads.putBack("id-1");
    expect(states()).toEqual(["id-2 sending"]);
  });
});

describe("a move", () => {
  it("of a file that waits is where it is sent", async () => {
    const { uploads, answer, requests, saved } = board();
    uploads.add(file("a.png"), HERE);
    uploads.add(file("b.png"), HERE);
    expect(uploads.move("id-2", THERE)).toBe(true);
    expect(uploads.list()[1]?.at).toEqual(THERE);
    await answer(stored());
    expect(requests[1]?.url).toContain("/id-2?x=264&y=120");
    await answer(stored());
    expect(saved).toEqual([]);
  });

  it("of a file on its way is saved once it is stored, and only the last one", async () => {
    const { uploads, answer, saved } = board();
    uploads.add(file(), HERE);
    uploads.move("id-1", AWAY);
    uploads.move("id-1", THERE);
    expect(uploads.list()[0]).toMatchObject({ at: THERE, state: "sending" });
    expect(saved).toEqual([]);
    await answer(stored());
    expect(saved).toEqual([{ do: "set", id: "id-1", at: THERE }]);
    expect(uploads.list()[0]).toMatchObject({ at: THERE, state: "stored" });
  });

  it("of a stored one is saved at once", async () => {
    const { uploads, answer, saved } = board();
    uploads.add(file(), HERE);
    await answer(stored());
    uploads.move("id-1", THERE);
    uploads.move("id-1", AWAY);
    expect(saved).toEqual([
      { do: "set", id: "id-1", at: THERE },
      { do: "set", id: "id-1", at: AWAY },
    ]);
  });

  // The first answer may be the one that got lost: then the server holds the first place.
  it("of a failed one goes with the next try and is saved after it as well", async () => {
    const { uploads, answer, requests, saved } = board();
    uploads.add(file(), HERE);
    await answer(refusal(500));
    uploads.move("id-1", THERE);
    expect(saved).toEqual([]);
    uploads.tryAgain("id-1");
    expect(requests[1]?.url).toContain("?x=264&y=120");
    await answer(stored());
    expect(saved).toEqual([{ do: "set", id: "id-1", at: THERE }]);
  });
});

describe("taking a file away", () => {
  it("while it waits: it is never sent and there is nothing to save", async () => {
    const { uploads, answer, requests, saved, states } = board();
    uploads.add(file("a.png"), HERE);
    uploads.add(file("b.png"), HERE);
    expect(uploads.takeAway("id-2")).toBe(true);
    expect(states()).toEqual(["id-1 sending"]);
    await answer(stored());
    expect(requests).toHaveLength(1);
    expect(saved).toEqual([]);
  });

  it.each([
    ["stored it", stored()],
    ["refused it", refusal(500)],
  ])(
    "while it is sent: the request runs on, and `remove` follows when the server %s",
    async (_name, end) => {
      const { uploads, answer, requests, saved, states } = board();
      uploads.add(file(), HERE);
      uploads.takeAway("id-1");
      expect(states()).toEqual([]);
      expect(requests[0]?.init.signal ?? null).toBeNull();
      expect(saved).toEqual([]);
      await answer(end);
      expect(states()).toEqual([]);
      expect(saved).toEqual([{ do: "remove", id: "id-1" }]);
    },
  );

  it.each([
    ["failed", refusal(500)],
    ["stored", stored()],
  ])("when it is %s: `remove` goes at once, and only one", async (_state, end) => {
    const { uploads, answer, saved, states } = board();
    uploads.add(file(), HERE);
    await answer(end);
    uploads.takeAway("id-1");
    uploads.takeAway("id-1");
    expect(states()).toEqual([]);
    expect(saved).toEqual([{ do: "remove", id: "id-1" }]);
  });

  it("while it waits to be tried again: `remove` goes at once and it is not sent", async () => {
    const { uploads, answer, requests, saved } = board();
    uploads.add(file("a.png"), HERE);
    uploads.add(file("b.png"), HERE);
    await answer(refusal(500));
    uploads.tryAgain("id-1");
    uploads.takeAway("id-1");
    expect(saved).toEqual([{ do: "remove", id: "id-1" }]);
    await answer(stored());
    expect(requests).toHaveLength(2);
  });

  it("makes a move before it needless", async () => {
    const { uploads, answer, saved } = board();
    uploads.add(file(), HERE);
    uploads.move("id-1", THERE);
    uploads.takeAway("id-1");
    await answer(stored());
    expect(saved).toEqual([{ do: "remove", id: "id-1" }]);
  });
});

describe("putting a file back (undo and redo)", () => {
  it("one that was never sent is sent now, at its old place in the row", async () => {
    const { uploads, answer, saved, states } = board();
    uploads.add(file("a.png"), HERE);
    uploads.add(file("b.png"), HERE);
    uploads.add(file("c.png"), HERE);
    uploads.takeAway("id-2");
    await answer(stored(), stored());
    expect(uploads.putBack("id-2")).toBe(true);
    expect(states()).toEqual(["id-1 stored", "id-2 sending", "id-3 stored"]);
    await answer(stored());
    expect(states()).toEqual(["id-1 stored", "id-2 stored", "id-3 stored"]);
    expect(saved).toEqual([]);
  });

  it("one on its way goes on as if nothing had been", async () => {
    const { uploads, answer, requests, saved, states } = board();
    uploads.add(file(), HERE);
    uploads.takeAway("id-1");
    uploads.putBack("id-1");
    expect(states()).toEqual(["id-1 sending"]);
    await answer(stored());
    expect(states()).toEqual(["id-1 stored"]);
    expect(requests).toHaveLength(1);
    expect(saved).toEqual([]);
  });

  it("a stored one is restored at the place the page has for it, and only once", async () => {
    const { uploads, answer, saved } = board();
    uploads.add(file(), HERE);
    await answer(stored());
    uploads.takeAway("id-1");
    uploads.move("id-1", THERE);
    uploads.putBack("id-1");
    uploads.putBack("id-1");
    expect(saved).toEqual([
      { do: "remove", id: "id-1" },
      { do: "restore", id: "id-1", at: THERE, picture: true },
    ]);
  });

  // The failed try may have reached the server, which has taken the picture off since.
  it("a failed one can be tried again, and is then restored as well", async () => {
    const { uploads, answer, saved, states } = board();
    uploads.add(file(), HERE);
    await answer(refusal(500));
    uploads.takeAway("id-1");
    uploads.putBack("id-1");
    expect(states()).toEqual(["id-1 failed"]);
    uploads.tryAgain("id-1");
    await answer(stored());
    expect(saved).toEqual([
      { do: "remove", id: "id-1" },
      { do: "restore", id: "id-1", at: HERE, picture: true },
    ]);
  });
});

describe("an id that is no file of this page", () => {
  it("is left to the board: every press answers false and nothing happens", async () => {
    const { uploads, answer, saved, shown } = board();
    uploads.add(file(), HERE);
    await answer(stored());
    const before = shown.length;
    expect([
      uploads.move("id-9", THERE),
      uploads.takeAway("id-9"),
      uploads.putBack("id-9"),
      uploads.tryAgain("id-9"),
    ]).toEqual([false, false, false, false]);
    expect(shown).toHaveLength(before);
    expect(saved).toEqual([]);
  });
});
