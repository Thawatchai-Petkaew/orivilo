import {
  type BusinessView,
  colourBasisNow,
  INTAKE_VERSION,
  logoFrameOf,
  newestByNode,
  type RunEvent,
  type RunOutcome,
  type SavedBusiness,
  type StoredChoice,
  type StoredColorDraft,
  type StoredEntry,
  type StoredLogoRound,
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
  ownColorEntry,
  scriptsEntry,
} from "./foundation-fixtures";
import { STAND_IN } from "./expression-fixtures";
import { pickOf, roundOf } from "./logo-mark-fixtures";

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
/** Two colour offers, typed by hand: the colour step's stored draft (ORV-363). No AI proposed them. */
const COLOR_OFFERS = {
  th: [
    { hex: "#2F6B4F", name: "เขียวใบชา", reason: "เข้ากับร้านกาแฟคั่วเองที่สงบและใส่ใจ" },
    { hex: "#2E3A87", name: "น้ำเงินริมคลอง", reason: "ให้ความรู้สึกนิ่งของน้ำในคลองยามเช้า" },
  ],
  en: [
    { hex: "#2F6B4F", name: "Tea leaf", reason: "It suits a quiet roastery that takes care." },
    { hex: "#2E3A87", name: "Canal blue", reason: "It holds the still water of the morning." },
  ],
} as const;
const AT = Date.parse(SAVED_AT);
const RUN_STEPS_AGREED = ["positioning", "brand", "color", "logo"];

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
  | "color"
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
  | "stoppedAnswered"
  | "logoAnswered"
  | "stoppedNoValue"
  | "subBrands"
  | "nameLeft"
  | "coreIdeaLeft"
  | "answeredAhead"
  | "offerAgreed"
  | "agreedBrand"
  | "agreedLogo"
  | "limitAhead"
  | "settled"
  | "logoStale"
  | "repicked";

type Spec = {
  events: RunEvent[];
  positioning?: boolean;
  brand?: boolean;
  /** AI's colour offers are stored, drafted on what the brand draft was. */
  color?: boolean;
  logo?: boolean;
  noValue?: boolean;
  /** The brand step was drafted on the personality the person had given, not on its own. */
  onGiven?: boolean;
  choice?: "own" | "another";
  entries?: (locale: Locale) => StoredEntry[];
  /** The person picked a logo: from the run's own round, or from one drawn on what is agreed now. */
  picked?: "drafts" | "agreed";
};

/** 2099: a limit whose time has not passed. */
const FAR_AHEAD = Date.parse("2099-01-01T07:40:00.000Z");

const afterPositioning = [started, ...done("positioning")];
const afterBrand = [...afterPositioning, ...done("brand")];
const afterColor = [...afterBrand, ...done("color")];
const finished: Spec = {
  events: [...afterColor, ...done("logo")],
  positioning: true,
  brand: true,
  color: true,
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

/**
 * Every step the person can settle, settled while the first positioning option was picked: the
 * personality and the core idea say what they were written on, as the service records it.
 */
const agreedAll = (locale: Locale): StoredEntry[] => {
  const positioning = POSITIONING_DRAFTS[locale].options[0]?.statement ?? "";
  const given = givenEntry(PERSONALITY_ANSWERS[locale]);
  if (given.node !== "identity-frame" || given.kind !== "given")
    throw new Error("runFixture: no given personality");
  const written = coreIdeaEntry(INTAKES[locale].ownIdea);
  if (written.node !== "core-idea" || written.kind !== "written")
    throw new Error("runFixture: no written core idea");
  return [
    { ...given, payload: { ...given.payload, on: { positioning } } },
    answeredEntry(false),
    nameEntry(INTAKES[locale].name),
    {
      ...written,
      payload: { ...written.payload, on: { positioning, personality: given.payload } },
    },
    logoTypeEntry(false),
    lineupEntry(STAND_IN),
    // The person settles the colour with the first offer's value (ORV-363).
    ownColorEntry(COLOR_OFFERS[locale][0].hex),
    scriptsEntry("thai-latin"),
  ];
};

const MOMENTS: Record<RunMoment, Spec> = {
  offer: { events: [] },
  start: { events: [started] },
  positioning: { events: [started, claimed("positioning")] },
  brand: { events: [...afterPositioning, claimed("brand")], positioning: true },
  color: { events: [...afterBrand, claimed("color")], positioning: true, brand: true },
  logo: {
    events: [...afterColor, claimed("logo")],
    positioning: true,
    brand: true,
    color: true,
  },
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
    events: [...afterColor, claimed("logo"), ended("logo", "ai-failed")],
    positioning: true,
    brand: true,
    color: true,
  },
  // With no "value" answer no positioning can be drafted: the rest fills without it.
  part: {
    events: [started, ...done("brand"), ...done("color"), ...done("logo")],
    brand: true,
    color: true,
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
  // The same person before and after that step: stopped ahead of it, and once its draft has landed.
  stoppedAnswered: {
    events: [...afterPositioning, stopped],
    positioning: true,
    entries: (locale) => [givenEntry(PERSONALITY_ANSWERS[locale])],
  },
  logoAnswered: {
    events: [...afterColor, claimed("logo")],
    positioning: true,
    brand: true,
    color: true,
    onGiven: true,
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
  // An older board whose positioning the person agreed to, and the run on it.
  offerAgreed: { events: [], positioning: true, choice: "own" },
  agreedBrand: {
    events: [...afterPositioning, claimed("brand")],
    positioning: true,
    choice: "own",
  },
  agreedLogo: {
    events: [...afterColor, claimed("logo")],
    positioning: true,
    brand: true,
    color: true,
    choice: "own",
  },
  limitAhead: brandEndedWith("ai-rate-limited", FAR_AHEAD),
  // Every step settled, with a picture picked that was drawn on what is agreed.
  settled: { ...finished, choice: "own", entries: agreedAll, picked: "agreed" },
  // The ordinary path: every step settled, then a picture of the run's own round picked.
  logoStale: { ...finished, choice: "own", entries: agreedAll, picked: "drafts" },
  // Every step settled, then another positioning picked.
  repicked: { ...finished, choice: "another", entries: agreedAll, picked: "drafts" },
  // Stopped with nothing left to make: only positioning waits, for an answer the form did not get.
  stoppedNoValue: {
    events: [started, ...done("brand"), ...done("color"), ...done("logo"), stopped],
    brand: true,
    color: true,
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
  const given = spec.onGiven ? givenEntry(PERSONALITY_ANSWERS[locale]) : null;
  const personality =
    given?.node === "identity-frame" && given.kind === "given" ? given.payload : null;
  const brandDraft = spec.brand
    ? {
        ...brand,
        brand: {
          ...brand.brand,
          on: { positioning: positioningDraft?.options[0]?.statement ?? null, personality },
        },
      }
    : null;
  const option = spec.choice === "another" ? 2 : 1;
  const choice: StoredChoice | null =
    spec.choice === undefined
      ? null
      : {
          id: "choice-picked",
          intakeId: INTAKE_ID,
          kind: "picked",
          statement: POSITIONING_DRAFTS[locale].options[option - 1]?.statement ?? "",
          draftId: POSITIONING_DRAFTS[locale].id,
          option,
          createdAt: SAVED_AT,
        };
  // The offers rest on what stood when the run drafted them; `agreed`, on the settled answers.
  const colorOn = colourBasisNow(
    positioningDraft?.options[0]?.statement ?? null,
    newestByNode(
      spec.picked === "agreed" ? (spec.entries?.(locale) ?? []) : given === null ? [] : [given],
    ),
    brandDraft,
  );
  const quoted = intake.answers.idea.slice(0, 1);
  const colorDraft: StoredColorDraft | null = spec.color
    ? {
        id: "color-draft",
        job: "color-draft",
        intakeId: INTAKE_ID,
        modelId: DRAFT_MODEL_ID,
        adapter: { id: "color-draft", version: "1" },
        promptVersion: "color-prompt-1",
        options: COLOR_OFFERS[locale].map((offer) => ({
          ...offer,
          quote: { answer: "idea", start: 0, end: quoted.length, text: quoted },
        })),
        brand: { on: colorOn },
      }
    : null;
  const saved: SavedBusiness = {
    project: { id: "fixture", name: intake.name, createdAt: SAVED_AT },
    intake: { version: INTAKE_VERSION, ...answers },
    positioning: { intakeId: INTAKE_ID, choice, draft: positioningDraft },
    brandDraft,
    colorDraft,
    draftModels: { [BRAND_DRAFT_ID]: DRAFT_MODEL_ID },
    foundation: spec.entries?.(locale) ?? [],
    run: { events: spec.events, now: AT + 1_000 },
  };
  if (!spec.logo) return toBusinessView(saved);
  // The pictures were drawn from the frame of the drafts, before any later answer.
  const roundFrom = (from: SavedBusiness): StoredLogoRound => {
    const frame = logoFrameOf(toBusinessView(from));
    if (frame.status !== "ready") throw new Error(`runFixture: ${moment} has no ready logo frame`);
    return roundOf(frame);
  };
  // `agreed`: drawn once the first option and every answer stood, before any later change.
  const newest = roundFrom(
    spec.picked === "agreed"
      ? {
          ...saved,
          positioning: {
            intakeId: INTAKE_ID,
            draft: positioningDraft,
            choice: choice && {
              ...choice,
              statement: POSITIONING_DRAFTS[locale].options[0]?.statement ?? "",
              option: 1,
            },
          },
        }
      : { ...saved, foundation: [] },
  );
  const picked = spec.picked === undefined ? null : pickOf(newest, 1);
  return toBusinessView({ ...saved, logo: { newest, picked } });
}
