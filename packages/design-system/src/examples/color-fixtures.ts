import {
  type BusinessView,
  colourBasisNow,
  newestByNode,
  type RunEvent,
  type SavedBusiness,
  type StoredColorDraft,
  type StoredEntry,
  toBusinessView,
} from "@orivilo/intent-engine";
import type { Locale } from "../i18n/locale";
import { BRAND_DRAFTS, foundationProject, SAVED_AT } from "./business-fixtures";
import {
  givenEntry,
  lineupEntry,
  ownColorEntry,
  PERSONALITY_ANSWERS,
  skippedEntry,
} from "./foundation-fixtures";
import { STAND_IN } from "./expression-fixtures";

/**
 * One view for each state of the Colour step (ORV-363 design section 4, ORV-389). Nobody gave these
 * answers and no AI proposed a colour: the offers, their names and reasons are typed by hand. Every
 * state comes out of the engine's own `toBusinessView`.
 */

export type ColourState =
  | "offers"
  | "twoOffers"
  | "picked"
  | "given"
  | "givenRed"
  | "rules"
  | "rulesFailed"
  | "outOfDate"
  | "round"
  | "none"
  | "rivalsOnly"
  | "failed"
  | "failedOverOffers"
  | "waiting"
  | "skipped"
  | "making"
  | "makingAgain"
  | "compared";

const WORDS = {
  th: {
    offers: [
      ["#2F6B4F", "เขียวใบชาแก่", "สีของใบชาที่โตเต็มที่บนไร่ ก่อนถึงวันเก็บ"],
      ["#2E3A87", "ม่วงครามหมอกเช้า", "สีที่สงบและลึก เข้ากับเช้าบนดอย"],
      ["#A65A3A", "น้ำตาลดินคั่ว", "สีของดินบนดอยที่ไร่ชาตั้งอยู่"],
    ],
    next: ["#1F6F78", "เขียวน้ำค้าง", "สีที่นิ่งและใส เข้ากับความเรียบง่าย"],
  },
  en: {
    offers: [
      [
        "#2F6B4F",
        "Old leaf green",
        "The green of a full grown tea leaf, just before it is picked.",
      ],
      ["#2E3A87", "Morning mist blue", "A calm, deep colour that goes with mornings on the hill."],
      ["#A65A3A", "Roasted clay", "The colour of the hill soil under the tea."],
    ],
    next: ["#1F6F78", "Dew green", "A still, clear colour that goes with plain living."],
  },
} as const;

const DRAFT_ID = "color-draft";
const AT = Date.parse(SAVED_AT);

export function colourFixture(locale: Locale, state: ColourState): BusinessView {
  const given = givenEntry(PERSONALITY_ANSWERS[locale]);
  const skipped = state === "skipped";
  const waiting = state === "waiting";
  const personality: StoredEntry[] = waiting ? [] : [skipped ? skippedEntry : given];
  const lineup: StoredEntry[] = ["rules", "rulesFailed", "rivalsOnly", "compared"].includes(state)
    ? [lineupEntry(state === "compared" ? STAND_IN.slice(0, 2) : STAND_IN)]
    : [];
  // What the view of this brand gives a screen before any colour, to draft the offers on.
  // Competitors' colours beside a personality that AI drafted and nobody confirmed (review R2).
  const brandDraft = state === "rivalsOnly" ? BRAND_DRAFTS[locale] : undefined;
  if (state === "rivalsOnly") personality.length = 0;
  const base = foundationProject(
    locale,
    "agreed",
    [...personality, ...lineup],
    undefined,
    brandDraft,
  );
  const statement = base.positioning.statement?.text ?? null;
  const on = colourBasisNow(statement, newestByNode(personality), null);
  const quote = base.nodes[0]?.fields.find((f) => f.answer !== null)?.answer?.text.slice(0, 12);
  if (quote === undefined) throw new Error("colourFixture: no answer to quote");
  const offerOf = ([hex, name, reason]: readonly [string, string, string]) => ({
    hex,
    name,
    reason,
    quote: { answer: "idea" as const, start: 0, end: quote.length, text: quote },
  });
  const offers = WORDS[locale].offers.map(offerOf);
  const intakeId = brandDraft?.intakeId ?? "intake-newest";
  const draft = (id: string, options: typeof offers, basis = on): StoredColorDraft => ({
    id,
    job: "color-draft",
    intakeId,
    modelId: "stand-in/model",
    adapter: { id: "color-draft", version: "1" },
    promptVersion: "color-prompt-1",
    options,
    brand: { on: basis },
  });
  const first = offers[0] as (typeof offers)[number];
  const pickedOn = (basis: typeof on): StoredEntry => ({
    id: "entry-picked-colour",
    createdAt: SAVED_AT,
    node: "color",
    kind: "own",
    payload: {
      hex: first.hex,
      name: first.name,
      draft: { id: DRAFT_ID, option: 1, as: "picked" },
      on: basis,
    },
  });
  // The pick was made before the positioning changed.
  const earlier = { ...on, positioning: "an earlier positioning" };
  const entries: StoredEntry[] = [...personality, ...lineup];
  let atHand: StoredColorDraft | null = null;
  let picked: StoredColorDraft | null = null;
  switch (state) {
    case "offers":
    case "skipped":
    case "failedOverOffers":
      atHand = draft(DRAFT_ID, offers);
      break;
    case "twoOffers":
      atHand = draft(DRAFT_ID, offers.slice(0, 2));
      break;
    case "picked":
    case "compared":
      atHand = draft(DRAFT_ID, offers);
      entries.push(pickedOn(on));
      break;
    case "outOfDate":
    case "makingAgain":
      atHand = draft(DRAFT_ID, offers, earlier);
      entries.push(pickedOn(earlier));
      break;
    case "round": {
      atHand = draft("color-draft-next", [offerOf(WORDS[locale].next), first]);
      picked = draft(DRAFT_ID, offers, earlier);
      entries.push(pickedOn(earlier));
      break;
    }
    case "given":
      entries.push(ownColorEntry("#2E3A87"));
      break;
    case "givenRed":
      entries.push(ownColorEntry("#FFF200"));
      break;
  }
  const claim = (by: "run" | "person", outcome: "ai-failed" | null): RunEvent[] => [
    // A failed try is claimed after the answers were saved, so it still says its reason (ORV-374 R1).
    { kind: "claimed", id: "claim-color", step: "color", by, at: outcome === null ? AT : AT + 500 },
    ...(outcome === null
      ? []
      : [{ kind: "ended" as const, claimId: "claim-color", outcome, retryAt: null, at: AT + 500 }]),
  ];
  const events: RunEvent[] =
    state === "failed" || state === "failedOverOffers" || state === "rulesFailed"
      ? claim("person", "ai-failed")
      : state === "making" || state === "makingAgain"
        ? claim("person", null)
        : [];
  const saved: SavedBusiness = {
    project: { id: "fixture", name: base.projectName, createdAt: SAVED_AT },
    intake: savedIntakeOf(base),
    positioning: {
      intakeId,
      choice:
        statement === null
          ? null
          : {
              id: "choice-written",
              intakeId,
              kind: "written",
              statement,
              draftId: null,
              option: null,
              createdAt: SAVED_AT,
            },
      draft: null,
    },
    ...(brandDraft === undefined ? {} : { brandDraft }),
    colorDraft: atHand,
    pickedColorDraft: picked,
    // Saved when the project was, as the run's fixtures have it: a try after that is not answered.
    foundation: entries.map((entry) => ({ ...entry, createdAt: SAVED_AT })),
    run: { events, now: AT + 1_000 },
  };
  return toBusinessView(saved);
}

/** The intake behind a view, from the answers its business nodes hold. */
function savedIntakeOf(view: BusinessView): SavedBusiness["intake"] {
  const answers = new Map(
    view.nodes.flatMap((node) =>
      node.fields.flatMap((f) => (f.answer === null ? [] : [[f.field, f.answer.text] as const])),
    ),
  );
  const at = (field: string) => answers.get(field as never);
  return {
    version: "intake-1",
    idea: at("offer"),
    industry: at("industry"),
    customers: at("customers"),
    problem: at("problem"),
    competitors: at("alternatives"),
    value: at("value"),
  } as SavedBusiness["intake"];
}
