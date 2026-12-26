/**
 * The text rules of the Brand Book (ORV-361 design section 6): `book-fit-1`, the size of a text,
 * `phrase-first-2`, where a Thai line ends (`thai-phrases.ts`), `name-keep-1` and `name-keep-2`,
 * and `book-lead-1`, how far the lines of large Thai stand apart. All are worked out once, on the
 * server, from the letter widths of the repo's own fonts: nothing is measured in a browser. Sizes are units of the 1280 by 800 page (`bookSetIn`;
 * `bookSet` keeps the 1188 by 840 sheet of the older book), and pixels for the phone form. No
 * character is ever added to a text.
 */

import { BOOK_ADVANCES } from "./book-advances";
import {
  bookLineStartsOf,
  bookPhrasesOf,
  bookStretchesOf,
  BOOK_CUT,
  type BookPhrase,
} from "./thai-phrases";

/** `heading` is Anuphan and Inter at 600; `reading` Sarabun and Inter at 400, `readingBold` at 600. */
export type BookFace = keyof typeof BOOK_ADVANCES;

// Thai marks above and below, and the hand-set break, take no width.
const NO_WIDTH = /[\p{Mn}\u200B-\u200D]/u;
const THAI = /[\u0E00-\u0E7F]/;
const words = new Intl.Segmenter("th", { granularity: "word" });
const letters = new Intl.Segmenter("th", { granularity: "grapheme" });
const isThai = (text: string): boolean => THAI.test(text);

/** The width of a text in em. A letter no font file holds counts one em. */
export function bookWidthOf(text: string, face: BookFace): number {
  let width = 0;
  for (const c of text) {
    if (!NO_WIDTH.test(c)) width += BOOK_ADVANCES[face][c] ?? 1;
  }
  return width;
}

/** A Thai phrase is what stands between two spaces; one of this many em or less stays on one line. */
export const BOOK_PHRASE_EM = 8;
const phrasesOf = (text: string): string[] =>
  isThai(text) ? text.split(/\s+/).filter(Boolean) : [text];

const wordsOf = (text: string): string[] => [...words.segment(text)].map((s) => s.segment);

/**
 * The lines a text takes when a line holds `em`: phrases side by side, a longer one word by word.
 * Running text is not `phrased`: a browser breaks it after any word.
 */
export function bookLinesOf(
  text: string,
  em: number,
  face: BookFace,
  phrased = true,
  unitsOf: (phrase: string) => string[] = wordsOf,
): number {
  const space = bookWidthOf(" ", face);
  let lines = 0;
  let used = Infinity;
  for (const phrase of phrased ? phrasesOf(text) : [text]) {
    const width = bookWidthOf(phrase, face);
    if (width <= em) {
      if (used + space + width <= em) used += space + width;
      else {
        lines += 1;
        used = width;
      }
      continue;
    }
    lines += 1;
    used = 0;
    for (const segment of unitsOf(phrase)) {
      const w = bookWidthOf(segment, face);
      if (segment !== " " && used + w > em) {
        lines += 1;
        used = 0;
      }
      used += w;
    }
    // The next Thai phrase starts a line of its own.
    if (isThai(text)) used = em;
  }
  return lines;
}

/**
 * `name-keep-1`: a name of this many letters or less never breaks inside a text. A large text also
 * asks that it fits the phone's line at the smallest phone step (`maxEm`).
 */
export const BOOK_NAME_KEEP_MAX = 24;
const keptName = (text: string, name: string | undefined, maxEm = Infinity): string | null =>
  name !== undefined &&
  name !== "" &&
  name !== text &&
  [...letters.segment(name)].length <= BOOK_NAME_KEEP_MAX &&
  bookWidthOf(name, "heading") <= maxEm &&
  text.includes(name)
    ? name
    : null;

/** A number in a text that is not Thai: it never breaks. */
const DIGITS = /(\d[\d.,:%]*)/;

/** `name-keep-2`: words a name leans on. A line of the name never ends on one. */
export const BOOK_NAME_TITLES: readonly string[] =
  "คุณ ป้า ลุง น้า อา ตา ยาย เจ๊ เฮีย แม่ พ่อ นาย ร้าน บ้าน ครัว ไร่ สวน สาขา ริม".split(" ");

/** The parts of a Thai name a line may break between: a title stays with the word after it. */
function nameGroupsOf(name: string): string[] {
  if (!isThai(name)) return [name];
  const groups: string[] = [];
  let held = "";
  let title = false;
  for (const segment of wordsOf(name)) {
    held += segment;
    // A space after a title is held with it.
    title = BOOK_NAME_TITLES.includes(segment) || (title && segment.trim() === "");
    if (title && held.length < BOOK_NAME_KEEP_MAX) continue;
    groups.push(held);
    held = "";
  }
  return latinJoined(held === "" ? groups : [...groups, held]);
}

/**
 * In a name of two scripts the Latin words stay together while they are a phrase of
 * `BOOK_PHRASE_EM` or less: the line breaks between the scripts.
 */
function latinJoined(groups: readonly string[]): string[] {
  const latin = (group: string | undefined) =>
    group !== undefined && group.trim() !== "" && !isThai(group);
  const out: string[] = [];
  for (const group of groups) {
    const space = out.at(-1);
    const before = out.at(-2);
    const joined = `${before}${space}${group}`;
    if (
      latin(group) &&
      space?.trim() === "" &&
      latin(before) &&
      bookWidthOf(joined, "heading") <= BOOK_PHRASE_EM
    ) {
      out.splice(-2, 2, joined);
    } else out.push(group);
  }
  return out;
}

/**
 * A run of a text; `keep` runs never break. Two keep runs side by side may break between. `line`: a
 * line of large Thai starts at this run, on the sheet, on the phone or on both.
 */
export type BookRun = { text: string; keep: boolean; line?: "sheet" | "phone" | "both" };

const ownRunsOf = (text: string): BookRun[] =>
  text
    .split(DIGITS)
    .map((run, at) => ({ text: run, keep: at % 2 === 1 }))
    .filter((run) => run.text !== "");

const groupRunsOf = (name: string): BookRun[] =>
  nameGroupsOf(name).map((group) => ({ text: group, keep: group.trim() !== "" }));

/** The runs of a text that is not Thai, or of the brand's name alone: a short name is one run. */
function runsOf(text: string, name: string | undefined, maxEm = Infinity): BookRun[] {
  if (name === undefined || name === "" || !text.includes(name)) return ownRunsOf(text);
  // A Latin name breaks at its spaces, so it has no groups of its own.
  if (text === name) return isThai(name) ? groupRunsOf(text) : ownRunsOf(text);
  const named: BookRun[] =
    keptName(text, name, maxEm) !== null ? [{ text: name, keep: true }] : ownRunsOf(name);
  return text.split(name).flatMap((part, i) => [...(i === 0 ? [] : named), ...ownRunsOf(part)]);
}

/** Where the brand's name stands in a Thai text: whole where it is kept, else group by group. */
function namedOf(text: string, name: string | undefined, maxEm: number): Array<[number, number]> {
  if (name === undefined || name === "") return [];
  const parts = keptName(text, name, maxEm) === null ? nameGroupsOf(name) : [name];
  const spans: Array<[number, number]> = [];
  for (let at = text.indexOf(name); at >= 0; at = text.indexOf(name, at + 1)) {
    let from = at;
    for (const part of parts) {
      // A space after a title stays inside its group.
      if (part.trim() !== "") spans.push([from, from + part.trimEnd().length]);
      from += part.length;
    }
  }
  return spans;
}

/** The name alone: its groups are its pieces, and a space between two ends a phrase. */
function namePhrasesOf(name: string): BookPhrase[] {
  const phrases: BookPhrase[] = [];
  let space = "";
  let open = false;
  for (const group of nameGroupsOf(name)) {
    const text = group.trim();
    if (text === "") {
      space += group;
      open = false;
      continue;
    }
    const piece = { text, before: BOOK_CUT.stretch };
    if (open) phrases.at(-1)?.pieces.push(piece);
    else phrases.push({ space, pieces: [piece] });
    space = group.slice(group.trimEnd().length);
    open = space === "";
  }
  return phrases;
}

/** The texts already cut in the read that is under way, by text and by where the name stands. */
let cutInRead: Map<string, BookPhrase[]> | null = null;

/**
 * Runs `read` with each Thai text cut into phrases once, however many steps and pages ask for it
 * (ORV-361-SEC-1). The cuts are dropped when the read ends; no caller changes one.
 */
export function bookCutOnce<T>(read: () => T): T {
  const before = cutInRead;
  cutInRead = new Map();
  try {
    return read();
  } finally {
    cutInRead = before;
  }
}

/** A Thai text in phrases of pieces; null for a text that is not Thai. */
function phrasedOf(text: string, name: string | undefined, maxEm: number): BookPhrase[] | null {
  if (!isThai(text)) return null;
  const whole = text === name;
  const named = whole ? [] : namedOf(text, name, maxEm);
  const key = JSON.stringify([whole, named, text]);
  const held = cutInRead?.get(key);
  if (held) return held;
  const phrases = whole ? namePhrasesOf(text) : bookPhrasesOf(text, named);
  cutInRead?.set(key, phrases);
  return phrases;
}

/**
 * The pieces of a phrase that no line may end inside, read from the runs the page draws of it
 * (S3, S4): a line may end at a space, between Thai words and between two kept runs, and never
 * inside a kept run. A space outside a kept run is a piece of its own.
 */
function piecesOf(phrase: string, runs: readonly BookRun[]): string[] {
  const kept: Array<[number, number]> = [];
  const seams = new Set<number>();
  let at = 0;
  runs.forEach((run, i) => {
    if (run.keep) kept.push([at, at + run.text.length]);
    at += run.text.length;
    if (run.keep && runs[i + 1]?.keep) seams.add(at);
  });
  const found = [...words.segment(phrase)];
  const pieces: string[] = [];
  let from = 0;
  found.slice(1).forEach((next, i) => {
    const before = found[i] as Intl.SegmentData;
    const open =
      before.segment.trim() === "" ||
      next.segment.trim() === "" ||
      (before.isWordLike === true &&
        next.isWordLike === true &&
        (isThai(before.segment) || isThai(next.segment)));
    const inside = kept.some(([start, end]) => start < next.index && next.index < end);
    if (!seams.has(next.index) && (!open || inside)) return;
    pieces.push(phrase.slice(from, next.index));
    from = next.index;
  });
  return [...pieces, phrase.slice(from)];
}

export type BookText = {
  text: string;
  lang: "th" | "en";
  /** Units of the sheet. */
  size: number;
  /** Line height of the large type; a cut text stands further apart. */
  leading: number;
  /** The size in the phone form, in pixels; null where the phone form has a fixed one. */
  phoneSize: number | null;
  /** The lines the sheet may show; null where the text is never clamped. */
  maxLines: number | null;
  /** True when the sheet ends the text with an ellipsis. The phone form never does. */
  cut: boolean;
  /** A tone mark stands on a vowel in the first stretch: the text starts 12 units lower. */
  high: boolean;
  runs: BookRun[][];
};

const leadingOf = (text: string): number => (isThai(text) ? 1.42 : 1.12);
const CUT_LEADING = 1.5;
/** A little less than the line, so a rounding never pushes a word over it. */
const LINE_SHARE = 0.985;
/**
 * Large English has no lines of the record to hold it, and a system may draw it 5 percent wider
 * than the font says, so it is counted a line that much shorter.
 */
const ENGLISH_SHARE = 0.945;
/** A note is held to its lines, so it takes more room for the rounding. */
const NOTE_SHARE = 0.95;

/**
 * The specimens of pages 3.1, 3.2 and 4.1 (design section 12): the two Thai typeface names in Thai
 * letters, since their files hold no Latin ones, and the sample letters and lines. They show a
 * typeface and are not words to translate, so they are the same in both languages.
 */
export const BOOK_SPECIMENS = {
  face: { anuphan: "อนุพันธ์", sarabun: "สารบรรณ", inter: "Inter" },
  sample: {
    thai: "กขค อักษรของแบรนด์ Aa 123",
    thaiOnly: "กขค อักษรของแบรนด์",
    latin: "Aa Bb Cc 123",
  },
  /** The two or four letters of a colour sample, by the scripts the brand writes in. */
  pair: { "thai-latin": "Aa กข", thai: "กข", latin: "Aa" },
} as const;

const PHONE_STEPS = [96, 84, 72, 60, 52, 44, 38, 34, 30, 28];
const PHONE_WIDTH = 288;
/** The phone steps of the 1280 by 800 book: the brand's words, 88 down to 24. */
export const BOOK_PHONE_STEPS: readonly number[] = [88, 76, 66, 58, 50, 44, 38, 34, 30, 27, 24];

/** The large texts of the older sheet: their steps and their room, in units (and the phone's height). */
export const BOOK_BOXES = {
  name: {
    steps: [264, 236, 212, 190, 170, 152, 136, 120, 106, 94, 82, 72, 62, 54, 44],
    width: 1084,
    height: 480,
    phoneHeight: 340,
  },
  idea: {
    steps: [168, 150, 134, 120, 108, 96, 86, 76, 68, 60, 52, 44],
    width: 664,
    height: 640,
    phoneHeight: 360,
  },
  statement: { steps: [62, 56, 50, 46, 42, 38, 34], width: 664, height: 560, phoneHeight: 360 },
  sentence: { steps: [68, 60, 52, 46, 40, 34], width: 690, height: 360, phoneHeight: 220 },
  offer: { steps: [64, 56, 50, 44, 38, 32, 28], width: 690, height: 260, phoneHeight: 200 },
  headline: {
    steps: [134, 120, 108, 96, 86, 76, 68, 60, 52],
    width: 664,
    height: 300,
    phoneHeight: 200,
  },
} as const;

export type BookBox = keyof typeof BOOK_BOXES;

/** The room of a large text: its steps from the largest down, its box, and the phone's room. */
export type BookRoom = {
  steps: readonly number[];
  width: number;
  height: number;
  phoneHeight: number;
  /** 288 with none. */
  phoneWidth?: number;
  /** The phone's steps where they are not the book's. */
  phoneSteps?: readonly number[];
  /** `heading` with none. */
  face?: BookFace;
  /** `book-lead-1` with none. */
  lead?: number;
};

/** The last steps of both hold the 120 characters a project name may have. */
const COVER_STEPS = [112, 100, 88, 78, 68, 60, 52, 46, 40, 36] as const;
const DRAFT_NAME_STEPS = [264, 236, 210, 186, 164, 146, 130, 114, 100, 88, 76, 66, 58, 50] as const;

/**
 * The boxes of the large texts of the 25 pages (design section 7, with the mock's measures), in
 * units of the 1280 by 800 page; 1178 is the page without its side margins. The record sizes the
 * person's words with them, and a screen sizes a sentence of ours.
 */
export const BOOK_PAGE_BOXES = {
  /** A page that asks its question. */
  ask: {
    steps: [128, 112, 98, 86, 76, 68, 60],
    width: 1178,
    height: 470,
    phoneHeight: 340,
  },
  /** The name on the cover: beside the symbol with white ink, the width of the page with dark. */
  cover: { steps: COVER_STEPS, width: 486, height: 370, phoneHeight: 250 },
  coverDarkInk: { steps: COVER_STEPS, width: 1178, height: 370, phoneHeight: 250 },
  coverNoSymbol: {
    steps: [220, 196, 172, 150, 132, 116, 102, 90, 78, 68, 60],
    width: 1178,
    height: 370,
    phoneHeight: 250,
  },
  idea: {
    steps: [160, 146, 132, 118, 106, 94, 84, 74, 66, 58, 50, 44],
    width: 1178,
    height: 400,
    phoneHeight: 330,
  },
  /** The name over the three fields of its page. */
  nameRun: { steps: DRAFT_NAME_STEPS, width: 1178, height: 430, phoneHeight: 240 },
  /** What customers choose instead: alone on its page, and beside the ring. */
  marketAlone: {
    steps: [128, 114, 102, 92, 82, 72, 64, 56, 48, 42],
    width: 1178,
    height: 440,
    phoneHeight: 340,
  },
  market: { steps: [52, 48, 44, 40, 36, 32, 28], width: 474, height: 250, phoneHeight: 240 },
  /** The statement over the block of what only this brand gives, and without the block. */
  statement: {
    steps: [76, 70, 64, 58, 54, 50, 46, 42, 38, 34],
    width: 1130,
    height: 300,
    phoneHeight: 400,
  },
  statementAlone: {
    steps: [76, 70, 64, 58, 54, 50, 46, 42, 38, 34],
    width: 1130,
    height: 540,
    phoneHeight: 400,
  },
  only: { steps: [56, 52, 48, 44, 40, 36, 32, 28], width: 590, height: 130, phoneHeight: 240 },
  customers: {
    steps: [60, 54, 48, 42, 38, 34, 30, 26],
    width: 525,
    height: 388,
    phoneHeight: 240,
  },
  problem: { steps: [48, 44, 40, 36, 32, 28, 24], width: 525, height: 260, phoneHeight: 240 },
  /** How the personality reads as one sentence. */
  sentence: { steps: [44, 40, 36, 32, 28], width: 1178, height: 118, phoneHeight: 240 },
  /** The sentence of the brief a logo was drawn from. */
  brief: { steps: [62, 56, 50, 46, 42, 38], width: 1178, height: 150, phoneHeight: 340 },
  /** The name and the core idea in the sum of the logo's idea. */
  equation: {
    steps: [72, 66, 60, 54, 48, 42, 38, 34, 30, 27, 24],
    width: 330,
    height: 240,
    phoneHeight: 120,
  },
  quote: {
    steps: [40, 36, 32, 28, 24],
    width: 400,
    height: 104,
    phoneHeight: 130,
    phoneWidth: 250,
  },
  /** The core idea in the scene of the dark grounds page. */
  darkIdea: {
    steps: [84, 76, 68, 60, 54, 48, 42, 38, 34, 30, 27],
    width: 610,
    height: 210,
    phoneHeight: 170,
    phoneWidth: 246,
  },
  /** The typed name in the cell of what not to do. */
  typed: {
    steps: [46, 40, 34, 29, 25, 21, 18, 16],
    width: 200,
    height: 88,
    phoneSteps: [17, 15, 13],
    phoneWidth: 124,
    phoneHeight: 84,
    face: "reading",
    lead: 1.8,
  },
  /** The name inside a small field: two lines sooner than cut. */
  nameBar: { steps: [27, 24, 21, 18, 16], width: 290, height: 66, phoneHeight: 300 },
  namePlate: { steps: [27, 24, 21, 18, 16], width: 616, height: 84, phoneHeight: 300 },
  /** One line in each script, and in one script alone. */
  pairLine: {
    steps: [104, 96, 88, 80, 72, 64, 56, 48, 42],
    width: 1178,
    height: 172,
    phoneHeight: 170,
  },
  pairLineOne: {
    steps: [144, 130, 116, 104, 92, 82, 74],
    width: 1178,
    height: 300,
    phoneHeight: 170,
  },
} as const satisfies Record<string, BookRoom>;

const TONE_ON_VOWEL = /[\u0E31\u0E34-\u0E37][\u0E48-\u0E4E]|[\u0E48-\u0E4B]\u0E33/;

/** A tone mark stands on a vowel in the first stretch of a Thai text. */
function highOf(phrases: readonly BookPhrase[] | null): boolean {
  const [first] = bookStretchesOf(phrases?.[0]?.pieces ?? []);
  return TONE_ON_VOWEL.test((first ?? []).map((piece) => piece.text).join(""));
}

/**
 * `book-lead-1`: how far the lines of large type stand apart. Thai takes what the marks of that
 * text need, up and down, between 1.2 and 1.47, the most any mark of Anuphan asks.
 */
export function bookLeadOf(text: string): number {
  if (!isThai(text)) return 1.12;
  const up = TONE_ON_VOWEL.test(text) ? 1.11 : /[ใไโ]/.test(text) ? 0.93 : 0.87;
  const down = /[\u0E38-\u0E3A]/.test(text) ? 0.3 : /[ญฐฎฏฤฦ]/.test(text) ? 0.23 : 0.02;
  return Math.min(1.47, Math.max(1.2, Math.round((up + down + 0.06) * 100) / 100));
}

/** A stretch of this many em or less stands on one line: on the sheet, and on a phone. */
const STRETCH_EM = { sheet: BOOK_PHRASE_EM, phone: 9.4 } as const;

type Fit = {
  size: number;
  fits: boolean;
  linesAt: (size: number) => number;
  /** The pieces a line starts at, for a Thai text. */
  starts: number[];
};

type Measure = {
  steps: readonly number[];
  width: number;
  height: number;
  lead: number;
  face: BookFace;
  stretchEm: number;
};

/**
 * `book-fit-1`: the largest step at which every piece fits the line; every phrase of 8 em or less,
 * and every stretch of `stretchEm` or less, stands on one line; a longer stretch takes a line for
 * every 8 em of it at most; and all lines fit the height. Else the smallest step.
 */
function fit(
  text: string,
  phrases: readonly BookPhrase[] | null,
  name: string | undefined,
  maxEm: number,
  { steps, width, height, lead, face, stretchEm }: Measure,
): Fit {
  const widthOf = (part: string) => bookWidthOf(part, face);
  const share = phrases === null ? ENGLISH_SHARE : LINE_SHARE;
  const roomAt = (size: number) => (width / size) * share;
  let whole: (em: number) => boolean;
  let linesAt: (size: number) => number;
  if (phrases === null) {
    const pieces = piecesOf(text, runsOf(text, name, maxEm));
    const widest = Math.max(...pieces.map((piece) => widthOf(piece.trim())));
    whole = (em) => widest <= em;
    linesAt = (size) => bookLinesOf(text, roomAt(size), face, true, () => pieces);
  } else {
    const joined = (pieces: BookPhrase["pieces"]) => pieces.map((piece) => piece.text).join("");
    const all = phrases.flatMap((phrase) => phrase.pieces);
    const stretches = phrases.flatMap((phrase) => bookStretchesOf(phrase.pieces));
    const oneLine = [
      ...all.map((piece) => widthOf(piece.text.trim())),
      ...phrases.map((p) => widthOf(joined(p.pieces))).filter((w) => w <= BOOK_PHRASE_EM),
      ...stretches.map((p) => widthOf(joined(p))).filter((w) => w <= stretchEm),
    ];
    const widest = Math.max(0, ...oneLine);
    const long = stretches
      .map((pieces) => ({ pieces, em: widthOf(joined(pieces)) }))
      .filter(({ em }) => em > stretchEm);
    whole = (em) =>
      widest <= em &&
      long.every(
        (stretch) =>
          bookLineStartsOf([{ space: "", pieces: stretch.pieces }], em, widthOf).length <=
          Math.ceil(stretch.em / BOOK_PHRASE_EM),
      );
    linesAt = (size) => bookLineStartsOf(phrases, roomAt(size), widthOf).length;
  }
  const found = steps.find((size) => whole(roomAt(size)) && linesAt(size) * lead * size <= height);
  const size = found ?? Math.min(...steps);
  const starts = phrases === null ? [] : bookLineStartsOf(phrases, roomAt(size), widthOf);
  return { size, fits: found !== undefined, linesAt, starts };
}

/**
 * The runs of a Thai text: a piece is a run that does not break, unless it is wider than `em`. Large
 * type gives one block to each phrase; any other text is one block, exactly as typed. `starts` are
 * the pieces a line starts at on each form.
 */
function phraseRunsOf(
  phrases: readonly BookPhrase[],
  large: boolean,
  face: BookFace,
  em = Infinity,
  starts: { sheet: readonly number[]; phone: readonly number[] } = { sheet: [], phone: [] },
): BookRun[][] {
  let at = 0;
  const blocks = phrases.map(({ space, pieces }) => ({
    space,
    runs: pieces.map(({ text }): BookRun => {
      const sheet = at > 0 && starts.sheet.includes(at);
      const phone = at > 0 && starts.phone.includes(at);
      at += 1;
      const run = { text, keep: bookWidthOf(text.trim(), face) <= em };
      if (!sheet && !phone) return run;
      return { ...run, line: sheet && phone ? "both" : sheet ? "sheet" : "phone" };
    }),
  }));
  if (large) return blocks.map((block) => block.runs);
  return [
    blocks.flatMap(({ space, runs }) =>
      space === "" ? runs : [{ text: space, keep: false }, ...runs],
    ),
  ];
}

/**
 * The runs of `text` as the page draws them. Large Thai type gives one block to each phrase, and the
 * screen puts one space between two blocks; every other text is one block, exactly as typed.
 */
export function bookRunsOf(text: string, name?: string, large = false): BookRun[][] {
  const phrases = phrasedOf(text, name, Infinity);
  return phrases === null ? [runsOf(text, name)] : phraseRunsOf(phrases, large, "reading");
}

type BookRules = {
  leadOf: (text: string) => number;
  phoneSteps: readonly number[];
};

function setOf(text: string, room: BookRoom, name: string | undefined, rules: BookRules): BookText {
  const { steps, width, height, phoneHeight, phoneWidth = PHONE_WIDTH } = room;
  const { phoneSteps = rules.phoneSteps, face = "heading" } = room;
  const leading = room.lead ?? rules.leadOf(text);
  // A name wider than the phone's line at the smallest step is no single run.
  const maxEm = phoneWidth / Math.min(...phoneSteps);
  const phrases = phrasedOf(text, name, maxEm);
  const sheet = fit(text, phrases, name, maxEm, {
    steps,
    width,
    height,
    lead: leading,
    face,
    stretchEm: STRETCH_EM.sheet,
  });
  const phone = fit(text, phrases, name, maxEm, {
    steps: phoneSteps,
    width: phoneWidth,
    height: phoneHeight,
    lead: leading,
    face,
    stretchEm: STRETCH_EM.phone,
  });
  const { size, fits, linesAt } = sheet;
  // A word wider than the line also gives the smallest step, and is not a text that is cut. The
  // name is never cut in a body.
  const cut = !fits && text !== name && linesAt(size) * leading * size > height;
  // A piece wider than its line at the smallest step is no run of its own.
  const em = Math.min((width / Math.min(...steps)) * LINE_SHARE, maxEm * LINE_SHARE);
  return {
    text,
    lang: isThai(text) ? "th" : "en",
    size,
    leading: cut ? CUT_LEADING : leading,
    phoneSize: phone.size,
    maxLines: cut ? Math.floor(height / (size * CUT_LEADING)) : null,
    cut,
    high: highOf(phrases),
    runs:
      phrases === null
        ? [runsOf(text, name, maxEm)]
        : phraseRunsOf(phrases, true, face, em, { sheet: sheet.starts, phone: phone.starts }),
  };
}

/** True when a text stands whole in its box at one of the steps of the sheet. */
export function bookFitsIn(text: string, room: BookRoom, name?: string): boolean {
  const { steps, width, height, face = "heading" } = room;
  const maxEm = (room.phoneWidth ?? PHONE_WIDTH) / Math.min(...BOOK_PHONE_STEPS);
  return fit(text, phrasedOf(text, name, maxEm), name, maxEm, {
    steps,
    width,
    height,
    lead: room.lead ?? bookLeadOf(text),
    face,
    stretchEm: STRETCH_EM.sheet,
  }).fits;
}

/** The lines the sheet draws of a set heading in a box this wide. */
export function bookSetLinesOf(set: BookText, width: number): number {
  const runs = set.runs.flat();
  if (set.lang === "th") {
    return 1 + runs.filter((run) => run.line === "sheet" || run.line === "both").length;
  }
  const pieces = piecesOf(set.text, set.runs[0] ?? []);
  return bookLinesOf(set.text, (width / set.size) * LINE_SHARE, "heading", true, () => pieces);
}

/** A large text of the older sheet, sized for one of its boxes. */
export const bookSet = (text: string, box: BookBox, name?: string): BookText =>
  setOf(text, BOOK_BOXES[box], name, { leadOf: leadingOf, phoneSteps: PHONE_STEPS });

/** A large text of the 1280 by 800 book for a box: `book-fit-1` with `book-lead-1`. */
export const bookSetIn = (text: string, room: BookRoom, name?: string): BookText =>
  setOf(text, room, name, { leadOf: bookLeadOf, phoneSteps: BOOK_PHONE_STEPS });

/**
 * The boxes of the brand's words on a thing (ORV-371 design section 5), in units of the scene's
 * canvas. `Alone` is the form with no symbol: the idea alone on the right screen of page 41, and
 * beside a name that is the logo on page 44. A line under `BOOK_THING_MIN` where a thing is shown
 * small is left out there.
 */
export const BOOK_THING_BOXES = {
  phonesIdea: { steps: [27, 25, 23, 21, 19, 17, 16], width: 216, height: 118 },
  phonesIdeaAlone: { steps: [44, 40, 36, 32, 28, 25, 22, 20, 18], width: 214, height: 300 },
  posterIdea: { steps: [56, 50, 46, 42, 38, 34, 31, 28, 25, 22, 20], width: 300, height: 160 },
  panelIdea: { steps: [66, 62, 57, 52, 47, 43, 39, 35, 31, 28, 25], width: 312, height: 232 },
  panelIdeaAlone: { steps: [66, 62, 57, 52, 47, 43, 39, 35, 31, 28, 25], width: 400, height: 232 },
  /** What the share card says, and whether the core idea or the name says it. */
  shareTitle: { steps: [27, 24, 21], width: 575, height: 76 },
} as const;
/** The name under the app icon: one size, whole, in as many lines as it takes. */
export const BOOK_THING_NAME = { steps: [16], width: 234, height: 400, phoneHeight: 400 } as const;
export const BOOK_THING_MIN = { sheet: 14, phone: 13 } as const;

export type BookThingBox = { steps: readonly number[]; width: number; height: number };

/**
 * `thing-words-1`: a sentence stands whole on a thing, at the first step at which every word and
 * every short Thai phrase fits the line and all lines fit the box; null where the last step does
 * not hold it. Nothing on a thing is cut.
 */
export function bookWholeOf(text: string, box: BookThingBox, name?: string): BookText | null {
  const { steps, width, height } = box;
  const leading = bookLeadOf(text);
  const maxEm = (width / Math.min(...steps)) * LINE_SHARE;
  const phrases = phrasedOf(text, name, maxEm);
  const { size, fits, starts } = fit(text, phrases, name, maxEm, {
    steps,
    width,
    height,
    lead: leading,
    face: "heading",
    stretchEm: STRETCH_EM.sheet,
  });
  if (!fits) return null;
  return {
    text,
    lang: isThai(text) ? "th" : "en",
    size,
    leading,
    phoneSize: null,
    maxLines: null,
    cut: false,
    high: highOf(phrases),
    // A thing is a picture: its lines are the same on the phone, only smaller.
    runs:
      phrases === null
        ? [runsOf(text, name, maxEm)]
        : phraseRunsOf(phrases, true, "heading", maxEm, { sheet: starts, phone: starts }),
  };
}

/** The brand's name as a heading of the older sheet. It is never cut. */
export function bookName(name: string): BookText {
  const set = bookSet(name, "name");
  return { ...set, leading: leadingOf(name), maxLines: null, cut: false };
}

/**
 * The lines of a small running text where a line holds `em`: a browser fills each with the pieces
 * that fit it, and breaks a piece that is wider than the line.
 */
function runningLinesOf(text: string, em: number, face: BookFace, name?: string): number {
  const phrases = phrasedOf(text, name, Infinity);
  if (phrases === null) return bookLinesOf(text, em, face, false);
  const space = bookWidthOf(" ", face);
  let lines = 0;
  let used = Infinity;
  for (const phrase of phrases) {
    phrase.pieces.forEach((piece, i) => {
      const width = bookWidthOf(piece.text.trim(), face);
      const gap = i === 0 ? space : 0;
      if (used + gap + width <= em) used += gap + width;
      else {
        lines += Math.max(1, Math.ceil(width / em));
        used = width % em || width;
      }
    });
  }
  return lines;
}

/**
 * A small text of the person at the first size that holds it in its lines, else cut at the last
 * with an ellipsis. `steps` are sizes with their lines, the largest first.
 */
export function bookNote(
  text: string,
  width: number,
  steps: ReadonlyArray<readonly [number, number]>,
  name?: string,
): BookText {
  const reads = ([size, lines]: readonly [number, number]) =>
    runningLinesOf(text, (width / size) * NOTE_SHARE, "reading", name) <= lines;
  const step = steps.find(reads) ?? (steps.at(-1) as readonly [number, number]);
  return {
    text,
    lang: isThai(text) ? "th" : "en",
    size: step[0],
    leading: 1.8,
    phoneSize: null,
    maxLines: step[1],
    cut: !reads(step),
    high: highOf(phrasedOf(text, name, Infinity)),
    runs: bookRunsOf(text, name),
  };
}

const ROW_STEPS = [100, 92, 84, 76, 68, 60, 52, 44] as const;
/** Between two words of the row stands half a size of their own; nothing after the last. */
const ROW_GAP = 0.5;

/**
 * The words of the personality on one line, all at one size, without the comma at their end; null
 * when it is a sentence.
 */
export function bookWordRow(text: string): BookText[] | null {
  const parts = bookWordPartsOf(text)?.map((part) => part.replace(/,$/, ""));
  if (parts === undefined) return null;
  const widths = parts.map((part) => bookWidthOf(part, "heading"));
  const total = widths.reduce((sum, width) => sum + width, ROW_GAP * (parts.length - 1));
  // A row never wraps, so it is counted a little short for a system that draws letters wider.
  const size = ROW_STEPS.find(
    (step) => total * step <= BOOK_PAGE_BOXES.sentence.width * ENGLISH_SHARE,
  );
  if (size === undefined) return null;
  // One size on the phone too: the first at which the widest word fits its column.
  const widest = Math.max(...widths);
  const phoneSize =
    BOOK_PHONE_STEPS.find((step) => widest * step <= PHONE_WIDTH) ?? Math.min(...BOOK_PHONE_STEPS);
  return parts.map((part) => ({
    text: part,
    lang: isThai(part) ? "th" : "en",
    size,
    leading: bookLeadOf(part),
    phoneSize,
    maxLines: null,
    cut: false,
    high: highOf(phrasedOf(part, undefined, Infinity)),
    runs: bookRunsOf(part, undefined, true),
  }));
}

/** A text of a fixed size in units, held to a number of lines. */
export function bookClamp(
  text: string,
  size: number,
  width: number,
  maxLines: number,
  face: BookFace,
  name?: string,
): BookText {
  return {
    text,
    lang: isThai(text) ? "th" : "en",
    size,
    leading: face === "heading" ? 1.5 : 1.7,
    phoneSize: null,
    maxLines,
    cut: runningLinesOf(text, (width / size) * LINE_SHARE, face, name) > maxLines,
    high: highOf(phrasedOf(text, name, Infinity)),
    runs: bookRunsOf(text, name),
  };
}

/** The cell of one of the four answers: its width, and the lines it holds at each size. */
const ANSWER_WIDTH = 340;
const ANSWER_STEPS = [
  [26, 3],
  [22, 4],
  [18, 5],
] as const;

/** An answer under "what they sell": 3 lines at 26, else 4 at 22, else 5 at 18, else cut. */
export function bookAnswer(text: string, name?: string): BookText {
  const [size, lines] =
    ANSWER_STEPS.find(
      ([size, lines]) =>
        runningLinesOf(text, (ANSWER_WIDTH / size) * LINE_SHARE, "reading", name) <= lines,
    ) ?? ANSWER_STEPS[2];
  return bookClamp(text, size, ANSWER_WIDTH, lines, "reading", name);
}

/** Two to four words or short phrases of the personality, one on each line of the older sheet. */
const WORD_EM = 9;
const WORD_STEPS = [112, 100, 88, 76, 64];
const WORDS = { width: 690, lineHeight: 160, height: 372 };
const WORD_PHONE_SIZE = 44;

/** Null when the answer is a sentence, which stands as running text. The commas typed stay. */
function bookWordPartsOf(text: string): string[] | null {
  const spaced = isThai(text) && !/[,\n]/.test(text);
  const parts = text
    .split(spaced ? /\s+/ : /(?<=,)|\n/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length < 2 || parts.length > 4) return null;
  return parts.some((part) => bookWidthOf(part, "heading") > WORD_EM) ? null : parts;
}

export function bookWordsOf(text: string): BookText[] | null {
  const parts = bookWordPartsOf(text);
  if (parts === null) return null;
  const size = Math.min(
    ...parts.map(
      (part) =>
        fit(part, phrasedOf(part, undefined, Infinity), undefined, Infinity, {
          steps: WORD_STEPS,
          width: WORDS.width,
          height: WORDS.lineHeight,
          lead: leadingOf(part),
          face: "heading",
          stretchEm: STRETCH_EM.sheet,
        }).size,
    ),
    Math.floor(WORDS.height / (parts.length * leadingOf(text))),
  );
  return parts.map((part) => ({
    text: part,
    lang: isThai(part) ? "th" : "en",
    size,
    leading: leadingOf(part),
    phoneSize: WORD_PHONE_SIZE,
    maxLines: null,
    cut: false,
    high: highOf(phrasedOf(part, undefined, Infinity)),
    runs: bookRunsOf(part),
  }));
}
