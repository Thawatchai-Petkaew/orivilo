import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { BOOK_PAGE_BOXES, BOOK_PHONE_STEPS, bookWidthOf, type BookRoom } from "./book-fit";
import {
  BOOK_CUT,
  BOOK_FIRST_WORDS,
  BOOK_LAST_WORDS,
  BOOK_LINK_WORDS,
  BOOK_SMALL_WORDS,
  BOOK_WHOLE_WORDS,
  bookLineStartsOf,
  bookPhrasesOf,
  bookStretchesOf,
  type BookPhrase,
} from "./thai-phrases";

// ORV-361 design section 6, `phrase-first-2`: the mock's rule as code, ported.

type Mock = {
  ROWS: string[];
  show(text: string, name?: string): string;
  phrasesOf(text: string, name?: string): Array<Array<{ text: string; before: number }>>;
  linesOf(phrases: unknown, room: number, widthOf: (text: string) => number): string[];
};
const mock = () =>
  vi.importActual(
    "../../../../docs/specs/ORV-361/mock/phrase-first-2.mjs",
  ) as unknown as Promise<Mock>;
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

const spansOf = (text: string, name = ""): Array<[number, number]> => {
  const spans: Array<[number, number]> = [];
  for (let at = name ? text.indexOf(name) : -1; at >= 0; at = text.indexOf(name, at + 1)) {
    spans.push([at, at + name.length]);
  }
  return spans;
};
const firstOf = (text: string) => bookPhrasesOf(text)[0]?.pieces ?? [];
const MARKS = { [BOOK_CUT.stretch]: " / ", [BOOK_CUT.lean]: " ~ ", [BOOK_CUT.piece]: "|" };
const show = (text: string, name?: string) =>
  bookPhrasesOf(text, spansOf(text, name))
    .map(({ pieces }) =>
      pieces.map((p, i) => (i === 0 ? "" : MARKS[p.before as 0]) + p.text).join(""),
    )
    .join(" + ");
const widthOf = (text: string) => bookWidthOf(text, "heading");
const linesOf = (phrases: readonly BookPhrase[], room: number) => {
  const starts = new Set(bookLineStartsOf(phrases, room, widthOf));
  const lines: string[] = [];
  let at = 0;
  for (const { space, pieces } of phrases) {
    pieces.forEach((piece, i) => {
      if (starts.has(at)) lines.push(piece.text);
      else lines[lines.length - 1] += (i === 0 && space !== "" ? " " : "") + piece.text;
      at += 1;
    });
  }
  return lines;
};

/** Every Thai text in the files of recorded answers, and the rows of the design. */
function recordedTexts(rows: readonly string[]): string[] {
  const found = new Set<string>(rows);
  const walk = (value: unknown): void => {
    if (typeof value === "string") {
      if (/^\s*[{[]/.test(value)) {
        try {
          return walk(JSON.parse(value));
        } catch {
          // A broken answer is read as the text it is.
        }
      }
      if (/[\u0E00-\u0E7F]/.test(value)) found.add(value.trim());
    } else if (typeof value === "object" && value !== null) Object.values(value).forEach(walk);
  };
  for (const folder of ["eval", "brand-eval", "color-eval", "logo-eval"]) {
    for (const file of ["cases", "recorded"]) {
      try {
        walk(JSON.parse(read(`./${folder}/${file}.json`)));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
  }
  return [...found];
}

/** The words of the thai-keep-2 rows that no line may part (design section 16). */
const KEPT_WHOLE = ["อยากแขวน", "น้ำผึ้ง", "ของตัวเอง", "อุ่น ๆ"];

describe("the rows of the design", () => {
  it("cuts every row of the mock into the same phrases, stretches and pieces", async () => {
    const { ROWS, show: drawn } = await mock();
    expect(ROWS).toHaveLength(17);
    for (const row of ROWS) expect(show(row), row).toBe(drawn(row));
  });

  it.each([
    ["นมกล่องจากร้านสะดวกซื้อและรถเข็นหน้าตลาด", "นมกล่อง / จากร้านสะดวกซื้อ / และรถเข็น|หน้าตลาด"],
    ["ผู้ปกครองที่อยากให้ลูกใช้เวลาหน้าจอให้เกิดประโยชน์", null],
    ["ก่อนตัดสินใจเปลี่ยนอะไหล่ทุกครั้ง", null],
  ])("holds %s", async (text, pieces) => {
    const { show: drawn } = await mock();
    expect(show(text)).toBe(pieces ?? drawn(text));
  });

  it.each(KEPT_WHOLE)("never parts %s (thai-keep-2)", (word) => {
    for (const text of [word, `รับทำกรอบรูปให้คนที่${word}ไว้ที่บ้านตอนเช้า`]) {
      const pieces = bookPhrasesOf(text).flatMap((p) => p.pieces.map((piece) => piece.text));
      expect(
        pieces.some((piece) => piece.includes(word)),
        pieces.join("|"),
      ).toBe(true);
    }
  });

  it("may end a line on อาบน้ำ (thai-keep-2)", () => {
    const pieces = bookPhrasesOf("พาหมาไปอาบน้ำตอนเช้าก่อนค่ำ")[0]?.pieces ?? [];
    const ends = pieces.slice(0, -1).map((_, i) =>
      pieces
        .slice(0, i + 1)
        .map((p) => p.text)
        .join(""),
    );
    expect(ends.some((end) => end.endsWith("อาบน้ำ"))).toBe(true);
  });

  it.each("บ้าน ร้าน ห้อง สวน ไร่ ครัว".split(" "))(
    "goes on after ที่ only where the word names no place: %s",
    (place) => {
      const stretches = (text: string) =>
        bookStretchesOf(firstOf(text)).map((s) => s.map((p) => p.text).join(""));
      // With a place, ก่อน opens a stretch of its own.
      expect(stretches(`ลูกค้าที่${place}ก่อนเจ็ดโมงเช้า`).at(-1)).toBe("ก่อนเจ็ดโมงเช้า");
      // A short word that names no place goes on through ว่า.
      expect(stretches("ลูกค้าที่รู้ว่าใครปลูก").at(-1)).toBe("ที่รู้ว่าใครปลูก");
    },
  );

  it("keeps the brand's name, a number with its unit and ๆ as one word", () => {
    const one = (text: string, name?: string) =>
      bookPhrasesOf(text, spansOf(text, name)).flatMap((p) => p.pieces.map((q) => q.text));
    expect(one("เราคือ ชา หมอก ของคุณ", "ชา หมอก")).toContain("ชา หมอก");
    expect(one("ชงเย็นได้ ใน 5 นาที โดยไม่ขม").some((p) => p.includes("ใน 5 นาที"))).toBe(true);
    expect(one("มีเวลาเงียบสิบนาทีก่อนเริ่มงาน").some((p) => p.includes("สิบนาที"))).toBe(true);
    expect(one("ห้านาทีเงียบ ๆ ที่บ้าน").some((p) => p.includes("เงียบ ๆ"))).toBe(true);
  });
});

describe("the closed lists", () => {
  const design = read("../../../../docs/specs/ORV-361/design.md");
  const code = read("../../../../docs/specs/ORV-361/mock/phrase-first-2.mjs");
  const row = (title: RegExp) => (design.match(title)?.[1] ?? "").trim().split(" ");
  const constant = (name: string) =>
    (code.match(new RegExp(`const ${name} = list\\(\\s*"([^"]+)"`))?.[1] ?? "").split(" ");

  it("are those of the design and of its code, in their order", () => {
    expect([...BOOK_LINK_WORDS]).toEqual(row(/\*\*Linking, 29:\*\* (.+?) \|/));
    expect([...BOOK_SMALL_WORDS]).toEqual(row(/\*\*Small, 38:\*\* (.+?) \|/));
    expect([...BOOK_LAST_WORDS]).toEqual(row(/\*\*Last words, 17:\*\* (.+?) \|/));
    expect([...BOOK_FIRST_WORDS]).toEqual(constant("HEADS"));
    const whole = code.match(/const WHOLE = \[([^\]]+)\]/)?.[1] ?? "";
    expect(BOOK_WHOLE_WORDS).toEqual(
      [...whole.matchAll(/"([^"]+)"/g)].flatMap((m) => String(m[1]).split(" ")),
    );
    expect([
      BOOK_LINK_WORDS.size,
      BOOK_SMALL_WORDS.size,
      BOOK_FIRST_WORDS.size,
      BOOK_LAST_WORDS.size,
      BOOK_WHOLE_WORDS.length,
    ]).toEqual([29, 38, 50, 17, 53]);
  });
});

/** The room in em of every step of every box, on the sheet and on the phone. */
const ROOMS = [
  ...new Set(
    Object.values(BOOK_PAGE_BOXES as Record<string, BookRoom>).flatMap((box) => [
      ...box.steps.map((size) => (box.width / size) * 0.985),
      ...(box.phoneSteps ?? BOOK_PHONE_STEPS).map(
        (size) => ((box.phoneWidth ?? 288) / size) * 0.985,
      ),
    ]),
  ),
];
const dictionary = new Intl.Segmenter("th", { granularity: "word" });
/** ของ is the word for things after one of these, and may end a line. */
const THINGS = /(?:ส่ง|ซื้อ|ขาย|ใช้|มี|กิน|เก็บ|ทำ|สร้าง|เห็น)ของ$/;

describe("every recorded Thai text at every step", () => {
  it("is cut and broken as the mock does it", async () => {
    const { ROWS, phrasesOf, linesOf: drawn } = await mock();
    const texts = recordedTexts(ROWS);
    expect(texts.length).toBeGreaterThan(200);
    for (const [i, text] of texts.entries()) {
      const ours = bookPhrasesOf(text);
      const theirs = phrasesOf(text);
      expect(
        ours.map((p) => p.pieces.map((q) => [q.text, q.before])),
        text,
      ).toEqual(theirs.map((p) => p.map((q) => [q.text, q.before])));
      for (const room of ROOMS.filter((_, at) => at % 12 === i % 12)) {
        expect(linesOf(ours, room), `${text} ${room}`).toEqual(drawn(theirs, room, widthOf));
      }
    }
  }, 30_000);

  it("loses no character, parts no word and ends no line on a word that holds the next", async () => {
    const { ROWS } = await mock();
    const bad: string[] = [];
    let ends = 0;
    for (const text of recordedTexts(ROWS)) {
      const phrases = bookPhrasesOf(text);
      const typed = phrases.map((p) => p.space + p.pieces.map((q) => q.text).join("")).join("");
      expect(typed).toBe(text);
      const breaks: Array<{ phrase: string; at: number }> = [];
      for (const { pieces } of phrases) {
        const phrase = pieces.map((q) => q.text).join("");
        let at = 0;
        for (const piece of pieces.slice(0, -1)) {
          at += piece.text.length;
          breaks.push({ phrase, at });
        }
      }
      for (const { phrase, at } of breaks) {
        ends += 1;
        const before = phrase.slice(0, at);
        const after = phrase.slice(at);
        // A dictionary boundary, or one the rule itself puts: before a loan word, inside "ที่มา".
        const bounds = new Set(
          [...dictionary.segment(phrase.replaceAll("ๆ", " "))].map((s) => s.index),
        );
        const put =
          /(?:จาก|ของ|ตาม|โดย|ก่อน|ต้อง|เพราะ)$/.test(before) ||
          /^(?:จาก|ของ|ตาม|โดย|ก่อน|ต้อง|เพราะ|มา)/.test(after) ||
          BOOK_WHOLE_WORDS.some((word) => before.endsWith(word) || after.startsWith(word));
        if (!bounds.has(at) && !put) bad.push(`parted: ${before} / ${after}`);
        if (after.startsWith("ๆ")) bad.push(`repeat sign first: ${before} / ${after}`);
        const last = [...dictionary.segment(before)].at(-1)?.segment ?? "";
        // A whole word of the list is one word, though its end is a small word: "ความรู้สึก".
        const whole = BOOK_WHOLE_WORDS.some((word) => before.endsWith(word));
        const holds = BOOK_LINK_WORDS.has(last) || BOOK_SMALL_WORDS.has(last);
        if (holds && !whole && !THINGS.test(before)) {
          bad.push(`holds the next: ${before} / ${after}`);
        }
      }
    }
    expect(ends).toBeGreaterThan(1000);
    expect(bad).toEqual([]);
  });

  it("breaks a line only between two pieces", () => {
    const phrases = bookPhrasesOf("ร้านซ่อมทั่วไปเปลี่ยนสายหรือซิปที่สีไม่เข้ากับของเดิม");
    const pieces = (phrases[0]?.pieces ?? []).map((p) => p.text);
    for (const room of ROOMS) {
      for (const line of linesOf(phrases, room)) {
        expect(pieces.some((_, i) => pieces.slice(i).join("").startsWith(line))).toBe(true);
      }
    }
  });
});
