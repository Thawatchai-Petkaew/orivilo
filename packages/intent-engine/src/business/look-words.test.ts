import { describe, expect, it } from "vitest";
import { PERSONALITY_AXES } from "../knowledge";
import { AXIS_VALUES, type AxisValue } from "./foundation";
import { LOOK_WORD_IDS, LOOK_WORDS, lookWordsOf, type LookAxes } from "./look-words";

// `look-words-1` (ORV-370 tech notes section 2): the table in its order, and which words show.

/** The table of section 2, typed out: id, scale, points, Thai, English, the line in the prompt. */
const TABLE = [
  ["cool-light", "warm", [1, 2], "แสงเย็นตา", "cool light", "cool, clear light"],
  ["daylight", "warm", [3], "แสงธรรมชาติ", "daylight", "plain daylight, neither warm nor cool"],
  [
    "warm-light",
    "warm",
    [4, 5],
    "แสงอุ่น",
    "warm light",
    "warm, low light, as from the sun in the morning or a lamp in the evening",
  ],
  [
    "open-space",
    "expressive",
    [1, 2],
    "มีที่ว่าง",
    "open space",
    "plenty of empty room around the subject",
  ],
  [
    "easy-distance",
    "expressive",
    [3],
    "ระยะกำลังดี",
    "easy distance",
    "the subject at an easy distance, neither far nor close",
  ],
  ["up-close", "expressive", [4, 5], "ภาพระยะใกล้", "up close", "the subject large and near"],
  [
    "everyday-things",
    "premium",
    [1, 2],
    "ของใช้ทุกวัน",
    "everyday things",
    "ordinary things, a little worn from use",
  ],
  ["simple-things", "premium", [3], "ของเรียบง่าย", "simple things", "simple, well kept things"],
  [
    "fine-detail",
    "premium",
    [4, 5],
    "งานละเอียด",
    "fine detail",
    "finely made things, every edge and seam clean",
  ],
  [
    "loosely-placed",
    "structured",
    [1, 2],
    "วางตามสบาย",
    "loosely placed",
    "things lying loosely, as someone left them",
  ],
  [
    "straight-lines",
    "structured",
    [4, 5],
    "เส้นตรงเป็นแนว",
    "straight lines",
    "straight lines and even spacing, everything in its place",
  ],
  ["still", "playful", [1, 2], "นิ่งสงบ", "still", "a still, quiet moment"],
  [
    "in-motion",
    "playful",
    [4, 5],
    "มีจังหวะเคลื่อนไหว",
    "in motion",
    "something caught in motion, such as steam, a pour, cloth or a hand",
  ],
] as const;

const valueOf = (point: number) => ((point - 1) * 25) as AxisValue;
const axesOf = (points: Partial<Record<(typeof PERSONALITY_AXES)[number], number>>): LookAxes =>
  Object.fromEntries(
    PERSONALITY_AXES.map((axis) => [axis, valueOf(points[axis] ?? 3)]),
  ) as LookAxes;

const ALL: LookAxes[] = [];
for (let n = 0; n < AXIS_VALUES.length ** PERSONALITY_AXES.length; n++) {
  ALL.push(
    Object.fromEntries(
      PERSONALITY_AXES.map((axis, i) => [
        axis,
        AXIS_VALUES[Math.floor(n / AXIS_VALUES.length ** i) % AXIS_VALUES.length],
      ]),
    ) as LookAxes,
  );
}

describe("the table", () => {
  it("is the thirteen words of section 2, in this order", () => {
    expect(LOOK_WORDS.map((w) => [w.id, w.scale, w.points, w.th, w.en, w.line])).toEqual(
      TABLE.map((row) => [...row]),
    );
    expect(LOOK_WORD_IDS).toEqual(TABLE.map((row) => row[0]));
  });
});

describe("which words show, over all 3,125 combinations", () => {
  const shown = ALL.map((axes) => lookWordsOf(axes));

  it("has 2,853 with three words, 240 with four and 32 with five", () => {
    expect(ALL).toHaveLength(3125);
    const count = (n: number) => shown.filter((words) => words.length === n).length;
    expect([count(3), count(4), count(5)]).toEqual([2853, 240, 32]);
    expect(shown.filter((w) => w.length < 3 || w.length > 5)).toEqual([]);
  });

  it("never gives two words of one scale, and lists them in the order of the table", () => {
    for (const words of shown) {
      const scales = words.map((id) => LOOK_WORDS.find((w) => w.id === id)?.scale);
      expect(new Set(scales).size).toBe(words.length);
      const at = words.map((id) => LOOK_WORD_IDS.indexOf(id));
      expect(at).toEqual([...at].sort((a, b) => a - b));
    }
  });

  it("gives every end its word, and every word stands at one of its own points", () => {
    ALL.forEach((axes, i) => {
      for (const word of LOOK_WORDS) {
        const point = axes[word.scale] / 25 + 1;
        const points = word.points as readonly number[];
        if ((point === 1 || point === 5) && points.includes(point)) {
          expect(shown[i]).toContain(word.id);
        }
        if (shown[i]?.includes(word.id)) expect(points).toContain(point);
      }
    });
  });
});

describe("the three steps", () => {
  it("takes the ends alone when they are three or more", () => {
    expect(lookWordsOf(axesOf({ warm: 5, expressive: 1, premium: 5, structured: 4 }))).toEqual([
      "warm-light",
      "open-space",
      "fine-detail",
    ]);
  });

  it("fills with points 2 and 4 from the top of the table, up to three", () => {
    expect(lookWordsOf(axesOf({ playful: 5, structured: 4, premium: 2, expressive: 4 }))).toEqual([
      "up-close",
      "everyday-things",
      "in-motion",
    ]);
  });

  it("then fills with the word of point 3, warm first", () => {
    expect(lookWordsOf(axesOf({ structured: 1 }))).toEqual([
      "daylight",
      "easy-distance",
      "loosely-placed",
    ]);
    expect(lookWordsOf(axesOf({}))).toEqual(["daylight", "easy-distance", "simple-things"]);
  });
});
