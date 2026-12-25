import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { BOOK_ADVANCES, BOOK_FONT_HASHES } from "./book-advances";
import {
  BOOK_BOXES,
  BOOK_PHRASE_EM,
  BOOK_SMALL_WORDS,
  BOOK_SPECIMENS,
  bookAnswer,
  bookRunsOf,
  bookLinesOf,
  bookName,
  bookSet,
  bookWidthOf,
  bookWordsOf,
  type BookText,
  BOOK_PAGE_BOXES,
  bookSetIn,
  BOOK_NAME_TITLES,
  BOOK_PHONE_STEPS,
  bookLeadOf,
  bookNote,
  bookWordRow,
  BOOK_THING_BOXES,
  BOOK_THING_MIN,
  BOOK_THING_NAME,
  bookWholeOf,
} from "./book-fit";

// ORV-361 design section 5: `book-fit-1`, `phrase-first-1`, `thai-keep-1`, `name-keep-1`.

/** A value the test needs; a missing one fails it with a line of its own. */
function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("the value is missing");
  return value;
}

const textOf = (block: BookText["runs"][number]) => block.map((r) => r.text).join("");
const kept = (t: BookText) =>
  t.runs
    .flat()
    .filter((r) => r.keep)
    .map((r) => r.text);

/** Repeats a phrase up to `n` characters, as the longest answer the form keeps. */
const long = (text: string, n: number) => text.repeat(Math.ceil(n / text.length)).slice(0, n);

describe("the letter widths come from the repo's font files", () => {
  // The reader of the script that writes the table. A changed font file fails here.
  type Reader = {
    FACES: Record<string, string[]>;
    FONT_DIR: string;
    advancesOf(files: string[]): Record<string, number>;
    hashOf(file: string): string;
  };
  const load = () =>
    vi.importActual("../../../../scripts/probe/book-advances.mjs") as Promise<Reader>;

  it("was made from the font files that are in the repo now", async () => {
    const reader = await load();
    const files = [...new Set(Object.values(reader.FACES).flat())].sort();
    expect(Object.keys(BOOK_FONT_HASHES).sort()).toEqual(files);
    for (const file of files) expect(reader.hashOf(file), file).toBe(BOOK_FONT_HASHES[file]);
  });

  it("holds the widths the fonts give, on a sample of every face", async () => {
    const reader = await load();
    expect(Object.keys(BOOK_ADVANCES).sort()).toEqual(Object.keys(reader.FACES).sort());
    for (const [face, files] of Object.entries(reader.FACES)) {
      const widths = reader.advancesOf(files);
      for (const c of ["A", "g", "m", "1", " ", "…", "é", "ก", "ญ", "ำ", "เ", "ๆ"]) {
        expect(BOOK_ADVANCES[face as keyof typeof BOOK_ADVANCES][c], `${face} ${c}`).toBe(
          widths[c],
        );
        expect(widths[c], `${face} ${c}`).toBeGreaterThan(0);
      }
    }
  });

  it("reads the heavier weight of a variable face wider than the lighter", () => {
    const sum = (face: keyof typeof BOOK_ADVANCES) =>
      [..."Brand Book abcdefgh"].reduce((n, c) => n + must(BOOK_ADVANCES[face][c]), 0);
    expect(sum("heading")).toBeGreaterThan(sum("reading"));
  });

  it("counts no width for a Thai mark above or below, and one em for an unknown letter", () => {
    expect(bookWidthOf("กี้", "heading")).toBe(bookWidthOf("ก", "heading"));
    expect(bookWidthOf("ก\u200B", "heading")).toBe(bookWidthOf("ก", "heading"));
    expect(bookWidthOf("漢", "heading")).toBe(1);
  });
});

describe("book-fit-1", () => {
  it.each([
    ["CLANG", 264, 1],
    ["ชาหมอกเช้า", 212, 1],
    ["คลินิกกายภาพบำบัดก้าวพอดี", 120, 2],
    ["ร้านก๋วยเตี๋ยวเรือโบราณสูตรคุณยายริมคลองบางกอกน้อยสาขาสอง", 106, 3],
  ] as const)("sets the name %s at %i", (name, size, lines) => {
    const set = bookName(name);
    expect(set).toMatchObject({ size, cut: false, maxLines: null });
    expect(bookLinesOf(name, (BOOK_BOXES.name.width / size) * 0.985, "heading")).toBe(lines);
  });

  it("never cuts the longest name a project can have, 120 Thai characters, at 62", () => {
    const name = long("ร้านก๋วยเตี๋ยวเรือโบราณสูตรคุณยายริมคลองบางกอกน้อยสาขาสอง", 120);
    expect(bookName(name)).toMatchObject({ size: 62, cut: false, maxLines: null });
  });

  const PHRASE_TH = "ชาใบเต็มจากไร่เดียวบนดอย ส่งถึงออฟฟิศในกรุงเทพฯ ";
  const PHRASE_EN = "Wok-fried rice and noodles from one very loud stall. ";
  it.each([
    ["idea", 9],
    ["statement", 10],
    ["sentence", 7],
    ["offer", 6],
    ["headline", 3],
  ] as const)("cuts 2,000 characters in %s to %i whole lines at 1.5", (box, lines) => {
    for (const phrase of [PHRASE_TH, PHRASE_EN]) {
      const set = bookSet(long(phrase, 2000), box);
      expect(set).toMatchObject({ cut: true, maxLines: lines, leading: 1.5 });
      expect(set.size).toBe(BOOK_BOXES[box].steps.at(-1));
      // The words stay whole in the record: the sheet cuts, the phone form never does.
      expect(set.text).toBe(long(phrase, 2000));
    }
  });

  it("keeps a Latin text of 300 characters whole, smaller than a short one", () => {
    const short = bookSet(PHRASE_EN.trim(), "idea");
    const set = bookSet(long(PHRASE_EN, 300), "idea");
    expect(set).toMatchObject({ cut: false, maxLines: null, leading: 1.12 });
    expect(set.size).toBeLessThan(short.size);
    const em = (BOOK_BOXES.idea.width / set.size) * 0.985;
    expect(bookLinesOf(set.text, em, "heading") * set.leading * set.size).toBeLessThanOrEqual(640);
  });

  it("cuts a Thai text of 300 characters, whose lines stand further apart", () => {
    expect(bookSet(long(PHRASE_TH, 300), "idea")).toMatchObject({
      size: 44,
      cut: true,
      maxLines: 9,
      leading: 1.5,
    });
    expect(bookSet(long(PHRASE_TH, 300), "statement")).toMatchObject({ size: 34, maxLines: 10 });
  });

  it("sets each language with its own leading", () => {
    expect(bookSet("ชา", "idea").leading).toBe(1.42);
    expect(bookSet("Tea", "idea").leading).toBe(1.12);
    expect(bookSet("ชา", "idea").lang).toBe("th");
    expect(bookSet("Tea", "idea").lang).toBe("en");
  });

  it("takes the largest step at which the widest word fits the line", () => {
    const set = bookSet("Supercalifragilistic", "idea");
    const em = (BOOK_BOXES.idea.width / set.size) * 0.985;
    expect(bookWidthOf(set.text, "heading")).toBeLessThanOrEqual(em);
  });

  it("keeps a Thai phrase of 8 em or less on one line", () => {
    const phrase = "กลับไปเดินในแบบ";
    expect(bookWidthOf(phrase, "heading")).toBeLessThanOrEqual(BOOK_PHRASE_EM);
    const set = bookSet(phrase, "idea");
    expect(bookWidthOf(phrase, "heading")).toBeLessThanOrEqual((664 / set.size) * 0.985);
  });

  it("has the steps and the boxes of section 5", () => {
    expect(BOOK_BOXES.name.steps).toEqual([
      264, 236, 212, 190, 170, 152, 136, 120, 106, 94, 82, 72, 62, 54, 44,
    ]);
    expect(BOOK_BOXES.name).toMatchObject({ width: 1084, height: 480 });
    expect(BOOK_BOXES.idea.steps[0]).toBe(168);
    expect(BOOK_BOXES.idea.steps.at(-1)).toBe(44);
    expect(BOOK_BOXES.idea).toMatchObject({ width: 664, height: 640 });
    expect(BOOK_BOXES.statement.steps[0]).toBe(62);
    expect(BOOK_BOXES.statement.steps.at(-1)).toBe(34);
    expect(BOOK_BOXES.statement).toMatchObject({ width: 664, height: 560 });
    expect(BOOK_BOXES.offer.steps[0]).toBe(64);
    expect(BOOK_BOXES.offer.steps.at(-1)).toBe(28);
    expect(BOOK_BOXES.offer).toMatchObject({ width: 690, height: 260 });
  });

  it("gives a size for the phone form, 28 to 96, where nothing is cut", () => {
    for (const box of ["name", "idea", "statement", "sentence", "offer", "headline"] as const) {
      for (const text of ["ชา", long(PHRASE_TH, 2000)]) {
        const set = bookSet(text, box);
        expect(set.phoneSize).toBeGreaterThanOrEqual(28);
        expect(set.phoneSize).toBeLessThanOrEqual(96);
      }
    }
    expect(bookSet("ชา", "idea").phoneSize).toBe(96);
  });
});

describe("the four answers and the column extras", () => {
  const width = (text: string, units: number) =>
    bookLinesOf(text, (340 / units) * 0.985, "reading");
  it("takes 26, then 22, then 18 units, and cuts past five lines", () => {
    const at26 = bookAnswer("พนักงานออฟฟิศที่อยากเลิกกาแฟแก้วที่สอง");
    expect(at26).toMatchObject({ size: 26, maxLines: 3, cut: false, phoneSize: null });
    let text = "";
    const seen: number[] = [];
    for (let i = 0; i < 40; i += 1) {
      text += "They queue for longer than they eat. ";
      const set = bookAnswer(text.trim());
      seen.push(set.size);
      expect(set.maxLines).toBe({ 26: 3, 22: 4, 18: 5 }[set.size]);
      expect(set.cut).toBe(width(set.text, set.size) > must(set.maxLines));
    }
    expect([...new Set(seen)]).toEqual([26, 22, 18]);
    expect(bookAnswer(long("They queue for longer than they eat. ", 2000)).cut).toBe(true);
  });
});

describe("phrase-first-1", () => {
  it("makes a block of each stretch between two spaces in large Thai type", () => {
    const set = bookSet("กลับไปเดินในแบบของคุณ  ไม่ใช่แบบในตำรา", "idea");
    expect(set.runs.map(textOf)).toEqual(["กลับไปเดินในแบบของคุณ", "ไม่ใช่แบบในตำรา"]);
  });

  it("leaves Latin large type, and small type in both scripts, as one block", () => {
    expect(bookSet("Lunch you can hear", "idea").runs).toHaveLength(1);
    expect(bookAnswer("ชา ใบ เต็ม").runs.map(textOf)).toEqual(["ชา ใบ เต็ม"]);
  });
});

describe("thai-keep-1", () => {
  it("has the closed list of section 5, in its order", () => {
    expect(BOOK_SMALL_WORDS).toEqual(
      "ไม่ ที่ และ หรือ ของ ให้ ใน จาก กับ เพื่อ โดย คือ เป็น แต่ กว่า ทุก ใจ การ ความ นัก ใบ คน".split(
        " ",
      ),
    );
  });

  it.each(BOOK_SMALL_WORDS)("keeps %s with the first letter after it", (word) => {
    const text = `ก${word}มา`;
    const set = bookAnswer(text);
    expect(kept(set)).toEqual([`${word}ม`]);
    expect(set.runs.map(textOf)).toEqual([text]);
  });

  it("takes a leading vowel with its consonant, and the marks of that letter", () => {
    expect(kept(bookAnswer("ชาที่เก็บ"))).toEqual(["ที่เก็"]);
    // Small words in a row hold together with the letter after the last.
    expect(kept(bookAnswer("ของที่ดี"))).toEqual(["ของที่ดี"]);
  });

  it("adds no character", () => {
    const text = "ความรู้สึกที่แบรนด์ไม่ควรให้กับคนที่มา";
    expect(bookAnswer(text).runs.map(textOf).join("")).toBe(text);
  });
});

describe("name-keep-1", () => {
  const name = "ชาหมอกเช้า";
  it("keeps every place the name stands in one run", () => {
    const set = bookAnswer(`${name} คือชา และ${name}ก็ชา`, name);
    expect(kept(set).filter((t) => t === name)).toHaveLength(2);
  });

  it("does not split a name of two words into two blocks", () => {
    const set = bookSet("วันนี้ ชา หมอก คือชาดี", "statement", "ชา หมอก");
    expect(set.runs.map(textOf)).toEqual(["วันนี้", "ชา หมอก", "คือชาดี"]);
    expect(kept(set)).toContain("ชา หมอก");
  });

  it("holds up to 24 letters and no more", () => {
    const at = "A".repeat(24);
    const over = "A".repeat(25);
    expect(kept(bookAnswer(`We are ${at}.`, at))).toEqual([at]);
    expect(kept(bookAnswer(`We are ${over}.`, over))).toEqual([]);
    // Letters, not code units: a mark above a Thai letter is not a letter of its own.
    const thai = "ที่".repeat(24);
    expect(kept(bookAnswer(`ก ${thai}`, thai))).toContain(thai);
  });

  it("leaves a heading that is the name alone", () => {
    expect(kept(bookSet("CLANG", "idea", "CLANG"))).toEqual([]);
  });

  it("is a unit the size has to fit", () => {
    const wide = "WWWW WWWW";
    const set = bookSet(`We are ${wide} now`, "idea", wide);
    expect(set.size).toBeLessThan(bookSet(`We are ${wide} now`, "idea").size);
    expect(bookWidthOf(wide, "heading")).toBeLessThanOrEqual((664 / set.size) * 0.985);
  });
});

describe("the personality words of page 1.4", () => {
  it.each([
    ["สงบ จริงใจ สดชื่น", ["สงบ", "จริงใจ", "สดชื่น"]],
    ["Loud, quick, generous", ["Loud,", "quick,", "generous"]],
    ["สงบ, จริง ใจ", ["สงบ,", "จริง ใจ"]],
    ["calm\nclear", ["calm", "clear"]],
  ])("stands %j one on each line, with the commas typed", (text, words) => {
    expect(bookWordsOf(text)?.map((w) => w.text)).toEqual(words);
  });

  it.each([
    "สงบ",
    "หนึ่ง สอง สาม สี่ ห้า",
    "We talk like a friend who has been in the trade for a very long time",
    "Calm, and a person who never ever hurries anyone at all",
  ])("leaves %j as running text", (text) => {
    expect(bookWordsOf(text)).toBeNull();
  });

  it("sets every word at one size, from 112 down, that fits the field", () => {
    const words = must(bookWordsOf("สงบ จริงใจ สดชื่น ใส่ใจ"));
    const sizes = new Set(words.map((w) => w.size));
    expect(sizes.size).toBe(1);
    const [size] = [...sizes];
    expect(size).toBeLessThanOrEqual(112);
    expect(must(size) * 1.42 * words.length).toBeLessThanOrEqual(372);
    expect(must(bookWordsOf("สงบ สดชื่น"))[0]?.size).toBe(112);
  });
});

describe("the specimens", () => {
  const read = (path: string) =>
    readFileSync(new URL(`../../../../docs/specs/ORV-361/${path}`, import.meta.url), "utf8");

  it("name each typeface as design section 8 does, the same in both languages", () => {
    const rows = [...read("design.md").matchAll(/`face\.(\w+)` ([^ ]+) \/ ([^ ;]+)/g)];
    expect(rows.map((row) => row[1])).toEqual(["inter", "anuphan", "sarabun"]);
    for (const [, face, thai, english] of rows) {
      expect(BOOK_SPECIMENS.face[face as keyof typeof BOOK_SPECIMENS.face]).toBe(thai);
      expect(english).toBe(thai);
    }
  });

  it("hold the sample lines of the mock", () => {
    const mock = read("mock/book.html");
    for (const sample of Object.values(BOOK_SPECIMENS.sample)) {
      expect(mock, sample).toContain(sample);
    }
    expect(BOOK_SPECIMENS.pair).toEqual({ "thai-latin": "Aa กข", thai: "กข", latin: "Aa" });
  });
});

// book-look-2: each page of the 1280 by 800 book names its own box.
describe("bookSetIn, a text for a box the caller gives", () => {
  const room = { steps: [100, 60, 14], width: 600, height: 150, phoneHeight: 200 };

  it("takes the largest step of the list at which the text fits the box", () => {
    expect(bookSetIn("Tea", room).size).toBe(100);
    expect(bookSetIn("Tea picked on one hill", room).size).toBe(60);
  });
  it("ends at the smallest step, with its lines, when nothing fits", () => {
    const set = bookSetIn("word ".repeat(600).trim(), room);
    expect(set).toMatchObject({ size: 14, cut: true, maxLines: 7 });
  });
  it("keeps the Thai rules: blocks at spaces and a small word kept with the next", () => {
    const set = bookSetIn("เช้าที่ไม่ต้องรีบ ชาจากไร่เดียว", { ...room, width: 1178 });
    expect(set.runs).toHaveLength(2);
    expect(set.runs.flat().some((run) => run.keep)).toBe(true);
    expect(set.lang).toBe("th");
  });
  it("takes the lead and the phone steps of the new book, where bookSet keeps the old", () => {
    const text = "เช้าบนดอย";
    expect(bookSetIn(text, BOOK_BOXES.idea).leading).toBe(1.2);
    expect(bookSet(text, "idea").leading).toBe(1.42);
    expect(bookSetIn("ชา", BOOK_BOXES.idea).phoneSize).toBe(BOOK_PHONE_STEPS[0]);
    expect(BOOK_PHONE_STEPS).toEqual([88, 76, 66, 58, 50, 44, 38, 34, 30, 27, 24]);
    const narrow = { ...BOOK_PAGE_BOXES.quote, phoneWidth: 100 };
    expect(bookSetIn("Tea picked on one hill", narrow).phoneSize).toBeLessThan(
      must(bookSetIn("Tea picked on one hill", BOOK_PAGE_BOXES.quote).phoneSize),
    );
  });
});

describe("the boxes of the 1280 by 800 pages", () => {
  it.each(Object.entries(BOOK_PAGE_BOXES))(
    "%s falls in its steps, stays inside the page and never goes under 14",
    (_, { steps, width, height }) => {
      expect([...steps].sort((a, b) => b - a)).toEqual(steps);
      expect(Math.min(...steps)).toBeGreaterThanOrEqual(14);
      // The side margin is 0.040 of the width.
      expect(width).toBeLessThanOrEqual(1280 - 2 * 51);
      expect(height).toBeLessThan(800);
    },
  );
});

describe("book-lead-1", () => {
  it.each([
    ["Lunch you can hear", 1.12],
    // Plain Thai, and a vowel under the letter: the least.
    ["เช้าบนดอย", 1.2],
    // ใ ไ โ: 0.93 up.
    ["ใจเราอยู่", 1.29],
    ["ใจเรา", 1.2],
    ["ญาติใคร", 1.22],
    // A tone mark on a vowel: 1.11 up.
    ["ที่นี่", 1.2],
    ["ที่บ้านคุณ", 1.42],
    ["น้ำ", 1.2],
    ["น้ำพุ", 1.42],
  ])("sets %s at %s", (text, lead) => {
    expect(bookLeadOf(text)).toBe(lead);
  });
});

describe("a number keeps its unit", () => {
  const keptOf = (text: string) => kept(bookSetIn(text, BOOK_PAGE_BOXES.statement));

  it("holds the small word, the number and the unit in one run and one block", () => {
    const set = bookSetIn("ชงเย็นได้ ใน 5 นาที โดยไม่ขม", BOOK_PAGE_BOXES.statement);
    expect(set.runs.map(textOf)).toContain("ใน 5 นาที");
    expect(set.runs.flat()).toContainEqual({ text: "ใน 5 นาที", keep: true });
  });

  it("adds and drops no character", () => {
    const text = "ลด 10% ใน 2.5 ชั่วโมง for 3 days";
    expect(
      bookNote(text, 900, [[18, 3]])
        .runs.map(textOf)
        .join(""),
    ).toBe(text);
    expect(keptOf("ครบ 3 ปี")).toContain("3 ปี");
  });
});

describe("name-keep-2", () => {
  const long = "ร้านก๋วยเตี๋ยวเรือโบราณสูตรคุณยายริมคลองบางกอกน้อยสาขาสอง";
  const endsOnTitle = (text: string) =>
    BOOK_NAME_TITLES.some((title) => text.trimEnd().endsWith(title));

  it("never ends a part of the name on a title, in a heading and inside a text", () => {
    for (const text of [long, `เราคือ${long}`]) {
      const runs = bookSetIn(text, BOOK_PAGE_BOXES.nameRun, long).runs.flat();
      expect(runs.map((r) => r.text).join("")).toBe(text);
      expect(runs.filter((r) => r.keep && endsOnTitle(r.text))).toEqual([]);
      expect(runs.some((r) => r.keep && r.text.startsWith("คุณยาย"))).toBe(true);
    }
  });

  it("keeps คุณยาย together in a short name's own heading", () => {
    const set = bookSetIn("ครัวคุณยาย", BOOK_PAGE_BOXES.cover, "ครัวคุณยาย");
    expect(set.runs.flat()).toEqual([{ text: "ครัวคุณยาย", keep: true }]);
  });

  it("holds a space after a title in one block", () => {
    const name = "ร้านป้า แมว";
    expect(bookSetIn(name, BOOK_PAGE_BOXES.cover, name).runs).toHaveLength(1);
  });

  it("never cuts the name", () => {
    expect(bookSetIn(long.repeat(8), BOOK_PAGE_BOXES.nameBar, long.repeat(8))).toMatchObject({
      cut: false,
      maxLines: null,
    });
  });
});

describe("a small text in its lines", () => {
  it("takes the first size that holds it, else the last and cut", () => {
    const steps = [
      [21, 2],
      [18, 3],
    ] as const;
    expect(bookNote("Tea", 610, steps)).toMatchObject({ size: 21, maxLines: 2, cut: false });
    expect(bookNote("word ".repeat(300).trim(), 610, steps)).toMatchObject({
      size: 18,
      maxLines: 3,
      cut: true,
    });
  });
});

describe("the words of the personality on one line", () => {
  it("sets them at one size that fits the line", () => {
    const row = must(bookWordRow("สงบ จริงใจ สดชื่น"));
    expect(new Set(row.map((w) => w.size))).toEqual(new Set([100]));
    expect(row.map((w) => w.text)).toEqual(["สงบ", "จริงใจ", "สดชื่น"]);
  });

  it("is null for a sentence, and for words too long for the line", () => {
    expect(bookWordRow("สงบ")).toBeNull();
    expect(bookWordRow("WWWWWWWW, WWWWWWWW, WWWWWWWW, WWWWWWWW")).toBeNull();
  });
});

describe("what the real drafts showed", () => {
  const kept = (runs: ReadonlyArray<{ text: string; keep: boolean }>) =>
    runs.filter((run) => run.keep).map((run) => run.text);

  it("keeps a number written in Thai words with its unit", () => {
    for (const [text, run] of [
      ["มีเวลาเงียบสิบนาทีก่อนเริ่มงาน", "สิบนาที"],
      ["ลูกค้าอีกสิบสองคนที่รอ", "สิบสองคน"],
      ["ชงสามแบบในหม้อเดียว", "สามแบบ"],
    ] as const) {
      expect(kept(bookRunsOf(text)[0] ?? []), text).toContain(run);
    }
    // A number inside another word is no number.
    expect(kept(bookRunsOf("เราสามารถช่วยคุณได้")[0] ?? [])).not.toContain("สามารถ");
  });

  it("breaks a name in two scripts between them, not inside the Latin part", () => {
    const name = "มะลิ Mali Home";
    expect(kept(bookRunsOf(name, name, true).flat())).toEqual(["มะลิ", "Mali Home"]);
    const set = bookSetIn(name, BOOK_PAGE_BOXES.equation, name);
    expect(set.size * bookWidthOf("Mali Home", "heading")).toBeLessThanOrEqual(
      BOOK_PAGE_BOXES.equation.width,
    );
  });
});

// ORV-371 design section 5: `thing-words-1`.
describe("thing-words-1, a sentence on a thing", () => {
  it("holds the boxes and steps of the design", () => {
    expect(BOOK_THING_BOXES).toEqual({
      phonesIdea: { steps: [27, 25, 23, 21, 19, 17, 16], width: 216, height: 118 },
      phonesIdeaAlone: { steps: [44, 40, 36, 32, 28, 25, 22, 20, 18], width: 214, height: 300 },
      posterIdea: { steps: [56, 50, 46, 42, 38, 34, 31, 28, 25, 22, 20], width: 300, height: 160 },
      panelIdea: { steps: [66, 62, 57, 52, 47, 43, 39, 35, 31, 28, 25], width: 312, height: 232 },
      panelIdeaAlone: {
        steps: [66, 62, 57, 52, 47, 43, 39, 35, 31, 28, 25],
        width: 400,
        height: 232,
      },
      shareTitle: { steps: [27, 24, 21], width: 575, height: 76 },
    });
    expect(BOOK_THING_NAME).toMatchObject({ steps: [16], width: 234 });
    expect(BOOK_THING_MIN).toEqual({ sheet: 14, phone: 13 });
  });

  it("stands whole at a step, never cut", () => {
    const set = bookWholeOf("Lunch you can hear", BOOK_THING_BOXES.posterIdea);
    expect(set).toMatchObject({ cut: false, maxLines: null, lang: "en" });
    expect(BOOK_THING_BOXES.posterIdea.steps).toContain(set?.size);
  });

  it("is null where the last step does not hold it", () => {
    expect(bookWholeOf("lunch ".repeat(60).trim(), BOOK_THING_BOXES.posterIdea)).toBeNull();
    // One word wider than the line at the smallest step, however few the lines.
    expect(bookWholeOf("W".repeat(30), BOOK_THING_BOXES.posterIdea)).toBeNull();
  });
});
