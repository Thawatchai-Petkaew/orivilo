import type { BookPage, BookPageId } from "@orivilo/intent-engine";
import { describe, expect, it } from "vitest";
import { messagesFor } from "../i18n/messages/index";
import { BARE, CLINIC, LONG, SKIPPED, STALL, TEA, type BookFixture } from "./brand-book-fixtures";
import {
  actionsOf,
  askOf,
  chapterLabel,
  footOf,
  isCut,
  markWord,
  pageTitle,
  pointWords,
  printTitle,
} from "./brand-book-text";

// ORV-361 task B2: the words and the parts of a page that are worked out from the record.

const th = messagesFor("th");
const en = messagesFor("en");
const page = ({ book }: BookFixture, id: BookPageId): BookPage => {
  const found = book.pages.find((p) => p.id === id);
  if (found === undefined) throw new Error(`no page ${id}`);
  return found;
};

describe("titles", () => {
  it("numbers the chapters and drops the break marks from a title", () => {
    expect(chapterLabel(th, "brand")).toBe("01 แบรนด์");
    expect(chapterLabel(en, "type")).toBe("04 Type");
    expect(pageTitle(th, "grounds")).toBe("บนพื้นสามแบบ");
    expect(pageTitle(en, "cover")).toBe("Cover");
  });

  it("gives each mark its word, the skipped one the board's", () => {
    expect(
      [null, "draft", "check", "open", "skipped"].map((mark) =>
        markWord(en, mark as BookPage["mark"]),
      ),
    ).toEqual([null, "Draft", "Check again", "Not yet", "Skipped for now"]);
  });
});

describe("the lines at the foot of the column", () => {
  it("say who made a settled page and nothing else", () => {
    expect(footOf(th, "th", page(TEA, "idea"))).toEqual({
      by: "คุณเขียนเอง",
      stale: null,
      waits: null,
    });
  });

  it("name what a draft waits for", () => {
    const found = footOf(en, "en", page(STALL, "idea"));
    expect(found.by).toBe("Drafted by AI");
    expect(found.waits).toBe("Waits for your decision: Positioning and Core idea");
  });

  it("add the out-of-date line to a page to check again", () => {
    expect(footOf(en, "en", page(STALL, "logo")).stale).toBe(en.business.book.stale);
  });

  it("are empty on a page not yet there, skipped, or on page 12", () => {
    for (const [fixture, id] of [
      [BARE, "idea"],
      [SKIPPED, "idea"],
      [TEA, "sources"],
    ] as const) {
      expect(footOf(en, "en", page(fixture, id)), id).toEqual({
        by: null,
        stale: null,
        waits: null,
      });
    }
  });
});

describe("a page with no value", () => {
  it("asks its question, or names the page it waits for", () => {
    const asks = BARE.book.pages.map((p) => [p.id, askOf(en, p)]);
    expect(Object.fromEntries(asks.filter(([, ask]) => ask !== null))).toEqual({
      idea: { text: en.business.book.ask.idea, at: "Answer it at: Core idea" },
      positioning: {
        text: en.business.book.ask.positioning,
        at: "Answer it at: Positioning",
      },
      personality: {
        text: en.business.book.ask.personality,
        at: "Answer it at: Brand personality",
      },
      logo: { text: en.business.book.ask.logo, at: "Go on at: Logo mark" },
      grounds: { text: "This page waits for page 2.1", at: null },
      palette: { text: en.business.book.ask.colour, at: "Answer it at: Colour" },
      pairs: { text: "This page waits for page 3.1", at: null },
      ...(page(BARE, "faces").value === null
        ? {
            faces: { text: en.business.book.ask.type, at: "Answer it at: Typography" },
            atWork: { text: "This page waits for page 4.1", at: null },
          }
        : {}),
    });
  });

  it("asks nothing where the value is there", () => {
    expect(TEA.book.pages.map((p) => askOf(en, p)).filter(Boolean)).toEqual([]);
  });

  it("offers no picture to download without a logo", () => {
    expect(actionsOf(page(CLINIC, "logo"), CLINIC.logo)).toEqual({
      open: "logo-mark",
      picture: false,
    });
  });
});

describe("the buttons of a page", () => {
  it("are the picture on 2.1 alone for the settled brand", () => {
    const found = TEA.book.pages
      .map((p) => [p.id, actionsOf(p, TEA.logo)] as const)
      .filter(([, a]) => a.open !== null || a.picture);
    expect(found).toEqual([["logo", { open: null, picture: true }]]);
  });
});

describe("cut text", () => {
  it("is told on the pages that cut, and only those", () => {
    expect(TEA.book.pages.filter(isCut)).toEqual([]);
    expect(LONG.book.pages.filter(isCut).map((p) => p.id)).toEqual(
      expect.arrayContaining(["idea", "business"]),
    );
  });
});

describe("words of the values", () => {
  it("read a scale's point from its two ends (axis-words-1)", () => {
    expect(
      ([1, 2, 3, 4, 5] as const).map((point) =>
        pointWords(th, { axis: "expressive", point, bold: null }),
      ),
    ).toEqual([
      "เรียบนิ่ง",
      "ค่อนไปทาง เรียบนิ่ง",
      "อยู่กลางระหว่าง เรียบนิ่ง กับ โดดเด่น",
      "ค่อนไปทาง โดดเด่น",
      "โดดเด่น",
    ]);
  });

  it("title the printed file with the brand", () => {
    expect(printTitle(th, "ชาหมอกเช้า")).toBe("Brand Book ชาหมอกเช้า");
  });
});
