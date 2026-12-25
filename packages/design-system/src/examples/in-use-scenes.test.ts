import { describe, expect, it } from "vitest";
import type { SceneAsk } from "./in-use-paint";
import { type ScenePainted, sceneKeyOf, sceneQueue } from "./in-use-scenes";

// ORV-371 design section 8: one scene at a time, the nearest first, each painted once.

const ask = (scene: SceneAsk["scene"], hex = "#5A7D61"): SceneAsk => ({
  src: `/${scene}.webp`,
  scene,
  hex,
  places: [],
});
const POSTER = ask("scene-poster");
const PANEL = ask("scene-panel");
const BADGE = ask("scene-badge");
const RESULT: ScenePainted = { src: "blob:a", shades: { posterFace: 7 } };

/** A painter that finishes when the test says so. */
function studio() {
  const begun: string[] = [];
  const open: Array<{ finish: () => void; fail: () => void }> = [];
  const queue = sceneQueue((wanted) => {
    begun.push(wanted.scene);
    return new Promise((resolve, reject) =>
      open.push({ finish: () => resolve(RESULT), fail: () => reject(new Error("no file")) }),
    );
  });
  const turn = () => new Promise((done) => setTimeout(done, 0));
  const end = async (how: "finish" | "fail" = "finish") => {
    open.shift()?.[how]();
    await turn();
  };
  const want = (wanted: SceneAsk, distance = 0) => {
    const leave = queue.show(wanted, () => distance);
    queue.ask(wanted);
    return leave;
  };
  return { queue, begun, end, want };
}

describe("the queue of scenes", () => {
  it("paints one at a time", async () => {
    const { begun, end, want } = studio();
    want(POSTER);
    want(PANEL);
    expect(begun).toEqual(["scene-poster"]);
    await end();
    expect(begun).toEqual(["scene-poster", "scene-panel"]);
  });

  it("paints the nearest to the screen first", async () => {
    const { begun, end, want } = studio();
    want(POSTER);
    want(PANEL, 900);
    want(BADGE, 20);
    await end();
    await end();
    expect(begun).toEqual(["scene-poster", "scene-badge", "scene-panel"]);
  });

  it("counts a scene shown twice from its nearest picture", async () => {
    const { queue, begun, end, want } = studio();
    want(POSTER);
    want(PANEL, 500);
    want(BADGE, 900);
    queue.show(BADGE, () => 0);
    await end();
    expect(begun.at(-1)).toBe("scene-badge");
  });

  it("paints a scene once for one colour, and again for another", async () => {
    const { queue, begun, end, want } = studio();
    want(POSTER);
    await end();
    want({ ...POSTER });
    expect(begun).toHaveLength(1);
    expect(queue.stateOf({ ...POSTER })).toEqual({ is: "painted", ...RESULT });
    want(ask("scene-poster", "#1C2B4B"));
    expect(begun).toHaveLength(2);
    expect(sceneKeyOf(POSTER)).not.toBe(sceneKeyOf(ask("scene-poster", "#1C2B4B")));
  });

  it("tells who listens, and only until they leave", async () => {
    const { queue, end, want } = studio();
    let told = 0;
    let gone = 0;
    queue.listen(POSTER, () => (told += 1));
    queue.listen(POSTER, () => (gone += 1))();
    expect(queue.stateOf(POSTER)).toEqual({ is: "waiting" });
    want(POSTER);
    await end();
    expect([told, gone]).toEqual([1, 0]);
  });

  it("leaves a scene that cannot be painted flat, and goes on with the next", async () => {
    const { queue, begun, end, want } = studio();
    want(POSTER);
    want(PANEL);
    await end("fail");
    expect(queue.stateOf(POSTER)).toEqual({ is: "failed" });
    expect(begun).toEqual(["scene-poster", "scene-panel"]);
    queue.ask(POSTER);
    await end();
    expect(begun).toHaveLength(2);
  });

  it("leaves a scene that is far from the screen until it is asked for", async () => {
    const { queue, begun, end, want } = studio();
    queue.show(PANEL, () => 5000);
    want(POSTER);
    await end();
    expect(begun).toEqual(["scene-poster"]);
    queue.ask(PANEL);
    expect(begun).toEqual(["scene-poster", "scene-panel"]);
  });

  it("skips a scene whose picture left the page before its turn", async () => {
    const { begun, end, want } = studio();
    want(POSTER);
    want(PANEL)();
    want(BADGE);
    await end();
    await end();
    expect(begun).toEqual(["scene-poster", "scene-badge"]);
  });

  it("paints for paper every scene that stands on the page, asked for or not", async () => {
    const { queue, begun, end } = studio();
    queue.show(POSTER, () => 0);
    queue.show(PANEL, () => 5000);
    queue.show(BADGE, () => 0)();
    expect(begun).toEqual([]);
    let over = false;
    const all = queue.all(60_000).then(() => (over = true));
    await end();
    expect(over).toBe(false);
    await end();
    await all;
    expect(begun).toEqual(["scene-poster", "scene-panel"]);
  });

  it("does not hold paper longer than the wait", async () => {
    const { queue } = studio();
    queue.show(POSTER, () => 0);
    await queue.all(10);
    expect(queue.stateOf(POSTER)).toEqual({ is: "waiting" });
  });
});
