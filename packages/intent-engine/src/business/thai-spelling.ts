/**
 * Two Thai spellings that look the same on screen (ORV-376 tech notes sections 3 and 4): เ typed
 * twice reads as แ, and ำ may arrive as two characters. Both are read as the one letter, to search
 * and to compare. What is stored keeps the owner's own letters. Pure.
 */

const SAME_LOOKING = /เเ|ํา/g;
const ONE: Record<string, string> = { เเ: "แ", "ํา": "ำ" };

export const thaiSpelled = (text: string): string =>
  text.replace(SAME_LOOKING, (two) => ONE[two] as string);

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
  for (let i = 0; i < text.length;) {
    starts.push(i);
    i += ONE[text.slice(i, i + 2)] === undefined ? 1 : 2;
  }
  starts.push(text.length);
  return { start: starts[at] as number, end: starts[at + thaiSpelled(part).length] as number };
}
