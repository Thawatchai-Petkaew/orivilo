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
