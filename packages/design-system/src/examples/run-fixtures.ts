import {
  type BusinessView,
  INTAKE_VERSION,
  logoFrameOf,
  type RunEvent,
  type RunOutcome,
  type SavedBusiness,
  type StoredChoice,
  type StoredEntry,
  toBusinessView,
} from "@orivilo/intent-engine";
import type { Locale } from "../i18n/locale";
import {
  BRAND_DRAFT_ID,
  BRAND_DRAFTS,
  DRAFT_MODEL_ID,
  POSITIONING_DRAFTS,
  SAVED_AT,
} from "./business-fixtures";
import {
  answeredEntry,
  coreIdeaEntry,
  givenEntry,
  nameEntry,
  PERSONALITY_ANSWERS,
  lineupEntry,
  logoTypeEntry,
  scriptsEntry,
} from "./foundation-fixtures";
import { STAND_IN } from "./expression-fixtures";
import { roundOf } from "./logo-mark-fixtures";

/**
 * Sample data for the run on the board (ORV-374). Nobody gave these answers, no model wrote a draft
 * and no AI drew a picture: every text is typed by hand and every state comes out of the engine's own
 * `toBusinessView`, from the events a run would have stored. No standing is made by hand.
 */

const INTAKES = {
  th: {
    name: "คาเฟ่ริมคลอง",
    answers: {
      idea: "ร้านกาแฟคั่วเองและขนมอบ สำหรับคนทำงานในย่านเมืองเก่า",
      industry: "ร้านกาแฟและเบเกอรี่",
      customers: "พี่ใหม่ ทำงานออกแบบอยู่แถวนี้ แวะมาทุกเช้า",
      problem: "อยากได้ที่นั่งเงียบ ๆ ที่กาแฟอร่อย และไม่ต้องรอนาน",
      competitors: "ร้านกาแฟแฟรนไชส์หน้าปากซอย และกาแฟกระป๋องจากร้านสะดวกซื้อ",
      value: "เมล็ดกาแฟที่คั่วสดทุกเช้าในร้าน และที่นั่งริมคลองที่เงียบ",
    },
    ownIdea: "เช้าริมคลองที่ไม่ต้องรีบ",
    ownStatement: "คาเฟ่ริมคลองเพียงแห่งเดียวที่คั่วเมล็ดกาแฟสดทุกเช้าในร้าน",
  },
  en: {
    name: "Canalside Cafe",
    answers: {
      idea: "A roastery and bakery for people who work in the old town.",
      industry: "Coffee shop and bakery",
      customers: "Mai designs for a living nearby and stops in every morning.",
      problem: "She wants a quiet seat, good coffee and no wait.",
      competitors: "The chain cafe at the end of the lane, and canned coffee from the corner shop.",
      value: "Beans roasted fresh in the shop each morning, and a quiet seat by the canal.",
    },
    ownIdea: "A canal morning with no rush.",
    ownStatement: "The only cafe on the canal that roasts its beans fresh each morning.",
  },
} as const;

const INTAKE_ID = "intake-newest";
const AT = Date.parse(SAVED_AT);
const RUN_STEPS_AGREED = ["positioning", "brand", "logo"];

const started: RunEvent = { kind: "started", steps: RUN_STEPS_AGREED, at: AT };
const stopped: RunEvent = { kind: "stopped", at: AT + 1 };
const claimed = (step: string): RunEvent => ({
  kind: "claimed",
  id: `claim-${step}`,
  step,
  by: "run",
  at: AT,
});
const ended = (
  step: string,
  outcome: RunOutcome = "done",
  retryAt: number | null = null,
): RunEvent => ({ kind: "ended", claimId: `claim-${step}`, outcome, retryAt, at: AT });
const done = (step: string): RunEvent[] => [claimed(step), ended(step)];

/** 14:40 in Bangkok on the day the fixtures were saved. */
export const RETRY_AT = Date.parse("2026-11-18T07:40:00.000Z");

export type RunMoment =
  | "offer"
  | "start"
  | "positioning"
  | "brand"
  | "logo"
  | "done"
  | "stopping"
  | "stopped"
  | "failed"
  | "limit"
  | "budget"
  | "notSetUp"
  | "logoFailed"
  | "part"
  | "chosen"
  | "nameSaved"
  | "logoChanged"
  | "brandAnswered"
  | "stoppedNoValue"
  | "subBrands"
  | "nameLeft"
  | "coreIdeaLeft"
  | "answeredAhead";

type Spec = {
  events: RunEvent[];
  positioning?: boolean;
  brand?: boolean;
  logo?: boolean;
  noValue?: boolean;
  choice?: "own";
  entries?: (locale: Locale) => StoredEntry[];
};

const afterPositioning = [started, ...done("positioning")];
const afterBrand = [...afterPositioning, ...done("brand")];
const finished: Spec = {
  events: [...afterBrand, ...done("logo")],
  positioning: true,
  brand: true,
  logo: true,
};
const brandEndedWith = (outcome: RunOutcome, retryAt: number | null = null): Spec => ({
  events: [...afterPositioning, claimed("brand"), ended("brand", outcome, retryAt)],
  positioning: true,
});

const upToName = (locale: Locale): StoredEntry[] => [
  givenEntry(PERSONALITY_ANSWERS[locale]),
  answeredEntry(false),
];

const MOMENTS: Record<RunMoment, Spec> = {
  offer: { events: [] },
  start: { events: [started] },
  positioning: { events: [started, claimed("positioning")] },
  brand: { events: [...afterPositioning, claimed("brand")], positioning: true },
  logo: { events: [...afterBrand, claimed("logo")], positioning: true, brand: true },
  done: finished,
  stopping: {
    events: [...afterPositioning, claimed("brand"), stopped],
    positioning: true,
  },
  stopped: { events: [...afterPositioning, stopped], positioning: true },
  failed: brandEndedWith("ai-failed"),
  limit: brandEndedWith("ai-rate-limited", RETRY_AT),
  budget: brandEndedWith("ai-spend-cap"),
  notSetUp: brandEndedWith("ai-not-configured"),
  logoFailed: {
    events: [...afterBrand, claimed("logo"), ended("logo", "ai-failed")],
    positioning: true,
    brand: true,
  },
  // With no "value" answer no positioning can be drafted: the rest fills without it.
  part: {
    events: [started, ...done("brand"), ...done("logo")],
    brand: true,
    logo: true,
    noValue: true,
  },
  chosen: { ...finished, choice: "own" },
  // An answer this version cannot work from: the card keeps today's line, with no check.
  subBrands: { ...finished, entries: () => [answeredEntry(true)] },
  nameSaved: { ...finished, entries: (locale) => [nameEntry(INTAKES[locale].name)] },
  logoChanged: { ...finished, entries: (locale) => [coreIdeaEntry(INTAKES[locale].ownIdea)] },
  // The person described the personality while the brand step runs (row 6).
  brandAnswered: {
    events: [...afterPositioning, claimed("brand")],
    positioning: true,
    entries: (locale) => [givenEntry(PERSONALITY_ANSWERS[locale])],
  },
  // Positioning picked and the personality given: the name from the form waits for a yes.
  nameLeft: { ...finished, choice: "own", entries: (locale) => upToName(locale) },
  // The name confirmed as well: the three drafted core ideas wait for a pick.
  coreIdeaLeft: {
    ...finished,
    choice: "own",
    entries: (locale) => [...upToName(locale), nameEntry(INTAKES[locale].name)],
  },
  // The four rule-made questions answered while the steps before them are still drafts.
  answeredAhead: {
    ...finished,
    entries: () => [
      answeredEntry(false),
      logoTypeEntry(false),
      lineupEntry(STAND_IN),
      scriptsEntry("thai-latin"),
    ],
  },
  // Stopped with nothing left to make: only positioning waits, for an answer the form did not get.
  stoppedNoValue: {
    events: [started, ...done("brand"), ...done("logo"), stopped],
    brand: true,
    logo: true,
    noValue: true,
  },
};

export function runFixture(locale: Locale, moment: RunMoment): BusinessView {
  const spec = MOMENTS[moment];
  const intake = INTAKES[locale];
  const { value, ...rest } = intake.answers;
  const answers = spec.noValue ? rest : { ...rest, value };
  const positioningDraft = spec.positioning ? POSITIONING_DRAFTS[locale] : null;
  const brand = BRAND_DRAFTS[locale];
  // The draft rests on the positioning that goes on, as the brand job records it.
  const brandDraft = spec.brand
    ? {
        ...brand,
        brand: {
          ...brand.brand,
          on: { positioning: positioningDraft?.options[0]?.statement ?? null, personality: null },
        },
      }
    : null;
  const choice: StoredChoice | null =
    spec.choice === "own"
      ? {
          id: "choice-picked",
          intakeId: INTAKE_ID,
          kind: "picked",
          statement: POSITIONING_DRAFTS[locale].options[0]?.statement ?? "",
          draftId: POSITIONING_DRAFTS[locale].id,
          option: 1,
          createdAt: SAVED_AT,
        }
      : null;
  const saved: SavedBusiness = {
    project: { id: "fixture", name: intake.name, createdAt: SAVED_AT },
    intake: { version: INTAKE_VERSION, ...answers },
    positioning: { intakeId: INTAKE_ID, choice, draft: positioningDraft },
    brandDraft,
    draftModels: { [BRAND_DRAFT_ID]: DRAFT_MODEL_ID },
    foundation: spec.entries?.(locale) ?? [],
    run: { events: spec.events, now: AT + 1_000 },
  };
  if (!spec.logo) return toBusinessView(saved);
  // The pictures were drawn from the frame of the drafts, before any later answer.
  const frame = logoFrameOf(toBusinessView({ ...saved, foundation: [] }));
  if (frame.status !== "ready") throw new Error(`runFixture: ${moment} has no ready logo frame`);
  return toBusinessView({ ...saved, logo: { newest: roundOf(frame), picked: null } });
}
