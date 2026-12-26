import { describe, expect, it, vi } from "vitest";
import { STAND_IN_LINEUP } from "../color-fixtures";
import type { Complete } from "../llm-interpreter";
import {
  DONE_STATES,
  GUIDEBOOK_FOUNDATION,
  GUIDEBOOK_HYPOTHESIS,
  GUIDEBOOK_LEAD,
  GUIDEBOOK_NOT_HELD,
  GUIDEBOOK_QUESTIONS,
  GUIDEBOOK_VISUAL,
  guidebookOf,
  TYPOGRAPHY_RULE,
  type Guidebook,
  type GuidebookItem,
} from "./guidebook";
import guidebookSource from "./guidebook.ts?raw";
import {
  at,
  NEWEST,
  STATEMENT,
  PERSON,
  IDEA,
  IDEA_TEXT,
  REMEMBER,
  PERSONALITY,
  PERSONALITY_SKIPPED,
  entry,
  ARCHITECTURE,
  NAME,
  NO_COLOUR,
  TYPOGRAPHY,
  LOGO_TYPE,
  project,
  DONE,
  logoPick,
  logoRound,
  LOGO_MODEL,
  readyFrameOf,
  withLogo,
  OPEN_FIRST,
  OPEN_SECOND,
  SKIPPED,
  SKIPPED_FOUNDATION,
  SKIPPED_STEPS,
  STALE,
  WAITING_VISUAL,
  EMPTY_VALUE,
  SKIPPED_PARTLY,
  FOUNDATION_A,
  VISUAL,
} from "./guidebook-fixtures";
import { storedEntrySchema, type StoredEntry } from "./foundation";
import { storedIntakeSchema } from "./intake";
import type { StoredChoice, StoredDraft } from "./positioning";
import { PROXY_QUESTIONS, START_QUESTIONS } from "./questions";
import { BUSINESS_READ_MODEL, modelReading, readBusiness } from "./read";
import {
  FIXTURE_ANSWER,
  FIXTURE_INTAKE,
  FIXTURE_INTAKE_ID,
  FIXTURE_SAVED_AT,
} from "./read-fixtures";
import { toBusinessView, type BusinessView, type SavedBusiness } from "./view";

// ORV-302 tech notes section 13, T1 to T13 and T33 to T35; spec rows 1 to 12 and 17 to 19, W2, W3.
// Fixtures are `SavedBusiness` values run through `toBusinessView`, then `guidebookOf`. Stand-in
// names and statements only; none is a real brand.

const viewOf = toBusinessView;
const gb = (s: SavedBusiness): Guidebook => guidebookOf(toBusinessView(s));
const items = (g: Guidebook): GuidebookItem[] => [...g.foundation, ...g.visual];
const itemOf = (g: Guidebook, id: GuidebookItem["id"]): GuidebookItem => {
  const found = items(g).find((i) => i.id === id);
  if (found === undefined) throw new Error(`no item ${id}`);
  return found;
};

/** The model reading of the board's own fixture, so a test can see it is never carried. */
const { createHash } = (await vi.importActual("node:crypto")) as {
  createHash(a: "sha256"): { update(s: string, e: "utf8"): { digest(e: "hex"): string } };
};
const sha256Text = (t: string): string => createHash("sha256").update(t, "utf8").digest("hex");
const ANSWERS = Object.fromEntries(
  Object.entries(FIXTURE_INTAKE).filter(([key]) => key !== "projectName"),
) as Omit<typeof FIXTURE_INTAKE, "projectName">;
const complete: Complete = () => Promise.resolve(JSON.stringify(FIXTURE_ANSWER));
const { items: readItems } = await readBusiness(
  { intake: ANSWERS, intakeId: FIXTURE_INTAKE_ID, savedAt: FIXTURE_SAVED_AT },
  { complete, sha256Text, model: BUSINESS_READ_MODEL },
);
const WITH_READING: SavedBusiness = {
  ...DONE,
  intake: storedIntakeSchema.parse({ version: "intake-1", ...ANSWERS }),
  reading: modelReading(FIXTURE_INTAKE_ID, BUSINESS_READ_MODEL, readItems),
};

const DONE_ROUND = logoRound(readyFrameOf(DONE));

/** Every fixture of PR 1, by the row it serves. */
const FIXTURES: Array<[string, SavedBusiness]> = [
  ["row 1 and 2, the done project", DONE],
  ["row 4, an open positioning", OPEN_FIRST],
  ["row 4, an open positioning with an architecture and a name", OPEN_SECOND],
  ["row 5, positioning skipped", SKIPPED],
  ["W2 case A, positioning skipped, foundation only", SKIPPED_FOUNDATION],
  ["row 6, three skipped steps", SKIPPED_STEPS],
  ["row 7, positioning out of date", STALE],
  ["row 18, the visual items wait", WAITING_VISUAL],
  ["row 19, a partly colour on a skipped positioning", SKIPPED_PARTLY],
  ["open question 11, an empty value answer", EMPTY_VALUE],
  ["a model reading on the board", WITH_READING],
  ["ORV-339 row 26, a round and no pick", withLogo(DONE, { newest: DONE_ROUND, picked: null })],
];

/** A pick holds its model id by design, so it stays out of the lists that forbid one. */
const PICK_FIXTURE: [string, SavedBusiness] = [
  "ORV-339 row 26, a pick",
  withLogo(DONE, { newest: DONE_ROUND, picked: logoPick(DONE_ROUND, 3) }),
];

/** The spec's W2 print: each step with the items resting on it, or "none". */
const printW2 = (g: Guidebook): string =>
  g.unconfirmed.length === 0
    ? "none"
    : g.unconfirmed
        .map((s) => `${s.id}=${s.restingOn.map((r) => `${r.id}:${r.mark}`).join(",") || "none"}`)
        .join(" ");

const W3 = "audit,verbal,look-feel,expression-kit,ip-screen,touchpoints,validation,launch";

describe("sections and their order", () => {
  it("lists the lead, the foundation and the visual items in the order of the spec", () => {
    const g = gb(DONE);
    expect(GUIDEBOOK_LEAD).toEqual(["situation", "business-core", "audience", "competitive-frame"]);
    expect(GUIDEBOOK_FOUNDATION).toEqual([
      "positioning",
      "identity-frame",
      "architecture",
      "name",
      "core-idea",
    ]);
    expect(GUIDEBOOK_VISUAL).toEqual(["logo-type", "logo-mark", "color", "typography"]);
    expect(g.lead.map((l) => l.id)).toEqual([...GUIDEBOOK_LEAD]);
    expect(g.foundation.map((i) => i.id)).toEqual([
      "positioning",
      "identity-frame",
      "architecture",
      "name",
      "core-idea",
    ]);
    expect(g.visual.map((i) => i.id)).toEqual(["logo-type", "logo-mark", "color", "typography"]);
  });

  it("has no skipped step, the eight nodes not held, and the method rule-based", () => {
    const g = gb(DONE);
    expect(g.unconfirmed).toEqual([]);
    expect(g.notHeld.join(",")).toBe(W3);
    expect(g.method).toBe("rule-based");
    expect(g.projectName).toBe("คลินิกฟัน");
    expect(g.savedAt).toBe(at);
  });

  it("derives logo type, colour and typography on the done project", () => {
    const g = gb(DONE);
    for (const id of ["logo-type", "color", "typography"] as const) {
      expect(itemOf(g, id)).toMatchObject({ status: "done", state: "derived", method: "rule" });
    }
  });
});

describe("every done item carries its value, its method and its labels", () => {
  it("gives the foundation items their methods, rule ids and hypothesis labels", () => {
    const g = gb(DONE);
    expect(g.foundation.map((i) => `${i.id} ${i.status} ${i.state} ${i.method}`)).toEqual([
      "positioning done agreed person",
      "identity-frame done given person",
      "architecture done derived rule",
      "name done given person",
      "core-idea done agreed person",
    ]);
    expect(g.foundation.filter((i) => i.rules.length > 0).map((i) => [i.id, i.rules])).toEqual([
      ["architecture", ["architecture-derive-1"]],
    ]);
    expect(g.foundation.filter((i) => i.hypothesis !== null).map((i) => i.id)).toEqual([
      "identity-frame",
    ]);
    expect(itemOf(g, "identity-frame").hypothesis).toBe("business.identity.hypothesis");
  });

  it("copies the values the view shows, a missing optional answer as null", () => {
    const g = gb(DONE);
    expect(itemOf(g, "positioning").value).toEqual({
      id: "positioning",
      statement: { text: STATEMENT, label: "business.positioning.by.own", modelId: null },
    });
    expect(itemOf(g, "identity-frame").value).toEqual({
      id: "identity-frame",
      person: PERSON,
      never: null,
      axes: [
        { axis: "playful", value: 75, point: 4 },
        { axis: "expressive", value: 75, point: 4 },
        { axis: "structured", value: 75, point: 4 },
        { axis: "warm", value: 75, point: 4 },
        { axis: "premium", value: 75, point: 4 },
      ],
      by: { label: "business.positioning.by.own" },
    });
    expect(itemOf(g, "architecture").value).toEqual({
      id: "architecture",
      derived: { key: "business.architecture.single", rule: "architecture-derive-1" },
    });
    expect(itemOf(g, "name").value).toEqual({ id: "name", name: "ORIVILO" });
    expect(itemOf(g, "core-idea").value).toEqual({
      id: "core-idea",
      statement: { text: IDEA_TEXT, label: "business.positioning.by.own" },
      remember: REMEMBER,
    });
  });

  it("shows no mark on any item of the done project", () => {
    for (const i of items(gb(DONE))) {
      expect([i.id, i.restsOn, i.unchecked, i.waitingFor]).toEqual([i.id, [], [], []]);
    }
  });
});

/** The value fields a view node holds for each guidebook value arm, written out by hand. */
function viewValue(node: Exclude<BusinessView["foundation"][number], { id: "verbal" }>): unknown {
  switch (node.id) {
    case "identity-frame":
      return { person: node.person, never: node.never, axes: node.axes, by: node.by };
    case "architecture":
      return { derived: node.value };
    case "name":
      return { name: node.name };
    case "core-idea":
      return { statement: node.statement, remember: node.remember };
    case "logo-type":
      return { decision: node.decision };
    case "logo-mark":
      return {
        draftId: node.pick?.draftId,
        modelId: node.pick?.modelId,
        promptVersion: node.pick?.promptVersion,
        frame: node.pick?.frame,
        madeWithout: node.pick?.frame.madeWithout,
      };
    case "color": {
      const { carried } = node;
      const colour =
        carried === null || carried.from === "draft"
          ? null
          : {
              from: carried.from,
              name: carried.name,
              hex: carried.hex,
              palette: carried.palette,
            };
      return { colour, decisions: node.decisions, points: node.points };
    }
    case "typography":
      return { faces: node.faces };
  }
}

describe("the guidebook and the board agree", () => {
  it.each([...FIXTURES.filter(([, s]) => s !== WITH_READING), PICK_FIXTURE])(
    "%s: every state, mark and value is the view's",
    (_name, s) => {
      const view = viewOf(s);
      const g = guidebookOf(view);
      // The words are not in the guidebook (`GUIDEBOOK_NOT_HELD`).
      for (const node of view.foundation) {
        if (node.id === "verbal") continue;
        const item = itemOf(g, node.id);
        expect([item.id, item.state, item.waitingFor, item.restsOn, item.unchecked]).toEqual([
          node.id,
          node.state,
          node.waitingFor,
          node.restsOn,
          node.unchecked,
        ]);
        if (item.status === "done") {
          const { id, ...fields } = item.value;
          expect([id, fields]).toEqual([node.id, viewValue(node)]);
        }
      }
      const positioning = view.nodes.find((n) => n.id === "positioning");
      const item = itemOf(g, "positioning");
      expect(item.state).toBe(positioning?.state);
      if (item.status === "done" && item.value.id === "positioning") {
        expect(item.value.statement).toEqual(view.positioning.statement);
      }
      for (const l of g.lead) {
        expect(l.state).toBe(view.nodes.find((n) => n.id === l.id)?.state);
      }
    },
  );

  it("covers a skipped personality that the marks keep out of 'rests on'", () => {
    const view = viewOf(SKIPPED_STEPS);
    const node = view.foundation.find((n) => n.id === "identity-frame");
    // The result names the skip, the view's line does not: the guidebook copies the line.
    expect(node?.result.provisionalOn).toEqual(["positioning"]);
    expect(node?.restsOn).toEqual([]);
    expect(itemOf(guidebookOf(view), "identity-frame").restsOn).toEqual([]);
  });
});

describe("open stays open", () => {
  it("gives a positioning with no choice its question and no statement, and waits the rest", () => {
    const g = gb(OPEN_FIRST);
    const positioning = itemOf(g, "positioning");
    expect(positioning).toMatchObject({
      status: "open",
      state: "proposed",
      questions: ["business.question.only"],
      value: null,
    });
    for (const id of ["identity-frame", "architecture", "name", "core-idea"] as const) {
      expect(itemOf(g, id)).toMatchObject({
        status: "open",
        state: "waiting",
        waitingFor: ["positioning"],
        value: null,
      });
    }
  });

  it("holds no answer under a waiting architecture and keeps a given name unchecked", () => {
    const g = gb(OPEN_SECOND);
    const architecture = itemOf(g, "architecture");
    expect(architecture).toMatchObject({
      status: "open",
      state: "waiting",
      waitingFor: ["positioning"],
      value: null,
    });
    expect(Object.keys(architecture)).not.toContain("subBrands");
    expect(JSON.stringify(architecture)).not.toContain("subBrands");
    expect(itemOf(g, "name")).toMatchObject({
      status: "done",
      state: "given",
      unchecked: ["positioning"],
    });
  });

  it("waits the three visual items for positioning in both projects", () => {
    for (const s of [OPEN_FIRST, OPEN_SECOND]) {
      const g = gb(s);
      for (const id of ["logo-type", "color", "typography"] as const) {
        expect(itemOf(g, id)).toMatchObject({
          status: "open",
          state: "waiting",
          waitingFor: ["positioning"],
          value: null,
          notes: [],
          questions: [],
        });
      }
    }
  });

  it("carries a value on no open item of any fixture", () => {
    for (const [, s] of FIXTURES) {
      for (const i of items(gb(s))) {
        if (i.status === "open") {
          expect([i.id, i.value, i.method, i.rules, i.hypothesis]).toEqual([
            i.id,
            null,
            null,
            [],
            null,
          ]);
        }
      }
    }
  });
});

describe("a skipped step is listed with what rests on it, and clears once answered", () => {
  it("lists W2 case D: positioning with the seven items resting on it", () => {
    const g = gb(SKIPPED);
    expect(printW2(g)).toBe(
      "positioning=identity-frame:unchecked,architecture:restsOn,name:unchecked,core-idea:unchecked,logo-type:restsOn,color:restsOn,typography:restsOn",
    );
    expect(g.unconfirmed).toEqual([
      {
        id: "positioning",
        questions: ["business.question.only"],
        restingOn: [
          { id: "identity-frame", mark: "unchecked" },
          { id: "architecture", mark: "restsOn" },
          { id: "name", mark: "unchecked" },
          { id: "core-idea", mark: "unchecked" },
          { id: "logo-type", mark: "restsOn" },
          { id: "color", mark: "restsOn" },
          { id: "typography", mark: "restsOn" },
        ],
      },
    ]);
    expect(itemOf(g, "positioning")).toMatchObject({
      state: "skipped",
      status: "open",
      value: null,
    });
  });

  it("lists W2 case A: the partly colour counts as done and rests on the skipped positioning", () => {
    expect(printW2(gb(SKIPPED_FOUNDATION))).toBe(
      "positioning=identity-frame:unchecked,architecture:restsOn,name:unchecked,core-idea:unchecked,color:restsOn",
    );
  });

  it("lists nothing in case E once the positioning is written, and no item keeps a mark", () => {
    const g = gb(DONE);
    expect(printW2(g)).toBe("none");
    expect(g.unconfirmed).toEqual([]);
    for (const i of items(g)) expect([i.id, i.restsOn, i.unchecked]).toEqual([i.id, [], []]);
  });
});

describe("every skipped step the marks see is listed", () => {
  it("lists W2 case B in node number order", () => {
    const g = gb(SKIPPED_STEPS);
    expect(printW2(g)).toBe(
      "positioning=architecture:restsOn,name:unchecked identity-frame=none core-idea=none",
    );
    expect(g.unconfirmed.map((s) => s.id)).toEqual(["positioning", "identity-frame", "core-idea"]);
    expect(g.unconfirmed.map((s) => s.questions)).toEqual([
      ["business.question.only"],
      ["business.question.person", "business.question.never"],
      ["business.question.remember"],
    ]);
    expect(itemOf(g, "identity-frame")).toMatchObject({
      state: "skipped",
      questions: ["business.question.person", "business.question.never"],
      value: null,
    });
    expect(itemOf(g, "core-idea")).toMatchObject({
      state: "skipped",
      questions: ["business.question.remember"],
      value: null,
    });
  });
});

describe("an out-of-date positioning is open, not skipped", () => {
  it("lists W2 case C as empty", () => {
    expect(printW2(gb(STALE))).toBe("none");
  });

  it("holds the stale note, the question and no statement", () => {
    const g = gb(STALE);
    const positioning = itemOf(g, "positioning");
    expect(positioning).toMatchObject({
      status: "open",
      notes: [{ key: "business.positioning.stale" }],
      questions: ["business.question.only"],
      value: null,
    });
    expect(JSON.stringify(positioning)).not.toContain(STATEMENT);
  });

  it("waits the logo type and keeps colour and typography with an unchecked mark", () => {
    const g = gb(STALE);
    expect(itemOf(g, "logo-type")).toMatchObject({
      status: "open",
      state: "waiting",
      waitingFor: ["positioning"],
    });
    for (const id of ["color", "typography"] as const) {
      expect(itemOf(g, id)).toMatchObject({
        status: "done",
        state: "derived",
        unchecked: ["positioning"],
      });
    }
  });
});

describe("what the guidebook does not hold", () => {
  it("is the eight nodes of W3 on every fixture", () => {
    expect(GUIDEBOOK_NOT_HELD.join(",")).toBe(W3);
    for (const [, s] of FIXTURES) expect(gb(s).notHeld.join(",")).toBe(W3);
  });
});

const AI_KEYS = [
  "evidence.fromModel",
  "strategy.draftedOptions",
  "business.positioning.draftedBy",
  "business.positioning.by.picked",
  "business.positioning.by.edited",
  "logo-mark.draftLabel",
];

/** Every string, every key and every `modelId` value of a guidebook's JSON, for T9 and T37. */
const claimsOf = (json: string): { strings: string[]; keys: string[]; modelIds: unknown[] } => {
  const strings: string[] = [];
  const keys: string[] = [];
  const modelIds: unknown[] = [];
  // `faces.reading` is the typography role "reading text", not the model's reading: it is the
  // one `reading` key the guidebook may hold, so its path is told apart.
  const walk = (v: unknown, parent: string): void => {
    if (typeof v === "string") strings.push(v);
    else if (Array.isArray(v)) v.forEach((x) => walk(x, parent));
    else if (v !== null && typeof v === "object") {
      for (const [k, inner] of Object.entries(v)) {
        keys.push(parent === "faces" ? `faces.${k}` : k);
        if (k === "modelId") modelIds.push(inner);
        walk(inner, k);
      }
    }
  };
  walk(JSON.parse(json), "");
  return { strings, keys, modelIds };
};

describe("no AI label, no claim", () => {
  it.each(FIXTURES)("%s: the data holds no AI key, reading or model id", (_name, s) => {
    const g = gb(s);
    const json = JSON.stringify(g);
    for (const key of AI_KEYS) expect(json).not.toContain(key);
    const { strings, keys, modelIds } = claimsOf(json);
    expect(modelIds.every((m) => m === null)).toBe(true);
    expect(keys).not.toContain("readings");
    expect(keys).not.toContain("reading");
    const lines = [...PROXY_QUESTIONS, ...START_QUESTIONS].flatMap((q) => [q.en, q.th]);
    for (const text of strings) expect(lines).not.toContain(text);
    expect(json).not.toContain(BUSINESS_READ_MODEL);
  });

  it("sees the model reading on the board it copies from", () => {
    const view = viewOf(WITH_READING);
    expect(view.reading).toMatchObject({ status: "model" });
    expect(JSON.stringify(view)).toContain(BUSINESS_READ_MODEL);
  });
});

// ORV-307, T36 and T37 (spec rows 20 and 21). ORV-292's real view: a saved project holding a stored
// draft of three options, run through `toBusinessView`, then `guidebookOf`. Stand-in text and a
// stand-in model id; no model is called.
const DRAFT_INTAKE = { idea: "คั่วเองที่ขายเมล็ดกาแฟ", value: "คั่วสดทุกสัปดาห์" };
const DRAFT_MODEL = "anthropic/claude-sonnet-5.5";
const OPTIONS = [
  "กาแฟคั่วสดสำหรับคนทำงานออฟฟิศ",
  "เมล็ดกาแฟคั่วใหม่ทุกสัปดาห์ถึงโต๊ะคุณ",
  "คั่วเองส่งตรงไม่ผ่านคนกลาง",
] as const;
const EDITED_STATEMENT = "เมล็ดกาแฟคั่วใหม่ถึงโต๊ะคุณทุกสัปดาห์";
const quote = (answer: keyof typeof DRAFT_INTAKE) => ({
  answer,
  start: 0,
  end: DRAFT_INTAKE[answer].length,
  text: DRAFT_INTAKE[answer],
});
const STORED_DRAFT: StoredDraft = {
  id: "d1",
  job: "positioning-draft",
  intakeId: NEWEST,
  modelId: DRAFT_MODEL,
  adapter: { id: "positioning-draft", version: "1" },
  promptVersion: "positioning-prompt-1",
  options: OPTIONS.map((statement) => ({ statement, quotes: [quote("idea"), quote("value")] })),
};
const draftChoice = (kind: "picked" | "edited" | null): StoredChoice | null =>
  kind === null
    ? null
    : {
        id: "c",
        intakeId: NEWEST,
        createdAt: at,
        kind,
        statement: kind === "picked" ? OPTIONS[1] : EDITED_STATEMENT,
        draftId: "d1",
        option: 2,
      };
const draftProject = (kind: "picked" | "edited" | null): SavedBusiness => ({
  project: { id: "p1", name: "คลินิกฟัน", createdAt: at },
  intake: storedIntakeSchema.parse({ version: "intake-1", ...DRAFT_INTAKE }),
  positioning: { intakeId: NEWEST, choice: draftChoice(kind), draft: STORED_DRAFT },
  // No entry while the draft waits, as `OPEN_FIRST`; the whole foundation once an option is chosen.
  foundation: kind === null ? [] : [...FOUNDATION_A, ...VISUAL],
});

describe("a draft is not a decision", () => {
  it("keeps a positioning that waits for a choice open, with no question, no value and no option text", () => {
    const saved = draftProject(null);
    expect(viewOf(saved).positioning.gate).toBe("awaiting-choice");
    const g = gb(saved);
    expect(itemOf(g, "positioning")).toMatchObject({
      status: "open",
      state: "awaitingChoice",
      questions: [],
      notes: [],
      value: null,
    });
    // The foundation items still wait for the positioning, as on a project with no draft.
    for (const id of ["identity-frame", "architecture", "name", "core-idea"] as const) {
      expect(itemOf(g, id)).toMatchObject({
        status: "open",
        state: "waiting",
        waitingFor: ["positioning"],
        value: null,
      });
    }
    const json = JSON.stringify(g);
    for (const option of OPTIONS) expect(json).not.toContain(option);
    expect(json).not.toContain(DRAFT_MODEL);
  });

  it("reads option 2 once picked, with the picked label and the draft's model id, and options 1 and 3 nowhere", () => {
    const g = gb(draftProject("picked"));
    expect(itemOf(g, "positioning")).toMatchObject({
      status: "done",
      method: "ai-draft-picked",
      value: {
        statement: {
          text: OPTIONS[1],
          label: "business.positioning.by.picked",
          modelId: DRAFT_MODEL,
        },
      },
    });
    const json = JSON.stringify(g);
    expect(json).toContain(OPTIONS[1]);
    expect(json).not.toContain(OPTIONS[0]);
    expect(json).not.toContain(OPTIONS[2]);
  });

  it("reads an edited choice with the edited label, the edited statement and the same model id", () => {
    const g = gb(draftProject("edited"));
    expect(itemOf(g, "positioning")).toMatchObject({
      status: "done",
      method: "ai-draft-picked",
      value: {
        statement: {
          text: EDITED_STATEMENT,
          label: "business.positioning.by.edited",
          modelId: DRAFT_MODEL,
        },
      },
    });
    const json = JSON.stringify(g);
    for (const option of OPTIONS) expect(json).not.toContain(option);
  });
});

describe("no AI label, the one exception", () => {
  const ROW_20: Array<[string, SavedBusiness, string | null]> = [
    ["a draft that waits for a choice", draftProject(null), null],
    ["option 2 picked", draftProject("picked"), "business.positioning.by.picked"],
    ["option 2 edited", draftProject("edited"), "business.positioning.by.edited"],
  ];

  it.each(ROW_20)(
    "%s: T9's checks hold, bar the label and model id of the picked statement",
    (_name, s, label) => {
      const json = JSON.stringify(gb(s));
      // The exception is exactly one label and one model id, on the positioning statement.
      expect(json.split(DRAFT_MODEL).length - 1).toBe(label === null ? 0 : 1);
      for (const key of AI_KEYS) {
        expect(json.split(key).length - 1).toBe(key === label ? 1 : 0);
      }
      const rest = JSON.parse(json) as {
        foundation: Array<{ id: string; value: { statement?: Record<string, unknown> } | null }>;
      };
      const statement = rest.foundation.find((i) => i.id === "positioning")?.value?.statement;
      if (label !== null) {
        expect(statement).toMatchObject({ label, modelId: DRAFT_MODEL });
        delete statement?.label;
        delete statement?.modelId;
      }
      const bare = JSON.stringify(rest);
      for (const key of AI_KEYS) expect(bare).not.toContain(key);
      expect(bare).not.toContain(DRAFT_MODEL);
      expect(bare).not.toContain(BUSINESS_READ_MODEL);
      const { strings, keys, modelIds } = claimsOf(bare);
      expect(modelIds.every((m) => m === null)).toBe(true);
      expect(keys).not.toContain("readings");
      expect(keys).not.toContain("reading");
      const lines = [...PROXY_QUESTIONS, ...START_QUESTIONS].flatMap((q) => [q.en, q.th]);
      for (const text of strings) expect(lines).not.toContain(text);
    },
  );
});

/** Strips `/* *\/` and `//` comments, as `business-read.test.ts` does. */
const stripComments = (code: string): string =>
  code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

/**
 * The module specifiers of the source, by every syntax form: a single-line import, a multi-line
 * import, an `export ... from`, a side-effect import and a dynamic `import()`.
 */
const FROM_FORM = /\b(?:import|export)\b[^;"'`]*?\bfrom\s*["'`]([^"'`]+)["'`]/g;
const SIDE_EFFECT_FORM = /\bimport\s*["'`]([^"'`]+)["'`]/g;
const DYNAMIC_FORM = /\bimport\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g;
const specifiersOf = (code: string): string[] => {
  const bare = stripComments(code);
  return [FROM_FORM, SIDE_EFFECT_FORM, DYNAMIC_FORM].flatMap((form) =>
    [...bare.matchAll(form)].map((m) => m[1] ?? ""),
  );
};

/** The names ORV-302 G2 forbids the module to call, and the clock, random and environment tokens. */
const RULE_CALLS = [
  "toBusinessView",
  "foundationLines",
  "expressionLines",
  "foundationState",
  "foundationRoots",
  "foundationMarks",
  "propagateMarks",
  "positioningGate",
  "nodeStates",
  "expressionOf",
  "colorOf",
  "typographyOf",
  "logoTypeOf",
];
const FORBIDDEN: Array<[string, RegExp]> = [
  ["Date", /\bDate\b/],
  ["Math.random", /\bMath\s*\.\s*random\b/],
  ["process.env", /\bprocess\s*\.\s*env\b/],
  ["performance", /\bperformance\b/],
  ...RULE_CALLS.map((name): [string, RegExp] => [
    `a call to ${name}`,
    new RegExp(`\\b${name}\\s*\\(`),
  ]),
];
const forbiddenIn = (code: string): string[] =>
  FORBIDDEN.filter(([, re]) => re.test(stripComments(code))).map(([name]) => name);
const MODEL_MODULE = /openrouter|llm-interpreter/;

const deepFreeze = <T>(value: T): T => {
  if (value !== null && typeof value === "object") {
    for (const inner of Object.values(value)) deepFreeze(inner);
    Object.freeze(value);
  }
  return value;
};

describe("pure: no model, no clock", () => {
  it("imports exactly the seven modules of the tech notes, brand colour and expression as types only", () => {
    expect([...new Set(specifiersOf(guidebookSource))].sort()).toEqual([
      "../knowledge",
      "./brand-color",
      "./expression",
      "./foundation",
      "./foundation-marks",
      "./place",
      "./view",
    ]);
    expect(specifiersOf(guidebookSource).some((s) => MODEL_MODULE.test(s))).toBe(false);
    expect(guidebookSource).toMatch(/import type \{[^}]*\} from "\.\/expression";/);
    expect(guidebookSource).not.toMatch(/import \{[^}]*\} from "\.\/expression";/);
  });

  it("holds no clock, random source, environment or call of the rules the board runs", () => {
    expect(forbiddenIn(guidebookSource)).toEqual([]);
  });

  it("gives a deep-equal result twice from a deep-frozen view", () => {
    for (const [, s] of [...FIXTURES, PICK_FIXTURE]) {
      const view = deepFreeze(viewOf(s));
      expect(guidebookOf(view)).toStrictEqual(guidebookOf(view));
    }
  });

  // The guard of the import ban, one failing sample of each syntax form (L-0024).
  it.each([
    ["a single-line import", 'import { AI_MODELS } from "../openrouter";'],
    ["a multi-line import", 'import {\n  AI_MODELS,\n} from "../openrouter";'],
    ["a side-effect import", 'import "../llm-interpreter";'],
    ["a dynamic import()", 'const m = await import("../openrouter");'],
    ["an export ... from", 'export { AI_MODELS } from "../openrouter";'],
    ["an export * from", 'export * from "../llm-interpreter";'],
  ])("the import guard flags %s", (_form, code) => {
    expect(specifiersOf(code).some((s) => MODEL_MODULE.test(s))).toBe(true);
  });

  it.each([
    ["Date.now()", "const t = Date.now();", "Date"],
    ["new Date(", "const t = new Date();", "Date"],
    ["Math.random()", "const x = Math.random();", "Math.random"],
    ["process.env", "const k = process.env.KEY;", "process.env"],
    ["performance.now()", "const t = performance.now();", "performance"],
    ["foundationMarks(", "const r = foundationMarks(a, b);", "a call to foundationMarks"],
    ["colorOf(", "const c = colorOf(newest);", "a call to colorOf"],
  ])("the token guard flags %s", (_form, code, name) => {
    expect(forbiddenIn(code)).toContain(name);
  });

  it("the guards ignore a comment that names a blocked import or call", () => {
    const code = '// import { X } from "../openrouter";\n/* Date.now() colorOf(x) */ const y = 1;';
    expect(specifiersOf(code)).toEqual([]);
    expect(forbiddenIn(code)).toEqual([]);
  });
});

describe("an empty value answer", () => {
  it("shows the board's skipped line with its question and lists no step", () => {
    const view = viewOf(EMPTY_VALUE);
    // The board says skipped (node-state-1) while the marks count positioning open, not skipped.
    expect(view.nodes.find((n) => n.id === "positioning")?.state).toBe("skipped");
    expect(view.positioning.skipped).toBe(false);
    const g = guidebookOf(view);
    expect(itemOf(g, "positioning")).toMatchObject({
      status: "open",
      state: "skipped",
      questions: ["business.question.only"],
      value: null,
    });
    expect(g.unconfirmed).toEqual([]);
    for (const id of ["identity-frame", "architecture", "name", "core-idea"] as const) {
      expect(itemOf(g, id)).toMatchObject({ state: "waiting", waitingFor: ["positioning"] });
    }
  });
});

describe("keys and values only", () => {
  it.each(FIXTURES)("%s: survives a JSON round trip and holds every member", (_name, s) => {
    const g = gb(s);
    expect(JSON.parse(JSON.stringify(g))).toStrictEqual(g);
    const missing: string[] = [];
    const walk = (v: unknown, path: string): void => {
      if (v === undefined) missing.push(path);
      else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}.${i}`));
      else if (v !== null && typeof v === "object") {
        for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
      }
    };
    walk(g, "guidebook");
    expect(missing).toEqual([]);
  });
});

describe("question keys are ORV-126's", () => {
  const listed = new Set<string>([...PROXY_QUESTIONS, ...START_QUESTIONS].map((q) => q.key));
  it("takes each foundation key from the proxy or start questions", () => {
    for (const id of GUIDEBOOK_FOUNDATION) {
      for (const key of GUIDEBOOK_QUESTIONS[id]) expect(listed.has(key), `${id} ${key}`).toBe(true);
    }
    expect([...GUIDEBOOK_QUESTIONS.name, ...GUIDEBOOK_QUESTIONS["logo-mark"]]).toEqual([]);
  });

  // The three visual keys are catalog keys of ORV-298, not in the proxy or start lists; the engine
  // cannot read the en and th catalogs, so their presence there is the screen task's check (A2).
  it("names the three visual keys exactly, each a business.question key", () => {
    const visual = [
      ...GUIDEBOOK_QUESTIONS["logo-type"],
      ...GUIDEBOOK_QUESTIONS.color,
      ...GUIDEBOOK_QUESTIONS.typography,
    ];
    expect(visual).toEqual(["business.question.appIcon", "business.question.scripts"]);
    for (const key of visual)
      expect(listed.has(key) || /^business\.question\.\w+$/.test(key)).toBe(true);
  });
});

describe("visual items carry their decisions", () => {
  const g = gb(DONE);

  it("holds the decisions of W4 case 1, W6 and W7 with their rule ids", () => {
    expect(itemOf(g, "logo-type")).toMatchObject({
      method: "rule",
      rules: ["logo-type-1"],
      hypothesis: "business.logoType.hypothesis",
      value: {
        id: "logo-type",
        decision: {
          type: "wordmark",
          reasons: ["wordmark"],
          rule: "logo-type-1",
          name: "ORIVILO",
          length: 7,
          max: 12,
        },
      },
    });
    expect(itemOf(g, "color")).toMatchObject({
      method: "rule",
      rules: ["color.signature.lime-warm", "color.neutral.warm", "color.canvas.soft"],
      hypothesis: "business.color.hypothesis",
      value: {
        id: "color",
        decisions: {
          signature: { value: "lime", rule: "color.signature.lime-warm" },
          neutral: { value: "warm", rule: "color.neutral.warm" },
          canvas: { value: "soft", rule: "color.canvas.soft" },
        },
        points: { expressive: 4, warm: 4, premium: 4 },
      },
    });
    const typography = itemOf(g, "typography");
    expect(typography).toMatchObject({
      method: "rule",
      rules: [TYPOGRAPHY_RULE],
      hypothesis: "business.typography.noPersonalityLink",
    });
    expect(typography.status === "done" && typography.value.id === "typography").toBe(true);
    if (typography.status === "done" && typography.value.id === "typography") {
      const { reading, display } = typography.value.faces;
      expect(reading.map((f) => f.family)).toEqual(["Sarabun", "Inter"]);
      expect(display.map((f) => f.family)).toEqual(["Anuphan", "Inter"]);
    }
    expect(TYPOGRAPHY_RULE).toBe("typography-node-1");
  });

  it("equals the view's state on each of the three items", () => {
    const view = viewOf(DONE);
    for (const node of view.foundation) {
      if (node.id !== "logo-type" && node.id !== "color" && node.id !== "typography") continue;
      expect(itemOf(g, node.id).state).toBe(node.state);
    }
  });

  // ORV-389 row 12: the colour item names the colour, so values stand there and nowhere else.
  it("holds no lineup, no crowded family, no competitor, and colour values in colour alone", () => {
    const json = JSON.stringify(g);
    expect(json).not.toContain("lineup");
    expect(json).not.toContain("crowded");
    const elsewhere = JSON.stringify({ ...g, visual: g.visual.filter((i) => i.id !== "color") });
    expect(elsewhere).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    for (const row of STAND_IN_LINEUP) {
      expect(json).not.toContain(row.name);
      expect(json).not.toContain(row.hex);
    }
  });

  it("gives the wordmark's other answers their reasons and the other scripts their faces", () => {
    const longName = gb(
      project("agreed", [...FOUNDATION_A.slice(0, 2), NAME("ORIVILO-ORIVILO-X"), LOGO_TYPE(true)]),
    );
    expect(itemOf(longName, "logo-type")).toMatchObject({
      status: "done",
      value: { decision: { type: "symbol-plus-name", reasons: ["longName", "appIcon"] } },
    });
    const latin = gb(project("agreed", [...FOUNDATION_A, TYPOGRAPHY("latin")]));
    expect(itemOf(latin, "typography").rules).toEqual(["typography-node-1"]);
  });
});

describe("visual items that wait", () => {
  const g = gb(WAITING_VISUAL);

  it("gives colour a partly state with two decisions, and asks for no competitor", () => {
    const color = itemOf(g, "color");
    expect(color).toMatchObject({
      status: "done",
      state: "partly",
      method: "rule",
      rules: ["color.neutral.warm", "color.canvas.soft"],
      notes: [],
      questions: [],
      value: {
        id: "color",
        decisions: {
          signature: null,
          neutral: { value: "warm", rule: "color.neutral.warm" },
          canvas: { value: "soft", rule: "color.canvas.soft" },
        },
      },
    });
  });

  it("opens typography with the scripts question and no family", () => {
    expect(itemOf(g, "typography")).toMatchObject({
      status: "open",
      state: "needsAnswer",
      questions: ["business.question.scripts"],
      value: null,
    });
  });

  it("waits the logo type for the name and shows no app icon question", () => {
    expect(itemOf(g, "logo-type")).toMatchObject({
      status: "open",
      state: "waiting",
      waitingFor: ["name"],
      questions: [],
      value: null,
    });
  });

  it("asks the app icon only while the view offers the answer", () => {
    const view = viewOf(project("agreed", [...FOUNDATION_A]));
    expect(itemOf(guidebookOf(view), "logo-type")).toMatchObject({
      state: "needsAnswer",
      questions: ["business.question.appIcon"],
    });
    // A view that no longer offers the answer: a hand-edited copy, the one hand-built view here.
    const refused: BusinessView = {
      ...view,
      foundation: view.foundation.map((n) => (n.id === "logo-type" ? { ...n, controls: [] } : n)),
    };
    expect(itemOf(guidebookOf(refused), "logo-type").questions).toEqual([]);
  });

  it("says why a colour is missing after a skip alone, and nothing while it waits", () => {
    const view = viewOf(WAITING_VISUAL);
    const color = view.foundation.find((n) => n.id === "color");
    if (color?.id !== "color") throw new Error("the node color");
    const noted = (patch: Partial<typeof color>): GuidebookItem =>
      itemOf(
        guidebookOf({
          ...view,
          foundation: view.foundation.map((n) => (n.id === "color" ? { ...color, ...patch } : n)),
        }),
        "color",
      );
    expect(
      noted({
        needsPersonality: true,
        notDecided: true,
        signatureOpen: { why: "bothCrowded", first: "lime", second: "cyan" },
      }).notes,
    ).toEqual([{ key: "business.color.restWaits" }]);
    expect(
      noted({
        needsPersonality: true,
        notDecided: true,
        state: "waiting",
        waitingFor: ["identity-frame"],
      }),
    ).toMatchObject({ notes: [], questions: [], state: "waiting", status: "open" });
  });
});

describe("a skipped step reaches the visual items", () => {
  it("gives W2 case D logo type, colour and typography derived and resting on positioning", () => {
    const g = gb(SKIPPED);
    for (const id of ["logo-type", "color", "typography"] as const) {
      expect(itemOf(g, id)).toMatchObject({
        status: "done",
        state: "derived",
        restsOn: ["positioning"],
        unchecked: [],
      });
    }
  });

  it("counts a partly colour as done and lists it under the skipped step", () => {
    const g = gb(SKIPPED_PARTLY);
    expect(itemOf(g, "color")).toMatchObject({
      status: "done",
      state: "partly",
      restsOn: ["positioning"],
    });
    expect(g.unconfirmed[0]?.restingOn).toContainEqual({ id: "color", mark: "restsOn" });
  });
});

describe("the closed lists and the done states", () => {
  it("fixes the done states, the hypothesis labels and the question table", () => {
    expect([...DONE_STATES]).toEqual(["agreed", "given", "derived", "partly", "picked"]);
    expect(GUIDEBOOK_HYPOTHESIS).toEqual({
      "identity-frame": "business.identity.hypothesis",
      "logo-type": "business.logoType.hypothesis",
      color: "business.color.hypothesis",
      typography: "business.typography.noPersonalityLink",
    });
    expect(GUIDEBOOK_QUESTIONS).toEqual({
      positioning: ["business.question.only"],
      "identity-frame": ["business.question.person", "business.question.never"],
      architecture: ["business.question.subBrands"],
      name: [],
      "core-idea": ["business.question.remember"],
      "logo-type": ["business.question.appIcon"],
      "logo-mark": [],
      color: [],
      typography: ["business.question.scripts"],
    });
  });

  it("marks an architecture answered yes as not in this version, with its note", () => {
    const g = gb(project("agreed", [ARCHITECTURE(true)]));
    expect(itemOf(g, "architecture")).toMatchObject({
      status: "open",
      state: "notInVersion",
      notes: [{ key: "business.architecture.notInVersion" }],
      questions: [],
      value: null,
    });
  });
});

describe("the lines of an open item, clause by clause", () => {
  it("asks the questions of an item that waits for the person with nothing given", () => {
    const asked = (g: Guidebook, ids: GuidebookItem["id"][]) =>
      ids.map((id) => [id, itemOf(g, id).state, itemOf(g, id).questions]);
    // The name and the core idea wait on the architecture and the personality, so they need them.
    expect(asked(gb(project("agreed", [])), ["identity-frame", "architecture"])).toEqual([
      ["identity-frame", "empty", ["business.question.person", "business.question.never"]],
      ["architecture", "empty", ["business.question.subBrands"]],
    ]);
    expect(
      asked(gb(project("agreed", [PERSONALITY(), ARCHITECTURE(false)])), ["name", "core-idea"]),
    ).toEqual([
      ["name", "empty", []],
      ["core-idea", "empty", ["business.question.remember"]],
    ]);
  });

  it("asks and notes nothing on a done item, bar the open lines of a partly colour", () => {
    for (const [, s] of FIXTURES) {
      for (const i of items(gb(s))) {
        if (i.status === "done" && i.state !== "partly") {
          expect([i.id, i.questions, i.notes]).toEqual([i.id, [], []]);
        }
      }
    }
  });

  it("asks nothing of a positioning that waits for a choice, in a hand-edited view", () => {
    // `toBusinessView` gives awaitingChoice from a stored draft (T36 proves it over the real view);
    // this copy keeps the state for a view with no draft, so the item's own rule is proven alone.
    const view = viewOf(OPEN_FIRST);
    const waiting: BusinessView = {
      ...view,
      nodes: view.nodes.map((n) =>
        n.id === "positioning" ? { ...n, state: "awaitingChoice" } : n,
      ),
    };
    expect(itemOf(guidebookOf(waiting), "positioning")).toMatchObject({
      status: "open",
      state: "awaitingChoice",
      questions: [],
      notes: [],
      value: null,
    });
  });

  it("reads a picked or edited positioning as a draft the person chose", () => {
    for (const kind of ["picked", "edited"] as const) {
      const saved: SavedBusiness = {
        ...DONE,
        positioning: {
          intakeId: NEWEST,
          choice: {
            id: "c",
            intakeId: NEWEST,
            createdAt: at,
            kind,
            statement: STATEMENT,
            draftId: "d1",
            option: 1,
          },
        },
      };
      const positioning = itemOf(gb(saved), "positioning");
      expect(positioning).toMatchObject({
        status: "done",
        method: "ai-draft-picked",
        value: { statement: { label: `business.positioning.by.${kind}` } },
      });
    }
  });
});

describe("a view that breaks its own invariants", () => {
  it("throws a closed message with an id and no value when a node is missing", () => {
    const view = viewOf(DONE);
    expect(() =>
      guidebookOf({ ...view, nodes: view.nodes.filter((n) => n.id !== "audience") }),
    ).toThrow("guidebook: the view has no audience");
    expect(() =>
      guidebookOf({ ...view, nodes: view.nodes.filter((n) => n.id !== "positioning") }),
    ).toThrow("guidebook: the view has no positioning");
    expect(() =>
      guidebookOf({ ...view, foundation: view.foundation.filter((n) => n.id !== "name") }),
    ).toThrow("guidebook: the view has no name");
  });

  it("throws a closed message when a done item has no value", () => {
    const view = viewOf(DONE);
    const without = (id: string, patch: Record<string, unknown>): BusinessView => ({
      ...view,
      foundation: view.foundation.map((n) => (n.id === id ? ({ ...n, ...patch } as typeof n) : n)),
    });
    expect(() => guidebookOf(without("name", { name: null }))).toThrow(
      "guidebook: a done name has no value",
    );
    expect(() => guidebookOf(without("logo-type", { decision: null }))).toThrow(
      "guidebook: a done logo-type has no value",
    );
    expect(() =>
      guidebookOf({ ...view, positioning: { ...view.positioning, statement: null } }),
    ).toThrow("guidebook: a done positioning has no value");
  });
});

// ORV-339 slice S3, spec rows 26 and 29 (the data half), `logo-node-1`, `logo-label-1`.
describe("the logo mark item", () => {
  const FRAME = readyFrameOf(DONE);
  const ROUND = DONE_ROUND;
  const PICKED = withLogo(DONE, { newest: ROUND, picked: logoPick(ROUND, 2) });
  // The core idea skipped: the frame rests on a step the person skipped.
  const SKIPPED_IDEA = project("agreed", [
    PERSONALITY(),
    ARCHITECTURE(false),
    NAME(),
    IDEA("skipped"),
    ...VISUAL,
  ]);
  const SKIP_ROUND = logoRound(readyFrameOf(SKIPPED_IDEA));
  const mark = (s: SavedBusiness) => itemOf(gb(s), "logo-mark");

  it("is done with a pick, by the method ai-draft-picked, holding the draft, model, version and frame", () => {
    expect(mark(PICKED)).toEqual({
      id: "logo-mark",
      state: "picked",
      waitingFor: [],
      restsOn: [],
      unchecked: [],
      notes: [],
      questions: [],
      status: "done",
      method: "ai-draft-picked",
      rules: [],
      hypothesis: null,
      value: {
        id: "logo-mark",
        draftId: "round-1-draft-2",
        modelId: LOGO_MODEL,
        promptVersion: "logo-image-1",
        frame: FRAME,
        madeWithout: [],
      },
    });
  });

  it("with a skipped core idea and a pick is done and rests on the core idea", () => {
    const s = withLogo(SKIPPED_IDEA, { newest: SKIP_ROUND, picked: logoPick(SKIP_ROUND, 0) });
    const item = mark(s);
    expect(item).toMatchObject({
      status: "done",
      state: "picked",
      method: "ai-draft-picked",
      restsOn: ["core-idea"],
    });
    const step = gb(s).unconfirmed.find((u) => u.id === "core-idea");
    expect(step?.restingOn).toContainEqual({ id: "logo-mark", mark: "restsOn" });
  });

  it("with a round and no pick is open, holds no value and says no draft is picked yet", () => {
    expect(mark(withLogo(DONE, { newest: ROUND, picked: null }))).toEqual({
      id: "logo-mark",
      state: "awaitingChoice",
      waitingFor: [],
      restsOn: [],
      unchecked: [],
      notes: [{ key: "business.guidebook.logoMarkOpen" }],
      questions: [],
      status: "open",
      method: null,
      rules: [],
      hypothesis: null,
      value: null,
    });
  });

  it("with no round is open with the same note, and while it waits shows its state line only", () => {
    expect(mark(DONE)).toMatchObject({
      state: "empty",
      status: "open",
      notes: [{ key: "business.guidebook.logoMarkOpen" }],
      value: null,
    });
    expect(mark(WAITING_VISUAL)).toMatchObject({
      state: "waiting",
      waitingFor: ["logo-type"],
      status: "open",
      notes: [],
      value: null,
    });
  });

  it("copies madeWithout from the picked frame, and a pick from an older round wins", () => {
    const older = logoRound(readyFrameOf(NO_COLOUR), 4, "round-0");
    const s = withLogo(DONE, { newest: ROUND, picked: logoPick(older, 3) });
    expect(mark(s)).toMatchObject({
      status: "done",
      value: { draftId: "round-0-draft-3", madeWithout: ["color"] },
    });
  });

  it("keeps the frame's name and core idea as plain data, never as markup", () => {
    const name = "<img src=x onerror=alert(1)>";
    const s = project("agreed", [
      PERSONALITY(),
      ARCHITECTURE(false),
      NAME(name),
      IDEA("written"),
      ...VISUAL,
    ]);
    const round = logoRound(readyFrameOf(s));
    const item = mark(withLogo(s, { newest: round, picked: logoPick(round) }));
    expect(item.value).toMatchObject({ frame: { name } });
  });

  it("copies the view, leaving no storage key, URL or estimate in the item", () => {
    const text = JSON.stringify(mark(PICKED));
    for (const word of ["estimate", "createdAt", "http", "/api/", "storage"]) {
      expect(text, word).not.toContain(word);
    }
  });
});

// ORV-362 tech notes section 10 (spec row 5): a picked or edited answer keeps its label and method.
describe("answers that came from a draft (ORV-362)", () => {
  const DID = "9a1c2b3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";
  const MODEL = "anthropic/claude-sonnet-5.5";
  const brandDraft = {
    id: DID,
    job: "brand-draft",
    intakeId: NEWEST,
    modelId: MODEL,
    adapter: { id: "brand-draft", version: "1" },
    promptVersion: "brand-prompt-1",
    options: ["one", "two", "three"].map((statement) => ({ statement, quotes: [] })),
    brand: {
      personality: {
        words: ["a", "b", "c"],
        never: "n",
        axes: { playful: 75, expressive: 75, structured: 75, warm: 75, premium: 75 },
      },
      on: { positioning: null },
    },
  } satisfies SavedBusiness["brandDraft"];
  const stored = (e: StoredEntry, payload: Record<string, unknown>): StoredEntry =>
    storedEntrySchema.parse({ ...e, payload: { ...e.payload, ...payload } });

  it("row 5: the item takes the view's label and the method ai-draft-picked", () => {
    for (const as of ["picked", "edited"] as const) {
      const g = gb({
        ...project("agreed", [
          stored(PERSONALITY(), { draft: { id: DID, as } }),
          stored(IDEA("written"), { draft: { id: DID, option: 1, as } }),
        ]),
        brandDraft,
      });
      const label = `business.positioning.by.${as}`;
      const person = itemOf(g, "identity-frame");
      expect(person.method).toBe("ai-draft-picked");
      expect(person.value).toMatchObject({ by: { label, modelId: MODEL } });
      const idea = itemOf(g, "core-idea");
      expect(idea.method).toBe("ai-draft-picked");
      expect(idea.value).toMatchObject({ statement: { label, modelId: MODEL } });
    }
  });

  it("the person's own answers keep the method person", () => {
    const g = gb(project("agreed", [PERSONALITY(), IDEA("written")]));
    for (const id of ["identity-frame", "core-idea"] as const) {
      expect(itemOf(g, id).method).toBe("person");
    }
  });
});

// ORV-363 row 4: a brand with the person's own colour is never asked for the personality under the
// signature, whether it was skipped or only drafted.
describe("an own colour with no personality of the person's", () => {
  const own = entry({
    id: "own",
    node: "color",
    kind: "own",
    payload: { hex: "#7A22C7" },
    createdAt: "2026-11-19T09:30:00.000Z",
  });
  const drafted: SavedBusiness["brandDraft"] = {
    id: "9a1c2b3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d",
    job: "brand-draft",
    intakeId: NEWEST,
    modelId: "stand-in/model",
    adapter: { id: "brand-draft", version: "1" },
    promptVersion: "brand-prompt-1",
    options: ["one", "two", "three"].map((statement) => ({ statement, quotes: [] })),
    brand: {
      personality: {
        words: ["warm", "plain", "steady"],
        never: "rushed",
        axes: { playful: 50, expressive: 50, structured: 50, warm: 50, premium: 50 },
      },
      on: { positioning: null },
    },
  };

  it.each([
    ["skipped", { ...project("agreed", [PERSONALITY_SKIPPED(), own]) }],
    ["drafted", { ...project("agreed", [own]), brandDraft: drafted }],
  ] as const)("says nothing of a signature to work out with the personality %s", (_name, saved) => {
    expect(itemOf(gb(saved), "color").notes).toEqual([]);
  });
});

describe("the colour item names the colour and who made it (ORV-389 row 12)", () => {
  const own = entry({
    id: "own",
    node: "color",
    kind: "own",
    createdAt: "2026-12-24T00:00:00.000Z",
    payload: { hex: "#7A22C7" },
  });
  const item = () => itemOf(gb(project("agreed", [...FOUNDATION_A, ...VISUAL, own])), "color");

  it("holds the person's own colour, made by the person", () => {
    expect(item()).toMatchObject({
      status: "done",
      method: "person",
      value: { colour: { from: "own", hex: "#7A22C7" }, decisions: { signature: null } },
    });
  });
});
