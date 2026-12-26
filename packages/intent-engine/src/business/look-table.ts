/**
 * The table of `look-words-1` (ORV-370 tech notes section 2) and the bounds of the words, apart from
 * the rules that choose from it (`look-words.ts`): the foundation entry reads them, and `look-words`
 * reads `foundation-marks`, which reads `foundation`. So this module imports no business module
 * at run time.
 */

import type { PERSONALITY_AXES } from "../knowledge";
import type { AxisPoint } from "./foundation-marks";

/** The most words of a brand, and the bound of a typed one, in UTF-16 units. */
export const LOOK_WORDS_MAX = 5;
export const LOOK_OWN_MAX = 40;

export type Scale = (typeof PERSONALITY_AXES)[number];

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
