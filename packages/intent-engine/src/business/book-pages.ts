/**
 * The record of the 51 page Brand Book (ORV-361 spec v2, `book-look-2`; the nine pages of the brand
 * in use are ORV-371's): one list of records,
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
  BOOK_PAGE_BOXES,
  BOOK_SPECIMENS,
  bookCutOnce,
  bookFitsIn,
  BOOK_THING_BOXES,
  BOOK_THING_MIN,
  BOOK_THING_NAME,
  bookLeadOf,
  bookNote,
  bookRunsOf,
  bookSetIn,
  bookSetLinesOf,
  bookWholeOf,
  bookWidthOf,
  bookWordRow,
  type BookRoom,
  type BookRun,
  type BookText,
  type BookThingBox,
  BOOK_NAME_KEEP_MAX,
} from "./book-fit";
import {
  BOOK_BLACK,
  BOOK_NEAR_BLACK,
  BOOK_SMALL_MIN,
  BOOK_LARGE_MIN,
  BOOK_WHITE,
  bookColourOf,
  bookContrast,
  bookFieldsIn,
  bookInkOf,
  bookMixOf,
  bookNeedsEdge,
  bookRatioOf,
  bookThemeOf,
  bookVerdictOf,
  type BookCarried,
  type BookField,
  type BookGroundName,
  type BookTheme,
  type BookVerdict,
} from "./book-paint";
import { bookRingOf, type BookRing } from "./book-ring";
import type { LogoTypeOutcome } from "./expression";
import { type AxisPoint, MARK_NUMBERS, type MarkRef } from "./foundation-marks";
import { TYPOGRAPHY_RULE } from "./guidebook";
import { LOGO_PROMPT_VERSION } from "./logo-image";
import { type LogoIdea, logoIdeasOf, logoLetterOf } from "./logo-prompt";
import type { BusinessFieldId, BusinessNodeId } from "./place";
import type { RunGate } from "./run";
import {
  SCENE_CARD_WINDOW,
  sceneColoursOf,
  sceneLinesOf,
  type SceneColours,
  type SceneFill,
  type SceneLine,
} from "./scene-ink";
import type { BlankSceneId } from "./scenes";
import type { Standing } from "./standing";
import type { BusinessView, FoundationNode, LogoMarkPick } from "./view";
import { websiteLineOf } from "./website-line";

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
      if (held?.from !== "rules") return of(held?.modelId);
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

export type BookSection = "brand" | "logo" | "colourType" | "inUse";
/** The chapters that hold a page, in the order of the book. */
export const BOOK_SECTIONS: readonly BookSection[] = ["brand", "logo", "colourType", "inUse"];

/** The name of a page's ground in the prototype (ORV-323 design section 2.4). */
export type BookGround =
  | "cover"
  | "panels"
  | "open"
  | "open-1"
  | "open-2"
  | "ink"
  | "paper"
  | "violet"
  | "board"
  | "photo"
  | "table";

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
  | "inUseOpener"
  | "glance"
  | "phones"
  | "poster"
  | "panel"
  | "picture"
  | "cardSign"
  | "papers"
  | "badge"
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

/** The kind of logo and the written name of the frame a picture was drawn from. */
export type BookCut = { nameAlone: boolean; name: string };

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

/** A field of the page of what reads on what: the pair, its ground and the line at its start. */
export type BookReadField = BookReadPair & {
  ground: BookGroundName;
  /** A hairline beside the same ground, the brand's line beside one that is alike. */
  line: "hairline" | "edge" | null;
  /** Takes both rows: one value for light and dark. */
  tall: boolean;
};

type Lineup = Array<{ name: string; hex: string; family: HueFamily }>;

/** A logo that is the name alone gets no invented symbol: the name stands where it would. */
type BookSymbol = { symbol: BookLogo | null; nameAlone: boolean };

/** A value of a ground with the ink on it, and whether a line must draw its edge. */
export type BookSwatch = { hex: string; ink: string; boxed: boolean };

export type BookBar = {
  axis: PersonalityAxis;
  point: AxisPoint;
  /** The share of the first field in per cent; the second takes the rest. */
  share: number;
  /** The end the brand leans to; null in the middle, where the whole bar is one. */
  leans: "low" | "high" | null;
  /** The ground of the longer side; the other is the thin lines' ground. */
  ground: BookGroundName;
  boxed: boolean;
};

export type BookColourFieldId = "background" | "text" | "main" | "onDark" | "small";

export type BookWhyReason = {
  kind: "leans" | "between";
  axis: "warm" | "premium";
  /** Null between the two ends. */
  end: "low" | "high" | null;
  /** The key of what it takes: `greys.warm`, `canvas.soft`. */
  so: string;
};

export type BookTypeSize = {
  step: 1 | 2 | 3 | 4 | 5 | 6;
  times: number;
  px: number;
  face: "heading" | "reading";
  text: string;
  lang: "th" | "en";
  leading: number;
  runs: BookRun[][];
};

/** A window on a canvas, `[x, y, width, height]` in its units. */
export type BookWindow = readonly [x: number, y: number, w: number, h: number];
export type BookPictureId = "phones" | "poster" | "panel" | "card" | "sign" | "badge" | "papers";

/** A picture of a page: its scene, the window of the sheet and the windows of the phone form. */
export type BookPicture = {
  id: BookPictureId;
  /** Null for the papers, which are drawn. */
  scene: BlankSceneId | null;
  window: BookWindow;
  phone: BookWindow[];
};

/** The pictures of the pages (design section 2). A wide canvas is 1280 by 853.33, a square 800. */
const SHEET: BookWindow = [0, 26.67, 1280, 800];
export const BOOK_PICTURES: Record<BookPictureId, BookPicture> = {
  phones: {
    id: "phones",
    scene: "scene-two-phones",
    window: SHEET,
    phone: [
      [240, 106, 374, 634],
      [667, 106, 374, 634],
    ],
  },
  poster: { id: "poster", scene: "scene-poster", window: SHEET, phone: [[424, 60, 432, 690]] },
  panel: { id: "panel", scene: "scene-panel", window: SHEET, phone: [[214, 226, 852, 390]] },
  card: {
    id: "card",
    scene: "scene-card",
    window: SCENE_CARD_WINDOW.light,
    phone: [[96, 214, 600, 380]],
  },
  sign: {
    id: "sign",
    scene: "scene-sign",
    window: [80, 0, 640, 800],
    phone: [[96, 150, 600, 460]],
  },
  badge: { id: "badge", scene: "scene-badge", window: SHEET, phone: [[424, 60, 432, 730]] },
  papers: {
    id: "papers",
    scene: null,
    window: [0, 0, 1280, 800],
    phone: [
      [70, 110, 641, 540],
      [748, 122, 424, 540],
    ],
  },
};

/** The width of a page in the phone form, in pixels: what the sizes there are told from. */
const PHONE_PAGE = 320;

/** A tile of page 36: its place on the page, the window it shows and how small that makes it. */
export type BookTile = {
  id: BookPictureId | "symbol";
  /** `[x, y, width, height]` in units of the page. */
  box: BookWindow;
  /** Null for the field of the symbol. */
  window: BookWindow | null;
  phoneWindow: BookWindow | null;
  /** Units of the page for one unit of the canvas. */
  k: number;
  /** Pixels for one unit of the canvas in the phone form. */
  phoneK: number;
};

/** `[picture, box, window x y w, phone window x y w, the tile's width in the phone form]` */
const TILES = [
  ["panel", [51, 102, 481, 262], [115, 118, 1050], [240, 202, 800], 288],
  ["poster", [548, 102, 283, 540], [422, 14, 436], [422, 14, 436], 170],
  ["symbol", [847, 102, 382, 262], null, null, 110],
  ["phones", [51, 380, 183, 262], [208, 121, 438], [208, 121, 438], 110],
  ["card", [250, 380, 282, 262], [108, 98, 594], [108, 98, 594], 110],
  ["badge", [847, 380, 183, 262], [393, 78, 494], [393, 78, 494], 110],
  ["sign", [1046, 380, 183, 262], [152, 62, 468], [152, 62, 468], 110],
] as const;

export const BOOK_TILES: readonly BookTile[] = TILES.map(([id, box, window, near, wide]) => {
  const [, , w, h] = box;
  // A window takes the shape of its tile.
  const shaped = (held: readonly [number, number, number]): BookWindow => [
    held[0],
    held[1],
    held[2],
    Math.round(((held[2] * h) / w) * 10) / 10,
  ];
  return {
    id,
    box,
    window: window === null ? null : shaped(window),
    phoneWindow: near === null ? null : shaped(near),
    k: window === null ? 1 : w / window[2],
    phoneK: near === null ? 1 : wide / near[2],
  };
});

export type BookPaperId = "envelope" | "letter" | "front" | "bill" | "back";
export type BookPaper = SceneFill & {
  id: BookPaperId;
  box: BookWindow;
  /** A line of the middle grey: it is alike the ground or a paper it lies on. */
  line: boolean;
};

/** The papers of page 47 (design section 6), later ones on top. */
const PAPERS: ReadonlyArray<readonly [BookPaperId, BookWindow, "desk" | "dark" | "card"]> = [
  ["envelope", [90, 129, 461, 230], "desk"],
  ["letter", [384, 206, 307, 422], "card"],
  ["front", [768, 142, 243, 146], "dark"],
  ["bill", [768, 346, 218, 294], "card"],
  ["back", [909, 244, 243, 146], "card"],
];

const overlaps = ([ax, ay, aw, ah]: BookWindow, [bx, by, bw, bh]: BookWindow): boolean =>
  ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;

function papersOf(theme: BookTheme, colours: SceneColours, whole: boolean): BookPaper[] {
  const fills = {
    desk: whole ? colours.card : colours.desk,
    dark: whole ? colours.card : { hex: theme.signatureDark, ink: theme.onSignatureDark },
    card: colours.card,
  };
  return PAPERS.map(([id, box, fill], i) => {
    const { hex, ink } = fills[fill];
    const under = PAPERS.slice(0, i).filter(([, other]) => overlaps(box, other));
    const line = [theme.deep, ...under.map(([, , other]) => fills[other].hex)].some((ground) =>
      bookNeedsEdge(hex, ground),
    );
    return { id, box, hex, ink, line };
  });
}

/** A line of the brand's words on a thing; `onPhone` false where it would stand under 13 px. */
export type BookThingLine = { set: BookText; onPhone: boolean };

/** What every page of the brand in use holds. */
export type BookInUse = {
  logo: BookLogo;
  /** The kind of logo is the name alone; the cut may still find no symbol (ORV-375). */
  nameAlone: boolean;
  pictures: BookPicture[];
  colours: SceneColours;
  /** The colours for a logo that could not be cut: white things. */
  whole: SceneColours;
  lines: { thing: SceneLine; card: SceneLine };
};

const MESSAGE_MAX = 30;

/**
 * `book-line-1`, the line on a picture: the first key message of at most 30 characters, else the
 * shortest message, else the core idea. The board holds no key message yet (ORV-376).
 */
export function bookPictureLineOf(messages: readonly string[], idea: string | null): string | null {
  const length = (text: string) => [...text].length;
  return (
    messages.find((text) => length(text) <= MESSAGE_MAX) ??
    [...messages].sort((a, b) => length(a) - length(b))[0] ??
    idea
  );
}

/**
 * One arm for each page. Every string is a value of the board or a key, never a sentence of ours.
 * `set` holds the sized texts; a sentence of ours is sized by the screen with `BOOK_PAGE_BOXES`.
 */
export type BookSheetValue =
  | {
      page: "cover";
      name: string;
      logo: BookLogo | null;
      nameAlone: boolean;
      /** A picked logo that is the name alone takes the big place itself. */
      hero: boolean;
      /** The name beside the symbol, and alone where no symbol stands. */
      set: { name: BookText; nameAlone: BookText };
    }
  | { page: "contents"; fields: BookField[] }
  | ({ page: "brandOpener" } & BookSymbol)
  | ({ page: "logoOpener" } & BookSymbol)
  | ({ page: "colourOpener" } & BookSymbol)
  | {
      page: "idea";
      idea: string;
      remember: string | null;
      offer: string | null;
      industry: string | null;
      set: { idea: BookText };
      /** False when the idea takes the place a logo that is the name alone would stand in. */
      nameRoom: boolean;
      /** The notes that hold an answer, from the start; `x` is in units. */
      notes: Array<{ id: "offer" | "remember" | "industry"; x: number; set: BookText }>;
    }
  | {
      page: "name";
      name: string;
      /** The name is not saved yet: it is the one from the form. */
      fromForm: boolean;
      /** Null until it is answered. */
      architecture: "single" | "notInVersion" | null;
      fields: BookField[];
      set: { name: BookText };
    }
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
      /** Null with no colour of theirs, or none of the brand's. */
      ring: BookRing | null;
      set: { alternatives: BookText | null };
    }
  | {
      page: "positioning";
      statement: string;
      value: string | null;
      set: { statement: BookText; value: BookText | null };
    }
  | {
      page: "audience";
      customers: string | null;
      problem: string | null;
      /** A line draws the first step where it is alike the background, and parts the two. */
      boxed: boolean;
      edge: boolean;
      set: { customers: BookText | null; problem: BookText | null };
    }
  | {
      page: "personality";
      words: string | null;
      never: string | null;
      points: Array<{ axis: PersonalityAxis; point: AxisPoint }>;
      /** The words on one line, or else the sentence. */
      set: { words: BookText[] | null; sentence: BookText | null };
      /** True when how it should never feel, set bold beside its label, is cut on the sheet. */
      neverCut: boolean;
      bars: BookBar[];
    }
  | {
      page: "logoIdea";
      logo: BookLogo;
      /** Null for a picture drawn before its brief was kept: then no brief stands. */
      idea: BookBriefIdea | null;
      letter: string | null;
      /** The words of the frame the picture was drawn from, not of today's board. */
      name: string;
      coreIdea: string | null;
      offer: string | null;
      /** Where the sum starts, in units. */
      sumTop: number;
      /** The name, and the core idea or else what they sell. */
      set: { name: BookText; second: BookText };
    }
  | {
      page: "primary";
      logo: BookLogo;
      kind: "symbol" | "word";
      note: "drawn" | "notPicked";
    }
  | {
      page: "grounds";
      logo: BookLogo;
      /** The colour the picture was drawn with; null for black on white. */
      drawnColour: string | null;
      grounds: Array<BookField & { ink: string }>;
    }
  | {
      page: "doNot";
      logo: BookLogo;
      name: string;
      /** What is done to the logo, one for each cell after the first. */
      cases: string[];
      /** The logo's one colour on the white cells. */
      ink: string;
      /** The last cell: the grey nearest to the logo, with the ink on it. */
      close: { hex: string; ink: string };
      wrong: string;
      set: { typed: BookText };
    }
  | {
      page: "history";
      /** The drafts of the round, a pick of an older round first. */
      drafts: Array<{
        id: string;
        mediaType: ImageMediaType;
        idea: BookBriefIdea | null;
        /** The number in the round; null for a pick of an older one. */
        n: number | null;
        mark: "picked" | "carried" | null;
        ground: BookGroundName;
        line: boolean;
      }>;
      pickedId: string | null;
      carriedId: string | null;
      /** The room of one column, and of its picture. */
      column: number;
      picture: number;
    }
  | {
      page: "colours";
      palette: BookPalette;
      name: string | null;
      /** The fields of the strip in order; one the board holds no value for is left out. */
      fields: Array<{
        id: BookColourFieldId;
        hex: string;
        ink: string;
        share: 60 | 30 | 10 | null;
      }>;
      /** The hex of the text on the main colour. */
      onMain: string | null;
      /** Said when light and dark take one value. */
      one: "oneLight" | "oneGround" | null;
      edge: boolean;
    }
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
      /** Reason 1 is the person's words, or that they chose the colour; rules say none. */
      first: "quote" | "own" | null;
      second: BookWhyReason | null;
      third: BookWhyReason | null;
      /** `draft` when the personality is an AI draft, current or out of date. */
      by: "rules" | "draft";
      swatches: { main: BookSwatch; greys: BookSwatch[]; background: BookSwatch | null };
      set: { quote: BookText | null; reason: BookText | null };
    }
  | { page: "reads"; pairs: BookReadField[]; sample: string }
  | {
      page: "onDark";
      palette: BookPalette;
      name: string;
      idea: string | null;
      offer: string | null;
      values: Array<{
        id: "background" | "line" | "text" | "small" | "main" | "onMain";
        hex: string;
        boxed: boolean;
      }>;
      /** With no core idea, what they sell takes its place. */
      set: { idea: BookText | null; offer: BookText | null; name: BookText };
    }
  | {
      page: "colourRules";
      palette: BookPalette;
      /** Text on the main colour, white or near-black, measured. */
      ratio: number;
      ink: string;
      /** Close to the status colours of an app. */
      status: boolean;
      /** At most two, culture before apps. */
      cautions: Array<"yellow" | "political" | "status">;
      two: "rules.2" | "rules.2same" | "rules.2ground";
      three: "rules.3white" | "rules.3black" | "rules.3large";
      proof: "name" | "large";
      /** False when the name does not fit its bar at 16: a sheet shows the sample letters. */
      nameFits: boolean;
      /** The shade that rule 4 crosses out. */
      wrong: string;
      lines: {
        box1: boolean;
        box3: boolean;
        top3: boolean;
        top4: boolean;
        start4: boolean;
      };
      sample: string;
      set: { name: BookText };
    }
  | {
      page: "typefaces";
      rows: BookTypeface[];
      script: BookScript;
      /** One field for each family, in the order of the page; one family takes the page. */
      fields: Array<BookField & { face: BookTypeface["face"]; weight: 500 | 600; drop: number }>;
    }
  | {
      page: "typeSizes";
      rows: BookTypeface[];
      name: string;
      idea: string | null;
      offer: string | null;
      sizes: BookTypeSize[];
    }
  | {
      page: "thaiLatin";
      rows: BookTypeface[];
      script: BookScript;
      name: string;
      idea: string | null;
      statement: string | null;
      offer: string | null;
      /** One line in each script the brand writes, all at one size. */
      lines: BookText[];
      para: BookText | null;
      /** The keys of the short rules. */
      rules: string[];
    }
  | ({ page: "inUseOpener" } & BookSymbol)
  | (BookInUse & {
      page: "glance";
      tiles: readonly BookTile[];
      /** A line parts the field of the symbol from the page. */
      fieldLine: boolean;
      /** The idea on the tiles, null where it is not whole or would stand under 14 units. */
      set: {
        poster: BookThingLine | null;
        panel: BookThingLine | null;
        panelAlone: BookThingLine | null;
      };
    })
  | (BookInUse & {
      page: "phones";
      /** `idea` over the icon, `ideaAlone` on a screen with no icon. */
      set: { idea: BookThingLine | null; ideaAlone: BookThingLine | null; name: BookText };
    })
  | (BookInUse & { page: "poster"; set: { idea: BookThingLine | null } })
  | (BookInUse & {
      page: "panel";
      set: { idea: BookThingLine | null; ideaAlone: BookThingLine | null };
    })
  | (BookInUse & {
      page: "picture";
      /** `website-line-1`. With none there is no share card, and the picture takes the width. */
      site: string | null;
      /** What the share card says: the line, or the name where none stands whole. */
      says: "line" | "name" | null;
      frameLine: boolean;
      set: { title: BookText | null };
    })
  | (BookInUse & {
      page: "cardSign";
      /** A line at the seam, where the desk is as dark as the wall. */
      seam: boolean;
    })
  | (BookInUse & {
      page: "papers";
      site: string | null;
      papers: BookPaper[];
      wholePapers: BookPaper[];
      /** The name in type, for the foot of a paper where the logo is too small to be read. */
      set: { name: BookText };
    })
  | (BookInUse & { page: "badge" })
  | {
      page: "notTested";
      hasLogo: boolean;
      /** Measured, not passed: the pairs of page `reads`; `[]` with no colour. */
      ratios: BookReadPair[];
      /** Null when the competitors' colours were not compared. */
      compared: "pass" | "fail" | null;
      /** The numbers of the pages that hold what was measured. */
      measured: { reads: number | null; rivals: number | null };
      /** The rules of the book itself, beside the ids of `sources`. */
      ids: readonly string[];
    };

export const BOOK_RULE_IDS = ["book-fit-1", "book-look-2"] as const;

type Context = {
  view: BusinessView;
  values: BookValues;
  theme: BookTheme;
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
  /** A page of the brand in use: what it waits for and asks depends on what is missing. */
  inUse?: true;
  /** The main value is the person's answers in the form. */
  own?: true;
  /** What of the logo stands on the page: the logo itself, or a piece of it. */
  art?: "logo" | "piece";
  /** Several fields: the row at the foot names the first step only. */
  split?: true;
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

/** An opener is dressed in the symbol and rests on nothing: the logo's own pages carry the mark. */
const symbolOf =
  (page: "brandOpener" | "logoOpener" | "colourOpener" | "inUseOpener") =>
  (context: Context): Read => {
    const nameAlone = nameAloneOf(context);
    const symbol = nameAlone ? null : (logoOf(context)?.art ?? null);
    return { value: { page, symbol, nameAlone } };
  };

/** The ideas the book has a sentence for (design section 8); another says no brief. */
export const BOOK_BRIEF_IDEAS = [
  "picture",
  "abstract-shape",
  "letter",
  "pattern",
  "empty-space",
  "one-form",
  "picture-in-letter",
  "long-line",
] as const satisfies readonly LogoIdea[];
export type BookBriefIdea = (typeof BOOK_BRIEF_IDEAS)[number];

function ideaOf(
  frame: LogoMarkPick["frame"],
  version: string,
  variation: number,
): BookBriefIdea | null {
  if (version !== LOGO_PROMPT_VERSION) return null;
  const idea = logoIdeasOf(frame)[variation];
  return BOOK_BRIEF_IDEAS.find((worded) => worded === idea) ?? null;
}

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

/** A colour page rests on the personality too while a grey or the background of it shows. */
const coloursOf = (palette: BookPalette, ...more: BookPageNode[]): readonly BookPageNode[] => [
  "color",
  ...more,
  ...(palette.greys === null && palette.background === null ? [] : (["identity-frame"] as const)),
];

/** The pairs of `reads`, only those whose two values the board holds. */
function readPairsOf(palette: BookPalette): BookReadPair[] {
  const { signature, onSignature, greys, background } = palette;
  const same = signature.light === signature.dark;
  return (
    [
      ["onSignature", onSignature?.light, signature.light],
      ["textOnBackground", greys?.primary.light, background?.light],
      ["signatureOnBackground", signature.light, background?.light],
      ["onSignatureDark", same ? undefined : onSignature?.dark, signature.dark],
      ["textOnBackgroundDark", greys?.primary.dark, background?.dark],
      ["signatureOnBackgroundDark", signature.dark, background?.dark],
    ] as const
  ).flatMap(([id, fg, bg]) => {
    if (fg === undefined || bg === undefined) return [];
    const ratio = bookRatioOf(bookContrast(fg, bg));
    return [{ id, fg, bg, ratio, verdict: bookVerdictOf(ratio) }];
  });
}

const PAIR_GROUNDS: Record<BookReadId, BookGroundName> = {
  onSignature: "signature",
  textOnBackground: "canvas",
  signatureOnBackground: "canvas",
  onSignatureDark: "signatureDark",
  textOnBackgroundDark: "dark",
  signatureOnBackgroundDark: "dark",
};

/** The pairs in their fields, three in a row, with the line each takes from its neighbour. */
function readFieldsOf(pairs: readonly BookReadPair[], same: boolean): BookReadField[] {
  // Up to three pairs stand in one row, each over the full height.
  const oneRow = pairs.length <= 3;
  return pairs.map((pair, i) => {
    const tall = oneRow || (same && i === 0);
    // Beside the tall field stands the first of the second row.
    const beside =
      i === 0 ? null : same && !oneRow && i === 3 ? pairs[0] : i % 3 === 0 ? null : pairs[i - 1];
    const line =
      beside === null || beside === undefined
        ? null
        : beside.bg === pair.bg
          ? "hairline"
          : bookNeedsEdge(beside.bg, pair.bg)
            ? "edge"
            : null;
    return { ...pair, ground: PAIR_GROUNDS[pair.id], line, tall };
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

/** The sizes and places of the mock that are no rule of the record's own. */
const NOTE_X = [51, 457, 863] as const;
const NOTE_WIDTH = 366;
/** The idea's box where the name stands under it: from 138 to the name's place at 402. */
const IDEA_OVER_NAME = { ...BOOK_PAGE_BOXES.idea, height: 250 } as const;
/** The core idea of the dark scene with what they sell under it. */
const IDEA_OVER_NOTE = { ...BOOK_PAGE_BOXES.darkIdea, height: 180 } as const;
const SUM_TOP = { brief: 330, bare: 200 } as const;
const BAR_SHARE: Record<AxisPoint, number> = { 1: 68, 2: 60, 3: 50, 4: 40, 5: 32 };
/** The line of page 9, and the room beside the longer of its two labels. */
const NEVER = { size: 18, width: 960 } as const;
const DRAFT_COLUMN = { picture: 460, pad: 92 } as const;
const SIZE_TIMES = [3.5, 2, 1.5, 1.25, 1, 0.9] as const;
const SIZE_BASE = 24;
/** A heading row on a phone: its times of this, in the phone column. */
const PHONE_BASE = 15;
const PHONE_ROW = 288;
/** A reading or heading row of page 32: its 914 units, less the 5 percent wider letters take. */
const SIZE_WIDTH = 868;
const THAI = /[\u0E00-\u0E7F]/;
const langOf = (text: string): "th" | "en" => (THAI.test(text) ? "th" : "en");
const sampleOf = (script: BookScript) => (script === "latin" ? "Aa" : "กข");

/** How far the ground of the last cell of the don'ts stands from the logo on it. */
const CLOSE = { from: 1.15, to: 1.5, moved: 1.2 } as const;

/**
 * The ground of the cell that shows the logo on a colour close to its own: the brand's value nearest
 * to the logo that stands 1.15 to 1.5 from it, else the logo's colour moved toward white.
 */
export function bookCloseOf(theme: BookTheme): { hex: string; ink: string } {
  const [near] = [theme.dark, theme.grey, theme.line, theme.hair]
    .map((hex) => ({ hex, far: bookContrast(hex, theme.logo) }))
    .filter(({ far }) => far >= CLOSE.from && far <= CLOSE.to)
    .sort((a, b) => a.far - b.far);
  let hex = near?.hex;
  for (let share = 10; hex === undefined; share += 2) {
    const moved = bookMixOf(BOOK_WHITE, theme.logo, share / 100);
    if (bookContrast(moved, theme.logo) >= CLOSE.moved || share >= 100) hex = moved;
  }
  return {
    hex,
    ink: bookContrast(BOOK_WHITE, hex) >= BOOK_SMALL_MIN ? BOOK_WHITE : BOOK_BLACK,
  };
}

/** The ink of a swatch: the brand's own on its background and its dark ground. */
const swatchInkOf = (theme: BookTheme, hex: string): string =>
  hex === theme.dark || hex === theme.deep
    ? theme.onDark
    : hex === theme.canvas
      ? theme.ink
      : bookInkOf(hex);

/** True when every piece of a heading row fits the phone's column at its size. */
const fitsPhone = (text: string, times: number): boolean =>
  bookRunsOf(text, undefined, true)
    .flat()
    .flatMap((run) => (run.keep ? [run.text] : run.text.split(/\s+/)))
    .every((piece) => bookWidthOf(piece.trim(), "heading") * times * PHONE_BASE <= PHONE_ROW);

/** What a reading row can hold of a text: all of it, else its first phrases; null for none. */
function openingOf(text: string): string | null {
  const fits = (part: string) => bookWidthOf(part, "reading") * SIZE_BASE <= SIZE_WIDTH;
  if (fits(text)) return text;
  // A Thai phrase ends at a space, a Latin one at a comma or a full stop, which goes.
  const end = THAI.test(text) ? /\s+/g : /[,.](?=\s)/g;
  const parts = [...text.matchAll(end)].map((found) => text.slice(0, found.index));
  return parts.filter(fits).at(-1) ?? null;
}

function typeSizesOf(script: BookScript, name: string, idea: string | null, offer: string | null) {
  const { sample } = BOOK_SPECIMENS;
  const specimen =
    script === "latin" ? sample.latin : script === "thai" ? sample.thaiOnly : sample.thai;
  const opening = offer === null ? null : openingOf(offer);
  return SIZE_TIMES.map((times, i): BookTypeSize => {
    const px = Math.round(times * SIZE_BASE);
    const heading = i < 4;
    const fits = (text: string) => bookWidthOf(text, "heading") * px <= SIZE_WIDTH;
    const own = [idea, name].find(
      (text): text is string => text !== null && fits(text) && fitsPhone(text, times),
    );
    // Where the sample letters do not fit with "Aa 123", they stand without.
    const letters = fits(specimen) || script === "latin" ? specimen : sample.thaiOnly;
    const text = heading ? (own ?? letters) : (opening ?? specimen);
    return {
      step: (i + 1) as BookTypeSize["step"],
      times,
      px,
      face: heading ? "heading" : "reading",
      text,
      lang: langOf(text),
      // Large lines stand in their row with room over and under.
      leading: heading ? Math.round((bookLeadOf(text) + 0.28) * 100) / 100 : 1.8,
      runs: bookRunsOf(text, name, heading),
    };
  });
}

/** The height of the line, or of both lines, of the pairing page; less under a high mark. */
const PAIR_HEIGHT = { whole: 300, high: 288 } as const;

/** One line in each script, all at the largest size at which each fits and both together do. */
function pairLinesOf(texts: readonly string[], box: BookRoom, name: string): BookText[] {
  const setAt = (size: number) =>
    texts.map((text) => bookSetIn(text, { ...box, steps: [size] }, name));
  const most = Math.min(...texts.map((text) => bookSetIn(text, box, name).size));
  const holds = (lines: readonly BookText[]) => {
    const used = lines.reduce(
      (sum, line) => sum + bookSetLinesOf(line, box.width) * line.leading * line.size,
      0,
    );
    return used <= (lines.some((line) => line.high) ? PAIR_HEIGHT.high : PAIR_HEIGHT.whole);
  };
  const found = box.steps.find((size) => size <= most && holds(setAt(size)));
  return setAt(found ?? Math.min(...box.steps));
}

/** A thing's line, left out where it is not whole or would stand under 14 units. */
function thingLineOf(
  text: string | null,
  box: BookThingBox,
  name: string,
  k = 1,
  phoneK = 1,
): BookThingLine | null {
  const set = text === null ? null : bookWholeOf(text, box, name);
  if (set === null || set.size * k < BOOK_THING_MIN.sheet) return null;
  return { set, onPhone: set.size * phoneK >= BOOK_THING_MIN.phone };
}

/** The phone form's pixels for one unit of a picture's first phone window. */
const phoneKOf = (id: BookPictureId): number =>
  PHONE_PAGE / (BOOK_PICTURES[id].phone[0] as BookWindow)[2];

/**
 * A page of the brand in use: empty with no logo or no colour. It shows the logo and the colour,
 * and the core idea and the name only where `make` says their words stand on it.
 */
const inUsePage =
  (
    pictures: readonly BookPictureId[],
    make: (
      held: BookInUse,
      context: Context,
    ) => { value: BookSheetValue; idea?: boolean; name?: boolean },
  ) =>
  (context: Context): Read | null => {
    const logo = logoOf(context);
    const { values, theme } = context;
    if (logo === null || values.color === null) return null;
    const colours = sceneColoursOf(theme);
    const dark = colours.desk.ink !== BOOK_WHITE;
    const { value, idea, name } = make(
      {
        logo: logo.art,
        nameAlone: logo.art.logoType === "wordmark",
        pictures: pictures.map((id) =>
          id === "card" && dark
            ? { ...BOOK_PICTURES.card, window: SCENE_CARD_WINDOW.dark }
            : BOOK_PICTURES[id],
        ),
        colours,
        whole: sceneColoursOf(theme, true),
        lines: sceneLinesOf(theme, colours),
      },
      context,
    );
    return {
      value,
      shows: [
        "logo-mark",
        "color",
        ...(idea ? (["core-idea"] as const) : []),
        ...(name && values.name !== null ? (["name"] as const) : []),
      ],
    };
  };

const readGlance = inUsePage(
  ["panel", "poster", "phones", "card", "badge", "sign"],
  (held, { values, theme, name }) => {
    const idea = values["core-idea"];
    const onTile = (id: "poster" | "panel", box: BookThingBox) => {
      const { k, phoneK } = BOOK_TILES.find((tile) => tile.id === id) as BookTile;
      const text = bookPictureLineOf([], idea);
      return thingLineOf(text, box, name, k, phoneK);
    };
    const set = {
      poster: onTile("poster", BOOK_THING_BOXES.posterIdea),
      panel: onTile("panel", BOOK_THING_BOXES.panelIdea),
      panelAlone: onTile("panel", BOOK_THING_BOXES.panelIdeaAlone),
    };
    return {
      value: {
        page: "glance",
        ...held,
        tiles: BOOK_TILES,
        fieldLine: bookNeedsEdge(theme.signature, theme.canvas),
        set,
      },
      idea: set.poster !== null || (held.nameAlone ? set.panelAlone : set.panel) !== null,
    };
  },
);

const readPhones = inUsePage(["phones"], (held, { values, name }) => {
  const line = (box: BookThingBox) =>
    thingLineOf(values["core-idea"], box, name, 1, phoneKOf("phones"));
  const set = {
    idea: line(BOOK_THING_BOXES.phonesIdea),
    ideaAlone: line(BOOK_THING_BOXES.phonesIdeaAlone),
    name: bookSetIn(name, BOOK_THING_NAME, name),
  };
  return {
    value: { page: "phones", ...held, set },
    idea: (held.nameAlone ? set.ideaAlone : set.idea) !== null,
    // The name stands in type under the icon, and a logo that is the name alone has no icon.
    name: !held.nameAlone,
  };
});

const readPoster = inUsePage(["poster"], (held, { values, name }) => {
  const idea = thingLineOf(
    bookPictureLineOf([], values["core-idea"]),
    BOOK_THING_BOXES.posterIdea,
    name,
    1,
    phoneKOf("poster"),
  );
  return { value: { page: "poster", ...held, set: { idea } }, idea: idea !== null };
});

const readPanel = inUsePage(["panel"], (held, { values, name }) => {
  const line = (box: BookThingBox) =>
    thingLineOf(bookPictureLineOf([], values["core-idea"]), box, name, 1, phoneKOf("panel"));
  const set = {
    idea: line(BOOK_THING_BOXES.panelIdea),
    ideaAlone: line(BOOK_THING_BOXES.panelIdeaAlone),
  };
  return {
    value: { page: "panel", ...held, set },
    idea: (held.nameAlone ? set.ideaAlone : set.idea) !== null,
  };
});

const readPicture = inUsePage([], (held, { view, values, theme, name }) => {
  const site = websiteLineOf(bookAnswerOf(view, "website"));
  const line = bookPictureLineOf([], values["core-idea"]);
  const whole = line === null ? null : bookWholeOf(line, BOOK_THING_BOXES.shareTitle, name);
  const says = site === null ? null : whole === null ? "name" : "line";
  const room = {
    ...BOOK_THING_BOXES.shareTitle,
    // The name is never cut, so it may take the last size of the card.
    steps: [...BOOK_THING_BOXES.shareTitle.steps, 18],
    phoneHeight: BOOK_THING_BOXES.shareTitle.height,
  };
  return {
    value: {
      page: "picture",
      ...held,
      site,
      says,
      frameLine: bookNeedsEdge(theme.signature, theme.canvas),
      set: {
        title: says === null ? null : (whole ?? bookSetIn(name, room, name)),
      },
    },
    idea: says === "line",
    name: says === "name",
  };
});

const readCardSign = inUsePage(["card", "sign"], (held, { theme }) => ({
  value: { page: "cardSign", ...held, seam: bookNeedsEdge(theme.signature, BOOK_NEAR_BLACK) },
}));

const readPapers = inUsePage(["papers"], (held, { view, theme, name }) => ({
  value: {
    page: "papers",
    ...held,
    site: websiteLineOf(bookAnswerOf(view, "website")),
    papers: papersOf(theme, held.colours, false),
    wholePapers: papersOf(theme, held.whole, true),
    set: { name: bookSetIn(name, BOOK_THING_NAME, name) },
  },
  // Where the logo's letters are too small is what the cut finds, so the record takes the case
  // the design names: a long name, which the small papers cannot hold in the logo.
  name: !held.nameAlone && [...name].length > BOOK_NAME_KEEP_MAX,
}));

const readBadge = inUsePage(["badge"], (held) => ({ value: { page: "badge", ...held } }));

/** A record of the brand in use: the logo holds its main value, and each asks what is missing. */
const inUseRecord = (
  id: BookSheetId,
  proto: number,
  ground: BookGround,
  read: BookPageRecord["read"],
): BookPageRecord => ({
  id,
  proto,
  section: "inUse",
  ground,
  nodes: ["logo-mark", "color", "core-idea", "name"],
  asks: "logo-mark",
  after: "primary",
  inUse: true,
  art: "logo",
  read,
});

/** The pages of this card, in the order of the book. */
export const BOOK_PAGES: readonly BookPageRecord[] = [
  {
    id: "cover",
    proto: 1,
    section: null,
    ground: "cover",
    nodes: ["name", "logo-mark"],
    asks: "name",
    art: "piece",
    read: (context) => {
      const { name } = context.values;
      if (name === null) return null;
      const logo = logoOf(context)?.art ?? null;
      const nameAlone = nameAloneOf(context);
      const inkWhite = context.theme.onSignature === BOOK_WHITE;
      const box = inkWhite ? BOOK_PAGE_BOXES.cover : BOOK_PAGE_BOXES.coverDarkInk;
      return {
        value: {
          page: "cover",
          name,
          logo,
          nameAlone,
          hero: nameAlone && logo?.picked === true,
          set: {
            name: bookSetIn(name, box, name),
            nameAlone: bookSetIn(name, BOOK_PAGE_BOXES.coverNoSymbol, name),
          },
        },
      };
    },
  },
  {
    id: "contents",
    proto: 2,
    section: null,
    ground: "panels",
    nodes: [],
    asks: null,
    art: "piece",
    read: ({ theme }) => ({
      value: {
        page: "contents",
        fields: bookFieldsIn(theme, ["signature", "dark", "signatureDark", "canvas"]),
      },
    }),
  },
  {
    id: "brandOpener",
    proto: 3,
    section: "brand",
    opener: true,
    ground: "open",
    nodes: [],
    asks: null,
    art: "piece",
    read: symbolOf("brandOpener"),
  },
  {
    id: "idea",
    proto: 4,
    section: "brand",
    ground: "open",
    nodes: ["core-idea"],
    asks: "core-idea",
    art: "piece",
    read: (context) => {
      const { view, values, name } = context;
      const idea = values["core-idea"];
      if (idea === null) return null;
      const { remember } = bookNodeOf(view, "core-idea");
      const answers = answersOf(view, "offer", "industry");
      const notes = (
        [
          ["offer", answers.offer],
          ["remember", remember],
          ["industry", answers.industry],
        ] as const
      ).flatMap(([id, text]) => (text ? [{ id, text }] : []));
      // The name alone stands under the idea (design section 4): the idea is held over its place
      // where it can be without being cut.
      const over = logoOf(context) !== null && nameAloneOf(context);
      const low = over ? bookSetIn(idea, IDEA_OVER_NAME, name) : null;
      const held = low !== null && !low.cut ? low : null;
      return {
        value: {
          page: "idea",
          idea,
          remember,
          ...answers,
          set: { idea: held ?? bookSetIn(idea, BOOK_PAGE_BOXES.idea, name) },
          nameRoom: !over || held !== null,
          notes: notes.map(({ id, text }, i) => ({
            id,
            x: NOTE_X[i] as number,
            set: bookNote(
              text,
              NOTE_WIDTH,
              [
                [18, 3],
                [16, 4],
              ],
              name,
            ),
          })),
        },
      };
    },
  },
  {
    id: "name",
    proto: 5,
    section: "brand",
    ground: "panels",
    nodes: ["name", "architecture"],
    asks: "name",
    split: true,
    read: ({ view, values, theme }) => {
      const { name } = values;
      if (name === null) return null;
      const held = bookNodeOf(view, "architecture");
      // An answer is told, also before the rules may read it; a drafted one asks in its place.
      const architecture =
        held.subBrands === null ? null : held.subBrands ? "notInVersion" : "single";
      return {
        value: {
          page: "name",
          name,
          fromForm: bookNodeOf(view, "name").name === null,
          architecture,
          fields: bookFieldsIn(theme, ["canvas", "signature", "dark"]),
          set: { name: bookSetIn(name, BOOK_PAGE_BOXES.nameRun, name) },
        },
        shows: architecture === null ? ["name"] : ["name", "architecture"],
        opens: architecture === null ? "architecture" : null,
      };
    },
  },
  {
    id: "market",
    proto: 6,
    section: "brand",
    ground: "ink",
    nodes: ["color"],
    asks: "competitive-frame",
    own: true,
    read: ({ view, values, name }) => {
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
      const lineup = color.lineup === null ? [] : auditLineup(color.lineup).entries;
      const ring = own === null || lineup.length === 0 ? null : bookRingOf(name, own.hex, lineup);
      // Competitors' colours with no colour of the brand's draw nothing, so the page asks.
      if (alternatives === null && ring === null) return null;
      const box = lineup.length === 0 ? BOOK_PAGE_BOXES.marketAlone : BOOK_PAGE_BOXES.market;
      return {
        value: {
          page: "market",
          alternatives,
          industry,
          lineup,
          crowded: color.crowded ?? [],
          lineupThin: color.lineupThin !== null,
          own,
          ring,
          set: {
            alternatives: alternatives === null ? null : bookSetIn(alternatives, box, name),
          },
        },
        // The ring holds the brand's colour, so only then does the page wait for it.
        shows: ring === null ? [] : ["color"],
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
    art: "piece",
    read: ({ view, values, name }) => {
      const statement = values.positioning;
      if (statement === null) return null;
      const value = bookAnswerOf(view, "value");
      const box = value === null ? BOOK_PAGE_BOXES.statementAlone : BOOK_PAGE_BOXES.statement;
      return {
        value: {
          page: "positioning",
          statement,
          value,
          set: {
            statement: bookSetIn(statement, box, name),
            value: value === null ? null : bookSetIn(value, BOOK_PAGE_BOXES.only, name),
          },
        },
      };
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
    read: ({ view, theme, name }) => {
      const said = answersOf(view, "customers", "problem");
      const { customers, problem } = said;
      if (customers === null && problem === null) return null;
      const set = (text: string | null, box: "customers" | "problem") =>
        text === null ? null : bookSetIn(text, BOOK_PAGE_BOXES[box], name);
      return {
        value: {
          page: "audience",
          ...said,
          boxed: bookNeedsEdge(theme.signature, theme.canvas),
          edge: bookNeedsEdge(theme.signature, theme.dark),
          set: {
            customers: set(customers, "customers"),
            problem: set(problem, "problem"),
          },
        },
        opens: customers === null || problem === null ? "audience" : null,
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
    read: ({ values, theme, name }) => {
      const held = values["identity-frame"];
      if (held === null) return null;
      const { person: words, never } = held;
      const points = held.points.map(({ axis, point }) => ({ axis, point }));
      const row = words === null ? null : bookWordRow(words);
      const far = Math.max(0, ...points.map(({ point }) => Math.abs(point - 3)));
      const most = far === 0 ? null : points.find(({ point }) => Math.abs(point - 3) === far);
      const bars = points.map(({ axis, point }): BookBar => {
        const main = most?.axis === axis;
        return {
          axis,
          point,
          share: BAR_SHARE[point],
          leans: point < 3 ? "low" : point > 3 ? "high" : null,
          ground: main ? "signature" : "dark",
          boxed: main && bookNeedsEdge(theme.signature, theme.canvas),
        };
      });
      return {
        value: {
          page: "personality",
          words,
          never,
          points,
          set: {
            words: row,
            sentence:
              row !== null || words === null
                ? null
                : bookSetIn(words, BOOK_PAGE_BOXES.sentence, name),
          },
          neverCut: never !== null && bookWidthOf(never, "readingBold") * NEVER.size > NEVER.width,
          bars,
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
    nodes: [],
    asks: null,
    art: "piece",
    read: symbolOf("logoOpener"),
  },
  {
    id: "logoIdea",
    proto: 15,
    section: "logo",
    ground: "ink",
    nodes: ["logo-mark"],
    asks: "logo-mark",
    art: "logo",
    read: (context) => {
      const logo = logoOf(context);
      if (logo === null) return null;
      const { frame, promptVersion, variation } = logo.held;
      const coreIdea = frame.coreIdea.skipped ? null : frame.coreIdea.statement;
      const offer = frame.offer ?? null;
      const second = coreIdea ?? offer;
      // With neither there is no sum to show.
      if (second === null) return null;
      const idea = ideaOf(frame, promptVersion, variation);
      return {
        value: {
          page: "logoIdea",
          logo: logo.art,
          idea,
          letter: logoLetterOf(frame.name),
          name: frame.name,
          coreIdea,
          offer,
          sumTop: idea === null ? SUM_TOP.bare : SUM_TOP.brief,
          set: {
            name: bookSetIn(frame.name, BOOK_PAGE_BOXES.equation, frame.name),
            second: bookSetIn(second, BOOK_PAGE_BOXES.equation, frame.name),
          },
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
    art: "logo",
    read: (context) => {
      const logo = logoOf(context);
      if (logo === null) return null;
      return {
        value: {
          page: "primary",
          logo: logo.art,
          kind: logo.art.logoType === "wordmark" ? "word" : "symbol",
          note: logo.art.picked ? "drawn" : "notPicked",
        },
      };
    },
  },
  {
    id: "grounds",
    proto: 18,
    section: "logo",
    ground: "panels",
    nodes: ["logo-mark", "color"],
    asks: "logo-mark",
    after: "primary",
    art: "logo",
    split: true,
    read: (context) => {
      const logo = logoOf(context);
      if (logo === null) return null;
      const { theme, values } = context;
      const inks = { signature: theme.onSignature, dark: theme.onDark, canvas: theme.logo };
      const names =
        values.color === null
          ? (["dark", "canvas"] as const)
          : (["signature", "dark", "canvas"] as const);
      return {
        value: {
          page: "grounds",
          logo: logo.art,
          drawnColour: logo.held.frame.colour ?? null,
          grounds: bookFieldsIn(theme, names).map((field) => ({
            ...field,
            ink: inks[field.ground as keyof typeof inks],
          })),
        },
        opens: values.color === null ? "color" : null,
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
    art: "piece",
    split: true,
    read: (context) => {
      const logo = logoOf(context);
      if (logo === null) return null;
      const { theme } = context;
      const { name } = logo.held.frame;
      // A Latin name that is the logo has no typed name to set beside it.
      const typed = logo.art.logoType !== "wordmark" || THAI.test(name);
      return {
        value: {
          page: "doNot",
          logo: logo.art,
          name,
          cases: [
            "squeeze",
            "tilt",
            "colour",
            "fade",
            "outline",
            "shadow",
            ...(typed ? ["type"] : []),
            "near",
          ],
          ink: theme.logo,
          close: bookCloseOf(theme),
          wrong: theme.wrong,
          set: { typed: bookSetIn(name, BOOK_PAGE_BOXES.typed, name) },
        },
      };
    },
  },
  {
    id: "history",
    proto: 23,
    section: "logo",
    ground: "ink",
    nodes: ["logo-mark"],
    asks: "logo-mark",
    after: "primary",
    art: "logo",
    split: true,
    read: (context) => {
      const { round, pick, drafted } = bookNodeOf(context.view, "logo-mark");
      if (round === null || round.drafts.length === 0) return null;
      const { theme } = context;
      const pickedId = pick?.draftId ?? null;
      const carriedId = drafted?.draftId ?? null;
      const older =
        pick !== null && !round.drafts.some((d) => d.id === pick.draftId)
          ? [
              {
                id: pick.draftId,
                mediaType: pick.mediaType,
                idea: ideaOf(pick.frame, pick.promptVersion, pick.variation),
                n: null,
              },
            ]
          : [];
      const all = [
        ...older,
        ...round.drafts.map(({ id, mediaType, variation }, i) => ({
          id,
          mediaType,
          idea: ideaOf(round.frame, round.promptVersion, variation),
          n: i + 1,
        })),
      ];
      const groundOf = (id: string): BookGroundName => (id === pickedId ? "signature" : "dark");
      const column = 1280 / all.length;
      return {
        value: {
          page: "history",
          drafts: all.map((draft, i) => {
            const ground = groundOf(draft.id);
            const before = all[i - 1];
            const mark =
              draft.id === pickedId
                ? ("picked" as const)
                : pickedId === null && draft.id === carriedId
                  ? ("carried" as const)
                  : null;
            const line =
              before !== undefined &&
              groundOf(before.id) !== ground &&
              bookNeedsEdge(theme.signature, theme.dark);
            return { ...draft, mark, ground, line };
          }),
          pickedId,
          carriedId,
          column,
          picture: Math.round(Math.min(DRAFT_COLUMN.picture, column - DRAFT_COLUMN.pad)),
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
    art: "piece",
    read: symbolOf("colourOpener"),
  },
  {
    id: "colours",
    proto: 27,
    section: "colourType",
    ground: "paper",
    nodes: ["color", "identity-frame"],
    asks: "color",
    read: colourPage((palette, { values, theme }) => {
      const { signature, greys, background, onSignature } = palette;
      const same = signature.light === signature.dark;
      // The three shares are told together or not at all.
      const shared = background !== null && greys !== null;
      const field = (id: BookColourFieldId, hex: string | undefined, share: 60 | 30 | 10 | null) =>
        hex === undefined
          ? []
          : [{ id, hex, ink: swatchInkOf(theme, hex), share: shared ? share : null }];
      return {
        value: {
          page: "colours",
          palette,
          name: values.color?.name ?? null,
          fields: [
            ...field("background", background?.light, 60),
            ...field("text", greys?.primary.light, 30),
            ...field("main", signature.light, 10),
            ...field("onDark", same ? undefined : signature.dark, null),
            ...field("small", greys?.secondary.light, null),
          ],
          onMain: onSignature?.light ?? null,
          one: !same
            ? null
            : bookContrast(signature.light, theme.canvas) >= BOOK_LARGE_MIN
              ? "oneLight"
              : "oneGround",
          edge: bookNeedsEdge(signature.light, theme.dark),
        },
        shows: coloursOf(palette),
        opens: opensPersonality(palette),
      };
    }),
  },
  {
    id: "why",
    proto: 28,
    section: "colourType",
    ground: "board",
    nodes: ["color", "identity-frame"],
    asks: "color",
    after: "colours",
    read: colourPage((palette, { view, values, theme, name }) => {
      const color = bookNodeOf(view, "color");
      const drafted = values["identity-frame"]?.points;
      const points =
        color.points ??
        (drafted === undefined
          ? null
          : Object.fromEntries(drafted.map(({ axis, point }) => [axis, point])));
      const held =
        points?.warm === undefined || points.premium === undefined
          ? null
          : { warm: points.warm, premium: points.premium };
      const neutral = (color.decisions?.neutral ?? color.drafted?.neutral)?.value ?? null;
      const canvas = (color.decisions?.canvas ?? color.drafted?.canvas)?.value ?? null;
      const from = color.carried?.from ?? "own";
      const quote = color.carried?.quote ?? null;
      const reason = values.color?.reason ?? null;
      const because = (
        axis: "warm" | "premium",
        so: string | null,
        group: string,
      ): BookWhyReason | null => {
        const point = held?.[axis];
        if (point === undefined || so === null) return null;
        const end = point < 3 ? "low" : point > 3 ? "high" : null;
        return { kind: end === null ? "between" : "leans", axis, end, so: `${group}.${so}` };
      };
      const swatch = (hex: string): BookSwatch => ({
        hex,
        ink: swatchInkOf(theme, hex),
        boxed: bookNeedsEdge(hex, theme.deep),
      });
      const { greys, background, signature } = palette;
      const personalityBy = bookHeldOf(view, "identity-frame").standing.by;
      return {
        value: {
          page: "why",
          from,
          palette,
          name: values.color?.name ?? null,
          reason,
          quote,
          neutral,
          canvas,
          points: held,
          first: quote !== null ? "quote" : from === "own" || from === "picked" ? "own" : null,
          second: because("warm", neutral, "greys"),
          third: because("premium", canvas, "canvas"),
          by: personalityBy === "ai" ? "draft" : "rules",
          swatches: {
            main: swatch(signature.light),
            greys:
              greys === null
                ? []
                : [greys.primary, greys.secondary, greys.border].map((g) => swatch(g.light)),
            background: background === null ? null : swatch(background.light),
          },
          set: {
            quote:
              quote === null ? null : bookSetIn(`“${quote.text}”`, BOOK_PAGE_BOXES.quote, name),
            reason: reason === null ? null : bookNote(reason, 412, [[18, 3]], name),
          },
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
    nodes: ["color", "identity-frame"],
    asks: "color",
    after: "colours",
    split: true,
    read: colourPage((palette, { values }) => {
      const pairs = readPairsOf(palette);
      const same = palette.signature.light === palette.signature.dark;
      return pairs.length === 0
        ? null
        : {
            value: {
              page: "reads",
              pairs: readFieldsOf(pairs, same),
              sample: sampleOf(bookScriptOf(values.typography)),
            },
            shows: coloursOf(palette),
            opens: opensPersonality(palette),
          };
    }),
  },
  {
    id: "onDark",
    proto: 30,
    section: "colourType",
    ground: "ink",
    nodes: ["color", "core-idea", "name", "identity-frame"],
    asks: "color",
    after: "colours",
    read: colourPage((palette, { view, values, theme, name }) => {
      const idea = values["core-idea"];
      const offer = bookAnswerOf(view, "offer");
      const { background, greys, signature, onSignature } = palette;
      const main = idea ?? offer;
      const values30 = (
        [
          ["background", background?.dark],
          ["line", greys?.border.dark],
          ["text", greys?.primary.dark],
          ["small", greys?.secondary.dark],
          ["main", signature.dark],
          ["onMain", onSignature?.dark],
        ] as const
      ).flatMap(([id, hex]) =>
        hex === undefined ? [] : [{ id, hex, boxed: bookNeedsEdge(hex, theme.dark) }],
      );
      return {
        value: {
          page: "onDark",
          palette,
          name,
          idea,
          offer,
          values: values30,
          set: {
            idea:
              main === null
                ? null
                : bookSetIn(
                    main,
                    idea !== null && offer !== null ? IDEA_OVER_NOTE : BOOK_PAGE_BOXES.darkIdea,
                    name,
                  ),
            offer:
              idea === null || offer === null
                ? null
                : bookNote(
                    offer,
                    BOOK_PAGE_BOXES.darkIdea.width,
                    [
                      [21, 2],
                      [18, 3],
                    ],
                    name,
                  ),
            name: bookSetIn(name, BOOK_PAGE_BOXES.namePlate, name),
          },
        },
        shows: coloursOf(palette, ...(idea === null ? [] : (["core-idea"] as const)), "name"),
        opens: opensPersonality(palette),
      };
    }),
  },
  {
    id: "colourRules",
    proto: 31,
    section: "colourType",
    ground: "panels",
    nodes: ["color", "identity-frame"],
    asks: "color",
    after: "colours",
    read: colourPage((palette, { view, values, theme, name }) => {
      const { signature } = palette;
      const main = signature.light;
      const carried: BookCarried | null = bookNodeOf(view, "color").carried;
      const white = theme.onSignature === BOOK_WHITE;
      // Rules 3 speaks of the two inks a person can use: white, else near-black.
      const ink = white ? BOOK_WHITE : BOOK_NEAR_BLACK;
      const ratio = bookRatioOf(bookContrast(ink, main));
      const status = carried?.status ?? false;
      const cautions = [
        ...(carried?.culture ?? []).map((flag) =>
          flag === "culture.yellow" ? ("yellow" as const) : ("political" as const),
        ),
        ...(status ? (["status"] as const) : []),
      ].slice(0, 2);
      return {
        value: {
          page: "colourRules",
          palette,
          ratio,
          ink,
          status,
          cautions,
          two:
            signature.dark !== main
              ? "rules.2"
              : bookContrast(main, theme.canvas) >= BOOK_LARGE_MIN
                ? "rules.2same"
                : "rules.2ground",
          three: white ? "rules.3white" : ratio >= BOOK_SMALL_MIN ? "rules.3black" : "rules.3large",
          proof: ratio >= BOOK_SMALL_MIN ? "name" : "large",
          nameFits: bookFitsIn(name, BOOK_PAGE_BOXES.nameBar, name),
          // A shade that can be seen on the colour: a darker one, lighter for a near-black colour.
          wrong:
            bookContrast(main, theme.dark) < 2
              ? bookMixOf(main, BOOK_WHITE, 0.8)
              : bookMixOf(main, BOOK_BLACK, 0.62),
          lines: {
            box1: bookNeedsEdge(main, theme.canvas),
            box3: bookNeedsEdge(main, BOOK_WHITE),
            top3: bookNeedsEdge(theme.canvas, BOOK_WHITE),
            top4: bookNeedsEdge(main, theme.dark),
            start4: bookNeedsEdge(main, BOOK_WHITE),
          },
          sample: bookScriptOf(values.typography) === "latin" ? "Aa" : "กข Aa",
          set: { name: bookSetIn(name, BOOK_PAGE_BOXES.nameBar, name) },
        },
        shows: coloursOf(palette),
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
    split: true,
    read: (context) =>
      typePage((rows, script) => {
        // The order of the page: the Latin family, then the two Thai ones.
        const faces = (["inter", "anuphan", "sarabun"] as const).filter((face) =>
          rows.some((row) => row.face === face),
        );
        const grounds: BookGroundName[] =
          faces.length === 1
            ? ["signature"]
            : (["canvas", "signature", "dark"] as const).slice(0, faces.length);
        return {
          page: "typefaces",
          rows,
          script,
          fields: bookFieldsIn(context.theme, grounds).map((field, i) => {
            const face = faces[i] as BookTypeface["face"];
            // Sarabun is drawn one weight lighter, and its letters sit 10 units higher.
            return face === "sarabun"
              ? { ...field, face, weight: 500 as const, drop: 10 }
              : { ...field, face, weight: 600 as const, drop: 0 };
          }),
        };
      })(context),
  },
  {
    id: "typeSizes",
    proto: 33,
    section: "colourType",
    ground: "paper",
    nodes: ["typography", "core-idea"],
    asks: "typography",
    after: "typefaces",
    read: typePage((rows, script, { view, values, name }) => {
      const idea = values["core-idea"];
      const offer = bookAnswerOf(view, "offer");
      return {
        page: "typeSizes",
        rows,
        name,
        idea,
        offer,
        sizes: typeSizesOf(script, name, idea, offer),
      };
    }),
  },
  {
    id: "thaiLatin",
    proto: 34,
    section: "colourType",
    ground: "ink",
    nodes: ["typography", "core-idea", "positioning"],
    asks: "typography",
    after: "typefaces",
    read: typePage((rows, script, { view, values, name }) => {
      const idea = values["core-idea"];
      const statement = values.positioning;
      const both = script === "thai-latin";
      const held = [idea, name, statement].filter((text): text is string => text !== null);
      // The sample letters where the person has no words in a script, never a translation.
      const latin = held.find((text) => !THAI.test(text)) ?? BOOK_SPECIMENS.sample.latin;
      const thai = held.find((text) => THAI.test(text)) ?? BOOK_SPECIMENS.sample.thaiOnly;
      const lines = both ? [thai, latin] : [script === "thai" ? thai : latin];
      const box = both ? BOOK_PAGE_BOXES.pairLine : BOOK_PAGE_BOXES.pairLineOne;
      return {
        page: "thaiLatin",
        rows,
        script,
        name,
        idea,
        statement,
        offer: bookAnswerOf(view, "offer"),
        lines: pairLinesOf(lines, box, name),
        para:
          statement === null
            ? null
            : bookNote(
                statement,
                466,
                [
                  [21, 6],
                  [18, 7],
                ],
                name,
              ),
        rules: both
          ? ["loopless", "looped", "spread", "weight", "marks"]
          : ["two", script === "thai" ? "marks" : "lines"],
      };
    }),
  },
  {
    id: "inUseOpener",
    proto: 35,
    section: "inUse",
    opener: true,
    ground: "open",
    nodes: [],
    asks: null,
    art: "piece",
    read: symbolOf("inUseOpener"),
  },
  inUseRecord("glance", 36, "paper", readGlance),
  inUseRecord("phones", 41, "violet", readPhones),
  inUseRecord("poster", 43, "photo", readPoster),
  inUseRecord("panel", 44, "photo", readPanel),
  inUseRecord("picture", 45, "paper", readPicture),
  inUseRecord("cardSign", 46, "violet", readCardSign),
  inUseRecord("papers", 47, "table", readPapers),
  inUseRecord("badge", 48, "photo", readBadge),
  {
    id: "notTested",
    proto: 51,
    section: null,
    ground: "paper",
    nodes: [],
    asks: null,
    read: (context) => {
      const palette = paletteOf(context);
      const color = bookNodeOf(context.view, "color");
      const crowd = color.carried?.crowd?.result;
      const ratios = palette === null ? [] : readPairsOf(palette);
      const numberOf = (id: BookSheetId) => BOOK_PAGES.findIndex((p) => p.id === id) + 1;
      return {
        value: {
          page: "notTested",
          hasLogo: context.values["logo-mark"] !== null,
          ratios,
          compared: crowd === undefined || crowd === "not-run" ? null : crowd,
          measured: {
            reads: ratios.length === 0 ? null : numberOf("reads"),
            rivals: crowd === undefined || crowd === "not-run" ? null : numberOf("market"),
          },
          ids: BOOK_RULE_IDS,
        },
      };
    },
  },
];

/**
 * The big shape of a page, from the mock: `symbol` is `[x, y, height]` of the symbol run off the
 * page, `name` is `[x, y, width]` of a name that is the whole logo; units of the page.
 */
export const BOOK_PAGE_SHAPES: Partial<
  Record<
    BookSheetId,
    { symbol: readonly [number, number, number]; name: readonly [number, number, number] | null }
  >
> = {
  cover: { symbol: [572, -36, 820], name: null },
  brandOpener: { symbol: [627, 14, 850], name: [462, 300, 767] },
  idea: { symbol: [690, 20, 800], name: [589, 402, 640] },
  positioning: { symbol: [700, -96, 800], name: [51, 536, 500] },
  logoOpener: { symbol: [560, -190, 1240], name: [462, 230, 767] },
  colourOpener: { symbol: [548, 322, 900], name: [462, 420, 767] },
  inUseOpener: { symbol: [748, -150, 1010], name: [462, 300, 767] },
};

/** How wide the two ends of the foot may be where they must stay in a field, in units. */
export const BOOK_FOOT = { room: 900, last: 560 } as const;
export const BOOK_PAGE_FOOT: Partial<Record<BookSheetId, { room: number; last: number }>> = {
  contents: { room: 262, last: 262 },
  name: { room: 436, last: 560 },
  positioning: { room: 520, last: 590 },
  grounds: { room: 356, last: 356 },
  doNot: { room: 356, last: 356 },
  reads: { room: 356, last: 560 },
  colourRules: { room: 650, last: 560 },
  typefaces: { room: 436, last: 560 },
  cardSign: { room: 500, last: 500 },
};

/**
 * The row at the foot: who made the page, the one line that says why, and the steps that line
 * names. `opens` of the page is the step its button opens.
 */
export type BookRow = {
  who: BookBy | "notYet" | "skipped" | "check" | null;
  /** `cut` stands after it when a text of the page is cut. */
  line: "answerAt" | "goOnAt" | "waits" | "stale" | null;
  nodes: BookNode[];
  cut: boolean;
};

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
  /** Null on a page that rests on nothing: the contents, the openers and the last page. */
  row: BookRow | null;
  /** The ground under each corner: head start, head end, foot start, foot end. */
  corners: [BookGroundName, BookGroundName, BookGroundName, BookGroundName];
  /** "ฉบับร่าง" stands beside the name: the page has a mark, or the contents lists one that has. */
  edition: boolean;
  /** The label of the logo, on a page whose body shows it or a piece of it. */
  logoArt: { modelId: string; art: "logo" | "piece" } | null;
  /** Null while the board holds nothing for the page: it asks, and is not printed. */
  value: BookSheetValue | null;
};

export type BookColumn = {
  section: BookSection | null;
  /** The number at the head of the column. */
  from: number;
  /** The chapter's numeral. */
  numeral: string | null;
  /** True when every page of the chapter asks. */
  bare: boolean;
  /** Every page of the column, with a flag on one that asks. */
  pages: Array<{ id: BookSheetId; n: number; asks: boolean }>;
};

export type BookPages = {
  /** The working name, else the project's name. */
  name: string;
  theme: BookTheme;
  /** The picked draft, else the carried one: its pieces stand at the head of every page. */
  logo: BookLogo | null;
  /** What the cut is told of each picture a page draws, by the draft's id (ORV-375 `about`). */
  cuts: Record<string, BookCut>;
  pages: BookSheet[];
  /** The columns of the contents page, one for each chapter. */
  contents: BookColumn[];
  /** The pages with a mark, which the contents says on screen only. */
  waiting: number;
  /** What print and the PDF hold, in order. */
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

const four = (ground: BookGroundName): BookSheet["corners"] => [ground, ground, ground, ground];
/** The corners of a row of fields: the first field at the start, the last at the end. */
const sides = (fields: ReadonlyArray<{ ground: BookGroundName }>): BookSheet["corners"] => {
  const a = fields[0]?.ground ?? "canvas";
  const z = fields.at(-1)?.ground ?? a;
  return [a, z, a, z];
};

function cornersOf(value: BookSheetValue | null): BookSheet["corners"] {
  if (value === null) return four("canvas");
  switch (value.page) {
    case "cover":
      return four("signature");
    case "brandOpener":
    case "logoOpener":
    case "colourOpener":
    case "idea":
    case "why":
    case "inUseOpener":
    case "poster":
    case "panel":
    case "badge":
    case "papers":
      return four("deep");
    case "phones":
      return four("signature");
    case "cardSign":
      return ["signature", "deep", "signature", "deep"];
    case "contents":
    case "name":
    case "typefaces":
      return sides(value.fields);
    case "grounds":
      return sides(value.grounds);
    case "history":
      return sides(value.drafts);
    case "market":
    case "logoIdea":
    case "onDark":
    case "thaiLatin":
      return four("dark");
    case "positioning":
      return ["deep", "deep", "deep", value.value === null ? "deep" : "signatureDark"];
    case "doNot":
      return ["dark", "white", "white", "white"];
    case "colourRules":
      return ["canvas", "dark", "white", "signature"];
    case "reads": {
      const of = (i: number) => value.pairs[i]?.ground ?? value.pairs[0]?.ground ?? "canvas";
      const last = value.pairs.length - 1;
      // In one row the last field is under both end corners.
      if (value.pairs.length <= 3) return [of(0), of(last), of(0), of(last)];
      return [of(0), of(2), of(value.pairs[0]?.tall ? 0 : 3), of(last)];
    }
    case "audience":
    case "personality":
    case "primary":
    case "colours":
    case "typeSizes":
    case "glance":
    case "picture":
    case "notTested":
      return four("canvas");
  }
}

const hasCut = (held: unknown): boolean =>
  typeof held === "object" &&
  held !== null &&
  ((held as { cut?: unknown }).cut === true ||
    (held as { neverCut?: unknown }).neverCut === true ||
    Object.values(held).some(hasCut));

/** The waits a row names: three at most, and on a page of several fields the first alone. */
const ROW_NODES = 3;

function rowOf(
  record: BookPageRecord,
  state: Pick<BookSheet, "mark" | "by" | "waitsFor" | "opens">,
  value: BookSheetValue | null,
): BookRow | null {
  const { mark, by, waitsFor, opens } = state;
  const cut = hasCut(value);
  if (mark === "open" || mark === "skipped") {
    const goOn = mark === "skipped" || record.after !== undefined || record.asks === "logo-mark";
    return {
      who: mark === "open" ? "notYet" : "skipped",
      line: goOn ? "goOnAt" : "answerAt",
      nodes: opens === null ? [] : [opens],
      cut,
    };
  }
  if (mark === "check") return { who: "check", line: "stale", nodes: [], cut };
  if (mark === "draft") {
    // The kind of logo is decided with the logo, so it is named only when it is all that waits.
    const named = waitsFor.filter((node) => node !== "logo-type");
    const nodes = (named.length === 0 ? waitsFor : named).slice(0, record.split ? 1 : ROW_NODES);
    return { who: by, line: "waits", nodes, cut };
  }
  return by === null ? null : { who: by, line: null, nodes: [], cut };
}

/** The state of a page: an empty one asks its step, else the rules of `bookStateOf`. */
function sheetOf(context: Context, record: BookPageRecord, n: number): BookSheet {
  const { view, values } = context;
  const { id, proto, section, ground, nodes } = record;
  // With no colour the logo cannot be drawn in it: the page of the colours comes first.
  const colourless = record.inUse === true && values.color === null;
  const asks = colourless ? "color" : record.asks;
  const after = colourless ? "colours" : record.after;
  const head = { id, n, proto, section, ground };
  const read = record.read(context);
  const art = logoOf(context)?.art;
  let state: Pick<BookSheet, "mark" | "by" | "waitsFor" | "opens" | "after">;
  if (read === null) {
    const skipped =
      asks !== null && asks in values && bookHeldOf(view, asks as BookPageNode).skipped;
    state = {
      mark: skipped ? "skipped" : "open",
      by: null,
      waitsFor: [],
      opens: asks,
      after: after ?? null,
    };
  } else {
    const shows = read.shows ?? nodes.filter((node) => values[node] !== null);
    const found = bookStateOf(view, values, shows);
    state = {
      ...found,
      by: record.own ? "own" : found.by,
      opens: found.opens ?? read.opens ?? null,
      after: null,
    };
  }
  const value = read?.value ?? null;
  return {
    ...head,
    ...state,
    row: rowOf(record, state, value),
    corners: cornersOf(value),
    edition: state.mark !== null,
    logoArt:
      value === null || record.art === undefined || art === undefined
        ? null
        : { modelId: art.modelId, art: record.art },
    value,
  };
}

/** The columns of the contents: every page of the list, the ones that ask flagged. */
function contentsOf(pages: readonly BookSheet[]): BookColumn[] {
  const openers = new Set(BOOK_PAGES.filter((r) => r.opener).map((r) => r.id));
  // The cover and the contents stand before the chapters and are not listed.
  const after = pages.filter((p) => p.section === null && p.id !== "cover" && p.id !== "contents");
  const rowsOf = (list: readonly BookSheet[]) =>
    list.map(({ id, n, value }) => ({ id, n, asks: value === null }));
  return BOOK_SECTIONS.map((section, i) => {
    const all = pages.filter((p) => p.section === section);
    const listed = rowsOf(all.filter((p) => !openers.has(p.id)));
    return {
      section,
      from: all[0]?.n ?? 0,
      numeral: `0${i + 1}`,
      bare: listed.every((p) => p.asks),
      // The last chapter's column ends with the pages after the chapters.
      pages: i === BOOK_SECTIONS.length - 1 ? [...listed, ...rowsOf(after)] : listed,
    };
  });
}

const cutOf = ({ logoType, name }: LogoMarkPick["frame"]): BookCut => ({
  nameAlone: logoType === "wordmark",
  name,
});

/** Every picture a page draws: the drafts of the round, the carried one and the pick. */
function cutsOf(view: BusinessView): Record<string, BookCut> {
  const { round, pick, drafted } = bookNodeOf(view, "logo-mark");
  return Object.fromEntries([
    ...(round === null ? [] : round.drafts.map((d) => [d.id, cutOf(round.frame)] as const)),
    ...[drafted, pick].flatMap((held) =>
      held === null ? [] : [[held.draftId, cutOf(held.frame)] as const],
    ),
  ]);
}

/** The record of the book, worked out from the view in one read. */
export function bookPagesOf(view: BusinessView): BookPages {
  return bookCutOnce(() => recordOf(view));
}

function recordOf(view: BusinessView): BookPages {
  const values = bookValuesOf(view);
  const color = bookNodeOf(view, "color");
  const theme = bookThemeOf(
    values.color,
    (color.decisions?.neutral ?? color.drafted?.neutral)?.value ?? null,
    (color.decisions?.canvas ?? color.drafted?.canvas)?.value ?? null,
  );
  const context: Context = { view, values, theme, name: values.name ?? view.projectName };
  const sheets = BOOK_PAGES.map((record, i) => sheetOf(context, record, i + 1));
  const waiting = sheets.filter((p) => p.mark !== null).length;
  const pages = sheets.map((p) => (p.id === "contents" ? { ...p, edition: waiting > 0 } : p));
  const contents = contentsOf(pages);
  // The opener of a chapter in which every page asks is not printed either.
  const bare = new Set(contents.filter((c) => c.bare).map((c) => c.section));
  const openers = new Set(BOOK_PAGES.filter((r) => r.opener).map((r) => r.id));
  return {
    name: context.name,
    theme,
    logo: logoOf(context)?.art ?? null,
    cuts: cutsOf(view),
    pages,
    contents,
    waiting,
    print: pages
      .filter((p) => p.value !== null && !(openers.has(p.id) && bare.has(p.section)))
      .map((p) => p.id),
    outOfDate: BOOK_SECTIONS.flatMap((section) => {
      const found = pages.find((p) => p.section === section && p.mark === "check");
      return found?.opens ? [{ section, opens: found.opens }] : [];
    }),
    sources: bookMakersOf(
      view,
      values,
      // A page that holds nothing is not printed, so the sources do not name it, nor a part that its
      // page still asks for.
      SHOWN_ON.flatMap(([node, id]) => {
        const at = pages.findIndex((p) => p.id === id);
        const value = pages[at]?.value;
        const asked =
          node === "architecture" && value?.page === "name" && value.architecture === null;
        return value && !asked ? [{ node, page: at + 1 }] : [];
      }),
    ),
  };
}
