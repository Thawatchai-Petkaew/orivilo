import type { BookSheet, BookSheetId } from "@orivilo/intent-engine";
import { describe, expect, it } from "vitest";
import { messagesFor } from "../i18n/messages/index";
import { BARE, DRAFT, SKIPPED, TEA, type BookFixture } from "./brand-book-fixtures";
import { askOf, footRowOf, printTitle, sectionName, titleOf } from "./brand-book-text";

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
});

describe("the row at the foot", () => {
  it("says who made a settled page and no more", () => {
    expect(footRowOf(th, "th", page(TEA, "idea"))).toEqual({
      who: "คุณเขียนเอง",
      marked: false,
      line: "",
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
    });
    expect(footRowOf(en, "en", page(SKIPPED, "idea"))?.who).toBe("Skipped for now");
  });

  it("is nothing on the contents, the openers and the last page", () => {
    for (const id of ["contents", "brandOpener", "notTested"] as const) {
      expect(footRowOf(en, "en", page(TEA, id)), id).toBeNull();
    }
  });
});

describe("a page that asks", () => {
  it("asks its question, or names the page it waits for", () => {
    expect(askOf(en, BARE.book, page(BARE, "idea"))).toBe(en.business.book.ask.idea);
    expect(askOf(en, BARE.book, page(BARE, "grounds"))).toBe("This page waits for page 12");
  });
});

it("names the saved PDF after the brand", () => {
  expect(printTitle(en, "Night Desk")).toBe("Brand Book Night Desk");
});
