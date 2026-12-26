/**
 * `without-names-1` (ORV-370 tech notes section 3): two kinds of names go out of a person's text
 * before it goes to a picture model. A name on the list of competitors the person gave leaves one
 * space; a well-known name of our own table leaves a plain word for its kind, so what the business
 * sells is still said. Then Latin letters go in small letters. A tripwire and no proof: a name on
 * neither list passes, and the fixed lines of the prompt hold those back. Pure.
 */

import { thaiSpelled } from "./thai-spelling";
import { WELL_KNOWN } from "./well-known-names";

/** A listed competitor has at least this many characters, spaces not counted. */
const NAME_MIN = 3;

const LATIN_CHAR = "[\\p{Script=Latin}\\p{N}\\u0300-\\u036f]";
/**
 * The signs of a name: spaces, hyphens, stops, the sign &, and the apostrophe with what is typed
 * for it, the accent key, the back tick and the prime among them.
 */
const SIGN = "[\\s\\p{Pd}'’‘ʼ\\u00b4\\u0060\\u2032\\uff07.&]";
const escape = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/]/gu, "\\$&");

/**
 * Unseen characters evened out: a soft hyphen, which only marks where a word may break, and a
 * variation selector go; every other control or format character becomes a space. Both Thai
 * spellings of แ and ำ read as one, and runs of spaces and new lines become one, so the time a
 * search takes grows with the length.
 */
const evened = (text: string) =>
  thaiSpelled(
    text
      .normalize("NFC")
      .replace(/\u00ad|\p{Variation_Selector}/gu, "")
      .replace(/[\p{Cc}\p{Cf}\p{Co}]/gu, " ")
      .replace(/\s+/gu, " "),
  );

/**
 * A name as a pattern: letter case does not count, and Latin letters are found as whole words
 * only. In a name of our table a sign may stand, or be left out, only where the table writes one;
 * in a name of the person's list it may stand between any two characters, for they typed it for
 * this. A name of two characters beside its signs, as "H&M", needs its sign where it has one: the
 * sign & for the table.
 */
function namePattern(name: string, ofTable: boolean): RegExp | null {
  const parts = evened(name)
    .split(new RegExp(`${SIGN}+`, "u"))
    .filter((part) => part !== "");
  const chars = parts.flatMap((part) => [...part]);
  let body: string;
  if (chars.length >= NAME_MIN) {
    body = (ofTable ? parts : chars).map(escape).join(`${SIGN}*`);
  } else if (parts.length > 1) {
    body = parts.map(escape).join(ofTable ? "\\s*&\\s*" : `${SIGN}+`);
  } else return null;
  const latin = /\p{Script=Latin}/u.test(name);
  return new RegExp(latin ? `(?<!${LATIN_CHAR})${body}(?!${LATIN_CHAR})` : body, "giu");
}

type Listed = { length: number; pattern: RegExp; word: string };

const listed = (name: string, word: string, ofTable: boolean): Listed[] => {
  const pattern = namePattern(name, ofTable);
  if (pattern === null) return [];
  return [{ length: [...name.replace(new RegExp(SIGN, "gu"), "")].length, pattern, word }];
};

/**
 * The table, ready to search; a Thai name gives the Thai word, a Latin one the English word. Built
 * at the first call, so a page that only loads this module builds nothing.
 */
let known: readonly Listed[] | undefined;
const knownNames = () =>
  (known ??= WELL_KNOWN.flatMap(({ en, th, names }) =>
    names.flatMap((name) => listed(name, /\p{Script=Thai}/u.test(name) ? th : en, true)),
  ));

/**
 * Where a name stood, one private-use character holds its word until every name has been looked
 * for, so neither the word nor the mark is read as a name. `evened` leaves no such character.
 */
const MARK_BASE = 0xe000;
const MARK = /\p{Co}/gu;

export function withoutNames(text: string, competitors: readonly string[]): string {
  const theirs = competitors
    .filter((name) => [...name.replace(/\s+/gu, "")].length >= NAME_MIN)
    .flatMap((name) => listed(name, " ", false));
  // The longest first, so a name that holds another goes whole; of two alike, the person's.
  const all = [...theirs, ...knownNames()].sort((a, b) => b.length - a.length);
  const words: string[] = [];
  let out = evened(text);
  for (const { pattern, word } of all) {
    out = out.replace(pattern, () => String.fromCharCode(MARK_BASE + words.push(word) - 1));
  }
  return out
    .replace(/\p{Script=Latin}+/gu, (latin) => latin.toLowerCase())
    .replace(MARK, (mark) => words[mark.charCodeAt(0) - MARK_BASE] ?? " ");
}
