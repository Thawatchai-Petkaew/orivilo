import { Fragment } from "react";
import { graphemes } from "../node-statement/fit";

const THAI = /[\u0E00-\u0E7F]/;
/** The space between two phrases; the space before a repeat sign ends none. */
const PHRASE_GAP = /(\s+)(?!\u0E46)/;

export interface PhraseTextProps {
  /** A text of a person or a model: drawn as text, never as markup. */
  text: string;
  /**
   * A phrase of this many letters or fewer stays on one line, and a longer one breaks as it will.
   * Left out, each phrase is a box that breaks inside itself, in even lines, only when it is wider
   * than the text.
   */
  most?: number | undefined;
}

/**
 * The words of a brand (ORV-376 design 2.1): a Thai line ends between two phrases first, a phrase
 * being what stands between two spaces. Every other text is as it is. The caller gives the text its
 * own direction (`bdi`).
 */
export function PhraseText({ text, most }: PhraseTextProps) {
  if (!THAI.test(text)) return text;
  return text.split(PHRASE_GAP).map((part, at) => {
    // The gaps stand at the odd places.
    if (at % 2 === 1 || part === "") return <Fragment key={at}>{part}</Fragment>;
    if (most === undefined) {
      return (
        <span key={at} className="inline-block max-w-full text-balance">
          {part}
        </span>
      );
    }
    return graphemes(part) <= most ? (
      <span key={at} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      <Fragment key={at}>{part}</Fragment>
    );
  });
}
