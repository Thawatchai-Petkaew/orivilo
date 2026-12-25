/**
 * Two Thai spellings that look the same on screen (ORV-376 tech notes sections 3 and 4): เ typed
 * twice reads as แ, and ำ may arrive as two characters. Both are read as the one letter, to search
 * and to compare. What is stored keeps the owner's own letters. Pure.
 */

/** เ twice, or the two parts of ำ, with its tone mark between them or without one. */
const SAME_LOOKING = /เเ|ํ([\u0e48-\u0e4b]?)า/g;

export const thaiSpelled = (text: string): string =>
  text.replace(SAME_LOOKING, (typed, tone?: string) => (typed === "เเ" ? "แ" : `${tone ?? ""}ำ`));

/**
 * The first place `part` stands in `text` in either spelling, as a span of `text` as typed; null
 * when it stands nowhere or is empty.
 */
export function thaiSpanOf(text: string, part: string): { start: number; end: number } | null {
  if (part === "") return null;
  const read = thaiSpelled(text);
  const at = read.indexOf(thaiSpelled(part));
  if (at < 0) return null;
  // Where each letter of the read copy begins in the text as typed, and where the text ends.
  const starts: number[] = [];
  const sameLookingHere = new RegExp(SAME_LOOKING.source, "y");
  for (let i = 0; i < text.length;) {
    sameLookingHere.lastIndex = i;
    const typed = sameLookingHere.exec(text)?.[0];
    starts.push(i);
    // With a tone mark between, two letters are read: the mark, and ำ where its last part stands.
    if (typed?.length === 3) starts.push(i + 2);
    i += typed?.length ?? 1;
  }
  starts.push(text.length);
  return { start: starts[at] as number, end: starts[at + thaiSpelled(part).length] as number };
}
