import {
  type BusinessView,
  coreIdeaNow,
  INTAKE_VERSION,
  logoFrameOf,
  newestByNode,
  personalityNow,
  type RunEvent,
  type RunOutcome,
  type SavedBusiness,
  type StoredChoice,
  type StoredColorDraft,
  type StoredEntry,
  storedEntrySchema,
  type StoredLogoRound,
  type StoredVerbalDraft,
  toBusinessView,
  verbalBasisNow,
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
  CORE_IDEA_TEXT,
  coreIdeaEntry,
  givenEntry,
  nameEntry,
  PERSONALITY_ANSWERS,
  lineupEntry,
  logoTypeEntry,
  scriptsEntry,
  ownColorEntry,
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

/** The offers of the fixtures' colour draft, typed by hand: no model made them. */
const OFFERS = {
  th: [
    ["#8A4B2A", "น้ำตาลเมล็ดคั่ว", "สีของเมล็ดที่คั่วในร้านทุกเช้า", "คั่วสดทุกเช้า"],
    ["#1F5C4F", "เขียวริมคลอง", "สีของน้ำในคลองข้างที่นั่ง", "ริมคลอง"],
  ],
  en: [
    ["#8A4B2A", "Roast brown", "The colour of beans roasted in the shop.", "roasted fresh"],
    ["#1F5C4F", "Canal green", "The colour of the water by the seats.", "by the canal"],
  ],
} as const;

/** The colour draft made on what `on` says, each offer quoting the "value" answer. */
function colorDraftOf(locale: Locale, on: StoredColorDraft["brand"]["on"]): StoredColorDraft {
  const { value } = INTAKES[locale].answers;
  return {
    id: "1f2e3d4c-5b6a-4978-8695-a4b3c2d1e0f9",
    job: "color-draft",
    intakeId: INTAKE_ID,
    modelId: DRAFT_MODEL_ID,
    adapter: { id: "color-draft", version: "1" },
    promptVersion: "color-prompt-4",
    options: OFFERS[locale].map(([hex, name, reason, text]) => {
      const start = value.indexOf(text);
      return {
        hex,
        name,
        reason,
        quote: { answer: "value" as const, start, end: start + text.length, text },
      };
    }),
    brand: { on },
  };
}
/**
 * The words the run drafts after the brand step, typed by hand: one part, the other three lack.
 */
function verbalDraftOf(locale: Locale, on: StoredVerbalDraft["brand"]["on"]): StoredVerbalDraft {
  return {
    id: "2a3b4c5d-6e7f-4809-9a1b-2c3d4e5f6071",
    job: "verbal-draft",
    intakeId: INTAKE_ID,
    modelId: DRAFT_MODEL_ID,
    adapter: { id: "verbal-draft", version: "1" },
    promptVersion: "verbal-prompt-2",
    options: [{ part: "vision", vision: INTAKES[locale].ownIdea }],
    brand: { on },
  };
}
const AT = Date.parse(SAVED_AT);
const RUN_STEPS_AGREED = ["positioning", "brand", "verbal", "color", "logo"];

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
/** A press of the person's own, after every pick of the fixtures. */
const askedFor = (step: string): RunEvent => ({
  kind: "claimed",
  id: `asked-${step}`,
  step,
  by: "person",
  at: AT + 10,
});

const askedEnded = (step: string): RunEvent => ({
  kind: "ended",
  claimId: `asked-${step}`,
  outcome: "ai-failed",
  retryAt: null,
  at: AT + 20,
});

/** 14:40 in Bangkok on the day the fixtures were saved. */
export const RETRY_AT = Date.parse("2026-11-18T07:40:00.000Z");

export type RunMoment =
  | "offer"
  | "start"
  | "positioning"
  | "brand"
  | "words"
  | "colorMakingRuled"
  | "colorFailed"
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
  | "repicked"
  | "repickedDrafting"
  | "repickedDrafted"
  | "againDrafting"
  | "againDrafted"
  | "againFailed"
  | "ownWords"
  | "oldAnswers"
  | "logoHeld"
  | "asked"
  | "redrawing"
  | "redrawFailed"
  | "failedGiven"
  | "budgetGiven"
  | "coreIdeaStale"
  | "stoppedAsked"
  | "redraftFailed"
  | "pickedNoRun"
  | "failedThenPicked"
  | "answeredAfterFailure"
  | "retriedRunOn"
  | "goOnRetried"
  | "staleRedrawFailed";

type Spec = {
  events: RunEvent[];
  positioning?: boolean;
  brand?: boolean;
  logo?: boolean;
  noValue?: boolean;
  /** The brand step was drafted on the personality the person had given, not on its own. */
  onGiven?: boolean;
  /** The brand draft rests on the positioning picked now, not on the first option. */
  draftedNow?: boolean;
  choice?: "own" | "another";
  entries?: (locale: Locale) => StoredEntry[];
  /** The positioning is a second set, and the choice names the first one (ORV-381). */
  secondSet?: boolean;
  /** The positioning was given on answers that are not the newest. */
  oldAnswers?: boolean;
  /** The person picked a logo: from the run's own round, or from one drawn on what is agreed now. */
  picked?: "drafts" | "agreed";
};

/** 2099: a limit whose time has not passed. */
const FAR_AHEAD = Date.parse("2099-01-01T07:40:00.000Z");

const afterPositioning = [started, ...done("positioning")];
const afterBrand = [...afterPositioning, ...done("brand"), ...done("verbal"), ...done("color")];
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

/** The drafted vision the person agreed to, on what held while the first option was picked. */
const agreedWords = (locale: Locale, draft: string, on: StoredVerbalDraft["brand"]["on"]) =>
  storedEntrySchema.parse({
    id: "entry-verbal-vision",
    createdAt: SAVED_AT,
    node: "verbal-vision",
    kind: "given",
    payload: { vision: INTAKES[locale].ownIdea, on, draft: { id: draft, as: "picked" } },
  });

/**
 * Every step the person can settle, settled while the first positioning option was picked: the
 * personality and the core idea say what they were written on, as the service records it.
 */
const agreedAll = (locale: Locale): StoredEntry[] => {
  const positioning = POSITIONING_DRAFTS[locale].options[0]?.statement ?? "";
  const given = givenEntry(PERSONALITY_ANSWERS[locale]);
  if (given.node !== "identity-frame" || given.kind !== "given")
    throw new Error("runFixture: no given personality");
  const written = coreIdeaEntry(INTAKES[locale].ownIdea, CORE_IDEA_TEXT[locale].remember);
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
    scriptsEntry("thai-latin"),
  ];
};

const MOMENTS: Record<RunMoment, Spec> = {
  offer: { events: [] },
  start: { events: [started] },
  positioning: { events: [started, claimed("positioning")] },
  brand: { events: [...afterPositioning, claimed("brand")], positioning: true },
  words: {
    events: [...afterPositioning, ...done("brand"), claimed("verbal")],
    positioning: true,
    brand: true,
  },
  // Competitors' colours, a personality and a core idea given before the run reaches colour: the
  // rules' colour stands while AI's is made (ORV-363 row 8).
  colorMakingRuled: {
    events: [...afterPositioning, ...done("brand"), ...done("verbal"), claimed("color")],
    positioning: true,
    brand: true,
    choice: "own",
    entries: agreedAll,
  },
  colorFailed: {
    events: [
      ...afterPositioning,
      ...done("brand"),
      ...done("verbal"),
      claimed("color"),
      ended("color", "ai-failed"),
    ],
    positioning: true,
    brand: true,
  },
  logo: { events: [...afterBrand, claimed("logo")], positioning: true, brand: true },
  done: finished,
  stopping: {
    events: [...afterPositioning, claimed("brand"), stopped],
    positioning: true,
  },
  stopped: { events: [...afterPositioning, stopped], positioning: true },
  failed: brandEndedWith("ai-failed"),
  limit: brandEndedWith("ai-rate-limited", RETRY_AT),
  // A budget used up in a month that has not ended: the end of it is worked out from this time.
  budget: {
    events: [
      ...afterPositioning,
      claimed("brand"),
      { ...ended("brand", "ai-spend-cap"), at: FAR_AHEAD },
    ],
    positioning: true,
  },
  notSetUp: brandEndedWith("ai-not-configured"),
  logoFailed: {
    events: [...afterBrand, claimed("logo"), ended("logo", "ai-failed")],
    positioning: true,
    brand: true,
  },
  // With no "value" answer no positioning can be drafted: the rest fills without it.
  part: {
    events: [started, ...done("brand"), ...done("verbal"), ...done("color"), ...done("logo")],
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
  // The same person before and after that step: stopped ahead of it, and once its draft has landed.
  stoppedAnswered: {
    events: [...afterPositioning, stopped],
    positioning: true,
    entries: (locale) => [givenEntry(PERSONALITY_ANSWERS[locale])],
  },
  logoAnswered: {
    events: [...afterBrand, claimed("logo")],
    positioning: true,
    brand: true,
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
  // The same person after another positioning was picked: the drafted ideas are out of date.
  coreIdeaStale: {
    ...finished,
    choice: "another",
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
    events: [...afterBrand, claimed("logo")],
    positioning: true,
    brand: true,
    choice: "own",
  },
  limitAhead: brandEndedWith("ai-rate-limited", FAR_AHEAD),
  // Every step settled, with a picture picked that was drawn on what is agreed.
  settled: { ...finished, choice: "own", entries: agreedAll, picked: "agreed" },
  // The ordinary path: every step settled, then a picture of the run's own round picked.
  logoStale: { ...finished, choice: "own", entries: agreedAll, picked: "drafts" },
  // Every step settled, then another positioning picked.
  repicked: { ...finished, choice: "another", entries: agreedAll, picked: "drafts" },
  // Both answers out of date, and the person asked for the core idea again: it is being made.
  repickedDrafting: {
    ...finished,
    events: [...finished.events, askedFor("brand")],
    choice: "another",
    entries: agreedAll,
  },
  // The same, once the new draft has landed: it rests on the positioning picked now.
  repickedDrafted: {
    ...finished,
    choice: "another",
    entries: agreedAll,
    onGiven: true,
    draftedNow: true,
  },
  // ORV-381: a new set over the agreed positioning, while it is made, once it is there and refused.
  againDrafting: {
    ...finished,
    choice: "own",
    events: [...finished.events, askedFor("positioning")],
  },
  againDrafted: { ...finished, choice: "own", secondSet: true },
  againFailed: {
    ...finished,
    choice: "own",
    events: [...finished.events, askedFor("positioning"), askedEnded("positioning")],
  },
  // The person wrote the positioning, and AI has drafted none.
  ownWords: { ...finished, positioning: false, choice: "own" },
  // The answers of the form changed after everything was settled: no set for them yet.
  oldAnswers: {
    ...finished,
    positioning: false,
    choice: "own",
    oldAnswers: true,
    entries: agreedAll,
    picked: "agreed",
  },
  // The logo failed, and the drafted core idea it rests on is out of date since.
  logoHeld: {
    events: [...afterBrand, claimed("logo"), ended("logo", "ai-failed")],
    positioning: true,
    brand: true,
    choice: "another",
    entries: () => [answeredEntry(false)],
  },
  // The run has ended, and a step the person asked for is being made.
  asked: { ...finished, events: [...finished.events, askedFor("logo")] },
  // Four more drafts asked for over a picked logo: under way, and a round that gave nothing.
  redrawing: {
    ...finished,
    events: [...finished.events, askedFor("logo")],
    choice: "own",
    entries: agreedAll,
    picked: "agreed",
  },
  redrawFailed: {
    ...finished,
    events: [
      ...finished.events,
      askedFor("logo"),
      { kind: "ended", claimId: "asked-logo", outcome: "ai-failed", retryAt: null, at: AT + 20 },
    ],
    choice: "own",
    entries: agreedAll,
    picked: "agreed",
  },
  // The brand step failed on a board where the person had given the personality.
  failedGiven: {
    ...brandEndedWith("ai-failed"),
    entries: (locale) => [givenEntry(PERSONALITY_ANSWERS[locale])],
  },
  budgetGiven: {
    events: [
      ...afterPositioning,
      claimed("brand"),
      { ...ended("brand", "ai-spend-cap"), at: FAR_AHEAD },
    ],
    positioning: true,
    entries: (locale) => [givenEntry(PERSONALITY_ANSWERS[locale])],
  },
  // The run is stopped, and a step the person then asked for is being made.
  stoppedAsked: {
    events: [...afterPositioning, stopped, askedFor("brand")],
    positioning: true,
  },
  // Another positioning picked, then the core idea asked for again: that try gave nothing.
  redraftFailed: {
    ...finished,
    events: [...finished.events, askedFor("brand"), askedEnded("brand")],
    choice: "another",
    entries: agreedAll,
    picked: "drafts",
  },
  // A board that never had a run: a round over its picked logo gave nothing.
  pickedNoRun: {
    events: [askedFor("logo"), askedEnded("logo")],
    positioning: true,
    brand: true,
    logo: true,
    choice: "own",
    entries: agreedAll,
    picked: "agreed",
  },
  // A round gave nothing, then a picture was picked, which a later answer put out of date.
  failedThenPicked: {
    ...finished,
    events: [
      ...finished.events,
      { kind: "claimed", id: "early-logo", step: "logo", by: "person", at: AT - 1 },
      { kind: "ended", claimId: "early-logo", outcome: "ai-failed", retryAt: null, at: AT - 1 },
    ],
    choice: "own",
    entries: agreedAll,
    picked: "drafts",
  },
  // The brand step failed, the person then answered both, the run made the colour and drew, and
  // another positioning was picked.
  answeredAfterFailure: {
    events: [
      ...afterPositioning,
      claimed("brand"),
      ended("brand", "ai-failed"),
      ...done("verbal"),
      ...done("color"),
      ...done("logo"),
    ],
    positioning: true,
    logo: true,
    choice: "another",
    entries: agreedAll,
    picked: "agreed",
  },
  // The brand step failed and the person tries it again: the run draws once it lands.
  retriedRunOn: {
    events: [...afterPositioning, claimed("brand"), ended("brand", "ai-failed"), askedFor("brand")],
    positioning: true,
  },
  // The same on a stopped run, after "go on".
  goOnRetried: {
    events: [
      ...afterPositioning,
      claimed("brand"),
      ended("brand", "ai-failed"),
      stopped,
      askedFor("brand"),
      { ...started, at: AT + 11 },
    ],
    positioning: true,
  },
  // A picked logo that is out of date, and the new round over it gave nothing.
  staleRedrawFailed: {
    ...finished,
    events: [...finished.events, askedFor("logo"), askedEnded("logo")],
    choice: "own",
    entries: agreedAll,
    picked: "drafts",
  },
  // Stopped with nothing left to make: only positioning waits, for an answer the form did not get.
  stoppedNoValue: {
    events: [
      started,
      ...done("brand"),
      ...done("verbal"),
      ...done("color"),
      ...done("logo"),
      stopped,
    ],
    brand: true,
    logo: true,
    noValue: true,
  },
};

/**
 * What the person did about the colour: took offer 2, typed their own, or took offer 2 on a
 * positioning that no longer goes on, which leaves it out of date.
 */
export type ColourChoice = "picked" | "own" | "stale";

export const OWN_COLOUR = "#E53935";

function colourEntryOf(choice: ColourChoice, draft: StoredColorDraft): StoredEntry {
  if (choice === "own") return ownColorEntry(OWN_COLOUR);
  const offer = draft.options[1];
  if (offer === undefined) throw new Error("the colour draft has no second offer");
  const on =
    choice === "stale" ? { ...draft.brand.on, positioning: "An earlier one." } : draft.brand.on;
  return {
    id: "entry-picked-colour",
    createdAt: SAVED_AT,
    node: "color",
    kind: "own",
    payload: {
      hex: offer.hex,
      name: offer.name,
      draft: { id: draft.id, option: 2, as: "picked" },
      on,
    },
  };
}

export function runFixture(
  locale: Locale,
  moment: RunMoment,
  choiceOfColour?: ColourChoice,
): BusinessView {
  const spec = MOMENTS[moment];
  const intake = INTAKES[locale];
  const { value, ...rest } = intake.answers;
  const answers = spec.noValue ? rest : { ...rest, value };
  const firstSet = POSITIONING_DRAFTS[locale];
  const positioningDraft = !spec.positioning
    ? null
    : spec.secondSet
      ? { ...firstSet, id: "draft-second", options: [...firstSet.options].reverse() }
      : firstSet;
  const brand = BRAND_DRAFTS[locale];
  // The draft rests on the positioning that goes on, as the brand job records it.
  const given = spec.onGiven ? givenEntry(PERSONALITY_ANSWERS[locale]) : null;
  const personality =
    given?.node === "identity-frame" && given.kind === "given" ? given.payload : null;
  const option = spec.choice === "another" ? 2 : 1;
  const brandDraft = spec.brand
    ? {
        ...brand,
        brand: {
          ...brand.brand,
          on: {
            positioning:
              positioningDraft?.options[spec.draftedNow ? option - 1 : 0]?.statement ?? null,
            personality,
          },
        },
      }
    : null;
  const choice: StoredChoice | null =
    spec.choice === undefined
      ? null
      : {
          id: "choice-picked",
          intakeId: spec.oldAnswers ? "older-answers" : INTAKE_ID,
          statement: POSITIONING_DRAFTS[locale].options[option - 1]?.statement ?? "",
          createdAt: SAVED_AT,
          ...(spec.positioning
            ? { kind: "picked", draftId: POSITIONING_DRAFTS[locale].id, option }
            : { kind: "written", draftId: null, option: null }),
        };
  // The colour step ran after the brand step and before the logo, on the values of that moment.
  // The boards with every answer settled hold the competitors' colours, so theirs is the rules'
  // colour, with no offer waiting for a pick.
  const hasColor =
    spec.brand === true &&
    spec.entries !== agreedAll &&
    spec.events.some(
      (e) =>
        (e.kind === "claimed" && e.step === "logo") ||
        (e.kind === "ended" && e.claimId === "claim-color" && e.outcome === "done"),
    );
  const onColor = () => {
    const newest = newestByNode([]);
    const personalityThen = personality ?? personalityNow(newest, brandDraft);
    return {
      positioning: brandDraft?.brand.on.positioning ?? null,
      personality: personalityThen,
      coreIdea: coreIdeaNow(newest, brandDraft),
    };
  };
  const colorDraft = hasColor ? colorDraftOf(locale, onColor()) : null;
  // The words stand once their step has ended; before that they are being drafted.
  const verbalDraft = spec.events.some((e) => e.kind === "ended" && e.claimId === "claim-verbal")
    ? verbalDraftOf(
        locale,
        verbalBasisNow(
          answers,
          intake.name,
          brandDraft?.brand.on.positioning ?? null,
          newestByNode([]),
          brandDraft,
        ),
      )
    : null;
  const saved: SavedBusiness = {
    project: { id: "fixture", name: intake.name, createdAt: SAVED_AT },
    intake: { version: INTAKE_VERSION, ...answers },
    positioning: { intakeId: INTAKE_ID, choice, draft: positioningDraft },
    brandDraft,
    colorDraft,
    verbalDraft,
    draftModels: { [BRAND_DRAFT_ID]: DRAFT_MODEL_ID },
    // Answered when the business was saved: after the run's own claims, before a later press.
    foundation: [
      ...(spec.entries?.(locale).map((entry) => ({ ...entry, createdAt: SAVED_AT })) ?? []),
      ...(choiceOfColour === undefined
        ? []
        : [colourEntryOf(choiceOfColour, colorDraftOf(locale, onColor()))]),
      // Where every step is settled, the drafted words are too.
      ...(spec.entries === agreedAll && verbalDraft !== null
        ? [
            agreedWords(
              locale,
              verbalDraft.id,
              verbalBasisNow(
                answers,
                intake.name,
                POSITIONING_DRAFTS[locale].options[0]?.statement ?? null,
                newestByNode(agreedAll(locale)),
                brandDraft,
              ),
            ),
          ]
        : []),
    ],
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
              intakeId: INTAKE_ID,
              kind: "picked",
              statement: POSITIONING_DRAFTS[locale].options[0]?.statement ?? "",
              draftId: POSITIONING_DRAFTS[locale].id,
              option: 1,
            },
          },
        }
      : { ...saved, foundation: [] },
  );
  const picked = spec.picked === undefined ? null : pickOf(newest, 1);
  return toBusinessView({ ...saved, logo: { newest, picked } });
}
