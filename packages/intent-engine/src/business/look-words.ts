/**
 * `look-words-1` (ORV-370 tech notes section 2): the closed table of the words that say how a brand
 * looks, and the rules that choose three to five of them from the five scales. Each scale speaks of
 * one thing and gives one word, so no two words contradict each other. Rule-based, not AI. The last
 * column is part of the picture prompt, so it is part of `mood-image-1`. Pure.
 */

import { PERSONALITY_AXES } from "../knowledge";
import type { AxisValue } from "./foundation";
import { axisPointOf, type AxisPoint } from "./foundation-marks";
import { LOOK_WORD_IDS, LOOK_WORDS, type LookWordId, type Scale } from "./look-table";

export { LOOK_OWN_MAX, LOOK_WORD_IDS, LOOK_WORDS, LOOK_WORDS_MAX } from "./look-table";
export type { LookWord, LookWordId } from "./look-table";

export type LookAxes = Record<Scale, AxisValue>;

/** The least words a personality gives. */
const LEAST = 3;

/** The scales in the order their words first stand in the table: the order the rules fill in. */
const SCALE_ORDER = [...new Set(LOOK_WORDS.map((w) => w.scale))];

/**
 * Which words show, in the table's order: every scale at an end; while fewer than three, the next
 * scale at point 2 or 4 from the top of the table; while still fewer than three, the word of point 3
 * of the next scale that stands there. A skipped personality has no axes and gets no words: the
 * caller passes none in, and no default is filled in (ADR 0017 decision 5).
 */
export function lookWordsOf(axes: LookAxes): LookWordId[] {
  const chosen = new Set<LookWordId>();
  const take = (points: readonly AxisPoint[], upTo: number) => {
    for (const scale of SCALE_ORDER) {
      const point = axisPointOf(axes[scale]);
      if (!points.includes(point) || chosen.size >= upTo) continue;
      const found = LOOK_WORDS.find((w) => w.scale === scale && w.points.includes(point));
      if (found) chosen.add(found.id);
    }
  };
  take([1, 5], PERSONALITY_AXES.length);
  take([2, 4], LEAST);
  take([3], LEAST);
  return LOOK_WORD_IDS.filter((id) => chosen.has(id));
}
