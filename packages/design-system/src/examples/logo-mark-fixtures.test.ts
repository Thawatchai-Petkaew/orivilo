import { logoFrameOf } from "@orivilo/intent-engine";
import { describe, expect, it } from "vitest";
import {
  fixtureImage,
  logoView,
  pickedAfterColourView,
  pickedOlderRoundView,
  pickedView,
  readyFrameOf,
  roundView,
  sourcesOf,
} from "./logo-mark-fixtures";

/**
 * The fixtures of the logo mark stories are the projects of ORV-339 row 1, so a story shows what the
 * screen gets from a saved project: the frames of (a), (b), (c), (d) and (f), and the states of
 * `logo-node-1` on each view.
 */
const node = (view: ReturnType<typeof logoView>) => {
  const found = view.foundation.find((n) => n.id === "logo-mark");
  if (found === undefined || found.id !== "logo-mark") throw new Error("no logo mark node");
  return found;
};

describe.each(["th", "en"] as const)("the logo mark fixtures in %s", (locale) => {
  it("builds the frames of row 1: (a) ready, (b) one colour, (c) skipped idea, (d) and (f) waiting", () => {
    const a = readyFrameOf(locale, "ready");
    expect(a).toMatchObject({ logoType: "wordmark", name: "ORIVILO", madeWithout: [] });
    expect(a.signature).not.toBeNull();
    expect(a.provisionalOn).toEqual([]);
    expect(readyFrameOf(locale, "one-colour")).toMatchObject({
      signature: null,
      madeWithout: ["color"],
    });
    expect(readyFrameOf(locale, "skipped")).toMatchObject({
      coreIdea: { skipped: true },
      provisionalOn: ["core-idea"],
    });
    expect(logoFrameOf(logoView(locale, "waiting-type"))).toEqual({
      status: "waiting",
      waitingFor: ["logo-type"],
    });
    expect(logoFrameOf(logoView(locale, "waiting-idea"))).toEqual({
      status: "waiting",
      waitingFor: ["core-idea"],
    });
  });

  it("reads the states of the node on each view", () => {
    expect(node(logoView(locale, "waiting-type")).state).toBe("waiting");
    expect(node(logoView(locale, "ready")).state).toBe("empty");
    expect(node(roundView(locale, "ready")).state).toBe("awaitingChoice");
    expect(node(pickedView(locale, "ready")).state).toBe("picked");
    expect(node(pickedAfterColourView(locale)).pick?.frame.madeWithout).toEqual(["color"]);
    const older = node(pickedOlderRoundView(locale));
    expect(older.pick?.roundId).toBe("round-1");
    expect(older.round?.id).toBe("round-2");
  });

  it("gives every draft shown an image and no draft a path the view builds", () => {
    const sources = sourcesOf(pickedOlderRoundView(locale));
    expect(Object.keys(sources).sort()).toEqual([
      "round-1-draft-1",
      "round-2-draft-0",
      "round-2-draft-1",
      "round-2-draft-2",
      "round-2-draft-3",
    ]);
    for (const src of Object.values(sources))
      expect(src.startsWith("data:image/svg+xml")).toBe(true);
  });
});

describe("the fixture images", () => {
  it("are a white, a black, a white and a near-black ground, each marked as a fixture", () => {
    const grounds = [0, 1, 2, 3].map((n) => decodeURIComponent(fixtureImage(n)));
    expect(grounds.map((svg) => /<rect[^>]*fill="(#[0-9A-F]{6})"/.exec(svg)?.[1])).toEqual([
      "#FFFFFF",
      "#000000",
      "#FFFFFF",
      "#1E1D26",
    ]);
    for (const [n, svg] of grounds.entries()) {
      expect(svg).toContain(`FIXTURE ${n + 1}`);
      expect(svg).toContain("not drawn by an AI");
    }
  });
});
