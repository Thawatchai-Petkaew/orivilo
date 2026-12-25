/**
 * The text rules of the Brand Book (ORV-361 design section 5): `book-fit-1`, the size of a text,
 * `phrase-first-1`, where Thai breaks, `thai-keep-1`, what a Thai line never ends on,
 * `name-keep-1` and `name-keep-2`, a number that keeps its unit, and `book-lead-1`, how far the
 * lines of large Thai stand apart. All are worked out once, on the server, from the letter widths of the repo's own
 * fonts: nothing is measured in a browser. Sizes are units of the 1280 by 800 page (`bookSetIn`;
 * `bookSet` keeps the 1188 by 840 sheet of the older book), and pixels for the phone form. No
 * character is ever added to a text.
 */

import { BOOK_ADVANCES } from "./book-advances";

/** `heading` is Anuphan and Inter at 600; `reading` Sarabun and Inter at 400, `readingBold` at 600. */
export type BookFace = keyof typeof BOOK_ADVANCES;

/** Stands for a space no line may break at, while a text is measured and cut into blocks. */
const HELD_SPACE = "\u0000";
// Thai marks above and below, and the hand-set break, take no width.
const NO_WIDTH = /[\p{Mn}\u200B-\u200D]/u;
const THAI = /[\u0E00-\u0E7F]/;
const words = new Intl.Segmenter("th", { granularity: "word" });
const letters = new Intl.Segmenter("th", { granularity: "grapheme" });
const isThai = (text: string): boolean => THAI.test(text);

/** The width of a text in em. A letter no font file holds counts one em. */
export function bookWidthOf(text: string, face: BookFace): number {
  let width = 0;
  for (const c of text.replaceAll(HELD_SPACE, " ")) {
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
  "คน",
];
// The small words and the first letter after them: a leading vowel goes with its consonant.
const KEEP = new RegExp(
  `((?:${BOOK_SMALL_WORDS.join("|")})+[\u0E40-\u0E44]?[\u0E01-\u0E2E][\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]*)`,
);

// A number with the small word before it and the space after it.
const NUMBER = new RegExp(`(?:(?:${BOOK_SMALL_WORDS.join("|")})\\s?)?\\d[\\d.,:%]*(\\s)?`, "g");

/** The words Thai writes a number with. */
const NUMBER_WORDS = new Set(
  "หนึ่ง เอ็ด สอง ยี่ สาม สี่ ห้า หก เจ็ด แปด เก้า สิบ ร้อย พัน หมื่น แสน ล้าน".split(" "),
);

/** A number written in words with the Thai word after it: "สิบนาที". */
function wordNumbersOf(text: string): Array<[number, number]> {
  const found = [...words.segment(text)];
  const spans: Array<[number, number]> = [];
  for (let i = 0; i < found.length; i += 1) {
    let end = i;
    while (NUMBER_WORDS.has(found[end]?.segment ?? "")) end += 1;
    const unit = found[end];
    if (end === i || unit === undefined || !isThai(unit.segment)) continue;
    spans.push([found[i]?.index ?? 0, unit.index + unit.segment.length]);
    i = end;
  }
  return spans;
}

/** The stretches that hold a number with its unit: "ใน 5 นาที" never breaks. */
function numbersOf(text: string): Array<[number, number]> {
  const digits = [...text.matchAll(NUMBER)].map((found): [number, number] => {
    let end = found.index + found[0].length;
    const rest = text.slice(end);
    if (found[1] !== undefined && isThai(rest.slice(0, 1))) {
      end += (wordsOf(rest)[0] ?? "").length;
    } else if (found[1] !== undefined) end -= found[1].length;
    return [found.index, end];
  });
  return [...digits, ...wordNumbersOf(text)].sort(([a], [b]) => a - b);
}

/** `name-keep-2`: words a name leans on. A line of the name never ends on one. */
export const BOOK_NAME_TITLES: readonly string[] =
  "คุณ ป้า ลุง น้า อา ตา ยาย เจ๊ เฮีย แม่ พ่อ นาย ร้าน บ้าน ครัว ไร่ สวน สาขา".split(" ");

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

/** A run of a text; `keep` runs never break. Two keep runs side by side may break between. */
export type BookRun = { text: string; keep: boolean };

const plainRunsOf = (text: string): BookRun[] =>
  text
    .split(KEEP)
    .map((run, at) => ({ text: run, keep: at % 2 === 1 }))
    .filter((run) => run.text !== "");

/** The small words and the numbers of a text that is no name. */
function ownRunsOf(text: string): BookRun[] {
  const runs: BookRun[] = [];
  let from = 0;
  for (const [start, end] of numbersOf(text)) {
    if (start < from) continue;
    runs.push(...plainRunsOf(text.slice(from, start)));
    runs.push({ text: text.slice(start, end), keep: true });
    from = end;
  }
  return [...runs, ...plainRunsOf(text.slice(from))];
}

const groupRunsOf = (name: string): BookRun[] =>
  nameGroupsOf(name).map((group) => ({ text: group, keep: group.trim() !== "" }));

/**
 * The runs of one block of `whole`. The name alone breaks between its groups; inside another text a
 * short name is one run, and a longer Thai one breaks between its groups.
 */
function runsOf(
  block: string,
  name: string | undefined,
  whole: string,
  maxEm = Infinity,
): BookRun[] {
  if (name === undefined || name === "" || !whole.includes(name)) return ownRunsOf(block);
  // A Latin name breaks at its spaces, so it has no groups of its own.
  if (whole === name) return isThai(name) ? groupRunsOf(block) : ownRunsOf(block);
  const held = keptName(whole, name, maxEm);
  if (!block.includes(name)) {
    return isThai(block) && name.includes(block) ? groupRunsOf(block) : ownRunsOf(block);
  }
  const named: BookRun[] =
    held !== null
      ? [{ text: name, keep: true }]
      : isThai(name)
        ? groupRunsOf(name)
        : ownRunsOf(name);
  return block.split(name).flatMap((part, i) => [...(i === 0 ? [] : named), ...ownRunsOf(part)]);
}

/** The text with every space no block may be cut at held. */
function holdSpaces(text: string, name: string | undefined, maxEm = Infinity): string {
  const spans = numbersOf(text);
  const kept = keptName(text, name, maxEm);
  for (let at = kept === null ? -1 : text.indexOf(kept); at >= 0;) {
    spans.push([at, at + (kept as string).length]);
    at = text.indexOf(kept as string, at + 1);
  }
  const titled = name !== undefined && name !== "" && text.includes(name);
  if (titled) {
    for (let at = text.indexOf(name); at >= 0; at = text.indexOf(name, at + 1)) {
      let from = at;
      for (const group of nameGroupsOf(name)) {
        // A space after a title stays inside its group.
        const inner = group.trimEnd();
        spans.push([from, from + inner.length]);
        from += group.length;
      }
    }
  }
  return text.replace(/\s/g, (space, at: number) =>
    spans.some(([start, end]) => at >= start && at < end - 1) ? HELD_SPACE : space,
  );
}

/**
 * The blocks a text is set in, each a list of runs. Large Thai type gives one block to each stretch
 * between two spaces (`phrase-first-1`), and the screen puts one space between two blocks; every
 * other text is one block, exactly as typed. A kept name is never cut in two by a block.
 */
export function bookRunsOf(text: string, name?: string, large = false): BookRun[][] {
  return blocksOf(text, name, large);
}

function blocksOf(
  text: string,
  name: string | undefined,
  large: boolean,
  maxEm = Infinity,
): BookRun[][] {
  if (!large || !isThai(text)) return [runsOf(text, name, text, maxEm)];
  return holdSpaces(text, name, maxEm)
    .split(/\s+/)
    .filter(Boolean)
    .map((phrase) => runsOf(phrase.replaceAll(HELD_SPACE, " "), name, text, maxEm));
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
  const found = [...words.segment(phrase.replaceAll(HELD_SPACE, " "))];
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
  runs: BookRun[][];
};

const leadingOf = (text: string): number => (isThai(text) ? 1.42 : 1.12);
const CUT_LEADING = 1.5;
/** A little less than the line, so a rounding never pushes a word over it. */
const LINE_SHARE = 0.985;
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
    steps: [84, 76, 68, 60, 54, 48, 42, 38],
    width: 610,
    height: 210,
    phoneHeight: 170,
    phoneWidth: 246,
  },
  /** The typed name in the cell of what not to do. */
  typed: { steps: [46, 40, 34, 29, 25, 21, 18, 16], width: 200, height: 88, phoneHeight: 300 },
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
    height: 320,
    phoneHeight: 170,
  },
} as const satisfies Record<string, BookRoom>;

/**
 * `book-lead-1`: how far the lines of large type stand apart. Thai takes what the marks of that
 * text need, up and down, between 1.2 and 1.42.
 */
export function bookLeadOf(text: string): number {
  if (!isThai(text)) return 1.12;
  const up = /[\u0E31\u0E34-\u0E37][\u0E48-\u0E4E]|[\u0E48-\u0E4B]\u0E33/.test(text)
    ? 1.11
    : /[ใไโ]/.test(text)
      ? 0.93
      : 0.87;
  const down = /[\u0E38-\u0E3A]/.test(text) ? 0.3 : /[ญฐฎฏฤฦ]/.test(text) ? 0.23 : 0.02;
  return Math.min(1.42, Math.max(1.2, Math.round((up + down + 0.06) * 100) / 100));
}

/**
 * `book-fit-1`: the largest step at which every piece the page may not break fits the line, every
 * Thai phrase of 8 em or less fits one line, and all lines fit the height; else the smallest step.
 */
function fit(
  text: string,
  steps: readonly number[],
  width: number,
  height: number,
  name: string | undefined,
  lead: number,
  maxEm = Infinity,
): { size: number; fits: boolean; linesAt: (size: number) => number } {
  const held = holdSpaces(text, name, maxEm);
  // Worked out once for each phrase: every step counts its lines over the same pieces.
  const cache = new Map<string, string[]>();
  const unitsOf = (phrase: string): string[] => {
    const found =
      cache.get(phrase) ??
      piecesOf(phrase, runsOf(phrase.replaceAll(HELD_SPACE, " "), name, text, maxEm));
    cache.set(phrase, found);
    return found;
  };
  const whole = Math.max(
    ...phrasesOf(held)
      .flatMap(unitsOf)
      .map((piece) => bookWidthOf(piece.trim(), "heading")),
    ...(isThai(text)
      ? phrasesOf(held)
          .map((phrase) => bookWidthOf(phrase, "heading"))
          .filter((w) => w <= BOOK_PHRASE_EM)
      : []),
  );
  const linesAt = (size: number) =>
    bookLinesOf(held, (width / size) * LINE_SHARE, "heading", true, unitsOf);
  const found = steps.find(
    (size) => whole <= (width / size) * LINE_SHARE && linesAt(size) * lead * size <= height,
  );
  return { size: found ?? Math.min(...steps), fits: found !== undefined, linesAt };
}

type BookRules = {
  leadOf: (text: string) => number;
  phoneSteps: readonly number[];
};

function setOf(text: string, room: BookRoom, name: string | undefined, rules: BookRules): BookText {
  const { steps, width, height, phoneHeight, phoneWidth = PHONE_WIDTH } = room;
  const leading = rules.leadOf(text);
  // A name wider than the phone's line at the smallest step is no single run.
  const maxEm = phoneWidth / Math.min(...rules.phoneSteps);
  const { size, fits, linesAt } = fit(text, steps, width, height, name, leading, maxEm);
  // A word wider than the line also gives the smallest step, and is not a text that is cut. The
  // name is never cut in a body.
  const cut = !fits && text !== name && linesAt(size) * leading * size > height;
  return {
    text,
    lang: isThai(text) ? "th" : "en",
    size,
    leading: cut ? CUT_LEADING : leading,
    phoneSize: fit(text, rules.phoneSteps, phoneWidth, phoneHeight, name, leading, maxEm).size,
    maxLines: cut ? Math.floor(height / (size * CUT_LEADING)) : null,
    cut,
    runs: blocksOf(text, name, true, maxEm),
  };
}

/** A large text of the older sheet, sized for one of its boxes. */
export const bookSet = (text: string, box: BookBox, name?: string): BookText =>
  setOf(text, BOOK_BOXES[box], name, { leadOf: leadingOf, phoneSteps: PHONE_STEPS });

/** A large text of the 1280 by 800 book for a box: `book-fit-1` with `book-lead-1`. */
export const bookSetIn = (text: string, room: BookRoom, name?: string): BookText =>
  setOf(text, room, name, { leadOf: bookLeadOf, phoneSteps: BOOK_PHONE_STEPS });

/** The brand's name as a heading of the older sheet. It is never cut. */
export function bookName(name: string): BookText {
  const set = bookSet(name, "name");
  return { ...set, leading: leadingOf(name), maxLines: null, cut: false };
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
    bookLinesOf(text, (width / size) * NOTE_SHARE, "reading") <= lines;
  const step = steps.find(reads) ?? (steps.at(-1) as readonly [number, number]);
  return {
    text,
    lang: isThai(text) ? "th" : "en",
    size: step[0],
    leading: 1.65,
    phoneSize: null,
    maxLines: step[1],
    cut: !reads(step),
    runs: bookRunsOf(text, name),
  };
}

const ROW_STEPS = [100, 92, 84, 76, 68, 60, 52, 44] as const;
/** What the page draws beside the words, in units: after each word, and between two. */
const ROW_AFTER = 44;
const ROW_GAP = 9;

/** The words of the personality on one line, all at one size; null when it is a sentence. */
export function bookWordRow(text: string): BookText[] | null {
  const parts = bookWordPartsOf(text);
  if (parts === null) return null;
  const widths = parts.map((part) => bookWidthOf(part, "heading"));
  const total = widths.reduce((sum, width) => sum + width, 0);
  const beside = ROW_AFTER * parts.length + ROW_GAP * (parts.length - 1);
  const size = ROW_STEPS.find((step) => total * step + beside <= BOOK_PAGE_BOXES.sentence.width);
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
    runs: bookRunsOf(part),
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
        fit(part, WORD_STEPS, WORDS.width, WORDS.lineHeight, undefined, leadingOf(part)).size,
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
    runs: bookRunsOf(part),
  }));
}
