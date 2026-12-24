/**
 * `without-names-1` (ORV-370 tech notes section 3): the names code can find are taken out of a
 * person's text before it goes to a picture model, one space left in each place. A tripwire and no
 * proof: a name in Thai letters that nobody listed, a name in small letters and the first word of an
 * English sentence pass. The fixed lines of the prompt hold those back. Pure.
 */

/**
 * Latin words that stay, in small letters, though they hold a capital: trades and what they sell,
 * styles and kitchens. A word joins only when a real answer shows the need.
 */
export const EVERYDAY_WORDS: readonly string[] = [
  // Trades and what they sell.
  ...`bakery bread cake coffee cafe café tea restaurant kitchen food noodle noodles rice bar shop
  store market clinic dental care spa massage salon hair nail nails beauty yoga pilates fitness gym
  studio school class hotel hostel resort homestay garden flower flowers florist farm organic
  handmade craft crafts pottery ceramic ceramics leather wood furniture clothing clothes fashion bag
  bags shoes jewelry candle candles soap perfume pet dog cat bicycle bike car repair laundry
  cleaning delivery online app software service design photo printing accounting`.split(/\s+/),
  // Styles.
  ...`loft minimal minimalist vintage retro modern classic cozy natural rustic industrial boho zen
  luxury premium casual simple warm`.split(/\s+/),
  // Kitchens.
  ...`thai japanese chinese korean italian french indian vietnamese mexican western isan lanna
  halal vegan vegetarian`.split(/\s+/),
];
const EVERYDAY = new Set(EVERYDAY_WORDS);

/** A listed name has at least this many characters, spaces not counted. */
const NAME_MIN = 3;

/** Marks where a listed name stood until the capitals are judged, so no later word turns "first". */
const GAP = "\uE000";

const LATIN_CHAR = "[\\p{Script=Latin}\\p{N}\\u0300-\\u036f]";
/** A word in Latin letters, an apostrophe inside it included. */
const WORD = new RegExp(`${LATIN_CHAR}+(?:['’]${LATIN_CHAR}+)*`, "gu");
const escape = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/]/gu, "\\$&");

/** A listed name as a pattern: letter case and spaces ignored, Latin letters as whole words only. */
function namePattern(name: string): RegExp | null {
  const chars = [...name.normalize("NFC").replace(/\s+/gu, "")];
  if (chars.length < NAME_MIN) return null;
  const body = chars.map(escape).join("\\s*");
  const latin = /\p{Script=Latin}/u.test(name);
  return new RegExp(latin ? `(?<!${LATIN_CHAR})${body}(?!${LATIN_CHAR})` : body, "giu");
}

/** True when only spaces, quotes and brackets stand between the last sentence end and here. */
const startsSentence = (before: string) => /(?:^|[.!?…\n])[\s"'“‘([]*$/u.test(before);

export function withoutNames(text: string, names: readonly string[]): string {
  let out = text.normalize("NFC");
  // The longest first, so a name that holds another goes whole.
  for (const name of [...names].sort((a, b) => b.length - a.length)) {
    const pattern = namePattern(name);
    if (pattern !== null) out = out.replace(pattern, GAP);
  }
  const noThai = !/\p{Script=Thai}/u.test(out);
  out = out.replace(WORD, (found: string, offset: number, whole: string) => {
    if (!/[\p{Lu}\p{Lt}]/u.test(found)) return found;
    if (found === "I") return found;
    const small = found.toLowerCase();
    if (EVERYDAY.has(small)) return small;
    const onlyFirst = /^[\p{Lu}\p{Lt}][^\p{Lu}\p{Lt}]*$/u.test(found);
    if (noThai && onlyFirst && startsSentence(whole.slice(0, offset))) return found;
    return " ";
  });
  return out.replaceAll(GAP, " ");
}
