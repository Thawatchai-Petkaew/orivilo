import {
  ANSWER_MAX_CHARS,
  type AxisPoint,
  type AxisValue,
  axisValueOf,
  type BusinessView,
  CORE_IDEA_MAX,
  type EntryRequest,
  PERSONALITY_AXES,
  type PersonalityAxis,
  type StoredEntry,
  storedEntrySchema,
  type TypographyScripts,
} from "@orivilo/intent-engine";
import { fixtures } from "../components/fixtures";
import { foundationProject } from "./business-fixtures";

/**
 * Fixture data for the brand foundation stories (ORV-291 PR 1, Brand personality; PR 2, Brand
 * architecture and Name, ORV-295). Every project is
 * made by hand to show a state: nobody gave these answers and nothing was saved. Each view goes
 * through the engine's `toBusinessView`, so a story shows what the screen gets from a saved project.
 */

const SAVED_AT = "2026-11-19T04:00:00.000Z";

/** The points a fixture personality holds, one per scale in `PERSONALITY_AXES` order. */
export const FIXTURE_POINTS: Record<PersonalityAxis, AxisPoint> = {
  playful: 4,
  expressive: 2,
  structured: 3,
  warm: 5,
  premium: 1,
};

/** What a person wrote in each language: one sentence of their own for each question. */
export const PERSONALITY_ANSWERS = {
  th: {
    person: "เหมือนเพื่อนข้างบ้านที่ชงกาแฟให้เราทุกเช้า พูดน้อยแต่ใส่ใจ",
    never: "ไม่อยากให้ดูหรูจนคนไม่กล้าเดินเข้ามา",
  },
  en: {
    person: "Like the neighbour who brews your coffee every morning, quiet but caring.",
    never: "Never so polished that people hesitate to walk in.",
  },
} as const;

/** Markup in both answers: it must show as literal text (spec row 8). */
export const HOSTILE_ANSWERS = {
  person: "<img src=x onerror=alert(1)>",
  never: "<a href=https://evil.example>click</a>",
} as const;

/** 2,000 Thai characters with no space, the longest an answer keeps (spec row 11). */
export const LONG_PERSONALITY_ANSWER = fixtures.longThai.repeat(40).slice(0, ANSWER_MAX_CHARS);

/** One stored entry, as the table holds it. */
export const givenEntry = (
  answers: { person?: string; never?: string } = {},
  points: Record<PersonalityAxis, AxisPoint> = FIXTURE_POINTS,
): StoredEntry => ({
  id: "entry-given",
  createdAt: SAVED_AT,
  node: "identity-frame",
  kind: "given",
  payload: {
    axes: Object.fromEntries(
      PERSONALITY_AXES.map((axis) => [axis, axisValueOf(points[axis])]),
    ) as Record<PersonalityAxis, AxisValue>,
    ...answers,
  },
});

/** The answer to "Does this brand sit above or below other brands?", as the table holds it (PR 2). */
export const answeredEntry = (subBrands: boolean): StoredEntry => ({
  id: "entry-architecture",
  createdAt: SAVED_AT,
  node: "architecture",
  kind: "answered",
  payload: { subBrands },
});

/** A working name, as the table holds it (PR 2). */
export const nameEntry = (name: string): StoredEntry => ({
  id: "entry-name",
  createdAt: SAVED_AT,
  node: "name",
  kind: "given",
  payload: { name },
});

/** The competitors' main colours, as the table holds them (ORV-298 PR 1). */
export const lineupEntry = (lineup: Array<{ name: string; hex: string }>): StoredEntry => ({
  id: "entry-lineup",
  createdAt: SAVED_AT,
  node: "competitive-frame",
  kind: "lineup",
  payload: { lineup },
});

/** The scripts the brand writes in, as the table holds them (ORV-298 PR 2). */
export const scriptsEntry = (scripts: TypographyScripts): StoredEntry => ({
  id: "entry-typography",
  createdAt: SAVED_AT,
  node: "typography",
  kind: "answered",
  payload: { scripts },
});

/** The answer to "Will your brand need a small square mark on its own?", as the table holds it (ORV-298 PR 3). */
export const logoTypeEntry = (appIcon: boolean): StoredEntry => ({
  id: "entry-logo-type",
  createdAt: SAVED_AT,
  node: "logo-type",
  kind: "answered",
  payload: { appIcon },
});

/** The owner's own colour, as the table holds it: upper-case `#RRGGBB` (ORV-321). */
export const ownColorEntry = (hex: string): StoredEntry => ({
  id: "entry-own-colour",
  createdAt: SAVED_AT,
  node: "color",
  kind: "own",
  payload: { hex: hex.toUpperCase() },
});

/** The working name of the stories: the one of spec row 18. */
export const FIXTURE_NAME = "ORIVILO";

/** Markup as a working name: it must show as literal text (spec row 22). */
export const HOSTILE_NAME = "<img src=x onerror=alert(1)>";

/** 60 Thai characters with no space, the longest a working name keeps (spec row 23). */
export const LONG_WORKING_NAME = fixtures.longThai.slice(0, 60);

/** What a person wrote for the core idea in each language: a sentence of their own, and the one thing to remember. */
export const CORE_IDEA_TEXT = {
  th: {
    statement: "กาแฟสดที่คั่วทุกเช้า เสิร์ฟให้คนเมืองเก่าได้นั่งพักอย่างสงบ",
    remember: "ที่นั่งเงียบ ๆ ริมคลอง กลิ่นกาแฟคั่วใหม่",
  },
  en: {
    statement: "Fresh coffee roasted each morning, served so old town workers can sit quietly.",
    remember: "A quiet seat by the canal and the smell of fresh roast.",
  },
} as const;

/** Markup as a core idea and as the answer: both must show as literal text (spec row 33). */
export const HOSTILE_CORE_IDEA = {
  statement: "<img src=x onerror=alert(1)>",
  remember: "<script>alert(1)</script>",
} as const;

/** 300 Thai characters with no space, the longest a core idea keeps (spec row 34). */
export const LONG_CORE_IDEA = fixtures.longThai.repeat(5).slice(0, CORE_IDEA_MAX);

/** The core idea a person wrote and agreed to, as the table holds it (PR 3). */
export const coreIdeaEntry = (statement: string, remember?: string): StoredEntry => ({
  id: "entry-core-idea",
  createdAt: SAVED_AT,
  node: "core-idea",
  kind: "written",
  payload: remember === undefined ? { statement } : { statement, remember },
});

/** A skipped core idea, as the table holds it (PR 3). */
export const coreIdeaSkippedEntry: StoredEntry = {
  id: "entry-core-idea-skipped",
  createdAt: SAVED_AT,
  node: "core-idea",
  kind: "skipped",
  payload: {},
};

export const skippedEntry: StoredEntry = {
  id: "entry-skipped",
  createdAt: SAVED_AT,
  node: "identity-frame",
  kind: "skipped",
  payload: {},
};

type Locale = "th" | "en";

/** Positioning is not agreed yet: Brand personality waits for it (spec row 5). */
export const waiting = (locale: Locale): BusinessView => foundationProject(locale, "open");
/** Positioning agreed and no entry: the open state with Describe and Skip (spec row 4). */
export const open = (locale: Locale): BusinessView => foundationProject(locale, "agreed");
/** Positioning agreed and a given personality: nothing left to check against (spec row 2). */
export const given = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [givenEntry(PERSONALITY_ANSWERS[locale])]);
/** A given personality while Positioning is not agreed: the unchecked mark line (spec row 6). */
export const givenUnchecked = (locale: Locale): BusinessView =>
  foundationProject(locale, "open", [givenEntry(PERSONALITY_ANSWERS[locale])]);

/** The entry a request makes, as the table would hold it. */
export function entryOf(request: EntryRequest): StoredEntry {
  if (request.node === "architecture") return answeredEntry(request.payload.subBrands);
  // The server stores the trimmed name (`foundation-entry-1`); the stub does the same.
  if (request.node === "name") return nameEntry(request.payload.name.trim());
  if (request.node === "core-idea") {
    // The server stores the trimmed statement and the answer, and no answer when it is blank.
    const remember = request.kind === "written" ? request.payload.remember?.trim() : undefined;
    if (request.kind === "skipped") return coreIdeaSkippedEntry;
    const entry = coreIdeaEntry(
      request.payload.statement.trim(),
      remember === "" ? undefined : remember,
    );
    const ref = request.payload.draft;
    // The stub holds no draft, so it says picked for any named one.
    return ref && entry.kind === "written"
      ? ({
          ...entry,
          payload: { ...entry.payload, draft: { ...ref, as: "picked" } },
        } as StoredEntry)
      : entry;
  }
  if (request.node === "competitive-frame") return lineupEntry(request.payload.lineup);
  if (request.node === "typography") return scriptsEntry(request.payload.scripts);
  if (request.node === "logo-type") return logoTypeEntry(request.payload.appIcon);
  // The server stores the hex in upper case (`own-colour-1`); the stub does the same.
  if (request.node === "color") return ownColorEntry(request.payload.hex);
  if (
    request.node === "verbal-vision" ||
    request.node === "verbal-values" ||
    request.node === "verbal-voice" ||
    request.node === "verbal-messages"
  ) {
    // The server alone writes the basis and the quotes; the stub holds neither.
    const { draft, ...words } = request.payload;
    const on = { positioning: null, personality: null, coreIdea: null, name: null };
    return storedEntrySchema.parse({
      id: `entry-${request.node}`,
      createdAt: SAVED_AT,
      node: request.node,
      kind: "given",
      payload: {
        ...words,
        ...(draft === undefined ? {} : { draft: { ...draft, as: "picked" } }),
        on: { ...on, answers: "00000000" },
      },
    });
  }
  if (request.kind === "skipped") return skippedEntry;
  // The server alone writes `as`, from the stored draft. The stub holds no draft, so it says picked.
  const { draft, ...payload } = request.payload;
  return {
    id: "entry-given",
    createdAt: SAVED_AT,
    node: "identity-frame",
    kind: "given",
    payload: draft ? { ...payload, draft: { ...draft, as: "picked" } } : payload,
  };
}

/**
 * The view the page would build again after the save, from the same engine function: what a stub
 * action returns in place of the server. `gate` and `before` are the project the person saved on:
 * its Positioning gate and the entries it already held. A given entry holds only what the person typed.
 */
export const afterEntryOn =
  (locale: Locale, gate: "open" | "skipped" | "agreed", before: StoredEntry[] = []) =>
  (request: EntryRequest): BusinessView =>
    foundationProject(locale, gate, [...before, entryOf(request)]);

/** The Brand personality stories' stub: Positioning agreed, no other entry. */
export const afterEntry = (locale: Locale, request: EntryRequest): BusinessView =>
  afterEntryOn(locale, "agreed")(request);
