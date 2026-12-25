import { describe, expect, it } from "vitest";
import { guidebookOf } from "./guidebook";
import { ARCHITECTURE, FOUNDATION_A, IDEA, NAME, PERSONALITY, project } from "./guidebook-fixtures";
import { toBusinessView } from "./view";
import {
  checkEntry,
  newestByNode,
  storedEntrySchema,
  storedPayloadOf,
  type StoredEntry,
  type VerbalOn,
} from "./foundation";
import {
  verbalBasisNow,
  verbalDraftMoved,
  verbalMoved,
  verbalNameNow,
  verbalPartsOf,
  verbalRowRestsOn,
} from "./verbal";
import { draftVerbal, type StoredVerbalDraft } from "./verbal-draft";

// ORV-376 tech notes sections 6 and 7: what the brand words rest on, when they are out of date and
// the four parts with their state. Spec rows 3 and 5 as data.

const INTAKE = {
  idea: "Whole leaf tea from one farm, for office workers",
  value: "Every batch is dried in the shade",
};
const DRAFT_ID = "11111111-1111-4111-8111-111111111111";
const AXES = { playful: 25, expressive: 0, structured: 50, warm: 75, premium: 100 } as const;
const NOW: VerbalOn = {
  answers: "0123abcd",
  name: "Morning Mist",
  positioning: "Tea for the second cup",
  personality: { axes: AXES, person: "calm, honest", never: "rushed" },
  coreIdea: "Slow leaves, clear mind",
};

const quote = { answer: "value", text: "dried in the shade" };
const ANSWER = {
  vision: "A calm afternoon at the desk",
  mission: "Morning Mist brings leaf tea to people at a desk",
  values: [
    { title: "Shade before speed", line: "We dry every batch out of the sun", quotes: [quote] },
    { title: "A known farm", line: "We say where each leaf grew", quotes: [quote] },
  ],
  voice: {
    lines: [],
    samples: {
      hello: "Hello, the kettle is on",
      offer: "Leaf tea to show",
      doubt: "",
      mistake: "",
    },
  },
  messages: [
    { text: "Dried in the shade", quotes: [quote] },
    { text: "Leaves from a single farm", quotes: [quote] },
  ],
};

async function draftOn(on: VerbalOn = NOW): Promise<StoredVerbalDraft> {
  const record = await draftVerbal(
    {
      intake: INTAKE,
      intakeId: "intake-1",
      sources: {
        name: { status: "agreed", text: "Morning Mist" },
        positioning: null,
        personality: null,
        coreIdea: null,
      },
    },
    { complete: async () => JSON.stringify(ANSWER), model: "m" },
  );
  return { ...record, brand: { on }, id: DRAFT_ID };
}

const entry = (node: string, payload: object, at = "2026-12-25T01:00:00.000Z"): StoredEntry =>
  storedEntrySchema.parse({ id: `${node}-${at}`, node, kind: "given", createdAt: at, payload });
const partsOf = (entries: StoredEntry[], draft: StoredVerbalDraft | null, now = NOW) =>
  verbalPartsOf(newestByNode(entries), draft, now);

/** One saved entry of each part, resting on `on`. */
const saved = (on: VerbalOn = NOW) => [
  entry("verbal-vision", { vision: "Our own vision", on }),
  entry("verbal-values", {
    values: [
      { title: "Ours", line: "Our own line" },
      { title: "Also ours", line: "One more line" },
    ],
    on,
  }),
  entry("verbal-voice", { lines: [], samples: { hello: "Hi from Morning Mist" }, on }),
  entry("verbal-messages", { messages: [{ text: "Our sign" }, { text: "Our other sign" }], on }),
];

describe("the name now", () => {
  const named = entry("name", { name: "Saved Name" });

  it("is the saved name, agreed", () => {
    expect(verbalNameNow(newestByNode([named]), "Typed in the form")).toEqual({
      status: "agreed",
      text: "Saved Name",
    });
  });

  it("is the form's name while none is saved, a draft", () => {
    expect(verbalNameNow(newestByNode([]), "Typed in the form")).toEqual({
      status: "draft",
      text: "Typed in the form",
    });
  });

  it("is null when the form's name is over 60 letters", () => {
    expect(verbalNameNow(newestByNode([]), "n".repeat(61))).toBeNull();
    expect(verbalNameNow(newestByNode([]), "n".repeat(60))).not.toBeNull();
    expect(verbalNameNow(newestByNode([]), "")).toBeNull();
  });
});

describe("the basis now", () => {
  it("is the answers' fingerprint, the name and the colour's basis", () => {
    const on = verbalBasisNow(INTAKE, "Shop", "Tea for two", newestByNode([]), null);
    expect(on).toEqual({
      answers: expect.stringMatching(/^[0-9a-f]{8}$/),
      name: "Shop",
      positioning: "Tea for two",
      personality: null,
      coreIdea: null,
    });
    expect(
      verbalBasisNow({ ...INTAKE, value: "Another" }, "Shop", null, newestByNode([]), null).answers,
    ).not.toBe(on.answers);
    // The project name and the website are no answers.
    expect(
      verbalBasisNow(
        { ...INTAKE, website: "https://example.invalid" },
        "Shop",
        null,
        newestByNode([]),
        null,
      ).answers,
    ).toBe(on.answers);
  });
});

/** Each of the sources changed, with nothing else. */
const CHANGES: [string, Partial<VerbalOn>][] = [
  ["the answers", { answers: "ffffffff" }],
  ["the positioning", { positioning: "Another statement" }],
  ["the personality", { personality: { axes: AXES, person: "loud", never: "rushed" } }],
  ["the core idea", { coreIdea: null }],
];

describe("out of date", () => {
  it.each(CHANGES)("%s changed marks, and changed back clears", (_name, change) => {
    expect(verbalMoved(NOW, { ...NOW, ...change }, [])).toBe(true);
    expect(verbalMoved(NOW, { ...NOW }, [])).toBe(false);
  });

  it("counts a changed name only where the old name stands in a text", () => {
    const renamed = { ...NOW, name: "Evening Rain" };
    expect(verbalMoved(NOW, renamed, ["A sign", "Another"])).toBe(false);
    expect(verbalMoved(NOW, renamed, ["A sign", "Hi from Morning Mist"])).toBe(true);
    // A name saved for the first time is in no text.
    expect(verbalMoved({ ...NOW, name: null }, renamed, ["Hi from Morning Mist"])).toBe(false);
  });

  it.each(CHANGES)("marks each part of the person's when %s changed", (_name, change) => {
    const now = { ...NOW, ...change };
    expect(partsOf(saved(), null, now).map((p) => [p.is, p.by])).toEqual(
      Array(4).fill(["changed", "person"]),
    );
    expect(partsOf(saved(), null, NOW).map((p) => [p.is, p.by])).toEqual(
      Array(4).fill(["person", "person"]),
    );
  });

  it.each(CHANGES)("marks each drafted part when %s changed", async (_name, change) => {
    const draft = await draftOn();
    const now = { ...NOW, ...change };
    expect(partsOf([], draft, now).map((p) => [p.is, p.by])).toEqual(
      Array(4).fill(["changed", "ai"]),
    );
    expect(partsOf([], draft, NOW).map((p) => [p.is, p.by])).toEqual(
      Array(4).fill(["draft", "ai"]),
    );
    expect(verbalDraftMoved(draft, now)).toBe(true);
    expect(verbalDraftMoved(draft, NOW)).toBe(false);
  });

  it.each([
    ["Ink", "Cold drinks for offices", false],
    ["Ink", "Printed with Inks", false],
    ["Ink", "Ask at SkyInk", false],
    ["Ink", "Ink2 refills", false],
    ["Ink", "Hi from Ink.", true],
    ["Ink", "ร้านInkของเรา", true],
    ["Oak Room", "Come to the Oak Room", true],
    ["หมอกเช้า", "กาแฟจากหมอกเช้าทุกถุง", true],
    ["Ann's", "Hi from Ann\u2019s", true],
    ["เเสงทอง", "ร้านแสงทอง", true],
  ])("finds the old name %s in %s: %s", (name, text, moved) => {
    const on = { ...NOW, name };
    expect(verbalMoved(on, { ...NOW, name: "Evening Rain" }, [text])).toBe(moved);
  });

  it("marks only a part that holds the old name", async () => {
    const renamed = { ...NOW, name: "Evening Rain" };
    expect(partsOf(saved(), null, renamed).map((p) => p.is)).toEqual([
      "person",
      "person",
      "changed",
      "person",
    ]);
    const draft = await draftOn();
    expect(partsOf([], draft, renamed).map((p) => p.is)).toEqual([
      "changed",
      "draft",
      "draft",
      "draft",
    ]);
    expect(verbalDraftMoved(draft, renamed)).toBe(true);
  });

  it("asks a stored row the same, readable or not", async () => {
    const draft = await draftOn();
    const renamed = { ...NOW, name: "Evening Rain" };
    expect(verbalRowRestsOn(draft.brand, draft.options, NOW)).toBe(true);
    expect(verbalRowRestsOn(draft.brand, draft.options, { ...NOW, coreIdea: null })).toBe(false);
    expect(verbalRowRestsOn(draft.brand, draft.options, renamed)).toBe(false);
    // A row that no longer parses holds the key of its name alone.
    expect(verbalRowRestsOn(draft.brand, [{ junk: "no name here" }], NOW)).toBe(true);
    expect(verbalRowRestsOn(draft.brand, [{ junk: "no name here" }], renamed)).toBe(false);
    const unnamed = { on: { ...NOW, name: null } };
    expect(verbalRowRestsOn(unnamed, [{ junk: "x" }], renamed)).toBe(false);
    expect(verbalRowRestsOn({ on: {} }, draft.options, NOW)).toBe(false);
    expect(verbalRowRestsOn(null, draft.options, NOW)).toBe(false);
    // Texts of other nodes, which a record may hold beside the basis, move nothing.
    const withTexts = {
      on: { ...NOW, texts: [{ node: "name", field: "name", value: "x", status: "agreed" }] },
    };
    expect(verbalRowRestsOn(withTexts, draft.options, NOW)).toBe(true);
  });
});

describe("the four parts", () => {
  it("are always the four, in page order, with nothing for an empty project", () => {
    expect(partsOf([], null)).toEqual(
      ["vision", "values", "voice", "messages"].map((id) => ({
        id,
        is: "none",
        by: null,
        words: null,
        drafted: null,
      })),
    );
  });

  it("hold the draft's words with their quotes, then the person's", async () => {
    const draft = await draftOn();
    const [, values] = partsOf([], draft);
    expect(values?.words).toEqual({ values: expect.any(Array) });
    expect(JSON.stringify(values?.words)).toContain('"quotes"');
    const agreed = entry("verbal-values", {
      ...(values?.words as object),
      draft: { id: DRAFT_ID, as: "picked" },
      on: NOW,
    });
    const after = partsOf([agreed], draft)[1];
    expect(after).toMatchObject({ is: "person", by: "person", words: values?.words });
    // Nothing is offered beside words that are the draft's own.
    expect(after?.drafted).toBeNull();
  });

  it("keep no quote on an item the person wrote, and offer the draft's words beside", async () => {
    const draft = await draftOn();
    const [, , , messages] = partsOf([], draft);
    const drafted = (messages?.words as { messages: object[] }).messages;
    const edited = entry("verbal-messages", {
      messages: [drafted[0], { text: "Written by me" }],
      draft: { id: DRAFT_ID, as: "edited" },
      on: NOW,
    });
    const part = partsOf([edited], draft)[3];
    expect(part?.words).toEqual({ messages: [drafted[0], { text: "Written by me" }] });
    expect(part?.drafted).toEqual(messages?.words);
  });

  it("leave a part the draft does not hold at none", async () => {
    const draft = await draftOn();
    const short = { ...draft, options: draft.options.filter((p) => p.part !== "voice") };
    expect(partsOf([], short)[2]).toMatchObject({ is: "none", words: null });
  });

  it("are the same for shuffled entries", () => {
    const older = entry("verbal-vision", { vision: "Older", on: NOW }, "2026-12-24T00:00:00.000Z");
    const all = [older, ...saved()];
    expect(partsOf([...all].reverse(), null)).toEqual(partsOf(all, null));
    expect(partsOf(all, null)[0]?.words).toEqual({ vision: "Our own vision" });
  });
});

// The words are stored from this card on and shown by none of today's screens (tech notes section 12).
// Tech notes section 7: what the view gives of the brand words.
describe("the words' node in the view", () => {
  const ANSWERS = { ...INTAKE };
  const project_ = (
    entries: StoredEntry[] = [...FOUNDATION_A],
    verbalDraft?: StoredVerbalDraft,
  ) => ({
    ...project("agreed", entries, ANSWERS),
    ...(verbalDraft === undefined ? {} : { verbalDraft }),
  });
  const nodeOf = (s: ReturnType<typeof project_>) => {
    const node = toBusinessView(s).foundation.find((n) => n.id === "verbal");
    if (node?.id !== "verbal") throw new Error("no verbal node");
    return node;
  };
  /** A stored draft that rests on what the project of `entries` holds now. */
  const current = async (entries: StoredEntry[] = [...FOUNDATION_A]) => {
    const s = project_(entries);
    const on = verbalBasisNow(
      s.intake,
      s.project.name,
      s.positioning?.choice?.kind === "written" ? s.positioning.choice.statement : null,
      newestByNode(entries),
      null,
    );
    return { ...(await draftOn(on)), intakeId: s.positioning?.intakeId ?? "" };
  };
  const basisOf = async () => (await current()).brand.on;

  it("holds four parts with nothing, and offers a draft once both sources are known", () => {
    const node = nodeOf(project_());
    expect(node.parts.map((p) => [p.id, p.is, p.by, p.label, p.words])).toEqual(
      ["vision", "values", "voice", "messages"].map((id) => [id, "none", null, null, null]),
    );
    expect(node.state).toBe("empty");
    expect(node.draft).toBeNull();
    expect(node.controls).toEqual(["draft", "edit"]);
    expect(node.standing).toEqual({ is: "none", by: null, again: null, waitsFor: [] });
  });

  it.each([
    ["personality", [ARCHITECTURE(false), NAME(), IDEA("written")]],
    ["core idea", [PERSONALITY(), ARCHITECTURE(false), NAME()]],
  ])("offers no draft while the %s is not known, and the words can still be written", (_n, has) => {
    expect(nodeOf(project_(has)).controls).toEqual(["edit"]);
  });

  it("waits for the gates a person has not agreed", () => {
    const view = toBusinessView(project("open", [PERSONALITY()], ANSWERS));
    const node = view.foundation.find((n) => n.id === "verbal");
    expect(node?.standing.waitsFor).toEqual(["positioning", "core-idea"]);
  });

  it("shows a draft of what holds now with each quote under the label of its answer", async () => {
    const node = nodeOf(project_([...FOUNDATION_A], await current()));
    expect(node.state).toBe("awaitingChoice");
    expect(node.controls).toEqual(["draftAgain", "pick", "edit"]);
    expect(node.draft).toEqual({ id: DRAFT_ID, modelId: "m" });
    expect(node.standing).toMatchObject({ is: "draft", by: "ai", again: null });
    expect(node.parts.map((p) => [p.is, p.by, p.label])).toEqual(
      Array(4).fill(["draft", "ai", null]),
    );
    const values = node.parts[1]?.words ?? null;
    if (values === null || !("values" in values)) throw new Error("no values");
    expect(values.values[0]?.quotes).toEqual([
      { labelKey: "business.field.value", text: "dried in the shade" },
    ]);
  });

  it("labels the person's words, and is a draft while one part still is", async () => {
    const on = await basisOf();
    const picked = entry("verbal-messages", {
      messages: [{ text: "Dried in the shade" }, { text: "Leaves from a single farm" }],
      draft: { id: DRAFT_ID, as: "picked" },
      on,
    });
    const own = entry("verbal-vision", { vision: "Our own vision", on });
    const node = nodeOf(project_([...FOUNDATION_A, picked, own], await current()));
    expect(node.parts.map((p) => [p.id, p.is, p.label])).toEqual([
      ["vision", "person", { label: "business.positioning.by.own" }],
      ["values", "draft", null],
      ["voice", "draft", null],
      ["messages", "person", { label: "business.positioning.by.picked", modelId: "m" }],
    ]);
    // The draft's vision beside the person's own, to pick or to leave.
    expect(node.parts[0]?.drafted).toEqual({
      vision: ANSWER.vision,
      mission: ANSWER.mission,
    });
    expect(node.state).toBe("awaitingChoice");
    expect(node.standing).toMatchObject({ is: "draft", by: "ai" });
  });

  it("is out of date while one part is, whatever the others are", async () => {
    const old = { ...(await basisOf()), coreIdea: "An idea since replaced" };
    const own = entry("verbal-vision", { vision: "Our own vision", on: old });
    const node = nodeOf(project_([...FOUNDATION_A, own], await current()));
    expect(node.parts.map((p) => p.is)).toEqual(["changed", "draft", "draft", "draft"]);
    expect(node.standing).toMatchObject({ is: "changed", by: "person", again: null });
  });

  it("is given by the marks once the person holds any one part", async () => {
    const own = entry("verbal-vision", { vision: "Our own vision", on: await basisOf() });
    expect(nodeOf(project_([...FOUNDATION_A, own])).result.status).toBe("given");
    expect(nodeOf(project_()).result.status).toBe("open");
  });

  it("is the person's once every part that holds something is theirs", async () => {
    const node = nodeOf(project_([...FOUNDATION_A, ...saved(await basisOf())]));
    expect(node.state).toBe("given");
    expect(node.standing).toMatchObject({ is: "person", by: "person", again: null });
    expect(node.controls).toEqual(["draft", "edit"]);
  });

  it("is out of date when what it rested on changed, and asks to be made again", async () => {
    const old = { ...(await basisOf()), coreIdea: "An idea since replaced" };
    const node = nodeOf(project_([...FOUNDATION_A, ...saved(old)]));
    expect(node.parts.map((p) => p.is)).toEqual(Array(4).fill("changed"));
    expect(node.standing).toMatchObject({ is: "changed", by: "person", again: "verbal" });
    expect(node.controls).toEqual(["draft", "edit"]);
    // With the new draft stored nothing is offered again: it is there to pick.
    const redrafted = nodeOf(project_([...FOUNDATION_A, ...saved(old)], await current()));
    expect(redrafted.standing).toMatchObject({ is: "changed", again: null });
    expect(redrafted.controls).toEqual(["draftAgain", "pick", "edit"]);
    expect(redrafted.parts.every((p) => p.drafted !== null)).toBe(true);
  });

  it("reads no draft of another intake", async () => {
    const node = nodeOf(project_([...FOUNDATION_A], { ...(await current()), intakeId: "other" }));
    expect(node.draft).toBeNull();
    expect(node.parts.map((p) => p.is)).toEqual(Array(4).fill("none"));
  });

  it("leaves the guidebook as it is, which holds no words yet", () => {
    const without = toBusinessView(project_());
    const withWords = toBusinessView(project_([...FOUNDATION_A, ...saved()]));
    expect(guidebookOf(withWords)).toEqual(guidebookOf(without));
    expect(JSON.stringify(guidebookOf(withWords))).not.toContain("Our own vision");
  });
});

// Tech notes section 5: which draft an entry came from, and which of its items keep their quotes.
describe("the entry to store", () => {
  const OTHER_ID = "22222222-2222-4222-8222-222222222222";
  const Q = [{ answer: "value", start: 0, end: 1, text: "a" }];
  const MINE = { messages: [{ text: "Mine one" }, { text: "Mine two" }] };

  const payloadOf = (
    words: object,
    verbal: { atHand?: StoredVerbalDraft | null; named?: StoredVerbalDraft | null } = {},
    entries: StoredEntry[] = [],
    node = "verbal-messages",
  ) => {
    const checked = checkEntry({
      projectId: DRAFT_ID,
      node,
      kind: "given",
      payload: words,
    });
    if (!checked.ok) throw new Error(JSON.stringify(checked.problems));
    return storedPayloadOf(checked.entry, {
      draft: null,
      named: null,
      positioning: null,
      personality: null,
      newest: newestByNode(entries),
      verbal: { now: NOW, atHand: null, ...verbal },
    });
  };
  const bare = (draft: StoredVerbalDraft) => {
    const part = draft.options.find((p) => p.part === "messages");
    if (part?.part !== "messages") throw new Error("no messages");
    return {
      quoted: part.messages,
      sent: { messages: part.messages.map((m) => ({ text: m.text })) },
    };
  };
  const savedFrom = (as: "picked" | "edited") =>
    entry("verbal-messages", {
      messages: [{ text: "Kept one", quotes: Q }, { text: "Kept two" }],
      draft: { id: OTHER_ID, as },
      on: NOW,
    });

  it("stores nothing without what holds now", () => {
    const checked = checkEntry({
      projectId: DRAFT_ID,
      node: "verbal-messages",
      kind: "given",
      payload: MINE,
    });
    if (!checked.ok) throw new Error("refused");
    expect(
      storedPayloadOf(checked.entry, {
        draft: null,
        named: null,
        positioning: null,
        personality: null,
        newest: newestByNode([]),
      }),
    ).toBeNull();
  });

  it("is the person's own with no draft named, at hand or saved", async () => {
    expect(payloadOf(MINE)).toEqual({ ...MINE, on: NOW });
    expect(payloadOf(MINE, { atHand: await draftOn() })).toEqual({ ...MINE, on: NOW });
  });

  it("is picked from the draft at hand when the words are its own, spaces at the ends aside", async () => {
    const draft = await draftOn();
    const { quoted, sent } = bare(draft);
    const spaced = { messages: sent.messages.map((m) => ({ text: ` ${m.text} ` })) };
    expect(payloadOf(spaced, { atHand: draft })).toEqual({
      messages: quoted,
      draft: { id: DRAFT_ID, as: "picked" },
      on: NOW,
    });
  });

  it("is edited when a named draft's words are changed, and keeps the unchanged quotes", async () => {
    const draft = await draftOn();
    const { quoted, sent } = bare(draft);
    const words = { messages: [...sent.messages.slice(1), { text: "Mine" }] };
    expect(payloadOf({ ...words, draft: { id: DRAFT_ID } }, { named: draft })).toEqual({
      messages: [quoted[1], { text: "Mine" }],
      draft: { id: DRAFT_ID, as: "edited" },
      on: NOW,
    });
  });

  it("is null for a named draft that was not read and that no saved entry names", async () => {
    expect(payloadOf({ ...MINE, draft: { id: OTHER_ID } })).toBeNull();
    expect(payloadOf({ ...MINE, draft: { id: OTHER_ID } }, { atHand: await draftOn() })).toBeNull();
    // A draft with no such part has no words to stand for.
    const draft = await draftOn();
    const short = { ...draft, options: draft.options.filter((p) => p.part !== "messages") };
    expect(payloadOf({ ...MINE, draft: { id: DRAFT_ID } }, { named: short })).toBeNull();
  });

  it("is null for a named draft that is not the one the saved entry names", () => {
    expect(payloadOf({ ...MINE, draft: { id: DRAFT_ID } }, {}, [savedFrom("picked")])).toBeNull();
  });

  it.each(["picked", "edited"] as const)(
    "compares with the saved words when the draft cannot be read, and stays %s",
    (as) => {
      const same = { messages: [{ text: "Kept one" }, { text: "Kept two" }] };
      expect(payloadOf(same, {}, [savedFrom(as)])).toEqual({
        messages: [{ text: "Kept one", quotes: Q }, { text: "Kept two" }],
        draft: { id: OTHER_ID, as },
        on: NOW,
      });
    },
  );

  it("is edited when those words changed, and keeps the unchanged quotes", () => {
    const words = { messages: [{ text: "Kept one" }, { text: "Mine" }] };
    expect(payloadOf(words, {}, [savedFrom("picked")])).toEqual({
      messages: [{ text: "Kept one", quotes: Q }, { text: "Mine" }],
      draft: { id: OTHER_ID, as: "edited" },
      on: NOW,
    });
  });

  it("takes the draft at hand over the saved one when the words are the draft's", async () => {
    const draft = await draftOn();
    expect(payloadOf(bare(draft).sent, { atHand: draft }, [savedFrom("picked")])).toMatchObject({
      draft: { id: DRAFT_ID, as: "picked" },
    });
  });

  it("keeps the quotes of a value left as drafted, by its title and its line", async () => {
    const draft = await draftOn();
    const part = draft.options.find((p) => p.part === "values");
    if (part?.part !== "values") throw new Error("no values");
    const [first, second] = part.values;
    if (!first || !second) throw new Error("two values");
    const words = {
      values: [
        { title: first.title, line: first.line },
        { title: second.title, line: "My line" },
      ],
      draft: { id: DRAFT_ID },
    };
    expect(payloadOf(words, { named: draft }, [], "verbal-values")).toMatchObject({
      values: [first, { title: second.title, line: "My line" }],
      draft: { as: "edited" },
    });
    const itemsOf = (sent: object) =>
      (payloadOf(sent, { named: draft }, [], "verbal-values") as { values: object[] }).values;
    expect(itemsOf(words)[1]).not.toHaveProperty("quotes");
    const retitled = {
      ...words,
      values: [{ title: "My title", line: first.line }, words.values[1]],
    };
    expect(itemsOf(retitled)[0]).not.toHaveProperty("quotes");
  });
});

describe("a name that is an ordinary word of the owner's", () => {
  const INTAKE_WORD = { idea: "Tea from one farm", value: "Dried in the shade" };
  const basis = (projectName: string, entries: StoredEntry[] = []) =>
    verbalBasisNow(INTAKE_WORD, projectName, null, newestByNode(entries), null);
  const saved = entry("name", { name: "Evening Rain" });

  it("is recorded like a saved one, though an answer holds it", () => {
    expect(basis("tea").name).toBe("tea");
    expect(basis("SHADE").name).toBe("SHADE");
    expect(basis("Morning Mist").name).toBe("Morning Mist");
    expect(basis("tea", [entry("name", { name: "Tea" })]).name).toBe("Tea");
  });

  it("matches the draft's own record, and marks only the parts that hold the word", async () => {
    const before = basis("tea");
    const record = await draftVerbal(
      {
        intake: INTAKE_WORD,
        intakeId: "intake-1",
        sources: {
          name: { status: "draft", text: "tea" },
          positioning: null,
          personality: null,
          coreIdea: null,
        },
      },
      {
        complete: async () =>
          JSON.stringify({
            ...ANSWER,
            vision: "A calm cup of tea",
            mission: "",
            values: [],
            messages: [],
          }),
        model: "m",
      },
    );
    expect(record.brand.on).toEqual(before);
    const draft = { ...record, id: DRAFT_ID };
    const after = basis("tea", [saved]);
    // "tea" stands in the vision and a sample: marks too many, which agreeing once clears.
    expect(verbalDraftMoved(draft, after)).toBe(true);
    const parts = verbalPartsOf(newestByNode([saved]), draft, after);
    expect(parts.filter((p) => p.is === "changed").map((p) => p.id)).toEqual(["vision", "voice"]);
  });
});

describe("a brand named as a piece of a part's id", () => {
  it.each(["sage", "ice", "ion", "value"])("reads the row as the draft: %s", async (name) => {
    const draft = await draftOn({ ...NOW, name });
    const now = { ...NOW, name: "Garden Door" };
    expect(verbalDraftMoved(draft, now)).toBe(false);
    expect(verbalRowRestsOn(draft.brand, draft.options, now)).toBe(true);
  });
});

describe("a new name that holds the old one", () => {
  const on = { ...NOW, name: "หมอก" };
  const now = { ...NOW, name: "หมอกเช้า" };

  it("marks no words that already hold the new name", () => {
    expect(verbalMoved(on, now, ["หมอกเช้าคั่วกาแฟ"])).toBe(false);
    expect(verbalMoved(on, now, ["หมอกเช้าคั่วกาแฟ", "จากร้านหมอก"])).toBe(true);
  });

  it("still marks a longer old name when the new one is a piece of it", () => {
    expect(verbalMoved(now, on, ["หมอกเช้าคั่วกาแฟ"])).toBe(true);
  });
});

describe("own words written before a source was there", () => {
  const BARE: VerbalOn = { ...NOW, positioning: null, personality: null, coreIdea: null };
  const arrivals: [string, Partial<VerbalOn>][] = [
    ["the positioning", { positioning: NOW.positioning }],
    ["the personality", { personality: NOW.personality }],
    ["the core idea", { coreIdea: NOW.coreIdea }],
    ["all three", NOW],
  ];

  it.each(arrivals)("are not marked when %s arrives", (_name, arrival) => {
    expect(partsOf(saved(BARE), null, { ...BARE, ...arrival }).map((p) => p.is)).toEqual(
      Array(4).fill("person"),
    );
  });

  it.each(arrivals)(
    "are marked when %s arrives for words that came from a draft, and a draft",
    async (_name, arrival) => {
      const now = { ...BARE, ...arrival };
      const agreed = entry("verbal-vision", {
        vision: "Agreed words",
        draft: { id: DRAFT_ID, as: "picked" },
        on: BARE,
      });
      expect(partsOf([agreed], null, now)[0]?.is).toBe("changed");
      expect(partsOf([], await draftOn(BARE), now)[0]?.is).toBe("changed");
    },
  );

  it.each(CHANGES)("are still marked when %s changed or went", (_name, change) => {
    expect(partsOf(saved(NOW), null, { ...NOW, ...change })[0]?.is).toBe("changed");
  });
});

describe("the draft's words offered beside the person's", () => {
  it("are not offered once they rest on earlier values", async () => {
    const draft = await draftOn();
    const entries = [entry("verbal-vision", { vision: "Our own vision", on: NOW })];
    expect(partsOf(entries, draft, NOW)[0]?.drafted).not.toBeNull();
    const now = { ...NOW, coreIdea: "Another idea" };
    expect(partsOf(entries, draft, now)[0]?.drafted).toBeNull();
  });
});

describe("a voice with a sample that is there with no value", () => {
  it("is refused, as a voice with no sample is", () => {
    const checked = checkEntry({
      projectId: DRAFT_ID,
      node: "verbal-voice",
      kind: "given",
      payload: { lines: [], samples: { hello: undefined } },
    });
    expect(checked.ok).toBe(false);
  });
});
