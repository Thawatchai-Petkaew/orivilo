import { describe, expect, it } from "vitest";
import { STAND_IN_LINEUP } from "../color-fixtures";
import { BRAND_DRAFT_JOB, type StoredBrandDraft } from "./brand-draft";
import {
  CHAT_BOARD_MAX_CHARS,
  CHAT_BOARD_VERSION,
  CHAT_NODE_IDS,
  CHAT_STATUSES,
  chatBoardOf,
  type ChatBoard,
  type ChatNodeId,
} from "./chat-board";
import { AFTER_RUN, ALL_ANSWERED, chosen, withIdea, withPersonality } from "./change-fixtures";
import { CHAT_SYSTEM_PROMPT } from "./chat";
import * as fx from "./guidebook-fixtures";
import { storedIntakeSchema } from "./intake";
import type { StoredChoice, StoredDraft } from "./positioning";
import { BUSINESS_ANSWER_KEYS, type BusinessReading } from "./reading";
import { toBusinessView, type SavedBusiness } from "./view";

// ORV-369 tech notes section 3 and ORV-388 section 3, `chat-board-2`; section 11 rows 5 and "Bound".

const boardOf = (saved: SavedBusiness, scope: ChatNodeId | null = null): ChatBoard =>
  chatBoardOf(toBusinessView(saved), scope);
const node = (board: ChatBoard, id: ChatNodeId) => {
  const found = board.find((n) => n.id === id);
  if (found === undefined) throw new Error(`the board holds no ${id}`);
  return found;
};

const bare = fx.project("open", [], { idea: "i" });
const ROUND = fx.logoRound(fx.readyFrameOf(fx.DONE));

describe("the board", () => {
  it("holds the 13 nodes in fill order, the order of the view", () => {
    const view = toBusinessView(bare);
    const ids = [...view.nodes, ...view.foundation].map((n) => n.id);
    expect(CHAT_NODE_IDS).toEqual(ids);
    expect(CHAT_NODE_IDS).toHaveLength(13);
    expect(chatBoardOf(view, null).map((n) => n.id)).toEqual(ids);
  });

  it("knows six statuses", () => {
    expect(CHAT_STATUSES).toEqual(["person", "rule", "ai-draft", "skipped", "empty", "waiting"]);
  });

  // Row 5: what each node says is missing when it holds nothing.
  it.each<[ChatNodeId, string[]]>([
    ["situation", ["industry", "website"]],
    ["business-core", ["offer"]],
    ["audience", ["customers", "problem"]],
    ["competitive-frame", ["alternatives"]],
    ["positioning", ["value", "statement"]],
    ["identity-frame", ["person", "never", "personality"]],
    ["architecture", ["subBrands"]],
    ["name", ["workingName"]],
    ["core-idea", ["remember", "coreIdea"]],
    ["logo-type", ["appIcon", "logoType"]],
    ["logo-mark", ["pick"]],
    ["color", ["signature", "neutral", "canvas", "lineup"]],
    ["typography", ["scripts", "readingFace", "displayFace"]],
  ])("says what %s is missing when empty", (id, missing) => {
    // The positioning still waits, so no rule has drafted anything yet; the intake's own two answers
    // are taken away.
    const view = toBusinessView(fx.OPEN_FIRST);
    for (const n of view.nodes) for (const f of n.fields) f.answer = null;
    expect(node(chatBoardOf(view, null), id).missing).toEqual(missing);
  });

  it("gives the states of an empty project, with what a waiting node waits for", () => {
    const board = boardOf(bare);
    expect(node(board, "business-core").status).toBe("person");
    expect(node(board, "situation").status).toBe("empty");
    expect(node(board, "audience").status).toBe("skipped");
    expect(node(board, "positioning").status).toBe("skipped");
    expect(node(board, "identity-frame")).toMatchObject({
      status: "waiting",
      waitsFor: ["positioning"],
    });
    expect(node(board, "audience").waitsFor).toEqual([]);
  });

  it("says what a node that holds nothing waits for by its own state", () => {
    expect(node(boardOf(fx.OPEN_FIRST), "logo-mark")).toMatchObject({
      status: "waiting",
      waitsFor: ["core-idea", "logo-type"],
    });
  });

  it("marks what a person gave, what a rule decided and what was skipped", () => {
    const board = boardOf(fx.DONE);
    const status = Object.fromEntries(board.map((n) => [n.id, n.status]));
    expect(status).toMatchObject({
      positioning: "person",
      "identity-frame": "person",
      architecture: "rule",
      name: "person",
      "core-idea": "person",
      "logo-type": "rule",
      color: "rule",
      typography: "rule",
    });
    expect(node(board, "identity-frame").values).toMatchObject({ person: fx.PERSON, warm: 4 });
    expect(node(board, "architecture").values).toEqual({
      subBrands: false,
      architecture: "single",
    });
    expect(node(board, "name").values).toEqual({ workingName: "ORIVILO" });
    expect(node(board, "core-idea").values).toMatchObject({
      coreIdea: fx.IDEA_TEXT,
      remember: fx.REMEMBER,
    });
    expect(node(board, "positioning").values).toMatchObject({ statement: fx.STATEMENT });
    expect(node(board, "color").values.lineup).toContain(
      STAND_IN_LINEUP.map((c) => `${c.name} ${c.hex}`).join("; "),
    );
    expect(node(board, "typography").values.scripts).toBe("thai-latin");
    expect(node(boardOf(fx.SKIPPED_STEPS), "core-idea").status).toBe("skipped");
  });

  it("says person of a picked logo and of an answer that this version cannot use", () => {
    const round = fx.logoRound(fx.readyFrameOf(fx.DONE));
    const picked = boardOf({ ...fx.DONE, logo: { newest: round, picked: fx.logoPick(round) } });
    expect(node(picked, "logo-mark")).toMatchObject({ status: "person", missing: [] });
    const subBrands = boardOf(fx.project("agreed", [fx.ARCHITECTURE(true)]));
    expect(node(subBrands, "architecture").status).toBe("person");
  });

  it("gives a colour with no competitors the main colour that goes on", () => {
    expect(node(boardOf(fx.SKIPPED_PARTLY), "color")).toMatchObject({
      status: "rule",
      values: { signature: "lime", neutral: "warm", canvas: "soft" },
      missing: ["lineup"],
    });
  });

  it("says empty of a node that needs an answer and holds nothing", () => {
    expect(node(boardOf(fx.NO_COLOUR), "color").status).toBe("empty");
  });

  it("writes the type of logo with the word the prompt explains", () => {
    const board = boardOf(fx.project("agreed", [...fx.FOUNDATION_A, fx.LOGO_TYPE(true)]));
    expect(node(board, "logo-type").values.logoType).toBe("symbolPlusName");
    expect(node(board, "logo-mark").values.logoType).toBe("symbolPlusName");
    for (const word of ["`wordmark`", "`symbolPlusName`"])
      expect(CHAT_SYSTEM_PROMPT).toContain(word);
  });

  it("says ai-draft of a business node that holds a reading alone", () => {
    const saved: SavedBusiness = { ...bare, reading: reading(["situation.name"], "Bakery") };
    expect(node(boardOf(saved), "situation")).toMatchObject({
      status: "ai-draft",
      values: { aiDraftName: "Bakery" },
      missing: ["industry", "website"],
    });
  });

  it("shows no draft beside an answer", () => {
    const saved: SavedBusiness = { ...fx.DONE, brandDraft: brandDraft("idea") };
    const board = boardOf(saved);
    expect(JSON.stringify(board)).not.toContain("aiDraft");
  });

  it("says skipped of a skipped positioning, though the value answer is there", () => {
    const positioning = node(boardOf(fx.SKIPPED), "positioning");
    expect(positioning).toMatchObject({ status: "skipped", missing: ["statement"] });
    expect(positioning.values.value).toBe("v");
  });

  it("marks the form's name as not saved", () => {
    expect(node(boardOf(bare), "name").values).toEqual({ workingName: "คลินิกฟัน", saved: false });
  });

  it("sends the logo mark as counts and the frame's words, with no draft id", () => {
    const saved: SavedBusiness = {
      ...fx.DONE,
      logo: { newest: ROUND, picked: null },
    };
    const logo = node(boardOf(saved), "logo-mark");
    expect(logo.status).toBe("ai-draft");
    expect(logo.values).toMatchObject({
      drafts: ROUND.drafts.length,
      picked: false,
      workingName: "ORIVILO",
      coreIdea: fx.IDEA_TEXT,
    });
    const text = JSON.stringify(logo);
    for (const d of ROUND.drafts) expect(text).not.toContain(d.id);
    expect(text).not.toContain(ROUND.id);
  });
});

// ORV-388: what AI can change now, and what is out of date.
describe("the changes on the board", () => {
  const marks = (saved: SavedBusiness) => {
    const board = boardOf(saved);
    return {
      change: Object.fromEntries(board.flatMap((n) => (n.change ? [[n.id, n.change]] : []))),
      outOfDate: board.filter((n) => n.outOfDate).map((n) => n.id),
    };
  };
  const all = {
    positioning: "text",
    "identity-frame": "text",
    "core-idea": "text",
    "logo-mark": "pictures",
  };

  it("names the four nodes that AI can change, drafted or answered", () => {
    expect(CHAT_BOARD_VERSION).toBe("chat-board-2");
    expect(marks(AFTER_RUN)).toEqual({ change: all, outOfDate: [] });
    expect(marks(ALL_ANSWERED)).toEqual({ change: all, outOfDate: [] });
  });

  it("leaves both keys out where they say nothing", () => {
    expect(marks(bare)).toEqual({ change: {}, outOfDate: [] });
    for (const n of boardOf(bare)) {
      expect(Object.keys(n)).toEqual(["id", "status", "values", "missing", "waitsFor"]);
    }
  });

  it("says what is out of date, a draft and an answer", () => {
    const axes = { playful: 100, expressive: 25, structured: 75, warm: 75, premium: 50 } as const;
    expect(marks(withPersonality(AFTER_RUN, { axes })).outOfDate).toEqual(["core-idea"]);
    expect(marks(withIdea(ALL_ANSWERED, "two")).outOfDate).toEqual(["logo-mark"]);
    // A positioning of older answers.
    expect(marks(chosen(AFTER_RUN, "A", fx.OLDER)).outOfDate).toContain("positioning");
  });

  it("keeps both keys on a node whose long answers are cut", () => {
    const cut = boardOf(largest()).filter((n) => n.cut);
    expect(cut.map((n) => n.id)).toContain("identity-frame");
    expect(cut.find((n) => n.id === "identity-frame")?.change).toBe("text");
  });
});

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const span = (text: string) => ({ answer: "idea" as const, start: 0, end: text.length, text });

const positioningDraft = (statement: string): StoredDraft => ({
  id: uuid(1),
  job: "positioning-draft",
  intakeId: fx.NEWEST,
  modelId: "model-positioning",
  adapter: { id: "a", version: "1" },
  promptVersion: "p",
  options: [1, 2, 3].map((n) => ({ statement: `${n}${statement}`, quotes: [span("quoted")] })),
});

const brandDraft = (statement: string): StoredBrandDraft => ({
  id: uuid(2),
  job: BRAND_DRAFT_JOB,
  intakeId: fx.NEWEST,
  modelId: "model-brand",
  adapter: { id: "a", version: "1" },
  promptVersion: "p",
  options: [1, 2, 3].map((n) => ({ statement: `${n}${statement}`, quotes: [span("quoted")] })),
  brand: {
    personality: {
      words: ["draftword1", "draftword2", "draftword3"],
      never: "draftnever",
      axes: { playful: 0, expressive: 25, structured: 50, warm: 75, premium: 100 },
    },
    on: { positioning: null, personality: null },
  },
});

/** A model record with a reading on each of the given fields. Only what the view reads. */
const reading = (targets: string[], value: string): BusinessReading =>
  ({
    method: "model",
    job: "business-read",
    intakeId: fx.NEWEST,
    modelId: "model-read",
    adapter: { id: "a", version: "1" },
    promptVersion: "p",
    items: targets.map((target, i) => ({
      id: `item-${i}`,
      reading: { target, value: { text: value } },
      confidence: { value: 0.91 },
      belowFloor: false,
      flags: [],
      basedOn: [],
    })),
    // The view reads only these members of an item; the full evidence form is not needed here.
  }) as unknown as BusinessReading;

describe("AI text on the board", () => {
  it("is under keys that start with aiDraft, at most 300 characters, and only where no answer is", () => {
    const saved: SavedBusiness = {
      ...fx.project("open", [], { idea: "i", value: "v" }),
      reading: reading(["business-core.offer", "business-core.why"], "w".repeat(900)),
    };
    const core = node(boardOf(saved), "business-core");
    expect(core.values.offer).toBe("i");
    expect(core.values).not.toHaveProperty("aiDraftOffer");
    expect(core.values.aiDraftWhy).toBe("w".repeat(300));
  });

  it("shows drafts as AI drafts, with no model id, quote or confidence", () => {
    const saved: SavedBusiness = {
      ...fx.project("open", [], { idea: "i", value: "v" }),
      positioning: {
        intakeId: fx.NEWEST,
        choice: fx.choice("written", fx.OLDER),
        draft: positioningDraft("pos"),
      },
      brandDraft: brandDraft("idea"),
      reading: reading(["business-core.why"], "because"),
    };
    const board = boardOf(saved);
    expect(node(board, "positioning")).toMatchObject({ status: "ai-draft" });
    expect(node(board, "positioning").values).toMatchObject({
      aiDraftStatement1: "1pos",
      earlierStatement: fx.STATEMENT,
    });
    expect(node(board, "positioning").missing).toContain("statement");
    const text = JSON.stringify(board);
    for (const secret of ["model-positioning", "model-brand", "model-read", "quoted", "0.91"]) {
      expect(text).not.toContain(secret);
    }
  });

  it("is ai-draft where nobody answered and a draft waits", () => {
    const saved: SavedBusiness = {
      ...fx.project("agreed", [], { idea: "i", value: "v" }),
      brandDraft: brandDraft("idea"),
    };
    const board = boardOf(saved);
    expect(node(board, "identity-frame")).toMatchObject({ status: "ai-draft" });
    expect(node(board, "identity-frame").values).toEqual({
      aiDraftWords: "draftword1, draftword2, draftword3",
      aiDraftNever: "draftnever",
      aiDraftPlayful: 1,
      aiDraftExpressive: 2,
      aiDraftStructured: 3,
      aiDraftWarm: 4,
      aiDraftPremium: 5,
    });
  });
});

// ORV-385 comment 11580: what the board shows is what the chat is told, for the states a run leaves.
describe("the drafts of a run", () => {
  const afterRun = (choice: StoredChoice | null): SavedBusiness => {
    const draft = brandDraft("idea");
    const saved: SavedBusiness = {
      ...fx.OPEN_FIRST,
      positioning: { intakeId: fx.NEWEST, choice, draft: positioningDraft("pos") },
      brandDraft: {
        ...draft,
        brand: { ...draft.brand, on: { positioning: "1pos", personality: null } },
      },
    };
    return { ...saved, logo: { newest: fx.logoRound(fx.readyFrameOf(saved)), picked: null } };
  };
  const foundationOf = (saved: SavedBusiness) =>
    Object.fromEntries(
      boardOf(saved)
        .slice(4)
        .map(({ id, status, waitsFor }) => [id, [status, ...waitsFor]]),
    );
  /** What the nodes made by rule or from the form hold, before and after the positioning is agreed. */
  const expectDraftedValues = (board: ChatBoard) => {
    expect(node(board, "architecture").values).toEqual({ architecture: "single" });
    expect(node(board, "name").values).toEqual({ workingName: "คลินิกฟัน", saved: false });
    expect(node(board, "logo-type").values).toEqual({ logoType: "symbolPlusName" });
    // The words the pictures were drawn from stand on their own nodes, as drafts.
    expect(node(board, "logo-mark").values).toEqual({ drafts: 4, picked: false });
    expect(node(board, "color")).toMatchObject({
      values: {
        signature: expect.any(String),
        neutral: expect.any(String),
        canvas: expect.any(String),
      },
      missing: ["lineup"],
    });
    expect(node(board, "typography")).toMatchObject({
      values: { readingFace: "Sarabun, Inter", displayFace: "Anuphan, Inter" },
      missing: ["scripts"],
    });
  };

  it("are drafts right after it, and wait for what has to be agreed first", () => {
    const saved = afterRun(null);
    expect(foundationOf(saved)).toEqual({
      positioning: ["ai-draft"],
      "identity-frame": ["ai-draft", "positioning"],
      architecture: ["rule", "positioning"],
      name: ["person", "positioning"],
      "core-idea": ["ai-draft", "positioning"],
      "logo-type": ["rule", "positioning"],
      "logo-mark": ["ai-draft", "positioning", "core-idea"],
      color: ["rule", "positioning"],
      typography: ["rule", "positioning"],
    });
    expectDraftedValues(boardOf(saved));
  });

  it("wait for the positioning no more once it is agreed", () => {
    const agreed = {
      ...fx.choice("written", fx.NEWEST),
      statement: "1pos",
    } as StoredChoice;
    const saved = afterRun(agreed);
    expect(foundationOf(saved)).toEqual({
      positioning: ["person"],
      "identity-frame": ["ai-draft"],
      architecture: ["rule"],
      name: ["person"],
      "core-idea": ["ai-draft"],
      "logo-type": ["rule"],
      "logo-mark": ["ai-draft", "core-idea"],
      color: ["rule"],
      typography: ["rule"],
    });
    expectDraftedValues(boardOf(saved));
  });

  // The board the recorded answers rest on: nothing of it moves with the drafts above.
  it("change nothing on a board where everything is answered", () => {
    const picked: SavedBusiness = {
      ...fx.DONE,
      logo: { newest: ROUND, picked: fx.logoPick(ROUND) },
    };
    const nothing = { waitsFor: [] };
    expect(boardOf(picked).slice(4)).toEqual([
      {
        id: "positioning",
        status: "person",
        values: { value: "v", statement: fx.STATEMENT },
        missing: [],
        change: "text",
        ...nothing,
      },
      {
        id: "identity-frame",
        status: "person",
        values: {
          person: fx.PERSON,
          playful: 4,
          expressive: 4,
          structured: 4,
          warm: 4,
          premium: 4,
        },
        missing: ["never"],
        change: "text",
        ...nothing,
      },
      {
        id: "architecture",
        status: "rule",
        values: { subBrands: false, architecture: "single" },
        missing: [],
        ...nothing,
      },
      {
        id: "name",
        status: "person",
        values: { workingName: "ORIVILO" },
        missing: [],
        ...nothing,
      },
      {
        id: "core-idea",
        status: "person",
        values: { remember: fx.REMEMBER, coreIdea: fx.IDEA_TEXT },
        missing: [],
        change: "text",
        ...nothing,
      },
      {
        id: "logo-type",
        status: "rule",
        values: { appIcon: false, logoType: "wordmark" },
        missing: [],
        ...nothing,
      },
      {
        id: "logo-mark",
        status: "person",
        values: {
          drafts: 4,
          picked: true,
          logoType: "wordmark",
          workingName: "ORIVILO",
          coreIdea: fx.IDEA_TEXT,
          signature: "lime",
          displayStyle: "loopless",
        },
        missing: [],
        change: "pictures",
        ...nothing,
      },
      {
        id: "color",
        status: "rule",
        values: {
          signature: "lime",
          neutral: "warm",
          canvas: "soft",
          lineup: STAND_IN_LINEUP.map((c) => `${c.name} ${c.hex}`).join("; "),
          crowded: "ink, orange, violet",
        },
        missing: [],
        ...nothing,
      },
      {
        id: "typography",
        status: "rule",
        values: {
          scripts: "thai-latin",
          readingFace: "Sarabun, Inter",
          displayFace: "Anuphan, Inter",
        },
        missing: [],
        ...nothing,
      },
    ]);
  });
});

// The bound. A quote takes two characters in JSON, the most a character left on the board can take.
const full = (n: number) => '"'.repeat(n);
const site = `https://a.example/${"p".repeat(2030)}`;
const answers = Object.fromEntries(BUSINESS_ANSWER_KEYS.map((key) => [key, full(2000)]));
const largestIntake = { ...answers, website: site };
const lineup = Array.from({ length: 20 }, (_, i) => ({
  name: `${String(i).padStart(2, "0")}${full(58)}`,
  hex: "#112233",
}));
const largest = (): SavedBusiness => ({
  project: { id: "PROJECT-ID-MARK", name: full(120), createdAt: fx.at },
  intake: storedIntakeSchema.parse({ version: "intake-1", ...largestIntake }),
  positioning: {
    intakeId: fx.NEWEST,
    choice: { ...fx.choice("written", fx.OLDER), statement: full(300) } as never,
    draft: positioningDraft(full(299)),
  },
  brandDraft: brandDraft(full(299)),
  foundation: [
    fx.entry({
      id: "p",
      node: "identity-frame",
      kind: "given",
      payload: { axes: fx.AXES, person: full(2000), never: full(2000) },
      createdAt: fx.at,
    }),
    fx.ARCHITECTURE(false),
    fx.NAME(full(60)),
    fx.entry({
      id: "i",
      node: "core-idea",
      kind: "written",
      payload: { statement: full(300), remember: full(2000) },
      createdAt: fx.at,
    }),
    fx.LINEUP(lineup),
    ...fx.VISUAL.slice(1),
  ],
  logo: { newest: ROUND, picked: null },
});

describe("the bound", () => {
  it("is needed: the largest project's text alone is over it", () => {
    const given = largest().intake;
    expect(JSON.stringify(given).length).toBeGreaterThan(24_000);
  });

  it.each<ChatNodeId | null>([null, "audience", "identity-frame", "color"])(
    "holds the largest board within 24,000 characters, scope %s",
    (scope) => {
      expect(CHAT_BOARD_MAX_CHARS).toBe(24_000);
      expect(JSON.stringify(boardOf(largest(), scope)).length).toBeLessThanOrEqual(24_000);
    },
  );

  it("cuts form answers outside the scope to 500 characters first, and keeps the scope's", () => {
    // Over the bound by the answers outside `audience`, and within it once they are cut.
    const saved = fx.project("open", [], largestIntake);
    const board = boardOf(saved, "audience");
    expect(node(board, "audience").values.customers).toBe(full(2000));
    expect(node(board, "audience").cut).toBeUndefined();
    expect(node(board, "business-core")).toMatchObject({ cut: true });
    expect(node(board, "business-core").values.offer).toBe(full(500));
    expect(JSON.stringify(board).length).toBeLessThanOrEqual(24_000);
  });

  it("cuts the scope's answers too when it is still over", () => {
    // No stored project reaches this today; the view is made longer than the schemas allow.
    const view = toBusinessView(largest());
    for (const n of view.nodes) {
      for (const f of n.fields) {
        if (f.field === "audience.customers") f.answer = { text: full(20_000), from: "customers" };
      }
    }
    const board = chatBoardOf(view, "audience");
    expect(node(board, "audience")).toMatchObject({ cut: true });
    expect(node(board, "audience").values.customers).toBe(full(500));
    expect(JSON.stringify(board).length).toBeLessThanOrEqual(24_000);
  });

  it("cuts nothing on a board within the bound", () => {
    const board = boardOf(fx.project("open", [], { idea: full(2000), value: "v" }));
    expect(node(board, "business-core").values.offer).toBe(full(2000));
    expect(board.some((n) => n.cut)).toBe(false);
  });

  it("drops control characters and half letters, which would grow in JSON", () => {
    const dirty = `a\u0001\u0007\u007f\tb\ud800c\udc00d\ne 😀`;
    const board = boardOf(fx.project("open", [], { idea: dirty }));
    expect(node(board, "business-core").values.offer).toBe("a bcd\ne 😀");
  });

  it("does not split a letter when it cuts", () => {
    // 499 characters, then a letter of two units across the cut.
    const idea = `${"a".repeat(499)}${"😀".repeat(700)}`;
    const saved = fx.project("open", [], { ...largestIntake, idea: idea.slice(0, 1899) });
    expect(node(boardOf(saved), "business-core").values.offer).toBe("a".repeat(499));
  });

  it("holds no project id, email, draft id, entry id or date", () => {
    const saved: SavedBusiness = {
      ...largest(),
      project: { id: "PROJECT-ID-MARK", name: "n", createdAt: fx.at },
    };
    const text = JSON.stringify(boardOf(saved));
    for (const mark of ["PROJECT-ID-MARK", "00000000-0000", "person@", fx.at, ROUND.id]) {
      expect(text).not.toContain(mark);
    }
  });
});
