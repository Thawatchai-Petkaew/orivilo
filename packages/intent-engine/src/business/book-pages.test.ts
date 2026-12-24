import { describe, expect, it } from "vitest";
import {
  BOOK_PAGES,
  bookPagesOf,
  type BookPages,
  type BookSheet,
  type BookSheetId,
  type BookSheetValue,
} from "./book-pages";
import {
  CLINIC,
  own,
  savedOf,
  stallBrandDraft,
  STALL_DRAFTS,
  STALL_INTAKE,
  STALL_NAME,
  stallPositioningDraft,
  STALL_STATEMENT,
  TEA,
  TEA_INTAKE,
  TEA_NAME,
  TEA_STATEMENT,
  withRound,
} from "./brand-book-fixtures";
import { at, entry, SKIPPED_STEPS, STALE } from "./guidebook-fixtures";
import { toBusinessView, type BusinessView, type SavedBusiness } from "./view";

// ORV-361 spec v2: the list of pages, and rows 1, 2, 5 to 8, 11, 12 and 15 to 18 as data.

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("the value is missing");
  return value;
}

const bookOf = (saved: SavedBusiness): BookPages => bookPagesOf(toBusinessView(saved));
const sheet = (book: BookPages, id: BookSheetId): BookSheet =>
  must(book.pages.find((p) => p.id === id));
const value = <I extends BookSheetValue["page"]>(book: BookPages, id: I) => {
  const found = sheet(book, id).value;
  if (found === null) throw new Error(`no value on ${id}`);
  return found as Extract<BookSheetValue, { page: I }>;
};
const empty = (book: BookPages) => book.pages.filter((p) => p.value === null).map((p) => p.id);

/** The settled view with one node changed. */
function changed(node: string, change: (held: Record<string, unknown>) => void): BookPages {
  const view = structuredClone(toBusinessView(TEA)) as BusinessView;
  const held =
    node === "positioning" ? view.positioning : view.foundation.find((n) => n.id === node);
  change(held as unknown as Record<string, unknown>);
  return bookPagesOf(view);
}
const standing = (patch: Record<string, unknown>) => (held: Record<string, unknown>) => {
  held.standing = { ...(held.standing as object), ...patch };
};

/** No name, colour or logo of the person's and nothing drafted: only the form. */
const BARE = savedOf({ name: TEA_NAME, intake: TEA_INTAKE });

describe("the list of pages", () => {
  it("holds the 25 pages of this card, each with its number in the prototype and its ground", () => {
    expect(BOOK_PAGES.map((p) => [p.proto, p.id, p.section, p.ground])).toEqual([
      [1, "cover", null, "cover"],
      [2, "contents", null, "panels"],
      [3, "brandOpener", "brand", "open"],
      [4, "idea", "brand", "open"],
      [5, "name", "brand", "panels"],
      [6, "market", "brand", "ink"],
      [7, "positioning", "brand", "open-1"],
      [8, "audience", "brand", "paper"],
      [11, "personality", "brand", "paper"],
      [14, "logoOpener", "logo", "open-1"],
      [15, "logoIdea", "logo", "ink"],
      [16, "primary", "logo", "paper"],
      [18, "grounds", "logo", "panels"],
      [22, "doNot", "logo", "panels"],
      [23, "history", "logo", "ink"],
      [26, "colourOpener", "colourType", "open-2"],
      [27, "colours", "colourType", "paper"],
      [28, "why", "colourType", "board"],
      [29, "reads", "colourType", "panels"],
      [30, "onDark", "colourType", "ink"],
      [31, "colourRules", "colourType", "panels"],
      [32, "typefaces", "colourType", "panels"],
      [33, "typeSizes", "colourType", "paper"],
      [34, "thaiLatin", "colourType", "ink"],
      [51, "notTested", null, "paper"],
    ]);
  });

  it("gives each page the place in the list as its number", () => {
    const book = bookOf(TEA);
    expect(book.pages.map((p) => p.id)).toEqual(BOOK_PAGES.map((p) => p.id));
    expect(book.pages.map((p) => p.n)).toEqual(BOOK_PAGES.map((_, i) => i + 1));
  });

  it("is worked out the same twice and changes nothing in the view", () => {
    const view = toBusinessView(TEA);
    const before = JSON.stringify(view);
    expect(bookPagesOf(view)).toEqual(bookPagesOf(view));
    expect(JSON.stringify(view)).toBe(before);
  });
});

describe("the settled brand", () => {
  const book = bookOf(TEA);

  it("holds every page, with no mark, so all of them print", () => {
    expect(empty(book)).toEqual([]);
    expect(book.pages.filter((p) => p.mark !== null)).toEqual([]);
    expect(book.print).toEqual(BOOK_PAGES.map((p) => p.id));
    expect(book.outOfDate).toEqual([]);
  });

  it("says who made each page, and nobody for a page with no value of the board", () => {
    expect(Object.fromEntries(book.pages.map((p) => [p.id, p.by]))).toMatchObject({
      cover: "own",
      contents: null,
      brandOpener: "picked",
      idea: "own",
      market: "own",
      audience: "own",
      logoIdea: "picked",
      colourOpener: null,
      colours: "choice",
      typefaces: "rules",
      notTested: "choice",
    });
  });

  it("lists the contents by chapter with the numbers of the pages", () => {
    expect(book.contents.map((c) => [c.section, c.opener, c.pages.map((p) => p.n)])).toEqual([
      ["brand", 3, [4, 5, 6, 7, 8, 9]],
      ["logo", 10, [11, 12, 13, 14, 15]],
      ["colourType", 16, [17, 18, 19, 20, 21, 22, 23, 24]],
    ]);
    expect(book.closing).toEqual([{ id: "notTested", n: 25 }]);
  });

  it("row 1: the signature, the text on it and the background, light and dark", () => {
    const { palette } = value(book, "colours");
    expect(palette.signature.light).toBe("#5A7D61");
    expect(palette.signature.dark).toMatch(/^#[0-9A-F]{6}$/);
    expect(palette.onSignature?.light).toMatch(/^#[0-9A-F]{6}$/);
    expect(palette.background?.light).toMatch(/^#[0-9A-F]{6}$/);
    expect(palette.background?.dark).toMatch(/^#[0-9A-F]{6}$/);
    expect(book.theme.signature).toBe("#5A7D61");
    expect(book.theme.signatureDark).toBe(palette.signature.dark);
  });

  it("row 2: each typeface with its family and sample", () => {
    expect(value(book, "typefaces").rows.map((r) => [r.face, r.sample])).toEqual([
      ["anuphan", "thai"],
      ["sarabun", "thai"],
      ["inter", "latin"],
    ]);
  });

  it("row 5: the person's own words", () => {
    expect(value(book, "audience")).toEqual({
      page: "audience",
      customers: TEA_INTAKE.customers,
      problem: TEA_INTAKE.problem,
      value: TEA_INTAKE.value,
    });
    expect(value(book, "market")).toMatchObject({
      alternatives: TEA_INTAKE.competitors,
      industry: TEA_INTAKE.industry,
      lineup: [],
    });
    expect(value(book, "positioning").statement).toBe(TEA_STATEMENT);
    expect(value(book, "idea")).toMatchObject({
      idea: "เช้าที่ไม่ต้องรีบ",
      remember: "ชาที่บอกวันเก็บ",
      offer: TEA_INTAKE.idea,
    });
  });

  it("measures the pairs of the colour from the board's own values", () => {
    const { pairs } = value(book, "reads");
    expect(pairs.map((p) => p.id)).toEqual([
      "onSignature",
      "textOnBackground",
      "signatureOnBackground",
      "onSignatureDark",
      "textOnBackgroundDark",
      "signatureOnBackgroundDark",
    ]);
    expect(pairs[0]).toMatchObject({ bg: "#5A7D61", ratio: 4.62, verdict: "all" });
    expect(value(book, "notTested")).toMatchObject({ ratios: pairs, hasLogo: true });
  });

  it("shows the logo's idea only for a picture whose brief is kept", () => {
    const made = (promptVersion: string) => {
      const saved = structuredClone(TEA);
      must(saved.logo?.picked).promptVersion = promptVersion;
      return value(bookOf(saved), "logoIdea").idea;
    };
    expect(made("logo-image-2")).toBe("abstract-shape");
    expect(made("logo-image-1")).toBeNull();
  });

  it("row 7: rule ids and model ids stand once, in the sources, with their pages", () => {
    const rules = must(book.sources.find((g) => g.by === "rules"));
    expect(rules.ids).toEqual(["architecture-derive-1", "logo-type-1", "typography-node-1"]);
    expect(rules.parts).toContainEqual({ node: "typography", page: 22 });
    expect(JSON.stringify(book.pages.map((p) => p.value))).not.toContain("typography-node-1");
  });
});

describe("a logo that is the name alone", () => {
  it("puts the name where the symbol stands, and no symbol", () => {
    const saved = structuredClone(TEA);
    must(saved.logo?.picked).frame.logoType = "wordmark";
    const book = bookOf(saved);
    expect(value(book, "brandOpener")).toMatchObject({ symbol: null, nameAlone: true });
    expect(value(book, "cover")).toMatchObject({ name: TEA_NAME, nameAlone: true });
    // The name is no picture of a draft, so the opener rests on nothing.
    expect(sheet(book, "brandOpener")).toMatchObject({ by: null, mark: null });
  });

  it("with a symbol, shows it", () => {
    expect(value(bookOf(TEA), "logoOpener").symbol).toMatchObject({ picked: true });
  });
});

describe("rows 8 and 16: a page whose node is still empty", () => {
  it("stays in the list, names what fills it, and is left out of the print", () => {
    const book = bookOf(CLINIC);
    const logoPages = ["logoIdea", "primary", "grounds", "doNot", "history"] as const;
    // The clinic gave no competitors and no colours of theirs, so Market is empty too.
    expect(empty(book)).toEqual(["market", ...logoPages]);
    expect(sheet(book, "market")).toMatchObject({ mark: "open", opens: "competitive-frame" });
    for (const id of logoPages) {
      expect(sheet(book, id), id).toMatchObject({ opens: "logo-mark", value: null, by: null });
      expect(sheet(book, id).mark, id).toBe("open");
    }
    expect(sheet(book, "grounds").after).toBe("primary");
    expect(book.print).toHaveLength(BOOK_PAGES.length - logoPages.length - 1);
    expect(book.print.some((id) => (logoPages as readonly string[]).includes(id))).toBe(false);
  });

  it("row 17: the contents lists only the pages that are there, with their own numbers", () => {
    const logo = must(bookOf(CLINIC).contents.find((c) => c.section === "logo"));
    expect(logo).toEqual({ section: "logo", opener: 10, pages: [] });
    const colour = must(bookOf(CLINIC).contents.find((c) => c.section === "colourType"));
    expect(colour.pages[0]).toEqual({ id: "colours", n: 17 });
  });

  it("names the node that fills each page of a brand with only the form", () => {
    const book = bookOf(BARE);
    const opens = Object.fromEntries(
      book.pages.filter((p) => p.value === null).map((p) => [p.id, p.opens]),
    );
    expect(opens).toMatchObject({
      idea: "core-idea",
      positioning: "positioning",
      personality: "identity-frame",
      logoIdea: "logo-mark",
      colours: "color",
      why: "color",
      reads: "color",
      typefaces: expect.anything(),
    });
    for (const id of ["why", "reads", "onDark", "colourRules"] as const) {
      expect(sheet(book, id).after, id).toBe("colours");
    }
  });

  it("says skipped for a step the person skipped, and nothing waits", () => {
    const book = bookOf(SKIPPED_STEPS);
    expect(sheet(book, "positioning")).toMatchObject({
      value: null,
      mark: "skipped",
      opens: "positioning",
      waitsFor: [],
    });
  });

  it("a colour with no personality draws no grey or background and names that step", () => {
    const book = bookOf(
      savedOf({
        name: TEA_NAME,
        intake: TEA_INTAKE,
        statement: TEA_STATEMENT,
        entries: [own("#5A7D61")],
      }),
    );
    expect(value(book, "colours").palette).toMatchObject({ greys: null, background: null });
    expect(sheet(book, "colours").opens).toBe("identity-frame");
    expect(value(book, "reads").pairs.map((p) => p.id)).toEqual(["onSignature", "onSignatureDark"]);
  });

  it("the audience page with no answer is empty and opens Audience", () => {
    const { customers, problem, value: only, ...rest } = TEA_INTAKE;
    void customers;
    void problem;
    void only;
    const book = bookOf(savedOf({ name: TEA_NAME, intake: rest }));
    expect(sheet(book, "audience")).toMatchObject({
      value: null,
      mark: "open",
      opens: "audience",
    });
  });

  it("a part with no answer is null, and the page opens its node", () => {
    const book = bookOf(CLINIC);
    expect(value(book, "positioning").alternatives).toBeNull();
    expect(value(book, "audience").problem).toBeNull();
    expect(sheet(book, "audience")).toMatchObject({ mark: null, opens: "audience" });
  });
});

describe("row 11: a page resting on a draft or on a gate not agreed", () => {
  const book = bookOf(STALL_DRAFTS);

  it("says draft and which step waits, gates first", () => {
    for (const id of ["cover", "idea", "name", "positioning", "personality", "primary"] as const) {
      expect(sheet(book, id).mark, id).toBe("draft");
      expect(sheet(book, id).waitsFor.length, id).toBeGreaterThan(0);
    }
    expect(sheet(book, "idea").waitsFor[0]).toBe("positioning");
    // The stall's logo type is the name alone, so its opener shows no picture of a draft.
    expect(sheet(book, "brandOpener")).toMatchObject({ mark: null, by: null });
  });

  it("marks an opener that shows a symbol nobody picked", () => {
    const appIcon = entry({
      id: "bk-logo-type",
      node: "logo-type",
      kind: "answered",
      payload: { appIcon: true },
      createdAt: at,
    });
    const saved = withRound(
      savedOf({
        name: STALL_NAME,
        intake: STALL_INTAKE,
        positioningDraft: stallPositioningDraft,
        brandDraft: stallBrandDraft,
        entries: [appIcon],
      }),
      false,
    );
    expect(sheet(bookOf(saved), "brandOpener")).toMatchObject({ mark: "draft", by: "ai" });
  });

  it("never marks the person's own answers, the contents or the chapter of colour", () => {
    for (const id of ["contents", "audience", "colourOpener"] as const) {
      expect(sheet(book, id).mark, id).toBeNull();
    }
    expect(value(book, "idea").idea).toBe("Lunch you can hear");
    expect(value(book, "positioning").statement).toBe(STALL_STATEMENT);
  });
});

describe("row 12: a page resting on a node out of date", () => {
  it("marks the page, opens that node and names its chapter", () => {
    const book = changed("core-idea", standing({ is: "changed" }));
    expect(sheet(book, "idea")).toMatchObject({ mark: "check", opens: "core-idea" });
    expect(book.outOfDate).toEqual([
      { section: "brand", opens: "core-idea" },
      { section: "colourType", opens: "core-idea" },
    ]);
    expect(book.print).toContain("idea");
  });

  it("names each chapter once", () => {
    const view = toBusinessView(STALE);
    const sections = bookPagesOf(view).outOfDate.map((o) => o.section);
    expect(sections).toEqual([...new Set(sections)]);
    expect(sections).toContain("brand");
  });
});
