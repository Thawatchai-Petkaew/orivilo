import { verbalSpelled } from "./verbal-spelling";

/**
 * Where the brand's name itself stands in a text (ORV-376 tech notes sections 4 and 6). The claim
 * list excuses a form only there, and words are out of date only where the old name stands there.
 * An end of the name that is a Latin letter or a digit must not run on into another: "Ink" does not
 * stand in "drinks". Thai puts no space between words, so a Thai end stands anywhere. Both sides are
 * read in one spelling. Pure.
 */

const LATIN = "[\\p{Script=Latin}0-9]";
const BEGINS_LATIN = new RegExp(`^${LATIN}`, "u");
const ENDS_LATIN = new RegExp(`${LATIN}$`, "u");

function standsIn(name: string): RegExp {
  const spelled = verbalSpelled(name);
  const before = BEGINS_LATIN.test(spelled) ? `(?<!${LATIN})` : "";
  const after = ENDS_LATIN.test(spelled) ? `(?!${LATIN})` : "";
  return new RegExp(`${before}${spelled.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&")}${after}`, "gu");
}

/** The places of the name, each as `[start, end]` of `verbalSpelled(text)`. */
export const nameSpans = (text: string, name: string): [number, number][] =>
  [...verbalSpelled(text).matchAll(standsIn(name))].map((m) => [m.index, m.index + m[0].length]);

/** `verbalSpelled(text)` with a space for each letter of the name where it stands: the same length. */
export const withoutName = (text: string, name: string): string =>
  verbalSpelled(text).replace(standsIn(name), (found) => " ".repeat(found.length));
