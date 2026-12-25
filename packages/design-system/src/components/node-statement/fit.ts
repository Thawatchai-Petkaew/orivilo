/** The graphemes of a text: a Thai letter with its marks counts once. */
export function graphemes(text: string): number {
  return [...new Intl.Segmenter("th", { granularity: "grapheme" }).segment(text)].length;
}

export type StatementFit = "short" | "mid" | "long";

/** The size of the sentence follows its length, not the node it stands in (ORV-380 design 6.2). */
export function statementFit(text: string): StatementFit {
  const count = graphemes(text);
  return count <= 24 ? "short" : count <= 90 ? "mid" : "long";
}

/** Runs in order of their start, those that share words joined: no word is printed twice. */
export function mergeRuns(
  runs: readonly { start: number; end: number }[],
): { start: number; end: number }[] {
  const merged: { start: number; end: number }[] = [];
  for (const { start, end } of runs) {
    const last = merged.at(-1);
    if (last && start < last.end) last.end = Math.max(last.end, end);
    else merged.push({ start, end });
  }
  return merged;
}
