/**
 * The text rules of the Brand Book (ORV-361 design section 5): `book-fit-1`, the size of a text,
 * `phrase-first-1`, where Thai breaks, `thai-keep-1`, what a Thai line never ends on, and
 * `name-keep-1`. All are worked out once, on the server, from the letter widths of the repo's own
 * fonts: nothing is measured in a browser. Sizes are units of the sheet (1188 by 840), and pixels
 * for the phone form. No character is ever added to a text.
 */

import { BOOK_ADVANCES } from "./book-advances";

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

/**
 * The lines a text takes when a line holds `em`: phrases side by side, a longer one word by word.
 * Running text is not `phrased`: a browser breaks it after any word.
 */
export function bookLinesOf(text: string, em: number, face: BookFace, phrased = true): number {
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
    for (const { segment } of words.segment(phrase)) {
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

/** `name-keep-1`: a name of this many letters or less never breaks inside a text. */
export const BOOK_NAME_KEEP_MAX = 24;
const keptName = (text: string, name: string | undefined): string | null =>
  name !== undefined &&
  name !== "" &&
  name !== text &&
  [...letters.segment(name)].length <= BOOK_NAME_KEEP_MAX &&
  text.includes(name)
    ? name
    : null;

/** `thai-keep-1`: the small words a Thai line never ends on, in the design's order. */
export const BOOK_SMALL_WORDS: readonly string[] = [
  "ไม่",
  "ที่",
  "และ",
  "หรือ",
  "ของ",
  "ให้",
  "ใน",
  "จาก",
  "กับ",
  "เพื่อ",
  "โดย",
  "คือ",
  "เป็น",
  "แต่",
  "กว่า",
  "ทุก",
  "ใจ",
  "การ",
  "ความ",
  "นัก",
  "ใบ",
];
// The small words and the first letter after them: a leading vowel goes with its consonant.
const KEEP = new RegExp(
  `((?:${BOOK_SMALL_WORDS.join("|")})+[\u0E40-\u0E44]?[\u0E01-\u0E2E][\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]*)`,
);

/** A run of a text; `keep` runs never break. */
export type BookRun = { text: string; keep: boolean };

function runsOf(text: string, name: string | null): BookRun[] {
  const parts = name === null ? [text] : text.split(name);
  return parts.flatMap((part, i) => [
    ...(i === 0 || name === null ? [] : [{ text: name, keep: true }]),
    ...part
      .split(KEEP)
      .map((run, at) => ({ text: run, keep: at % 2 === 1 }))
      .filter((run) => run.text !== ""),
  ]);
}

/**
 * The blocks a text is set in, each a list of runs. Large Thai type gives one block to each stretch
 * between two spaces (`phrase-first-1`), and the screen puts one space between two blocks; every
 * other text is one block, exactly as typed. A kept name is never cut in two by a block.
 */
export function bookRunsOf(text: string, name?: string, large = false): BookRun[][] {
  const kept = keptName(text, name);
  if (!large || !isThai(text)) return [runsOf(text, kept)];
  // A space inside the kept name is no break.
  const held = kept === null ? text : text.split(kept).join(kept.replace(/\s/g, "\u0000"));
  return held
    .split(/\s+/)
    .filter(Boolean)
    .map((phrase) => runsOf(phrase.replaceAll("\u0000", " "), kept));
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
  runs: BookRun[][];
};

const leadingOf = (text: string): number => (isThai(text) ? 1.42 : 1.12);
const CUT_LEADING = 1.5;
/** A little less than the line, so a rounding never pushes a word over it. */
const LINE_SHARE = 0.985;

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

/** The large texts of the pages: their steps and their room, in units (and the phone's height). */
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

/** The room of a large text: its steps from the largest down, its box, and the phone's height. */
export type BookRoom = {
  steps: readonly number[];
  width: number;
  height: number;
  phoneHeight: number;
};

/**
 * The boxes of the large texts on the 1280 by 800 pages (`book-look-2`), in px of that page. Taken
 * from the page map's shares (side margin 0.040, so 1178 is the full width), since no design table
 * sets them yet; the screens task may set them again.
 */
export const BOOK_PAGE_BOXES = {
  /** The name as the big thing: cover, the name page, and a logo that is the name alone. */
  name: {
    steps: [284, 256, 228, 204, 184, 164, 148, 128, 114, 102, 88, 78, 68, 58, 48],
    width: 1178,
    height: 400,
    phoneHeight: 340,
  },
  idea: {
    steps: [180, 162, 144, 128, 116, 104, 92, 82, 72, 64, 56, 48],
    width: 1178,
    height: 400,
    phoneHeight: 360,
  },
  statement: {
    steps: [68, 60, 54, 50, 46, 42, 38, 36],
    width: 1178,
    height: 240,
    phoneHeight: 360,
  },
  /** The block of "what only you give" on the positioning page. */
  only: { steps: [56, 50, 44, 38, 32], width: 576, height: 260, phoneHeight: 220 },
  /** The three steps of the audience page. */
  customers: { steps: [64, 56, 48, 42, 36, 30], width: 330, height: 430, phoneHeight: 260 },
  problem: { steps: [48, 42, 36, 30, 26], width: 330, height: 320, phoneHeight: 220 },
  value: { steps: [34, 30, 26], width: 330, height: 220, phoneHeight: 200 },
  /** The words of the personality on one line. */
  words: { steps: [82, 72, 64, 56, 48], width: 1178, height: 120, phoneHeight: 220 },
  /** What customers choose instead. */
  alternatives: {
    steps: [78, 68, 60, 52, 44, 36, 28],
    width: 474,
    height: 300,
    phoneHeight: 260,
  },
  /** The name and the core idea in the equation of the logo's idea. */
  equation: { steps: [54, 46, 40, 34, 28], width: 307, height: 220, phoneHeight: 200 },
  /** The core idea in the scene of the dark grounds page. */
  darkIdea: { steps: [50, 44, 38, 32, 26], width: 590, height: 200, phoneHeight: 200 },
  /** The large line of each script. */
  pairLine: { steps: [78, 68, 60, 52, 44, 38], width: 1178, height: 200, phoneHeight: 160 },
} as const satisfies Record<string, BookRoom>;

/**
 * `book-fit-1`: the largest step at which every word fits the line, every Thai phrase of 8 em or
 * less and the kept name fit one line, and all lines fit the height; else the smallest step.
 */
function fit(
  text: string,
  steps: readonly number[],
  width: number,
  height: number,
  name: string | null,
): { size: number; fits: boolean } {
  const whole = Math.max(
    ...[...words.segment(text)].map((s) => bookWidthOf(s.segment, "heading")),
    ...(isThai(text)
      ? phrasesOf(text)
          .map((phrase) => bookWidthOf(phrase, "heading"))
          .filter((w) => w <= BOOK_PHRASE_EM)
      : []),
    name === null ? 0 : bookWidthOf(name, "heading"),
  );
  const found = steps.find((size) => {
    const em = (width / size) * LINE_SHARE;
    return whole <= em && bookLinesOf(text, em, "heading") * leadingOf(text) * size <= height;
  });
  return { size: found ?? Math.min(...steps), fits: found !== undefined };
}

/** A large text of a page, sized for one of the sheet's boxes. */
export const bookSet = (text: string, box: BookBox, name?: string): BookText =>
  bookSetIn(text, BOOK_BOXES[box], name);

/** `book-fit-1` for a box the caller gives. */
export function bookSetIn(text: string, room: BookRoom, name?: string): BookText {
  const { steps, width, height, phoneHeight } = room;
  const kept = keptName(text, name);
  const { size, fits } = fit(text, steps, width, height, kept);
  // A word wider than the line also gives the smallest step, and is not a text that is cut.
  const cut =
    !fits &&
    bookLinesOf(text, (width / size) * LINE_SHARE, "heading") * leadingOf(text) * size > height;
  return {
    text,
    lang: isThai(text) ? "th" : "en",
    size,
    leading: cut ? CUT_LEADING : leadingOf(text),
    phoneSize: fit(text, PHONE_STEPS, PHONE_WIDTH, phoneHeight, kept).size,
    maxLines: cut ? Math.floor(height / (size * CUT_LEADING)) : null,
    cut,
    runs: bookRunsOf(text, name, true),
  };
}

/** The brand's name as a heading. It is never cut, and breaks where its words do. */
export function bookName(name: string): BookText {
  const set = bookSet(name, "name");
  return { ...set, leading: leadingOf(name), maxLines: null, cut: false };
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
    cut: bookLinesOf(text, (width / size) * LINE_SHARE, face, false) > maxLines,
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
      ([size, lines]) => bookLinesOf(text, (ANSWER_WIDTH / size) * LINE_SHARE, "reading") <= lines,
    ) ?? ANSWER_STEPS[2];
  return bookClamp(text, size, ANSWER_WIDTH, lines, "reading", name);
}

/** Two to four words or short phrases of the personality, one on each line, all at one size. */
const WORD_EM = 9;
const WORD_STEPS = [112, 100, 88, 76, 64];
const WORDS = { width: 690, lineHeight: 160, height: 372 };
const WORD_PHONE_SIZE = 44;

/** Null when the answer is a sentence, which stands as running text. The commas typed stay. */
export function bookWordsOf(text: string): BookText[] | null {
  const spaced = isThai(text) && !/[,\n]/.test(text);
  const parts = text
    .split(spaced ? /\s+/ : /(?<=,)|\n/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length < 2 || parts.length > 4) return null;
  if (parts.some((part) => bookWidthOf(part, "heading") > WORD_EM)) return null;
  const size = Math.min(
    ...parts.map((part) => fit(part, WORD_STEPS, WORDS.width, WORDS.lineHeight, null).size),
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
    runs: bookRunsOf(part),
  }));
}
