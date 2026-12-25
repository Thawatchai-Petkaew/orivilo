import {
  BUSINESS_READ_MODEL,
  type BusinessAnswerKey,
  type BusinessReadReason,
  type BusinessReading,
  type BusinessReadField,
  type BusinessView,
  compareEvidence,
  EVIDENCE_SCHEMA_VERSION,
  evidenceId,
  type FactorId,
  type InputEvidence,
  inputEvidenceSchema,
  INTAKE_VERSION,
  modelReading,
  ruleBasedReading,
  type SavedBusiness,
  scoreConfidence,
  settleEdit,
  type StoredChoice,
  type StoredBrandDraft,
  type StoredDraft,
  type StoredEntry,
  type StoredIntake,
  toBusinessView,
  wordCount,
} from "@orivilo/intent-engine";
import { fixtures } from "../components/fixtures";

/**
 * Fixture data for the business stories (ORV-281 tech notes section 9). Every project here is made
 * by hand to show a state: no person gave these answers and nothing was saved. Each view goes
 * through the engine's `toBusinessView`, so a story shows what the screen gets from a saved project.
 */

/** The time every fixture was saved, read by `business-fixtures.test.ts` as well. */
export const SAVED_AT = "2026-11-18T03:15:00.000Z";

const view = (
  name: string,
  intake: Omit<StoredIntake, "version">,
  reading?: BusinessReading,
  positioning?: { intakeId: string; choice: StoredChoice | null; draft?: StoredDraft | null },
  foundation?: StoredEntry[],
  logo?: SavedBusiness["logo"],
  brandDraft?: StoredBrandDraft,
): BusinessView =>
  toBusinessView({
    project: { id: "fixture", name, createdAt: SAVED_AT },
    intake: { version: INTAKE_VERSION, ...intake },
    ...(reading === undefined ? {} : { reading }),
    ...(positioning === undefined ? {} : { positioning }),
    ...(foundation === undefined ? {} : { foundation }),
    ...(logo === undefined ? {} : { logo }),
    ...(brandDraft === undefined
      ? {}
      : { brandDraft, draftModels: { [brandDraft.id]: brandDraft.modelId } }),
  });

/** Thai, every field given, a line break inside one answer. */
const THAI_INTAKE = {
  idea: "ร้านกาแฟคั่วเองและขนมอบ สำหรับคนทำงานในย่านเมืองเก่า",
  industry: "ร้านกาแฟและเบเกอรี่",
  customers: "พี่ใหม่ ทำงานออกแบบอยู่แถวนี้ แวะมาทุกเช้า\nและพาเพื่อนร่วมงานมาด้วยทุกวันศุกร์",
  problem: "อยากได้ที่นั่งเงียบ ๆ ที่กาแฟอร่อย และไม่ต้องรอนาน",
  competitors: "ร้านกาแฟแฟรนไชส์หน้าปากซอย และกาแฟกระป๋องจากร้านสะดวกซื้อ",
  value: "เมล็ดกาแฟที่คั่วสดทุกเช้าในร้าน และที่นั่งริมคลองที่เงียบ",
  website: "https://cafe-rim-khlong.example/",
} as const;
export const THAI_VIEW = view("คาเฟ่ริมคลอง", THAI_INTAKE);

/** English, every field given. */
const ENGLISH_INTAKE = {
  idea: "A roastery and bakery for people who work in the old town.",
  industry: "Coffee shop and bakery",
  customers: "Mai designs for a living nearby and stops in every morning.",
  problem: "She wants a quiet seat, good coffee and no wait.",
  competitors: "The chain cafe at the end of the lane, and canned coffee from the corner shop.",
  value: "Beans roasted fresh in the shop each morning, and a quiet seat by the canal.",
  website: "https://canalside-cafe.example/",
} as const;
export const ENGLISH_VIEW = view("Canalside Cafe", ENGLISH_INTAKE);

/** The name and the idea only: audience, competitors and value are skipped, the website is not given. */
export const SKIPPED_VIEW = view("โปรเจกต์ที่ข้ามไว้", {
  idea: "แอปจองคิวสำหรับร้านตัดผม",
});

const HOSTILE_IDEA = "<img src=x onerror=alert(1)>";
/**
 * `website-input-1` would keep this as a percent-encoded address. The fixture holds the raw text on
 * purpose: the screen is proven safe even if a stored value carried markup.
 */
const HOSTILE_WEBSITE = 'https://example.com/"><script>';

/** Markup in an answer, the name and the website: all of it must show as literal text. */
export const UNTRUSTED_VIEW = view("<b>Project</b>", {
  idea: HOSTILE_IDEA,
  customers: "<a href=https://evil.example>click</a>",
  website: HOSTILE_WEBSITE,
});
export const UNTRUSTED = { idea: HOSTILE_IDEA, website: HOSTILE_WEBSITE } as const;

/** A 120-character Thai project name with no space. */
export const LONG_NAME = fixtures.longThai.repeat(3).slice(0, 120);
/** A Latin project name of 76 characters with no hyphen, space or other place to break. */
export const UNBROKEN_NAME = "BrandCanvasWorkspace".repeat(4);
/** A Thai answer with no space, long enough to wrap many times at 360 px. */
export const LONG_ANSWER = fixtures.longThai.repeat(6);
/** A website of exactly 2,048 characters, the longest `website-input-1` keeps. */
export const LONG_WEBSITE = `https://long.example/${"a".repeat(2048 - "https://long.example/".length)}`;

/** The narrow case: the 120-character name, long answers, the 2,048-character website. */
export const NARROW_VIEW = view(LONG_NAME, {
  idea: LONG_ANSWER,
  industry: fixtures.longLatin,
  customers: LONG_ANSWER,
  website: LONG_WEBSITE,
});

export type FixtureProject = { id: string; name: string; href: string; createdAt: string };

/** Newest first, as the loader sends them. The third has the 120-character Thai name, the last a long Latin name with no break. */
export const PROJECTS: readonly FixtureProject[] = [
  {
    id: "p3",
    name: "คาเฟ่ริมคลอง",
    href: "/business/p3",
    createdAt: "2026-11-18T03:15:00.000Z",
  },
  { id: "p2", name: "Canalside Cafe", href: "/business/p2", createdAt: "2026-11-17T09:40:00.000Z" },
  { id: "p1", name: LONG_NAME, href: "/business/p1", createdAt: "2026-11-16T01:05:00.000Z" },
  {
    id: "p0",
    name: UNBROKEN_NAME,
    href: "/business/p0",
    createdAt: "2026-11-15T12:00:00.000Z",
  },
];

// ----- readings (ORV-283, slice 3) -----

export const INTAKE_ID = "fixture";
/** Not the hash of any answer: no one read these answers, the fixture only needs a well-formed value. */
export const FIXTURE_HASH = "0".repeat(64);
/** The number of words below which a reading has `few-words` (`word-count-1`). */
const FEW_WORDS = 20;

export type ReadingSpec = {
  field: BusinessReadField;
  value: string;
  quotes: ReadonlyArray<readonly [BusinessAnswerKey, string]>;
};

const NAME_FIELDS: readonly BusinessReadField[] = [
  "situation.name",
  "competitive-frame.alternatives",
];

/**
 * A saved model reading made by hand from a list of readings, the way `readBusiness` builds one from
 * a model's answer: a span item for each quote, a reading item resting on its spans, the confidence
 * by ORV-128 (base `model-reading`; `few-words` under 20 words in the answers the spans sit in;
 * `single-signal` for one span). No model ran: the readings are fixture data, and the record is
 * checked by the engine's own schema in `toBusinessView`'s tests and here by `inputEvidenceSchema`.
 */
function readingOf(
  intake: Omit<StoredIntake, "version">,
  specs: ReadingSpec[],
): Extract<BusinessReading, { method: "model" }> {
  const answers = intake as Partial<Record<BusinessAnswerKey, string>>;
  const draft = (
    key: BusinessAnswerKey,
    start: number,
    end: number,
    over: Pick<
      InputEvidence,
      | "observation"
      | "reading"
      | "fromModel"
      | "model"
      | "basedOn"
      | "confidence"
      | "belowFloor"
      | "flags"
    >,
  ): InputEvidence => {
    const item: Omit<InputEvidence, "id"> = {
      schemaVersion: EVIDENCE_SCHEMA_VERSION,
      analyser: { id: "brief-text", version: INTAKE_VERSION },
      inputKind: "brief-text",
      role: "own",
      source: {
        ref: `intake:${INTAKE_ID}`,
        locator: { kind: "text", path: `answer.${key}`, start, end },
        contentHash: FIXTURE_HASH,
        retrievedAt: SAVED_AT,
        renderer: null,
      },
      measure: null,
      ownedBy: "self",
      origin: "input",
      hypothesis: false,
      hypothesisNote: null,
      ...over,
    };
    return inputEvidenceSchema.parse({ ...item, id: evidenceId(item) });
  };
  const spans = new Map<string, InputEvidence>();
  const spanOf = (key: BusinessAnswerKey, text: string) => {
    const start = (answers[key] ?? "").indexOf(text);
    if (start < 0) throw new Error(`fixture: "${text}" is not in the ${key} answer`);
    const at = `${key}:${start}`;
    let item = spans.get(at);
    if (item === undefined) {
      const scored = scoreConfidence("measure", []);
      item = draft(key, start, start + text.length, {
        observation: { kind: "text-span", subject: `answer.${key}`, quote: text },
        reading: null,
        fromModel: false,
        model: null,
        basedOn: [],
        confidence: scored.confidence,
        belowFloor: scored.belowFloor,
        flags: [],
      });
      spans.set(at, item);
    }
    return { key, item };
  };
  const readings = specs.map((spec) => {
    const rests = spec.quotes.map(([key, text]) => spanOf(key, text));
    const basedOn = [...new Set(rests.map((r) => r.item.id))].sort();
    let words = 0;
    for (const key of new Set(rests.map((r) => r.key))) words += wordCount(answers[key] ?? "");
    const factors: FactorId[] = [];
    if (words < FEW_WORDS) factors.push("few-words");
    if (basedOn.length === 1) factors.push("single-signal");
    const scored = scoreConfidence("model-reading", factors);
    const [key, text] = spec.quotes[0] as readonly [BusinessAnswerKey, string];
    const first = spanOf(key, text).item;
    const locator = first.source.locator;
    if (locator.kind !== "text") throw new Error("fixture: a span is a text locator");
    return draft(key, locator.start, locator.end, {
      observation: {
        kind:
          spec.field === "situation.name"
            ? "brand-name"
            : spec.field === "competitive-frame.alternatives"
              ? "competitor-name"
              : "text-span",
        subject: spec.field,
        quote: text,
      },
      reading: {
        target: spec.field,
        value: NAME_FIELDS.includes(spec.field) ? { name: spec.value } : { text: spec.value },
        by: "model",
      },
      fromModel: true,
      model: {
        job: "business-read",
        modelId: BUSINESS_READ_MODEL,
        adapter: { id: "business-read", version: "1" },
      },
      basedOn,
      confidence: scored.confidence,
      belowFloor: scored.belowFloor,
      flags: factors.includes("few-words") ? [{ key: "quality.fewWords" }] : [],
    });
  });
  return modelReading(
    INTAKE_ID,
    BUSINESS_READ_MODEL,
    [...readings, ...spans.values()].sort(compareEvidence),
  );
}

/** Thai, every field given. The idea holds 22 words, the customers 11 and the problem 12 (`word-count-1`). */
export const THAI_READ_INTAKE = {
  idea: "บ้านสวนคอฟฟี่ ร้านกาแฟคั่วเองที่ขายเมล็ดกาแฟให้พนักงานออฟฟิศที่อยากดื่มกาแฟดีๆ ที่บ้าน",
  industry: "ร้านกาแฟ",
  customers: "พนักงานออฟฟิศอายุ 25 ถึง 40 ปีที่ทำงานในเมือง",
  problem: "กาแฟสำเร็จรูปรสไม่ดีและร้านกาแฟอยู่ไกลจากบ้าน",
  competitors: "สตาร์บัคส์ <img src=x onerror=alert(1)> และร้านกาแฟหน้าปากซอย",
} as const;

/**
 * Thai, with readings: an offer above the floor, a customer read from the idea and the customers
 * answer (two spans), a problem below the floor (one span in 12 words), and an alternative whose
 * model value is markup, which must show as text.
 */
export const THAI_READ_SPECS: ReadingSpec[] = [
  {
    field: "situation.name",
    value: "บ้านสวนคอฟฟี่",
    quotes: [["idea", "บ้านสวนคอฟฟี่"]],
  },
  {
    field: "business-core.offer",
    value: "ร้านกาแฟคั่วเองที่ขายเมล็ดกาแฟ",
    quotes: [["idea", "ร้านกาแฟคั่วเองที่ขายเมล็ดกาแฟ"]],
  },
  {
    field: "audience.customers",
    value: "พนักงานออฟฟิศ",
    quotes: [
      ["idea", "พนักงานออฟฟิศ"],
      ["customers", "พนักงานออฟฟิศอายุ 25 ถึง 40 ปี"],
    ],
  },
  {
    field: "audience.problem",
    value: "กาแฟสำเร็จรูปรสไม่ดี",
    quotes: [["problem", "กาแฟสำเร็จรูปรสไม่ดี"]],
  },
  {
    field: "competitive-frame.category",
    value: "ร้านกาแฟ",
    quotes: [["industry", "ร้านกาแฟ"]],
  },
  {
    field: "competitive-frame.alternatives",
    value: "<img src=x onerror=alert(1)>",
    quotes: [["competitors", "<img src=x onerror=alert(1)>"]],
  },
  {
    field: "competitive-frame.alternatives",
    value: "ร้านกาแฟหน้าปากซอย",
    quotes: [["competitors", "ร้านกาแฟหน้าปากซอย"]],
  },
];
/** The saved record of the Thai readings, which `business-fixtures.test.ts` holds to `readBusiness`. */
export const THAI_READ_RECORD = readingOf(THAI_READ_INTAKE, THAI_READ_SPECS);
export const THAI_READ_VIEW = view("บ้านสวนคอฟฟี่", THAI_READ_INTAKE, THAI_READ_RECORD);

/**
 * English, with no customers answer, so a reading on the customers stands with no words of the
 * person's beside it. The idea holds 29 words, the problem 10 and the industry 4.
 */
export const ENGLISH_READ_INTAKE = {
  idea: "Canalside Cafe is a small roastery and bakery that sells freshly roasted beans and warm pastries to people who work in the old town and want a quiet seat.",
  industry: "Coffee shop and bakery",
  problem: "She wants a quiet seat, good coffee and no wait.",
  competitors:
    "The chain cafe at the end of the lane, and <b>canned</b> coffee from the corner shop.",
} as const;

export const ENGLISH_READ_SPECS: ReadingSpec[] = [
  { field: "situation.name", value: "Canalside Cafe", quotes: [["idea", "Canalside Cafe"]] },
  {
    field: "business-core.offer",
    value: "A small roastery and bakery",
    quotes: [["idea", "a small roastery and bakery"]],
  },
  {
    field: "audience.customers",
    value: "People who work in the old town",
    quotes: [["idea", "people who work in the old town"]],
  },
  {
    field: "audience.problem",
    value: "A quiet seat",
    quotes: [
      ["idea", "a quiet seat"],
      ["problem", "She wants a quiet seat"],
    ],
  },
  {
    field: "competitive-frame.category",
    value: "Coffee shop",
    quotes: [["industry", "Coffee shop"]],
  },
  {
    field: "competitive-frame.alternatives",
    value: "<b>canned</b> coffee",
    quotes: [["competitors", "<b>canned</b> coffee"]],
  },
  {
    field: "competitive-frame.alternatives",
    value: "The chain cafe at the end of the lane",
    quotes: [["competitors", "The chain cafe at the end of the lane"]],
  },
];
/** The saved record of the English readings, which `business-fixtures.test.ts` holds to `readBusiness`. */
export const ENGLISH_READ_RECORD = readingOf(ENGLISH_READ_INTAKE, ENGLISH_READ_SPECS);
export const ENGLISH_READ_VIEW = view("Canalside Cafe", ENGLISH_READ_INTAKE, ENGLISH_READ_RECORD);

/** The model values of the two fixtures that hold markup, which a story must prove render as text. */
export const MARKUP_READINGS = {
  th: "<img src=x onerror=alert(1)>",
  en: "<b>canned</b> coffee",
} as const;

/** A project saved with no model reading: the person's words stand alone, and the record says why. */
export const aiUnavailableView = (
  locale: "th" | "en",
  reason: BusinessReadReason,
): BusinessView => {
  const intake = locale === "th" ? THAI_READ_INTAKE : ENGLISH_READ_INTAKE;
  return view(
    locale === "th" ? "บ้านสวนคอฟฟี่" : "Canalside Cafe",
    intake,
    ruleBasedReading(INTAKE_ID, reason),
  );
};

// ----- the positioning gate (ORV-285) -----

/** The newest intake of every project below; a choice made on `OLDER_INTAKE_ID` is stale. */
const NEWEST_INTAKE_ID = "intake-newest";
const OLDER_INTAKE_ID = "intake-older";

const choiceOf = (
  intakeId: string,
  kind: "written" | "skipped",
  statement: string | null,
): StoredChoice =>
  kind === "skipped"
    ? {
        id: `choice-${kind}`,
        intakeId,
        kind,
        statement: null,
        draftId: null,
        option: null,
        createdAt: SAVED_AT,
      }
    : {
        id: `choice-${kind}`,
        intakeId,
        kind,
        statement: statement ?? "",
        draftId: null,
        option: null,
        createdAt: SAVED_AT,
      };

/**
 * The project of the board, with the newest choice a person made on the Positioning gate, the draft
 * of the newest intake when one is stored (ORV-292), and the foundation entries a story names
 * (ORV-291).
 */
const thaiWith = (
  choice: StoredChoice | null,
  intakeId = NEWEST_INTAKE_ID,
  draft: StoredDraft | null = null,
  foundation?: StoredEntry[],
  logo?: SavedBusiness["logo"],
  brandDraft?: StoredBrandDraft,
) =>
  view(
    "คาเฟ่ริมคลอง",
    THAI_INTAKE,
    undefined,
    { intakeId, choice, draft },
    foundation,
    logo,
    brandDraft,
  );
const englishWith = (
  choice: StoredChoice | null,
  intakeId = NEWEST_INTAKE_ID,
  draft: StoredDraft | null = null,
  foundation?: StoredEntry[],
  logo?: SavedBusiness["logo"],
  brandDraft?: StoredBrandDraft,
) =>
  view(
    "Canalside Cafe",
    ENGLISH_INTAKE,
    undefined,
    { intakeId, choice, draft },
    foundation,
    logo,
    brandDraft,
  );

/** What a person wrote on the gate, in each language: one sentence of their own. */
export const POSITIONING_STATEMENTS = {
  th: "คาเฟ่ริมคลองเพียงแห่งเดียวที่คั่วเมล็ดกาแฟสดทุกเช้าในร้านให้คนทำงานย่านเมืองเก่า",
  en: "The only cafe on the canal that roasts its beans fresh each morning for the old town's workers.",
} as const;

/** A markup statement, which must show as literal text (spec row 8). */
export const HOSTILE_STATEMENT = "<img src=x onerror=alert(1)>";

/** A statement of 300 Thai characters with no space, the longest the choice keeps. */
export const LONG_STATEMENT = LONG_ANSWER.slice(0, 300);

// ----- drafted options (ORV-292, rows 17 to 19, 21, 23 and 24) -----

/** The model id the fixture drafts say they were made by: the saved id of the record, as the view shows it. */
export const DRAFT_MODEL_ID = "anthropic/claude-sonnet-5.5";
/** The row id of every fixture draft; a `picked` or `edited` choice names it. */
export const DRAFT_ID = "draft-fixture";

type Answers = Partial<Record<BusinessAnswerKey, string>>;

/** A quote of an answer with its first place in it, as the engine's own check finds it. */
const quoteOf = (answers: Answers, answer: BusinessAnswerKey, text: string) => {
  const start = (answers[answer] ?? "").indexOf(text);
  if (start === -1) throw new Error(`fixture quote "${text}" is not in the ${answer} answer`);
  return { answer, start, end: start + text.length, text };
};

/**
 * A draft written by hand for a fixture: no model made it. Three options, each quoting the value
 * and the idea answers, as `positioning-draft-1` requires.
 */
const draftOf = (
  answers: Answers,
  options: ReadonlyArray<{
    statement: string;
    quotes: ReadonlyArray<readonly [BusinessAnswerKey, string]>;
  }>,
): StoredDraft => ({
  id: DRAFT_ID,
  job: "positioning-draft",
  intakeId: NEWEST_INTAKE_ID,
  modelId: DRAFT_MODEL_ID,
  adapter: { id: "positioning-draft", version: "1" },
  promptVersion: "positioning-prompt-1",
  options: options.map((o) => ({
    statement: o.statement,
    quotes: o.quotes.map(([answer, text]) => quoteOf(answers, answer, text)),
  })),
});

export const POSITIONING_DRAFTS = {
  th: draftOf(THAI_INTAKE, [
    {
      statement:
        "ร้านกาแฟริมคลองที่คั่วเมล็ดสดทุกเช้า สำหรับคนทำงานในย่านเมืองเก่าที่อยากได้ที่นั่งเงียบ",
      quotes: [
        ["value", "เมล็ดกาแฟที่คั่วสดทุกเช้าในร้าน"],
        ["idea", "สำหรับคนทำงานในย่านเมืองเก่า"],
        ["problem", "ที่นั่งเงียบ ๆ"],
      ],
    },
    {
      statement: "กาแฟคั่วสดและที่นั่งริมคลองที่เงียบ ให้คนทำงานย่านเมืองเก่าได้พักโดยไม่ต้องรอ",
      quotes: [
        ["value", "ที่นั่งริมคลองที่เงียบ"],
        ["idea", "ร้านกาแฟคั่วเอง"],
        ["problem", "ไม่ต้องรอนาน"],
      ],
    },
    {
      statement: "ไม่ใช่แฟรนไชส์ ไม่ใช่กาแฟกระป๋อง แต่เป็นร้านคั่วเองริมคลองสำหรับคนย่านเมืองเก่า",
      quotes: [
        ["value", "คั่วสดทุกเช้า"],
        ["idea", "ร้านกาแฟคั่วเอง"],
        ["competitors", "ร้านกาแฟแฟรนไชส์หน้าปากซอย"],
      ],
    },
  ]),
  en: draftOf(ENGLISH_INTAKE, [
    {
      statement:
        "A canalside roastery that roasts its beans fresh each morning for the old town's workers.",
      quotes: [
        ["value", "Beans roasted fresh in the shop each morning"],
        ["idea", "for people who work in the old town"],
        ["problem", "a quiet seat"],
      ],
    },
    {
      statement:
        "Fresh coffee and a quiet seat by the canal, with no wait, for people who work in the old town.",
      quotes: [
        ["value", "a quiet seat by the canal"],
        ["idea", "A roastery and bakery"],
        ["problem", "no wait"],
      ],
    },
    {
      statement:
        "Not the chain cafe and not canned coffee: a roastery by the canal for the old town.",
      quotes: [
        ["value", "roasted fresh in the shop"],
        ["idea", "A roastery"],
        ["competitors", "The chain cafe at the end of the lane"],
      ],
    },
  ]),
} as const;

/** Markup in an answer and in a drafted statement: all of it must show as literal text (row 23). */
const HOSTILE_ANSWERS = {
  idea: "A cafe <script>alert(1)</script> for the old town",
  value: "Beans <script>alert(1)</script> roasted fresh",
} as const;
export const HOSTILE_QUOTE = "<script>alert(1)</script>";
const HOSTILE_DRAFT = draftOf(HOSTILE_ANSWERS, [
  {
    statement: HOSTILE_STATEMENT,
    quotes: [
      ["value", HOSTILE_QUOTE],
      ["idea", "A cafe"],
    ],
  },
  {
    statement: "Beans roasted fresh for the old town",
    quotes: [
      ["value", "roasted fresh"],
      ["idea", "for the old town"],
    ],
  },
]);

const choiceOfDraft = (
  kind: "picked" | "edited",
  option: 1 | 2 | 3,
  statement: string,
): StoredChoice => ({
  id: `choice-${kind}`,
  intakeId: NEWEST_INTAKE_ID,
  kind,
  statement,
  draftId: DRAFT_ID,
  option,
  createdAt: SAVED_AT,
});

/** The four projects of spec row 5, then the stale and the markup cases, in each language. */
export const POSITIONING_VIEWS = {
  th: {
    /** Value given, no choice: `proposed`, the gate line, both controls. */
    open: thaiWith(null),
    /** The value answer empty, no choice: `skipped`. */
    valueEmpty: SKIPPED_VIEW,
    skipped: thaiWith(choiceOf(NEWEST_INTAKE_ID, "skipped", null)),
    agreed: thaiWith(choiceOf(NEWEST_INTAKE_ID, "written", POSITIONING_STATEMENTS.th)),
    stale: thaiWith(choiceOf(OLDER_INTAKE_ID, "written", POSITIONING_STATEMENTS.th)),
    hostile: thaiWith(choiceOf(NEWEST_INTAKE_ID, "written", HOSTILE_STATEMENT)),
    long: thaiWith(choiceOf(NEWEST_INTAKE_ID, "written", LONG_STATEMENT)),
    /** A draft of the newest intake stored, no choice: waiting for the person's choice. */
    drafted: thaiWith(null, NEWEST_INTAKE_ID, POSITIONING_DRAFTS.th),
    /** A draft stored and a markup option and quote (row 23). */
    draftedHostile: view("ร้านทดสอบ", HOSTILE_ANSWERS, undefined, {
      intakeId: NEWEST_INTAKE_ID,
      choice: null,
      draft: HOSTILE_DRAFT,
    }),
  },
  en: {
    open: englishWith(null),
    valueEmpty: view("A project that skipped", { idea: "A booking app for barber shops" }),
    skipped: englishWith(choiceOf(NEWEST_INTAKE_ID, "skipped", null)),
    agreed: englishWith(choiceOf(NEWEST_INTAKE_ID, "written", POSITIONING_STATEMENTS.en)),
    stale: englishWith(choiceOf(OLDER_INTAKE_ID, "written", POSITIONING_STATEMENTS.en)),
    hostile: englishWith(choiceOf(NEWEST_INTAKE_ID, "written", HOSTILE_STATEMENT)),
    long: englishWith(choiceOf(NEWEST_INTAKE_ID, "written", LONG_STATEMENT)),
    drafted: englishWith(null, NEWEST_INTAKE_ID, POSITIONING_DRAFTS.en),
    draftedHostile: view("Test shop", HOSTILE_ANSWERS, undefined, {
      intakeId: NEWEST_INTAKE_ID,
      choice: null,
      draft: HOSTILE_DRAFT,
    }),
  },
} as const;

/** What a person decides on the gate, as the screen sends it without the project. */
export type Decision =
  | { kind: "written"; statement: string }
  | { kind: "skipped" }
  | { kind: "picked"; draftId: string; option: number }
  | { kind: "edited"; draftId: string; option: number; statement: string };

/**
 * What a stub action does when a person decides: the view the page would build again after the
 * save, from the same engine function. The stories use it in place of the server. `drafted` says a
 * draft is stored, so a skip keeps its options and a pick or an edit copies from it, as the server
 * does (`positioning-choice-1`); an edit equal to its option is saved as `picked` (W4).
 */
export function positioningAfter(
  locale: "th" | "en",
  choice: Decision,
  drafted = false,
): BusinessView {
  const make = locale === "th" ? thaiWith : englishWith;
  const draft = drafted ? POSITIONING_DRAFTS[locale] : null;
  if (choice.kind === "skipped") {
    return make(choiceOf(NEWEST_INTAKE_ID, "skipped", null), NEWEST_INTAKE_ID, draft);
  }
  if (choice.kind === "written") {
    return make(
      choiceOf(NEWEST_INTAKE_ID, "written", choice.statement.trim()),
      NEWEST_INTAKE_ID,
      draft,
    );
  }
  const option = POSITIONING_DRAFTS[locale].options[choice.option - 1];
  if (option === undefined) throw new Error(`fixture draft has no option ${choice.option}`);
  const n = choice.option as 1 | 2 | 3;
  const saved =
    choice.kind === "picked"
      ? choiceOfDraft("picked", n, option.statement)
      : choiceOfDraft(
          settleEdit(option.statement, choice.statement),
          n,
          settleEdit(option.statement, choice.statement) === "picked"
            ? option.statement
            : choice.statement.trim(),
        );
  return make(saved, NEWEST_INTAKE_ID, POSITIONING_DRAFTS[locale]);
}

/** What a stub draft action does when it drafts: the view of a stored draft and no choice. */
export const draftedAfter = (locale: "th" | "en"): BusinessView =>
  POSITIONING_VIEWS[locale].drafted;

/**
 * A project for the foundation stories (ORV-291): the Positioning gate `open` (Brand personality
 * waits), `skipped`, `agreed` or `stale` (agreed on an older intake), with the foundation entries a
 * story names. The view comes from the engine, so a card shows what the screen gets from a saved
 * project. `brandDraft` adds a stored brand draft (ORV-362), one of `BRAND_DRAFTS`.
 */
export function foundationProject(
  locale: "th" | "en",
  gate: "open" | "skipped" | "agreed" | "stale",
  entries: StoredEntry[] = [],
  logo?: SavedBusiness["logo"],
  brandDraft?: StoredBrandDraft,
): BusinessView {
  const make = locale === "th" ? thaiWith : englishWith;
  const statement = POSITIONING_STATEMENTS[locale];
  return make(
    gate === "open"
      ? null
      : gate === "skipped"
        ? choiceOf(NEWEST_INTAKE_ID, "skipped", null)
        : // `stale`: agreed on an older intake, then a later one was saved (ORV-296, spec row 30).
          choiceOf(gate === "stale" ? OLDER_INTAKE_ID : NEWEST_INTAKE_ID, "written", statement),
    NEWEST_INTAKE_ID,
    null,
    entries,
    logo,
    brandDraft,
  );
}

// ----- the brand draft (ORV-362) -----

/** The row id of the fixture brand drafts; an entry that came from one names it. */
export const BRAND_DRAFT_ID = "9a1c2b3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";

/** A brand draft written by hand for a fixture: no model made it. Three ideas, each with a quote. */
const brandDraftOf = (
  answers: Answers,
  personality: { words: [string, string, string]; never: string },
  ideas: ReadonlyArray<{ statement: string; quote: readonly [BusinessAnswerKey, string] }>,
): StoredBrandDraft => ({
  id: BRAND_DRAFT_ID,
  job: "brand-draft",
  intakeId: NEWEST_INTAKE_ID,
  modelId: DRAFT_MODEL_ID,
  adapter: { id: "brand-draft", version: "1" },
  promptVersion: "brand-prompt-2",
  options: ideas.map((idea) => ({
    statement: idea.statement,
    quotes: [quoteOf(answers, ...idea.quote)],
  })),
  brand: {
    personality: {
      ...personality,
      axes: { playful: 75, expressive: 25, structured: 50, warm: 100, premium: 0 },
    },
    on: { positioning: null, personality: null },
  },
});

/** The fixture brand drafts, one in each language. */
export const BRAND_DRAFTS: Record<"th" | "en", StoredBrandDraft> = {
  th: brandDraftOf(
    THAI_INTAKE,
    { words: ["อบอุ่น", "เรียบง่าย", "ใส่ใจ"], never: "เร่งรีบและวุ่นวาย" },
    [
      { statement: "เช้าที่ได้นั่งพักจริง ๆ ริมคลอง", quote: ["value", "ที่นั่งริมคลองที่เงียบ"] },
      { statement: "กาแฟที่คั่วให้เห็นทุกเช้า", quote: ["value", "คั่วสดทุกเช้า"] },
      { statement: "ร้านประจำที่ไม่ต้องรอนาน", quote: ["problem", "ไม่ต้องรอนาน"] },
    ],
  ),
  en: brandDraftOf(
    ENGLISH_INTAKE,
    { words: ["warm", "plain", "attentive"], never: "rushed and noisy" },
    [
      {
        statement: "A real pause by the canal each morning.",
        quote: ["value", "a quiet seat by the canal"],
      },
      { statement: "Coffee you can watch being roasted.", quote: ["value", "roasted fresh"] },
      { statement: "The regular's place with no wait.", quote: ["problem", "no wait"] },
    ],
  ),
};
