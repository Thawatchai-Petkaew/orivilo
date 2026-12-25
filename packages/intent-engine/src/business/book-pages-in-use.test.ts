import { describe, expect, it } from "vitest";
import { BOOK_THING_BOXES, bookWholeOf } from "./book-fit";
import {
  BOOK_PAGES,
  bookPagesOf,
  bookPictureLineOf,
  BOOK_TILES,
  type BookPages,
  type BookSheet,
  type BookSheetId,
  type BookSheetValue,
} from "./book-pages";
import { CLINIC, own, STALL_DRAFTS, TEA, TEA_NAME } from "./brand-book-fixtures";
import { at, entry } from "./guidebook-fixtures";
import { toBusinessView, type BusinessView, type SavedBusiness } from "./view";

// ORV-371 design sections 5 to 7 and 12: the record of the nine pages, test 3 of section 14.

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("the value is missing");
  return value;
}
const bookOf = (saved: SavedBusiness): BookPages => bookPagesOf(toBusinessView(saved));
const sheet = (book: BookPages, id: BookSheetId): BookSheet =>
  must(book.pages.find((p) => p.id === id));
const value = <I extends BookSheetValue["page"]>(book: BookPages, id: I) => {
  const found = must(sheet(book, id).value);
  return found as Extract<BookSheetValue, { page: I }>;
};

const NINE = [
  "inUseOpener",
  "glance",
  "phones",
  "poster",
  "panel",
  "picture",
  "cardSign",
  "papers",
  "badge",
] as const;
const AFTER_OPENER = NINE.slice(1);

/** The tea shop with these answers over its intake. */
const answering = (patch: Record<string, string>): SavedBusiness => ({
  ...TEA,
  intake: { ...TEA.intake, ...patch } as SavedBusiness["intake"],
});
const withSite = (website: string) => answering({ website });
const saying = (statement: string | null): SavedBusiness => ({
  ...TEA,
  foundation: (TEA.foundation ?? []).map((e) =>
    e.node !== "core-idea"
      ? e
      : entry({
          id: "bk-idea",
          node: "core-idea",
          kind: statement === null ? "skipped" : "written",
          payload: statement === null ? {} : { statement, remember: "x" },
          createdAt: at,
        }),
  ),
});
const nameAlone = (saved: SavedBusiness): SavedBusiness => {
  const next = structuredClone(saved);
  must(next.logo?.picked).frame.logoType = "wordmark";
  return next;
};
/** The tea shop's view with these nodes marked as drafts. */
const drafted = (saved: SavedBusiness, ...ids: string[]): BookPages => {
  const view = structuredClone(toBusinessView(saved)) as BusinessView;
  for (const node of view.foundation) {
    if (!ids.includes(node.id)) continue;
    const held = node as unknown as Record<string, unknown>;
    held.standing = { ...(held.standing as object), is: "draft" };
  }
  return bookPagesOf(view);
};

/** The nodes each page shows: every one of the four that waits is named by the page. */
const shown = (saved: SavedBusiness) => {
  const book = drafted(saved, "logo-mark", "color", "core-idea", "name");
  return Object.fromEntries(AFTER_OPENER.map((id) => [id, sheet(book, id).waitsFor]));
};
const LOGO_AND_COLOUR = ["logo-mark", "color"];
const WITH_IDEA = ["core-idea", "logo-mark", "color"];

describe("the nine pages of the brand in use", () => {
  it("stand in order before the last page, with their numbers and grounds", () => {
    expect(BOOK_PAGES.slice(-10, -1).map((p) => [p.proto, p.id, p.section, p.ground])).toEqual([
      [35, "inUseOpener", "inUse", "open"],
      [36, "glance", "inUse", "paper"],
      [41, "phones", "inUse", "violet"],
      [43, "poster", "inUse", "photo"],
      [44, "panel", "inUse", "photo"],
      [45, "picture", "inUse", "paper"],
      [46, "cardSign", "inUse", "violet"],
      [47, "papers", "inUse", "table"],
      [48, "badge", "inUse", "photo"],
    ]);
    expect(BOOK_PAGES).toHaveLength(34);
    expect(BOOK_PAGES.at(-1)?.id).toBe("notTested");
  });

  it("make the fourth column of the contents, the last page its ninth row", () => {
    const { contents } = bookOf(TEA);
    expect(contents).toHaveLength(4);
    expect(contents[3]).toMatchObject({ section: "inUse", numeral: "04", from: 25, bare: false });
    expect(contents[3]?.pages.map((p) => p.id)).toEqual([...AFTER_OPENER, "notTested"]);
  });

  it("all hold a value and print for a settled brand", () => {
    const book = bookOf(TEA);
    for (const id of NINE) {
      expect(sheet(book, id), id).toMatchObject({ mark: null, after: null });
      expect(book.print, id).toContain(id);
    }
    expect(sheet(book, "phones").logoArt).toMatchObject({ art: "logo" });
    expect(sheet(book, "inUseOpener").logoArt).toMatchObject({ art: "piece" });
    expect(value(book, "inUseOpener")).toMatchObject({ nameAlone: false });
    expect(sheet(book, "phones").corners).toEqual(Array(4).fill("signature"));
    expect(sheet(book, "cardSign").corners).toEqual(["signature", "deep", "signature", "deep"]);
    expect(sheet(book, "picture").corners).toEqual(Array(4).fill("canvas"));
    expect(sheet(book, "poster").corners).toEqual(Array(4).fill("deep"));
  });

  it("shows the logo and the colour, and the idea and the name where their words stand", () => {
    expect(shown(withSite("https://mokchao.example/"))).toEqual({
      glance: WITH_IDEA,
      phones: [...WITH_IDEA, "name"],
      poster: WITH_IDEA,
      panel: WITH_IDEA,
      picture: WITH_IDEA,
      cardSign: LOGO_AND_COLOUR,
      papers: LOGO_AND_COLOUR,
      badge: LOGO_AND_COLOUR,
    });
  });

  it("counts no idea and no name in type for a logo that is the name alone", () => {
    expect(shown(nameAlone(withSite("https://mokchao.example/")))).toMatchObject({
      phones: WITH_IDEA,
      papers: LOGO_AND_COLOUR,
    });
  });

  it("with no idea, puts the name on the share card and waits for no idea", () => {
    const saved = { ...saying(null), intake: withSite("https://mokchao.example/").intake };
    const book = bookOf(saved);
    expect(value(book, "poster").set.idea).toBeNull();
    expect(value(book, "phones").set).toMatchObject({ idea: null, ideaAlone: null });
    expect(value(book, "picture")).toMatchObject({ says: "name" });
    expect(value(book, "picture").set.title?.text).toBe(TEA_NAME);
    expect(shown(saved)).toMatchObject({
      glance: LOGO_AND_COLOUR,
      phones: [...LOGO_AND_COLOUR, "name"],
      poster: LOGO_AND_COLOUR,
      panel: LOGO_AND_COLOUR,
      picture: [...LOGO_AND_COLOUR, "name"],
    });
  });

  it("leaves an idea of 300 letters out, never cut, and waits for none", () => {
    const saved = saying("ความอบอุ่นที่ส่งต่อกันได้ทุกเช้า ".repeat(10).trim().slice(0, 300));
    const book = bookOf(saved);
    expect(value(book, "poster").set.idea).toBeNull();
    expect(value(book, "panel").set).toMatchObject({ idea: null, ideaAlone: null });
    expect(value(book, "phones").set).toMatchObject({ idea: null, ideaAlone: null });
    expect(value(book, "glance").set).toEqual({ poster: null, panel: null, panelAlone: null });
    expect(shown(saved)).toMatchObject({
      glance: LOGO_AND_COLOUR,
      poster: LOGO_AND_COLOUR,
      panel: LOGO_AND_COLOUR,
    });
  });

  it("sets the idea whole on each thing, for the sheet and the phone", () => {
    const book = bookOf(TEA);
    const idea = must(value(book, "poster").set.idea);
    expect(idea.set).toMatchObject({ text: "เช้าที่ไม่ต้องรีบ", cut: false, maxLines: null });
    expect(BOOK_THING_BOXES.posterIdea.steps).toContain(idea.set.size);
    expect(idea.onPhone).toBe(true);
    expect(value(book, "phones").set.name).toMatchObject({ text: TEA_NAME, size: 16, cut: false });
  });

  it("leaves a line out on a tile of page 36 that would show it under 14 units", () => {
    const tile = must(BOOK_TILES.find((t) => t.id === "poster"));
    // The first run of short words that takes the last step of the poster's box.
    const small = must(
      Array.from({ length: 80 }, (_, n) => "ชาใบ ".repeat(n + 1).trim()).find(
        (text) => bookWholeOf(text, BOOK_THING_BOXES.posterIdea, TEA_NAME)?.size === 20,
      ),
    );
    const set = must(bookWholeOf(small, BOOK_THING_BOXES.posterIdea, TEA_NAME));
    expect(set.size * tile.k).toBeLessThan(14);
    const book = bookOf(saying(small));
    expect(value(book, "poster").set.idea).not.toBeNull();
    expect(value(book, "glance").set.poster).toBeNull();
  });

  it("shows the site, and nothing for a platform alone", () => {
    const long = bookOf(withSite(`https://mokchao.example/${"long".repeat(12)}`));
    expect(value(long, "picture").site).toBe("mokchao.example");
    expect(value(long, "papers").site).toBe("mokchao.example");
    const platform = withSite("https://www.facebook.com/");
    const book = bookOf(platform);
    expect(value(book, "picture")).toMatchObject({ site: null, says: null, set: { title: null } });
    expect(value(book, "papers").site).toBeNull();
    // With no share card the page holds the picture alone, and waits for no word.
    expect(shown(platform)).toMatchObject({ picture: LOGO_AND_COLOUR });
  });

  it("names the gate first, then the logo and the colour, three at most", () => {
    const book = bookOf(STALL_DRAFTS);
    const poster = sheet(book, "poster");
    expect(poster.mark).toBe("draft");
    expect(poster.waitsFor[0]).toBe("positioning");
    expect(poster.opens).toBe(poster.waitsFor[0]);
    expect(poster.row).toMatchObject({ line: "waits" });
    expect(poster.row?.nodes.length).toBeLessThanOrEqual(3);
  });

  it("marks a page whose logo is out of date and opens the logo", () => {
    const view = structuredClone(toBusinessView(TEA)) as BusinessView;
    const logo = must(view.foundation.find((n) => n.id === "logo-mark"));
    logo.standing = { ...logo.standing, is: "changed" };
    const book = bookPagesOf(view);
    expect(sheet(book, "badge")).toMatchObject({ mark: "check", opens: "logo-mark" });
    expect(book.outOfDate).toContainEqual({ section: "inUse", opens: "logo-mark" });
  });
});

describe("with no logo or no colour", () => {
  const colourless = (saved: SavedBusiness): SavedBusiness => ({
    ...saved,
    foundation: (saved.foundation ?? []).filter((e) => e.node !== "color"),
  });

  it("asks for the colour first: the logo is drawn in it", () => {
    const book = bookOf(colourless(CLINIC));
    for (const id of AFTER_OPENER) {
      expect(sheet(book, id), id).toMatchObject({
        value: null,
        mark: "open",
        opens: "color",
        after: "colours",
        row: { line: "goOnAt", nodes: ["color"] },
      });
    }
  });

  it("asks for the logo with a colour and no logo, after page 12", () => {
    const book = bookOf(CLINIC);
    for (const id of AFTER_OPENER) {
      expect(sheet(book, id), id).toMatchObject({
        value: null,
        opens: "logo-mark",
        after: "primary",
      });
    }
    expect(sheet(book, "primary").n).toBe(12);
  });

  it("leaves the chapter out of print while nothing is there, its opener too", () => {
    const book = bookOf(CLINIC);
    for (const id of NINE) expect(book.print, id).not.toContain(id);
    expect(book.contents[3]).toMatchObject({ section: "inUse", bare: true });
    expect(book.print).toContain("notTested");
  });
});

describe("the colours of the things", () => {
  it("takes a dark window on the card under a dark ink", () => {
    const orange = {
      ...TEA,
      foundation: (TEA.foundation ?? []).map((e) => (e.node === "color" ? own("#FF6A00") : e)),
    };
    const windowOf = (saved: SavedBusiness) =>
      value(bookOf(saved), "cardSign").pictures.find((p) => p.id === "card")?.window;
    expect(windowOf(TEA)).toEqual([80, 0, 640, 800]);
    expect(windowOf(orange)).toEqual([110.5, 0, 527.8, 659.8]);
  });

  it("gives each page its pictures with their windows", () => {
    const book = bookOf(TEA);
    const ids = (id: (typeof NINE)[number]) => {
      const held = sheet(book, id).value;
      return held !== null && "pictures" in held ? held.pictures.map((p) => p.id) : [];
    };
    expect(Object.fromEntries(AFTER_OPENER.map((id) => [id, ids(id)]))).toEqual({
      glance: ["panel", "poster", "phones", "card", "badge", "sign"],
      phones: ["phones"],
      poster: ["poster"],
      panel: ["panel"],
      picture: [],
      cardSign: ["card", "sign"],
      papers: ["papers"],
      badge: ["badge"],
    });
    expect(value(book, "phones").pictures[0]).toMatchObject({
      window: [0, 26.67, 1280, 800],
      phone: [
        [240, 106, 374, 634],
        [667, 106, 374, 634],
      ],
    });
  });

  it("lays six windows and the field on page 36", () => {
    expect(BOOK_TILES.map((t) => [t.id, t.box, t.window, t.phoneWindow])).toEqual([
      ["panel", [51, 102, 481, 262], [115, 118, 1050, 571.9], [240, 202, 800, 435.8]],
      ["poster", [548, 102, 283, 540], [422, 14, 436, 831.9], [422, 14, 436, 831.9]],
      ["symbol", [847, 102, 382, 262], null, null],
      ["phones", [51, 380, 183, 262], [208, 121, 438, 627.1], [208, 121, 438, 627.1]],
      ["card", [250, 380, 282, 262], [108, 98, 594, 551.9], [108, 98, 594, 551.9]],
      ["badge", [847, 380, 183, 262], [393, 78, 494, 707.3], [393, 78, 494, 707.3]],
      ["sign", [1046, 380, 183, 262], [152, 62, 468, 670], [152, 62, 468, 670]],
    ]);
  });

  it("lines a paper that is alike the ground or a paper under it", () => {
    const papers = value(bookOf(TEA), "papers").papers;
    expect(papers.map((p) => [p.id, p.box, p.line])).toEqual([
      ["envelope", [90, 129, 461, 230], false],
      ["letter", [384, 206, 307, 422], false],
      ["front", [768, 142, 243, 146], false],
      ["bill", [768, 346, 218, 294], false],
      // White on the white of the bill.
      ["back", [909, 244, 243, 146], true],
    ]);
    const whole = value(bookOf(TEA), "papers").wholePapers;
    expect(whole.every((p) => p.hex === "#FFFFFF")).toBe(true);
    expect(whole.map((p) => p.line)).toEqual([false, true, false, false, true]);
  });
});

describe("book-line-1, the line on a picture", () => {
  const short = "ชาที่บอกวันเก็บ";
  const long = "ก".repeat(31);

  it("is the first key message of at most 30 letters", () => {
    expect(bookPictureLineOf([long, short, "x"], "idea")).toBe(short);
    // The first of 30 wins over a shorter one after it.
    expect(bookPictureLineOf(["ก".repeat(30), "x"], "idea")).toBe("ก".repeat(30));
  });

  it("is the shortest message where none is that short", () => {
    expect(bookPictureLineOf([`${long}กก`, long], "idea")).toBe(long);
  });

  it("is the core idea with no message", () => {
    expect(bookPictureLineOf([], "idea")).toBe("idea");
    expect(bookPictureLineOf([], null)).toBeNull();
  });
});
