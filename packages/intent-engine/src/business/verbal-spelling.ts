import { thaiSpanOf, thaiSpelled } from "./thai-spelling";

/**
 * How the brand words compare two texts (ORV-376 tech notes sections 3 and 4): both Thai spellings
 * of a letter are one, and so are the two apostrophes, since a phone types the curly one. What is
 * stored keeps the owner's own letters. Pure.
 */

// One letter for one, so a place in the copy is the same place in the text.
const straight = (text: string) => text.replaceAll("\u2019", "'");

export const verbalSpelled = (text: string): string => straight(thaiSpelled(text));

/** `thaiSpanOf` with either apostrophe: a span of `text` as typed, or null. */
export const verbalSpanOf = (text: string, part: string): { start: number; end: number } | null =>
  thaiSpanOf(straight(text), straight(part));
