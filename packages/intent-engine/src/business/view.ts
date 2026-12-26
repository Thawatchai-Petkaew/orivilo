import type { CultureFlag, HueFamily } from "../color-audit";
import type { InputEvidence } from "../evidence";
import type { ImageMediaType } from "../openrouter-image";
import { PERSONALITY_AXES, type PersonalityAxis } from "../knowledge";
import {
  cautionsOf,
  colourCarryOf,
  type CarriedColour,
  type ColourCautions,
  type PickedOffer,
} from "./brand-color";
import type { StoredBrandDraft } from "./brand-draft";
import type { StoredColorDraft } from "./color-draft";
import { type NewestByNode, VERBAL_NODES, type VerbalQuote, type VerbalWords } from "./foundation";
import { verbalBasisNow, verbalDraftMoved, verbalPartsOf, type VerbalPartState } from "./verbal";
import type { StoredVerbalDraft } from "./verbal-draft";
import {
  LINEUP_THIN_BELOW,
  type ColorOutcome,
  type LogoTypeOutcome,
  type OwnColour,
  type TypographyOutcome,
} from "./expression";
import {
  type AxisValue,
  type StoredEntry,
  type TypographyScripts,
  WORKING_NAME_MAX,
} from "./foundation";
import {
  axisPointOf,
  coreIdeaGate,
  derivedArchitecture,
  type DerivedArchitecture,
  entryAllowed,
  giveOwnOffered,
  type AxisPoint,
  type FoundationResult,
  foundationState,
  type FoundationState,
  type MarkRef,
  positioningNow,
} from "./foundation-marks";
import type { StoredIntake } from "./intake";
import { logoFrameOf, type LogoFrame, type LogoFrameReady } from "./logo-image";
import {
  BUSINESS_FIELDS,
  type BusinessFieldId,
  type BusinessNodeId,
  nodeStates,
  type NodeState,
  type PlacedAnswer,
  placeIntake,
} from "./place";
import {
  positioningGate,
  type GateState,
  type StoredChoice,
  type StoredDraft,
} from "./positioning";
import type { ProxyQuestionId } from "./questions";
import type { BusinessAnswerKey, BusinessReadReason, BusinessReading } from "./reading";
import {
  RUN_STEP_IDS,
  RUN_STEPS,
  type RunEvent,
  type RunInput,
  type RunNodeId,
  type RunStepId,
  runStepHeld,
  runStepStateOf,
  type RunView,
  runViewOf,
} from "./run";
import {
  carriedLogoOf,
  colourBasisNow,
  colourMoved,
  draftValuesOf,
  logoStandingOf,
  type NodeValue,
  type Standing,
  standingsOf,
} from "./standing";

/**
 * What a business project shows (ORV-281 tech notes section 4). The view holds keys and values,
 * never resolved text, so a language switch redraws with no second load. With no reading row
 * `reading.status` is `none` and every field's `readings` is empty; a saved record (slice 3) gives
 * `model` with each reading under its field, or `rule-based` with the reason and no reading. A
 * reading is a proposal beside the person's words: it changes no answer, state or note.
 */

export type BusinessNote =
  | "business.industry.awaitingTaxonomy"
  | "business.website.notRead"
  | "business.competitors.coloursNotRead";

export type BusinessFieldReading = {
  value: string;
  modelId: string;
  confidence: number;
  belowFloor: boolean;
  quality: Array<"quality.fewWords">;
  /** The reading item itself, with its own quote. */
  item: InputEvidence;
  /** Every span it rests on. */
  spans: InputEvidence[];
};

/** A node's state in the view: `node-state-1`'s three, and the two the positioning gate adds. */
export type BusinessNodeState = NodeState | "awaitingChoice" | "agreed"; // a key of business.state.*

/** A key of `business.field.*`: the label of a field of the board. */
export type BusinessFieldLabelKey = (typeof BUSINESS_FIELDS)[number]["labelKey"];

/**
 * The label of the field each of the six answers lands on (`INTAKE_FIELDS` place, `BUSINESS_FIELDS`),
 * written out so a new answer fails the compile here; `view.test.ts` checks it against the two tables.
 */
const QUOTE_LABEL: Record<BusinessAnswerKey, BusinessFieldLabelKey> = {
  idea: "business.field.offer",
  industry: "business.field.industry",
  customers: "business.field.customers",
  problem: "business.field.problem",
  competitors: "business.field.alternatives",
  value: "business.field.value",
};

/** A statement or a draft's idea with the words it rests on, as a screen shows them. */
type DraftedIdea = {
  n: 1 | 2 | 3;
  statement: string;
  quotes: Array<{ labelKey: BusinessFieldLabelKey; text: string }>;
};

/**
 * Whose words an answer is: the person's own, or a draft's that they picked or edited. Only the last
 * two carry a model id, the draft's; it is null when that draft was not read.
 */
export type AnswerBy = {
  label:
    | "business.positioning.by.own"
    | "business.positioning.by.picked"
    | "business.positioning.by.edited";
  modelId?: string | null;
};

export type PositioningView = {
  gate: GateState;
  skipped: boolean;
  stale: boolean;
  /** The statement to show: the agreed one, or the stale one with its note. */
  statement: null | {
    text: string;
    label:
      | "business.positioning.by.picked"
      | "business.positioning.by.edited"
      | "business.positioning.by.own"
      | "business.positioning.stale";
    /** The model of the draft the choice names, for `by.picked` and `by.edited`; else null. */
    modelId: string | null;
    /**
     * The draft and option a picked or edited statement came from, whatever answers it was made on.
     * An edit sends it back, so the text never turns into the person's own words (ORV-381).
     */
    from: null | { draftId: string; option: 1 | 2 | 3 };
  };
  /**
   * The newest draft of the newest intake, also after an agreement (ADR 0031). Start and end of a
   * quote stay on the server: the screen needs the words and the label of their answer.
   */
  options: null | {
    draftId: string;
    modelId: string;
    items: DraftedIdea[];
  };
  /** The option that is the answer now; null with none, after an edit and after a new set. */
  inUse: 1 | 2 | 3 | null;
  controls: Array<"draft" | "draftAgain" | "writeOwn" | "skip" | "pick" | "edit" | "keep">;
  /** The value answer is empty and the gate is not passed: no options can be drafted. */
  needsValue: boolean;
  /** What the node holds, by `node-standing-1`. */
  standing: Standing;
};

/** Which of a round's four requests a draft answers (`logo-prompt-1`: variation line i). */
export type LogoDraftVariation = 0 | 1 | 2 | 3;

/**
 * The newest round of a project's logo drafts that holds a picture, else its newest round, as the
 * logo service reads it (ORV-339 tech notes section 7, ORV-368 section 6). Ids, media types and counts only: no storage key, no URL and no bytes.
 */
export type StoredLogoRound = {
  id: string;
  /** ISO time. */
  createdAt: string;
  modelId: string;
  promptVersion: string;
  /** The frame the round was drawn from, read back from storage. */
  frame: LogoFrameReady;
  requested: number;
  returned: number;
  /** The estimate that was shown before the round, in millionths of a US dollar. */
  estimateMicroUsd: number;
  drafts: Array<{ id: string; variation: LogoDraftVariation; mediaType: ImageMediaType }>;
};

/** The project's picked draft, which may come from an older round than the newest. */
export type StoredLogoPick = {
  draftId: string;
  roundId: string;
  /** ISO time. */
  createdAt: string;
  variation: LogoDraftVariation;
  mediaType: ImageMediaType;
  modelId: string;
  promptVersion: string;
  /** The frame the picture was drawn from. */
  frame: LogoFrameReady;
  /**
   * The frame of the board when it was picked (`keptFrameOf`), which `logoStandingOf` alone reads;
   * null for a pick made before ORV-381 and while the frame waited.
   */
  against: LogoFrameReady | null;
};

/** What the logo mark node shows of a round: the stored round without its time and its estimate. */
export type LogoMarkRound = Omit<StoredLogoRound, "createdAt" | "estimateMicroUsd">;
/** What the logo mark node shows of the pick: the stored pick without its time. */
export type LogoMarkPick = Omit<StoredLogoPick, "createdAt">;

/** An offer of the colour draft at hand, with the words it starts from and its cautions. */
export type ColourOfferView = {
  n: 1 | 2 | 3;
  hex: string;
  name: string;
  reason: string;
  quote: { labelKey: BusinessFieldLabelKey; text: string };
} & ColourCautions;

/** A foundation node's field names, a key of `business.field.*`. */
export type FoundationFieldKey =
  | "person"
  | "never"
  | "personality"
  | "subBrands"
  | "architecture"
  | "workingName"
  | "remember"
  | "coreIdea"
  | "signature"
  | "neutral"
  | "canvas"
  | "lineup"
  | "crowded"
  | "scripts"
  | "readingFace"
  | "displayFace"
  | "appIcon"
  | "logoType";
/** A foundation node's state line, a key of `business.state.*`. */
export type FoundationStateKey =
  | "given"
  | "agreed"
  | "derived"
  | "waiting"
  | "skipped"
  | "empty"
  | "notInVersion"
  | "partly"
  | "needsAnswer"
  | "awaitingChoice"
  | "picked";

type FoundationBase = {
  result: FoundationResult;
  /** The state line, by the result table of `foundation-marks-1`. */
  state: FoundationStateKey;
  /** `{nodes}` of `business.state.waiting`: `result.blockedBy` while `state` is `waiting`, else empty. */
  waitingFor: MarkRef[];
  /** The mark line "rests on", shown only for a derived result. */
  restsOn: MarkRef[];
  /** The mark line "not yet checked against", shown only for a given or derived result. */
  unchecked: MarkRef[];
  /** The names the card lists, in the order the view shows them. */
  fields: FoundationFieldKey[];
};

/**
 * The foundation nodes in fill order: ORV-291's four, then ORV-298's logo type, colour and
 * typography. A rule-made node holds `drafted`, its value worked out from stand-ins
 * (`draft-values-1`); it is null once the value comes from answers alone, and no field a person's
 * answer lives in ever takes it.
 */
export type FoundationNode = FoundationArm & { standing: Standing };

/** The owner's words an item of the brand words starts from, under the label of their answer. */
export type VerbalViewQuote = { labelKey: BusinessFieldLabelKey; text: string };

type Sourced<W> = W extends { values: (infer I)[] }
  ? { values: (Omit<I, "quotes"> & { quotes?: VerbalViewQuote[] })[] }
  : W extends { messages: (infer I)[] }
    ? { messages: (Omit<I, "quotes"> & { quotes?: VerbalViewQuote[] })[] }
    : W;

/** The words of one part as a screen shows them: a quote has no place in the answer. */
export type VerbalViewWords = Sourced<VerbalWords>;

/** One part of the brand words (ORV-376 tech notes section 7). */
export type VerbalPartView = {
  id: VerbalPartState["id"];
  is: VerbalPartState["is"];
  by: VerbalPartState["by"];
  /** Whose the words are, for the person's words only. */
  label: AnswerBy | null;
  words: VerbalViewWords | null;
  drafted: VerbalViewWords | null;
};

type FoundationArm =
  | (FoundationBase & {
      id: "identity-frame";
      person: string | null;
      never: string | null;
      /** The five values the person chose, in the order of `PERSONALITY_AXES`; null unless given. */
      axes: null | Array<{ axis: PersonalityAxis; value: AxisValue; point: AxisPoint }>;
      /** Whose the given answer is; null unless given. */
      by: null | AnswerBy;
      /** The stored draft of the newest intake, a proposal and never a value; null with none. */
      draft: null | {
        id: string;
        modelId: string;
        words: string[];
        never: string;
        points: Array<{ axis: PersonalityAxis; point: AxisPoint }>;
      };
      /**
       * Before an answer: `draft` with no stored draft, `pick` and `edit` with one. With an answer:
       * `edit` (ADR 0029). `draftAgain` beside a draft nobody answered yet; `keep` while the answer
       * is out of date (ORV-381).
       */
      controls: Array<"draft" | "draftAgain" | "describe" | "skip" | "pick" | "edit" | "keep">;
    })
  | (FoundationBase & {
      id: "architecture";
      /** The stored answer, shown in every state that holds one; null with no entry. */
      subBrands: boolean | null;
      /** The value of `architecture-derive-1`, only while the result is `derived`. */
      value: DerivedArchitecture | null;
      drafted: DerivedArchitecture | null;
      controls: Array<"answer">;
    })
  | (FoundationBase & {
      id: "name";
      /** The person's own text, shown with any entry; null with none. */
      name: string | null;
      /** `name-start-1`: the project name when it fits a working name, else null. Not saved. */
      start: string | null;
      /** The form's name standing in while none is saved. */
      drafted: string | null;
      controls: Array<"give" | "edit">;
    })
  | (FoundationBase & {
      id: "core-idea";
      /** `core-idea-gate-1`: `given` only with a written idea; `blocked` while a cause waits. */
      gate: "blocked" | "open" | "given";
      /** True while the newest entry is a skip and nothing blocks the node. */
      skipped: boolean;
      /** True only in `given`: the gate line is `business.coreIdea.gatePassed`, else `business.state.gate`. */
      gatePassed: boolean;
      /** The statement of a written idea, labelled by whose words it is. */
      statement: null | ({ text: string } & AnswerBy);
      /** The proxy answer, the person's own words; null with none. */
      remember: string | null;
      /** The three ideas of the stored draft of the newest intake, proposals; null with none. */
      options: null | { id: string; modelId: string; items: DraftedIdea[] };
      /** The idea that is the answer now; null with none, after an edit and after a new set. */
      inUse: 1 | 2 | 3 | null;
      /** The answer is out of date and the set under it was made on what holds now (ORV-374 D28). */
      newIdeas: boolean;
      controls: Array<"draft" | "draftAgain" | "writeOwn" | "skip" | "pick" | "edit" | "keep">;
    })
  | (FoundationBase & {
      id: "verbal";
      /** The draft of the newest intake, a proposal and never a value; null with none. */
      draft: null | { id: string; modelId: string };
      /** Always the four, in page order. */
      parts: VerbalPartView[];
      /**
       * `edit` always, so a part can be written with no draft; `pick` with a draft stored; `draft`
       * with none for what holds now, once the personality and the core idea are known, and
       * `draftAgain` with one.
       */
      controls: Array<"draft" | "draftAgain" | "pick" | "edit">;
    })
  | (FoundationBase & {
      id: "logo-type";
      /** The stored answer, shown in every result that holds one; null with no entry. */
      appIcon: boolean | null;
      /** The decision of `logo-type-1`, only while the result is `derived`; null in every other. */
      decision: LogoTypeOutcome | null;
      drafted: LogoTypeOutcome | null;
      controls: Array<"answer">;
    })
  | (FoundationBase & {
      id: "logo-mark";
      /**
       * `logo-frame-1` of the view now: ready, or waiting with what it waits for (`waitingFor` of
       * this node holds the same names). The text of a ready frame is the person's, plain data.
       */
      frame: LogoFrame;
      /** The newest round with a picture, else the newest, whatever its pick; null with none. */
      round: LogoMarkRound | null;
      /** The picked draft, from any round; null with none. */
      pick: LogoMarkPick | null;
      /** `logo-carry-1`: the picture that goes on with no pick; null with a pick or no picture. */
      drafted: LogoMarkPick | null;
      /**
       * `draw`: the frame is ready. `pick`: the newest round holds a draft to pick. `keep`: the pick
       * is out of date.
       */
      controls: Array<"draw" | "pick" | "keep">;
    })
  | (FoundationBase & {
      id: "color";
      /** The person's lineup in the order given; null with none. Shown in every result. */
      lineup: null | Array<{ name: string; hex: string }>;
      /** `auditLineup`'s crowded families in its order; null with no lineup. Shown in every result. */
      crowded: null | HueFamily[];
      /** Null while the result is blocked; each decision null when `decideColor` left it open. */
      decisions: null | Pick<ColorOutcome, "signature" | "neutral" | "canvas">;
      drafted: null | Pick<ColorOutcome, "signature" | "neutral" | "canvas">;
      /** `colour-carry-2`: the colour that goes on; null while it has none to give. */
      carried: CarriedColour | null;
      /** The offers of the draft at hand, proposals; null with none. */
      offers: null | { draftId: string; modelId: string; items: ColourOfferView[] };
      /** Whose the person's colour is; null while they have none. */
      by: null | AnswerBy;
      /** Why the signature is open; null while blocked. */
      signatureOpen: ColorOutcome["signatureOpen"];
      /** `business.color.needsPersonality`: the rules ask for the personality and the result is not blocked. */
      needsPersonality: boolean;
      /** `business.color.notDecided`: a conflicted or invalid rule set with no failed palette check, not blocked. */
      notDecided: boolean;
      /** A palette check failed: the decisions stay as words, no role value shows (`palette-board-1`). */
      gated: boolean;
      /** The palette's roles by path; `{}` while blocked, gated or not decided. Computed, never stored. */
      roles: ColorOutcome["roles"];
      /** The seven checks in check order; `[]` while blocked. */
      checks: ColorOutcome["checks"];
      /** The ids of the failed checks, in check order. */
      failedChecks: ColorOutcome["failedChecks"];
      /** `lineup-thin-1`: the count of a lineup under `LINEUP_THIN_BELOW`; null with three or more, or none. Shown in every result. */
      lineupThin: null | { count: number };
      /** The scale points (1 to 5) the reasons quote; null while blocked or with no given personality. */
      points: null | Record<"expressive" | "warm" | "premium", AxisPoint>;
      /** `own-colour-1`: the owner's colour and its checks, shown in every state that holds one; null with none. */
      own: OwnColour | null;
      /** `color-culture-1` on the rules' signature; `[]` while blocked or with no signature value. */
      signatureCulture: CultureFlag[];
      /**
       * `give`: no lineup stored. `change`: a lineup stored (`lineup-change-1`), in every state.
       * `giveOwn`: `own.give`, in a decided or partly state with no own colour.
       * `draft`: no stored draft holds what holds now, and there is a personality, given, skipped or
       * drafted. `draftAgain`: one does. `pick`: a draft is stored. `own`: the person's colour, in
       * every state. `keep`: a picked colour is out of date and its offer can be read.
       */
      controls: Array<
        "give" | "change" | "giveOwn" | "draft" | "draftAgain" | "pick" | "own" | "keep"
      >;
    })
  | (FoundationBase & {
      id: "typography";
      /** The stored answer, shown in every result that holds one; null with no entry. */
      scripts: TypographyScripts | null;
      /** The families of the answer, only while the result is `derived`; null in every other. */
      faces: TypographyOutcome | null;
      drafted: TypographyOutcome | null;
      controls: Array<"answer">;
    });

export type BusinessView = {
  projectName: string;
  /** ISO time the project was saved. */
  savedAt: string;
  reading:
    | { status: "none" } // no reading row: slice 1 and 2, or a project saved before slice 3
    | { status: "model"; modelId: string }
    | { status: "rule-based"; reason: BusinessReadReason };
  positioning: PositioningView;
  /** The foundation nodes, in fill order, after the business nodes. */
  foundation: FoundationNode[];
  nodes: Array<{
    id: BusinessNodeId;
    state: BusinessNodeState;
    gate: boolean;
    /** True only on `positioning` once the gate is `given` or `confirmed`. */
    gatePassed: boolean;
    notes: BusinessNote[];
    stillToAsk: ProxyQuestionId[];
    fields: Array<{
      field: BusinessFieldId;
      answer: PlacedAnswer | null;
      readings: BusinessFieldReading[];
    }>;
  }>;
  /** The run after the form (`run-steps-1`); absent when the caller gave no events and time. */
  run?: RunView;
};

export type SavedBusiness = {
  /** `createdAt` is ISO. In slice 1 the intake is written in the project's transaction. */
  project: { id: string; name: string; createdAt: string };
  intake: StoredIntake;
  /** The saved reading record of the intake, or none. */
  reading?: BusinessReading | null;
  /**
   * The newest intake's id, the project's newest choice row and the stored draft of the newest
   * intake. Absent, no choice or draft is stored. A draft is never a value: the view shows its
   * options as proposals and a statement only from a choice. A draft of another intake is ignored.
   */
  positioning?: { intakeId: string; choice: StoredChoice | null; draft?: StoredDraft | null };
  /**
   * The stored verbal draft of the basis that holds now, else the newest one. Absent or of another
   * intake, none is shown.
   */
  verbalDraft?: StoredVerbalDraft | null;
  /** The stored brand draft. Absent or of another intake, none is shown. */
  brandDraft?: StoredBrandDraft | null;
  /**
   * The stored colour draft of the basis that holds now, else the newest one. Absent or of another
   * intake, none is shown.
   */
  colorDraft?: StoredColorDraft | null;
  /** The draft the person's picked colour names, when it is another one: its reason and model. */
  pickedColorDraft?: StoredColorDraft | null;
  /**
   * The model id of each stored draft a saved answer or the positioning choice names, by draft id,
   * whatever its intake.
   */
  draftModels?: Readonly<Record<string, string>>;
  /** The project's foundation entries, in any order. Absent, no entry is stored. */
  foundation?: StoredEntry[];
  /** The project's newest logo round and its picked draft. Absent, no round is stored. */
  logo?: { newest: StoredLogoRound | null; picked: StoredLogoPick | null };
  /** The newest intake's run events, oldest first, and the time in milliseconds since the epoch. */
  run?: { events: readonly RunEvent[]; now: number; count?: number };
};

/** The notes of `honest-business-1` that belong to a node, by rule. */
function notesOf(id: BusinessNodeId, intake: StoredIntake): BusinessNote[] {
  const notes: BusinessNote[] = [];
  if (id === "situation") {
    if (intake.industry !== undefined) notes.push("business.industry.awaitingTaxonomy");
    if (intake.website !== undefined) notes.push("business.website.notRead");
  }
  if (id === "competitive-frame") notes.push("business.competitors.coloursNotRead");
  return notes;
}

/** The readings of a model record, by the field each one is on, in the record's order. */
function readingsOf(record: BusinessReading | null | undefined) {
  const byField = new Map<string, BusinessFieldReading[]>();
  if (record?.method !== "model") return byField;
  const spans = new Map(record.items.filter((i) => i.reading === null).map((i) => [i.id, i]));
  for (const item of record.items) {
    if (item.reading === null) continue;
    const shape = item.reading.value;
    const reading: BusinessFieldReading = {
      value: "text" in shape ? shape.text : "name" in shape ? shape.name : "",
      modelId: record.modelId,
      confidence: item.confidence.value,
      belowFloor: item.belowFloor,
      quality: item.flags.some((f) => f.key === "quality.fewWords") ? ["quality.fewWords"] : [],
      item,
      spans: item.basedOn.flatMap((id) => spans.get(id) ?? []),
    };
    byField.set(item.reading.target, [...(byField.get(item.reading.target) ?? []), reading]);
  }
  return byField;
}

function statusOf(record: BusinessReading | null | undefined): BusinessView["reading"] {
  if (!record) return { status: "none" };
  if (record.method === "model") return { status: "model", modelId: record.modelId };
  return { status: "rule-based", reason: record.reason };
}

const ideaOf = (
  option: {
    statement: string;
    quotes: ReadonlyArray<{ answer: BusinessAnswerKey; text: string }>;
  },
  at: number,
): DraftedIdea => ({
  n: (at + 1) as 1 | 2 | 3,
  statement: option.statement,
  quotes: option.quotes.map((quote) => ({ labelKey: QUOTE_LABEL[quote.answer], text: quote.text })),
});

const BY_KIND = {
  picked: "business.positioning.by.picked",
  edited: "business.positioning.by.edited",
  written: "business.positioning.by.own",
} as const;

function positioningOf(
  saved: SavedBusiness,
  models: Readonly<Record<string, string>>,
): Omit<PositioningView, "standing"> {
  const choice = saved.positioning?.choice ?? null;
  const stored = saved.positioning?.draft;
  const draft = stored && stored.intakeId === saved.positioning?.intakeId ? stored : null;
  const gate = positioningGate({
    newestIntakeId: saved.positioning?.intakeId ?? "",
    choice,
    draftOfNewest: draft !== null,
  });
  const agreed = gate.state === "given" || gate.state === "confirmed";
  const from =
    choice?.kind === "picked" || choice?.kind === "edited"
      ? // The stored row holds 1, 2 or 3 (`storedChoiceSchema`).
        { draftId: choice.draftId, option: choice.option as 1 | 2 | 3 }
      : null;
  const statement =
    choice === null || choice.kind === "skipped"
      ? null
      : {
          text: choice.statement,
          label: gate.stale ? ("business.positioning.stale" as const) : BY_KIND[choice.kind],
          // The draft the choice names, which after a new set is not the one shown.
          modelId: gate.stale || from === null ? null : (models[from.draftId] ?? null),
          from,
        };
  const options =
    draft !== null
      ? {
          draftId: draft.id,
          modelId: draft.modelId,
          items: draft.options.map(ideaOf),
        }
      : null;
  const valueGiven = saved.intake.value !== undefined; // as `nodeStates`: a stored answer is never empty
  const set = options !== null;
  const answered = agreed || gate.stale;
  const controls: PositioningView["controls"] = [
    // `draft` is the button of a node with nothing for the answers of now, `draftAgain` of the rest.
    ...(!agreed && !set && valueGiven ? (["draft"] as const) : []),
    ...(answered ? [] : (["writeOwn"] as const)),
    ...(agreed || gate.skipped ? [] : (["skip"] as const)),
    ...(set ? (["pick"] as const) : []),
    ...(set || answered ? (["edit"] as const) : []),
    ...(agreed || set ? (["draftAgain"] as const) : []),
    ...(gate.stale ? (["keep"] as const) : []),
  ];
  return {
    gate: gate.state,
    skipped: gate.skipped,
    stale: gate.stale,
    statement,
    options,
    inUse:
      choice?.kind === "picked" && draft?.id === choice.draftId && from !== null
        ? from.option
        : null,
    controls,
    needsValue: !agreed && !valueGiven,
  };
}

const STATE_OF = {
  given: "given",
  derived: "derived",
  blocked: "waiting",
  open: "empty",
} as const;

/**
 * The result table of `foundation-marks-1`: the state line a result shows and which mark lines
 * show with it. A blocked, skipped or open result keeps its lists in `result` but shows none.
 */
export function foundationLines(result: FoundationResult): Omit<FoundationBase, "fields"> {
  const shows = result.status === "given" || result.status === "derived";
  return {
    result,
    state: result.status === "open" && result.skipped ? "skipped" : STATE_OF[result.status],
    waitingFor: result.status === "blocked" ? result.blockedBy : [],
    restsOn: result.status === "derived" ? result.provisionalOn : [],
    unchecked: shows ? result.unchecked : [],
  };
}

/**
 * `expression-marks-1`'s table for the three expression nodes: an open result reads `partly` with
 * at least one decision made, and carries the mark lines as a derived one does; `needsAnswer`
 * with none, and no mark line. Every other status reads as `foundationLines` gives it.
 */
export function expressionLines(
  result: FoundationResult,
  decided: number,
): Omit<FoundationBase, "fields"> {
  if (result.status !== "open") return foundationLines(result);
  return decided > 0
    ? {
        result,
        state: "partly",
        waitingFor: [],
        restsOn: result.provisionalOn,
        unchecked: result.unchecked,
      }
    : { result, state: "needsAnswer", waitingFor: [], restsOn: [], unchecked: [] };
}

function byOf(
  named: { id: string; as: "picked" | "edited" } | undefined,
  models: Readonly<Record<string, string>>,
): AnswerBy {
  if (named === undefined) return { label: BY_KIND.written };
  return { label: BY_KIND[named.as], modelId: models[named.id] ?? null };
}

/**
 * The controls of a step a draft can fill (ORV-381 tech notes section 4). Before an answer: the
 * person's own writing, with `draft` while none is stored, and `pick`, `edit` and `draftAgain` once
 * one is. With an answer: `edit`, and where another one can be picked over it (`again`), `pick` with
 * a draft stored, and `draftAgain`.
 */
function draftControls<W extends "describe" | "writeOwn">(
  write: W,
  may: { answered: boolean; write: boolean; skip: boolean; drafted: boolean; again: boolean },
): Array<"draft" | "draftAgain" | W | "skip" | "pick" | "edit"> {
  if (may.answered) {
    if (!may.write) return [];
    if (!may.again) return ["edit"];
    return ["edit", ...(may.drafted ? (["pick"] as const) : []), "draftAgain"];
  }
  return [
    ...(may.write && !may.drafted ? (["draft"] as const) : []),
    ...(may.write ? [write] : []),
    ...(may.skip ? (["skip"] as const) : []),
    ...(may.write && may.drafted ? (["pick", "edit", "draftAgain"] as const) : []),
  ];
}

/**
 * A skip reads as skipped while the node before it still holds a draft (ORV-368 review S5): the
 * skip is saved, and the marks alone would read the node as waiting, as before the press.
 */
function resultOf(state: FoundationState, id: "identity-frame" | "core-idea"): FoundationResult {
  const result = state.results[id];
  const drafted =
    state.newest[id]?.kind === "skipped" &&
    result.status === "blocked" &&
    state.drafts.nodes.has("positioning") &&
    result.blockedBy.every((cause) => state.drafts.nodes.has(cause));
  return drafted
    ? { status: "open", skipped: true, blockedBy: [], provisionalOn: [], unchecked: [] }
    : result;
}

function personalityOf(
  state: FoundationState,
  draft: StoredBrandDraft | null,
  models: Readonly<Record<string, string>>,
): FoundationArm {
  const result = resultOf(state, "identity-frame");
  const entry = state.newest["identity-frame"];
  const given = entry?.kind === "given" ? entry : null;
  const allowed = (kind: "given" | "skipped") =>
    entryAllowed({ node: "identity-frame", kind }, state);
  return {
    id: "identity-frame",
    ...foundationLines(result),
    fields: ["person", "never", "personality"],
    person: given?.payload.person ?? null,
    never: given?.payload.never ?? null,
    axes:
      given === null
        ? null
        : PERSONALITY_AXES.map((axis) => ({
            axis,
            value: given.payload.axes[axis],
            point: axisPointOf(given.payload.axes[axis]),
          })),
    by: given === null ? null : byOf(given.payload.draft, models),
    draft:
      draft === null
        ? null
        : {
            id: draft.id,
            modelId: draft.modelId,
            words: [...draft.brand.personality.words],
            never: draft.brand.personality.never,
            points: PERSONALITY_AXES.map((axis) => ({
              axis,
              point: axisPointOf(draft.brand.personality.axes[axis]),
            })),
          },
    controls: draftControls("describe", {
      answered: given !== null,
      write: allowed("given"),
      skip: allowed("skipped"),
      drafted: draft !== null,
      // A given personality is sent to the model as settled, so no new set would change it.
      again: false,
    }),
  };
}

const quoted = <T extends { quotes?: VerbalQuote[] | undefined }>({ quotes, ...item }: T) => ({
  ...item,
  ...(quotes === undefined ? {} : { quotes: quotes.map(quoteOf) }),
});

function viewWords(words: VerbalWords | null): VerbalViewWords | null {
  if (words === null) return null;
  if ("values" in words) return { values: words.values.map(quoted) };
  if ("messages" in words) return { messages: words.messages.map(quoted) };
  return words;
}

/** The words' node: its four parts with their state, and what may be done with them. */
function verbalNodeOf(
  state: FoundationState,
  parts: readonly VerbalPartState[],
  draft: StoredVerbalDraft | null,
  /** A stored draft rests on what holds now. */
  current: boolean,
  models: Readonly<Record<string, string>>,
): FoundationArm {
  const lines = foundationLines(state.results.verbal);
  return {
    id: "verbal",
    ...lines,
    // A part that holds a draft nobody agreed to waits for the person, whatever the marks say.
    state: parts.some((part) => part.by === "ai")
      ? "awaitingChoice"
      : parts.some((part) => part.by === "person")
        ? "given"
        : "empty",
    waitingFor: [],
    fields: [],
    draft: draft === null ? null : { id: draft.id, modelId: draft.modelId },
    parts: parts.map(({ id, is, by, words, drafted }) => ({
      id,
      is,
      by,
      label: by === "person" ? byOf(state.newest[`verbal-${id}`]?.payload.draft, models) : null,
      words: viewWords(words),
      drafted: viewWords(drafted),
    })),
    controls: [
      // Taken out again by `withOffered` while the personality or the core idea is not known, which
      // is the door's own rule (`verbal-chain-1`).
      ...(current ? (["draftAgain"] as const) : (["draft"] as const)),
      ...(draft === null ? [] : (["pick"] as const)),
      "edit",
    ],
  };
}

function architectureOf(state: FoundationState): FoundationArm {
  const result = state.results.architecture;
  const answer = state.newest.architecture?.payload.subBrands ?? null;
  const lines = foundationLines(result);
  return {
    id: "architecture",
    ...lines,
    // An answer yes leaves the node open: out of this version, with the answer kept.
    state: result.status === "open" && answer === true ? "notInVersion" : lines.state,
    fields: ["subBrands", "architecture"],
    subBrands: answer,
    value: derivedArchitecture(result),
    drafted: null,
    controls: entryAllowed({ node: "architecture", kind: "answered" }, state) ? ["answer"] : [],
  };
}

function nameOf(state: FoundationState, projectName: string): FoundationArm {
  const saved = state.newest.name?.payload.name ?? null;
  const allowed = entryAllowed({ node: "name", kind: "given" }, state);
  return {
    id: "name",
    ...foundationLines(state.results.name),
    fields: ["workingName"],
    name: saved,
    start: projectName.length <= WORKING_NAME_MAX ? projectName : null,
    drafted: null,
    controls: allowed ? [saved === null ? "give" : "edit"] : [],
  };
}

function coreIdeaOf(
  state: FoundationState,
  draft: StoredBrandDraft | null,
  models: Readonly<Record<string, string>>,
): FoundationArm {
  const result = resultOf(state, "core-idea");
  const written = state.newest["core-idea"]?.kind === "written" ? state.newest["core-idea"] : null;
  const gate = coreIdeaGate(result);
  const allowed = (kind: "written" | "skipped") => entryAllowed({ node: "core-idea", kind }, state);
  const from = written?.payload.draft;
  return {
    id: "core-idea",
    ...foundationLines(result),
    state: gate.state,
    fields: ["remember", "coreIdea"],
    gate: gate.gate,
    skipped: gate.skipped,
    gatePassed: gate.gatePassed,
    statement:
      written === null
        ? null
        : { text: written.payload.statement, ...byOf(written.payload.draft, models) },
    remember: written?.payload.remember ?? null,
    options:
      draft === null
        ? null
        : { id: draft.id, modelId: draft.modelId, items: draft.options.map(ideaOf) },
    inUse: from?.as === "picked" && from.id === draft?.id ? from.option : null,
    newIdeas: false, // `toBusinessView` says it, once the standing is known
    controls: draftControls("writeOwn", {
      answered: written !== null,
      write: allowed("written"),
      skip: allowed("skipped"),
      drafted: draft !== null,
      again: true,
    }),
  };
}

function logoTypeNodeOf(state: FoundationState): FoundationArm {
  const result = state.results["logo-type"];
  const outcome = state.expression.logoType;
  return {
    id: "logo-type",
    // One decision, made with the rule: a derived result has it, and no result is partly.
    ...expressionLines(result, outcome === null ? 0 : 1),
    fields: ["appIcon", "logoType"],
    appIcon: state.newest["logo-type"]?.payload.appIcon ?? null,
    // A blocked result shows no decision; the saved answer shows in every result.
    decision: result.status === "derived" ? outcome : null,
    drafted: null,
    controls: entryAllowed({ node: "logo-type", kind: "answered" }, state) ? ["answer"] : [],
  };
}

/**
 * `logo-node-1`: the logo mark node. Its state is `picked` with a pick, else `awaitingChoice` with a
 * round, else `waiting` while the answers lack a core idea or a logo type, else `empty`. It takes no
 * entry, so nothing propagates into it: the marks it rests on are those of the frame its shown
 * drafts were drawn from. Its `frame` and `draw` follow the drafted values too (`draft-values-1`),
 * so both can be ready while the state still waits.
 */
function logoMarkOf(
  frame: LogoFrame,
  /** What the answers alone still lack: the state line reads them, as every node's does. */
  unanswered: ReadonlyArray<"core-idea" | "logo-type">,
  logo: SavedBusiness["logo"],
): FoundationArm {
  const newest = logo?.newest ?? null;
  const pick = logo?.picked ?? null;
  const round: LogoMarkRound | null =
    newest === null
      ? null
      : {
          id: newest.id,
          modelId: newest.modelId,
          promptVersion: newest.promptVersion,
          frame: newest.frame,
          requested: newest.requested,
          returned: newest.returned,
          drafts: newest.drafts.map((d) => ({ ...d })),
        };
  const picked: LogoMarkPick | null =
    pick === null
      ? null
      : {
          draftId: pick.draftId,
          roundId: pick.roundId,
          variation: pick.variation,
          mediaType: pick.mediaType,
          modelId: pick.modelId,
          promptVersion: pick.promptVersion,
          frame: pick.frame,
          against: pick.against,
        };
  const state: FoundationStateKey =
    picked !== null
      ? "picked"
      : round !== null
        ? "awaitingChoice"
        : unanswered.length > 0
          ? "waiting"
          : "empty";
  const waitingFor: MarkRef[] = state === "waiting" ? [...unanswered] : [];
  // The marks the shown drafts rest on: those of the frame they were drawn from.
  const drawnFrom =
    picked?.frame ?? round?.frame ?? (state === "empty" && frame.status === "ready" ? frame : null);
  const restsOn: MarkRef[] = drawnFrom === null ? [] : [...drawnFrom.provisionalOn];
  return {
    id: "logo-mark",
    result:
      state === "waiting"
        ? {
            status: "blocked",
            skipped: false,
            blockedBy: waitingFor,
            provisionalOn: [],
            unchecked: [],
          }
        : {
            status: picked !== null ? "derived" : "open",
            skipped: false,
            blockedBy: [],
            provisionalOn: restsOn,
            unchecked: [],
          },
    state,
    waitingFor,
    restsOn,
    unchecked: [],
    fields: ["logoType", "workingName", "coreIdea"],
    frame,
    round,
    pick: picked,
    drafted: carriedLogoOf(newest, pick),
    controls: [
      ...(frame.status === "ready" ? (["draw"] as const) : []),
      ...(round !== null && round.drafts.length > 0 ? (["pick"] as const) : []),
    ],
  };
}

type ColourDrafts = {
  /** The draft at hand, of the newest intake. */
  atHand: StoredColorDraft | null;
  /** Every draft read, for the offer a pick names. */
  read: ReadonlyArray<StoredColorDraft>;
  models: Readonly<Record<string, string>>;
  /** Whether the draft at hand rests on what holds now. */
  current: boolean;
  /** Whether a personality is given, skipped or drafted, so a draft can be asked for. */
  askable: boolean;
};

const quoteOf = ({ answer, text }: { answer: BusinessAnswerKey; text: string }) => ({
  labelKey: QUOTE_LABEL[answer],
  text,
});

/**
 * The offer the person's colour was picked from. Its reason and words are there only while that
 * draft is read, and `draft` only when the server would take it again: a draft that holds the hex at
 * that option, whatever answers it was made on (`keep-1`).
 */
function pickedOf(state: FoundationState, drafts: ColourDrafts): PickedOffer | null {
  const payload = state.newest.color?.payload;
  if (payload === undefined || !("draft" in payload)) return null;
  const { id, option } = payload.draft;
  const draft = drafts.read.find((read) => read.id === id);
  const at = draft?.options[option - 1];
  const offer = at?.hex === payload.hex ? at : undefined;
  return {
    name: payload.name,
    reason: offer?.reason ?? null,
    modelId: drafts.models[id] ?? null,
    quote: offer === undefined ? null : quoteOf(offer.quote),
    draft: offer === undefined ? null : { id, option },
  };
}

function offersOf(state: FoundationState, draft: StoredColorDraft | null) {
  if (draft === null) return null;
  const { audit } = state.expression.color;
  return {
    draftId: draft.id,
    modelId: draft.modelId,
    items: draft.options.map(({ hex, name, reason, quote }, at): ColourOfferView => ({
      n: (at + 1) as 1 | 2 | 3,
      hex,
      name,
      reason,
      quote: quoteOf(quote),
      ...cautionsOf(hex, audit),
    })),
  };
}

function colorNodeOf(state: FoundationState, drafts: ColourDrafts): FoundationArm {
  const result = state.results.color;
  const outcome = state.expression.color;
  // A blocked result shows no decision; the lineup, its audit and the question show in every result.
  const blocked = result.status === "blocked";
  const { axes } = outcome;
  const lineup = state.newest["competitive-frame"]?.payload.lineup ?? null;
  const picked = pickedOf(state, drafts);
  const entry = state.newest.color;
  const draftId = entry !== null && "draft" in entry.payload ? entry.payload.draft.id : null;
  // A brand with a colour of the person's or with offers has no rules' signature (ORV-363 tech notes
  // section 5): no decision of it, no product role and no check. The greys and the background stay.
  const another = entry !== null || drafts.atHand !== null;
  const signature = another ? null : outcome.signature;
  const atHand = drafts.atHand && {
    modelId: drafts.atHand.modelId,
    options: drafts.atHand.options.map((offer) => ({ ...offer, quote: quoteOf(offer.quote) })),
  };
  return {
    id: "color",
    // Offers that wait for the person's choice say so, whatever the marks.
    ...(entry === null && drafts.atHand !== null
      ? {
          result,
          state: "awaitingChoice" as const,
          waitingFor: [],
          restsOn: result.provisionalOn,
          unchecked: [],
        }
      : expressionLines(result, outcome.decided)),
    fields: ["signature", "neutral", "canvas", "lineup", "crowded"],
    lineup,
    lineupThin:
      lineup !== null && lineup.length < LINEUP_THIN_BELOW ? { count: lineup.length } : null,
    crowded: outcome.audit?.crowded ?? null,
    decisions: blocked ? null : { signature, neutral: outcome.neutral, canvas: outcome.canvas },
    drafted: null,
    // Not held back by a block: the person's colour and an offer stand before the other answers, and
    // the rules give a blocked node no colour anyway.
    carried: colourCarryOf(outcome, picked, atHand),
    offers: offersOf(state, drafts.atHand),
    by:
      entry === null
        ? null
        : byOf(draftId === null ? undefined : { id: draftId, as: "picked" }, drafts.models),
    signatureOpen: blocked || another ? null : outcome.signatureOpen,
    // Asked only after an entry, which is a skip: a given colour unblocks the node before the
    // personality is answered, and a drafted one is not to be described again (ORV-363).
    needsPersonality:
      !blocked &&
      state.newest["identity-frame"] !== null &&
      outcome.asks.includes("identity-frame"),
    notDecided: outcome.notDecided,
    // No given personality gives no role, no failed check and no gate, so a blocked colour holds none; its checks, not run, are left out.
    gated: !another && outcome.gated,
    roles: another ? {} : outcome.roles,
    checks: blocked || another ? [] : outcome.checks,
    failedChecks: another ? [] : outcome.failedChecks,
    // A blocked colour has no given personality (a given one is never blocked), so no axes.
    points:
      axes === null
        ? null
        : {
            expressive: axisPointOf(axes.expressive),
            warm: axisPointOf(axes.warm),
            premium: axisPointOf(axes.premium),
          },
    // A blocked colour holds none of either: an own colour needs a decision, and a signature needs a
    // given personality, which is never blocked.
    own: outcome.own,
    signatureCulture: another ? [] : outcome.signatureCulture,
    // The controls read the entries' rule and the stored lineup only, never the rules' result
    // (`lineup-change-1`): `change` in every state that holds a lineup, `give` with none.
    controls: [
      ...(entryAllowed({ node: "competitive-frame", kind: "lineup" }, state)
        ? [lineup !== null ? ("change" as const) : ("give" as const)]
        : []),
      ...(giveOwnOffered(state) ? (["giveOwn"] as const) : []),
      ...(drafts.askable ? [drafts.current ? ("draftAgain" as const) : ("draft" as const)] : []),
      ...(drafts.atHand !== null ? (["pick"] as const) : []),
      ...(entryAllowed({ node: "color", kind: "own" }, state) ? (["own"] as const) : []),
    ],
  };
}

function typographyNodeOf(state: FoundationState): FoundationArm {
  const result = state.results.typography;
  const outcome = state.expression.typography;
  return {
    id: "typography",
    // One decision, made with the answer: a derived result has it, and no result is partly.
    ...expressionLines(result, outcome === null ? 0 : 1),
    fields: ["scripts", "readingFace", "displayFace"],
    scripts: state.newest.typography?.payload.scripts ?? null,
    faces: result.status === "derived" ? outcome : null,
    drafted: null,
    controls: entryAllowed({ node: "typography", kind: "answered" }, state) ? ["answer"] : [],
  };
}

/** A node's value from the answers alone, and the stand-ins' one only when the answers give none. */
function valueOf<N, V>(first: N, second: N, value: (node: N) => V | null) {
  const own = value(first);
  return { own, drafted: own === null ? value(second) : null };
}

const ruleValue = (
  { own, drafted }: { own: unknown; drafted: unknown },
  answered = false,
): NodeValue => ({ fromAnswers: own !== null, fromStandIns: drafted !== null, answered });

/** The decisions a stand-in can draft once one of them, or an own colour, is there. */
function colourDecisions(node: FoundationArm) {
  if (node.id !== "color" || node.decisions === null) return null;
  const { signature, neutral, canvas } = node.decisions;
  return signature ?? neutral ?? canvas ?? node.own;
}

export function toBusinessView(saved: SavedBusiness): BusinessView {
  const placed = placeIntake(saved.intake);
  const states = nodeStates(saved.intake);
  const readings = readingsOf(saved.reading);
  const intakeId = saved.positioning?.intakeId;
  const choice = saved.positioning?.choice ?? null;
  const stored = saved.positioning?.draft;
  const positioningDraft = stored && stored.intakeId === intakeId ? stored : null;
  const brand = saved.brandDraft;
  const brandDraft = brand && brand.intakeId === intakeId ? brand : null;
  const colourDraft = saved.colorDraft;
  const colorDraft = colourDraft && colourDraft.intakeId === intakeId ? colourDraft : null;
  // A pick keeps its reason and model whatever the intake of the draft it names.
  const readColorDrafts = [colorDraft, saved.pickedColorDraft ?? null].filter((d) => d !== null);
  const words = saved.verbalDraft;
  const verbalDraft = words && words.intakeId === intakeId ? words : null;
  const models = {
    ...saved.draftModels,
    ...Object.fromEntries(
      [positioningDraft, verbalDraft, brandDraft, ...readColorDrafts].flatMap((draft) =>
        draft === null ? [] : [[draft.id, draft.modelId]],
      ),
    ),
  };
  const positioning = positioningOf(saved, models);
  const agreed = positioning.gate === "given" || positioning.gate === "confirmed";
  const gate = { state: positioning.gate, skipped: positioning.skipped, stale: positioning.stale };
  const entries = saved.foundation ?? [];
  const foundation = foundationState(gate, entries, brandDraft);
  // The same rules once more with a stand-in in every empty slot (`draft-values-1`).
  const values = draftValuesOf({
    gate,
    choice,
    positioningDraft,
    brandDraft,
    intake: saved.intake,
    projectName: saved.project.name,
    entries,
  });
  /** `positioning-gate-1`'s state; `open` without a skip keeps `node-state-1`'s own. */
  const stateOfPositioning = (own: NodeState): BusinessNodeState =>
    agreed
      ? "agreed"
      : positioning.skipped
        ? "skipped"
        : positioning.gate === "awaiting-choice"
          ? "awaitingChoice"
          : own;
  const positioningText = positioningNow(gate, choice, positioningDraft);
  const colourDrafts: ColourDrafts = {
    atHand: colorDraft,
    read: readColorDrafts,
    models,
    current:
      colorDraft !== null &&
      !colourMoved(
        colorDraft.brand.on,
        colourBasisNow(positioningText, foundation.newest, brandDraft),
      ),
    askable: foundation.newest["identity-frame"] !== null || brandDraft !== null,
  };
  const verbalNow = verbalBasisNow(
    saved.intake,
    saved.project.name,
    positioningText,
    foundation.newest,
    brandDraft,
  );
  const verbalParts = verbalPartsOf(foundation.newest, verbalDraft, verbalNow);
  const verbalCurrent = verbalDraft !== null && !verbalDraftMoved(verbalDraft, verbalNow);
  const second = values.state;
  const architecture = architectureOf(foundation);
  const logoType = logoTypeNodeOf(foundation);
  const color = colorNodeOf(foundation, colourDrafts);
  const typography = typographyNodeOf(foundation);
  const colorSecond = colorNodeOf(second, colourDrafts);
  const architectureValue = valueOf(architecture, architectureOf(second), (n) =>
    n.id === "architecture" ? n.value : null,
  );
  const logoTypeValue = valueOf(logoType, logoTypeNodeOf(second), (n) =>
    n.id === "logo-type" ? n.decision : null,
  );
  const typographyValue = valueOf(typography, typographyNodeOf(second), (n) =>
    n.id === "typography" ? n.faces : null,
  );
  const colorDrafted = valueOf(color, colorSecond, colourDecisions);
  // The node holds a colour, and counts, by the colour that goes on: greys alone are none.
  const colorValue = valueOf(color, colorSecond, (n) => (n.id === "color" ? n.carried : null));
  const carried = colorSecond.id === "color" ? colorSecond.carried : null;

  const standings = standingsOf(
    {
      gate,
      positioning: positioningText,
      positioningDrafted: positioningDraft !== null,
      newest: foundation.newest,
      brandDraft,
      colorDraft,
      verbalParts,
      verbalCurrent,
      nameSaved: foundation.newest.name !== null,
      nameDrafted: values.name !== null,
      architecture: ruleValue(
        architectureValue,
        foundation.newest.architecture?.payload.subBrands === true,
      ),
      logoType: ruleValue(logoTypeValue),
      color: ruleValue(colorValue),
      typography: ruleValue(typographyValue),
    },
    choice !== null && choice.intakeId === intakeId,
  );

  // `keep-1`: a person's answer that is out of date can be saved again as it is, once what is before
  // it stands. Kept over a positioning that is out of date itself, it would be marked again by the
  // press that keeps that one.
  const keep = ({ is, by }: Standing): "keep"[] =>
    is === "changed" && by === "person" && !positioning.stale ? ["keep"] : [];

  const withDrafts = (node: FoundationArm): FoundationNode => {
    // The logo mark is not one of these: it is added below, after its frame.
    const standing = standings[node.id as Exclude<FoundationArm["id"], "logo-mark">];
    switch (node.id) {
      case "architecture":
        return { ...node, standing, drafted: architectureValue.drafted };
      case "name":
        return { ...node, standing, drafted: values.name };
      case "logo-type":
        return { ...node, standing, drafted: logoTypeValue.drafted };
      case "color": {
        const drafted =
          colorDrafted.drafted !== null && colorSecond.id === "color"
            ? colorSecond.decisions
            : null;
        const controls =
          node.carried?.draft == null ? node.controls : [...node.controls, ...keep(standing)];
        return { ...node, standing, drafted, carried, controls };
      }
      case "typography":
        return { ...node, standing, drafted: typographyValue.drafted };
      case "identity-frame":
        return { ...node, standing, controls: [...node.controls, ...keep(standing)] };
      case "core-idea": {
        // Only an answer over a set of now is out of date with nothing to draft again. Read before a
        // running or a held step takes `again` away.
        const newIdeas = standing.is === "changed" && standing.again === null;
        return { ...node, standing, newIdeas, controls: [...node.controls, ...keep(standing)] };
      }
      default:
        return { ...node, standing };
    }
  };
  const foundationNodes = [
    personalityOf(foundation, brandDraft, models),
    architecture,
    nameOf(foundation, saved.project.name),
    coreIdeaOf(foundation, brandDraft, models),
    verbalNodeOf(foundation, verbalParts, verbalDraft, verbalCurrent, models),
    logoType,
    color,
    typography,
  ].map(withDrafts);
  const view: BusinessView = {
    projectName: saved.project.name,
    savedAt: saved.project.createdAt,
    reading: statusOf(saved.reading),
    positioning: { ...positioning, standing: standings.positioning },
    foundation: foundationNodes,
    nodes: states.map((s) => ({
      id: s.id,
      state: s.id === "positioning" ? stateOfPositioning(s.state) : s.state,
      gate: s.gate,
      gatePassed: s.id === "positioning" && agreed,
      notes: notesOf(s.id, saved.intake),
      stillToAsk: s.stillToAsk,
      fields: (placed.find((p) => p.id === s.id)?.fields ?? []).map((f) => ({
        field: f.field,
        answer: f.answer,
        readings: readings.get(f.field) ?? [],
      })),
    })),
  };
  // The frame reads the other nodes of the view, so the logo mark node is added after it, in fill
  // order (after the logo type).
  const frame = logoFrameOf(view);
  const logo = saved.logo ?? { newest: null, picked: null };
  const unanswered = view.foundation.flatMap((n): Array<"core-idea" | "logo-type"> => {
    if (n.id === "core-idea") return n.statement === null && !n.skipped ? ["core-idea"] : [];
    if (n.id === "logo-type") return n.decision === null ? ["logo-type"] : [];
    return [];
  });
  const logoStanding = logoStandingOf(frame, logo, gate, foundation.newest);
  const drawnMark = logoMarkOf(frame, unanswered, saved.logo);
  const logoMark: FoundationNode =
    drawnMark.id === "logo-mark" && logoStanding.is === "changed" && logoStanding.by === "person"
      ? { ...drawnMark, standing: logoStanding, controls: [...drawnMark.controls, "keep"] }
      : { ...drawnMark, standing: logoStanding };
  const all = foundationNodes.flatMap((n) => (n.id === "logo-type" ? [n, logoMark] : [n]));
  const withNodes = { ...view, foundation: all };
  const standingIds = Object.fromEntries(all.map((n) => [n.id, n.standing.is]));
  const statement = positioningNow(gate, choice, positioningDraft);
  // The person's own answer holds nothing back when marked out of date. A positioning with no
  // statement to send does: the door of the brand draft would refuse.
  const kept = new Set<RunNodeId>(
    all.flatMap((n) => (n.standing.is === "changed" && n.standing.by === "person" ? [n.id] : [])),
  );
  if (statement !== null) kept.add("positioning");
  const never = new Set<RunNodeId>();
  const nameTooLong =
    foundation.newest.name === null && saved.project.name.length > WORKING_NAME_MAX;
  const unstated = standings.positioning.is === "changed" && statement === null;
  if (nameTooLong || unstated) never.add("name").add("logo-type");
  if (foundation.newest.architecture?.payload.subBrands === true) never.add("logo-type");
  const input: RunInput = {
    events: saved.run?.events ?? [],
    ...(saved.run?.count === undefined ? {} : { count: saved.run.count }),
    now: saved.run?.now ?? 0,
    hasValueAnswer: saved.intake.value !== undefined,
    standings: {
      // `fromEntries` widens the keys; the nine foundation nodes are every node but positioning.
      ...(standingIds as Record<Exclude<RunNodeId, "positioning">, Standing["is"]>),
      positioning: standings.positioning.is,
    },
    kept,
    never,
    byRules: new Set(
      all.flatMap((n) => (n.id === "color" && n.standing.by === "rules" ? [n.id] : [])),
    ),
    savedAt: savedAtOf(saved, foundation.newest, {
      positioning: positioningDraft,
      brand: brandDraft,
      verbal: verbalDraft,
      color: colorDraft,
    }),
  };
  const shown = withOffered(withNodes, input);
  return saved.run === undefined
    ? shown
    : {
        ...shown,
        run: withPickedRound(
          withAnsweredRounds(runViewOf(input), input, foundation.newest),
          input,
          logo.picked,
        ),
      };
}

/**
 * A try the person has answered since is over (ORV-374 R1): a filled step says no reason where its
 * newest claim is older than their answer on a node the step would draft, so it does not come back
 * when that answer is later out of date. A personality of theirs is never drafted (D28), and the
 * engine already says no reason over a positioning they settled. The try of the colour step, and of
 * the words, is over too once they answer a node it rests on, or give or pick what it makes.
 */
function withAnsweredRounds(run: RunView, input: RunInput, newest: NewestByNode): RunView {
  const answeredAt = (node: RunNodeId): number => {
    if (node !== "identity-frame" && node !== "core-idea") return -Infinity;
    const is = input.standings[node];
    const own = node === "identity-frame" && is === "changed" && input.kept?.has(node) === true;
    const entry = newest[node];
    return is === "person" || own || entry === null ? -Infinity : Date.parse(entry.createdAt);
  };
  const newestAt = (nodes: readonly (keyof NewestByNode)[]) =>
    Math.max(
      ...nodes.map((node) => {
        const entry = newest[node];
        return entry === null ? -Infinity : Date.parse(entry.createdAt);
      }),
    );
  const ownAnsweredAt: Partial<Record<RunStepId, number>> = {
    color: newestAt(["identity-frame", "core-idea", "color"]),
    verbal: newestAt(["identity-frame", "core-idea", ...VERBAL_NODES]),
  };
  return {
    ...run,
    steps: run.steps.map((step) => {
      const claim = input.events.filter((e) => e.kind === "claimed" && e.step === step.id).at(-1);
      const answered =
        ownAnsweredAt[step.id] ?? Math.max(...RUN_STEPS[step.id].fills.map(answeredAt));
      return step.state === "filled" && claim !== undefined && claim.at <= answered
        ? { ...step, reason: null, retryAt: null }
        : step;
    }),
  };
}

/** When what each node of a paid step holds was saved: its newest answer or its newest draft. */
function savedAtOf(
  saved: SavedBusiness,
  newest: NewestByNode,
  drafts: Record<Exclude<RunStepId, "logo">, { createdAt?: string } | null>,
): NonNullable<RunInput["savedAt"]> {
  const latest = (...rows: Array<{ createdAt?: string } | null | undefined>) =>
    Math.max(
      ...rows.map((row) => (row?.createdAt == null ? -Infinity : Date.parse(row.createdAt))),
    );
  return {
    positioning: latest(saved.positioning?.choice, drafts.positioning),
    "identity-frame": latest(newest["identity-frame"], drafts.brand),
    "core-idea": latest(newest["core-idea"], drafts.brand),
    verbal: latest(...VERBAL_NODES.map((node) => newest[node]), drafts.verbal),
    color: latest(newest.color, drafts.color),
    "logo-mark": latest(saved.logo?.picked, saved.logo?.newest),
  };
}

/**
 * A round asked for over a picked logo that gave nothing keeps its reason until the next press or
 * pick (ORV-374 D35). The engine says no reason where every node is the person's, so it is read as
 * for a draft, and only for a claim made after the pick. An older claim says none.
 */
function withPickedRound(run: RunView, input: RunInput, picked: StoredLogoPick | null): RunView {
  if (picked === null) return run;
  const last = input.events.filter((e) => e.kind === "claimed" && e.step === "logo").at(-1);
  if (last?.kind !== "claimed") return run;
  // A pick settles every round before it, also once that logo is out of date.
  const { reason, retryAt } =
    last.at <= Date.parse(picked.createdAt)
      ? { reason: null, retryAt: null }
      : runStepStateOf(RUN_STEPS.logo, {
          ...input,
          standings: { ...input.standings, "logo-mark": "draft" },
        });
  return {
    ...run,
    steps: run.steps.map((s) =>
      s.id === "logo" && s.state === "filled" ? { ...s, reason, retryAt } : s,
    ),
  };
}

/**
 * The view's `draft`, `draftAgain`, `draw` and `again` are exactly the ones a press can claim: none of a step that
 * is held (`runStepHeld`, review R1), and a `draft` or `draw` on each empty node of a step that
 * failed and is not held (review R6), also where the marks alone would block the node.
 */
function withOffered(view: BusinessView, input: RunInput): BusinessView {
  const stepOf = (id: RunNodeId) =>
    RUN_STEP_IDS.find((s) => (RUN_STEPS[s].fills as readonly RunNodeId[]).includes(id));
  const offered = <N extends FoundationNode | BusinessView["positioning"]>(
    node: N,
    id: RunNodeId,
  ): N => {
    const step = stepOf(id);
    if (step === undefined) return node;
    const control = step === "logo" ? "draw" : "draft";
    const controls = node.controls as readonly string[];
    if (runStepHeld(RUN_STEPS[step], input)) {
      return {
        ...node,
        controls: controls.filter((c) => c !== control && c !== "draftAgain"),
        standing: { ...node.standing, again: null },
      };
    }
    const retry =
      node.standing.is === "none" &&
      !controls.includes(control) &&
      runStepStateOf(RUN_STEPS[step], input).state === "failed";
    return retry ? { ...node, controls: [control, ...controls] } : node;
  };
  return {
    ...view,
    positioning: offered(view.positioning, "positioning"),
    foundation: view.foundation.map((n) => offered(n, n.id)),
  };
}
