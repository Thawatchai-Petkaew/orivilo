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
  bookContrast,
  bookInkOn,
  bookNeedsEdge,
  bookNeutralOf,
  bookPaintOf,
  bookRatioOf,
  bookVerdictOf,
  type BookColour,
  type BookPaint,
  type BookVerdict,
} from "./book-paint";
import {
  BOOK_ANSWERS,
  bookAnswerOf,
  bookFacesOf,
  bookMakersOf,
  bookNodeOf,
  bookScriptOf,
  bookStateOf,
  bookValuesOf,
  type BookBy,
  type BookMakers,
  type BookMark,
  type BookNode,
  type BookPageNode,
  type BookPart,
  type BookScript,
  type BookTypeface,
  type BookValues,
} from "./book-pages";
import type { LogoTypeOutcome } from "./expression";
import type { AxisPoint } from "./foundation-marks";
import type { BusinessView } from "./view";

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

export type BookFaceRow = BookTypeface & { code: string };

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

export type BrandBook = {
  /** The working name, else the project's name. */
  name: string;
  paint: BookPaint;
  /** 12, in order. */
  pages: BookPage[];
  /** `by` null holds what is not there yet. */
  makers: BookMakers;
};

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

/** The column of a page is 328 units wide; its texts are set at 22. */
const column = (text: string, lines: number, face: "reading" | "readingBold", name?: string) =>
  bookClamp(text, 22, 328, lines, face, name);

/** A level of page 4.2 stands beside its label: 664 units, less 176 for the label and 24 between. */
const LEVEL_WIDTH = 464;

const maybe = <T, R>(value: T | null | undefined, make: (value: T) => R): R | null =>
  value === null || value === undefined ? null : make(value);

function businessValue(view: BusinessView, name: string): BookValue {
  const answer = (key: keyof typeof BOOK_ANSWERS) =>
    maybe(bookAnswerOf(view, key), (text) => bookAnswer(text, name));
  return {
    page: "business",
    offer: maybe(bookAnswerOf(view, "offer"), (text) => bookSet(text, "offer", name)),
    customers: answer("customers"),
    problem: answer("problem"),
    alternatives: answer("alternatives"),
    value: answer("value"),
    // Four lines of the column; two beside a website, or the column runs past the sheet.
    industry: maybe(bookAnswerOf(view, "industry"), (text) =>
      column(text, bookAnswerOf(view, "website") === null ? 4 : 2, "reading", name),
    ),
    website: maybe(bookAnswerOf(view, "website"), (text) => column(text, 2, "reading")),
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

/** The families of the typefaces on page 4.1, each with its number. */
const faceRows = (
  faces: NonNullable<BookValues["typography"]>,
  script: BookScript,
): BookFaceRow[] => bookFacesOf(faces, script).map((row, i) => ({ code: `4.1.${i + 1}`, ...row }));

/** The value of a page whose main value is there. */
function valueOf(
  view: BusinessView,
  values: BookValues,
  paint: BookPaint,
  name: string,
  id: BookPageId,
): BookValue | null {
  const script = bookScriptOf(values.typography);
  switch (id) {
    case "cover":
      return maybe(values.name, (text) => ({ page: id, name: bookName(text) }));
    case "idea":
      return maybe(values["core-idea"], (text) => ({
        page: id,
        idea: bookSet(text, "idea", name),
        remember: maybe(bookNodeOf(view, "core-idea").remember, (t) =>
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
        reading: maybe(bookAnswerOf(view, "offer"), (t) =>
          bookClamp(t, 22, LEVEL_WIDTH, 2, "reading", name),
        ),
        small: maybe(bookAnswerOf(view, "industry"), (t) =>
          bookClamp(t, 18, LEVEL_WIDTH, 1, "reading", name),
        ),
      }));
    case "sources":
      return null;
  }
}

function pageOf(
  view: BusinessView,
  values: BookValues,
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
    const empty = BUSINESS_PARTS.find((key) => bookAnswerOf(view, key) === null);
    const opens = empty === undefined ? null : BOOK_ANSWERS[empty][0];
    return { ...head, mark: null, by: "own", waitsFor: [], opens, value };
  }
  const state = bookStateOf(view, values, BOOK_NODES_OF[id]);
  // A page with no main value has none to show: `valueOf` gives null for it.
  return { ...head, ...state, value };
}

export function brandBookOf(view: BusinessView): BrandBook {
  const values = bookValuesOf(view);
  const color = bookNodeOf(view, "color");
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
    makers: bookMakersOf(view, values, PARTS),
  };
}
