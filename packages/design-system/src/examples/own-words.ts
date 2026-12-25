import { graphemes } from "../components/node-statement/fit";
import type { Locale } from "../i18n/locale";

/**
 * The person's own words, found by fixed rules and no model (ORV-380 design 6.2 and 6.3): where a
 * sentence repeats an answer letter for letter, and whether an answer is a few short words or a whole
 * sentence.
 */

/** A run is marked from this many words and letters together. */
const RUN_WORDS = 2;
const RUN_LETTERS = 6;

const wordsOf = (text: string, locale: Locale) =>
  [...new Intl.Segmenter(locale, { granularity: "word" }).segment(text)]
    .filter((s) => s.isWordLike)
    .map((s) => ({ start: s.index, end: s.index + s.segment.length, word: s.segment }));

/**
 * Runs of whole words of `sentence` that stand letter for letter, as whole words, in one of the
 * answers: at least two words and six letters together. Offsets are UTF-16, in order.
 */
export function ownWordsOf(
  sentence: string,
  answers: readonly string[],
  locale: Locale,
): { start: number; end: number }[] {
  const sources = answers.map((text) => {
    const words = wordsOf(text, locale);
    return {
      text,
      starts: new Set(words.map((w) => w.start)),
      ends: new Set(words.map((w) => w.end)),
    };
  });
  const stands = (run: string) =>
    sources.some(({ text, starts, ends }) => {
      for (let at = text.indexOf(run); at >= 0; at = text.indexOf(run, at + 1)) {
        if (starts.has(at) && ends.has(at + run.length)) return true;
      }
      return false;
    });
  const words = wordsOf(sentence, locale);
  const runs: { start: number; end: number }[] = [];
  let taken = 0;
  words.forEach(({ start }, i) => {
    if (i < taken) return;
    let end = 0;
    let count = 0;
    words.slice(i + RUN_WORDS - 1).forEach((last, k) => {
      if (stands(sentence.slice(start, last.end))) {
        end = last.end;
        count = k + RUN_WORDS;
      }
    });
    const letters = words.slice(i, i + count).reduce((n, w) => n + graphemes(w.word), 0);
    if (letters < RUN_LETTERS) return;
    runs.push({ start, end });
    taken = i + count;
  });
  return runs;
}

/** The three words and no more than two besides, each this long at the most. */
const MOST_TAGS = 5;
const TAG_LETTERS = 24;
/** The tray of a 320 node, and a tag as worked out from its letters: no measuring. */
const TRAY_WIDTH = 270;
const LETTER_WIDTH = 8;
const TAG_PADDING = 26;
const TAG_GAP = 8;

/** Whether the words stand as tags in two rows at the most. */
export function fitsAsTags(words: readonly string[]): boolean {
  if (words.length === 0 || words.length > MOST_TAGS) return false;
  if (words.some((word) => graphemes(word) > TAG_LETTERS)) return false;
  let rows = 1;
  let used = 0;
  for (const word of words) {
    const width = graphemes(word) * LETTER_WIDTH + TAG_PADDING;
    const next = used === 0 ? width : used + TAG_GAP + width;
    if (used > 0 && next > TRAY_WIDTH) {
      rows += 1;
      used = width;
    } else used = next;
  }
  return rows <= 2;
}

/** The word that joins the last of a list, as the platform writes it in that language. */
const conjunction = (locale: Locale) =>
  new Intl.ListFormat(locale, { type: "conjunction" })
    .formatToParts(["x", "y"])
    .filter((part) => part.type === "literal")
    .map((part) => part.value.trim())
    .join("");

const TH_AND = conjunction("th");
const EN_AND = conjunction("en");
/** A comma, a slash or a line break, else "and": Thai writes its own with no space after it. */
const SPLIT = new RegExp(`[,\\u3001\\n/]+|\\s+${EN_AND}\\s+|\\s+${TH_AND}\\s*`, "u");
const LEADING_AND = new RegExp(`^(${EN_AND}\\s+|${TH_AND}\\s*)`, "u");

/**
 * The words of an answer: split at commas, slashes, line breaks and "and", and a Thai list written
 * with spaces alone at its spaces, never before the repetition mark (U+0E46).
 * `null` where it is not a few short words, so it is quoted whole.
 */
export function tagsOf(answer: string): string[] | null {
  const parts = answer
    .split(SPLIT)
    .flatMap((part) => (/\p{Script=Thai}/u.test(part) ? part.split(/\s+(?![\s\u0E46])/u) : [part]));
  const words = parts.map((part) => part.trim().replace(LEADING_AND, "")).filter(Boolean);
  return fitsAsTags(words) ? words : null;
}
