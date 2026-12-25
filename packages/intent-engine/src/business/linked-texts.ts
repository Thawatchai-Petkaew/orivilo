/**
 * The texts from other nodes that an AI job may read beside its own values (ORV-364 tech notes
 * section 3, L7, and ORV-363 tech notes section 2): one shape in the data block and in the stored
 * record, for `logo-image` and `color-draft`. Nothing in the app fills it yet. Pure.
 */

import { z } from "zod";
import { FOUNDATION_NODES } from "./foundation-marks";
import { BUSINESS_NODES } from "./place";

export const LINKED_TEXT_MAX = 300;
export const LINKED_TEXTS_MAX = 4;

type LinkedTextNode =
  | Exclude<
      (typeof BUSINESS_NODES)[number] | (typeof FOUNDATION_NODES)[number],
      "competitive-frame"
    >
  | "look-feel";

/**
 * Every node but `competitive-frame`, whose answers name other brands, and `look-feel`, the
 * guidebook's id of the mood board.
 */
export const LINKED_TEXT_NODES: readonly LinkedTextNode[] = [
  ...[...BUSINESS_NODES, ...FOUNDATION_NODES].filter(
    (node): node is Exclude<LinkedTextNode, "look-feel"> => node !== "competitive-frame",
  ),
  "look-feel",
];

export const linkedTextsSchema = z
  .array(
    z
      .object({
        from: z.enum(LINKED_TEXT_NODES as [LinkedTextNode, ...LinkedTextNode[]]),
        text: z.string().min(1).max(LINKED_TEXT_MAX),
      })
      .strict(),
  )
  .min(1)
  .max(LINKED_TEXTS_MAX)
  .refine((texts) => new Set(texts.map((t) => t.from)).size === texts.length, "No node twice.");

export type LinkedText = z.infer<typeof linkedTextsSchema>[number];

const graphemes = new Intl.Segmenter("th", { granularity: "grapheme" });
const words = new Intl.Segmenter("th", { granularity: "word" });
const ELLIPSIS = "\u2026";

/** The segments from the start of `text` that stand whole within `max` units. */
function segmentsWithin(segmenter: Intl.Segmenter, text: string, max: number): string {
  let out = "";
  for (const { segment } of segmenter.segment(text)) {
    if (out.length + segment.length > max) break;
    out += segment;
  }
  return out.trimEnd();
}

/**
 * A text of at most `max` UTF-16 units (ORV-389 point 7). One that fits is returned as it is; a
 * longer one ends after a whole word with an ellipsis, which counts inside `max`. A word longer
 * than that is cut between characters as a reader sees them.
 */
export function cutText(text: string, max: number): string {
  if (text.length <= max) return text;
  const room = max - ELLIPSIS.length;
  const kept =
    segmentsWithin(words, text, room) ||
    segmentsWithin(graphemes, text, room) ||
    // One character longer than the room is cut between code points, so something is left to send.
    [...text].slice(0, Math.floor(room / 2)).join("");
  return kept + ELLIPSIS;
}
