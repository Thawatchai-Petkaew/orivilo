import { VERBAL_PARTS } from "./verbal-draft";
import { describe, expect, it, vi } from "vitest";
import type { Complete } from "../llm-interpreter";
import { INTAKE_FIELDS, storedIntakeSchema, type Intake } from "./intake";
import { BUSINESS_FIELDS } from "./place";
import { BUSINESS_READ_MODEL, modelReading, readBusiness, ruleBasedReading } from "./read";
import {
  FIXTURE_ANSWER,
  FIXTURE_INTAKE,
  FIXTURE_INTAKE_ID,
  FIXTURE_SAVED_AT,
} from "./read-fixtures";
import { BUSINESS_READ_REASONS, type BusinessReading } from "./reading";
import {
  entryAllowed,
  foundationState,
  giveOwnOffered,
  type FoundationResult,
  type MarkRef,
} from "./foundation-marks";
import { newestByNode, personalityNow, storedEntrySchema, type StoredEntry } from "./foundation";
import { AI_MODELS } from "../openrouter";
import { STAND_IN_LINEUP } from "../color-fixtures";
import { COLOR_KNOWLEDGE_IDS } from "../color-knowledge";
import { PALETTE_CHECK_IDS, PALETTE_ROLES } from "../color-palette";
import type { Lineup } from "../color-audit";
import { colorOf, expressionOf, TYPOGRAPHY_FAMILIES, typographyOf } from "./expression";
import * as fx from "./guidebook-fixtures";
import {
  expressionLines,
  foundationLines,
  toBusinessView,
  type BusinessView,
  type SavedBusiness,
} from "./view";
import { stepOffered } from "./standing";
import type { PositioningDraft, StoredChoice, StoredDraft } from "./positioning";
import type { StoredBrandDraft } from "./brand-draft";
import type { StoredColorDraft } from "./color-draft";
import { logoFrameOf } from "./logo-image";

// ORV-321: every test sees the real expression rules through the wrapper; the one test of the
// signature's cautions patches the outcome, as no state the rules reach carries a caution.
vi.mock("./expression", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./expression")>();
  return { ...actual, expressionOf: vi.fn(actual.expressionOf) };
});

// ORV-281 tech notes section 13, T8 and T37; spec rows 14 and 15 (the data half), 19, 27 and 33 (the data half).
// ORV-285 tech notes section 12, T3, T4, T27 and T28; ORV-292 spec rows 17, 18, 21 and 24 (the data half).

const project = { id: "p1", name: "คลินิกฟัน", createdAt: "2026-11-18T03:04:05.000Z" };
const FULL = {
  version: "intake-1",
  idea: "เราเปิดคลินิกทันตกรรม",
  industry: "ทันตกรรม",
  customers: "พนักงานออฟฟิศ",
  problem: "ไม่มีเวลา",
  competitors: "คลินิกใกล้บ้าน",
  value: "นัดนอกเวลา",
  website: "https://clinic.example/",
} as const;
const saved = (
  intake: Record<string, string>,
  extra: Partial<SavedBusiness> = {},
): SavedBusiness => ({
  project,
  intake: storedIntakeSchema.parse({ version: "intake-1", ...intake }),
  ...extra,
});

describe("keys, not text", () => {
  it("a slice 1 view has reading status none and the project's name and save time", () => {
    const view = toBusinessView(saved(FULL, { reading: null }));
    expect(view.reading).toEqual({ status: "none" });
    expect(view.projectName).toBe(project.name);
    expect(view.savedAt).toBe(project.createdAt);
    expect(view.nodes.map((n) => n.id)).toEqual([
      "situation",
      "business-core",
      "audience",
      "competitive-frame",
      "positioning",
    ]);
    for (const n of view.nodes) for (const f of n.fields) expect(f.readings).toEqual([]);
  });

  it("carries the three notes by their rule", () => {
    const notes = (intake: Record<string, string>) =>
      Object.fromEntries(toBusinessView(saved(intake)).nodes.map((n) => [n.id, n.notes]));
    expect(notes(FULL)).toEqual({
      situation: ["business.industry.awaitingTaxonomy", "business.website.notRead"],
      "business-core": [],
      audience: [],
      "competitive-frame": ["business.competitors.coloursNotRead"],
      positioning: [],
    });
    // Neither an industry nor a website: no situation note. Competitor colours: always.
    expect(notes({ idea: "i" })).toEqual({
      situation: [],
      "business-core": [],
      audience: [],
      "competitive-frame": ["business.competitors.coloursNotRead"],
      positioning: [],
    });
    expect(notes({ idea: "i", industry: "x" }).situation).toEqual([
      "business.industry.awaitingTaxonomy",
    ]);
    expect(notes({ idea: "i", website: "https://a.example/" }).situation).toEqual([
      "business.website.notRead",
    ]);
  });

  it("holds states, gate, still-to-ask and each field's answer from the engine rules", () => {
    const view = toBusinessView(saved({ idea: "i", customers: "c" }));
    expect(
      view.nodes.map((n) => `${n.id} ${n.state} ${n.gate} ${n.stillToAsk.join(",") || "-"}`),
    ).toEqual([
      "situation empty false -",
      "business-core proposed false business-core.proxy.why",
      "audience proposed false audience.proxy.problem",
      "competitive-frame skipped false competitive-frame.proxy.instead",
      "positioning skipped true positioning.proxy.only",
    ]);
    const audience = view.nodes[2];
    expect(audience?.fields).toEqual([
      { field: "audience.customers", answer: { text: "c", from: "customers" }, readings: [] },
      { field: "audience.problem", answer: null, readings: [] },
    ]);
  });

  it("its JSON holds the person's words and keys, and no catalog text", () => {
    const view = toBusinessView(saved(FULL));
    const words = new Set<string>([project.name, ...Object.values(FULL)]);
    const strings: string[] = [];
    const walk = (v: unknown): void => {
      if (typeof v === "string") strings.push(v);
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v !== null && typeof v === "object") Object.values(v).forEach(walk);
    };
    walk(JSON.parse(JSON.stringify(view)));
    const rest = strings.filter((s) => !words.has(s));
    expect(rest.length).toBeGreaterThan(20);
    // A key has no space and starts in lower case; a sentence of any language has a space or a capital.
    for (const s of rest) expect(s).toMatch(/^[a-z0-9][A-Za-z0-9.:-]*$/);
  });

  it("does not leak the intake version, and the same saved project gives the same view", () => {
    const a = toBusinessView(saved(FULL));
    expect(JSON.stringify(a)).not.toContain("intake-1");
    expect(toBusinessView(saved(FULL))).toStrictEqual(a);
  });
});

const { createHash } = (await vi.importActual("node:crypto")) as {
  createHash(a: "sha256"): { update(s: string, e: "utf8"): { digest(e: "hex"): string } };
};
const sha256Text = (t: string): string => createHash("sha256").update(t, "utf8").digest("hex");
const ANSWERS = Object.fromEntries(
  Object.entries(FIXTURE_INTAKE).filter(([key]) => key !== "projectName"),
) as Intake;
const stored = storedIntakeSchema.parse({ version: "intake-1", ...ANSWERS });
const complete: Complete = () => Promise.resolve(JSON.stringify(FIXTURE_ANSWER));
const { items } = await readBusiness(
  { intake: ANSWERS, intakeId: FIXTURE_INTAKE_ID, savedAt: FIXTURE_SAVED_AT },
  { complete, sha256Text, model: BUSINESS_READ_MODEL },
);
const model = modelReading(FIXTURE_INTAKE_ID, BUSINESS_READ_MODEL, items);
const withReading = (reading: BusinessReading | null): SavedBusiness => ({
  project,
  intake: stored,
  reading,
});

describe("readings in the view", () => {
  const fieldOf = (view: ReturnType<typeof toBusinessView>, id: string) =>
    view.nodes.flatMap((n) => n.fields).find((f) => f.field === id);

  it("a model record gives status model with its model id and a reading on each of the seven", () => {
    const view = toBusinessView(withReading(model));
    expect(view.reading).toEqual({ status: "model", modelId: "anthropic/claude-sonnet-5.5" });
    const counts = Object.fromEntries(
      view.nodes.flatMap((n) => n.fields).map((f) => [f.field, f.readings.length]),
    );
    expect(counts).toEqual({
      "situation.industry": 0,
      "situation.name": 1,
      "situation.website": 0,
      "business-core.offer": 1,
      "business-core.why": 1,
      "audience.customers": 1,
      "audience.problem": 1,
      "competitive-frame.category": 1,
      "competitive-frame.alternatives": 2,
      "positioning.value": 0,
    });
    expect(fieldOf(view, "competitive-frame.alternatives")?.readings.map((r) => r.value)).toEqual([
      "สตาร์บัคส์",
      "กาแฟกระป๋อง",
    ]);
    expect(fieldOf(view, "situation.name")?.readings[0]?.value).toBe("บ้านสวนคอฟฟี่");
    expect(fieldOf(view, "audience.customers")?.readings[0]?.value).toBe("พนักงานออฟฟิศ");
  });

  it("each reading carries the saved model id, its item, and the spans it rests on", () => {
    const view = toBusinessView(withReading(model));
    const customers = fieldOf(view, "audience.customers")?.readings[0];
    expect(customers?.modelId).toBe("anthropic/claude-sonnet-5.5");
    expect(customers?.item.reading?.target).toBe("audience.customers");
    expect(customers?.spans).toHaveLength(2);
    expect(customers?.spans.map((s) => s.id)).toEqual(customers?.item.basedOn);
    for (const span of customers?.spans ?? []) expect(span.reading).toBeNull();
    expect(customers?.confidence).toBe(customers?.item.confidence.value);
  });

  it("a reading below the floor carries belowFloor and quality.fewWords; one above does not", () => {
    const view = toBusinessView(withReading(model));
    // The problem answer holds 12 words: one span, few words, 0.392.
    const problem = fieldOf(view, "audience.problem")?.readings[0];
    expect(problem).toMatchObject({
      confidence: 0.392,
      belowFloor: true,
      quality: ["quality.fewWords"],
    });
    // The idea holds 22 words: one span, 0.56.
    const offer = fieldOf(view, "business-core.offer")?.readings[0];
    expect(offer).toMatchObject({ confidence: 0.56, belowFloor: false, quality: [] });
    // Two spans in two answers of 33 words together: 0.7.
    const customers = fieldOf(view, "audience.customers")?.readings[0];
    expect(customers).toMatchObject({ confidence: 0.7, belowFloor: false, quality: [] });
    const below = view.nodes
      .flatMap((n) => n.fields)
      .flatMap((f) => f.readings)
      .filter((r) => r.belowFloor);
    expect(below.length).toBeGreaterThan(0); // below the floor stays shown
    for (const r of below) expect(r.quality).toEqual(["quality.fewWords"]);
  });

  it.each(BUSINESS_READ_REASONS)(
    "a rule-based record gives its reason %s and no reading",
    (reason) => {
      const view = toBusinessView(withReading(ruleBasedReading(FIXTURE_INTAKE_ID, reason)));
      expect(view.reading).toEqual({ status: "rule-based", reason });
      for (const n of view.nodes) for (const f of n.fields) expect(f.readings).toEqual([]);
    },
  );

  it("no record, and a missing record, give status none and no reading", () => {
    for (const saved of [withReading(null), { project, intake: stored }]) {
      const view = toBusinessView(saved);
      expect(view.reading).toEqual({ status: "none" });
      for (const n of view.nodes) for (const f of n.fields) expect(f.readings).toEqual([]);
    }
  });

  it("a reading changes no placed answer, state, note or still-to-ask", () => {
    const strip = (v: ReturnType<typeof toBusinessView>) =>
      v.nodes.map((n) => ({
        ...n,
        fields: n.fields.map((f) => ({ field: f.field, answer: f.answer })),
      }));
    const without = toBusinessView(withReading(null));
    const withModel = toBusinessView(withReading(model));
    const withRule = toBusinessView(withReading(ruleBasedReading(FIXTURE_INTAKE_ID, "ai-failed")));
    expect(strip(withModel)).toEqual(strip(without));
    expect(strip(withRule)).toEqual(strip(without));
    expect(stored).toEqual(storedIntakeSchema.parse({ version: "intake-1", ...ANSWERS }));
  });

  it("holds the same view after a JSON round trip, and the same view for the same record", () => {
    const view = toBusinessView(withReading(model));
    expect(JSON.parse(JSON.stringify(view))).toEqual(view);
    expect(toBusinessView(withReading(model))).toStrictEqual(view);
  });
});

// ORV-285 tech notes section 12, T3 and T4; spec rows 5 and 7 (the data half).

describe("positioning in the view", () => {
  const NEWEST = "intake-b";
  const at = "2026-11-18T03:04:05.000Z";
  const choice = (
    kind: StoredChoice["kind"],
    intakeId: string,
    statement = "คั่วสดส่งถึงบ้าน",
  ): StoredChoice => {
    if (kind === "skipped")
      return {
        id: "c",
        intakeId,
        createdAt: at,
        kind,
        statement: null,
        draftId: null,
        option: null,
      };
    if (kind === "written")
      return { id: "c", intakeId, createdAt: at, kind, statement, draftId: null, option: null };
    return { id: "c", intakeId, createdAt: at, kind, statement, draftId: "d1", option: 1 };
  };
  const withChoice = (intake: Record<string, string>, c: StoredChoice | null, intakeId = NEWEST) =>
    saved(intake, { positioning: { intakeId, choice: c } });
  const GIVEN = { idea: "i", value: "v" };
  const positioningNode = (view: ReturnType<typeof toBusinessView>) =>
    view.nodes.find((n) => n.id === "positioning");

  it("gives the four projects of row 5 their state, gate line and controls", () => {
    const rows = [
      withChoice(GIVEN, null),
      withChoice({ idea: "i" }, null),
      withChoice(GIVEN, choice("skipped", NEWEST)),
      withChoice(GIVEN, choice("written", NEWEST)),
    ].map((s) => toBusinessView(s));
    expect(
      rows.map((v) => {
        const node = positioningNode(v);
        return `${node?.state} ${node?.gatePassed} ${v.positioning.gate} ${v.positioning.controls.join(",") || "-"}`;
      }),
    ).toEqual([
      "proposed false open draft,writeOwn,skip",
      "skipped false open writeOwn,skip",
      "skipped false open draft,writeOwn",
      "agreed true given edit,draftAgain",
    ]);
    expect(rows[3]?.positioning.statement).toEqual({
      text: "คั่วสดส่งถึงบ้าน",
      label: "business.positioning.by.own",
      modelId: null,
      from: null,
    });
    expect(rows[2]?.positioning.skipped).toBe(true);
    expect(rows[2]?.positioning.statement).toBeNull();
  });

  it("labels a picked or edited statement and can be edited and drafted again once confirmed (ORV-381)", () => {
    for (const [kind, label] of [
      ["picked", "business.positioning.by.picked"],
      ["edited", "business.positioning.by.edited"],
    ] as const) {
      const view = toBusinessView(withChoice(GIVEN, choice(kind, NEWEST)));
      expect(view.positioning.gate).toBe("confirmed");
      expect(view.positioning.statement?.label).toBe(label);
      expect(view.positioning.controls).toEqual(["edit", "draftAgain"]);
      expect(positioningNode(view)?.state).toBe("agreed");
      expect(positioningNode(view)?.gatePassed).toBe(true);
    }
  });

  it("builds the other four nodes exactly as a view built without positioning", () => {
    const without = toBusinessView(saved(FULL));
    for (const c of [
      null,
      choice("skipped", NEWEST),
      choice("written", NEWEST),
      choice("written", "older"),
    ]) {
      const view = toBusinessView(withChoice(FULL, c));
      expect(view.nodes.filter((n) => n.id !== "positioning")).toEqual(
        without.nodes.filter((n) => n.id !== "positioning"),
      );
      for (const n of view.nodes.filter((n) => n.id !== "positioning")) {
        expect(n.gatePassed).toBe(false);
      }
    }
  });

  it("a view with no positioning saved is open, with no statement", () => {
    const view = toBusinessView(saved(FULL));
    expect(view.positioning).toEqual({
      gate: "open",
      skipped: false,
      stale: false,
      standing: { is: "none", by: null, waitsFor: [], again: null },
      statement: null,
      options: null,
      inUse: null,
      controls: ["draft", "writeOwn", "skip"],
      needsValue: false,
    });
  });

  it("its positioning JSON holds the statement and keys, and no catalog text", () => {
    const view = toBusinessView(
      withChoice(GIVEN, choice("written", NEWEST, "<img src=x onerror=alert(1)>")),
    );
    const strings: string[] = [];
    const walk = (v: unknown): void => {
      if (typeof v === "string") strings.push(v);
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v !== null && typeof v === "object") Object.values(v).forEach(walk);
    };
    walk(JSON.parse(JSON.stringify(view.positioning)));
    expect(strings).toContain("<img src=x onerror=alert(1)>");
    for (const s of strings.filter((s) => s !== "<img src=x onerror=alert(1)>")) {
      expect(s).toMatch(/^[a-z][A-Za-z0-9.-]*$/);
    }
  });

  it("stale positioning: a choice on an older intake reopens the gate with the old statement", () => {
    for (const kind of ["written", "picked"] as const) {
      const view = toBusinessView(withChoice(GIVEN, choice(kind, "intake-a")));
      expect(view.positioning.gate).toBe("open");
      expect(view.positioning.stale).toBe(true);
      expect(view.positioning.statement).toEqual({
        text: "คั่วสดส่งถึงบ้าน",
        label: "business.positioning.stale",
        modelId: null,
        from: kind === "written" ? null : { draftId: "d1", option: 1 },
      });
      expect(positioningNode(view)?.state).toBe("proposed");
      expect(positioningNode(view)?.gatePassed).toBe(false);
      expect(JSON.stringify(view.positioning)).not.toContain("business.positioning.by.");
      expect(view.positioning.controls).toEqual(["draft", "skip", "edit", "keep"]);
    }
  });

  it("a skipped choice on an older intake is not stale and shows no statement", () => {
    const view = toBusinessView(withChoice(GIVEN, choice("skipped", "intake-a")));
    expect(view.positioning.stale).toBe(false);
    expect(view.positioning.statement).toBeNull();
    expect(positioningNode(view)?.state).toBe("proposed");
  });
});

// ORV-291 tech notes section 13, T7 and T8; spec rows 2, 4, 5, 6 (the data half).
describe("foundation in the view", () => {
  const NEWEST = "intake-b";
  const at = "2026-11-18T03:04:05.000Z";
  const AXES = { playful: 75, expressive: 75, structured: 75, warm: 75, premium: 75 };
  const written = (intakeId: string): StoredChoice => ({
    id: "c",
    intakeId,
    createdAt: at,
    kind: "written",
    statement: "คั่วสดส่งถึงบ้าน",
    draftId: null,
    option: null,
  });
  const skippedChoice: StoredChoice = {
    id: "c",
    intakeId: NEWEST,
    createdAt: at,
    kind: "skipped",
    statement: null,
    draftId: null,
    option: null,
  };
  const POSITIONING = {
    agreed: written(NEWEST),
    skipped: skippedChoice,
    open: null,
    stale: written("intake-a"),
  } as const;
  const entry = (
    kind: "given" | "skipped",
    id: string,
    createdAt: string,
    answers: { person?: string; never?: string } = {},
  ): StoredEntry =>
    storedEntrySchema.parse({
      id,
      node: "identity-frame",
      kind,
      payload: kind === "given" ? { axes: AXES, ...answers } : {},
      createdAt,
    });
  const GIVEN_ENTRY = entry("given", "g1", "2026-11-19T04:00:00.000Z", {
    person: "อบอุ่น เป็นกันเอง จริงใจ",
  });
  const SKIP_ENTRY = entry("skipped", "s1", "2026-11-19T03:00:00.000Z");
  const GIVEN_INTAKE = { idea: "i", value: "v" };
  const project_ = (
    positioning: keyof typeof POSITIONING,
    foundation?: StoredEntry[],
  ): SavedBusiness =>
    saved(GIVEN_INTAKE, {
      positioning: { intakeId: NEWEST, choice: POSITIONING[positioning] },
      ...(foundation === undefined ? {} : { foundation }),
    });
  const personality = (view: ReturnType<typeof toBusinessView>) => {
    const node = view.foundation[0];
    if (node?.id !== "identity-frame") throw new Error("the node identity-frame");
    return node;
  };
  const architecture = (view: ReturnType<typeof toBusinessView>) => {
    const node = view.foundation[1];
    if (node?.id !== "architecture") throw new Error("the node architecture");
    return node;
  };
  const nameNode = (view: ReturnType<typeof toBusinessView>) => {
    const node = view.foundation[2];
    if (node?.id !== "name") throw new Error("the node name");
    return node;
  };
  const coreIdea = (view: ReturnType<typeof toBusinessView>) => {
    const node = view.foundation[3];
    if (node?.id !== "core-idea") throw new Error("the node core-idea");
    return node;
  };
  const IDEA = (
    kind: "written" | "skipped",
    createdAt = "2026-11-19T07:00:00.000Z",
    payload: { statement?: string; remember?: string } = {},
  ): StoredEntry =>
    storedEntrySchema.parse({
      id: `i-${kind}-${createdAt}`,
      node: "core-idea",
      kind,
      payload: kind === "written" ? { statement: "ทำให้ง่ายที่สุด", ...payload } : {},
      createdAt,
    });
  // Found by id, not by place: the logo type node sits before colour in fill order (ORV-298 PR 3).
  const colorNode = (view: ReturnType<typeof toBusinessView>) => {
    const node = view.foundation.find((n) => n.id === "color");
    if (node?.id !== "color") throw new Error("the node color");
    return node;
  };
  const typographyNode = (view: ReturnType<typeof toBusinessView>) => {
    const node = view.foundation.find((n) => n.id === "typography");
    if (node?.id !== "typography") throw new Error("the node typography");
    return node;
  };
  const logoTypeNode = (view: ReturnType<typeof toBusinessView>) => {
    const node = view.foundation.find((n) => n.id === "logo-type");
    if (node?.id !== "logo-type") throw new Error("the node logo-type");
    return node;
  };
  const LOGO_TYPE = (appIcon: boolean, createdAt = "2026-11-19T09:00:00.000Z"): StoredEntry =>
    storedEntrySchema.parse({
      id: `g-${appIcon}`,
      node: "logo-type",
      kind: "answered",
      payload: { appIcon },
      createdAt,
    });
  const TYPOGRAPHY = (
    scripts: "thai-latin" | "thai" | "latin" = "thai-latin",
    createdAt = "2026-11-19T08:00:00.000Z",
  ): StoredEntry =>
    storedEntrySchema.parse({
      id: `t-${scripts}`,
      node: "typography",
      kind: "answered",
      payload: { scripts },
      createdAt,
    });
  const LINEUP = (lineup: Lineup = STAND_IN_LINEUP): StoredEntry =>
    storedEntrySchema.parse({
      id: "l1",
      node: "competitive-frame",
      kind: "lineup",
      payload: { lineup },
      createdAt: "2026-11-19T07:00:00.000Z",
    });
  const ANSWER = (subBrands: boolean, createdAt = "2026-11-19T05:00:00.000Z"): StoredEntry =>
    storedEntrySchema.parse({
      id: `a-${subBrands}`,
      node: "architecture",
      kind: "answered",
      payload: { subBrands },
      createdAt,
    });
  const NAME = (name = "ORIVILO"): StoredEntry =>
    storedEntrySchema.parse({
      id: "n1",
      node: "name",
      kind: "given",
      payload: { name },
      createdAt: "2026-11-19T06:00:00.000Z",
    });

  describe("foundation marks", () => {
    it("gives identity-frame the results of W4 cases 1, 2 and 5 on a given personality", () => {
      const agreed = personality(toBusinessView(project_("agreed", [GIVEN_ENTRY])));
      const skipped = personality(toBusinessView(project_("skipped", [GIVEN_ENTRY])));
      const stale = personality(toBusinessView(project_("stale", [GIVEN_ENTRY])));
      expect([agreed.result, skipped.result, stale.result]).toEqual([
        { status: "given", skipped: false, blockedBy: [], provisionalOn: [], unchecked: [] },
        {
          status: "given",
          skipped: false,
          blockedBy: [],
          provisionalOn: [],
          unchecked: ["positioning"],
        },
        {
          status: "given",
          skipped: false,
          blockedBy: [],
          provisionalOn: [],
          unchecked: ["positioning"],
        },
      ]);
      expect([agreed.unchecked, skipped.unchecked, stale.unchecked]).toEqual([
        [],
        ["positioning"],
        ["positioning"],
      ]);
    });

    it("keeps the five values unchanged and the state given under every mark", () => {
      for (const positioning of ["agreed", "skipped", "stale"] as const) {
        const node = personality(toBusinessView(project_(positioning, [GIVEN_ENTRY])));
        expect(node.state, positioning).toBe("given");
        expect(node.axes?.map((a) => [a.axis, a.value, a.point])).toEqual([
          ["playful", 75, 4],
          ["expressive", 75, 4],
          ["structured", 75, 4],
          ["warm", 75, 4],
          ["premium", 75, 4],
        ]);
        expect(node.person).toBe("อบอุ่น เป็นกันเอง จริงใจ");
        expect(node.never).toBeNull();
      }
    });

    it("shows a mark line only for a given or derived result, and restsOn only for derived", () => {
      const open = personality(toBusinessView(project_("open")));
      expect(open.result.status).toBe("blocked");
      expect(open.unchecked).toEqual([]);
      expect(open.restsOn).toEqual([]);
      const skipped = personality(toBusinessView(project_("skipped", [SKIP_ENTRY])));
      expect(skipped.result.status).toBe("open");
      expect(skipped.unchecked).toEqual([]);
      expect(skipped.restsOn).toEqual([]);
    });
  });

  describe("the result table", () => {
    const lists = {
      blockedBy: ["positioning"] as MarkRef[],
      provisionalOn: ["positioning"] as MarkRef[],
      unchecked: ["situation"] as MarkRef[],
    };
    const lines = (status: FoundationResult["status"], skipped: boolean) => {
      const { state, waitingFor, restsOn, unchecked } = foundationLines({
        status,
        skipped,
        ...lists,
      });
      return { state, waitingFor, restsOn, unchecked };
    };

    it("a given result shows its unchecked line and no rests-on or waiting line", () => {
      expect(lines("given", false)).toEqual({
        state: "given",
        waitingFor: [],
        restsOn: [],
        unchecked: ["situation"],
      });
    });

    it("a derived result shows what it rests on and what it is unchecked against", () => {
      expect(lines("derived", false)).toEqual({
        state: "derived",
        waitingFor: [],
        restsOn: ["positioning"],
        unchecked: ["situation"],
      });
    });

    it("a blocked result waits for its causes and shows no mark line", () => {
      expect(lines("blocked", false)).toEqual({
        state: "waiting",
        waitingFor: ["positioning"],
        restsOn: [],
        unchecked: [],
      });
    });

    it("a skipped or an open result shows its state and no mark line", () => {
      expect(lines("open", true)).toEqual({
        state: "skipped",
        waitingFor: [],
        restsOn: [],
        unchecked: [],
      });
      expect(lines("open", false)).toEqual({
        state: "empty",
        waitingFor: [],
        restsOn: [],
        unchecked: [],
      });
    });
  });

  describe("personality in the view", () => {
    it("holds the state keys, the values and the points", () => {
      const row = (positioning: keyof typeof POSITIONING, entries?: StoredEntry[]) => {
        const node = personality(toBusinessView(project_(positioning, entries)));
        return `${node.state} ${node.waitingFor.join(",") || "-"} ${node.controls.join(",") || "-"}`;
      };
      expect(row("agreed")).toBe("empty - draft,describe,skip");
      expect(row("agreed", [])).toBe("empty - draft,describe,skip");
      expect(row("agreed", [SKIP_ENTRY])).toBe("skipped - draft,describe");
      expect(row("agreed", [GIVEN_ENTRY])).toBe("given - edit");
      expect(row("agreed", [SKIP_ENTRY, GIVEN_ENTRY])).toBe("given - edit");
      expect(row("open")).toBe("waiting positioning -");
      expect(row("stale")).toBe("waiting positioning -");
      expect(row("skipped")).toBe("empty - draft,describe,skip");
    });

    it("maps the five points: a value of 0, 25, 50, 75 and 100 is point 1 to 5", () => {
      const node = personality(
        toBusinessView(
          project_("agreed", [
            storedEntrySchema.parse({
              id: "g",
              node: "identity-frame",
              kind: "given",
              payload: {
                axes: { playful: 0, expressive: 25, structured: 50, warm: 75, premium: 100 },
              },
              createdAt: at,
            }),
          ]),
        ),
      );
      expect(node.axes?.map((a) => [a.value, a.point])).toEqual([
        [0, 1],
        [25, 2],
        [50, 3],
        [75, 4],
        [100, 5],
      ]);
      expect(node.person).toBeNull();
    });

    it("shows no value and no answer while the node is open or skipped", () => {
      for (const entries of [undefined, [SKIP_ENTRY]]) {
        const node = personality(toBusinessView(project_("agreed", entries)));
        expect(node.axes).toBeNull();
        expect(node.person).toBeNull();
        expect(node.never).toBeNull();
      }
    });

    it("names the fields the card lists, in order, and has the node first and only", () => {
      const view = toBusinessView(project_("agreed"));
      expect(view.foundation.map((n) => n.id)).toEqual([
        "identity-frame",
        "architecture",
        "name",
        "core-idea",
        "verbal",
        "logo-type",
        "logo-mark",
        "color",
        "typography",
      ]);
      expect(coreIdea(view).fields).toEqual(["remember", "coreIdea"]);
      expect(logoTypeNode(view).fields).toEqual(["appIcon", "logoType"]);
      expect(personality(view).fields).toEqual(["person", "never", "personality"]);
      expect(architecture(view).fields).toEqual(["subBrands", "architecture"]);
      expect(nameNode(view).fields).toEqual(["workingName"]);
      expect(colorNode(view).fields).toEqual([
        "signature",
        "neutral",
        "canvas",
        "lineup",
        "crowded",
      ]);
      expect(typographyNode(view).fields).toEqual(["scripts", "readingFace", "displayFace"]);
    });

    it("the newest entry wins in whatever order the entries are stored", () => {
      const a = personality(toBusinessView(project_("agreed", [SKIP_ENTRY, GIVEN_ENTRY])));
      const b = personality(toBusinessView(project_("agreed", [GIVEN_ENTRY, SKIP_ENTRY])));
      expect(a.state).toBe("given");
      expect(b.state).toBe("given");
    });

    it("an absent foundation is no entry", () => {
      expect(toBusinessView(project_("agreed")).foundation).toEqual(
        toBusinessView(project_("agreed", [])).foundation,
      );
    });
  });

  // T29, rows 15 to 17 and 20, the data half.
  describe("architecture derived", () => {
    it("row 15: with positioning agreed and the answer no, the node is derived by rule architecture-derive-1", () => {
      const node = architecture(toBusinessView(project_("agreed", [ANSWER(false)])));
      expect(node.state).toBe("derived");
      expect(node.subBrands).toBe(false);
      expect(node.value).toEqual({
        key: "business.architecture.single",
        rule: "architecture-derive-1",
      });
      expect(node.result.status).toBe("derived");
      expect(node.restsOn).toEqual([]);
      expect(node.unchecked).toEqual([]);
      expect(node.waitingFor).toEqual([]);
      expect(node.controls).toEqual([]);
    });

    it("row 15, before the answer: empty, no answer, no value, and the question is offered", () => {
      for (const entries of [undefined, []]) {
        const node = architecture(toBusinessView(project_("agreed", entries)));
        expect(node.state).toBe("empty");
        expect(node.subBrands).toBeNull();
        expect(node.value).toBeNull();
        expect(node.controls).toEqual(["answer"]);
      }
    });

    it("stores no derived value: the stored entry holds the answer and the view derives the value", () => {
      const entry = ANSWER(false);
      expect(JSON.stringify(entry)).not.toContain("single");
      expect(JSON.stringify(entry)).not.toContain("architecture-derive-1");
    });
  });

  describe("architecture yes", () => {
    it("row 16: the answer yes is not in this version, shows no value, and name waits for architecture", () => {
      const view = toBusinessView(project_("agreed", [ANSWER(true)]));
      const node = architecture(view);
      expect(node.state).toBe("notInVersion");
      expect(node.subBrands).toBe(true);
      expect(node.value).toBeNull();
      expect(node.result).toMatchObject({ status: "open", skipped: false });
      expect(node.controls).toEqual([]);
      expect(node.restsOn).toEqual([]);
      expect(node.unchecked).toEqual([]);
      const name = nameNode(view);
      expect(name.state).toBe("waiting");
      expect(name.waitingFor).toEqual(["architecture"]);
      expect(name.result).toMatchObject({ status: "blocked", blockedBy: ["architecture"] });
      expect(name.controls).toEqual(["give"]);
    });

    it("a yes while positioning is open waits for positioning: a block wins over notInVersion", () => {
      for (const positioning of ["open", "stale"] as const) {
        const node = architecture(toBusinessView(project_(positioning, [ANSWER(true)])));
        expect(node.state, positioning).toBe("waiting");
        expect(node.waitingFor, positioning).toEqual(["positioning"]);
        expect(node.subBrands, positioning).toBe(true);
      }
      expect(architecture(toBusinessView(project_("skipped", [ANSWER(true)]))).state).toBe(
        "notInVersion",
      );
    });

    it("notInVersion is the open state of a stored yes only: no answer is empty", () => {
      expect(architecture(toBusinessView(project_("agreed", []))).state).toBe("empty");
      expect(architecture(toBusinessView(project_("agreed", [ANSWER(false)]))).state).toBe(
        "derived",
      );
    });
  });

  describe("architecture marks", () => {
    it("row 17: the three projects give W4's results and show the saved answer without a value", () => {
      const noChoiceNo = architecture(toBusinessView(project_("open", [ANSWER(false)])));
      const skippedNo = architecture(toBusinessView(project_("skipped", [ANSWER(false)])));
      const noChoiceNone = architecture(toBusinessView(project_("open", [])));
      expect(noChoiceNo.result).toEqual({
        status: "blocked",
        skipped: false,
        blockedBy: ["positioning"],
        provisionalOn: [],
        unchecked: [],
      });
      expect(skippedNo.result).toEqual({
        status: "derived",
        skipped: false,
        blockedBy: [],
        provisionalOn: ["positioning"],
        unchecked: [],
      });
      expect(noChoiceNone.result).toEqual({
        status: "blocked",
        skipped: false,
        blockedBy: ["positioning"],
        provisionalOn: [],
        unchecked: [],
      });
    });

    it("row 17, first: waits for positioning with the saved answer and no value", () => {
      const node = architecture(toBusinessView(project_("open", [ANSWER(false)])));
      expect(node.state).toBe("waiting");
      expect(node.waitingFor).toEqual(["positioning"]);
      expect(node.subBrands).toBe(false);
      expect(node.value).toBeNull();
      expect(node.restsOn).toEqual([]);
      expect(node.unchecked).toEqual([]);
    });

    it("row 17, second: derived with the value, provisional, resting on positioning", () => {
      const node = architecture(toBusinessView(project_("skipped", [ANSWER(false)])));
      expect(node.state).toBe("derived");
      expect(node.value).not.toBeNull();
      expect(node.restsOn).toEqual(["positioning"]);
      expect(node.unchecked).toEqual([]);
      expect(node.waitingFor).toEqual([]);
    });

    it("row 17, third: waits for positioning with the question still offered", () => {
      const node = architecture(toBusinessView(project_("open", [])));
      expect(node.state).toBe("waiting");
      expect(node.waitingFor).toEqual(["positioning"]);
      expect(node.subBrands).toBeNull();
      expect(node.controls).toEqual(["answer"]);
    });

    it("a stale positioning shows the same as an open one", () => {
      const node = architecture(toBusinessView(project_("stale", [ANSWER(false)])));
      expect(node.state).toBe("waiting");
      expect(node.value).toBeNull();
    });

    it("the question is offered while no entry exists whatever the marks, and never after one", () => {
      for (const positioning of Object.keys(POSITIONING) as Array<keyof typeof POSITIONING>) {
        expect(
          architecture(toBusinessView(project_(positioning, []))).controls,
          positioning,
        ).toEqual(["answer"]);
        for (const subBrands of [false, true]) {
          expect(
            architecture(toBusinessView(project_(positioning, [ANSWER(subBrands)]))).controls,
          ).toEqual([]);
        }
      }
    });
  });

  describe("the working name in the view", () => {
    it("row 18: a given name shows with state given, no mark, and `edit` alone", () => {
      const node = nameNode(toBusinessView(project_("agreed", [ANSWER(false), NAME()])));
      expect(node.state).toBe("given");
      expect(node.name).toBe("ORIVILO");
      expect(node.unchecked).toEqual([]);
      expect(node.restsOn).toEqual([]);
      expect(node.controls).toEqual(["edit"]);
    });

    it("row 20: before, waits for positioning with give offered; after, given and unchecked positioning", () => {
      const before = nameNode(toBusinessView(project_("open", [])));
      expect(before.state).toBe("waiting");
      expect(before.waitingFor).toEqual(["positioning"]);
      expect(before.name).toBeNull();
      expect(before.controls).toEqual(["give"]);
      const after = nameNode(toBusinessView(project_("open", [NAME()])));
      expect(after.state).toBe("given");
      expect(after.name).toBe("ORIVILO");
      expect(after.unchecked).toEqual(["positioning"]);
      expect(after.result).toMatchObject({ status: "given", unchecked: ["positioning"] });
      expect(after.controls).toEqual(["edit"]);
    });

    it("with no entry and nothing blocking it is empty and offers give; a stored name shows in any state", () => {
      const empty = nameNode(toBusinessView(project_("agreed", [ANSWER(false)])));
      expect(empty.state).toBe("empty");
      expect(empty.controls).toEqual(["give"]);
      expect(empty.name).toBeNull();
      for (const positioning of Object.keys(POSITIONING) as Array<keyof typeof POSITIONING>) {
        expect(nameNode(toBusinessView(project_(positioning, [NAME("ชื่อ")]))).name).toBe("ชื่อ");
      }
    });

    it("a name stays given when positioning goes stale or architecture is yes (W4 case 5)", () => {
      const view = toBusinessView(project_("stale", [ANSWER(true), NAME()]));
      expect(nameNode(view).state).toBe("given");
      expect(nameNode(view).unchecked).toEqual(["positioning"]);
      const yes = nameNode(toBusinessView(project_("agreed", [ANSWER(true), NAME()])));
      expect(yes.state).toBe("given");
      expect(yes.unchecked).toEqual(["architecture"]);
    });

    it("the name is the typed text: it is neither the project's name nor derived from it", () => {
      const view = toBusinessView(project_("agreed", [NAME("Other")]));
      expect(nameNode(view).name).toBe("Other");
      expect(view.projectName).not.toBe("Other");
      expect(nameNode(toBusinessView(project_("agreed", []))).name).toBeNull();
    });
  });

  describe("controls match the door for architecture and name", () => {
    const SETS: Record<string, StoredEntry[]> = {
      none: [],
      "answer no": [ANSWER(false)],
      "answer yes": [ANSWER(true)],
      name: [NAME()],
      "answer yes and name": [ANSWER(true), NAME()],
      "personality skipped": [SKIP_ENTRY],
    };

    it("offers answer, and give or edit, exactly when entryAllowed is true, for every fixture", () => {
      for (const positioning of Object.keys(POSITIONING) as Array<keyof typeof POSITIONING>) {
        for (const [label, entries] of Object.entries(SETS)) {
          const view = toBusinessView(project_(positioning, entries));
          const gate = { state: view.positioning.gate, skipped: view.positioning.skipped };
          const { roots, newest } = foundationState(gate, entries);
          expect(architecture(view).controls.includes("answer"), `${positioning} / ${label}`).toBe(
            entryAllowed({ node: "architecture", kind: "answered" }, { roots, newest }),
          );
          const node = nameNode(view);
          expect(
            node.controls.includes(node.name === null ? "give" : "edit"),
            `${positioning} / ${label}`,
          ).toBe(entryAllowed({ node: "name", kind: "given" }, { roots, newest }));
        }
      }
    });
  });

  describe("controls match the door", () => {
    const ENTRIES: Record<string, StoredEntry[]> = {
      none: [],
      skipped: [SKIP_ENTRY],
      given: [GIVEN_ENTRY],
      "skipped then given": [SKIP_ENTRY, GIVEN_ENTRY],
    };

    it("offers a control exactly when entryAllowed is true, for every fixture and kind", () => {
      for (const positioning of Object.keys(POSITIONING) as Array<keyof typeof POSITIONING>) {
        for (const [name, entries] of Object.entries(ENTRIES)) {
          const view = toBusinessView(project_(positioning, entries));
          const node = personality(view);
          const gate = { state: view.positioning.gate, skipped: view.positioning.skipped };
          const { roots, newest } = foundationState(gate, entries);
          const door = (kind: "given" | "skipped") =>
            entryAllowed({ node: "identity-frame", kind }, { roots, newest });
          const label = `${positioning} / ${name}`;
          // A saved answer is changed through `edit` (ADR 0029).
          const write = node.axes === null ? "describe" : "edit";
          expect(node.controls.includes(write), label).toBe(door("given"));
          expect(node.controls.includes("skip"), label).toBe(door("skipped"));
        }
      }
    });

    it("offers describe once and skip once, and no skip after a skip", () => {
      expect(personality(toBusinessView(project_("agreed", []))).controls).toEqual([
        "draft",
        "describe",
        "skip",
      ]);
      expect(personality(toBusinessView(project_("agreed", [SKIP_ENTRY]))).controls).toEqual([
        "draft",
        "describe",
      ]);
      expect(personality(toBusinessView(project_("agreed", [GIVEN_ENTRY]))).controls).toEqual([
        "edit",
      ]);
    });
  });

  // ORV-298 tech notes section 13, T13 to T15: spec rows 2, 5, 6, 7 and 8, the data half.
  describe("colour in the view", () => {
    const LIME_A = { name: "lime-a", hex: "#C6F432" };
    const LIME_B = { name: "lime-b", hex: "#B5E61D" };
    const EVERY: Lineup = [
      LIME_A,
      LIME_B,
      { name: "cyan-a", hex: "#00C8E0" },
      { name: "cyan-b", hex: "#10D0E8" },
      { name: "magenta-a", hex: "#D020B0" },
      { name: "magenta-b", hex: "#E030C0" },
      { name: "teal-a", hex: "#00C8A0" },
      { name: "teal-b", hex: "#10D0A8" },
    ];

    it("decides neutral and canvas and keeps the signature open with no lineup", () => {
      const node = colorNode(toBusinessView(project_("agreed", [GIVEN_ENTRY])));
      expect(node.state).toBe("partly");
      expect(node.result.status).toBe("open");
      expect(node.decisions).toEqual({
        signature: null,
        neutral: { value: "warm", rule: "color.neutral.warm" },
        canvas: { value: "soft", rule: "color.canvas.soft" },
      });
      expect(node.signatureOpen).toEqual({ why: "waitsForLineup" });
      expect(node.needsPersonality).toBe(false);
      expect(node.notDecided).toBe(false);
      expect(node.points).toEqual({ expressive: 4, warm: 4, premium: 4 });
      expect(node.lineup).toBeNull();
      expect(node.crowded).toBeNull();
      // A partly state with a decision made: the lineup can be given and an own colour kept.
      expect(node.controls).toEqual(["give", "giveOwn", "draft", "own"]);
      expect(node.restsOn).toEqual([]);
      expect(node.unchecked).toEqual([]);
      expect(node.waitingFor).toEqual([]);
    });

    it("decides the signature with its rule once a lineup is stored, and offers the own colour only", () => {
      const node = colorNode(toBusinessView(project_("agreed", [GIVEN_ENTRY, LINEUP()])));
      expect(node.state).toBe("derived");
      expect(node.decisions?.signature).toEqual({
        value: "lime",
        rule: "color.signature.lime-warm",
        because: "signature",
        preferred: null,
      });
      expect(node.signatureOpen).toBeNull();
      expect(node.lineup).toEqual(STAND_IN_LINEUP);
      expect(node.crowded).toEqual(["ink", "orange", "violet"]);
      expect(node.controls).toEqual(["change", "giveOwn", "draft", "own"]);
    });

    it("a crowded lime gives the fallback with lime as the preferred family", () => {
      const node = colorNode(
        toBusinessView(
          project_("agreed", [GIVEN_ENTRY, LINEUP([...STAND_IN_LINEUP, LIME_A, LIME_B])]),
        ),
      );
      expect(node.state).toBe("derived");
      expect(node.decisions?.signature).toEqual({
        value: "cyan",
        rule: "color.signature.cyan-warm-fallback",
        because: "fallback",
        preferred: "lime",
      });
      expect(node.crowded).toContain("lime");
    });

    it("both candidates crowded leaves the signature open, with no value invented", () => {
      const node = colorNode(toBusinessView(project_("agreed", [GIVEN_ENTRY, LINEUP(EVERY)])));
      expect(node.state).toBe("partly");
      expect(node.decisions?.signature).toBeNull();
      expect(node.signatureOpen).toEqual({ why: "bothCrowded", first: "lime", second: "cyan" });
      expect(node.decisions?.neutral?.value).toBe("warm");
      // crowded-path-1: the next step is the own colour, never a crowded candidate; the lineup can be changed.
      expect(node.controls).toEqual(["change", "giveOwn", "draft", "own"]);
    });

    it("waits for the personality, or asks for it once skipped", () => {
      const skippedP = colorNode(toBusinessView(project_("agreed", [SKIP_ENTRY])));
      expect(skippedP.state).toBe("needsAnswer");
      expect(skippedP.result).toMatchObject({ status: "open", provisionalOn: ["identity-frame"] });
      expect(skippedP.needsPersonality).toBe(true);
      expect(skippedP.decisions).toEqual({ signature: null, neutral: null, canvas: null });
      expect(skippedP.restsOn).toEqual([]);
      expect(skippedP.unchecked).toEqual([]);
      expect(skippedP.controls).toEqual(["give", "draft", "own"]);

      const none = colorNode(toBusinessView(project_("agreed", [])));
      expect(none.state).toBe("waiting");
      expect(none.waitingFor).toEqual(["identity-frame"]);
      expect(none.decisions).toBeNull();
      expect(none.signatureOpen).toBeNull();
      expect(none.needsPersonality).toBe(false);
      expect(none.points).toBeNull();
      expect(none.controls).toEqual(["give", "own"]);

      const open = colorNode(toBusinessView(project_("open", [])));
      expect(open.state).toBe("waiting");
      expect(open.waitingFor).toEqual(["positioning"]);
      expect(open.decisions).toBeNull();
      expect(open.controls).toEqual(["give", "own"]);
    });

    it("shows the lineup and its audit in every result, a blocked one too", () => {
      const node = colorNode(toBusinessView(project_("open", [LINEUP()])));
      expect(node.state).toBe("waiting");
      expect(node.lineup).toEqual(STAND_IN_LINEUP);
      expect(node.crowded).toEqual(["ink", "orange", "violet"]);
      expect(node.decisions).toBeNull();
      // A stored lineup can be changed in a waiting state too (`lineup-change-1`).
      expect(node.controls).toEqual(["change", "own"]);
    });

    it("keeps the lineup in the order the person gave it", () => {
      const reversed = [...STAND_IN_LINEUP].reverse();
      expect(colorNode(toBusinessView(project_("agreed", [LINEUP(reversed)]))).lineup).toEqual(
        reversed,
      );
    });

    // ORV-320 rows 12, 14 and 16 (the data half): the palette and the thin-lineup fact on the node.
    it("carries the palette: 35 roles, the seven checks, no failed check, and the gate shut", () => {
      const node = colorNode(toBusinessView(project_("agreed", [GIVEN_ENTRY, LINEUP()])));
      const expected = colorOf(newestByNode([GIVEN_ENTRY, LINEUP()]));
      expect(Object.keys(node.roles)).toHaveLength(35);
      expect(node.roles).toEqual(expected.roles);
      expect(node.checks.map((check) => check.id)).toEqual([
        "E1",
        "E2",
        "E3",
        "E4",
        "E5",
        "E7",
        "E8",
      ]);
      expect(node.checks).toEqual(expected.checks);
      expect(node.failedChecks).toEqual([]);
      expect(node.gated).toBe(false);
    });

    it("with no lineup the signature roles are absent and the neutral and canvas roles show", () => {
      const node = colorNode(toBusinessView(project_("agreed", [GIVEN_ENTRY])));
      expect(Object.keys(node.roles)).toEqual(PALETTE_ROLES.slice(15));
      expect(node.checks.filter((c) => c.result === "not-run").map((c) => c.id)).toEqual([
        "E1",
        "E5",
      ]);
      expect(node.lineupThin).toBeNull();
    });

    it("holds no role and no check while the colour is blocked, and with no personality given", () => {
      for (const node of [
        colorNode(toBusinessView(project_("open", [LINEUP()]))),
        colorNode(toBusinessView(project_("agreed", [SKIP_ENTRY, LINEUP()]))),
        colorNode(toBusinessView(project_("agreed", []))),
      ]) {
        expect(node.roles).toEqual({});
        expect(node.gated).toBe(false);
        expect(node.failedChecks).toEqual([]);
      }
      expect(colorNode(toBusinessView(project_("open", [LINEUP()]))).checks).toEqual([]);
    });

    it("says a lineup of one or two is thin, with its count, and still decides and shows the palette", () => {
      for (const count of [1, 2]) {
        const lineup = STAND_IN_LINEUP.slice(0, count);
        const node = colorNode(toBusinessView(project_("agreed", [GIVEN_ENTRY, LINEUP(lineup)])));
        expect(node.lineupThin, `${count}`).toEqual({ count });
        expect(node.decisions?.signature?.value, `${count}`).toBe("lime");
        expect(Object.keys(node.roles), `${count}`).toHaveLength(35);
        expect(node.needsPersonality, `${count}`).toBe(false);
      }
      // Shown in every result, the blocked one too, as the lineup is.
      const blocked = colorNode(
        toBusinessView(project_("open", [LINEUP(STAND_IN_LINEUP.slice(0, 2))])),
      );
      expect(blocked.lineupThin).toEqual({ count: 2 });
    });

    it("says nothing of a lineup of three or more, or of none", () => {
      for (const lineup of [STAND_IN_LINEUP.slice(0, 3), STAND_IN_LINEUP]) {
        const node = colorNode(toBusinessView(project_("agreed", [GIVEN_ENTRY, LINEUP(lineup)])));
        expect(node.lineupThin, `${lineup.length}`).toBeNull();
      }
      expect(colorNode(toBusinessView(project_("agreed", [GIVEN_ENTRY]))).lineupThin).toBeNull();
    });

    it("reads the size of a thin lineup from the one engine constant", async () => {
      vi.resetModules();
      vi.doMock("./expression", async (importOriginal) => ({
        ...(await importOriginal<typeof import("./expression")>()),
        LINEUP_THIN_BELOW: 5,
      }));
      try {
        const { toBusinessView: build } = await import("./view");
        const node = colorNode(
          build(project_("agreed", [GIVEN_ENTRY, LINEUP(STAND_IN_LINEUP.slice(0, 4))])),
        );
        expect(node.lineupThin).toEqual({ count: 4 });
      } finally {
        vi.doUnmock("./expression");
        vi.resetModules();
      }
    });

    it("its JSON holds keys, rule ids and the person's names and colours, no catalog text", () => {
      const view = toBusinessView(project_("agreed", [GIVEN_ENTRY, LINEUP()]));
      const json = JSON.stringify(colorNode(view));
      for (const text of ["Worked out", "Lime", "Warm greys", "Rule:", "Waits for"]) {
        expect(json).not.toContain(text);
      }
      expect(json).toContain("color.signature.lime-warm");
    });
  });

  describe("expression marks", () => {
    it("colour takes the marks of W8 cases 2 and 3, with a partial decision too", () => {
      const agreed = colorNode(toBusinessView(project_("agreed", [GIVEN_ENTRY, LINEUP()])));
      const skipped = colorNode(toBusinessView(project_("skipped", [GIVEN_ENTRY, LINEUP()])));
      expect(skipped.state).toBe("derived");
      expect(skipped.restsOn).toEqual(["positioning"]);
      expect(skipped.unchecked).toEqual([]);
      expect(skipped.result.provisionalOn).toEqual(["positioning"]);
      const stale = colorNode(toBusinessView(project_("stale", [GIVEN_ENTRY, LINEUP()])));
      expect(stale.state).toBe("derived");
      expect(stale.restsOn).toEqual([]);
      expect(stale.unchecked).toEqual(["positioning"]);
      // The marks change no decision.
      expect(skipped.decisions).toEqual(agreed.decisions);
      expect(stale.decisions).toEqual(agreed.decisions);
      // Skipped with no lineup: partly, with both provisional lines.
      const partly = colorNode(toBusinessView(project_("skipped", [GIVEN_ENTRY])));
      expect(partly.state).toBe("partly");
      expect(partly.restsOn).toEqual(["positioning"]);
      expect(partly.decisions?.neutral?.value).toBe("warm");
      // Stale with no lineup: partly, unchecked against positioning.
      const partlyStale = colorNode(toBusinessView(project_("stale", [GIVEN_ENTRY])));
      expect(partlyStale.state).toBe("partly");
      expect(partlyStale.unchecked).toEqual(["positioning"]);
      expect(partlyStale.restsOn).toEqual([]);
    });
  });

  describe("expression marks, typography", () => {
    // W8 cases 4, 3 and 5 for typography, and the fourth fixture of row 21.
    it("row 21, first: derived, provisional on the personality the person skipped", () => {
      const node = typographyNode(toBusinessView(project_("agreed", [SKIP_ENTRY, TYPOGRAPHY()])));
      expect(node.state).toBe("derived");
      expect(node.restsOn).toEqual(["identity-frame"]);
      expect(node.unchecked).toEqual([]);
      expect(node.result.provisionalOn).toEqual(["identity-frame"]);
      expect(node.faces).toEqual(typographyOf("thai-latin"));
    });

    it("row 21, second: derived, not yet checked against a stale positioning", () => {
      const node = typographyNode(toBusinessView(project_("stale", [GIVEN_ENTRY, TYPOGRAPHY()])));
      expect(node.state).toBe("derived");
      expect(node.restsOn).toEqual([]);
      expect(node.unchecked).toEqual(["positioning"]);
      expect(node.faces).toEqual(typographyOf("thai-latin"));
    });

    it("row 21, third: waits for the personality, shows the saved answer and no family", () => {
      const node = typographyNode(toBusinessView(project_("agreed", [TYPOGRAPHY()])));
      expect(node.state).toBe("waiting");
      expect(node.waitingFor).toEqual(["identity-frame"]);
      expect(node.scripts).toBe("thai-latin");
      expect(node.faces).toBeNull();
    });

    it("row 21, fourth: waits for positioning, shows the saved answer and no family", () => {
      const node = typographyNode(toBusinessView(project_("open", [TYPOGRAPHY()])));
      expect(node.state).toBe("waiting");
      expect(node.waitingFor).toEqual(["positioning"]);
      expect(node.result.blockedBy).toEqual(["positioning"]);
      expect(node.scripts).toBe("thai-latin");
      expect(node.faces).toBeNull();
    });

    it("positioning skipped and a given personality: derived, provisional on positioning", () => {
      const node = typographyNode(toBusinessView(project_("skipped", [GIVEN_ENTRY, TYPOGRAPHY()])));
      expect(node.state).toBe("derived");
      expect(node.restsOn).toEqual(["positioning"]);
    });

    it("the marks change no family", () => {
      const faces = (positioning: keyof typeof POSITIONING) =>
        typographyNode(toBusinessView(project_(positioning, [GIVEN_ENTRY, TYPOGRAPHY()]))).faces;
      expect(faces("skipped")).toEqual(faces("agreed"));
      expect(faces("stale")).toEqual(faces("agreed"));
    });
  });

  describe("expression lines", () => {
    const result = (over: Partial<FoundationResult>): FoundationResult => ({
      status: "open",
      skipped: false,
      blockedBy: [],
      provisionalOn: [],
      unchecked: [],
      ...over,
    });

    it("an open result reads partly with a decision made and needsAnswer without", () => {
      const open = result({ provisionalOn: ["positioning"], unchecked: ["identity-frame"] });
      expect(expressionLines(open, 1)).toEqual({
        result: open,
        state: "partly",
        waitingFor: [],
        restsOn: ["positioning"],
        unchecked: ["identity-frame"],
      });
      expect(expressionLines(open, 2).state).toBe("partly");
      expect(expressionLines(open, 0)).toEqual({
        result: open,
        state: "needsAnswer",
        waitingFor: [],
        restsOn: [],
        unchecked: [],
      });
    });

    it("every other status reads as foundationLines gives it, whatever the count", () => {
      for (const decided of [0, 1, 3]) {
        for (const status of ["blocked", "derived", "given"] as const) {
          const r = result({
            status,
            blockedBy: status === "blocked" ? ["positioning"] : [],
            provisionalOn: status === "derived" ? ["positioning"] : [],
            unchecked: status === "given" ? ["positioning"] : [],
          });
          expect(expressionLines(r, decided), `${status} ${decided}`).toEqual(foundationLines(r));
        }
      }
    });
  });

  describe("controls match the door for colour", () => {
    const SETS: Record<string, StoredEntry[]> = {
      none: [],
      lineup: [LINEUP()],
      personality: [GIVEN_ENTRY],
      "personality and lineup": [GIVEN_ENTRY, LINEUP()],
      "personality skipped": [SKIP_ENTRY],
    };

    // ORV-321 (ADR 0023, F11): the lineup control is `give` with no lineup stored and `change` with
    // one, and it is offered exactly when entryAllowed is true (which it is in every state).
    it("offers give or change exactly when entryAllowed is true, for every fixture", () => {
      for (const positioning of Object.keys(POSITIONING) as Array<keyof typeof POSITIONING>) {
        for (const [label, entries] of Object.entries(SETS)) {
          const view = toBusinessView(project_(positioning, entries));
          const gate = { state: view.positioning.gate, skipped: view.positioning.skipped };
          const { roots, newest } = foundationState(gate, entries);
          const { controls } = colorNode(view);
          const allowed = entryAllowed(
            { node: "competitive-frame", kind: "lineup" },
            { roots, newest },
          );
          const stored = newest["competitive-frame"] !== null;
          expect(allowed, `${positioning} / ${label}`).toBe(true);
          expect(controls.includes("give"), `${positioning} / ${label}`).toBe(allowed && !stored);
          expect(controls.includes("change"), `${positioning} / ${label}`).toBe(allowed && stored);
        }
      }
    });
  });

  // ORV-321 rows 19 to 21 and 23 (the data half): `own-colour-1`, `color-culture-1`, `crowded-path-1`.
  describe("the owner's colour in the view", () => {
    const OWN = (hex = "#7A22C7"): StoredEntry =>
      storedEntrySchema.parse({
        id: "o1",
        node: "color",
        kind: "own",
        payload: { hex },
        createdAt: "2026-11-19T08:00:00.000Z",
      });
    const EVERY_CROWDED: Lineup = [
      { name: "lime-a", hex: "#C6F432" },
      { name: "lime-b", hex: "#B5E61D" },
      { name: "cyan-a", hex: "#00C8E0" },
      { name: "cyan-b", hex: "#10D0E8" },
    ];
    const SETS: Record<string, StoredEntry[]> = {
      none: [],
      lineup: [LINEUP()],
      personality: [GIVEN_ENTRY],
      "personality and lineup": [GIVEN_ENTRY, LINEUP()],
      "personality skipped": [SKIP_ENTRY],
      "both crowded": [GIVEN_ENTRY, LINEUP(EVERY_CROWDED)],
      "personality, lineup and own colour": [GIVEN_ENTRY, LINEUP(), OWN()],
      "personality and own colour": [GIVEN_ENTRY, OWN()],
    };

    it("offers giveOwn exactly when giveOwnOffered is true, for every fixture", () => {
      for (const positioning of Object.keys(POSITIONING) as Array<keyof typeof POSITIONING>) {
        for (const [label, entries] of Object.entries(SETS)) {
          const view = toBusinessView(project_(positioning, entries));
          const gate = { state: view.positioning.gate, skipped: view.positioning.skipped };
          const { roots, newest } = foundationState(gate, entries);
          expect(colorNode(view).controls.includes("giveOwn"), `${positioning} / ${label}`).toBe(
            giveOwnOffered({ roots, newest }),
          );
          expect(entryAllowed({ node: "color", kind: "own" }, { roots, newest })).toBe(true);
        }
      }
    });

    it("offers giveOwn in a decided state, a partly state and a both-crowded state, with no own colour stored", () => {
      const controls = (entries: StoredEntry[]) =>
        colorNode(toBusinessView(project_("agreed", entries))).controls;
      const asked = ["draft", "own"];
      expect(controls([GIVEN_ENTRY, LINEUP()])).toEqual(["change", "giveOwn", ...asked]);
      expect(controls([GIVEN_ENTRY])).toEqual(["give", "giveOwn", ...asked]);
      expect(controls([GIVEN_ENTRY, LINEUP(EVERY_CROWDED)])).toEqual([
        "change",
        "giveOwn",
        ...asked,
      ]);
      // Not in a state that makes no decision: no personality, a skipped one, a waiting node.
      expect(controls([])).toEqual(["give", "own"]);
      expect(controls([SKIP_ENTRY])).toEqual(["give", ...asked]);
      expect(controls([LINEUP()])).toEqual(["change", "own"]);
      expect(colorNode(toBusinessView(project_("open", []))).controls).toEqual(["give", "own"]);
    });

    it("keeps the owner's colour and takes giveOwn away once one is stored", () => {
      const node = colorNode(toBusinessView(project_("agreed", [GIVEN_ENTRY, LINEUP(), OWN()])));
      // The lineup can still be changed; only the owner's colour is given once.
      expect(node.controls).toEqual(["change", "draft", "own"]);
      expect(node.own).toMatchObject({ hex: "#7A22C7", family: "violet", label: "own" });
      expect(node.own?.checks).toHaveLength(5);
      expect(node.state).toBe("given");
      expect(colorNode(toBusinessView(project_("agreed", [GIVEN_ENTRY, OWN()]))).controls).toEqual([
        "give",
        "draft",
        "own",
      ]);
    });

    it("holds no own colour while none is stored, and one takes the rules' signature away", () => {
      const without = colorNode(toBusinessView(project_("agreed", [GIVEN_ENTRY, LINEUP()])));
      const withOwn = colorNode(
        toBusinessView(project_("agreed", [GIVEN_ENTRY, LINEUP(), OWN("#785A00")])),
      );
      expect(without.own).toBeNull();
      expect(withOwn.own?.culture).toEqual(["culture.yellow", "culture.political"]);
      // The greys and the background stay; the signature, its roles and its checks leave.
      expect(withOwn.carried?.from).toBe("own");
      expect(withOwn.decisions).toEqual({ ...without.decisions, signature: null });
      expect(withOwn).toMatchObject({ roles: {}, checks: [], signatureOpen: null });
      expect(without.decisions?.signature).not.toBeNull();
    });

    it("carries the cautions of the rules' signature, none on any state the rules reach", () => {
      for (const entries of Object.values(SETS)) {
        const node = colorNode(toBusinessView(project_("agreed", entries)));
        expect(node.signatureCulture).toEqual([]);
      }
    });

    it("carries the cautions of the signature as the outcome gives them", () => {
      const entries = [GIVEN_ENTRY, LINEUP()];
      const real = expressionOf(newestByNode(entries));
      vi.mocked(expressionOf).mockReturnValueOnce({
        ...real,
        color: { ...real.color, signatureCulture: ["culture.yellow", "culture.political"] },
      });
      const node = colorNode(toBusinessView(project_("agreed", entries)));
      expect(node.signatureCulture).toEqual(["culture.yellow", "culture.political"]);
    });

    // ORV-363 tech notes section 5: nothing of the rules' signature stays beside another colour.
    it("takes every part of the rules' signature away, a failed check's too", () => {
      const view = (entries: StoredEntry[]) => {
        const real = expressionOf(newestByNode(entries));
        vi.mocked(expressionOf).mockReturnValueOnce({
          ...real,
          color: {
            ...real.color,
            gated: true,
            failedChecks: ["E7"],
            signatureCulture: ["culture.yellow"],
            signatureOpen: { why: "waitsForLineup" },
          },
        });
        return colorNode(toBusinessView(project_("agreed", entries)));
      };
      expect(view([GIVEN_ENTRY, LINEUP()])).toMatchObject({
        gated: true,
        failedChecks: ["E7"],
        signatureCulture: ["culture.yellow"],
        signatureOpen: { why: "waitsForLineup" },
      });
      const another = view([GIVEN_ENTRY, LINEUP(), OWN()]);
      expect(another).toMatchObject({
        gated: false,
        failedChecks: [],
        signatureCulture: [],
        signatureOpen: null,
        checks: [],
      });
      expect(another.roles).toEqual({});
    });

    it("a blocked colour holds no own colour and no caution", () => {
      const node = colorNode(toBusinessView(project_("open", [LINEUP()])));
      expect(node.state).toBe("waiting");
      expect(node.own).toBeNull();
      expect(node.signatureCulture).toEqual([]);
    });

    it("both candidates crowded: the signature stays open and the control is the own colour", () => {
      const node = colorNode(
        toBusinessView(project_("agreed", [GIVEN_ENTRY, LINEUP(EVERY_CROWDED)])),
      );
      expect(node.signatureOpen).toEqual({ why: "bothCrowded", first: "lime", second: "cyan" });
      expect(node.decisions?.signature).toBeNull();
      expect(node.controls).toEqual(["change", "giveOwn", "draft", "own"]);
    });
  });

  // ORV-298 tech notes section 13, T27: spec rows 18, 19 and 21, the data half.
  describe("typography in the view", () => {
    it("row 18, before the answer: needsAnswer, no scripts, no family, and answer is offered", () => {
      const node = typographyNode(toBusinessView(project_("agreed", [GIVEN_ENTRY])));
      expect(node.state).toBe("needsAnswer");
      expect(node.result.status).toBe("open");
      expect(node.scripts).toBeNull();
      expect(node.faces).toBeNull();
      expect(node.controls).toEqual(["answer"]);
      expect(node.restsOn).toEqual([]);
      expect(node.unchecked).toEqual([]);
      expect(node.waitingFor).toEqual([]);
    });

    it("row 18, after the answer: derived with the families of the answer and no control", () => {
      const node = typographyNode(
        toBusinessView(project_("agreed", [GIVEN_ENTRY, TYPOGRAPHY("thai-latin")])),
      );
      expect(node.state).toBe("derived");
      expect(node.scripts).toBe("thai-latin");
      expect(node.faces).toEqual(typographyOf("thai-latin"));
      expect(node.faces?.reading.map((f) => f.id)).toEqual(["sarabun", "inter"]);
      expect(node.faces?.display.map((f) => f.id)).toEqual(["anuphan", "inter"]);
      expect(node.faces?.pairing).toBe(true);
      expect(node.controls).toEqual([]);
      expect(node.restsOn).toEqual([]);
      expect(node.unchecked).toEqual([]);
    });

    it("row 19: Thai only and Latin only give W7's families and no pairing", () => {
      const thai = typographyNode(
        toBusinessView(project_("agreed", [GIVEN_ENTRY, TYPOGRAPHY("thai")])),
      );
      expect(thai.faces?.reading.map((f) => f.id)).toEqual(["sarabun"]);
      expect(thai.faces?.display.map((f) => f.id)).toEqual(["anuphan"]);
      expect(thai.faces?.pairing).toBe(false);
      const latin = typographyNode(
        toBusinessView(project_("agreed", [GIVEN_ENTRY, TYPOGRAPHY("latin")])),
      );
      expect(latin.faces?.reading.map((f) => f.id)).toEqual(["inter"]);
      expect(latin.faces?.display.map((f) => f.id)).toEqual(["inter"]);
      expect(latin.faces?.pairing).toBe(false);
    });

    it("waits with the saved answer and no family while blocked, and offers the question", () => {
      const node = typographyNode(toBusinessView(project_("agreed", [TYPOGRAPHY("thai-latin")])));
      expect(node.state).toBe("waiting");
      expect(node.waitingFor).toEqual(["identity-frame"]);
      expect(node.scripts).toBe("thai-latin");
      expect(node.faces).toBeNull();
      // No answer stored and blocked: the question is offered all the same, whatever the marks.
      const empty = typographyNode(toBusinessView(project_("open", [])));
      expect(empty.state).toBe("waiting");
      expect(empty.faces).toBeNull();
      expect(empty.controls).toEqual(["answer"]);
    });

    it("the answer is read from the newest typography entry, in whatever order they are stored", () => {
      const a = typographyNode(
        toBusinessView(project_("agreed", [GIVEN_ENTRY, TYPOGRAPHY("latin")])),
      );
      const b = typographyNode(
        toBusinessView(project_("agreed", [TYPOGRAPHY("latin"), GIVEN_ENTRY])),
      );
      expect(a).toEqual(b);
    });

    it("its JSON holds keys, ids and the licence name as data, no catalog text", () => {
      const view = toBusinessView(project_("agreed", [GIVEN_ENTRY, TYPOGRAPHY()]));
      const json = JSON.stringify(typographyNode(view));
      for (const text of ["Worked out", "Looped Thai", "Licence:", "Waits for", "Reading text"]) {
        expect(json).not.toContain(text);
      }
      expect(json).toContain("looped");
      expect(json).toContain("SIL Open Font License 1.1");
    });
  });

  describe("controls match the door for typography", () => {
    const SETS: Record<string, StoredEntry[]> = {
      none: [],
      answer: [TYPOGRAPHY()],
      personality: [GIVEN_ENTRY],
      "personality and answer": [GIVEN_ENTRY, TYPOGRAPHY("latin")],
      "personality skipped": [SKIP_ENTRY],
    };

    it("offers answer exactly when entryAllowed is true, for every fixture", () => {
      for (const positioning of Object.keys(POSITIONING) as Array<keyof typeof POSITIONING>) {
        for (const [label, entries] of Object.entries(SETS)) {
          const view = toBusinessView(project_(positioning, entries));
          const gate = { state: view.positioning.gate, skipped: view.positioning.skipped };
          const { roots, newest } = foundationState(gate, entries);
          expect(
            typographyNode(view).controls.includes("answer"),
            `${positioning} / ${label}`,
          ).toBe(entryAllowed({ node: "typography", kind: "answered" }, { roots, newest }));
        }
      }
    });
  });

  // ORV-298 tech notes section 13, T35: spec rows 29 to 33, the data half.
  describe("logo type in the view", () => {
    const LONG = "Chase Manhattan Bank";

    it("row 29, before the answer: needsAnswer, no answer, no decision, and answer is offered", () => {
      const node = logoTypeNode(toBusinessView(project_("agreed", [ANSWER(false), NAME()])));
      expect(node.state).toBe("needsAnswer");
      expect(node.result.status).toBe("open");
      expect(node.appIcon).toBeNull();
      expect(node.decision).toBeNull();
      expect(node.controls).toEqual(["answer"]);
      expect(node.restsOn).toEqual([]);
      expect(node.unchecked).toEqual([]);
      expect(node.waitingFor).toEqual([]);
    });

    it("row 29, after the answer no: derived, a wordmark by the rule, no control", () => {
      const node = logoTypeNode(
        toBusinessView(project_("agreed", [ANSWER(false), NAME(), LOGO_TYPE(false)])),
      );
      expect(node.state).toBe("derived");
      expect(node.appIcon).toBe(false);
      expect(node.decision).toEqual({
        type: "wordmark",
        reasons: ["wordmark"],
        rule: "logo-type-1",
        name: "ORIVILO",
        length: 7,
        max: 12,
      });
      expect(node.controls).toEqual([]);
      expect(node.restsOn).toEqual([]);
      expect(node.unchecked).toEqual([]);
    });

    it("row 30: the answer yes is a symbol plus name for the app icon", () => {
      const node = logoTypeNode(
        toBusinessView(project_("agreed", [ANSWER(false), NAME(), LOGO_TYPE(true)])),
      );
      expect(node.state).toBe("derived");
      expect(node.appIcon).toBe(true);
      expect(node.decision?.type).toBe("symbol-plus-name");
      expect(node.decision?.reasons).toEqual(["appIcon"]);
    });

    it("row 31: a long name is a symbol plus name with no answer, and no question is offered", () => {
      const node = logoTypeNode(toBusinessView(project_("agreed", [ANSWER(false), NAME(LONG)])));
      expect(node.state).toBe("derived");
      expect(node.appIcon).toBeNull();
      expect(node.decision).toMatchObject({
        type: "symbol-plus-name",
        reasons: ["longName"],
        name: LONG,
        length: 18,
        max: 12,
      });
      expect(node.controls).toEqual([]);
    });

    it("row 32, first: waits for the name, with no decision and the question offered", () => {
      const node = logoTypeNode(toBusinessView(project_("agreed", [ANSWER(false)])));
      expect(node.state).toBe("waiting");
      expect(node.waitingFor).toEqual(["name"]);
      expect(node.result.blockedBy).toEqual(["name"]);
      expect(node.decision).toBeNull();
      expect(node.controls).toEqual(["answer"]);
    });

    it("row 32, second: the architecture answer yes waits for the architecture, with no decision", () => {
      const node = logoTypeNode(toBusinessView(project_("agreed", [ANSWER(true)])));
      expect(node.state).toBe("waiting");
      expect(node.waitingFor).toEqual(["architecture"]);
      expect(node.decision).toBeNull();
      expect(node.controls).toEqual(["answer"]);
    });

    it("row 32, third: a stale positioning waits for positioning, with no decision", () => {
      const node = logoTypeNode(toBusinessView(project_("stale", [ANSWER(false), NAME()])));
      expect(node.state).toBe("waiting");
      expect(node.waitingFor).toEqual(["positioning"]);
      expect(node.result.blockedBy).toEqual(["positioning"]);
      expect(node.decision).toBeNull();
      expect(node.controls).toEqual(["answer"]);
    });

    it("shows the saved answer and no decision while blocked, long name or short", () => {
      const waiting = logoTypeNode(
        toBusinessView(project_("stale", [ANSWER(false), NAME(), LOGO_TYPE(true)])),
      );
      expect(waiting.state).toBe("waiting");
      expect(waiting.appIcon).toBe(true);
      expect(waiting.decision).toBeNull();
      expect(waiting.controls).toEqual([]);
      const long = logoTypeNode(toBusinessView(project_("agreed", [ANSWER(true), NAME(LONG)])));
      expect(long.state).toBe("waiting");
      expect(long.decision).toBeNull();
    });

    it("row 33: positioning skipped gives a wordmark, provisional on positioning", () => {
      const node = logoTypeNode(
        toBusinessView(project_("skipped", [ANSWER(false), NAME(), LOGO_TYPE(false)])),
      );
      expect(node.state).toBe("derived");
      expect(node.decision?.type).toBe("wordmark");
      expect(node.restsOn).toEqual(["positioning"]);
      expect(node.unchecked).toEqual([]);
      expect(node.result.provisionalOn).toEqual(["positioning"]);
    });

    it("the marks change no decision", () => {
      const decision = (positioning: keyof typeof POSITIONING) =>
        logoTypeNode(
          toBusinessView(project_(positioning, [ANSWER(false), NAME(), LOGO_TYPE(false)])),
        ).decision;
      expect(decision("skipped")).toEqual(decision("agreed"));
      expect(decision("agreed")).not.toBeNull();
    });

    it("the answer is read from the newest entry, in whatever order the entries are stored", () => {
      const entries = [ANSWER(false), NAME(), LOGO_TYPE(true)];
      const a = logoTypeNode(toBusinessView(project_("agreed", entries)));
      const b = logoTypeNode(toBusinessView(project_("agreed", [...entries].reverse())));
      expect(a).toEqual(b);
    });

    it("its JSON holds keys, reasons and the name as typed, no catalog text", () => {
      const view = toBusinessView(project_("agreed", [ANSWER(false), NAME(LONG), LOGO_TYPE(true)]));
      const json = JSON.stringify(logoTypeNode(view));
      for (const text of [
        "Wordmark",
        "Symbol plus name",
        "Worked out",
        "Waits for",
        "characters",
      ]) {
        expect(json).not.toContain(text);
      }
      expect(json).toContain("longName");
      expect(json).toContain("symbol-plus-name");
      expect(json).toContain(LONG);
    });
  });

  describe("controls match the door for logo type", () => {
    const SETS: Record<string, StoredEntry[]> = {
      none: [],
      answer: [LOGO_TYPE(false)],
      "name and answer": [NAME(), LOGO_TYPE(true)],
      "short name": [ANSWER(false), NAME()],
      "long name": [ANSWER(false), NAME("Chase Manhattan Bank")],
      "long name and the architecture yes": [ANSWER(true), NAME("ก".repeat(13))],
      "name of twelve": [ANSWER(false), NAME("ก".repeat(12))],
    };

    it("offers answer exactly when entryAllowed is true, for every fixture", () => {
      let offered = 0;
      let refused = 0;
      for (const positioning of Object.keys(POSITIONING) as Array<keyof typeof POSITIONING>) {
        for (const [label, entries] of Object.entries(SETS)) {
          const view = toBusinessView(project_(positioning, entries));
          const gate = { state: view.positioning.gate, skipped: view.positioning.skipped };
          const { roots, newest } = foundationState(gate, entries);
          const allowed = entryAllowed({ node: "logo-type", kind: "answered" }, { roots, newest });
          expect(logoTypeNode(view).controls.includes("answer"), `${positioning} / ${label}`).toBe(
            allowed,
          );
          if (allowed) offered += 1;
          else refused += 1;
        }
      }
      // The fixtures cover both outcomes.
      expect(offered).toBeGreaterThan(0);
      expect(refused).toBeGreaterThan(0);
    });
  });

  // ORV-298 tech notes section 13, T36: spec row 37, the data half.
  describe("expression, no AI label", () => {
    const AI_LABELS = [
      "evidence.fromModel",
      "strategy.draftedOptions",
      "business.positioning.draftedBy",
      "business.positioning.by.picked",
      "business.positioning.by.edited",
      "logo-mark.draftLabel",
    ];
    const SETS: StoredEntry[][] = [
      [],
      [GIVEN_ENTRY, LINEUP()],
      [GIVEN_ENTRY],
      [SKIP_ENTRY, LINEUP(), TYPOGRAPHY("thai")],
      [GIVEN_ENTRY, LINEUP(), TYPOGRAPHY("thai-latin")],
      [ANSWER(false), NAME(), LOGO_TYPE(false)],
      [ANSWER(false), NAME(), LOGO_TYPE(true)],
      [ANSWER(false), NAME("Chase Manhattan Bank")],
      [ANSWER(true), NAME()],
      [ANSWER(false)],
      [GIVEN_ENTRY, LINEUP(), TYPOGRAPHY(), ANSWER(false), NAME(), LOGO_TYPE(false)],
    ];
    const everyView = () =>
      (Object.keys(POSITIONING) as Array<keyof typeof POSITIONING>).flatMap((positioning) =>
        SETS.map((entries) => toBusinessView(project_(positioning, entries))),
      );
    const walk = (v: unknown, out: { strings: string[]; keys: string[] }): void => {
      if (typeof v === "string") out.strings.push(v);
      else if (Array.isArray(v)) for (const item of v) walk(item, out);
      else if (v !== null && typeof v === "object") {
        for (const [k, item] of Object.entries(v)) {
          out.keys.push(k);
          walk(item, out);
        }
      }
    };

    it("over every fixture the three nodes hold none of the six AI labels and no model id", () => {
      const ids = Object.values(AI_MODELS);
      let decisions = 0;
      for (const view of everyView()) {
        const nodes = [logoTypeNode(view), colorNode(view), typographyNode(view)];
        const json = JSON.stringify(nodes);
        const found = { strings: [] as string[], keys: [] as string[] };
        walk(JSON.parse(json), found);
        for (const label of AI_LABELS) expect(found.strings, label).not.toContain(label);
        // `carried.modelId` of the Colour node is null unless an offer gave the colour (ORV-363).
        expect(json).not.toMatch(/"modelId":(?!null)/);
        for (const id of ids) expect(json).not.toContain(id);
        expect(json).not.toMatch(/anthropic|openrouter|gemini/i);
        expect(json).not.toMatch(/"(picked|edited|drafted)"(?!:)/);
        if (logoTypeNode(view).decision !== null) decisions += 1;
      }
      // The fixtures include decisions of the new node.
      expect(decisions).toBeGreaterThan(0);
    });

    it("no number in a logo type decision other than the name length and its bound", () => {
      for (const view of everyView()) {
        const { decision } = logoTypeNode(view);
        if (decision === null) continue;
        const numbers = Object.entries(decision).filter(([, v]) => typeof v === "number");
        expect(numbers.map(([k]) => k).sort()).toEqual(["length", "max"]);
      }
    });
  });

  // T37, spec rows 29 and 30: the core idea's rows as data.
  describe("core idea marks", () => {
    it("row 30: three written ideas give W4 cases 2, 4 and 5, each still agreed", () => {
      const first = coreIdea(toBusinessView(project_("skipped", [GIVEN_ENTRY, IDEA("written")])));
      const second = coreIdea(toBusinessView(project_("agreed", [SKIP_ENTRY, IDEA("written")])));
      const third = coreIdea(toBusinessView(project_("stale", [GIVEN_ENTRY, IDEA("written")])));
      const given = (unchecked: MarkRef[]): FoundationResult => ({
        status: "given",
        skipped: false,
        blockedBy: [],
        provisionalOn: [],
        unchecked,
      });
      expect([first.result, second.result, third.result]).toEqual([
        given(["positioning"]),
        given(["identity-frame"]),
        given(["positioning"]),
      ]);
      expect([first.unchecked, second.unchecked, third.unchecked]).toEqual([
        ["positioning"],
        ["identity-frame"],
        ["positioning"],
      ]);
      for (const node of [first, second, third]) {
        expect(node.state).toBe("agreed");
        expect(node.gate).toBe("given");
        expect(node.gatePassed).toBe(true);
        expect(node.waitingFor).toEqual([]);
        expect(node.restsOn).toEqual([]);
        // A new set is offered only where the brand step is not held.
        expect(node.controls.filter((c) => c !== "draftAgain")).toEqual(["edit"]);
      }
    });

    it("a written idea whose roots are all agreed has no unchecked line", () => {
      const node = coreIdea(toBusinessView(project_("agreed", [GIVEN_ENTRY, IDEA("written")])));
      expect(node.unchecked).toEqual([]);
      expect(node.state).toBe("agreed");
    });

    it("shows the statement as typed with its own label, and the remember answer", () => {
      const typed = "<img src=x onerror=alert(1)>";
      const node = coreIdea(
        toBusinessView(
          project_("agreed", [
            GIVEN_ENTRY,
            IDEA("written", "2026-11-19T07:00:00.000Z", {
              statement: typed,
              remember: "<script>alert(1)</script>",
            }),
          ]),
        ),
      );
      expect(node.statement).toEqual({ text: typed, label: "business.positioning.by.own" });
      expect(node.remember).toBe("<script>alert(1)</script>");
    });

    it("a written idea with no remember answer has none", () => {
      const node = coreIdea(toBusinessView(project_("agreed", [GIVEN_ENTRY, IDEA("written")])));
      expect(node.remember).toBeNull();
    });

    it("shows no statement and no answer while the gate is waiting, open or skipped", () => {
      for (const view of [
        toBusinessView(project_("open", [])),
        toBusinessView(project_("agreed", [GIVEN_ENTRY])),
        toBusinessView(project_("agreed", [GIVEN_ENTRY, IDEA("skipped")])),
      ]) {
        const node = coreIdea(view);
        expect(node.statement).toBeNull();
        expect(node.remember).toBeNull();
      }
    });
  });

  describe("core idea waits", () => {
    it("row 29: waits for Brand personality, then for Positioning twice, with no control", () => {
      const rows = [
        coreIdea(toBusinessView(project_("agreed", []))),
        coreIdea(toBusinessView(project_("open", []))),
        coreIdea(toBusinessView(project_("stale", [GIVEN_ENTRY]))),
      ];
      expect(rows.map((n) => n.waitingFor)).toEqual([
        ["identity-frame"],
        ["positioning"],
        ["positioning"],
      ]);
      for (const node of rows) {
        expect(node.state).toBe("waiting");
        expect(node.gate).toBe("blocked");
        expect(node.gatePassed).toBe(false);
        expect(node.controls).toEqual([]);
        expect(node.unchecked).toEqual([]);
        expect(node.statement).toBeNull();
      }
    });

    it("a skipped core idea waits too once its roots change, and offers nothing", () => {
      const node = coreIdea(toBusinessView(project_("open", [IDEA("skipped")])));
      expect(node.state).toBe("waiting");
      expect(node.controls).toEqual([]);
    });
  });

  describe("core idea states", () => {
    it("row 31: waiting, open, skipped and agreed, each with its gate and controls", () => {
      const row = (view: ReturnType<typeof toBusinessView>) => {
        const n = coreIdea(view);
        return [n.state, n.gate, n.skipped, n.gatePassed, n.controls.join(",") || "-"];
      };
      expect(row(toBusinessView(project_("open", [])))).toEqual([
        "waiting",
        "blocked",
        false,
        false,
        "-",
      ]);
      expect(row(toBusinessView(project_("agreed", [GIVEN_ENTRY])))).toEqual([
        "empty",
        "open",
        false,
        false,
        "draft,writeOwn,skip",
      ]);
      expect(row(toBusinessView(project_("agreed", [GIVEN_ENTRY, IDEA("skipped")])))).toEqual([
        "skipped",
        "open",
        true,
        false,
        "draft,writeOwn",
      ]);
      expect(row(toBusinessView(project_("agreed", [GIVEN_ENTRY, IDEA("written")])))).toEqual([
        "agreed",
        "given",
        false,
        true,
        "edit,draftAgain",
      ]);
    });

    it("row 28: a skip, then a written idea: the newest wins, in whatever order they are stored", () => {
      const skip = IDEA("skipped", "2026-11-19T07:00:00.000Z");
      const write = IDEA("written", "2026-11-19T08:00:00.000Z");
      for (const entries of [
        [GIVEN_ENTRY, skip, write],
        [write, skip, GIVEN_ENTRY],
      ]) {
        expect(coreIdea(toBusinessView(project_("agreed", entries))).state).toBe("agreed");
      }
      expect(coreIdea(toBusinessView(project_("agreed", [GIVEN_ENTRY, skip]))).state).toBe(
        "skipped",
      );
    });

    it("the other three nodes keep the state keys they had: given, derived, empty", () => {
      const view = toBusinessView(
        project_("agreed", [GIVEN_ENTRY, ANSWER(false), NAME(), IDEA("written")]),
      );
      expect(view.foundation.map((n) => n.state)).toEqual([
        "given",
        "derived",
        "given",
        "agreed",
        // ORV-376: the brand words, with no draft and no words.
        "empty",
        // ORV-298 PR 3: logo type, with a name and the architecture and no answer yet.
        "needsAnswer",
        // ORV-339 `logo-node-1`: the logo mark waits for the logo type.
        "waiting",
        "partly",
        "needsAnswer",
      ]);
    });
  });

  describe("controls match the door for the core idea", () => {
    const SETS: Record<string, StoredEntry[]> = {
      none: [],
      "personality given": [GIVEN_ENTRY],
      "personality skipped": [SKIP_ENTRY],
      "idea skipped": [GIVEN_ENTRY, IDEA("skipped")],
      "idea written": [GIVEN_ENTRY, IDEA("written")],
      "idea skipped then written": [
        GIVEN_ENTRY,
        IDEA("skipped", "2026-11-19T07:00:00.000Z"),
        IDEA("written", "2026-11-19T08:00:00.000Z"),
      ],
      "idea skipped, no personality": [IDEA("skipped")],
    };

    it("offers writeOwn and skip exactly when entryAllowed is true, for every fixture", () => {
      for (const positioning of Object.keys(POSITIONING) as Array<keyof typeof POSITIONING>) {
        for (const [label, entries] of Object.entries(SETS)) {
          const view = toBusinessView(project_(positioning, entries));
          const gate = { state: view.positioning.gate, skipped: view.positioning.skipped };
          const { roots, newest } = foundationState(gate, entries);
          const controls = coreIdea(view).controls;
          const key = `${positioning} / ${label}`;
          // A saved idea is changed through `edit` (ADR 0029).
          const write = coreIdea(view).statement === null ? "writeOwn" : "edit";
          expect(controls.includes(write), key).toBe(
            entryAllowed({ node: "core-idea", kind: "written" }, { roots, newest }),
          );
          expect(controls.includes("skip"), key).toBe(
            entryAllowed({ node: "core-idea", kind: "skipped" }, { roots, newest }),
          );
        }
      }
    });

    it("offers writeOwn once and skip once, and no skip after a skip", () => {
      expect(coreIdea(toBusinessView(project_("agreed", [GIVEN_ENTRY]))).controls).toEqual([
        "draft",
        "writeOwn",
        "skip",
      ]);
      expect(
        coreIdea(toBusinessView(project_("agreed", [GIVEN_ENTRY, IDEA("skipped")]))).controls,
      ).toEqual(["draft", "writeOwn"]);
    });
  });

  // T38, spec row 35: no AI label on any of the four nodes.
  describe("foundation, no AI label", () => {
    const AI_LABELS = [
      "evidence.fromModel",
      "strategy.draftedOptions",
      "business.positioning.draftedBy",
      "business.positioning.by.picked",
      "business.positioning.by.edited",
    ];
    const SETS: StoredEntry[][] = [
      [],
      [SKIP_ENTRY],
      [GIVEN_ENTRY],
      [GIVEN_ENTRY, ANSWER(false)],
      [GIVEN_ENTRY, ANSWER(true)],
      [GIVEN_ENTRY, ANSWER(false), NAME()],
      [SKIP_ENTRY, ANSWER(true), NAME(), IDEA("skipped")],
      [GIVEN_ENTRY, IDEA("skipped")],
      [GIVEN_ENTRY, ANSWER(false), NAME(), IDEA("written", undefined, { remember: "x" })],
      [
        SKIP_ENTRY,
        IDEA("skipped", "2026-11-19T07:00:00.000Z"),
        IDEA("written", "2026-11-19T08:00:00.000Z"),
      ],
    ];
    const everyView = () =>
      (Object.keys(POSITIONING) as Array<keyof typeof POSITIONING>).flatMap((positioning) =>
        SETS.map((entries) => toBusinessView(project_(positioning, entries))),
      );
    const walk = (v: unknown, out: { strings: string[]; keys: string[] }): void => {
      if (typeof v === "string") out.strings.push(v);
      else if (Array.isArray(v)) for (const item of v) walk(item, out);
      else if (v !== null && typeof v === "object") {
        for (const [k, item] of Object.entries(v)) {
          out.keys.push(k);
          walk(item, out);
        }
      }
    };

    it("over every fixture the foundation JSON holds none of the five AI labels and no model id", () => {
      const ids = Object.values(AI_MODELS);
      for (const view of everyView()) {
        const json = JSON.stringify(view.foundation);
        const found = { strings: [] as string[], keys: [] as string[] };
        walk(JSON.parse(json), found);
        for (const label of AI_LABELS) expect(found.strings, label).not.toContain(label);
        // `carried.modelId` of the Colour node is null unless an offer gave the colour (ORV-363).
        expect(json).not.toMatch(/"modelId":(?!null)/);
        for (const id of ids) expect(json).not.toContain(id);
        expect(json).not.toMatch(/anthropic|openrouter|gemini/i);
      }
    });

    it("a written idea is the person's own words: labelled as their own, never drafted, picked or edited", () => {
      let seen = 0;
      for (const view of everyView()) {
        const node = coreIdea(view);
        if (node.statement === null) continue;
        seen += 1;
        expect(node.statement.label).toBe("business.positioning.by.own");
      }
      expect(seen).toBeGreaterThan(0);
    });

    it("no entry kind of the four nodes is picked or edited", () => {
      for (const view of everyView()) {
        expect(JSON.stringify(view.foundation)).not.toMatch(/"(picked|edited|drafted)"(?!:)/);
      }
    });
  });

  describe("beside the business nodes", () => {
    it("builds the five nodes, positioning and reading exactly as a view built without foundation", () => {
      for (const positioning of Object.keys(POSITIONING) as Array<keyof typeof POSITIONING>) {
        const without = toBusinessView(project_(positioning));
        for (const entries of [[SKIP_ENTRY], [GIVEN_ENTRY], [SKIP_ENTRY, GIVEN_ENTRY]]) {
          const withEntries = toBusinessView(project_(positioning, entries));
          expect(withEntries.nodes, positioning).toEqual(without.nodes);
          expect(withEntries.positioning, positioning).toEqual(without.positioning);
          expect(withEntries.reading).toEqual(without.reading);
          expect(withEntries.projectName).toBe(without.projectName);
          expect(withEntries.savedAt).toBe(without.savedAt);
        }
      }
    });

    it("its JSON holds state keys, label keys and the person's words, never catalog text", () => {
      const view = toBusinessView(project_("skipped", [GIVEN_ENTRY]));
      const strings: string[] = [];
      const walk = (v: unknown): void => {
        if (typeof v === "string") strings.push(v);
        else if (Array.isArray(v)) v.forEach(walk);
        else if (v !== null && typeof v === "object") Object.values(v).forEach(walk);
      };
      walk(JSON.parse(JSON.stringify(view.foundation)));
      const closed = new Set([
        "identity-frame",
        "architecture",
        "name",
        "given",
        "open",
        "empty",
        "waiting",
        "blocked",
        "positioning",
        "person",
        "never",
        "personality",
        "subBrands",
        "workingName",
        "answer",
        "give",
        "giveOwn",
        "core-idea",
        "remember",
        "coreIdea",
        "writeOwn",
        "describe",
        "skip",
        "playful",
        "expressive",
        "structured",
        "warm",
        "premium",
        // The color node: its id, field keys, decision values, rule ids and control.
        "color",
        "signature",
        "neutral",
        "canvas",
        "lineup",
        "crowded",
        "soft",
        "color.neutral.warm",
        "color.canvas.soft",
        "waitsForLineup",
        "partly",
        // The typography node: its id, field keys, control and state.
        "typography",
        "scripts",
        "readingFace",
        "displayFace",
        "needsAnswer",
        // The logo type node: its id and field keys.
        "logo-type",
        "appIcon",
        "logoType",
        // The logo mark node (`logo-node-1`): its id; its field keys are the logo type's and the name's.
        "logo-mark",
        // ORV-362: whose words an answer is, the controls of a draft and of a saved answer, and
        // `name-start-1`, the project name from the form.
        "business.positioning.by.own",
        "draft",
        "edit",
        project.name,
        // ORV-368: the standing of a node, and the drafted and carried values the rules give.
        "rules",
        "form",
        "none",
        "business.architecture.single",
        "architecture-derive-1",
        "symbol-plus-name",
        "book",
        "logo-type-1",
        "candidate",
        "lime",
        "reading",
        "display",
        // ORV-363: the carried colour's crowding check and the control of the person's colour.
        "crowd",
        "noLineup",
        "own",
        // ORV-376: the brand words' node, its parts and what a part with nothing is.
        "verbal",
        ...VERBAL_PARTS,
        "none",
        "edit",
        ...TYPOGRAPHY_FAMILIES.flatMap((f) => [f.id, f.family, f.style, f.licenceName]),
      ]);
      // The palette (ORV-320): curated values, the corpus ids of each trace, and the checks' ids and results.
      const palette = new Set<string>([
        ...COLOR_KNOWLEDGE_IDS,
        ...PALETTE_CHECK_IDS,
        "pass",
        "fail",
        "not-run",
        "transparent",
      ]);
      const rest = strings.filter(
        (s) => !closed.has(s) && !palette.has(s) && !/^#[0-9A-F]{6}$/.test(s),
      );
      expect(rest).toEqual(["อบอุ่น เป็นกันเอง จริงใจ"]);
    });

    it("the same saved project gives the same view, and the view survives a JSON round trip", () => {
      const s = project_("stale", [SKIP_ENTRY, GIVEN_ENTRY]);
      const view = toBusinessView(s);
      expect(toBusinessView(s)).toStrictEqual(view);
      expect(JSON.parse(JSON.stringify(view))).toEqual(view);
    });
  });
});

// The drafted options in the view (T27, T28). A stored draft is passed beside the choice; the view
// shows its options only while the gate is open, never once agreed, and labels nothing as AI without one.
describe("options in the view", () => {
  const NEWEST = "intake-b";
  const at = "2026-11-18T03:04:05.000Z";
  const FIELDS = {
    idea: "คั่วเองที่ขายเมล็ดกาแฟ",
    industry: "ร้านกาแฟ",
    customers: "พนักงานออฟฟิศ",
    problem: "กาแฟรสไม่ดี",
    competitors: "สตาร์บัคส์",
    value: "คั่วสดทุกสัปดาห์",
  };
  const span = (answer: keyof typeof FIELDS) => ({
    answer,
    start: 0,
    end: FIELDS[answer].length,
    text: FIELDS[answer],
  });
  const record: PositioningDraft = {
    job: "positioning-draft",
    intakeId: NEWEST,
    modelId: "anthropic/claude-sonnet-5.5",
    adapter: { id: "positioning-draft", version: "1" },
    promptVersion: "positioning-prompt-1",
    options: [
      { statement: "หนึ่ง", quotes: [span("idea"), span("value")] },
      { statement: "สอง", quotes: [span("idea"), span("value"), span("customers")] },
      {
        statement: "สาม",
        quotes: [
          span("idea"),
          span("value"),
          span("industry"),
          span("problem"),
          span("competitors"),
        ],
      },
    ],
  };
  const draft: StoredDraft = { ...record, id: "d1" };
  const choice = (
    kind: StoredChoice["kind"],
    intakeId = NEWEST,
    option: 1 | 2 | 3 = 2,
  ): StoredChoice => {
    if (kind === "skipped")
      return {
        id: "c",
        intakeId,
        createdAt: at,
        kind,
        statement: null,
        draftId: null,
        option: null,
      };
    if (kind === "written")
      return {
        id: "c",
        intakeId,
        createdAt: at,
        kind,
        statement: "ของฉัน",
        draftId: null,
        option: null,
      };
    const statement = record.options[option - 1]?.statement ?? "";
    return { id: "c", intakeId, createdAt: at, kind, statement, draftId: "d1", option };
  };
  const view = (
    c: StoredChoice | null,
    d: StoredDraft | null = draft,
    intake: Record<string, string> = FIELDS,
    intakeId = NEWEST,
  ) => toBusinessView(saved(intake, { positioning: { intakeId, choice: c, draft: d } }));
  const node = (v: ReturnType<typeof toBusinessView>) =>
    v.nodes.find((n) => n.id === "positioning");

  it("shows the draft as options with the draft id, the saved model id and the label of each quote's answer (row 17)", () => {
    const v = view(null);
    expect(v.positioning.gate).toBe("awaiting-choice");
    expect(node(v)?.state).toBe("awaitingChoice");
    expect(node(v)?.gatePassed).toBe(false);
    expect(v.positioning.statement).toBeNull();
    expect(v.positioning.options).toEqual({
      draftId: "d1",
      modelId: "anthropic/claude-sonnet-5.5",
      items: [
        {
          n: 1,
          statement: "หนึ่ง",
          quotes: [
            { labelKey: "business.field.offer", text: FIELDS.idea },
            { labelKey: "business.field.value", text: FIELDS.value },
          ],
        },
        {
          n: 2,
          statement: "สอง",
          quotes: [
            { labelKey: "business.field.offer", text: FIELDS.idea },
            { labelKey: "business.field.value", text: FIELDS.value },
            { labelKey: "business.field.customers", text: FIELDS.customers },
          ],
        },
        {
          n: 3,
          statement: "สาม",
          quotes: [
            { labelKey: "business.field.offer", text: FIELDS.idea },
            { labelKey: "business.field.value", text: FIELDS.value },
            { labelKey: "business.field.industry", text: FIELDS.industry },
            { labelKey: "business.field.problem", text: FIELDS.problem },
            { labelKey: "business.field.alternatives", text: FIELDS.competitors },
          ],
        },
      ],
    });
    expect(v.positioning.controls).toEqual(["writeOwn", "skip", "pick", "edit", "draftAgain"]);
    expect(v.positioning.inUse).toBeNull();
    expect(v.positioning.needsValue).toBe(false);
  });

  it("each quote's label is the label of the field its answer lands on (INTAKE_FIELDS place, BUSINESS_FIELDS)", () => {
    const v = view(null);
    const labels = new Map(
      v.positioning.options?.items.flatMap((i) =>
        i.quotes.map((q) => [q.text, q.labelKey] as const),
      ),
    );
    for (const field of INTAKE_FIELDS) {
      if (field.place === null || field.key === "website") continue;
      const placed = BUSINESS_FIELDS.find(
        (f) => f.id === `${field.place.node}.${field.place.field}`,
      );
      expect(labels.get(FIELDS[field.key as keyof typeof FIELDS]), field.key).toBe(
        placed?.labelKey,
      );
    }
  });

  it("holds no start, end or catalog text in the options: the words, their labels' keys and the ids only", () => {
    const options = JSON.parse(JSON.stringify(view(null).positioning.options)) as unknown;
    const strings: string[] = [];
    const walk = (value: unknown): void => {
      if (typeof value === "string") strings.push(value);
      else if (Array.isArray(value)) value.forEach(walk);
      else if (value !== null && typeof value === "object") Object.values(value).forEach(walk);
    };
    walk(options);
    const WORDS = new Set([...Object.values(FIELDS), "หนึ่ง", "สอง", "สาม"]);
    for (const s of strings.filter((s) => !WORDS.has(s))) {
      expect(s).toMatch(/^([a-z][A-Za-z0-9.-]*|anthropic\/claude-sonnet-5\.5|d1)$/);
    }
    expect(JSON.stringify(options)).not.toContain('"start"');
    expect(JSON.stringify(options)).not.toContain('"end"');
  });

  it("a picked choice copies the statement, keeps the options and says which is in use, and names the draft's model (row 18, ORV-381)", () => {
    const v = view(choice("picked", NEWEST, 2));
    expect(v.positioning.gate).toBe("confirmed");
    expect(v.positioning.options?.items.map((i) => i.statement)).toEqual(["หนึ่ง", "สอง", "สาม"]);
    expect(v.positioning.inUse).toBe(2);
    expect(v.positioning.controls).toEqual(["pick", "edit", "draftAgain"]);
    expect(v.positioning.needsValue).toBe(false);
    expect(v.positioning.statement).toEqual({
      text: "สอง",
      label: "business.positioning.by.picked",
      modelId: "anthropic/claude-sonnet-5.5",
      from: { draftId: "d1", option: 2 },
    });
    expect(node(v)?.state).toBe("agreed");
    // The draft itself is unchanged by the pick: options 1 and 3 are still in the stored draft, never a value.
    expect(draft.options).toHaveLength(3);
  });

  it("an edited choice shows its own text with the edited label and the draft's model", () => {
    const edited: StoredChoice = {
      id: "c",
      intakeId: NEWEST,
      createdAt: at,
      kind: "edited",
      statement: "แก้แล้ว",
      draftId: "d1",
      option: 1,
    };
    const v = view(edited);
    expect(v.positioning.options?.items).toHaveLength(3);
    expect(v.positioning.inUse).toBeNull();
    expect(v.positioning.statement).toEqual({
      text: "แก้แล้ว",
      label: "business.positioning.by.edited",
      modelId: "anthropic/claude-sonnet-5.5",
      from: { draftId: "d1", option: 1 },
    });
  });

  it("a pick of an earlier set is no option of this one, and takes its model from `draftModels` alone", () => {
    const named: StoredChoice = {
      id: "c",
      intakeId: NEWEST,
      createdAt: at,
      kind: "picked",
      statement: "หนึ่ง",
      draftId: "another",
      option: 1,
    };
    const v = view(named).positioning;
    expect(v.statement).toMatchObject({ modelId: null, from: { draftId: "another", option: 1 } });
    expect(v.inUse).toBeNull();
    expect(v.controls).toEqual(["pick", "edit", "draftAgain"]);
    const read = toBusinessView({
      ...saved(FIELDS, { positioning: { intakeId: NEWEST, choice: named, draft } }),
      draftModels: { another: "stand-in/older" },
    });
    expect(read.positioning.statement?.modelId).toBe("stand-in/older");
  });

  it("a written choice beside a stored draft keeps the options, none in use, and no AI label or model", () => {
    const v = view(choice("written"));
    expect(v.positioning.gate).toBe("given");
    expect(v.positioning.options?.items).toHaveLength(3);
    expect(v.positioning.inUse).toBeNull();
    expect(v.positioning.statement).toEqual({
      text: "ของฉัน",
      label: "business.positioning.by.own",
      modelId: null,
      from: null,
    });
  });

  it("options stay after a skip, with write-own, pick and edit and no skip (row 21)", () => {
    const v = view(choice("skipped"));
    expect(v.positioning.gate).toBe("open");
    expect(v.positioning.skipped).toBe(true);
    expect(node(v)?.state).toBe("skipped");
    expect(v.positioning.statement).toBeNull();
    expect(v.positioning.options?.items).toHaveLength(3);
    expect(v.positioning.controls).toEqual(["writeOwn", "pick", "edit", "draftAgain"]);
  });

  it("two options are two items, numbered from 1", () => {
    const two: StoredDraft = { ...draft, options: record.options.slice(0, 2) };
    expect(view(null, two).positioning.options?.items.map((i) => i.n)).toEqual([1, 2]);
  });

  it("ignores a draft of another intake: no options, the draft control, the gate open", () => {
    const older: StoredDraft = { ...draft, intakeId: "intake-a" };
    const v = view(null, older);
    expect(v.positioning.options).toBeNull();
    expect(v.positioning.gate).toBe("open");
    expect(node(v)?.state).toBe("proposed");
    expect(v.positioning.controls).toEqual(["draft", "writeOwn", "skip"]);
  });

  it("a stale choice with a draft of the newest intake shows the options and the stale statement", () => {
    const v = view(choice("written", "intake-a"));
    expect(v.positioning.gate).toBe("awaiting-choice");
    expect(v.positioning.stale).toBe(true);
    expect(v.positioning.options?.items).toHaveLength(3);
    expect(v.positioning.statement?.label).toBe("business.positioning.stale");
    expect(v.positioning.controls).toEqual(["skip", "pick", "edit", "draftAgain", "keep"]);
  });

  it("offers the draft control only while no draft is shown and the value answer is given", () => {
    expect(view(null, null).positioning.controls).toEqual(["draft", "writeOwn", "skip"]);
    expect(view(null, draft).positioning.controls).not.toContain("draft");
    const noValue = { ...FIELDS, value: "" } as Record<string, string>;
    delete noValue["value"];
    const empty = view(null, null, noValue);
    expect(empty.positioning.controls).toEqual(["writeOwn", "skip"]);
    expect(empty.positioning.needsValue).toBe(true);
    // Agreed: neither the control nor the line, with or without the value.
    const agreed = view(choice("written"), null, noValue);
    expect(agreed.positioning.needsValue).toBe(false);
    expect(agreed.positioning.controls).toEqual(["edit"]);
  });
});

describe("no draft, no AI label", () => {
  const NEWEST = "intake-b";
  const at = "2026-11-18T03:04:05.000Z";
  const GIVEN = { idea: "i", value: "v" };
  const written: StoredChoice = {
    id: "c",
    intakeId: NEWEST,
    createdAt: at,
    kind: "written",
    statement: "ของฉัน",
    draftId: null,
    option: null,
  };
  const skipped: StoredChoice = {
    id: "c",
    intakeId: NEWEST,
    createdAt: at,
    kind: "skipped",
    statement: null,
    draftId: null,
    option: null,
  };
  const FIXTURES: Array<[string, StoredChoice | null]> = [
    ["no choice", null],
    ["a written choice", written],
    ["a skipped choice", skipped],
    ["the project of row 15 after a stopped request, which stored nothing", null],
  ];

  it.each(FIXTURES)("%s: no options, no AI label, no drafted-by key", (_name, c) => {
    const v = toBusinessView(
      saved(GIVEN, { positioning: { intakeId: NEWEST, choice: c, draft: null } }),
    );
    expect(v.positioning.options).toBeNull();
    const text = JSON.stringify(v);
    for (const key of [
      "business.positioning.by.picked",
      "business.positioning.by.edited",
      "business.positioning.draftedBy",
      "strategy.draftedOptions",
      "awaitingChoice",
    ]) {
      expect(text, key).not.toContain(key);
    }
    expect(v.nodes.find((n) => n.id === "positioning")?.state).not.toBe("awaitingChoice");
  });

  it("a view built with no draft key at all is the same as one built with draft null", () => {
    const base = { intakeId: NEWEST, choice: null };
    expect(toBusinessView(saved(GIVEN, { positioning: base }))).toEqual(
      toBusinessView(saved(GIVEN, { positioning: { ...base, draft: null } })),
    );
  });
});

// ORV-339 slice S3, spec rows 19 to 25 (the data half), `logo-node-1`. Views are built from the
// `DONE` fixture project of the guidebook tests; stored rounds are stand-in values, no model is called.
describe("the logo mark node", () => {
  const markOf = (s: SavedBusiness) => {
    const node = toBusinessView(s).foundation.find((n) => n.id === "logo-mark");
    if (node === undefined || node.id !== "logo-mark") throw new Error("no logo mark node");
    return node;
  };
  const ROUND = fx.logoRound(fx.readyFrameOf(fx.DONE));
  const SKIPPED_IDEA = fx.project("agreed", [
    fx.PERSONALITY(),
    fx.ARCHITECTURE(false),
    fx.NAME(),
    fx.IDEA("skipped"),
    ...fx.VISUAL,
  ]);

  it("sits after the logo type and before the colour, with the fields the card lists", () => {
    const view: BusinessView = toBusinessView(fx.DONE);
    expect(view.foundation.map((n) => n.id)).toEqual([
      "identity-frame",
      "architecture",
      "name",
      "core-idea",
      "verbal",
      "logo-type",
      "logo-mark",
      "color",
      "typography",
    ]);
    expect(markOf(fx.DONE).fields).toEqual(["logoType", "workingName", "coreIdea"]);
  });

  it("waits naming the core idea before the logo type when both are missing", () => {
    const both = fx.project("agreed", [fx.PERSONALITY(), fx.ARCHITECTURE(false), fx.NAME()]);
    expect(markOf(both)).toMatchObject({
      state: "waiting",
      waitingFor: ["core-idea", "logo-type"],
      // The logo type is drafted, so the frame waits for the core idea alone.
      frame: { status: "waiting", waitingFor: ["core-idea"] },
      result: { status: "blocked", blockedBy: ["core-idea", "logo-type"] },
      restsOn: [],
      round: null,
      pick: null,
      controls: [],
    });
  });

  it("waits naming only what is missing", () => {
    expect(markOf(fx.WAITING_VISUAL)).toMatchObject({
      state: "waiting",
      waitingFor: ["logo-type"],
    });
    const noIdea = fx.project("agreed", [
      fx.PERSONALITY(),
      fx.ARCHITECTURE(false),
      fx.NAME(),
      ...fx.VISUAL,
    ]);
    expect(markOf(noIdea)).toMatchObject({ state: "waiting", waitingFor: ["core-idea"] });
  });

  it("is empty with a ready frame and no round, and offers to draw", () => {
    const node = markOf(fx.DONE);
    expect(node).toMatchObject({
      state: "empty",
      waitingFor: [],
      restsOn: [],
      unchecked: [],
      frame: { status: "ready", name: "ORIVILO" },
      round: null,
      pick: null,
      controls: ["draw"],
      result: { status: "open", skipped: false },
    });
  });

  it("rests on the skipped core idea, and shows the missing colour as the frame's madeWithout", () => {
    expect(markOf(SKIPPED_IDEA)).toMatchObject({
      state: "empty",
      restsOn: ["core-idea"],
      result: { provisionalOn: ["core-idea"] },
    });
    expect(markOf(fx.NO_COLOUR).frame).toMatchObject({ status: "ready", madeWithout: ["color"] });
  });

  it("waits for a choice with a round of four and no pick, offering to draw and to pick", () => {
    const node = markOf(fx.withLogo(fx.DONE, { newest: ROUND, picked: null }));
    expect(node).toMatchObject({
      state: "awaitingChoice",
      controls: ["draw", "pick"],
      pick: null,
      round: { id: "round-1", modelId: fx.LOGO_MODEL, requested: 4, returned: 4 },
    });
    expect(node.round?.drafts.map((d) => [d.id, d.variation, d.mediaType])).toEqual([
      ["round-1-draft-0", 0, "image/png"],
      ["round-1-draft-1", 1, "image/png"],
      ["round-1-draft-2", 2, "image/png"],
      ["round-1-draft-3", 3, "image/png"],
    ]);
  });

  it("holds the two drafts a round of four returned two of, and says so by its counts", () => {
    const partial = fx.logoRound(fx.readyFrameOf(fx.DONE), 2);
    const node = markOf(fx.withLogo(fx.DONE, { newest: partial, picked: null }));
    expect(node.state).toBe("awaitingChoice");
    expect(node.round).toMatchObject({ requested: 4, returned: 2 });
    expect(node.round?.drafts).toHaveLength(2);
    expect(node.controls).toEqual(["draw", "pick"]);
  });

  it("offers no pick when a round returned no draft", () => {
    const none = fx.logoRound(fx.readyFrameOf(fx.DONE), 0);
    const node = markOf(fx.withLogo(fx.DONE, { newest: none, picked: null }));
    expect(node.state).toBe("awaitingChoice");
    expect(node.controls).toEqual(["draw"]);
  });

  it("is picked with a pick, and the pick may come from an older round than the newest", () => {
    const older = fx.logoRound(fx.readyFrameOf(fx.NO_COLOUR), 4, "round-0");
    const node = markOf(fx.withLogo(fx.DONE, { newest: ROUND, picked: fx.logoPick(older, 2) }));
    expect(node).toMatchObject({
      state: "picked",
      round: { id: "round-1" },
      pick: {
        draftId: "round-0-draft-2",
        roundId: "round-0",
        variation: 2,
        mediaType: "image/png",
        modelId: fx.LOGO_MODEL,
        promptVersion: "logo-image-1",
        frame: { madeWithout: ["color"] },
      },
      result: { status: "derived" },
    });
  });

  it("keeps the one-colour round's frame beside the frame now, once colour is decided", () => {
    const oneColour = fx.logoRound(fx.readyFrameOf(fx.NO_COLOUR));
    const decided = fx.withLogo(fx.DONE, { newest: oneColour, picked: fx.logoPick(oneColour, 2) });
    const node = markOf(decided);
    expect(node.state).toBe("picked");
    expect(node.pick?.frame.madeWithout).toEqual(["color"]);
    expect(node.pick?.frame.signature).toBeNull();
    expect(node.round?.frame.madeWithout).toEqual(["color"]);
    expect(node.frame).toMatchObject({ status: "ready", madeWithout: [] });
    expect(node.frame.status === "ready" && node.frame.signature).not.toBeNull();
  });

  it("rests on the frame the shown drafts were drawn from", () => {
    const round = fx.logoRound(fx.readyFrameOf(SKIPPED_IDEA));
    const written = fx.project("agreed", [...fx.FOUNDATION_A, ...fx.VISUAL]);
    const node = markOf(fx.withLogo(written, { newest: round, picked: fx.logoPick(round) }));
    expect(node.frame).toMatchObject({ status: "ready", provisionalOn: [] });
    expect(node.restsOn).toEqual(["core-idea"]);
  });

  it("shows a stored pick whatever the frame says now", () => {
    const both = fx.project("agreed", [fx.PERSONALITY(), fx.ARCHITECTURE(false), fx.NAME()]);
    const node = markOf(fx.withLogo(both, { newest: ROUND, picked: fx.logoPick(ROUND) }));
    expect(node.state).toBe("picked");
    expect(node.waitingFor).toEqual([]);
    expect(node.frame.status).toBe("waiting");
    expect(node.controls).toEqual(["pick"]);
  });

  it("holds no storage key, URL, time or estimate, only the names the screens need", () => {
    const view = toBusinessView(
      fx.withLogo(fx.DONE, { newest: ROUND, picked: fx.logoPick(ROUND) }),
    );
    const node = markOf(fx.withLogo(fx.DONE, { newest: ROUND, picked: fx.logoPick(ROUND) }));
    expect(Object.keys(node.round ?? {}).sort()).toEqual(
      ["drafts", "frame", "id", "modelId", "promptVersion", "requested", "returned"].sort(),
    );
    expect(Object.keys(node.pick ?? {}).sort()).toEqual(
      [
        "against",
        "draftId",
        "frame",
        "mediaType",
        "modelId",
        "promptVersion",
        "roundId",
        "variation",
      ].sort(),
    );
    const text = JSON.stringify(view);
    for (const word of ["estimate", "createdAt", "http", "/api/", "storage", "bytes"]) {
      expect(text, word).not.toContain(word);
    }
  });

  it("keeps the frame's name and core idea as plain text, whatever they hold", () => {
    const name = "<img src=x onerror=alert(1)>";
    const s = fx.project("agreed", [
      fx.PERSONALITY(),
      fx.ARCHITECTURE(false),
      fx.NAME(name),
      fx.IDEA("written"),
      ...fx.VISUAL,
    ]);
    const round = fx.logoRound(fx.readyFrameOf(s));
    expect(markOf(fx.withLogo(s, { newest: round, picked: null })).round?.frame.name).toBe(name);
    expect(markOf(s).frame).toMatchObject({ status: "ready", name });
  });

  it("gives the same view twice and survives a JSON round trip", () => {
    const s = fx.withLogo(fx.DONE, { newest: ROUND, picked: fx.logoPick(ROUND) });
    expect(toBusinessView(s)).toEqual(toBusinessView(s));
    expect(JSON.parse(JSON.stringify(toBusinessView(s)))).toEqual(toBusinessView(s));
  });
});

// ORV-362 tech notes sections 5 and 10: drafts, `edit`, the label of a picked answer, `name-start-1`.
describe("the brand draft and saved answers in the view (ORV-362)", () => {
  const NEWEST = "intake-b";
  const at = "2026-12-24T00:00:00.000Z";
  const DID = "9a1c2b3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";
  const MODEL = "anthropic/claude-sonnet-5.5";
  const AXES = { playful: 25, expressive: 50, structured: 75, warm: 100, premium: 0 } as const;
  const brandDraft: StoredBrandDraft = {
    id: DID,
    job: "brand-draft",
    intakeId: NEWEST,
    modelId: MODEL,
    adapter: { id: "brand-draft", version: "1" },
    promptVersion: "brand-prompt-1",
    options: ["one", "two", "three"].map((statement) => ({
      statement,
      quotes: [{ answer: "value" as const, start: 0, end: 1, text: "v" }],
    })),
    brand: {
      personality: { words: ["warm", "plain", "steady"], never: "rushed", axes: AXES },
      on: { positioning: null },
    },
  };
  const choiceOf = (kind: "written" | "skipped"): StoredChoice =>
    kind === "written"
      ? {
          id: "c",
          intakeId: NEWEST,
          createdAt: at,
          kind,
          statement: "agreed",
          draftId: null,
          option: null,
        }
      : {
          id: "c",
          intakeId: NEWEST,
          createdAt: at,
          kind,
          statement: null,
          draftId: null,
          option: null,
        };
  const row = (node: string, kind: string, payload: unknown): StoredEntry =>
    storedEntrySchema.parse({ id: `${node}-${kind}`, node, kind, payload, createdAt: at });
  const PERSONAL = row("identity-frame", "given", { axes: AXES });
  const viewOf = (
    positioning: "written" | "skipped",
    foundation: StoredEntry[],
    draft: StoredBrandDraft | null = null,
  ) =>
    toBusinessView(
      saved(
        { idea: "i", value: "v" },
        {
          positioning: { intakeId: NEWEST, choice: choiceOf(positioning) },
          foundation,
          brandDraft: draft,
        },
      ),
    );
  const nodeOf = <I extends "identity-frame" | "name" | "core-idea">(view: BusinessView, id: I) =>
    view.foundation.find((n) => n.id === id) as Extract<
      BusinessView["foundation"][number],
      { id: I }
    >;

  it("row 9: with no draft each step offers `draft` and its own writing, after a skipped positioning too", () => {
    for (const positioning of ["written", "skipped"] as const) {
      const first = viewOf(positioning, []);
      expect(nodeOf(first, "identity-frame").controls).toEqual(["draft", "describe", "skip"]);
      expect(nodeOf(first, "identity-frame").draft).toBeNull();
      const second = viewOf(positioning, [PERSONAL]);
      expect(nodeOf(second, "core-idea").controls).toEqual(["draft", "writeOwn", "skip"]);
      expect(nodeOf(second, "core-idea").options).toBeNull();
    }
  });

  it("row 3: a stored draft gives the words, the points and three ideas with their quoted words, and `pick` and `edit`", () => {
    const first = nodeOf(viewOf("written", [], brandDraft), "identity-frame");
    expect(first.controls).toEqual(["describe", "skip", "pick", "edit", "draftAgain"]);
    // A waiting draft is no value: the state line stays empty.
    expect(first.state).toBe("empty");
    expect(first.draft).toEqual({
      id: DID,
      modelId: MODEL,
      words: ["warm", "plain", "steady"],
      never: "rushed",
      points: [
        { axis: "playful", point: 2 },
        { axis: "expressive", point: 3 },
        { axis: "structured", point: 4 },
        { axis: "warm", point: 5 },
        { axis: "premium", point: 1 },
      ],
    });
    const idea = nodeOf(viewOf("written", [PERSONAL], brandDraft), "core-idea");
    expect(idea.controls).toEqual(["writeOwn", "skip", "pick", "edit", "draftAgain"]);
    expect(idea.state).toBe("empty");
    expect(idea.options).toEqual({
      id: DID,
      modelId: MODEL,
      items: ["one", "two", "three"].map((statement, at_) => ({
        n: at_ + 1,
        statement,
        quotes: [{ labelKey: "business.field.value", text: "v" }],
      })),
    });
  });

  it("takes an idea over a drafted personality, and ignores a draft of another intake", () => {
    expect(nodeOf(viewOf("written", [], brandDraft), "core-idea").controls).toEqual([
      "writeOwn",
      "skip",
      "pick",
      "edit",
      "draftAgain",
    ]);
    const other = viewOf("written", [], { ...brandDraft, intakeId: "intake-a" });
    expect(nodeOf(other, "identity-frame").draft).toBeNull();
    expect(nodeOf(other, "core-idea").options).toBeNull();
  });

  it("an answered core idea takes another idea of the set, out of date or not (ORV-374 D28, ORV-381)", () => {
    const written = (positioning: string) =>
      row("core-idea", "written", {
        statement: "mine",
        on: { positioning, personality: { axes: AXES } },
      });
    const draftOn = (positioning: string): StoredBrandDraft => ({
      ...brandDraft,
      brand: { ...brandDraft.brand, on: { positioning, personality: { axes: AXES } } },
    });
    const ideaOf = (entries: StoredEntry[], draft: StoredBrandDraft | null) =>
      nodeOf(viewOf("written", entries, draft), "core-idea");
    const stale = [PERSONAL, written("before")];
    const fresh = ideaOf(stale, draftOn("agreed"));
    expect(fresh.standing).toMatchObject({ is: "changed", by: "person", again: null });
    expect(fresh.controls).toEqual(["edit", "pick", "draftAgain", "keep"]);
    expect(fresh.options?.items).toHaveLength(3);
    // Only a set made on what holds now is new, under an answer that is out of date.
    const isNew = (entries: StoredEntry[], draft: StoredBrandDraft | null) =>
      ideaOf(entries, draft).newIdeas;
    expect(fresh.newIdeas).toBe(true);
    expect(isNew(stale, draftOn("before"))).toBe(false);
    expect(isNew(stale, null)).toBe(false);
    expect(isNew([PERSONAL, written("agreed")], draftOn("agreed"))).toBe(false);
    expect(isNew([PERSONAL], draftOn("agreed"))).toBe(false);
    expect(isNew([PERSONAL], draftOn("before"))).toBe(false);
    // With no set there is nothing to pick, and a set can be asked for.
    expect(ideaOf(stale, null).controls).toEqual(["edit", "draftAgain", "keep"]);
    // An answer that is not out of date has nothing to keep.
    expect(ideaOf([PERSONAL, written("agreed")], draftOn("agreed")).controls).toEqual([
      "edit",
      "pick",
      "draftAgain",
    ]);
  });

  it("says which idea of the set is in use, and none after an edit or a new set (ORV-381)", () => {
    const inUse = (draft: object | undefined) => {
      const answer = row("core-idea", "written", {
        statement: "two",
        ...(draft === undefined ? {} : { draft }),
      });
      return nodeOf(viewOf("written", [PERSONAL, answer], brandDraft), "core-idea").inUse;
    };
    expect(inUse({ id: DID, option: 2, as: "picked" })).toBe(2);
    expect(inUse({ id: DID, option: 2, as: "edited" })).toBeNull();
    expect(
      inUse({ id: "7a1c2b3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d", option: 2, as: "picked" }),
    ).toBeNull();
    expect(inUse(undefined)).toBeNull();
  });

  it("D31: a failed step that is not held is one a press of it would be taken for", () => {
    const view = toBusinessView(
      saved(
        { idea: "i", value: "v" },
        {
          positioning: { intakeId: NEWEST, choice: choiceOf("written") },
          foundation: [],
          run: {
            now: 10,
            events: [
              { kind: "claimed", id: "c", step: "brand", by: "person", at: 1 },
              { kind: "ended", claimId: "c", outcome: "ai-failed", retryAt: null, at: 2 },
            ],
          },
        },
      ),
    );
    expect(view.run?.steps.find((s) => s.id === "brand")).toMatchObject({
      state: "failed",
      held: false,
    });
    expect(stepOffered(view, "brand")).toBe(true);
  });

  // ORV-373 R14: Personality and Core idea share one stored draft and one record of the run, so
  // what stopped it is over for both once a later try stores a draft.
  it("R14: a stored draft ends what the brand step stopped at", () => {
    const failed = [
      { kind: "claimed", id: "c", step: "brand", by: "person", at: 1 },
      { kind: "ended", claimId: "c", outcome: "ai-failed", retryAt: null, at: 2 },
    ] as const;
    const brandStepAfter = (more: typeof failed | readonly []) =>
      toBusinessView(
        saved(
          { idea: "i", value: "v" },
          {
            positioning: { intakeId: NEWEST, choice: choiceOf("written") },
            foundation: [],
            brandDraft: more.length === 0 ? null : brandDraft,
            run: { now: 10, events: [...failed, ...more] },
          },
        ),
      ).run?.steps.find((s) => s.id === "brand");
    expect(brandStepAfter([])?.reason).toBe("ai-failed");
    expect(
      brandStepAfter([
        { kind: "claimed", id: "d", step: "brand", by: "person", at: 3 },
        { kind: "ended", claimId: "d", outcome: "done", retryAt: null, at: 4 },
      ] as unknown as typeof failed)?.reason,
    ).toBeNull();
  });

  // ORV-374 R1: a try the person has answered since is over, whatever the node's standing turns to.
  describe("the brand step's reason after the person's own answers", () => {
    const brandStep = (claimAt: number) =>
      toBusinessView(
        saved(
          { idea: "i", value: "v" },
          {
            positioning: { intakeId: NEWEST, choice: choiceOf("written") },
            // Both answers name a positioning that no longer stands, so they are out of date.
            foundation: [
              row("identity-frame", "given", { axes: AXES, on: { positioning: "before" } }),
              row("core-idea", "written", {
                statement: "s",
                on: { positioning: "before", personality: { axes: AXES } },
              }),
            ],
            run: {
              now: claimAt + 10,
              events: [
                { kind: "claimed", id: "c", step: "brand", by: "run", at: claimAt },
                { kind: "ended", claimId: "c", outcome: "ai-failed", retryAt: null, at: claimAt },
              ],
            },
          },
        ),
      ).run?.steps.find((s) => s.id === "brand");
    const answeredAt = Date.parse(row("core-idea", "written", { statement: "s" }).createdAt);

    it("is said for a try after the answer only", () => {
      expect(brandStep(answeredAt - 1)).toMatchObject({ state: "filled", reason: null });
      expect(brandStep(answeredAt + 1)).toMatchObject({ state: "filled", reason: "ai-failed" });
    });
  });

  // ORV-374 R1 for the colour step: its try is also over once the person has answered a node the
  // colour rests on, or given the colour itself.
  describe("the colour step's reason after the person's own answers", () => {
    const BEFORE = "2026-12-24T01:00:00.000Z";
    const ANSWERED = "2026-12-24T02:00:00.000Z";
    const at = Date.parse(ANSWERED);
    const answers = {
      "identity-frame": ["given", { axes: AXES, on: { positioning: "before" } }],
      "core-idea": [
        "written",
        { statement: "s", on: { positioning: "before", personality: { axes: AXES } } },
      ],
      color: ["own", { hex: "#8A4B2A" }],
    } as const;
    const entry = (node: keyof typeof answers, createdAt: string) =>
      storedEntrySchema.parse({
        id: `${node}-${createdAt}`,
        node,
        kind: answers[node][0],
        payload: answers[node][1],
        createdAt,
      });
    const colorStep = (answered: keyof typeof answers, claimAt: number) =>
      toBusinessView(
        saved(
          { idea: "i", value: "v" },
          {
            positioning: { intakeId: NEWEST, choice: choiceOf("written") },
            foundation: [
              ...(answered === "color" ? [] : [entry("color", BEFORE)]),
              entry(answered, ANSWERED),
            ],
            run: {
              now: claimAt + 10,
              events: [
                { kind: "claimed", id: "c", step: "color", by: "person", at: claimAt },
                {
                  kind: "ended",
                  claimId: "c",
                  outcome: "ai-rate-limited",
                  retryAt: claimAt + 1_000,
                  at: claimAt,
                },
              ],
            },
          },
        ),
      ).run?.steps.find((s) => s.id === "color");

    it.each(["identity-frame", "core-idea", "color"] as const)(
      "is said for a try after the answer on %s only",
      (node) => {
        expect(colorStep(node, at - 1)).toMatchObject({
          state: "filled",
          reason: null,
          retryAt: null,
        });
        expect(colorStep(node, at + 1)).toMatchObject({
          state: "filled",
          reason: "ai-rate-limited",
          retryAt: at + 1_001,
        });
      },
    );
  });

  // ORV-374 R1 for the step of the brand words: its try is also over once the person has answered a
  // node the words rest on, or saved a part of the words.
  describe("the words step's reason after the person's own answers", () => {
    const BEFORE = "2026-12-24T01:00:00.000Z";
    const ANSWERED = "2026-12-24T02:00:00.000Z";
    const at = Date.parse(ANSWERED);
    const answers = {
      "identity-frame": ["given", { axes: AXES, on: { positioning: "before" } }],
      "core-idea": [
        "written",
        { statement: "s", on: { positioning: "before", personality: { axes: AXES } } },
      ],
      "verbal-vision": [
        "given",
        {
          vision: "Our own vision",
          on: {
            answers: "0a1b2c3d",
            name: "n",
            positioning: "before",
            personality: null,
            coreIdea: "s",
          },
        },
      ],
    } as const;
    const entry = (node: keyof typeof answers, createdAt: string) =>
      storedEntrySchema.parse({
        id: `${node}-${createdAt}`,
        node,
        kind: answers[node][0],
        payload: answers[node][1],
        createdAt,
      });
    const wordsStep = (answered: keyof typeof answers, claimAt: number) =>
      toBusinessView(
        saved(
          { idea: "i", value: "v" },
          {
            positioning: { intakeId: NEWEST, choice: choiceOf("written") },
            foundation: [
              ...(answered === "verbal-vision" ? [] : [entry("verbal-vision", BEFORE)]),
              entry(answered, ANSWERED),
            ],
            run: {
              now: claimAt + 10,
              events: [
                { kind: "claimed", id: "c", step: "verbal", by: "person", at: claimAt },
                {
                  kind: "ended",
                  claimId: "c",
                  outcome: "ai-rate-limited",
                  retryAt: claimAt + 1_000,
                  at: claimAt,
                },
              ],
            },
          },
        ),
      ).run?.steps.find((s) => s.id === "verbal");

    it.each(["identity-frame", "core-idea", "verbal-vision"] as const)(
      "is said for a try after the answer on %s only",
      (node) => {
        expect(wordsStep(node, at - 1)).toMatchObject({
          state: "filled",
          reason: null,
          retryAt: null,
        });
        expect(wordsStep(node, at + 1)).toMatchObject({
          state: "filled",
          reason: "ai-rate-limited",
          retryAt: at + 1_001,
        });
      },
    );
  });

  // ORV-374 D35: a round over a picked logo that gave nothing keeps its reason until the next press.
  describe("the logo step's reason over a pick", () => {
    const picked = (createdAt: number) => ({
      draftId: "d-1",
      roundId: "round-1",
      createdAt: new Date(createdAt).toISOString(),
      variation: 1 as const,
      mediaType: "image/png" as const,
      modelId: "m",
      promptVersion: "p",
      frame: { provisionalOn: [], uncheckedAgainst: [] } as never,
      against: null,
    });
    const logoStep = (pickAt: number, more: "none" | "running" = "none") =>
      toBusinessView({
        ...saved(
          { idea: "i", value: "v" },
          {
            positioning: { intakeId: NEWEST, choice: choiceOf("written") },
            foundation: [],
            run: {
              now: 20,
              events: [
                { kind: "claimed", id: "c", step: "logo", by: "person", at: 10 },
                { kind: "ended", claimId: "c", outcome: "ai-failed", retryAt: null, at: 11 },
                ...(more === "none"
                  ? []
                  : [{ kind: "claimed", id: "d", step: "logo", by: "person", at: 19 } as const]),
              ],
            },
          },
        ),
        logo: { newest: null, picked: picked(pickAt) },
      }).run?.steps.find((s) => s.id === "logo");

    it("is kept for a claim after the pick, and over with a later pick or press", () => {
      expect(logoStep(5)).toMatchObject({ state: "filled", reason: "ai-failed" });
      expect(logoStep(15)).toMatchObject({ state: "filled", reason: null });
      expect(logoStep(5, "running")).toMatchObject({ state: "running", reason: null });
    });
  });

  it("offers `edit` alone once a step holds an answer, and another idea for the core idea (ORV-381)", () => {
    const view = viewOf(
      "written",
      [
        PERSONAL,
        row("name", "given", { name: "n" }),
        row("core-idea", "written", { statement: "s" }),
      ],
      brandDraft,
    );
    for (const id of ["identity-frame", "name"] as const) {
      expect(nodeOf(view, id).controls, id).toEqual(["edit"]);
    }
    expect(nodeOf(view, "core-idea").controls).toEqual(["edit", "pick", "draftAgain"]);
  });

  it("labels an answer by where it came from, with the draft's model id", () => {
    for (const [draft, label, modelId] of [
      [undefined, "business.positioning.by.own", undefined],
      ["picked", "business.positioning.by.picked", MODEL],
      ["edited", "business.positioning.by.edited", MODEL],
    ] as const) {
      const person = row("identity-frame", "given", {
        axes: AXES,
        ...(draft === undefined ? {} : { draft: { id: DID, as: draft } }),
      });
      const written = row("core-idea", "written", {
        statement: "s",
        ...(draft === undefined ? {} : { draft: { id: DID, option: 1, as: draft } }),
      });
      const view = viewOf("written", [person, written], brandDraft);
      const by = modelId === undefined ? { label } : { label, modelId };
      expect(nodeOf(view, "identity-frame").by).toEqual(by);
      expect(nodeOf(view, "core-idea").statement).toEqual({ text: "s", ...by });
    }
  });

  it("names no model when the draft the answer names is not the newest intake's", () => {
    const written = row("core-idea", "written", {
      statement: "s",
      draft: { id: "0a1c2b3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d", option: 1, as: "picked" },
    });
    expect(
      nodeOf(viewOf("written", [PERSONAL, written], brandDraft), "core-idea").statement,
    ).toEqual({ text: "s", label: "business.positioning.by.picked", modelId: null });
    expect(nodeOf(viewOf("written", [], brandDraft), "identity-frame").by).toBeNull();
  });

  it("names the model of an older draft the answer holds, when the server read it", () => {
    const OLD = "0a1c2b3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";
    const person = row("identity-frame", "given", {
      axes: AXES,
      draft: { id: OLD, as: "edited" },
    });
    const written = row("core-idea", "written", {
      statement: "s",
      draft: { id: OLD, option: 1, as: "picked" },
    });
    const view = toBusinessView(
      saved(
        { idea: "i", value: "v" },
        {
          positioning: { intakeId: NEWEST, choice: choiceOf("written") },
          foundation: [person, written],
          brandDraft,
          draftModels: { [OLD]: "old/model" },
        },
      ),
    );
    expect(nodeOf(view, "identity-frame").by).toEqual({
      label: "business.positioning.by.edited",
      modelId: "old/model",
    });
    expect(nodeOf(view, "core-idea").statement).toEqual({
      text: "s",
      label: "business.positioning.by.picked",
      modelId: "old/model",
    });
  });

  it("row 4, name-start-1: the name starts as the project name at 60 characters and empty at 61", () => {
    const startOf = (name: string) =>
      nodeOf(
        toBusinessView({ ...saved({ idea: "i" }), project: { id: "p", name, createdAt: at } }),
        "name",
      ).start;
    expect(startOf("ก".repeat(60))).toBe("ก".repeat(60));
    expect(startOf("ก".repeat(61))).toBeNull();
  });
});

// ORV-363: the Colour node gains the offers, whose words the colour is, and three controls.
describe("the colour node with offers (ORV-363)", () => {
  const settled = fx.PERSONALITY();
  const axes =
    settled.node === "identity-frame" && settled.kind === "given"
      ? settled.payload
      : (undefined as never);
  const draft: StoredColorDraft = {
    id: "0c000000-0000-4000-8000-000000000001",
    job: "color-draft",
    intakeId: fx.NEWEST,
    modelId: "stand-in/model",
    adapter: { id: "color-draft", version: "1" },
    promptVersion: "color-prompt-1",
    options: ["#2F6B4F", "#2E3A87"].map((hex, at) => ({
      hex,
      name: `name ${at + 1}`,
      reason: `reason ${at + 1}`,
      quote: { answer: "value", start: 0, end: 1, text: "v" },
    })),
    brand: { on: { positioning: fx.STATEMENT, personality: axes, coreIdea: fx.IDEA_TEXT } },
  };
  const node = (saved: SavedBusiness) => {
    const found = toBusinessView(saved).foundation.find((n) => n.id === "color");
    if (found?.id !== "color") throw new Error("no colour node");
    return found;
  };
  const base = fx.project("agreed", fx.FOUNDATION_A);
  const picked = (
    hex: string,
    option: 1 | 2,
    on: StoredColorDraft["brand"]["on"] = draft.brand.on,
  ) =>
    fx.entry({
      id: "pick",
      node: "color",
      kind: "own",
      createdAt: "2026-12-24T00:00:00.000Z",
      payload: { hex, name: `name ${option}`, draft: { id: draft.id, option, as: "picked" }, on },
    });
  const withEntry = (entry: StoredEntry) => ({ ...base, foundation: [...fx.FOUNDATION_A, entry] });
  const own = fx.entry({
    id: "o",
    node: "color",
    kind: "own",
    createdAt: "2026-12-24T00:00:00.000Z",
    payload: { hex: "#E53935" },
  });

  // ORV-363 design section 10: what "keep" sends again, and only what the server would take.
  it("holds the draft, option and words of a pick from a draft of this intake", () => {
    const found = node({ ...withEntry(picked("#2E3A87", 2)), colorDraft: draft });
    expect(found.carried).toMatchObject({
      draft: { id: draft.id, option: 2 },
      quote: { labelKey: "business.field.value", text: "v" },
      hardToRead: false,
      faint: false,
    });
  });

  it("holds the words and the draft to keep for a pick of an earlier intake too (ORV-381)", () => {
    const earlier = { ...draft, intakeId: fx.OLDER };
    const found = node({ ...withEntry(picked("#2E3A87", 2)), pickedColorDraft: earlier });
    expect(found.carried).toMatchObject({
      draft: { id: draft.id, option: 2 },
      quote: { text: "v" },
    });
  });

  it("holds neither for a pick whose draft holds another hex at that option", () => {
    const found = node({ ...withEntry(picked("#2E3A87", 1)), colorDraft: draft });
    expect(found.carried).toMatchObject({ draft: null, quote: null, reason: null });
  });

  // Row 3: with no lineup nothing waits, and the crowding check is not run.
  it("shows offer 1 with no competitors' colours, the crowding check not run", () => {
    const found = node({ ...base, colorDraft: draft });
    expect(found.carried).toMatchObject({
      from: "draft",
      hex: "#2F6B4F",
      name: "name 1",
      reason: "reason 1",
      modelId: "stand-in/model",
      crowd: { result: "not-run", why: "noLineup" },
    });
    expect(found.offers).toMatchObject({
      draftId: draft.id,
      modelId: "stand-in/model",
      items: [
        {
          n: 1,
          hex: "#2F6B4F",
          name: "name 1",
          reason: "reason 1",
          quote: { labelKey: "business.field.value", text: "v" },
          status: true,
          crowd: { result: "not-run" },
          culture: [],
        },
        { n: 2, hex: "#2E3A87" },
      ],
    });
    expect(found.by).toBeNull();
    expect(found.controls).toEqual(expect.arrayContaining(["pick", "own"]));
    expect(found.controls).not.toContain("draft");
  });

  it("says who gave the colour: a pick with the draft's model, or the person's own", () => {
    const pickNode = node({ ...withEntry(picked("#2E3A87", 2)), colorDraft: draft });
    expect(pickNode.by).toEqual({
      label: "business.positioning.by.picked",
      modelId: "stand-in/model",
    });
    expect(pickNode.carried).toMatchObject({ from: "picked", name: "name 2", reason: "reason 2" });
    const ownNode = node(withEntry(own));
    expect(ownNode.by).toEqual({ label: "business.positioning.by.own" });
    expect(ownNode.carried).toMatchObject({ from: "own", hex: "#E53935", name: null });
    expect(ownNode.controls).toContain("own");
  });

  it("keeps the reason of a pick from an earlier draft, and its model", () => {
    const later = {
      ...draft,
      id: "0c000000-0000-4000-8000-000000000002",
      modelId: "stand-in/later",
    };
    const saved = withEntry(picked("#2E3A87", 2));
    const found = node({ ...saved, colorDraft: later, pickedColorDraft: draft });
    expect(found.carried).toMatchObject({ reason: "reason 2", modelId: "stand-in/model" });
    // With the named draft not read, no reason is made up; the model map still names it.
    const unread = node({ ...saved, colorDraft: later, draftModels: { [draft.id]: "stand-in/m" } });
    expect(unread.carried).toMatchObject({ reason: null, modelId: "stand-in/m" });
  });

  it("shows no reason when the named draft's option is another colour", () => {
    const found = node({ ...withEntry(picked("#7A22C7", 2)), colorDraft: draft });
    expect(found.carried).toMatchObject({ from: "picked", hex: "#7A22C7", reason: null });
  });

  it("offers draft when no draft holds what holds now and a personality is there", () => {
    expect(node(base).controls).toContain("draft");
    const moved = { ...draft, brand: { on: { ...draft.brand.on, positioning: "B" } } };
    expect(node({ ...base, colorDraft: moved }).controls).toContain("draft");
    expect(node(fx.OPEN_FIRST).controls).not.toContain("draft");
    expect(node(fx.OPEN_FIRST).offers).toBeNull();
    expect(node(fx.OPEN_FIRST).controls).toContain("own");
  });

  // Row 4: an own colour before any other answer is the colour that stands.
  it("holds the person's colour as given, whatever is still open", () => {
    const found = node(fx.project("open", [own]));
    expect(found.result.status).toBe("given");
    expect(found.carried).toMatchObject({ from: "own", hex: "#E53935" });
    expect(found.carried?.palette).toMatchObject({ greys: null, background: null });
  });

  // Row 7: a brand saved before this card keeps its colour and its rules' result.
  it("reads the rules' palette from the roles for a brand with competitors' colours", () => {
    const found = node(fx.DONE);
    expect(found.carried?.from).toBe("rules");
    expect(found.carried?.palette).toMatchObject({
      signature: { light: found.roles["brand.signature"]?.light },
      onSignature: { light: found.roles["brand.ink"]?.light },
      greys: {
        primary: { dark: found.roles["text.primary"]?.dark },
        secondary: { light: found.roles["text.secondary"]?.light },
        border: { light: found.roles["border.subtle"]?.light },
      },
      background: { light: found.roles["surface.canvas"]?.light },
    });
    expect(found.offers).toBeNull();
    expect(found.carried).toMatchObject({ name: null, reason: null, modelId: null });
  });

  // The logo draws the hex, and a picked or drafted hue is no signature family.
  it("gives the logo frame the hex and no signature family", () => {
    const frame = (saved: SavedBusiness) =>
      logoFrameOf(
        toBusinessView({ ...saved, foundation: [...(saved.foundation ?? []), ...fx.VISUAL] }),
      );
    expect(frame({ ...base, colorDraft: draft })).toMatchObject({
      colour: "#2F6B4F",
      signature: null,
      drafts: ["color"],
    });
    const stale = { ...draft, brand: { on: { ...draft.brand.on, positioning: "B" } } };
    expect(frame({ ...base, colorDraft: stale })).toMatchObject({ drafts: ["color"] });
    const pick = frame(withEntry(picked("#2E3A87", 2)));
    expect(pick).toMatchObject({ colour: "#2E3A87", signature: null });
    expect(pick).not.toHaveProperty("drafts");
  });
});

// ORV-363: once a colour is given the node is never blocked, and it still asks for the personality
// only after a skip.
describe("a given colour over a personality that is not the person's", () => {
  const own = fx.entry({
    id: "o",
    node: "color",
    kind: "own",
    createdAt: "2026-12-24T00:00:00.000Z",
    payload: { hex: "#7A22C7" },
  });
  const drafted: StoredBrandDraft = {
    id: "9a1c2b3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d",
    job: "brand-draft",
    intakeId: fx.NEWEST,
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
      on: { positioning: fx.STATEMENT },
    },
  };
  const colorOfView = (saved: SavedBusiness) => {
    const found = toBusinessView(saved).foundation.find((n) => n.id === "color");
    if (found?.id !== "color") throw new Error("no colour node");
    return found;
  };

  it("does not ask with a drafted personality, or with none yet", () => {
    const base = fx.project("agreed", [own]);
    expect(colorOfView({ ...base, brandDraft: drafted }).needsPersonality).toBe(false);
    expect(colorOfView(base).needsPersonality).toBe(false);
  });

  it("asks after a skip", () => {
    const skipped = fx.project("agreed", [fx.PERSONALITY_SKIPPED(), own]);
    expect(colorOfView(skipped).needsPersonality).toBe(true);
  });

  // Row 9: new colours are offered once the personality they rest on has been drafted again.
  it("offers no new colours while an AI-drafted personality is out of date, and does after", () => {
    const personality = personalityNow(newestByNode([]), drafted);
    const colours: StoredColorDraft = {
      job: "color-draft",
      id: "0c000000-0000-4000-8000-000000000001",
      intakeId: fx.NEWEST,
      modelId: "stand-in/model",
      adapter: { id: "color-draft", version: "1" },
      promptVersion: "color-prompt-1",
      options: ["#2F6B4F", "#2E3A87"].map((hex) => ({
        hex,
        name: "A name",
        reason: "A reason.",
        quote: { answer: "value", start: 0, end: 1, text: "v" },
      })),
      brand: {
        on: { positioning: "Before", personality, coreIdea: "one" },
      },
    };
    const before = { ...drafted, brand: { ...drafted.brand, on: { positioning: "Before" } } };
    const saved = fx.project("agreed", []);
    const moved = colorOfView({ ...saved, brandDraft: before, colorDraft: colours });
    expect(moved.standing).toMatchObject({ is: "changed", by: "ai", again: null });
    expect(moved.controls).not.toContain("draft");
    const redrafted = colorOfView({ ...saved, brandDraft: drafted, colorDraft: colours });
    expect(redrafted.standing).toMatchObject({ is: "changed", again: "color" });
    expect(redrafted.controls).toContain("draft");
  });
});
