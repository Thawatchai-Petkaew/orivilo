import {
  type BookPages,
  type BookSheet,
  type BookSheetId,
  bookWidthOf,
} from "@orivilo/intent-engine";
import { describe, expect, it } from "vitest";
import { messagesFor } from "../i18n/messages/index";
import { BARE, DRAFT, SKIPPED, TEA, type BookFixture } from "./brand-book-fixtures";
import { bookSaysOf } from "./brand-book-says";
import {
  askOf,
  footFitOf,
  footPartsOf,
  footRowOf,
  printTitle,
  sectionName,
  titleOf,
} from "./brand-book-text";

// ORV-361 task B2: the words of a page that are worked out from the record.

const th = messagesFor("th");
const en = messagesFor("en");
const page = ({ book }: BookFixture, id: BookSheetId): BookSheet => {
  const found = book.pages.find((p) => p.id === id);
  if (found === undefined) throw new Error(`no page ${id}`);
  return found;
};

describe("titles", () => {
  it("numbers the chapters and calls the pages after them the last page", () => {
    expect(sectionName(th, "brand")).toBe("01 แบรนด์");
    expect(sectionName(en, "colourType")).toBe("03 Colour and type");
    expect(sectionName(en, null)).toBe("Last page");
  });

  it("names an opener by its chapter and every other page by its own name", () => {
    expect(titleOf(en, page(TEA, "logoOpener"))).toBe("02 Logo");
    expect(titleOf(en, page(TEA, "grounds"))).toBe("On three grounds");
  });

  it("follows what the page shows: two grounds with no colour, one script alone", () => {
    const shown = (id: "grounds" | "thaiLatin", value: unknown) =>
      ({ pages: [{ id, value }] }) as unknown as BookPages;
    const grounds = { id: "grounds", section: "logo" } as const;
    const pairing = { id: "thaiLatin", section: "colourType" } as const;
    const two = shown("grounds", { grounds: [{}, {}] });
    expect(titleOf(en, grounds, two)).toBe("On two grounds");
    expect(titleOf(th, grounds, two)).toBe("โลโก้บนพื้นสองแบบ");
    expect(titleOf(en, pairing, shown("thaiLatin", { script: "latin" }))).toBe("Latin letters");
    expect(titleOf(en, pairing, shown("thaiLatin", { script: "thai" }))).toBe("Thai letters");
    const both = shown("thaiLatin", { script: "thai-latin" });
    expect(titleOf(en, pairing, both)).toBe("Thai and Latin");
    // A page that asks keeps its usual name.
    expect(titleOf(en, pairing, shown("thaiLatin", null))).toBe("Thai and Latin");
  });

  it("names no icon with a name alone, and no share card without a website (ORV-371)", () => {
    const shown = (id: "phones" | "picture", value: unknown) =>
      ({ pages: [{ id, value }] }) as unknown as BookPages;
    const phones = { id: "phones", section: "inUse" } as const;
    const picture = { id: "picture", section: "inUse" } as const;
    expect(titleOf(en, phones, shown("phones", { nameAlone: true }))).toBe("Phone");
    expect(titleOf(en, phones, shown("phones", { nameAlone: false }))).toBe("Phone and app icon");
    expect(titleOf(en, phones, shown("phones", null))).toBe("Phone and app icon");
    expect(titleOf(en, picture, shown("picture", { site: null }))).toBe("The brand's picture");
    expect(titleOf(en, picture, shown("picture", { site: "a.example" }))).toBe(
      "Picture and share card",
    );
    expect(titleOf(en, picture, shown("picture", null))).toBe("Picture and share card");
    expect(titleOf(th, { id: "inUseOpener", section: "inUse" })).toBe("04 ใช้งานจริง");
  });
});

describe("the row at the foot", () => {
  it("says who made a settled page and no more", () => {
    expect(footRowOf(th, "th", page(TEA, "idea"))).toEqual({
      who: "คุณเขียนเอง",
      marked: false,
      line: null,
      cut: null,
    });
  });

  it("names what a draft waits for", () => {
    const row = footRowOf(en, "en", page(DRAFT, "idea"));
    expect(row?.marked).toBe(true);
    expect(row?.line).toBe("Waits for your decision: Core idea");
  });

  it("says where a page not there yet, or skipped, is filled", () => {
    expect(footRowOf(en, "en", page(BARE, "idea"))).toEqual({
      who: "Not yet",
      marked: true,
      line: "Answer it at: Core idea",
      cut: null,
    });
    expect(footRowOf(en, "en", page(SKIPPED, "idea"))?.who).toBe("Skipped for now");
  });

  it("is nothing on the contents, the openers and the last page", () => {
    for (const id of ["contents", "brandOpener", "notTested"] as const) {
      expect(footRowOf(en, "en", page(TEA, id)), id).toBeNull();
    }
  });
});

describe("a row that does not fit its room", () => {
  const waits = {
    who: "Drafted by AI",
    marked: true,
    line: "Waits for your decision: Positioning",
    cut: "The rest of the text is on the board",
  };
  const kept = { who: false, line: false, cut: false };

  it("keeps everything in the whole width", () => {
    expect(footFitOf(waits, false, 900)).toEqual(kept);
  });

  it("drops who made it first, then the sentence about the rest, never what it waits for", () => {
    expect(footFitOf(waits, false, 560)).toEqual({ ...kept, who: true });
    expect(footFitOf(waits, false, 332)).toEqual({ who: true, line: false, cut: true });
  });

  it("measures the line left alone in bold, so the sentence after it has the room it has", () => {
    // Three parts and two gaps, each part as wide as it is in the regular weight.
    const parts = [...footPartsOf(waits.line), waits.cut];
    const room = parts.reduce((sum, t) => sum + bookWidthOf(t, "reading") * 16, 2 * 10 + 0.5);
    expect(footFitOf(waits, false, room)).toEqual({ who: true, line: false, cut: true });
  });

  it("lets Check again lose the sentence after it and not itself", () => {
    const check = { who: "Check again", marked: true, line: "What it rests on has changed" };
    expect(footFitOf({ ...check, cut: null }, true, 200)).toEqual({ ...kept, line: true });
  });

  it("has two lines in a column of page 23, broken after who made it or a colon", () => {
    expect(footPartsOf("Waits for your decision: Positioning")).toEqual([
      "Waits for your decision:",
      "Positioning",
    ]);
    expect(footPartsOf("Drafted by AI, chosen by you")).toEqual([
      "Drafted by AI,",
      "chosen by you",
    ]);
    const row = { ...waits, who: "Drafted by AI,", cut: null };
    expect(footFitOf(row, false, 189, 2)).toEqual({ ...kept, who: true });
  });

  it("drops a part that only just fits, since a browser may draw it wider and it never breaks", () => {
    const check = { who: "Check again", marked: true, line: "What it rests on has changed" };
    const width = bookWidthOf(check.line, "reading") * 16;
    expect(footFitOf({ ...check, cut: null }, true, width * 1.02, 2)).toEqual({
      ...kept,
      line: true,
    });
    expect(footFitOf({ ...check, cut: null }, true, width * 1.07, 2)).toEqual(kept);
  });

  it("leaves a settled row without who only where a sentence stands after it", () => {
    const settled = { who: "Written by you", marked: false, line: null, cut: waits.cut };
    expect(footFitOf(settled, false, 280)).toEqual({ ...kept, who: true });
    expect(footFitOf({ ...settled, cut: null }, false, 60)).toEqual(kept);
  });
});

describe("a page that asks", () => {
  it("asks its question, or names the page it waits for", () => {
    expect(askOf(en, BARE.book, page(BARE, "idea"))).toBe(en.business.book.ask.idea);
    expect(askOf(en, BARE.book, page(BARE, "grounds"))).toBe("This page waits for page 12");
  });
});

it("sizes our own sentences for both languages, so no browser chooses their lines", () => {
  const says = bookSaysOf(BARE.book);
  const asked = BARE.book.pages.filter((p) => p.value === null).map((p) => p.id);
  for (const locale of ["th", "en"] as const) {
    expect(Object.keys(says[locale])).toEqual(asked);
  }
  expect(says.th.idea?.text).toBe(th.business.book.ask.idea.replaceAll("\u200B", ""));
  expect(says.th.idea?.runs.flat().some((run) => run.line !== undefined)).toBe(true);
  expect(Object.keys(bookSaysOf(TEA.book).en)).toEqual(["logoIdea"]);
});

it("names the saved PDF after the brand", () => {
  expect(printTitle(en, "Night Desk")).toBe("Brand Book Night Desk");
});
