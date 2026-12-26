"use client";

import { Fragment } from "react";
import { phraseParts } from "./business-text";

/**
 * A Thai line breaks between phrases first (design A15, A20): the string splits into the parts
 * `phraseParts` gives (a ratio, a count with its unit and the word before it, a short Thai lead
 * word with the part after it) and each part is an inline block no wider than the line, so a part
 * wider than the line still wraps inside itself. The text is unchanged: the parts are joined with
 * the same single spaces. A part that holds U+200B (ORV-339 design P3 b) is split there into
 * adjacent inline blocks with the character kept between them, so the line breaks at that one
 * place with no visible space and the text content is still the string.
 */
export function Phrases({ text }: { text: string }) {
  return (
    <>
      {phraseParts(text).map((part, i) => (
        <Fragment key={i}>
          {i === 0 ? null : " "}
          <PhraseSpans part={part} />
        </Fragment>
      ))}
    </>
  );
}

/** One part of `Phrases`: an inline block, or adjacent inline blocks split at each U+200B it holds. */
export function PhraseSpans({ part }: { part: string }) {
  return (
    <>
      {part.split(ZERO_WIDTH_SPACE).map((piece, i) => (
        <Fragment key={i}>
          {i === 0 ? null : ZERO_WIDTH_SPACE}
          <span className="inline-block max-w-full">{piece}</span>
        </Fragment>
      ))}
    </>
  );
}

/** U+200B, the zero-width space a catalog string writes as its escape in the message files where one phrase may break (design P3 b). */
const ZERO_WIDTH_SPACE = String.fromCharCode(0x200b);
