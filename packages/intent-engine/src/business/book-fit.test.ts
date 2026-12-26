import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { BOOK_ADVANCES, BOOK_FONT_HASHES } from "./book-advances";
import {
  BOOK_BOXES,
  BOOK_PHRASE_EM,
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
  type BookRoom,
  BOOK_THING_BOXES,
  BOOK_THING_MIN,
  BOOK_THING_NAME,
  bookWholeOf,
} from "./book-fit";
import { bookLineStartsOf, bookPhrasesOf, bookStretchesOf } from "./thai-phrases";

// ORV-361 design section 6: `book-fit-1`, `phrase-first-2`, `name-keep-1`; the rule of the lines
// itself is in `thai-phrases.test.ts`.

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

/** The lines of a set text as the record chose them for one form. */
const linesOn = (set: BookText, form: "sheet" | "phone") => {
  const lines = [""];
  set.runs.forEach((block, b) => {
    block.forEach((run, i) => {
      const starts = run.line === form || run.line === "both";
      const space = i === 0 && b > 0 && !starts ? " " : "";
      if (starts) lines.push(run.text);
      else lines[lines.length - 1] += space + run.text;
    });
  });
  return lines.map((line) => line.trim());
};

describe("the lines the record chooses (design section 6, the table)", () => {
  it.each([
    [
      "marketAlone",
      "นมกล่องจากร้านสะดวกซื้อและรถเข็นหน้าตลาด",
      114,
      ["นมกล่อง", "จากร้านสะดวกซื้อ", "และรถเข็นหน้าตลาด"],
    ],
    [
      "customers",
      "ผู้ปกครองที่อยากให้ลูกใช้เวลาหน้าจอให้เกิดประโยชน์",
      60,
      ["ผู้ปกครอง", "ที่อยากให้ลูก", "ใช้เวลาหน้าจอ", "ให้เกิดประโยชน์"],
    ],
    [
      "customers",
      "ไรเดอร์ส่งของที่ใช้รถวันละหลายชั่วโมง",
      60,
      ["ไรเดอร์ส่งของที่ใช้รถ", "วันละหลายชั่วโมง"],
    ],
    [
      "problem",
      "ร้านซ่อมทั่วไปเปลี่ยนสายหรือซิปที่สีไม่เข้ากับของเดิม",
      48,
      ["ร้านซ่อมทั่วไปเปลี่ยนสาย", "หรือซิป", "ที่สีไม่เข้ากับของเดิม"],
    ],
  ] as const)("on the sheet, %s: %s", (box, text, size, lines) => {
    const set = bookSetIn(text, BOOK_PAGE_BOXES[box]);
    expect(set.size).toBe(size);
    expect(linesOn(set, "sheet")).toEqual(lines);
  });

  it.each([
    [
      "statement",
      "ส่งคลิปสั้นวันละสองครั้งและรับแมวไม่เกินแปดตัว",
      ["ส่งคลิปสั้น", "วันละสองครั้ง", "และรับแมว", "ไม่เกินแปดตัว"],
    ],
    [
      "statement",
      "น้ำเต้าหู้คั้นสดส่งถึงบ้านตอนเช้าสำหรับครอบครัวที่ต้องรีบออกจากบ้านในขวดแก้วที่เก็บคืน",
      [
        "น้ำเต้าหู้คั้นสด",
        "ส่งถึงบ้านตอนเช้า",
        "สำหรับครอบครัว",
        "ที่ต้องรีบออกจากบ้าน",
        "ในขวดแก้วที่เก็บคืน",
      ],
    ],
  ] as const)("on a phone, %s: %s", (box, text, lines) => {
    expect(linesOn(bookSetIn(text, BOOK_PAGE_BOXES[box]), "phone")).toEqual(lines);
  });

  it("marks a line on the form it starts on, and adds no character", () => {
    const text = "นมกล่องจากร้านสะดวกซื้อและรถเข็นหน้าตลาด";
    const set = bookSetIn(text, BOOK_PAGE_BOXES.marketAlone);
    const runs = set.runs.flat();
    expect(runs.map((r) => r.text).join("")).toBe(text);
    expect(runs[0]).not.toHaveProperty("line");
    // Every piece is a run that does not break.
    expect(runs.every((r) => r.keep)).toBe(true);
    const long = bookSetIn(
      "น้ำเต้าหู้คั้นสดส่งถึงบ้านตอนเช้าสำหรับครอบครัวที่ต้องรีบออกจากบ้านในขวดแก้วที่เก็บคืน",
      BOOK_PAGE_BOXES.statement,
    );
    const marks = new Set(long.runs.flat().map((r) => r.line));
    expect(marks.has("phone")).toBe(true);
    expect(linesOn(long, "sheet")).not.toEqual(linesOn(long, "phone"));
  });

  it("leaves a piece wider than its line at the smallest step for the browser to break", () => {
    const room = { steps: [40], width: 120, height: 400, phoneHeight: 400 };
    const set = bookSetIn("ร้านสะดวกซื้อ", room);
    expect(set.runs.flat()).toEqual([{ text: "ร้านสะดวกซื้อ", keep: false }]);
  });

  it("marks no line in Latin type, which is balanced by the stylesheet", () => {
    const set = bookSetIn("Tea picked on one hill and sent to your office", BOOK_PAGE_BOXES.idea);
    expect(set.runs).toHaveLength(1);
    expect(set.runs.flat().some((r) => "line" in r)).toBe(false);
  });

  it("counts a stretch of 8 em or less as one line on the sheet and of 9.4 on a phone", () => {
    const text = "สำหรับครอบครัว";
    const em = bookWidthOf(text, "heading");
    const room = (size: number, width: number) => ({
      steps: [100, size],
      width,
      height: 4000,
      phoneHeight: 4000,
      phoneSteps: [100, 20],
      phoneWidth: width,
    });
    // The stretch is under 8 em: a box a little under it at 100 takes the smaller step.
    const narrow = bookSetIn(text, room(50, ((em - 0.2) * 100) / 0.985));
    expect(em).toBeLessThan(BOOK_PHRASE_EM);
    expect([narrow.size, narrow.phoneSize]).toEqual([50, 20]);
  });

  /** A room whose line holds `em` at 100 units, with all the height it can use. */
  const narrow = (em: number) => ({
    steps: [100, 40],
    width: (em * 100) / 0.985,
    height: 4000,
    phoneHeight: 4000,
  });

  it("keeps a phrase of 8 em or less on one line, though its stretches would each fit", () => {
    const text = "ชาเย็นและขนมไทย";
    const em = bookWidthOf(text, "heading");
    expect(em).toBeLessThan(BOOK_PHRASE_EM);
    expect(bookStretchesOf(bookPhrasesOf(text)[0]?.pieces ?? []).length).toBeGreaterThan(1);
    expect(bookSetIn(text, narrow(em - 0.1)).size).toBe(40);
    expect(bookSetIn(text, narrow(em + 0.1)).size).toBe(100);
  });

  it("gives a longer stretch a line for every 8 em of it at most", () => {
    const text = "สะดวกซื้อโรงพยาบาลโรงอาหาร";
    const phrase = must(bookPhrasesOf(text)[0]);
    expect(bookStretchesOf(phrase.pieces)).toHaveLength(1);
    const em = bookWidthOf(text, "heading");
    expect(em).toBeGreaterThan(9.4);
    expect(em).toBeLessThanOrEqual(16);
    const widest = Math.max(...phrase.pieces.map((p) => bookWidthOf(p.text, "heading")));
    const room = widest + 0.1;
    const lines = bookLineStartsOf([phrase], room, (t) => bookWidthOf(t, "heading")).length;
    expect(lines).toBeGreaterThan(Math.ceil(em / BOOK_PHRASE_EM));
    // Every piece fits at 100 and the height holds any number of lines, yet the step is not taken.
    expect(bookSetIn(text, narrow(room)).size).toBe(40);
  });

  it("says when a tone mark stands on a vowel in the first stretch", () => {
    expect(bookSetIn("ที่พักริมคลอง", BOOK_PAGE_BOXES.idea).high).toBe(true);
    expect(bookSetIn("ซื้อของฝาก", BOOK_PAGE_BOXES.idea).high).toBe(true);
    // The mark stands in a later stretch.
    expect(bookSetIn("เช้าบนดอยและที่บ้าน", BOOK_PAGE_BOXES.idea).high).toBe(false);
    expect(bookSetIn("Tea", BOOK_PAGE_BOXES.idea).high).toBe(false);
    expect(bookNote("ที่พัก", 366, [[18, 3]]).high).toBe(true);
  });
});

/** The pieces the runs of a text give, with a flag on the kept ones. */
const piecesIn = (text: string, name?: string) =>
  bookRunsOf(text, name)
    .flat()
    .filter((r) => r.keep)
    .map((r) => r.text);

describe("name-keep-1", () => {
  const name = "ชาหมอกเช้า";
  it("keeps every place the name stands in one run", () => {
    const set = bookAnswer(`${name} คือชา และ${name}ก็ชา`, name);
    expect(kept(set).filter((t) => t.includes(name))).toHaveLength(2);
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
    expect(piecesIn(`ก ${thai}`, thai)).toContain(thai);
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
  it("keeps the Thai rules: blocks at spaces and pieces that do not break", () => {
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
    ["ที่บ้านคุณ", 1.47],
    ["น้ำ", 1.2],
    ["น้ำพุ", 1.47],
  ])("sets %s at %s", (text, lead) => {
    expect(bookLeadOf(text)).toBe(lead);
  });
});

describe("a number keeps its unit", () => {
  const keptOf = (text: string) => kept(bookSetIn(text, BOOK_PAGE_BOXES.statement));

  it("holds the small word, the number and the unit in one run and one block", () => {
    const set = bookSetIn("ชงเย็นได้ ใน 5 นาที โดยไม่ขม", BOOK_PAGE_BOXES.statement);
    expect(kept(set).some((run) => run.includes("ใน 5 นาที"))).toBe(true);
  });

  it("adds and drops no character", () => {
    const text = "ลด 10% ใน 2.5 ชั่วโมง for 3 days";
    expect(
      bookNote(text, 900, [[18, 3]])
        .runs.map(textOf)
        .join(""),
    ).toBe(text);
    expect(keptOf("ครบ 3 ปี").some((run) => run.includes("3 ปี"))).toBe(true);
    expect(keptOf("Open 24 hours")).toEqual(["24"]);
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

  it("never ends a line of a long name on ริม (ORV-361 S04)", () => {
    const set = bookSetIn(long, BOOK_PAGE_BOXES.nameRun, long);
    expect(set.runs.flat().filter((r) => r.keep && r.text.trimEnd().endsWith("ริม"))).toEqual([]);
    expect(set.runs.flat().some((r) => r.text.includes("ริมคลอง"))).toBe(true);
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
      expect(
        piecesIn(text).some((piece) => piece.includes(run)),
        text,
      ).toBe(true);
    }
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

// The findings of the early read of the book, each by its id.

const segmenter = new Intl.Segmenter("th", { granularity: "word" });
const THAI = /[\u0E00-\u0E7F]/;

/**
 * The pieces a browser may not break in a block of runs, read from the runs alone: a line may end
 * after a space, between Thai words and between two kept runs, and never inside a kept run.
 */
function piecesOf(block: BookText["runs"][number]): string[] {
  const text = block.map((r) => r.text).join("");
  const kept: Array<[number, number]> = [];
  const seams = new Set<number>();
  let at = 0;
  block.forEach((run, i) => {
    if (run.keep) kept.push([at, at + run.text.length]);
    at += run.text.length;
    if (run.keep && block[i + 1]?.keep) seams.add(at);
  });
  const words = [...segmenter.segment(text)];
  const breaks = words
    .slice(1)
    .filter((word, i) => {
      const before = words[i] as Intl.SegmentData;
      return (
        /^\s+$/.test(before.segment) ||
        (before.isWordLike === true &&
          word.isWordLike === true &&
          (THAI.test(before.segment) || THAI.test(word.segment)))
      );
    })
    .map((word) => word.index)
    .filter((i) => !kept.some(([from, to]) => from < i && i < to));
  const ends = [...new Set([...breaks, ...seams])].sort((a, b) => a - b);
  return [0, ...ends].map((from, i) => text.slice(from, ends[i] ?? text.length));
}

/** The lines a browser draws of a set text in a box this wide. */
function drawnLines(set: BookText, width: number): number {
  let lines = 0;
  for (const block of set.runs) {
    let used = Infinity;
    for (const piece of piecesOf(block)) {
      const solid = piece.replace(/\s+$/, "");
      if (used + bookWidthOf(solid, "heading") * set.size > width) {
        lines += 1;
        used = 0;
      }
      used += bookWidthOf(piece, "heading") * set.size;
    }
  }
  return lines;
}

const widest = (set: BookText) =>
  Math.max(...set.runs.flatMap(piecesOf).map((p) => bookWidthOf(p.trim(), "heading")));

/** Holds the set text to its box: no piece wider, and no more lines than the height takes. */
function expectFits(set: BookText, box: { width: number; height: number }, label: string) {
  if (set.cut) return;
  expect(widest(set) * set.size, `${label}: a piece in ${box.width}`).toBeLessThanOrEqual(
    box.width,
  );
  expect(
    drawnLines(set, box.width) * set.size * set.leading,
    `${label}: lines in ${box.height}`,
  ).toBeLessThanOrEqual(box.height);
}

const BOXES = [
  "cover",
  "nameRun",
  "idea",
  "quote",
  "darkIdea",
  "equation",
  "statement",
  "marketAlone",
  "customers",
] as const;

const TWO_SCRIPTS = [
  "หมอกเช้า Morning Mist Tea House",
  "บ้านขนม Sweet Home Bakery",
  "ร้านกาแฟ Harbour Coffee Roasters",
  "ร้านกาแฟ Harbour Coffee",
  "มะลิ Mali Home",
  "ครัว Siam Harbour Coffee",
  "สวนลุง Green Orchard Company",
  "ชา Morning Mist",
];

/** The kept runs of a set text, in units at its size and in pixels at its phone size. */
const keptWidths = (set: BookText) =>
  set.runs
    .flat()
    .filter((r) => r.keep)
    .map((r) => bookWidthOf(r.text.trim(), "heading"));

describe("S1: a name in two scripts is drawn as it is measured", () => {
  it("keeps no run wider than its box or the phone column", () => {
    for (const name of TWO_SCRIPTS) {
      for (const id of BOXES) {
        const box = BOOK_PAGE_BOXES[id] as BookRoom;
        for (const text of [name, `เราคือ ${name} ครับ`]) {
          const set = bookSetIn(text, box, name);
          for (const width of keptWidths(set)) {
            expect(width * set.size, `${text} ${id}`).toBeLessThanOrEqual(box.width);
            expect(width * must(set.phoneSize), `${text} ${id} phone`).toBeLessThanOrEqual(
              box.phoneWidth ?? 288,
            );
          }
        }
      }
    }
  });

  it("still holds a short Latin part together", () => {
    expect(kept(bookSetIn("มะลิ Mali Home", BOOK_PAGE_BOXES.cover, "มะลิ Mali Home"))).toContain(
      "Mali Home",
    );
  });
});

describe("S3: a Latin name of several words is measured by its words", () => {
  it("takes the largest step its words allow", () => {
    for (const [name, size] of [
      ["Night Desk", 112],
      ["Siam Harbour Coffee", 100],
      ["Bread&Butter", 68],
    ] as const) {
      const set = bookSetIn(name, BOOK_PAGE_BOXES.cover, name);
      expect(set.size, name).toBe(size);
      expectFits(set, BOOK_PAGE_BOXES.cover, name);
    }
  });
});

describe("S4: lines are counted over the runs the page draws", () => {
  const texts = [
    "การเดินทางของเจ้าของไม่ควรทำให้ใครต้องเกรงใจหรือแมวต้องเครียด",
    "อิ่มทั้งวันในหนึ่งร้อยห้าสิบบาท",
    "คาเฟ่คั่วกาแฟที่เปิดคอร์สสอนทำ",
    "ชาจากไร่เดียวที่เขียนวันเก็บไว้บนซอง ส่งถึงที่ทำงานของคุณทุกเช้าวันจันทร์",
    "สำหรับคนที่กำลังหัดเดินใหม่หลังผ่าตัด ก้าวพอดีคือคลินิกที่นักกายภาพคนเดิมดูแลคุณ",
  ];

  it("fits every text it does not report as cut", () => {
    for (const text of texts) {
      for (const id of BOXES) {
        const box = BOOK_PAGE_BOXES[id] as BookRoom;
        const set = bookSetIn(text, box);
        const last = set.size === Math.min(...box.steps);
        // At the smallest step a piece wider than the line is the browser's to break.
        if (!last) expectFits(set, box, `${text} ${id}`);
        expect(drawnLines(set, box.width) * set.size * set.leading <= box.height || set.cut).toBe(
          true,
        );
      }
    }
  });
});

describe("S6: a name too wide for the phone is not one run", () => {
  it.each(["ร้านก๋วยเตี๋ยวเรือคุณยายริมคลอง", "SIAM HARBOUR COFFEE CLUB"])("%s", (name) => {
    for (const id of BOXES) {
      const box = BOOK_PAGE_BOXES[id] as BookRoom;
      const set = bookSetIn(`เราคือ ${name} ครับ`, box, name);
      const room = box.phoneWidth ?? 288;
      for (const width of keptWidths(set)) {
        expect(width * must(set.phoneSize), id).toBeLessThanOrEqual(room);
      }
    }
  });

  it("stays one run in a small text, where the phone sets it at 16", () => {
    const name = "SIAM HARBOUR COFFEE CLUB";
    expect(bookNote(`เราคือ ${name}`, 610, [[18, 3]], name).runs.flat()).toContainEqual({
      text: name,
      keep: true,
    });
  });
});

describe("S2: the words of the personality as the page draws them", () => {
  const drawn = (row: BookText[]) =>
    row.reduce((sum, word) => sum + bookWidthOf(word.text, "heading") * word.size, 0) +
    0.5 * (row[0]?.size ?? 0) * (row.length - 1);

  it("counts half a size between two words and nothing after the last", () => {
    for (const text of [
      "ตรงเวลา, เรียบง่าย, พึ่งพาได้",
      "สงบ จริงใจ สดชื่น",
      "Straightforward, generous, loud",
      "Unhurried, attentive, plainspoken, warm",
    ]) {
      expect(drawn(must(bookWordRow(text))), text).toBeLessThanOrEqual(1178);
    }
  });

  it("drops the comma at the end of a word, and draws the words in pieces", () => {
    const row = must(bookWordRow("ตรงเวลา, เรียบง่าย, พึ่งพาได้"));
    expect(row.map((w) => w.text)).toEqual(["ตรงเวลา", "เรียบง่าย", "พึ่งพาได้"]);
    expect(row.every((w) => w.runs.flat().every((run) => run.keep))).toBe(true);
    expect(must(bookWordRow("Loud, quick, generous")).map((w) => w.text)).toEqual([
      "Loud",
      "quick",
      "generous",
    ]);
  });

  it("sets every recorded draft of a personality on one row", () => {
    const file = readFileSync(new URL("./brand-eval/recorded.json", import.meta.url), "utf8");
    const drafts: string[][] = [];
    const walk = (value: unknown): void => {
      if (typeof value === "string" && value.startsWith("{")) return walk(JSON.parse(value));
      if (typeof value !== "object" || value === null) return;
      const words = (value as { words?: unknown }).words;
      if (Array.isArray(words)) drafts.push(words as string[]);
      else Object.values(value).forEach(walk);
    };
    walk(JSON.parse(file));
    expect(drafts.length).toBeGreaterThanOrEqual(20);
    for (const words of drafts) {
      const row = bookWordRow(words.join(", "));
      expect(row, words.join()).not.toBeNull();
      expect(drawn(must(row))).toBeLessThanOrEqual(1178);
    }
  });

  it("sizes a phone word so the widest one fits 288 px, all at one size", () => {
    const row = must(bookWordRow("Straightforward, generous, loud"));
    const phone = new Set(row.map((w) => w.phoneSize));
    expect([...phone]).toEqual([34]);
    for (const word of row) {
      expect(bookWidthOf(word.text, "heading") * must(word.phoneSize)).toBeLessThanOrEqual(288);
    }
  });
});

describe("S7: the longest project name the form takes", () => {
  const thai = long("ร้านขนมไทยของครอบครัวเราที่ริมคลอง ", 120);
  const latin = long("The family sweet shop by the river ", 120);

  it.each(["cover", "coverDarkInk", "coverNoSymbol", "nameRun"] as const)("fits %s", (id) => {
    const box = BOOK_PAGE_BOXES[id];
    for (const name of [thai, latin]) {
      expectFits(bookSetIn(name, box, name), box, `${id} ${name.slice(0, 12)}`);
    }
  });
});

describe("the pieces a line may end between", () => {
  /** The width that holds `em` of text at 100 units, with the share a line may take. */
  const widthOf = (em: number) => (em * 100) / 0.985;
  const room = (width: number): BookRoom => ({
    steps: [100, 50],
    width,
    height: 100 * 1.42 * 9,
    phoneHeight: 900,
  });

  it("may end between two kept runs with no word boundary that opens", () => {
    const number = "1,000,000,000,000,";
    const text = `${number}ที่ร้านกาแฟคั่วบดทุกเช้า`;
    expect(
      bookRunsOf(text)[0]
        ?.slice(0, 2)
        .map((r) => r.keep),
    ).toEqual([true, true]);
    const set = bookSetIn(text, room(widthOf(bookWidthOf(number, "heading") + 0.1)));
    expect(set.size).toBe(100);
  });

  it("does not count the space after the last word of a line", () => {
    const set = bookSetIn("aaaa aaaa aaaa aaaa", {
      // Large English is counted a line shorter than Thai, which `widthOf` allows for.
      ...room(widthOf((bookWidthOf("aaaa aaaa", "heading") * 0.985) / 0.945 + 0.05)),
      height: 2.5 * 100 * 1.12,
    });
    expect(set.size).toBe(100);
  });
});

describe("S2: the size of a row of words", () => {
  const STEPS = [100, 92, 84, 76, 68, 60, 52, 44];

  it("is the largest step at which the row, as drawn, takes one line", () => {
    for (let a = 2; a <= 11; a += 1) {
      for (let b = 2; b <= 11; b += 1) {
        for (let c = 2; c <= 11; c += 1) {
          const typed = [a, b, c, 9].map((n) => "i".repeat(n * 2));
          const total = typed.reduce((sum, p) => sum + bookWidthOf(p, "heading"), 0);
          // A little short of the 1178 of the page, for a system that draws letters wider.
          const size = STEPS.find((step) => (total + 0.5 * 3) * step <= 1178 * 0.945);
          expect(bookWordRow(typed.join(", "))?.[0]?.size).toBe(size);
        }
      }
    }
  });
});

describe("the typed name of the page of don'ts", () => {
  const box = BOOK_PAGE_BOXES.typed;

  it("takes the first of 17, 15 and 13 px that fits the 84 px of its place", () => {
    const sizes = new Set<number>();
    for (let letters = 2; letters <= 12; letters += 1) {
      for (let count = 1; count <= 12; count += 1) {
        const name = Array.from({ length: count }, () => "n".repeat(letters)).join(" ");
        const size = bookSetIn(name, box, name).phoneSize as number;
        sizes.add(size);
        // A size over 13 is one at which the name takes 84 px at the most.
        if (size === 13) continue;
        const lines = bookLinesOf(name, (124 / size) * 0.985, "reading");
        expect(lines * 1.5 * size, name).toBeLessThanOrEqual(84);
      }
    }
    expect([...sizes].sort((a, b) => b - a)).toEqual([17, 15, 13]);
    expect(box).toMatchObject({ phoneSteps: [17, 15, 13], phoneHeight: 84, phoneWidth: 124 });
  });

  it("is measured in the reading face, 1.8 apart", () => {
    expect(box).toMatchObject({ face: "reading", lead: 1.8 });
    expect(bookSetIn("ชา", box, "ชา").leading).toBe(1.8);
  });
});

describe("the dark scene's idea", () => {
  it("goes down to 34, 30 and 27", () => {
    expect(BOOK_PAGE_BOXES.darkIdea.steps.slice(-4)).toEqual([38, 34, 30, 27]);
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
