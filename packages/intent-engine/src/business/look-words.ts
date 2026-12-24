/**
 * `look-words-1` (ORV-370 tech notes section 2): the closed table of the words that say how a brand
 * looks, and the rules that choose three to five of them from the five scales. Each scale speaks of
 * one thing and gives one word, so no two words contradict each other. Rule-based, not AI. The last
 * column is part of the picture prompt, so it is part of `mood-image-1`. Pure.
 */

import { PERSONALITY_AXES } from "../knowledge";
import type { AxisValue } from "./foundation";
import { axisPointOf, type AxisPoint } from "./foundation-marks";

type Scale = (typeof PERSONALITY_AXES)[number];

/** In the table's order: the words of one screen are listed in it. */
export const LOOK_WORD_IDS = [
  "cool-light",
  "daylight",
  "warm-light",
  "open-space",
  "easy-distance",
  "up-close",
  "everyday-things",
  "simple-things",
  "fine-detail",
  "loosely-placed",
  "straight-lines",
  "still",
  "in-motion",
] as const;
export type LookWordId = (typeof LOOK_WORD_IDS)[number];

export type LookWord = {
  id: LookWordId;
  scale: Scale;
  /** The points of the scale, 1 to 5, at which the word is the scale's. */
  points: readonly AxisPoint[];
  th: string;
  en: string;
  /** Its line in the picture prompt. */
  line: string;
};

const word = (
  id: LookWordId,
  scale: Scale,
  points: readonly AxisPoint[],
  th: string,
  en: string,
  line: string,
): LookWord => ({ id, scale, points, th, en, line });

export const LOOK_WORDS: readonly LookWord[] = [
  word("cool-light", "warm", [1, 2], "แสงเย็นตา", "cool light", "cool, clear light"),
  word("daylight", "warm", [3], "แสงธรรมชาติ", "daylight", "plain daylight, neither warm nor cool"),
  word(
    "warm-light",
    "warm",
    [4, 5],
    "แสงอุ่น",
    "warm light",
    "warm, low light, as from the sun in the morning or a lamp in the evening",
  ),
  word(
    "open-space",
    "expressive",
    [1, 2],
    "มีที่ว่าง",
    "open space",
    "plenty of empty room around the subject",
  ),
  word(
    "easy-distance",
    "expressive",
    [3],
    "ระยะกำลังดี",
    "easy distance",
    "the subject at an easy distance, neither far nor close",
  ),
  word("up-close", "expressive", [4, 5], "ภาพระยะใกล้", "up close", "the subject large and near"),
  word(
    "everyday-things",
    "premium",
    [1, 2],
    "ของใช้ทุกวัน",
    "everyday things",
    "ordinary things, a little worn from use",
  ),
  word(
    "simple-things",
    "premium",
    [3],
    "ของเรียบง่าย",
    "simple things",
    "simple, well kept things",
  ),
  word(
    "fine-detail",
    "premium",
    [4, 5],
    "งานละเอียด",
    "fine detail",
    "finely made things, every edge and seam clean",
  ),
  word(
    "loosely-placed",
    "structured",
    [1, 2],
    "วางตามสบาย",
    "loosely placed",
    "things lying loosely, as someone left them",
  ),
  word(
    "straight-lines",
    "structured",
    [4, 5],
    "เส้นตรงเป็นแนว",
    "straight lines",
    "straight lines and even spacing, everything in its place",
  ),
  word("still", "playful", [1, 2], "นิ่งสงบ", "still", "a still, quiet moment"),
  word(
    "in-motion",
    "playful",
    [4, 5],
    "มีจังหวะเคลื่อนไหว",
    "in motion",
    "something caught in motion, such as steam, a pour, cloth or a hand",
  ),
];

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
