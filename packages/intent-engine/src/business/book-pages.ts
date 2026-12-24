/**
 * The record of the 51 page Brand Book (ORV-361 spec v2, `book-look-2`): one list of records,
 * `BOOK_PAGES`, read against the one `BusinessView` the board is drawn from. It holds the pages of
 * this card; a later page is one more record, and nothing counts on the number of them. A page's
 * number is its place in the list. Pure: no model, no clock, no random source, and keys and values
 * only, never resolved text. A reading by AI is never read here: a page takes the person's answers
 * alone. It stands beside the older `brand-book.ts`, which reads its rules from this file.
 */

import { auditLineup, type HueFamily } from "../color-audit";
import type { ImageMediaType } from "../openrouter-image";
import type { PersonalityAxis } from "../knowledge";
import type { BrandPalette } from "./brand-color";
import {
  bookColourOf,
  bookContrast,
  bookRatioOf,
  bookThemeOf,
  bookVerdictOf,
  type BookCarried,
  type BookTheme,
  type BookVerdict,
} from "./book-paint";
import type { LogoTypeOutcome } from "./expression";
import { type AxisPoint, MARK_NUMBERS, type MarkRef } from "./foundation-marks";
import { TYPOGRAPHY_RULE } from "./guidebook";
import { LOGO_PROMPT_VERSION } from "./logo-image";
import { logoIdeasOf, logoLetterOf, type LogoIdea } from "./logo-prompt";
import type { BusinessFieldId, BusinessNodeId } from "./place";
import type { RunGate } from "./run";
import type { Standing } from "./standing";
import type { BusinessView, FoundationNode, LogoMarkPick } from "./view";

/** A node of the board a page rests on, or a button opens. */
export type BookNode = BusinessNodeId | FoundationNode["id"];
/** A node a page can rest on: positioning and the foundation nodes. */
export type BookPageNode = "positioning" | FoundationNode["id"];
export type BookMark = "draft" | "check" | "open" | "skipped" | null;
/** `plain-label-1`: who made it. */
export type BookBy = "own" | "choice" | "picked" | "ai" | "rules" | "form";
export type BookScript = "thai-latin" | "thai" | "latin";
export type BookTypeface = {
  face: "anuphan" | "sarabun" | "inter";
  role: "headingThai" | "readingThai" | "latin" | "latinOnly";
  sample: "thai" | "thaiOnly" | "latin";
};

/** A part of the book in its sources: a node, or the business answers together. */
export type BookPart = { node: BookPageNode | "answers"; page: number };
/** Who made what, with the rule and model ids. `by` null holds what is not there yet. */
export type BookMakers = Array<{ by: BookBy | null; parts: BookPart[]; ids: string[] }>;

const GATES: readonly RunGate[] = ["positioning", "core-idea"];

export function bookNodeOf<I extends FoundationNode["id"]>(
  view: BusinessView,
  id: I,
): Extract<FoundationNode, { id: I }> {
  const node = view.foundation.find((n): n is Extract<FoundationNode, { id: I }> => n.id === id);
  if (node === undefined) throw new Error(`brand book: the view has no ${id}`);
  return node;
}

/** A node's main value as the book shows it, the draft standing in; null when it is not there. */
export function bookValuesOf(view: BusinessView) {
  const name = bookNodeOf(view, "name");
  const idea = bookNodeOf(view, "core-idea");
  const identity = bookNodeOf(view, "identity-frame");
  const logo = bookNodeOf(view, "logo-mark");
  const logoType = bookNodeOf(view, "logo-type");
  const color = bookNodeOf(view, "color");
  const typography = bookNodeOf(view, "typography");
  const architecture = bookNodeOf(view, "architecture");
  const positioning = view.positioning;
  const unsettled = (standing: Standing) => standing.is === "draft" || standing.is === "changed";

  const draftedPersonality =
    unsettled(identity.standing) && identity.draft !== null
      ? {
          person: identity.draft.words.join(", "),
          never: identity.draft.never,
          points: identity.draft.points,
        }
      : null;
  return {
    name: name.name ?? name.drafted,
    "core-idea":
      idea.statement?.text ??
      (unsettled(idea.standing) ? (idea.options?.items[0]?.statement ?? null) : null),
    positioning: positioning.skipped
      ? null
      : (positioning.statement?.text ?? positioning.options?.items[0]?.statement ?? null),
    "identity-frame":
      identity.axes === null
        ? draftedPersonality
        : { person: identity.person, never: identity.never, points: identity.axes },
    architecture:
      architecture.subBrands === true
        ? ("notInVersion" as const)
        : (architecture.value ?? architecture.drafted) === null
          ? null
          : ("single" as const),
    "logo-mark": logo.pick ?? logo.drafted,
    "logo-type": logoType.decision ?? logoType.drafted,
    color: bookColourOf(color.carried),
    typography: typography.faces ?? typography.drafted,
  };
}
export type BookValues = ReturnType<typeof bookValuesOf>;
type Values = BookValues;
type PartNode = keyof Values & BookPageNode;

type Held = { standing: Standing; skipped: boolean; restsOn: MarkRef[] };

export function bookHeldOf(view: BusinessView, node: BookNode): Held {
  if (node === "positioning") {
    const { standing, skipped } = view.positioning;
    return { standing, skipped, restsOn: [] };
  }
  const found = view.foundation.find((n) => n.id === node);
  if (found === undefined) throw new Error(`brand book: the view has no ${node}`);
  return {
    standing: found.standing,
    skipped: found.result.status === "open" && found.result.skipped,
    restsOn: found.restsOn,
  };
}

/** Who made a node's value, by `plain-label-1`; null when the view does not say. */
export function bookByOf(view: BusinessView, node: PartNode): BookBy | null {
  if (node === "color") {
    const carried: BookCarried | null = bookNodeOf(view, "color").carried;
    const from = carried?.from;
    return from === "picked"
      ? "picked"
      : from === "draft"
        ? "ai"
        : from === "own"
          ? "choice"
          : "rules";
  }
  const { by } = bookHeldOf(view, node).standing;
  if (by !== "person") return by;
  const worded = (label: string | undefined): BookBy =>
    label === "business.positioning.by.own" ? "own" : "picked";
  switch (node) {
    case "name":
      return "own";
    case "positioning": {
      const statement = view.positioning.statement;
      // A stale statement's label no longer says whose words it was, and it claims none.
      if (statement?.label === "business.positioning.stale") {
        return statement.modelId === null ? null : "picked";
      }
      return worded(statement?.label);
    }
    case "identity-frame":
      return worded(bookNodeOf(view, "identity-frame").by?.label);
    case "core-idea":
      return worded(bookNodeOf(view, "core-idea").statement?.label);
    case "logo-mark":
      return "picked";
    default:
      return "choice";
  }
}

/** The rule ids and model ids of a part. */
function idsOf(view: BusinessView, node: PartNode): string[] {
  const of = (...ids: Array<string | null | undefined>) => ids.filter((id): id is string => !!id);
  switch (node) {
    case "name":
      return [];
    case "core-idea": {
      const { statement, options } = bookNodeOf(view, "core-idea");
      return of(statement === null ? options?.modelId : statement.modelId);
    }
    case "positioning": {
      const { statement, options } = view.positioning;
      return of(statement === null ? options?.modelId : statement.modelId);
    }
    case "identity-frame": {
      const { by, draft } = bookNodeOf(view, "identity-frame");
      return of(by === null ? draft?.modelId : by.modelId);
    }
    case "logo-mark": {
      const { pick, drafted } = bookNodeOf(view, "logo-mark");
      return of((pick ?? drafted)?.modelId);
    }
    case "architecture": {
      const { value, drafted } = bookNodeOf(view, "architecture");
      return of((value ?? drafted)?.rule);
    }
    case "logo-type": {
      const { decision, drafted } = bookNodeOf(view, "logo-type");
      return of((decision ?? drafted)?.rule);
    }
    case "color": {
      const { decisions, drafted, carried } = bookNodeOf(view, "color");
      const held: BookCarried | null = carried;
      // The rules decided the colour, or a person or a model did: then no rule id is its reason.
      if (held?.from !== "rules" && held?.from !== "candidate") return of(held?.modelId);
      return of(
        ...(["signature", "neutral", "canvas"] as const).map(
          (key) => (decisions?.[key] ?? drafted?.[key])?.rule,
        ),
      );
    }
    case "typography":
      return [TYPOGRAPHY_RULE];
  }
}

/** The state of a page, by the table of section 3: the first line that fits. */
export function bookStateOf(view: BusinessView, values: Values, nodes: readonly BookPageNode[]) {
  const main: BookPageNode | undefined = nodes[0];
  const none = { mark: null, by: null, waitsFor: [], opens: null } as const;
  if (main === undefined) return { ...none, waitsFor: [] };
  const held = nodes.map((node) => ({ node, ...bookHeldOf(view, node) }));
  if (values[main] === null) {
    const mark: BookMark = held[0]?.skipped === true ? "skipped" : "open";
    return { mark, by: null, waitsFor: [], opens: main };
  }
  const waits = new Set<BookNode>(held.flatMap((n) => n.standing.waitsFor));
  for (const n of held) if (n.standing.is === "draft") waits.add(n.node);
  // With nothing else to name, the skipped steps the page rests on are what waits.
  if (waits.size === 0) {
    for (const ref of held
      .flatMap((n) => n.restsOn)
      .sort((a, b) => MARK_NUMBERS[a] - MARK_NUMBERS[b])) {
      waits.add(ref);
    }
  }
  const gates = GATES.filter((gate) => waits.has(gate));
  const waitsFor = [...gates, ...[...waits].filter((n) => !(gates as BookNode[]).includes(n))];
  const by = bookByOf(view, main);
  const changed = held.find((n) => n.standing.is === "changed");
  if (changed) return { mark: "check" as const, by, waitsFor, opens: changed.node };
  const [first] = waitsFor;
  if (first !== undefined) return { mark: "draft" as const, by, waitsFor, opens: first };
  return { ...none, by, waitsFor };
}

export const BOOK_ANSWERS = {
  offer: ["business-core", "business-core.offer"],
  customers: ["audience", "audience.customers"],
  problem: ["audience", "audience.problem"],
  alternatives: ["competitive-frame", "competitive-frame.alternatives"],
  value: ["positioning", "positioning.value"],
  industry: ["situation", "situation.industry"],
  website: ["situation", "situation.website"],
} as const satisfies Record<string, readonly [BusinessNodeId, BusinessFieldId]>;

/** The person's own words for a field, never a reading of them. */
export function bookAnswerOf(view: BusinessView, key: keyof typeof BOOK_ANSWERS): string | null {
  const [node, field] = BOOK_ANSWERS[key];
  const found = view.nodes.find((n) => n.id === node)?.fields.find((f) => f.field === field);
  return found?.answer?.text ?? null;
}

/** The families of the typefaces in the order the type pages show them, Thai first. */
export function bookFacesOf(
  faces: NonNullable<BookValues["typography"]>,
  script: BookScript,
): BookTypeface[] {
  const held = new Set([...faces.display, ...faces.reading].map((face) => face.id));
  const thai = script === "thai" ? "thaiOnly" : "thai";
  const rows: BookTypeface[] = [
    { face: "anuphan", role: "headingThai", sample: thai },
    { face: "sarabun", role: "readingThai", sample: thai },
    { face: "inter", role: script === "latin" ? "latinOnly" : "latin", sample: "latin" },
  ];
  return rows.filter((row) => held.has(row.face));
}

/** The scripts the typefaces write; both while there are none. */
export function bookScriptOf(faces: BookValues["typography"]): BookScript {
  if (faces === null) return "thai-latin";
  const held = [...faces.display, ...faces.reading].map((face) => face.id);
  if (!held.includes("inter")) return "thai";
  return held.every((id) => id === "inter") ? "latin" : "thai-latin";
}

/** The order of the groups of the sources. */
const MAKER_ORDER = ["own", "choice", "form", "picked", "ai", "rules", null] as const;

export function bookMakersOf(
  view: BusinessView,
  values: BookValues,
  parts: readonly BookPart[],
): BookMakers {
  const made = parts.map((part) => {
    if (part.node === "answers") return { part, by: "own" as const, ids: [] };
    if (values[part.node] === null) return { part, by: null, ids: [] };
    return { part, by: bookByOf(view, part.node), ids: idsOf(view, part.node) };
  });
  return MAKER_ORDER.flatMap((by) => {
    const of = made.filter((m) => m.by === by);
    if (of.length === 0) return [];
    // A person's own words and choices have no id, so theirs is empty.
    const ids = [...new Set(of.flatMap((m) => m.ids))];
    return [{ by, parts: of.map((m) => ({ ...m.part })), ids }];
  });
}

export type BookSection = "brand" | "logo" | "colourType";
/** The chapters that hold a page, in the order of the book. In use joins with its first page. */
export const BOOK_SECTIONS: readonly BookSection[] = ["brand", "logo", "colourType"];

/** The name of a page's ground in the prototype (ORV-323 design section 2.4). */
export type BookGround =
  "cover" | "panels" | "open" | "open-1" | "open-2" | "ink" | "paper" | "violet" | "board";

export type BookSheetId =
  | "cover"
  | "contents"
  | "brandOpener"
  | "idea"
  | "name"
  | "market"
  | "positioning"
  | "audience"
  | "personality"
  | "logoOpener"
  | "logoIdea"
  | "primary"
  | "grounds"
  | "doNot"
  | "history"
  | "colourOpener"
  | "colours"
  | "why"
  | "reads"
  | "onDark"
  | "colourRules"
  | "typefaces"
  | "typeSizes"
  | "thaiLatin"
  | "notTested";

/** A logo picture, read through the draft route by its id. */
export type BookLogo = {
  draftId: string;
  modelId: string;
  mediaType: ImageMediaType;
  logoType: LogoTypeOutcome["type"];
  /** False for the draft the run carried forward. */
  picked: boolean;
};

/** `brand-palette-1` as the board holds it; a part it does not hold is null. */
export type BookPalette = Pick<BrandPalette, "greys" | "background"> & {
  signature: { light: string; dark: string };
  onSignature: BrandPalette["onSignature"] | null;
};

export type BookReadId =
  | "onSignature"
  | "textOnBackground"
  | "signatureOnBackground"
  | "onSignatureDark"
  | "textOnBackgroundDark"
  | "signatureOnBackgroundDark";

export type BookReadPair = {
  id: BookReadId;
  fg: string;
  bg: string;
  /** Two decimals, cut. */
  ratio: number;
  verdict: BookVerdict;
};

type Lineup = Array<{ name: string; hex: string; family: HueFamily }>;

/** A logo that is the name alone gets no invented symbol: the name stands where it would. */
type BookSymbol = { symbol: BookLogo | null; nameAlone: boolean };

/** One arm for each page. Every string is a value of the board or a key, never a sentence of ours. */
export type BookSheetValue =
  | { page: "cover"; name: string; logo: BookLogo | null; nameAlone: boolean }
  | { page: "contents" }
  | ({ page: "brandOpener" } & BookSymbol)
  | ({ page: "logoOpener" } & BookSymbol)
  | {
      page: "idea";
      idea: string;
      remember: string | null;
      offer: string | null;
      industry: string | null;
    }
  | { page: "name"; name: string; architecture: "single" | "notInVersion" | null }
  | {
      page: "market";
      alternatives: string | null;
      industry: string | null;
      /** The competitors' colours the person gave; `[]` with none. */
      lineup: Lineup;
      crowded: HueFamily[];
      lineupThin: boolean;
      /** The brand's own dot, with how many of the lineup share its family. */
      own: { hex: string; family: HueFamily; sharing: number | null } | null;
    }
  | {
      page: "positioning";
      statement: string;
      customers: string | null;
      problem: string | null;
      alternatives: string | null;
      value: string | null;
    }
  | { page: "audience"; customers: string | null; problem: string | null; value: string | null }
  | {
      page: "personality";
      words: string | null;
      never: string | null;
      points: Array<{ axis: PersonalityAxis; point: AxisPoint }>;
    }
  | {
      page: "logoIdea";
      logo: BookLogo;
      /** Null for a picture drawn before its brief was kept. */
      idea: LogoIdea | null;
      letter: string | null;
      /** The words of the frame the picture was drawn from, not of today's board. */
      name: string;
      coreIdea: string | null;
      offer: string | null;
    }
  | {
      page: "primary";
      logo: BookLogo;
      reasons: LogoTypeOutcome["reasons"];
    }
  | {
      page: "grounds";
      logo: BookLogo;
      /** The colour the picture was drawn with; null for black on white. */
      drawnColour: string | null;
    }
  | { page: "doNot"; logo: BookLogo; name: string }
  | {
      page: "history";
      drafts: Array<{
        id: string;
        mediaType: ImageMediaType;
        idea: LogoIdea | null;
      }>;
      pickedId: string | null;
      carriedId: string | null;
      /** The picked picture, which may be of an older round than `drafts`. */
      logo: BookLogo | null;
    }
  | { page: "colourOpener"; name: string; script: BookScript }
  | { page: "colours"; palette: BookPalette; name: string | null }
  | {
      page: "why";
      from: BookCarried["from"];
      palette: BookPalette;
      name: string | null;
      reason: string | null;
      /** The person's words the offer starts from, while its draft is read. */
      quote: { labelKey: string; text: string } | null;
      neutral: string | null;
      canvas: string | null;
      points: { warm: AxisPoint; premium: AxisPoint } | null;
    }
  | { page: "reads"; pairs: BookReadPair[] }
  | {
      page: "onDark";
      palette: BookPalette;
      name: string;
      idea: string | null;
      offer: string | null;
    }
  | {
      page: "colourRules";
      palette: BookPalette;
      /** Text on the signature, measured; null with no value of it. */
      ratio: number | null;
      /** Close to the status colours of an app. */
      status: boolean;
    }
  | { page: "typefaces"; rows: BookTypeface[]; script: BookScript }
  | {
      page: "typeSizes";
      rows: BookTypeface[];
      name: string;
      idea: string | null;
      offer: string | null;
    }
  | {
      page: "thaiLatin";
      rows: BookTypeface[];
      script: BookScript;
      name: string;
      idea: string | null;
      statement: string | null;
      offer: string | null;
    }
  | {
      page: "notTested";
      hasLogo: boolean;
      /** Measured, not passed: the pairs of page `reads`; `[]` with no colour. */
      ratios: BookReadPair[];
      /** Null when the competitors' colours were not compared. */
      compared: "pass" | "fail" | null;
    };

type Context = {
  view: BusinessView;
  values: BookValues;
  /** The working name, else the project's name. */
  name: string;
};

type Read = {
  value: BookSheetValue;
  /** The nodes whose value the page shows now; else those of the record that hold one. */
  shows?: readonly BookPageNode[];
  /** The step that fills an empty part, when no mark opens another. */
  opens?: BookNode | null;
};

export type BookPageRecord = {
  id: BookSheetId;
  /** The number of the same page in the 51 page prototype. */
  proto: number;
  section: BookSection | null;
  opener?: true;
  ground: BookGround;
  /** The nodes the page rests on, the one that holds its main value first. */
  nodes: readonly BookPageNode[];
  /** The step that fills the page while it is empty. */
  asks: BookNode | null;
  /** The page an empty one waits for. */
  after?: BookSheetId;
  /** The main value is the person's answers in the form. */
  own?: true;
  /** Null while the board holds nothing for the page. */
  read: (context: Context) => Read | null;
};

const answersOf = <K extends keyof typeof BOOK_ANSWERS>(view: BusinessView, ...keys: K[]) =>
  Object.fromEntries(keys.map((key) => [key, bookAnswerOf(view, key)])) as Record<K, string | null>;

const artOf = (pick: LogoMarkPick, picked: boolean): BookLogo => ({
  draftId: pick.draftId,
  modelId: pick.modelId,
  mediaType: pick.mediaType,
  logoType: pick.frame.logoType,
  picked,
});

/** The picture that goes on: the pick, else the carried draft. */
function logoOf({ view, values }: Context) {
  const held = values["logo-mark"];
  if (held === null) return null;
  return { held, art: artOf(held, bookNodeOf(view, "logo-mark").pick !== null) };
}

const nameAloneOf = (context: Context): boolean =>
  (logoOf(context)?.art.logoType ?? context.values["logo-type"]?.type) === "wordmark";

const symbolOf =
  (page: "brandOpener" | "logoOpener") =>
  (context: Context): Read => {
    const nameAlone = nameAloneOf(context);
    const symbol = nameAlone ? null : (logoOf(context)?.art ?? null);
    return {
      value: { page, symbol, nameAlone },
      shows: symbol === null ? [] : ["logo-mark"],
    };
  };

const ideaOf = (frame: LogoMarkPick["frame"], version: string, variation: number) =>
  version === LOGO_PROMPT_VERSION ? (logoIdeasOf(frame)[variation] ?? null) : null;

/** The colour the pages list, from the carried colour of the view. */
function paletteOf({ view, values }: Context): BookPalette | null {
  const colour = values.color;
  if (colour === null) return null;
  const held = bookNodeOf(view, "color").carried?.palette ?? null;
  return {
    signature: { light: colour.light, dark: colour.dark },
    onSignature: held?.onSignature ?? null,
    greys: held?.greys ?? null,
    background: held?.background ?? null,
  };
}

/** A palette with no grey or background sends the person to the step that decides them. */
const opensPersonality = (palette: BookPalette): BookNode | null =>
  palette.background === null ? "identity-frame" : null;

/** The pairs of `reads`, only those whose two values the board holds. */
function readPairsOf(palette: BookPalette): BookReadPair[] {
  const { signature, onSignature, greys, background } = palette;
  return (
    [
      ["onSignature", onSignature?.light, signature.light],
      ["textOnBackground", greys?.primary.light, background?.light],
      ["signatureOnBackground", signature.light, background?.light],
      ["onSignatureDark", onSignature?.dark, signature.dark],
      ["textOnBackgroundDark", greys?.primary.dark, background?.dark],
      ["signatureOnBackgroundDark", signature.dark, background?.dark],
    ] as const
  ).flatMap(([id, fg, bg]) => {
    if (fg === undefined || bg === undefined) return [];
    const ratio = bookRatioOf(bookContrast(fg, bg));
    return [{ id, fg, bg, ratio, verdict: bookVerdictOf(ratio) }];
  });
}

/** A page that shows the colour: empty with none, then `make` reads it. */
const colourPage =
  (make: (palette: BookPalette, context: Context) => Read | null) =>
  (context: Context): Read | null => {
    const palette = paletteOf(context);
    return palette === null ? null : make(palette, context);
  };

/** A page that shows the typefaces. */
const typePage =
  (make: (rows: BookTypeface[], script: BookScript, context: Context) => BookSheetValue) =>
  (context: Context): Read | null => {
    const faces = context.values.typography;
    if (faces === null) return null;
    const script = bookScriptOf(faces);
    return { value: make(bookFacesOf(faces, script), script, context) };
  };

/** The pages of this card, in the order of the book. */
export const BOOK_PAGES: readonly BookPageRecord[] = [
  {
    id: "cover",
    proto: 1,
    section: null,
    ground: "cover",
    nodes: ["name", "logo-mark"],
    asks: "name",
    read: (context) => {
      const { name } = context.values;
      if (name === null) return null;
      const logo = logoOf(context)?.art ?? null;
      return { value: { page: "cover", name, logo, nameAlone: nameAloneOf(context) } };
    },
  },
  {
    id: "contents",
    proto: 2,
    section: null,
    ground: "panels",
    nodes: [],
    asks: null,
    read: () => ({ value: { page: "contents" } }),
  },
  {
    id: "brandOpener",
    proto: 3,
    section: "brand",
    opener: true,
    ground: "open",
    nodes: ["logo-mark"],
    asks: null,
    read: symbolOf("brandOpener"),
  },
  {
    id: "idea",
    proto: 4,
    section: "brand",
    ground: "open",
    nodes: ["core-idea"],
    asks: "core-idea",
    read: ({ view, values }) => {
      const idea = values["core-idea"];
      if (idea === null) return null;
      const { remember } = bookNodeOf(view, "core-idea");
      return { value: { page: "idea", idea, remember, ...answersOf(view, "offer", "industry") } };
    },
  },
  {
    id: "name",
    proto: 5,
    section: "brand",
    ground: "panels",
    nodes: ["name", "architecture"],
    asks: "name",
    read: ({ values }) =>
      values.name === null
        ? null
        : { value: { page: "name", name: values.name, architecture: values.architecture } },
  },
  {
    id: "market",
    proto: 6,
    section: "brand",
    ground: "ink",
    nodes: ["color"],
    asks: "competitive-frame",
    own: true,
    read: ({ view, values }) => {
      const color = bookNodeOf(view, "color");
      const { alternatives, industry } = answersOf(view, "alternatives", "industry");
      if (alternatives === null && color.lineup === null) return null;
      const carried = color.carried;
      const own =
        values.color === null || carried === null
          ? null
          : {
              hex: values.color.light,
              family: carried.family,
              sharing:
                carried.crowd?.result === "not-run" ? null : (carried.crowd?.entries ?? null),
            };
      return {
        value: {
          page: "market",
          alternatives,
          industry,
          lineup: color.lineup === null ? [] : auditLineup(color.lineup).entries,
          crowded: color.crowded ?? [],
          lineupThin: color.lineupThin !== null,
          own,
        },
        opens: alternatives === null ? "competitive-frame" : own === null ? "color" : null,
      };
    },
  },
  {
    id: "positioning",
    proto: 7,
    section: "brand",
    ground: "open-1",
    nodes: ["positioning"],
    asks: "positioning",
    read: ({ view, values }) =>
      values.positioning === null
        ? null
        : {
            value: {
              page: "positioning",
              statement: values.positioning,
              ...answersOf(view, "customers", "problem", "alternatives", "value"),
            },
          },
  },
  {
    id: "audience",
    proto: 8,
    section: "brand",
    ground: "paper",
    nodes: [],
    asks: "audience",
    own: true,
    read: ({ view }) => {
      const said = answersOf(view, "customers", "problem", "value");
      const empty = (["customers", "problem", "value"] as const).filter((k) => said[k] === null);
      const [first] = empty;
      if (empty.length === 3) return null;
      return {
        value: { page: "audience", ...said },
        opens: first === undefined ? null : BOOK_ANSWERS[first][0],
      };
    },
  },
  {
    id: "personality",
    proto: 11,
    section: "brand",
    ground: "paper",
    nodes: ["identity-frame"],
    asks: "identity-frame",
    read: ({ values }) => {
      const held = values["identity-frame"];
      if (held === null) return null;
      const { person: words, never, points } = held;
      return {
        value: {
          page: "personality",
          words,
          never,
          points: points.map(({ axis, point }) => ({ axis, point })),
        },
      };
    },
  },
  {
    id: "logoOpener",
    proto: 14,
    section: "logo",
    opener: true,
    ground: "open-1",
    nodes: ["logo-mark"],
    asks: null,
    read: symbolOf("logoOpener"),
  },
  {
    id: "logoIdea",
    proto: 15,
    section: "logo",
    ground: "ink",
    nodes: ["logo-mark"],
    asks: "logo-mark",
    read: (context) => {
      const logo = logoOf(context);
      if (logo === null) return null;
      const { frame, promptVersion, variation } = logo.held;
      return {
        value: {
          page: "logoIdea",
          logo: logo.art,
          idea: ideaOf(frame, promptVersion, variation),
          letter: logoLetterOf(frame.name),
          name: frame.name,
          coreIdea: frame.coreIdea.skipped ? null : frame.coreIdea.statement,
          offer: frame.offer ?? null,
        },
      };
    },
  },
  {
    id: "primary",
    proto: 16,
    section: "logo",
    ground: "paper",
    nodes: ["logo-mark", "logo-type"],
    asks: "logo-mark",
    read: (context) => {
      const logo = logoOf(context);
      if (logo === null) return null;
      const reasons = [...(context.values["logo-type"]?.reasons ?? [])];
      return { value: { page: "primary", logo: logo.art, reasons } };
    },
  },
  {
    id: "grounds",
    proto: 18,
    section: "logo",
    ground: "panels",
    nodes: ["logo-mark"],
    asks: "logo-mark",
    after: "primary",
    read: (context) => {
      const logo = logoOf(context);
      if (logo === null) return null;
      const drawnColour = logo.held.frame.colour ?? null;
      return {
        value: { page: "grounds", logo: logo.art, drawnColour },
        opens: context.values.color === null ? "color" : null,
      };
    },
  },
  {
    id: "doNot",
    proto: 22,
    section: "logo",
    ground: "panels",
    nodes: ["logo-mark"],
    asks: "logo-mark",
    after: "primary",
    read: (context) => {
      const logo = logoOf(context);
      if (logo === null) return null;
      return { value: { page: "doNot", logo: logo.art, name: logo.held.frame.name } };
    },
  },
  {
    id: "history",
    proto: 23,
    section: "logo",
    ground: "ink",
    nodes: ["logo-mark"],
    asks: "logo-mark",
    read: (context) => {
      const { round, pick, drafted } = bookNodeOf(context.view, "logo-mark");
      if (round === null || round.drafts.length === 0) return null;
      return {
        value: {
          page: "history",
          drafts: round.drafts.map(({ id, mediaType, variation }) => ({
            id,
            mediaType,
            idea: ideaOf(round.frame, round.promptVersion, variation),
          })),
          pickedId: pick?.draftId ?? null,
          carriedId: drafted?.draftId ?? null,
          logo: pick === null ? null : artOf(pick, true),
        },
      };
    },
  },
  {
    id: "colourOpener",
    proto: 26,
    section: "colourType",
    opener: true,
    ground: "open-2",
    nodes: [],
    asks: null,
    read: ({ name, values }) => ({
      value: { page: "colourOpener", name, script: bookScriptOf(values.typography) },
    }),
  },
  {
    id: "colours",
    proto: 27,
    section: "colourType",
    ground: "paper",
    nodes: ["color"],
    asks: "color",
    read: colourPage((palette, { values }) => ({
      value: { page: "colours", palette, name: values.color?.name ?? null },
      opens: opensPersonality(palette),
    })),
  },
  {
    id: "why",
    proto: 28,
    section: "colourType",
    ground: "board",
    nodes: ["color", "identity-frame"],
    asks: "color",
    after: "colours",
    read: colourPage((palette, { view, values }) => {
      const color = bookNodeOf(view, "color");
      const offer = color.offers?.items.find((item) => item.hex === palette.signature.light);
      const drafted = values["identity-frame"]?.points;
      const points =
        color.points ??
        (drafted === undefined
          ? null
          : Object.fromEntries(drafted.map(({ axis, point }) => [axis, point])));
      return {
        value: {
          page: "why",
          from: color.carried?.from ?? "own",
          palette,
          name: values.color?.name ?? null,
          reason: values.color?.reason ?? null,
          quote: offer?.quote ?? null,
          neutral: (color.decisions?.neutral ?? color.drafted?.neutral)?.value ?? null,
          canvas: (color.decisions?.canvas ?? color.drafted?.canvas)?.value ?? null,
          points:
            points?.warm === undefined || points.premium === undefined
              ? null
              : { warm: points.warm, premium: points.premium },
        },
        opens: opensPersonality(palette),
      };
    }),
  },
  {
    id: "reads",
    proto: 29,
    section: "colourType",
    ground: "panels",
    nodes: ["color"],
    asks: "color",
    after: "colours",
    read: colourPage((palette) => {
      const pairs = readPairsOf(palette);
      return pairs.length === 0
        ? null
        : { value: { page: "reads", pairs }, opens: opensPersonality(palette) };
    }),
  },
  {
    id: "onDark",
    proto: 30,
    section: "colourType",
    ground: "ink",
    nodes: ["color", "core-idea", "name"],
    asks: "color",
    after: "colours",
    read: colourPage((palette, { view, values, name }) => ({
      value: {
        page: "onDark",
        palette,
        name,
        idea: values["core-idea"],
        offer: bookAnswerOf(view, "offer"),
      },
      opens: opensPersonality(palette),
    })),
  },
  {
    id: "colourRules",
    proto: 31,
    section: "colourType",
    ground: "panels",
    nodes: ["color"],
    asks: "color",
    after: "colours",
    read: colourPage((palette, { view }) => {
      const { onSignature, signature } = palette;
      return {
        value: {
          page: "colourRules",
          palette,
          ratio:
            onSignature === null
              ? null
              : bookRatioOf(bookContrast(onSignature.light, signature.light)),
          status: bookNodeOf(view, "color").carried?.status ?? false,
        },
        opens: opensPersonality(palette),
      };
    }),
  },
  {
    id: "typefaces",
    proto: 32,
    section: "colourType",
    ground: "panels",
    nodes: ["typography"],
    asks: "typography",
    read: typePage((rows, script) => ({ page: "typefaces", rows, script })),
  },
  {
    id: "typeSizes",
    proto: 33,
    section: "colourType",
    ground: "paper",
    nodes: ["typography", "core-idea"],
    asks: "typography",
    after: "typefaces",
    read: typePage((rows, _, { view, values, name }) => ({
      page: "typeSizes",
      rows,
      name,
      idea: values["core-idea"],
      offer: bookAnswerOf(view, "offer"),
    })),
  },
  {
    id: "thaiLatin",
    proto: 34,
    section: "colourType",
    ground: "ink",
    nodes: ["typography", "core-idea", "positioning"],
    asks: "typography",
    after: "typefaces",
    read: typePage((rows, script, { view, values, name }) => ({
      page: "thaiLatin",
      rows,
      script,
      name,
      idea: values["core-idea"],
      statement: values.positioning,
      offer: bookAnswerOf(view, "offer"),
    })),
  },
  {
    id: "notTested",
    proto: 51,
    section: null,
    ground: "paper",
    nodes: ["color"],
    asks: null,
    read: (context) => {
      const palette = paletteOf(context);
      const crowd = bookNodeOf(context.view, "color").carried?.crowd?.result;
      return {
        value: {
          page: "notTested",
          hasLogo: context.values["logo-mark"] !== null,
          ratios: palette === null ? [] : readPairsOf(palette),
          compared: crowd === undefined || crowd === "not-run" ? null : crowd,
        },
      };
    },
  },
];

export type BookSheet = Pick<BookPageRecord, "id" | "proto" | "section" | "ground"> & {
  n: number;
  mark: BookMark;
  by: BookBy | null;
  /** "Waits for your decision": the gates first. */
  waitsFor: BookNode[];
  /** The node of the page's button. */
  opens: BookNode | null;
  /** The page an empty one waits for; null on a page that holds its value. */
  after: BookSheetId | null;
  /** Null while the board holds nothing for the page: it stays on screen and is not printed. */
  value: BookSheetValue | null;
};

export type BookPages = {
  /** The working name, else the project's name. */
  name: string;
  theme: BookTheme;
  pages: BookSheet[];
  /** The pages that are there, by chapter. The opener is the chapter's first page. */
  contents: Array<{
    section: BookSection;
    opener: number;
    pages: Array<{ id: BookSheetId; n: number }>;
  }>;
  /** The pages that are there after the chapters. */
  closing: Array<{ id: BookSheetId; n: number }>;
  /** The pages that hold their value, in order: what print and the PDF hold. */
  print: BookSheetId[];
  /** The chapters that rest on something out of date, each with the node to open. */
  outOfDate: Array<{ section: BookSection; opens: BookNode }>;
  /** Drawn once at the end of the book: the rule and model ids stand nowhere else. */
  sources: BookMakers;
};

/** The page that shows each part, for the sources. */
const SHOWN_ON: ReadonlyArray<readonly [BookPart["node"], BookSheetId]> = [
  ["name", "name"],
  ["core-idea", "idea"],
  ["answers", "audience"],
  ["positioning", "positioning"],
  ["architecture", "name"],
  ["identity-frame", "personality"],
  ["logo-mark", "primary"],
  ["logo-type", "primary"],
  ["color", "colours"],
  ["typography", "typefaces"],
];

/** The state of a page: an empty one asks its step, else the rules of `bookStateOf`. */
function sheetOf(context: Context, record: BookPageRecord, n: number): BookSheet {
  const { view, values } = context;
  const { id, proto, section, ground, nodes, asks } = record;
  const head = { id, n, proto, section, ground };
  const read = record.read(context);
  if (read === null) {
    const skipped =
      asks !== null && asks in values && bookHeldOf(view, asks as BookPageNode).skipped;
    return {
      ...head,
      mark: skipped ? "skipped" : "open",
      by: null,
      waitsFor: [],
      opens: asks,
      after: record.after ?? null,
      value: null,
    };
  }
  const shows = read.shows ?? nodes.filter((node) => values[node] !== null);
  const state = bookStateOf(view, values, shows);
  return {
    ...head,
    ...state,
    by: record.own ? "own" : state.by,
    opens: state.opens ?? read.opens ?? null,
    after: null,
    value: read.value,
  };
}

export function bookPagesOf(view: BusinessView): BookPages {
  const values = bookValuesOf(view);
  const context: Context = { view, values, name: values.name ?? view.projectName };
  const pages = BOOK_PAGES.map((record, i) => sheetOf(context, record, i + 1));
  const there = pages.filter((p) => p.value !== null);
  const listed = (section: BookSection | null) =>
    there.filter((p) => p.section === section).map(({ id, n }) => ({ id, n }));
  const openers = new Set(BOOK_PAGES.filter((r) => r.opener).map((r) => r.id));
  const color = bookNodeOf(view, "color");
  return {
    name: context.name,
    theme: bookThemeOf(
      values.color,
      (color.decisions?.neutral ?? color.drafted?.neutral)?.value ?? null,
      (color.decisions?.canvas ?? color.drafted?.canvas)?.value ?? null,
    ),
    pages,
    contents: BOOK_SECTIONS.flatMap((section) => {
      const all = listed(section);
      const opener = all.find((p) => openers.has(p.id));
      if (opener === undefined) return [];
      return [{ section, opener: opener.n, pages: all.filter((p) => p !== opener) }];
    }),
    // The cover and the contents stand before the chapters and are not listed.
    closing: listed(null).filter((p) => p.id !== "cover" && p.id !== "contents"),
    print: there.map((p) => p.id),
    outOfDate: BOOK_SECTIONS.flatMap((section) => {
      const found = pages.find((p) => p.section === section && p.mark === "check");
      return found?.opens ? [{ section, opens: found.opens }] : [];
    }),
    sources: bookMakersOf(
      view,
      values,
      SHOWN_ON.map(([node, id]) => ({ node, page: pages.findIndex((p) => p.id === id) + 1 })),
    ),
  };
}
