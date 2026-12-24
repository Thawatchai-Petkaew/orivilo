/**
 * The record of the Brand Book (ORV-361 design sections 2, 3 and 14): 12 pages put together by
 * rules from the one `BusinessView` the board is drawn from. Pure: no model, no clock, no random
 * source. It holds keys, values and sizes only, never resolved text, so a language switch redraws
 * with no second load. A reading by AI is never read here: the business page takes the person's
 * answers alone. Who made it, and every state, are copied from the view.
 */

import type { ImageMediaType } from "../openrouter-image";
import type { PersonalityAxis } from "../knowledge";
import { bookAnswer, bookClamp, bookName, bookSet, bookWordsOf, type BookText } from "./book-fit";
import {
  BOOK_WHITE,
  bookColourOf,
  bookContrast,
  bookInkOn,
  bookNeedsEdge,
  bookNeutralOf,
  bookPaintOf,
  bookRatioOf,
  bookVerdictOf,
  type BookCarried,
  type BookColour,
  type BookPaint,
  type BookVerdict,
} from "./book-paint";
import type { LogoTypeOutcome } from "./expression";
import { type AxisPoint, MARK_NUMBERS, type MarkRef } from "./foundation-marks";
import { TYPOGRAPHY_RULE } from "./guidebook";
import type { BusinessFieldId, BusinessNodeId } from "./place";
import type { RunGate } from "./run";
import type { Standing } from "./standing";
import type { BusinessView, FoundationNode } from "./view";

export const BOOK_PAGE_IDS = [
  "cover",
  "idea",
  "business",
  "positioning",
  "personality",
  "logo",
  "grounds",
  "palette",
  "pairs",
  "faces",
  "atWork",
  "sources",
] as const;

export type BookPageId = (typeof BOOK_PAGE_IDS)[number];
export type BookChapter = "brand" | "logo" | "colour" | "type";
/** A node of the board a page rests on, or a button opens. */
export type BookNode = BusinessNodeId | FoundationNode["id"];
/** A node a page can rest on: positioning and the foundation nodes. */
export type BookPageNode = "positioning" | FoundationNode["id"];
export type BookMark = "draft" | "check" | "open" | "skipped" | null;
/** `plain-label-1`: who made it. */
export type BookBy = "own" | "choice" | "picked" | "ai" | "rules" | "form";

/**
 * The nodes a page rests on, the one that holds its main value first. The colour and the typefaces
 * a page is dressed in do not count: their own pages carry that mark.
 */
export const BOOK_NODES_OF: Readonly<Record<BookPageId, readonly BookPageNode[]>> = {
  cover: ["name"],
  idea: ["core-idea"],
  business: [],
  positioning: ["positioning", "architecture"],
  personality: ["identity-frame"],
  logo: ["logo-mark", "logo-type"],
  grounds: ["logo-mark"],
  palette: ["color"],
  pairs: ["color"],
  faces: ["typography"],
  atWork: ["typography", "core-idea", "positioning"],
  sources: [],
};

const HEADS: Readonly<Record<BookPageId, [code: string | null, chapter: BookChapter | null]>> = {
  cover: [null, null],
  idea: ["1.1", "brand"],
  business: ["1.2", "brand"],
  positioning: ["1.3", "brand"],
  personality: ["1.4", "brand"],
  logo: ["2.1", "logo"],
  grounds: ["2.2", "logo"],
  palette: ["3.1", "colour"],
  pairs: ["3.2", "colour"],
  faces: ["4.1", "type"],
  atWork: ["4.2", "type"],
  sources: [null, null],
};

export type BookScript = "thai-latin" | "thai" | "latin";

export type BookTone = {
  code: string;
  role: "main" | "onMain" | "background";
  hex: string;
  edge: boolean;
};
export type BookSide = { ground: string; ink: string; grey: string; tones: BookTone[] };

export type BookPair = {
  code: string;
  id: "onMain" | "mainOnWhite" | "mainOnDark" | "onBackground" | "greyOnBackground";
  fg: string;
  bg: string;
  ratio: number;
  verdict: BookVerdict;
  /** A line between the sample and the white of the page. */
  edge: boolean;
};

export type BookFaceRow = {
  code: string;
  face: "anuphan" | "sarabun" | "inter";
  role: "headingThai" | "readingThai" | "latin" | "latinOnly";
  sample: "thai" | "thaiOnly" | "latin";
};

export type BookScale = { axis: PersonalityAxis; point: AxisPoint; bold: "low" | "high" | null };

/** One arm for each page that shows a value; page 12 shows `makers`. */
export type BookValue =
  | { page: "cover"; name: BookText }
  | { page: "idea"; idea: BookText; remember: BookText | null }
  | {
      page: "business";
      offer: BookText | null;
      customers: BookText | null;
      problem: BookText | null;
      alternatives: BookText | null;
      value: BookText | null;
      industry: BookText | null;
      website: BookText | null;
    }
  | { page: "positioning"; statement: BookText; architecture: "single" | "notInVersion" | null }
  | {
      page: "personality";
      /** Words one on each line, or a sentence; both null with no words held. */
      words: BookText[] | null;
      sentence: BookText | null;
      never: BookText | null;
      scales: BookScale[];
    }
  | {
      page: "logo";
      draftId: string;
      modelId: string;
      mediaType: ImageMediaType;
      logoType: LogoTypeOutcome["type"] | null;
    }
  | {
      page: "grounds";
      draftId: string;
      modelId: string;
      mediaType: ImageMediaType;
      /** A line between the dark ground and the colour. */
      darkEdge: boolean;
    }
  | {
      page: "palette";
      light: BookSide;
      dark: BookSide;
      name: BookText | null;
      reason: BookText | null;
      script: BookScript;
    }
  | { page: "pairs"; rows: BookPair[]; script: BookScript }
  | { page: "faces"; rows: BookFaceRow[]; alone: boolean }
  | {
      page: "atWork";
      headline: BookText | null;
      subheading: BookText | null;
      reading: BookText | null;
      small: BookText | null;
    };

export type BookPage = {
  id: BookPageId;
  n: number;
  code: string | null;
  chapter: BookChapter | null;
  mark: BookMark;
  by: BookBy | null;
  /** "Waits for your decision": the gates first. */
  waitsFor: BookNode[];
  /** The node of the page's button. */
  opens: BookNode | null;
  value: BookValue | null;
};

/** A part of the book on page 12: a node, or the business answers together. */
export type BookPart = { node: BookPageNode | "answers"; page: number };

export type BrandBook = {
  /** The working name, else the project's name. */
  name: string;
  paint: BookPaint;
  /** 12, in order. */
  pages: BookPage[];
  /** `by` null holds what is not there yet. */
  makers: Array<{ by: BookBy | null; parts: BookPart[]; ids: string[] }>;
};

/** The order of the groups on page 12. */
const MAKER_ORDER = ["own", "choice", "form", "picked", "ai", "rules", null] as const;
const PARTS: readonly BookPart[] = [
  { node: "name", page: 1 },
  { node: "core-idea", page: 2 },
  { node: "answers", page: 3 },
  { node: "positioning", page: 4 },
  { node: "architecture", page: 4 },
  { node: "identity-frame", page: 5 },
  { node: "logo-mark", page: 6 },
  { node: "logo-type", page: 6 },
  { node: "color", page: 8 },
  { node: "typography", page: 10 },
];
const GATES: readonly RunGate[] = ["positioning", "core-idea"];

function nodeOf<I extends FoundationNode["id"]>(
  view: BusinessView,
  id: I,
): Extract<FoundationNode, { id: I }> {
  const node = view.foundation.find((n): n is Extract<FoundationNode, { id: I }> => n.id === id);
  if (node === undefined) throw new Error(`brand book: the view has no ${id}`);
  return node;
}

/** A node's main value as the book shows it, the draft standing in; null when it is not there. */
function valuesOf(view: BusinessView) {
  const name = nodeOf(view, "name");
  const idea = nodeOf(view, "core-idea");
  const identity = nodeOf(view, "identity-frame");
  const logo = nodeOf(view, "logo-mark");
  const logoType = nodeOf(view, "logo-type");
  const color = nodeOf(view, "color");
  const typography = nodeOf(view, "typography");
  const architecture = nodeOf(view, "architecture");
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
type Values = ReturnType<typeof valuesOf>;
type PartNode = keyof Values & BookPageNode;

type Held = { standing: Standing; skipped: boolean; restsOn: MarkRef[] };

function heldOf(view: BusinessView, node: BookNode): Held {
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
function byOf(view: BusinessView, node: PartNode): BookBy | null {
  if (node === "color") {
    const carried: BookCarried | null = nodeOf(view, "color").carried;
    const from = carried?.from;
    return from === "picked"
      ? "picked"
      : from === "draft"
        ? "ai"
        : from === "own"
          ? "choice"
          : "rules";
  }
  const { by } = heldOf(view, node).standing;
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
      return worded(nodeOf(view, "identity-frame").by?.label);
    case "core-idea":
      return worded(nodeOf(view, "core-idea").statement?.label);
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
      const { statement, options } = nodeOf(view, "core-idea");
      return of(statement === null ? options?.modelId : statement.modelId);
    }
    case "positioning": {
      const { statement, options } = view.positioning;
      return of(statement === null ? options?.modelId : statement.modelId);
    }
    case "identity-frame": {
      const { by, draft } = nodeOf(view, "identity-frame");
      return of(by === null ? draft?.modelId : by.modelId);
    }
    case "logo-mark": {
      const { pick, drafted } = nodeOf(view, "logo-mark");
      return of((pick ?? drafted)?.modelId);
    }
    case "architecture": {
      const { value, drafted } = nodeOf(view, "architecture");
      return of((value ?? drafted)?.rule);
    }
    case "logo-type": {
      const { decision, drafted } = nodeOf(view, "logo-type");
      return of((decision ?? drafted)?.rule);
    }
    case "color": {
      const { decisions, drafted, carried } = nodeOf(view, "color");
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
function stateOf(view: BusinessView, values: Values, id: BookPageId) {
  const nodes = BOOK_NODES_OF[id];
  const main: BookPageNode | undefined = nodes[0];
  const none = { mark: null, by: null, waitsFor: [], opens: null } as const;
  if (main === undefined) return { ...none, waitsFor: [] };
  const held = nodes.map((node) => ({ node, ...heldOf(view, node) }));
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
  const by = byOf(view, main);
  const changed = held.find((n) => n.standing.is === "changed");
  if (changed) return { mark: "check" as const, by, waitsFor, opens: changed.node };
  const [first] = waitsFor;
  if (first !== undefined) return { mark: "draft" as const, by, waitsFor, opens: first };
  return { ...none, by, waitsFor };
}

const ANSWERS = {
  offer: ["business-core", "business-core.offer"],
  customers: ["audience", "audience.customers"],
  problem: ["audience", "audience.problem"],
  alternatives: ["competitive-frame", "competitive-frame.alternatives"],
  value: ["positioning", "positioning.value"],
  industry: ["situation", "situation.industry"],
  website: ["situation", "situation.website"],
} as const satisfies Record<string, readonly [BusinessNodeId, BusinessFieldId]>;

/** The person's own words for a field, never a reading of them. */
function answerOf(view: BusinessView, key: keyof typeof ANSWERS): string | null {
  const [node, field] = ANSWERS[key];
  const found = view.nodes.find((n) => n.id === node)?.fields.find((f) => f.field === field);
  return found?.answer?.text ?? null;
}

/** The column of a page is 328 units wide; its texts are set at 22. */
const column = (text: string, lines: number, face: "reading" | "readingBold", name?: string) =>
  bookClamp(text, 22, 328, lines, face, name);

/** A level of page 4.2 stands beside its label: 664 units, less 176 for the label and 24 between. */
const LEVEL_WIDTH = 464;

const maybe = <T, R>(value: T | null | undefined, make: (value: T) => R): R | null =>
  value === null || value === undefined ? null : make(value);

function businessValue(view: BusinessView, name: string): BookValue {
  const answer = (key: keyof typeof ANSWERS) =>
    maybe(answerOf(view, key), (text) => bookAnswer(text, name));
  return {
    page: "business",
    offer: maybe(answerOf(view, "offer"), (text) => bookSet(text, "offer", name)),
    customers: answer("customers"),
    problem: answer("problem"),
    alternatives: answer("alternatives"),
    value: answer("value"),
    // Four lines of the column; two beside a website, or the column runs past the sheet.
    industry: maybe(answerOf(view, "industry"), (text) =>
      column(text, answerOf(view, "website") === null ? 4 : 2, "reading", name),
    ),
    website: maybe(answerOf(view, "website"), (text) => column(text, 2, "reading")),
  };
}

/** The parts of the business page in the order its button looks for the first empty one. */
const BUSINESS_PARTS = [
  "offer",
  "customers",
  "problem",
  "alternatives",
  "value",
  "industry",
] as const;

function sideOf(paint: BookPaint, hex: string, mode: "light" | "dark"): BookSide {
  const light = mode === "light";
  const ground = light ? paint.canvas : paint.dark;
  const first = light ? 1 : 4;
  const tones = (
    [
      ["main", hex],
      ["onMain", bookInkOn(hex)],
      ["background", ground],
    ] as const
  ).map(([role, value], i) => ({
    code: `3.1.${first + i}`,
    role,
    hex: value,
    edge: bookNeedsEdge(value, ground),
  }));
  return {
    ground,
    ink: light ? paint.ink : paint.onDark,
    grey: light ? paint.grey : paint.greyOnDark,
    tones,
  };
}

function pairsOf(paint: BookPaint, colour: BookColour): BookPair[] {
  return (
    [
      ["onMain", paint.onFlood, colour.light],
      ["mainOnWhite", colour.light, BOOK_WHITE],
      ["mainOnDark", colour.dark, paint.dark],
      ["onBackground", paint.ink, paint.canvas],
      ["greyOnBackground", paint.grey, paint.canvas],
    ] as const
  ).map(([id, fg, bg], i) => {
    const ratio = bookRatioOf(bookContrast(fg, bg));
    return {
      code: `3.2.${i + 1}`,
      id,
      fg,
      bg,
      ratio,
      verdict: bookVerdictOf(ratio),
      edge: bookNeedsEdge(bg, BOOK_WHITE),
    };
  });
}

/** The families of the typefaces in the order of page 4.1, Thai first. */
function faceRows(faces: NonNullable<Values["typography"]>, script: BookScript): BookFaceRow[] {
  const held = new Set([...faces.display, ...faces.reading].map((face) => face.id));
  const thai = script === "thai" ? "thaiOnly" : "thai";
  const rows: Array<Omit<BookFaceRow, "code">> = [
    { face: "anuphan", role: "headingThai", sample: thai },
    { face: "sarabun", role: "readingThai", sample: thai },
    { face: "inter", role: script === "latin" ? "latinOnly" : "latin", sample: "latin" },
  ];
  return rows
    .filter((row) => held.has(row.face))
    .map((row, i) => ({ code: `4.1.${i + 1}`, ...row }));
}

/** The scripts the typefaces write; both while there are none. */
function scriptOf(faces: Values["typography"]): BookScript {
  if (faces === null) return "thai-latin";
  const held = [...faces.display, ...faces.reading].map((face) => face.id);
  if (!held.includes("inter")) return "thai";
  return held.every((id) => id === "inter") ? "latin" : "thai-latin";
}

/** The value of a page whose main value is there. */
function valueOf(
  view: BusinessView,
  values: Values,
  paint: BookPaint,
  name: string,
  id: BookPageId,
): BookValue | null {
  const script = scriptOf(values.typography);
  switch (id) {
    case "cover":
      return maybe(values.name, (text) => ({ page: id, name: bookName(text) }));
    case "idea":
      return maybe(values["core-idea"], (text) => ({
        page: id,
        idea: bookSet(text, "idea", name),
        remember: maybe(nodeOf(view, "core-idea").remember, (t) =>
          column(t, 4, "readingBold", name),
        ),
      }));
    case "business":
      return businessValue(view, name);
    case "positioning":
      return maybe(values.positioning, (text) => ({
        page: id,
        statement: bookSet(text, "statement", name),
        architecture: values.architecture,
      }));
    case "personality":
      return maybe(values["identity-frame"], ({ person, never, points }) => {
        const words = maybe(person, bookWordsOf);
        return {
          page: id,
          words,
          sentence: words === null ? maybe(person, (t) => bookSet(t, "sentence", name)) : null,
          never: maybe(never, (t) => column(t, 4, "readingBold", name)),
          scales: points.map(({ axis, point }) => ({
            axis,
            point,
            bold: point <= 2 ? "low" : point >= 4 ? "high" : null,
          })),
        };
      });
    case "logo":
      return maybe(values["logo-mark"], ({ draftId, modelId, mediaType }) => ({
        page: id,
        draftId,
        modelId,
        mediaType,
        logoType: values["logo-type"]?.type ?? null,
      }));
    case "grounds":
      return maybe(values["logo-mark"], ({ draftId, modelId, mediaType }) => ({
        page: id,
        draftId,
        modelId,
        mediaType,
        darkEdge: paint.colour !== null && bookNeedsEdge(paint.dark, paint.flood),
      }));
    case "palette":
      return maybe(values.color, (colour) => ({
        page: id,
        light: sideOf(paint, colour.light, "light"),
        dark: sideOf(paint, colour.dark, "dark"),
        name: maybe(colour.name, (t) => column(t, 2, "readingBold")),
        reason: maybe(colour.reason, (t) => column(t, 4, "reading")),
        script,
      }));
    case "pairs":
      return maybe(values.color, (colour) => ({
        page: id,
        rows: pairsOf(paint, colour),
        script,
      }));
    case "faces":
      return maybe(values.typography, (faces) => {
        const rows = faceRows(faces, script);
        return { page: id, rows, alone: rows.length === 1 };
      });
    case "atWork":
      return maybe(values.typography, () => ({
        page: id,
        headline: maybe(values["core-idea"], (t) => bookSet(t, "headline", name)),
        subheading: maybe(values.positioning, (t) =>
          bookClamp(t, 30, LEVEL_WIDTH, 3, "heading", name),
        ),
        reading: maybe(answerOf(view, "offer"), (t) =>
          bookClamp(t, 22, LEVEL_WIDTH, 2, "reading", name),
        ),
        small: maybe(answerOf(view, "industry"), (t) =>
          bookClamp(t, 18, LEVEL_WIDTH, 1, "reading", name),
        ),
      }));
    case "sources":
      return null;
  }
}

function pageOf(
  view: BusinessView,
  values: Values,
  paint: BookPaint,
  name: string,
  id: BookPageId,
  n: number,
): BookPage {
  const [code, chapter] = HEADS[id];
  const head = { id, n, code, chapter };
  const value = valueOf(view, values, paint, name, id);
  if (id === "business") {
    // The answers are the person's own; an empty part never marks the page.
    const empty = BUSINESS_PARTS.find((key) => answerOf(view, key) === null);
    const opens = empty === undefined ? null : ANSWERS[empty][0];
    return { ...head, mark: null, by: "own", waitsFor: [], opens, value };
  }
  const state = stateOf(view, values, id);
  // A page with no main value has none to show: `valueOf` gives null for it.
  return { ...head, ...state, value };
}

function makersOf(view: BusinessView, values: Values): BrandBook["makers"] {
  const made = PARTS.map((part) => {
    if (part.node === "answers") return { part, by: "own" as const, ids: [] };
    if (values[part.node] === null) return { part, by: null, ids: [] };
    return { part, by: byOf(view, part.node), ids: idsOf(view, part.node) };
  });
  return MAKER_ORDER.flatMap((by) => {
    const of = made.filter((m) => m.by === by);
    if (of.length === 0) return [];
    // A person's own words and choices have no id, so theirs is empty.
    const ids = [...new Set(of.flatMap((m) => m.ids))];
    return [{ by, parts: of.map((m) => ({ ...m.part })), ids }];
  });
}

export function brandBookOf(view: BusinessView): BrandBook {
  const values = valuesOf(view);
  const color = nodeOf(view, "color");
  const paint = bookPaintOf(
    values.color,
    bookNeutralOf(
      (color.decisions?.neutral ?? color.drafted?.neutral)?.value ?? null,
      (color.decisions?.canvas ?? color.drafted?.canvas)?.value ?? null,
    ),
  );
  const name = values.name ?? view.projectName;
  return {
    name,
    paint,
    pages: BOOK_PAGE_IDS.map((id, i) => pageOf(view, values, paint, name, id, i + 1)),
    makers: makersOf(view, values),
  };
}
