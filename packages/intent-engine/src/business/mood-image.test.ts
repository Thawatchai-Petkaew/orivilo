import { describe, expect, it } from "vitest";
import { AI_IMAGE_PROVIDERS, AI_MODELS } from "../openrouter";
import {
  answerOf,
  fakeFetch,
  manualDeadline,
  okReply,
  PNG_BYTES,
} from "../openrouter-image.fixtures";
import type { StoredBrandDraft } from "./brand-draft";
import { newestByNode, storedEntrySchema, type StoredEntry } from "./foundation";
import type { StoredIntake } from "./intake";
import { estimateRound } from "./logo-image";
import {
  MOOD_IMAGE_ADAPTER,
  MOOD_RATIO,
  MOOD_ROUND_ABORT_MS,
  MOOD_SHOTS,
  moodFactsOf,
  moodFrameOf,
  moodFrameSchema,
  moodOutOfDate,
  moodPromptsOf,
  moodStandsOf,
  runMoodRound,
  type MoodFacts,
  type MoodFrameReady,
  type MoodShot,
} from "./mood-image";

// The `mood-image` job (ORV-370 tech notes sections 4 to 6): the frame, the three requests, what
// stands for each shot and what is out of date. No test calls a model or the network.

const AXES = { playful: 50, expressive: 0, structured: 50, warm: 100, premium: 100 } as const;
const FACTS: MoodFacts = {
  offer: "ชาอู่หลงจากไร่บนดอย",
  competitors: [],
  personality: { state: "given", axes: AXES },
  coreIdea: { state: "written", statement: "เวลาเงียบสิบนาที" },
  look: null,
};
const READY: MoodFrameReady = {
  status: "ready",
  offer: "ชาอู่หลงจากไร่บนดอย",
  coreIdea: "เวลาเงียบสิบนาที",
  words: ["warm-light", "open-space", "fine-detail"],
  own: [],
};
const frameOf = (over: Partial<MoodFacts>) => moodFrameOf({ ...FACTS, ...over });
const ready = (over: Partial<MoodFacts>) => {
  const frame = frameOf(over);
  if (frame.status !== "ready") throw new Error("waiting");
  return frame;
};

describe("the frame, moodFrameOf", () => {
  it("takes the offer, the written idea and the words of the rules", () => {
    expect(frameOf({})).toEqual(READY);
  });

  it("names a drafted personality and a drafted idea, in node order", () => {
    expect(
      ready({
        personality: { state: "drafted", axes: AXES },
        coreIdea: { state: "drafted", statement: "x" },
      }).drafts,
    ).toEqual(["identity-frame", "core-idea"]);
  });

  it("goes on after a skip, with no words and a null idea", () => {
    expect(ready({ personality: { state: "skipped" }, coreIdea: { state: "skipped" } })).toEqual({
      ...READY,
      coreIdea: null,
      words: [],
    });
  });

  it.each([
    ["no offer", { offer: null }, ["business-core"]],
    ["an offer with nothing left", { offer: " \u0007 " }, ["business-core"]],
    ["no personality", { personality: null }, ["identity-frame"]],
    ["no core idea", { coreIdea: null }, ["core-idea"]],
    [
      "none of the three",
      { offer: null, personality: null, coreIdea: null },
      ["business-core", "identity-frame", "core-idea"],
    ],
  ])("waits with %s", (_name, over, waitingFor) => {
    expect(frameOf(over as Partial<MoodFacts>)).toEqual({ status: "waiting", waitingFor });
  });

  it("puts the person's words in the place of the rules', the table's in its order", () => {
    const frame = ready({
      look: [{ text: "บ้านยาย" }, { id: "still" }, { id: "cool-light" }],
    });
    expect(frame.words).toEqual(["cool-light", "still"]);
    expect(frame.own).toEqual(["บ้านยาย"]);
  });

  it("cleans every value: names out, then spaces, then the cut", () => {
    const frame = ready({
      offer: "ชา\u0000 แบบ   Starbucks\n\tและ นกฮูกสามตา",
      competitors: ["นกฮูกสามตา"],
      coreIdea: { state: "written", statement: "calm like Starbucks" },
      look: [{ text: "อย่าง Starbucks นิ่ง" }, { text: "นกฮูกสามตา" }],
      texts: [{ from: "audience", text: "คน  Starbucks  ทำงาน" }],
    });
    expect(frame.offer).toBe("ชา แบบ และ");
    expect(frame.coreIdea).toBe("calm like");
    expect(frame.own).toEqual(["อย่าง นิ่ง"]);
    expect(frame.texts).toEqual([{ from: "audience", text: "คน ทำงาน" }]);
  });

  it("stands the typed words in one fixed order, so another order is the same frame", () => {
    const look = (...words: string[]) => ready({ look: words.map((text) => ({ text })) });
    const drawn = look("ใบไม้เปียกฝน", "ไม้เก่า");
    expect(drawn.own).toEqual(["ใบไม้เปียกฝน", "ไม้เก่า"].sort());
    expect(look("ไม้เก่า", "ใบไม้เปียกฝน")).toEqual(drawn);
  });

  it("keeps what the business sells in an answer written in capitals", () => {
    expect(ready({ offer: "Ice Cream Shop" }).offer).toBe("ice cream shop");
    expect(ready({ offer: "CrossFit" }).offer).toBe("crossfit");
    const idea = { state: "written", statement: "KOMBUCHA" } as const;
    expect(ready({ coreIdea: idea }).coreIdea).toBe("kombucha");
  });

  it("applies the capitals rule to no typed look and no linked text", () => {
    const frame = ready({
      look: [{ text: "Wes Anderson" }],
      texts: [{ from: "audience", text: "KOMBUCHA BREWERS" }],
    });
    expect(frame.own).toEqual(["Wes"]);
    expect("texts" in frame).toBe(false);
  });

  it("cuts each value to its bound at a whole character", () => {
    const long = `${"ก".repeat(299)}กำ`;
    const word = `${"a".repeat(39)}กำ`;
    const frame = ready({
      offer: long,
      coreIdea: { state: "written", statement: long },
      look: [{ text: word }],
      texts: [{ from: "audience", text: long }],
    });
    expect(frame.offer).toBe(`${"ก".repeat(299)}`);
    expect(frame.coreIdea).toHaveLength(299);
    expect(frame.own).toEqual(["a".repeat(39)]);
    expect(frame.texts?.[0]?.text).toHaveLength(299);
    expect(ready({ offer: "a".repeat(301) }).offer).toHaveLength(300);
  });

  it("leaves a value with nothing left out", () => {
    const frame = ready({
      coreIdea: { state: "written", statement: "Starbucks สด".replace("สด", "") },
      competitors: ["starbucks"],
      texts: [{ from: "audience", text: "  " }],
    });
    expect(frame.coreIdea).toBeNull();
    expect("texts" in frame).toBe(false);
  });

  it("keeps at most three linked texts and never one of look-feel", () => {
    const frame = ready({
      texts: (["look-feel", "audience", "situation", "positioning", "name"] as const).map(
        (from) => ({ from, text: from }),
      ),
    });
    expect(frame.texts?.map((t) => t.from)).toEqual(["audience", "situation", "positioning"]);
  });

  it("holds no name, colour, logo type, person or project", () => {
    expect(Object.keys(ready({ texts: [{ from: "audience", text: "a" }] })).sort()).toEqual([
      "coreIdea",
      "offer",
      "own",
      "status",
      "texts",
      "words",
    ]);
  });
});

describe("the schema of a ready frame", () => {
  const full = {
    ...READY,
    own: ["a", "b"],
    texts: [{ from: "audience", text: "t" }],
    drafts: ["identity-frame"],
  };
  const texts = (n: number) =>
    (["audience", "situation", "positioning", "name"] as const)
      .slice(0, n)
      .map((from) => ({ from, text: "t" }));

  it("takes a full frame and each value at its bound", () => {
    expect(moodFrameSchema.safeParse(full).success).toBe(true);
    for (const at of [
      { offer: "a".repeat(300) },
      { coreIdea: "a".repeat(300) },
      { coreIdea: null },
      { own: ["a".repeat(40), "b"] },
      { texts: texts(3) },
    ]) {
      expect(moodFrameSchema.safeParse({ ...full, ...at }).success).toBe(true);
    }
  });

  it.each([
    ["another status", { status: "waiting" }],
    ["an empty offer", { offer: "" }],
    ["an offer of 301", { offer: "a".repeat(301) }],
    ["an empty idea", { coreIdea: "" }],
    ["an idea of 301", { coreIdea: "a".repeat(301) }],
    ["a word that is not in the table", { words: ["pink"] }],
    ["a word twice", { words: ["still", "still"], own: [] }],
    ["six words in all", { own: ["a", "b", "c"] }],
    ["an empty typed word", { own: [""] }],
    ["a typed word of 41", { own: ["a".repeat(41)] }],
    ["four texts", { texts: texts(4) }],
    ["a text of look-feel", { texts: [{ from: "look-feel", text: "t" }] }],
    ["a text of 301", { texts: [{ from: "audience", text: "a".repeat(301) }] }],
    ["another draft", { drafts: ["color"] }],
    ["another key", { name: "ORIVILO" }],
  ])("refuses %s", (_name, over) => {
    expect(moodFrameSchema.safeParse({ ...full, ...over }).success).toBe(false);
  });

  it("is the only way to a prompt: a waiting frame, another key or a wrong shot throws", () => {
    expect(() => moodPromptsOf({ status: "waiting", waitingFor: [] }, ["place"])).toThrow();
    expect(() => moodPromptsOf({ ...READY, prompt: "x" } as never, ["place"])).toThrow();
    expect(() => moodPromptsOf(READY, [])).toThrow();
    expect(() => moodPromptsOf(READY, ["place", "place"])).toThrow();
    expect(() => moodPromptsOf(READY, ["studio" as MoodShot])).toThrow();
  });
});

describe("the job", () => {
  it("has its shots, ratio, deadline, adapter and estimate", () => {
    expect(MOOD_SHOTS).toEqual(["place", "making", "light"]);
    expect(MOOD_RATIO).toEqual({ asked: "3:2", shown: "16:10" });
    expect(MOOD_ROUND_ABORT_MS).toBe(76_200);
    expect(MOOD_IMAGE_ADAPTER).toEqual({ id: "openrouter-image", version: "1" });
    expect(estimateRound("mood-image", 1)).toEqual({ ok: true, microUsd: 52_320 });
    expect(estimateRound("mood-image", 3)).toEqual({ ok: true, microUsd: 156_960 });
  });
});

describe("runMoodRound", () => {
  const run = async (shots: MoodShot[], replies: Parameters<typeof fakeFetch>[0]) => {
    const fake = fakeFetch(replies);
    const deadline = manualDeadline();
    const calls: unknown[] = [];
    const round = await runMoodRound(READY, shots, {
      apiKey: "sk-test",
      fetch: fake.fetch,
      deadline,
      onCall: (call) => calls.push(call),
    });
    return { round, calls, sent: fake.calls, deadline };
  };
  const ok = () => okReply(answerOf(PNG_BYTES, { usage: { cost: 0.05 } }));

  it("sends one request for each shot, all at once, in 3:2 on the one endpoint", async () => {
    const { round, calls, sent, deadline } = await run([...MOOD_SHOTS], [ok(), ok(), ok()]);
    expect(sent).toHaveLength(3);
    const bodies = sent.map((c) => JSON.parse(c.init.body) as Record<string, unknown>);
    expect(bodies.map((b) => b["prompt"])).toEqual(
      moodPromptsOf(READY, [...MOOD_SHOTS]).map((p) => p.prompt),
    );
    for (const body of bodies) {
      expect(body).toMatchObject({
        model: AI_MODELS["mood-image"],
        n: 1,
        resolution: "1K",
        aspect_ratio: "3:2",
        provider: { only: [AI_IMAGE_PROVIDERS["mood-image"]], allow_fallbacks: false },
      });
    }
    expect(sent.map((c) => c.init.signal)).toEqual(Array(3).fill(deadline.signal));
    expect(round.pictures.map((p) => p.shot)).toEqual(["place", "making", "light"]);
    expect(calls).toEqual(MOOD_SHOTS.map((shot) => ({ shot, costMicroUsd: 50_000 })));
  });

  it("sends one request for one named shot", async () => {
    const { round, sent } = await run(["making"], [ok()]);
    expect(sent).toHaveLength(1);
    expect(round.pictures.map((p) => p.shot)).toEqual(["making"]);
  });

  it("retries none and keeps what came back", async () => {
    const { round, sent, calls } = await run(
      [...MOOD_SHOTS],
      [ok(), { status: 500, body: null }, ok()],
    );
    expect(sent).toHaveLength(3);
    expect(round.pictures.map((p) => p.shot)).toEqual(["place", "light"]);
    expect(round.failed).toEqual([{ shot: "making", clause: "http" }]);
    expect(calls).toHaveLength(3);
  });

  it("counts a request still open at the deadline as timed out", async () => {
    const deadline = manualDeadline();
    const pending = runMoodRound(READY, ["light"], {
      apiKey: "sk-test",
      fetch: () => new Promise(() => undefined),
      deadline,
      onCall: () => undefined,
    });
    deadline.fire();
    expect((await pending).failed).toEqual([{ shot: "light", clause: "timeout" }]);
  });

  it("sends nothing for a frame the schema refuses", async () => {
    let sent = 0;
    await expect(
      runMoodRound({ ...READY, offer: "" }, ["place"], {
        apiKey: "sk-test",
        fetch: () => {
          sent += 1;
          return new Promise(() => undefined);
        },
        deadline: manualDeadline(),
        onCall: () => undefined,
      }),
    ).rejects.toThrow();
    expect(sent).toBe(0);
  });
});

describe("out of date", () => {
  const drawn: MoodFrameReady = {
    ...READY,
    own: ["soft"],
    texts: [{ from: "audience", text: "a" }],
  };

  it.each([
    ["offer", { offer: "อื่น" }],
    ["coreIdea", { coreIdea: null }],
    ["words", { words: ["still"] }],
    ["own", { own: ["hard"] }],
    ["texts", { texts: [{ from: "audience", text: "b" }] }],
    ["texts gone", { texts: undefined }],
  ])("marks a changed %s, and not once it is changed back", (_name, over) => {
    const now = { ...drawn, ...over } as MoodFrameReady;
    expect(moodOutOfDate(drawn, now)).toBe(true);
    expect(moodOutOfDate(drawn, { ...drawn })).toBe(false);
  });

  it("marks nothing for agreeing to the same words", () => {
    expect(moodOutOfDate({ ...drawn, drafts: ["identity-frame", "core-idea"] }, drawn)).toBe(false);
  });

  it("marks nothing for a personality that gives the same words, or for a colour, a name or a logo type", () => {
    const now = ready({
      personality: { state: "given", axes: { ...AXES, warm: 75 as never, structured: 50 } },
      ...({ colour: "#000000", name: "x", logoType: "wordmark" } as object),
    });
    expect(moodOutOfDate(ready({}), now)).toBe(false);
  });

  it("marks nothing while the frame waits", () => {
    expect(moodOutOfDate(drawn, { status: "waiting", waitingFor: ["core-idea"] })).toBe(false);
  });
});

describe("what stands for each shot, mood-carry-1", () => {
  type Picture = {
    id: string;
    shot: MoodShot;
    alone: boolean;
    frame: MoodFrameReady;
    createdAt: string;
  };
  const at = (n: number) => `2026-12-25T00:00:${String(n).padStart(2, "0")}.000Z`;
  const picture = (id: string, n: number, over: Partial<Picture> = {}): Picture => ({
    id,
    shot: "place",
    alone: false,
    frame: READY,
    createdAt: at(n),
    ...over,
  });
  const OTHER: MoodFrameReady = { ...READY, offer: "อื่น" };
  const place = (pictures: Picture[], picks: Array<[string, number]>, now = READY) =>
    moodStandsOf(
      pictures,
      picks.map(([pictureId, n]) => ({ pictureId, createdAt: at(n) })),
      now,
    ).place?.id ?? null;

  const first = picture("first", 1);
  const again = picture("again", 3, { alone: true });

  it("is nothing with no picture, and each shot has its own", () => {
    expect(moodStandsOf([picture("m", 1, { shot: "making" })], [], READY)).toEqual({
      place: null,
      making: expect.objectContaining({ id: "m" }) as Picture,
      light: null,
    });
  });

  it("takes the newest of a round, then the one drawn again", () => {
    expect(place([first], [])).toBe("first");
    expect(place([first, again], [])).toBe("again");
  });

  it("takes the one put back, until that shot is drawn again by itself", () => {
    expect(place([first, again], [["first", 4]])).toBe("first");
    expect(place([first, again, picture("new", 5, { alone: true })], [["first", 4]])).toBe("new");
  });

  it("keeps the one put back over a new round", () => {
    const round = picture("round", 6, { frame: OTHER });
    expect(place([first, again, round], [["first", 4]], OTHER)).toBe("first");
    expect(place([first, again, round], [], OTHER)).toBe("round");
  });

  it("takes the put back that is last", () => {
    expect(
      place(
        [first, again],
        [
          ["again", 5],
          ["first", 4],
        ],
      ),
    ).toBe("again");
  });

  it("takes the newest from what holds now, and after a value changed back its earlier picture", () => {
    const changed = picture("changed", 7, { frame: OTHER });
    expect(place([first, changed], [], OTHER)).toBe("changed");
    expect(place([first, changed], [])).toBe("first");
  });

  it("takes the newest when none is from what holds now", () => {
    expect(place([first, again], [], OTHER)).toBe("again");
    expect(place([first, again], [], { status: "waiting", waitingFor: [] } as never)).toBe("again");
  });
});

// ORV-370 tech notes section 6: the values are worked out once from the stored rows.
describe("the facts from the stored rows, moodFactsOf", () => {
  const INTAKE = { version: 1, idea: "ชาอู่หลง" } as unknown as StoredIntake;
  let n = 0;
  const entry = (node: string, kind: string, payload: unknown): StoredEntry =>
    storedEntrySchema.parse({
      id: `e${++n}`,
      node,
      kind,
      payload,
      createdAt: "2026-12-25T00:00:00.000Z",
    });
  const DRAFT = {
    brand: { personality: { axes: AXES, words: ["a", "b", "c"], never: "d" } },
    options: [{ statement: "idea one" }, { statement: "two" }, { statement: "three" }],
  } as unknown as StoredBrandDraft;
  const factsOf = (entries: StoredEntry[], draft: StoredBrandDraft | null = null) =>
    moodFactsOf(INTAKE, newestByNode(entries), draft);

  it("takes what they sell, and knows nothing with no entry and no draft", () => {
    expect(factsOf([])).toEqual({
      offer: "ชาอู่หลง",
      competitors: [],
      personality: null,
      coreIdea: null,
      look: null,
    });
  });

  it("takes the drafted personality and idea 1 while the person answered neither", () => {
    expect(factsOf([], DRAFT)).toMatchObject({
      personality: { state: "drafted", axes: AXES },
      coreIdea: { state: "drafted", statement: "idea one" },
    });
  });

  it("takes the person's answers and skips before the draft", () => {
    const given = factsOf(
      [
        entry("identity-frame", "given", { axes: AXES }),
        entry("core-idea", "written", { statement: "mine" }),
      ],
      DRAFT,
    );
    expect(given.personality).toEqual({ state: "given", axes: AXES });
    expect(given.coreIdea).toEqual({ state: "written", statement: "mine" });
    const skips = factsOf(
      [entry("identity-frame", "skipped", {}), entry("core-idea", "skipped", {})],
      DRAFT,
    );
    expect(skips.personality).toEqual({ state: "skipped" });
    expect(skips.coreIdea).toEqual({ state: "skipped" });
  });

  it("takes the names of the lineup and the saved look words", () => {
    const facts = factsOf([
      entry("competitive-frame", "lineup", { lineup: [{ name: "Kafe", hex: "#000000" }] }),
      entry("look-feel", "given", { words: [{ id: "still" }, { text: "ของเรา" }] }),
    ]);
    expect(facts.competitors).toEqual(["Kafe"]);
    expect(facts.look).toEqual([{ id: "still" }, { text: "ของเรา" }]);
  });
});
