import { describe, expect, it, vi } from "vitest";
import {
  bookCloseOf,
  BOOK_BRIEF_IDEAS,
  BOOK_PAGES,
  bookPagesOf,
  type BookPages,
  type BookSheet,
  type BookSheetId,
  type BookSheetValue,
} from "./book-pages";
import { BOOK_PAGE_BOXES, bookSetIn, bookSetLinesOf, bookWidthOf } from "./book-fit";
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
import { bookContrast, bookMixOf, bookThemeOf } from "./book-paint";
import { at, AXES, entry, SKIPPED_STEPS, STALE } from "./guidebook-fixtures";
import { LOGO_PROMPT_VERSION } from "./logo-image";
import { logoIdeasOf } from "./logo-prompt";
import { storedIntakeSchema } from "./intake";
import { BUSINESS_READ_MODEL, modelReading, readBusiness } from "./read";
import {
  FIXTURE_ANSWER,
  FIXTURE_INTAKE,
  FIXTURE_INTAKE_ID,
  FIXTURE_SAVED_AT,
} from "./read-fixtures";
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
  it("holds the 31 pages with code of their own, each with its number in the prototype and its ground", () => {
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
      [37, "mainPicture", "inUse", "photo"],
      [39, "customerMessages", "inUse", "ink"],
      [40, "sampleSite", "inUse", "violet"],
      [42, "socialPosts", "inUse", "paper"],
      [49, "icons", "inUse", "ink"],
      [50, "onePage", "inUse", "panels"],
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
      brandOpener: null,
      idea: "own",
      market: "own",
      audience: "own",
      logoIdea: "picked",
      colourOpener: null,
      colours: "choice",
      typefaces: "rules",
      notTested: null,
    });
  });

  it("lists the contents by chapter with the numbers of the pages", () => {
    expect(
      book.contents.map((c) => [c.section, c.from, c.numeral, c.pages.map((p) => p.n)]),
    ).toEqual([
      ["brand", 3, "01", [4, 5, 6, 7, 8, 9]],
      ["logo", 10, "02", [11, 12, 13, 14, 15]],
      ["colourType", 16, "03", [17, 18, 19, 20, 21, 22, 23, 24]],
      // The page that closes the book is the last row of its last chapter.
      ["inUse", 25, "04", [25, 26, 27, 28, 29, 30, 31]],
    ]);
    expect(book.contents.flatMap((c) => c.pages).filter((p) => p.asks)).toEqual([]);
    expect(book.waiting).toBe(0);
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
    expect(value(book, "audience")).toMatchObject({
      customers: TEA_INTAKE.customers,
      problem: TEA_INTAKE.problem,
    });
    expect(value(book, "market")).toMatchObject({
      alternatives: TEA_INTAKE.competitors,
      industry: TEA_INTAKE.industry,
      lineup: [],
    });
    expect(value(book, "positioning")).toMatchObject({
      statement: TEA_STATEMENT,
      value: TEA_INTAKE.value,
    });
    expect(Object.keys(value(book, "positioning")).sort()).toEqual([
      "page",
      "set",
      "statement",
      "value",
    ]);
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
    expect(value(book, "notTested")).toMatchObject({
      ratios: pairs.map(({ id, fg, bg, ratio, verdict }) => ({ id, fg, bg, ratio, verdict })),
      hasLogo: true,
    });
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
    // An opener is dressed in the logo, so it rests on nothing.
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
    // Every page of the logo asks, so its opener is left out of the print too.
    expect(book.print).not.toContain("logoOpener");
    expect(sheet(book, "market")).toMatchObject({ mark: "open", opens: "competitive-frame" });
    for (const id of logoPages) {
      expect(sheet(book, id), id).toMatchObject({ opens: "logo-mark", value: null, by: null });
      expect(sheet(book, id).mark, id).toBe("open");
    }
    expect(sheet(book, "grounds").after).toBe("primary");
    expect(book.print).toHaveLength(BOOK_PAGES.length - logoPages.length - 2);
    expect(book.print.some((id) => (logoPages as readonly string[]).includes(id))).toBe(false);
  });

  it("row 17: the contents lists every page, flags one that asks and keeps the numbers", () => {
    const logo = must(bookOf(CLINIC).contents.find((c) => c.section === "logo"));
    expect(logo).toMatchObject({ section: "logo", from: 10, bare: true });
    expect(logo.pages.map((p) => [p.n, p.asks])).toEqual(
      [11, 12, 13, 14, 15].map((n) => [n, true]),
    );
    const colour = must(bookOf(CLINIC).contents.find((c) => c.section === "colourType"));
    expect(colour.pages[0]).toEqual({ id: "colours", n: 17, asks: false });
    expect(colour.bare).toBe(false);
  });

  it("an empty project prints the contents and the last page, still numbered 2 and 31", () => {
    const book = bookOf(savedOf({ name: "", intake: TEA_INTAKE }));
    const view = structuredClone(toBusinessView(BARE)) as BusinessView;
    expect(sheet(book, "contents").n).toBe(2);
    expect(sheet(book, "notTested").n).toBe(31);
    for (const node of view.foundation) {
      const held = node as unknown as Record<string, unknown>;
      if (held.id === "name") Object.assign(held, { name: null, drafted: null });
    }
    expect(bookPagesOf(view).print).not.toContain("cover");
    expect(bookPagesOf(view).print).toEqual(expect.arrayContaining(["contents", "notTested"]));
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
  });

  it("marks no opener and not the last page, whatever they are dressed in", () => {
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
    const made = bookOf(saved);
    for (const id of ["brandOpener", "logoOpener", "colourOpener", "notTested"] as const) {
      expect(sheet(made, id), id).toMatchObject({ mark: null, by: null, row: null });
    }
    expect(value(made, "colourOpener").symbol).toMatchObject({ picked: false });
  });

  it("never marks the person's own answers, the contents or the openers", () => {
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
      { section: "inUse", opens: "core-idea" },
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

// design section 11: what the record holds for the pages.
describe("the row at the foot", () => {
  const rowOf = (saved: SavedBusiness, id: BookSheetId) => sheet(bookOf(saved), id).row;

  it("names who made a settled page, and nothing on one that rests on nothing", () => {
    expect(rowOf(TEA, "idea")).toEqual({ who: "own", line: null, nodes: [], cut: false });
    expect(rowOf(TEA, "audience")).toMatchObject({ who: "own", line: null });
    for (const id of ["contents", "brandOpener", "colourOpener", "notTested"] as const) {
      expect(rowOf(TEA, id), id).toBeNull();
    }
  });

  it("says where to answer, or where to go on for the logo, a page drawn from another and a skip", () => {
    expect(rowOf(BARE, "idea")).toMatchObject({
      who: "notYet",
      line: "answerAt",
      nodes: ["core-idea"],
    });
    expect(rowOf(BARE, "logoIdea")).toMatchObject({ line: "goOnAt", nodes: ["logo-mark"] });
    expect(rowOf(BARE, "why")).toMatchObject({ line: "goOnAt", nodes: ["color"] });
    expect(rowOf(SKIPPED_STEPS, "positioning")).toMatchObject({
      who: "skipped",
      line: "goOnAt",
      nodes: ["positioning"],
    });
  });

  it("names the waits, the first alone on a page of several fields, and never the logo's kind", () => {
    const book = bookOf(STALL_DRAFTS);
    for (const id of ["name", "doNot", "typefaces"] as const) {
      const found = sheet(book, id);
      if (found.row?.line !== "waits") continue;
      expect(found.row.nodes, id).toEqual([found.waitsFor[0]]);
    }
    expect(must(sheet(book, "name").row).nodes).toHaveLength(1);
    const idea = sheet(book, "idea");
    expect(idea.row).toMatchObject({ line: "waits", nodes: idea.waitsFor.slice(0, 3) });
    expect(idea.opens).toBe(idea.waitsFor[0]);
    for (const page of book.pages) {
      if (page.row?.line === "waits" && page.row.nodes.length > 1) {
        expect(page.row.nodes, page.id).not.toContain("logo-type");
        expect(page.row.nodes.length).toBeLessThanOrEqual(3);
      }
    }
  });

  it("names the logo's kind only when it is all that waits", () => {
    const waits = (...ids: string[]) => {
      const view = structuredClone(toBusinessView(TEA)) as BusinessView;
      for (const node of view.foundation) {
        if (ids.includes(node.id)) standing({ is: "draft" })(node as never);
      }
      return sheet(bookPagesOf(view), "primary").row?.nodes;
    };
    expect(waits("logo-mark", "logo-type")).toEqual(["logo-mark"]);
    expect(waits("logo-type")).toEqual(["logo-type"]);
  });

  it("says check again, and that a text is cut", () => {
    expect(changed("core-idea", standing({ is: "changed" })).pages[3]?.row).toMatchObject({
      who: "check",
      line: "stale",
    });
    const long = structuredClone(TEA);
    long.intake = { ...long.intake, competitors: "กาแฟแก้วที่สอง ".repeat(200) };
    expect(rowOf(long, "market")).toMatchObject({ who: "own", cut: true });
  });

  it("puts the draft word beside the name while a page has a mark, and on the contents", () => {
    const book = bookOf(STALL_DRAFTS);
    expect(sheet(book, "idea").edition).toBe(true);
    expect(sheet(book, "contents").edition).toBe(true);
    expect(book.waiting).toBe(book.pages.filter((p) => p.mark !== null).length);
    expect(sheet(bookOf(TEA), "contents").edition).toBe(false);
  });
});

const entriesOf = (saved: SavedBusiness) => saved.foundation ?? [];
const LINEUP = [
  { name: "ชาดอยนอก", hex: "#3F7D4E" },
  { name: "ใบอ่อน", hex: "#6FA84B" },
];
const lined = (saved: SavedBusiness): SavedBusiness => ({
  ...saved,
  foundation: [
    ...(saved.foundation ?? []),
    entry({
      id: "bk-lineup",
      node: "competitive-frame",
      kind: "lineup",
      payload: { lineup: LINEUP },
      createdAt: at,
    }),
  ],
});

describe("page 6", () => {
  it("has a ring only with colours of theirs, and only then rests on the colour", () => {
    expect(value(bookOf(TEA), "market").ring).toBeNull();
    const ring = must(value(bookOf(lined(TEA)), "market").ring);
    expect(ring.dots).toHaveLength(2);
    expect(value(bookOf(lined(TEA)), "market").set.alternatives?.size).toBeLessThanOrEqual(52);
    const drafted = structuredClone(toBusinessView(lined(TEA))) as BusinessView;
    const color = drafted.foundation.find((n) => n.id === "color");
    standing({ is: "draft" })(color as unknown as Record<string, unknown>);
    expect(sheet(bookPagesOf(drafted), "market")).toMatchObject({
      mark: "draft",
      by: "own",
      opens: "color",
      row: { who: "own", line: "waits", nodes: ["color"] },
    });
    // With no ring, the same colour is not waited for.
    const bare = structuredClone(toBusinessView(TEA)) as BusinessView;
    standing({ is: "draft" })(
      bare.foundation.find((n) => n.id === "color") as unknown as Record<string, unknown>,
    );
    expect(sheet(bookPagesOf(bare), "market").mark).toBeNull();
  });
});

describe("the parts of the pages", () => {
  const book = bookOf(TEA);

  it("gives the ground of each corner, and the fields in their order", () => {
    expect(sheet(book, "cover").corners).toEqual([
      "signature",
      "signature",
      "signature",
      "signature",
    ]);
    expect(sheet(book, "idea").corners[0]).toBe("deep");
    expect(sheet(book, "positioning").corners[3]).toBe("signatureDark");
    expect(sheet(book, "doNot").corners).toEqual(["dark", "white", "white", "white"]);
    expect(value(book, "contents").fields).toHaveLength(4);
    const navy = structuredClone(TEA);
    navy.foundation = entriesOf(navy).map((e) => (e.node === "color" ? own("#1B2A4A") : e));
    const of = bookOf(navy);
    expect(value(of, "grounds").grounds.map((g) => g.ground)).toEqual([
      "signature",
      "canvas",
      "dark",
    ]);
    expect(sheet(of, "grounds").corners).toEqual(["signature", "dark", "signature", "dark"]);
    // Page 5 of the clinic runs background, dark, blue.
    expect(value(bookOf(CLINIC), "name").fields.map((f) => f.ground)).toEqual([
      "canvas",
      "dark",
      "signature",
    ]);
  });

  it("sizes the person's words for the sheet and the phone", () => {
    const { set, notes } = value(book, "idea");
    expect(set.idea.size).toBeGreaterThanOrEqual(44);
    expect(set.idea.phoneSize).not.toBeNull();
    expect(notes.map((n) => [n.id, n.x, n.set.size, n.set.maxLines])).toEqual([
      ["offer", 51, 18, 3],
      ["remember", 457, 18, 3],
      ["industry", 863, 18, 3],
    ]);
    const cover = value(book, "cover");
    expect(cover.hero).toBe(false);
    expect(cover.set.name.size).toBeLessThanOrEqual(112);
    expect(cover.set.nameAlone.size).toBeGreaterThan(cover.set.name.size);
  });

  it("moves the other notes to the start when one has no answer", () => {
    const bare = structuredClone(TEA);
    bare.foundation = entriesOf(bare).filter((e) => e.node !== "core-idea");
    const noOffer = structuredClone(TEA);
    noOffer.intake = { ...noOffer.intake, industry: undefined } as never;
    expect(value(bookOf(noOffer), "idea").notes.map((n) => [n.id, n.x])).toEqual([
      ["offer", 51],
      ["remember", 457],
    ]);
  });

  it("says if the name is saved, and tells the architecture only when it is answered", () => {
    expect(value(book, "name")).toMatchObject({ fromForm: false, architecture: "single" });
    const drafts = bookOf(STALL_DRAFTS);
    expect(value(drafts, "name")).toMatchObject({ fromForm: true, architecture: null });
    expect(sheet(drafts, "name").waitsFor).not.toContain("architecture");
    const unanswered = structuredClone(TEA);
    unanswered.foundation = entriesOf(unanswered).filter((e) => e.node !== "architecture");
    const of = bookOf(unanswered);
    expect(value(of, "name").architecture).toBeNull();
    expect(sheet(of, "name")).toMatchObject({ mark: null, opens: "architecture" });
  });

  it("draws the bars of the personality, the one that leans most in the colour", () => {
    const { bars, set, neverCut } = value(book, "personality");
    expect(set.words?.map((w) => w.text)).toEqual(["สงบ", "จริงใจ", "สดชื่น"]);
    expect(set.sentence).toBeNull();
    expect(neverCut).toBe(false);
    expect(bars).toHaveLength(5);
    const share = { 1: 68, 2: 60, 3: 50, 4: 40, 5: 32 };
    for (const bar of bars) {
      expect(bar.share).toBe(share[bar.point]);
      expect(bar.leans).toBe(bar.point === 3 ? null : bar.point < 3 ? "low" : "high");
    }
    const far = Math.max(...bars.map((b) => Math.abs(b.point - 3)));
    const main = bars.filter((b) => b.ground === "signature");
    expect(main).toEqual([bars.find((b) => Math.abs(b.point - 3) === far)]);
    // Every point, from one end to the other.
    const spread = changed("identity-frame", (held) => {
      held.axes = (held.axes as Array<{ point: number }>).map((a, i) => ({ ...a, point: i + 1 }));
    });
    expect(value(spread, "personality").bars.map((b) => b.share)).toEqual([68, 60, 50, 40, 32]);
    // All in the middle: none takes the colour.
    const middle = changed("identity-frame", (held) => {
      held.axes = (held.axes as Array<{ point: number }>).map((a) => ({ ...a, point: 3 }));
    });
    expect(value(middle, "personality").bars.map((b) => b.ground)).toEqual(Array(5).fill("dark"));
  });

  it("holds the pairs in their fields, one field for two rows with one value", () => {
    const { pairs, sample } = value(book, "reads");
    expect(sample).toBe("กข");
    expect(pairs.map((p) => p.ground)).toEqual([
      "signature",
      "canvas",
      "canvas",
      "signatureDark",
      "dark",
      "dark",
    ]);
    expect(pairs.map((p) => p.line)).toEqual([null, null, "hairline", null, null, "hairline"]);
    const pale = value(bookOf(CLINIC), "reads").pairs;
    expect(pale.map((p) => p.id)).toEqual([
      "onSignature",
      "textOnBackground",
      "signatureOnBackground",
      "textOnBackgroundDark",
      "signatureOnBackgroundDark",
    ]);
    expect(pale.map((p) => p.tall)).toEqual([true, false, false, false, false]);
    // The second row's first field stands beside the tall one.
    expect(pale[3]?.line).toBeNull();
    expect(sheet(bookOf(CLINIC), "reads").corners).toEqual([
      "signature",
      "canvas",
      "signature",
      "dark",
    ]);
  });

  it("holds the strip of the colours, and leaves out a field with no value", () => {
    const { fields, one } = value(book, "colours");
    expect(fields.map((f) => [f.id, f.share])).toEqual([
      ["background", 60],
      ["text", 30],
      ["main", 10],
      ["onDark", null],
      ["small", null],
    ]);
    expect(one).toBeNull();
    const clinic = value(bookOf(CLINIC), "colours");
    expect(clinic.one).toBe("oneGround");
    expect(clinic.fields.map((f) => f.id)).not.toContain("onDark");
  });

  it("gives the three reasons, and only the first without a personality", () => {
    const why = value(book, "why");
    expect(why.first).toBe("own");
    expect(why.by).toBe("rules");
    expect(why.second).toMatchObject({ axis: "warm" });
    expect(why.second?.so).toMatch(/^greys\./);
    expect(why.third?.so).toMatch(/^canvas\./);
    expect(why.swatches.greys).toHaveLength(3);
    const bare = bookOf(
      savedOf({
        name: TEA_NAME,
        intake: TEA_INTAKE,
        statement: TEA_STATEMENT,
        entries: [own("#5A7D61")],
      }),
    );
    expect(value(bare, "why")).toMatchObject({ first: "own", second: null, third: null });
    expect(value(bare, "why").swatches).toMatchObject({ greys: [], background: null });
    expect(sheet(bare, "why").waitsFor).not.toContain("identity-frame");
    expect(value(bookOf(STALL_DRAFTS), "why")).toMatchObject({
      from: "draft",
      by: "draft",
      first: "quote",
    });
    // No colour is guessed from the personality alone (ORV-363): with no offer the page asks.
    expect(sheet(bookOf({ ...STALL_DRAFTS, colorDraft: null }), "why").value).toBeNull();
  });

  it("rests the colour pages on the personality while its greys show", () => {
    const drafted = changed("identity-frame", standing({ is: "draft" }));
    for (const id of ["colours", "reads", "onDark", "colourRules"] as const) {
      expect(sheet(drafted, id).waitsFor, id).toContain("identity-frame");
    }
    const logo = changed("color", standing({ is: "draft" }));
    expect(sheet(logo, "grounds").waitsFor).toContain("color");
  });

  it("shows two grounds and asks for the colour while there is none", () => {
    const none = changed("color", (held) => {
      held.carried = null;
    });
    expect(value(none, "grounds").grounds.map((g) => g.ground)).toEqual(["dark", "canvas"]);
    expect(value(none, "grounds").grounds.map((g) => g.ink)).toEqual([
      none.theme.onDark,
      none.theme.ink,
    ]);
    expect(sheet(none, "grounds").opens).toBe("color");
  });

  it("puts six dark values in the scene and the name in its plate", () => {
    const scene = value(book, "onDark");
    expect(scene.values.map((v) => v.id)).toEqual([
      "background",
      "line",
      "text",
      "small",
      "main",
      "onMain",
    ]);
    expect(scene.set.idea?.text).toBe("เช้าที่ไม่ต้องรีบ");
    expect(scene.set.offer?.text).toBe(TEA_INTAKE.idea);
    expect(scene.set.name.size).toBeLessThanOrEqual(27);
    const noIdea = bookOf({
      ...TEA,
      foundation: entriesOf(TEA).filter((e) => e.node !== "core-idea"),
    });
    expect(value(noIdea, "onDark").set).toMatchObject({
      idea: { text: TEA_INTAKE.idea },
      offer: null,
    });
  });

  it("tells the rules of the colour, the cautions culture first, two at most", () => {
    const rules = value(book, "colourRules");
    expect(rules).toMatchObject({
      three: "rules.3white",
      two: "rules.2",
      proof: "name",
      ratio: 4.62,
    });
    const red = structuredClone(TEA);
    red.foundation = entriesOf(red).map((e) => (e.node === "color" ? own("#E53935") : e));
    expect(value(bookOf(red), "colourRules")).toMatchObject({
      three: "rules.3large",
      proof: "large",
      ratio: 4.28,
      cautions: ["political", "status"],
    });
    const yellow = structuredClone(TEA);
    yellow.foundation = entriesOf(yellow).map((e) => (e.node === "color" ? own("#F2C200") : e));
    expect(value(bookOf(yellow), "colourRules").cautions).toEqual(["yellow", "political"]);
    const clinic = value(bookOf(CLINIC), "colourRules");
    expect(clinic).toMatchObject({ two: "rules.2ground", three: "rules.3black" });
  });

  it("puts one family on each field, and one alone on the colour", () => {
    expect(value(book, "typefaces").fields.map((f) => [f.face, f.weight, f.drop])).toEqual([
      ["inter", 600, 0],
      ["anuphan", 600, 0],
      ["sarabun", 500, 10],
    ]);
    const latin = bookOf({
      ...TEA,
      foundation: entriesOf(TEA).map((e) =>
        e.node === "typography" ? { ...e, payload: { scripts: "latin" } } : e,
      ),
    });
    expect(value(latin, "typefaces").fields).toMatchObject([
      { face: "inter", ground: "signature" },
    ]);
    expect(value(latin, "thaiLatin").rules).toEqual(["two", "lines"]);
  });

  it("sets six sizes, the brand's own line where it fits and the sample letters where not", () => {
    const { sizes } = value(book, "typeSizes");
    expect(sizes.map((s) => s.px)).toEqual([84, 48, 36, 30, 24, 22]);
    // The idea is one piece, wider than the phone's line at the first size: the name stands there.
    expect(sizes[0]).toMatchObject({ text: TEA_NAME, face: "heading" });
    expect(sizes[1]).toMatchObject({ text: "เช้าที่ไม่ต้องรีบ" });
    expect(sizes[5]).toMatchObject({ text: TEA_INTAKE.idea, face: "reading", leading: 1.8 });
    const long = structuredClone(TEA);
    long.foundation = entriesOf(long).map((e) =>
      e.node === "name" ? { ...e, payload: { name: "ชื่อยาวมาก".repeat(6) } } : e,
    );
    long.foundation = entriesOf(long).filter((e) => e.node !== "core-idea");
    // With "Aa 123" the sample letters are wider than 868 at 84, so they stand without.
    expect(value(bookOf(long), "typeSizes").sizes[0]?.text).toBe("กขค อักษรของแบรนด์");
  });

  it("sets one line in each script at one size, with the statement beside", () => {
    const { lines, para, rules } = value(book, "thaiLatin");
    expect(lines).toHaveLength(2);
    expect(lines[0]?.size).toBe(lines[1]?.size);
    expect(lines[1]?.text).toBe("Aa Bb Cc 123");
    expect(para?.text).toBe(TEA_STATEMENT);
    expect(rules).toEqual(["loopless", "looped", "spread", "weight", "marks"]);
  });

  it("shows the logo's label on the pages that show it", () => {
    const modelId = must(value(book, "primary").logo.modelId);
    expect(sheet(book, "primary").logoArt).toEqual({ modelId, art: "logo" });
    expect(sheet(book, "brandOpener").logoArt).toEqual({ modelId, art: "piece" });
    expect(sheet(book, "colours").logoArt).toBeNull();
    expect(sheet(bookOf(CLINIC), "brandOpener").logoArt).toBeNull();
    expect(value(book, "primary")).toMatchObject({ kind: "symbol", note: "drawn" });
    // A drafted kind of logo is a symbol beside the name: the Brand Book needs a symbol (ORV-363).
    expect(value(bookOf(STALL_DRAFTS), "primary")).toMatchObject({
      kind: "symbol",
      note: "notPicked",
    });
    const word = structuredClone(STALL_DRAFTS);
    must(word.logo?.newest).frame.logoType = "wordmark";
    expect(value(bookOf(word), "primary")).toMatchObject({ kind: "word" });
  });

  it("starts the sum of the logo higher with no brief", () => {
    const kept = structuredClone(TEA);
    must(kept.logo?.picked).promptVersion = "logo-image-2";
    expect(value(bookOf(kept), "logoIdea").sumTop).toBe(330);
    const saved = structuredClone(TEA);
    must(saved.logo?.picked).promptVersion = "logo-image-1";
    expect(value(bookOf(saved), "logoIdea").sumTop).toBe(200);
    const neither = structuredClone(TEA);
    const { frame } = must(neither.logo?.picked);
    frame.coreIdea = { skipped: true } as typeof frame.coreIdea;
    delete frame.offer;
    expect(sheet(bookOf(neither), "logoIdea")).toMatchObject({ value: null, mark: "open" });
  });

  it("leaves no typed name for a Latin name that is the logo", () => {
    expect(value(book, "doNot").cases).toHaveLength(8);
    const saved = structuredClone(TEA);
    const picked = must(saved.logo?.picked);
    picked.frame.logoType = "wordmark";
    expect(value(bookOf(saved), "doNot").cases).toContain("type");
    picked.frame.name = "CLANG";
    const cases = value(bookOf(saved), "doNot").cases;
    expect(cases).toHaveLength(7);
    expect(cases).not.toContain("type");
  });

  it("puts a picked draft of an older round first, and marks who is used", () => {
    const history = value(book, "history");
    expect(history.drafts.map((d) => [d.n, d.mark])).toContainEqual([2, "picked"]);
    expect(history.drafts.find((d) => d.mark === "picked")?.ground).toBe("signature");
    expect(history.column).toBe(1280 / history.drafts.length);
    expect(history.picture).toBe(Math.round(Math.min(460, history.column - 92)));
    const carried = value(bookOf(STALL_DRAFTS), "history").drafts;
    expect(carried.filter((d) => d.mark === "carried")).toHaveLength(1);
    expect(carried.map((d) => d.ground)).toEqual(carried.map(() => "dark"));
    const older = structuredClone(TEA);
    must(older.logo?.picked).draftId = "old-draft";
    const first = value(bookOf(older), "history").drafts[0];
    expect(first).toMatchObject({ id: "old-draft", n: null, mark: "picked" });
  });

  it("closes with what was measured and the rules of the book", () => {
    const last = value(book, "notTested");
    expect(last.ids).toEqual(["book-fit-1", "book-look-2"]);
    expect(last.measured).toEqual({ reads: 19, rivals: null });
    expect(value(bookOf(lined(TEA)), "notTested").measured.rivals).toBe(6);
  });
});

describe("the book's own logo, for the symbol at the head of every page", () => {
  it("is the picked draft, else the carried one, else none", () => {
    const picked = bookOf(TEA);
    expect(picked.logo?.picked).toBe(true);
    expect(picked.logo?.draftId).toBe(value(picked, "primary").logo.draftId);
    expect(bookOf(BARE).logo).toBeNull();
  });
});

describe("the brief of a logo draft", () => {
  it("has a sentence for every idea a draft can be drawn from", () => {
    const every = (["wordmark", "symbol-plus-name"] as const).flatMap((logoType) =>
      ["Aa", "123"].flatMap((name) => logoIdeasOf({ logoType, name })),
    );
    expect([...BOOK_BRIEF_IDEAS].sort()).toEqual([...new Set(every)].sort());
    const third = structuredClone(toBusinessView(TEA)) as BusinessView;
    const logo = must(third.foundation.find((n) => n.id === "logo-mark")) as unknown as {
      pick: { variation: number; promptVersion: string };
    };
    logo.pick.promptVersion = LOGO_PROMPT_VERSION;
    logo.pick.variation = 2;
    expect(value(bookPagesOf(third), "logoIdea")).toMatchObject({ idea: "letter", sumTop: 330 });
  });
});

describe("what the cut is told of each picture", () => {
  it("is the kind of logo and the name of the frame it was drawn from", () => {
    const saved = structuredClone(TEA);
    const picked = must(saved.logo?.picked);
    picked.draftId = "old-draft";
    picked.frame.name = "Old Name";
    picked.frame.logoType = "wordmark";
    const book = bookOf(saved);
    const drafts = value(book, "history").drafts;
    expect(Object.keys(book.cuts).sort()).toEqual(drafts.map((d) => d.id).sort());
    expect(book.cuts["old-draft"]).toEqual({ nameAlone: true, name: "Old Name" });
    const { frame } = must(saved.logo?.newest);
    expect(book.cuts[must(drafts[1]).id]).toEqual({
      nameAlone: frame.logoType === "wordmark",
      name: frame.name,
    });
    expect(bookOf(BARE).cuts).toEqual({});
  });
});

describe("the words a colour starts from", () => {
  const QUOTE = { labelKey: "business.field.offer", text: "ชาใบเต็ม" } as const;

  it("are the carried colour's, also when its draft is no longer at hand", () => {
    const view = toBusinessView(TEA);
    const color = must(view.foundation.find((n) => n.id === "color")) as unknown as {
      carried: Record<string, unknown>;
      offers: unknown;
    };
    color.carried = { ...color.carried, from: "picked", quote: QUOTE };
    color.offers = null;
    expect(value(bookPagesOf(view), "why")).toMatchObject({ quote: QUOTE, first: "quote" });
  });

  it("are never those of another offer with the same value", () => {
    const view = toBusinessView(TEA);
    const color = must(view.foundation.find((n) => n.id === "color")) as unknown as {
      carried: { hex: string; quote: unknown };
      offers: unknown;
    };
    color.offers = { items: [{ hex: color.carried.hex, quote: QUOTE }] };
    color.carried.quote = null;
    expect(value(bookPagesOf(view), "why")).toMatchObject({ quote: null, first: "own" });
  });
});

describe("the two cautions of a colour that is hard to use", () => {
  it.each(["#E53935", "#FF6F61", "#FFF6CC", "#5A7D61"])(
    "say nothing the book's own measures do not: %s",
    (hex) => {
      const saved = structuredClone(TEA);
      saved.foundation = entriesOf(saved).map((e) => (e.node === "color" ? own(hex) : e));
      const view = toBusinessView(saved);
      const color = must(view.foundation.find((n) => n.id === "color")) as unknown as {
        carried: { hardToRead: boolean; faint: boolean };
      };
      const book = bookPagesOf(view);
      expect(value(book, "colourRules").three === "rules.3large").toBe(color.carried.hardToRead);
      // A colour too faint on the hardest background is never the logo's ink on such a ground.
      if (color.carried.faint) expect(book.theme.logo).toBe(book.theme.ink);
    },
  );
});

describe("page 4 over a logo that is the name alone", () => {
  /** The tea shop with a name for a logo and this core idea. */
  const made = (statement: string, logoType: "wordmark" | "symbol-plus-name") => {
    const saved = structuredClone(TEA);
    saved.foundation = entriesOf(saved).map((e) =>
      e.node === "core-idea"
        ? entry({
            id: "bk-idea",
            node: "core-idea",
            kind: "written",
            payload: { statement, remember: "x" },
            createdAt: at,
          })
        : e,
    );
    must(saved.logo?.picked).frame.logoType = logoType;
    return value(bookOf(saved), "idea");
  };
  const TWO_LINES = "ความอบอุ่นที่ส่งต่อกันได้ทุกเช้า";
  const endsAt = ({ set }: ReturnType<typeof made>) => {
    const { size, leading } = set.idea;
    const lines = Math.ceil((bookWidthOf(set.idea.text, "heading") * size) / 1178);
    return 138 + lines * size * leading;
  };

  it("holds the idea over the place of the name, which starts at 402", () => {
    const wordmark = made(TWO_LINES, "wordmark");
    expect(endsAt(wordmark)).toBeLessThanOrEqual(402);
    expect(wordmark.nameRoom).toBe(true);
    expect(endsAt(made(TWO_LINES, "symbol-plus-name"))).toBeGreaterThan(402);
  });

  it("keeps the whole idea where it cannot be held there, and gives the name no place", () => {
    const long = made("รสเดิมของคุณยายในชามเล็กริมคลองบางกอกน้อย ".repeat(7).trim(), "wordmark");
    expect(long.set.idea.cut).toBe(false);
    expect(long.nameRoom).toBe(false);
  });
});

// The findings of the early read of the book, each by its id.

/** STALL_DRAFTS with entries of the person's on top. */
const stallWith = (...entries: NonNullable<SavedBusiness["foundation"]>): SavedBusiness => ({
  ...STALL_DRAFTS,
  foundation: entries,
});

describe("P1: a colour of the person's while the personality is still a draft", () => {
  const before = bookOf(STALL_DRAFTS);
  const book = bookOf(stallWith(own("#B3421B")));

  it("paints the greys and the background it prints", () => {
    const { palette, fields } = value(book, "colours");
    expect(palette.background?.light).toBeDefined();
    expect(book.theme.canvas).toBe(palette.background?.light);
    expect(book.theme.dark).toBe(palette.background?.dark);
    expect(fields.find((f) => f.id === "background")?.hex).toBe(book.theme.canvas);
  });

  it("keeps reasons 2 and 3 of page 18", () => {
    const why = value(book, "why");
    expect(why.neutral).toBe(value(before, "why").neutral);
    expect(why.canvas).toBe(value(before, "why").canvas);
    expect(why.second).not.toBeNull();
    expect(why.third).not.toBeNull();
  });
});

describe("P3: the answer that the brand stands alone, before positioning is agreed", () => {
  const answered = entry({
    id: "bk-architecture",
    node: "architecture",
    kind: "answered",
    payload: { subBrands: false },
    createdAt: at,
  });

  it("is told on page 5, which asks nothing about it and keeps its draft mark", () => {
    const book = bookOf(stallWith(answered));
    expect(value(book, "name").architecture).toBe("single");
    expect(sheet(book, "name").mark).toBe("draft");
    expect(sheet(book, "name").opens).not.toBe("architecture");
  });

  it("is still asked while nobody answered", () => {
    expect(value(bookOf(STALL_DRAFTS), "name").architecture).toBeNull();
  });
});

describe("P4: who drafted the personality under page 18", () => {
  const stalePersonality = entry({
    id: "bk-person",
    node: "identity-frame",
    kind: "given",
    payload: {
      axes: AXES,
      person: "quiet",
      on: { positioning: "an older statement" },
    },
    createdAt: at,
  });

  it("is rules for the person's own words, out of date", () => {
    const book = bookOf(
      savedOf({
        name: TEA_NAME,
        intake: TEA_INTAKE,
        statement: TEA_STATEMENT,
        entries: [stalePersonality, own("#5A7D61")],
      }),
    );
    expect(sheet(book, "personality").mark).toBe("check");
    expect(value(book, "why").by).toBe("rules");
  });

  it("is the AI draft's while that stands", () => {
    expect(value(bookOf(STALL_DRAFTS), "why").by).toBe("draft");
  });
});

describe("P6: what the last page says was measured, and the pages it names", () => {
  /** Competitors' colours given, and no colour of the brand's. */
  const noColour = lined(savedOf({ name: TEA_NAME, intake: TEA_INTAKE, statement: TEA_STATEMENT }));
  const { competitors, ...noAlternatives } = TEA_INTAKE;
  void competitors;

  it("says nothing about rivals that were not compared", () => {
    expect(value(bookOf(noColour), "notTested").measured.rivals).toBeNull();
    expect(value(bookOf(lined(TEA)), "notTested").measured.rivals).toBe(6);
  });

  it("row 16: page 6 asks, and is not printed, with neither an answer nor a ring", () => {
    const book = bookOf(
      lined(savedOf({ name: TEA_NAME, intake: noAlternatives, statement: TEA_STATEMENT })),
    );
    expect(sheet(book, "market")).toMatchObject({ value: null, opens: "competitive-frame" });
    expect(book.print).not.toContain("market");
  });

  it("names no page that is not printed", () => {
    const { customers, problem, ...noAudience } = TEA_INTAKE;
    void customers;
    void problem;
    for (const saved of [
      CLINIC,
      savedOf({
        name: TEA_NAME,
        intake: noAudience,
        statement: TEA_STATEMENT,
        entries: [
          entry({
            id: "bk-logo-type",
            node: "logo-type",
            kind: "answered",
            payload: { appIcon: true },
            createdAt: at,
          }),
        ],
      }),
    ]) {
      const book = bookOf(saved);
      const asking = empty(book).map((id) => sheet(book, id).n);
      const named = book.sources.flatMap((g) => g.parts.map((p) => p.page));
      expect(named.filter((n) => asking.includes(n))).toEqual([]);
    }
  });
});

describe("P8: the corners of page 19 with a colour and no personality", () => {
  it("takes the ink of the page's own ground at both ends", () => {
    for (const hex of ["#1B2A4A", "#5A7D61"]) {
      const book = bookOf(
        savedOf({
          name: TEA_NAME,
          intake: TEA_INTAKE,
          statement: TEA_STATEMENT,
          entries: [own(hex)],
        }),
      );
      expect(value(book, "reads").pairs).toHaveLength(2);
      const [, headEnd, , footEnd] = sheet(book, "reads").corners;
      // Two pairs stand in one row: the end corners are the last field's.
      const last = value(book, "reads").pairs[1]?.ground;
      expect([headEnd, footEnd]).toEqual([last, last]);
      expect(value(book, "reads").pairs.map((p) => p.tall)).toEqual([true, true]);
    }
  });
});

describe("P9: a brand in Thai only", () => {
  const thai = (script: string): SavedBusiness => ({
    ...TEA,
    foundation: entriesOf(TEA).map((e) =>
      e.node === "typography"
        ? entry({
            id: "bk-typography",
            node: "typography",
            kind: "answered",
            payload: { scripts: script },
            createdAt: at,
          })
        : e,
    ),
  });

  it("sets the Thai line alone at the size of one script, with its two rules", () => {
    const page = value(bookOf(thai("thai")), "thaiLatin");
    expect(page.script).toBe("thai");
    expect(page.lines.map((l) => l.lang)).toEqual(["th"]);
    expect(page.lines[0]?.size).toBeGreaterThan(
      value(bookOf(thai("thai-latin")), "thaiLatin").lines[0]?.size ?? 0,
    );
    expect(page.rules).toEqual(["two", "marks"]);
  });

  it("leaves one script in Latin as it was", () => {
    expect(value(bookOf(thai("latin")), "thaiLatin").rules).toEqual(["two", "lines"]);
  });
});

describe("P10, S5 and T2: a text that is cut says so at the foot", () => {
  /** The tea shop with this answer to how it should never feel. */
  const never = (text: string) => {
    const saved = structuredClone(TEA);
    saved.foundation = entriesOf(saved).map((e) =>
      e.node === "identity-frame" && e.kind === "given"
        ? entry({ ...e, payload: { ...e.payload, never: text } })
        : e,
    );
    return bookOf(saved);
  };

  it("cuts the line of how it should never feel by the room beside its label, in bold", () => {
    for (const [text, cut] of [
      ["เร่งรีบ หรือขายของเก่ง", false],
      ["ข".repeat(80), false],
      ["ข".repeat(134), true],
      ["ข".repeat(300), true],
    ] as const) {
      const book = never(text);
      const fits = bookWidthOf(text, "readingBold") * 18 <= 960;
      expect(fits, `${text.length}`).toBe(!cut);
      expect(value(book, "personality").neverCut, `${text.length}`).toBe(cut);
      expect(sheet(book, "personality").row?.cut, `${text.length}`).toBe(cut);
    }
  });

  it("measures that line in bold, to the last letter that fits", () => {
    const fits = (n: number) => bookWidthOf("o".repeat(n), "readingBold") * 18 <= 960;
    const most = must(Array.from({ length: 200 }, (_, n) => n + 1).find((n) => !fits(n + 1)));
    expect(value(never("o".repeat(most)), "personality").neverCut).toBe(false);
    expect(value(never("o".repeat(most + 1)), "personality").neverCut).toBe(true);
  });

  const offered = (idea: string) =>
    value(bookOf({ ...TEA, intake: { ...TEA.intake, idea } as typeof TEA.intake }), "typeSizes")
      .sizes.slice(4)
      .map((s) => s.text);

  it("takes what they sell for the reading rows when it fits 868 units, else its first phrases", () => {
    expect(offered("ชาจากไร่เดียว")).toEqual(["ชาจากไร่เดียว", "ชาจากไร่เดียว"]);
    const thai = "ชาใบเต็มจากไร่เดียวบนดอย ส่งถึงออฟฟิศในกรุงเทพฯ ทุกเช้าวันจันทร์ "
      .repeat(2)
      .trim();
    const [first] = offered(thai);
    expect(thai.startsWith(`${first} `)).toBe(true);
    expect(bookWidthOf(must(first), "reading") * 24).toBeLessThanOrEqual(868);
    const latin =
      "Fresh tea from one hill, sent to your office every Monday. Packed by hand on the morning it leaves and dated";
    expect(offered(latin)[0]).toBe("Fresh tea from one hill, sent to your office every Monday");
  });

  it("leaves a reading row the 5 percent that wider letters take (ORV-361 R3-1)", () => {
    // 914 units hold a row, and a system may draw it 5 percent wider than the font says.
    const room = 914 / 1.05;
    const widthOf = (text: string) => bookWidthOf(text, "reading") * 24;
    const idea = must(
      Array.from({ length: 200 }, (_, n) => `${"tea, ".repeat(n)}hill`).find(
        (text) => widthOf(text) > room && widthOf(text) <= 900,
      ),
    );
    for (const text of offered(idea)) expect(widthOf(must(text))).toBeLessThanOrEqual(room);
  });

  it("takes the sample letters when no first phrase fits", () => {
    expect(offered("ก".repeat(128))).toEqual([
      "กขค อักษรของแบรนด์ Aa 123",
      "กขค อักษรของแบรนด์ Aa 123",
    ]);
  });

  it("gives no heading row a text past 868 units, or a piece past the phone's column", () => {
    const long = structuredClone(TEA);
    long.foundation = entriesOf(long)
      .filter((e) => e.node !== "core-idea")
      .map((e) => (e.node === "name" ? { ...e, payload: { name: "ชื่อยาวมาก".repeat(6) } } : e));
    for (const size of value(bookOf(long), "typeSizes").sizes.slice(0, 4)) {
      expect(bookWidthOf(size.text, "heading") * size.px).toBeLessThanOrEqual(868);
    }
  });
});

describe("S8: the core idea over what they sell on the dark grounds page", () => {
  const box = BOOK_PAGE_BOXES.darkIdea;
  const under = { ...box, height: 180 };
  /** The first idea that stands larger in the whole scene than over a note. */
  const statement = must(
    Array.from({ length: 30 }, (_, n) => "ชาจากไร่เดียว ".repeat(n + 1).trim()).find(
      (text) => bookSetIn(text, box).size !== bookSetIn(text, under).size,
    ),
  );

  it("leaves the note its room under the idea", () => {
    const saved = structuredClone(TEA);
    saved.foundation = entriesOf(saved).map((e) =>
      e.node === "core-idea"
        ? entry({
            id: "bk-idea",
            node: "core-idea",
            kind: "written",
            payload: { statement, remember: "x" },
            createdAt: at,
          })
        : e,
    );
    expect(value(bookOf(saved), "onDark").set.idea?.size).toBe(
      bookSetIn(statement, under, TEA_NAME).size,
    );
  });
});

// Version 3 of the design, the record's half (sections 5, 7 and 11).

describe("the last cell of the page of don'ts", () => {
  const levels = [0, 36, 73, 109, 146, 182, 219, 255].map((n) => n.toString(16).padStart(2, "0"));
  const colours = levels.flatMap((r) =>
    levels.flatMap((g) => levels.map((b) => `#${r}${g}${b}`.toUpperCase())),
  );
  const themes = (["warm", "near", "cool"] as const).flatMap((neutral) =>
    colours
      .filter((_, i) => i % 2 === 0 || neutral === "near")
      .map((hex) => bookThemeOf({ light: hex, dark: hex }, neutral, "bright")),
  );

  it("stands 1.15 to 1.5 from the logo, with words that read on it", () => {
    expect(themes.length).toBeGreaterThanOrEqual(896);
    for (const theme of themes) {
      const { hex, ink } = bookCloseOf(theme);
      const far = bookContrast(hex, theme.logo);
      expect(far, theme.logo).toBeGreaterThanOrEqual(1.15);
      expect(far, theme.logo).toBeLessThanOrEqual(1.5);
      expect(bookContrast(ink, hex), theme.logo).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("takes the brand's value nearest to the logo, else moves the logo's colour to white", () => {
    const base = bookThemeOf({ light: "#1B2A4A", dark: "#1B2A4A" }, "cool", "bright");
    const theme = { ...base, logo: "#000000" };
    // 1.5 is in and 1.15 is in; the nearest of those in stands, whatever their order.
    const grey = (hex: string) => ({ ...theme, dark: hex, grey: hex, line: hex, hair: hex });
    expect(bookContrast("#1F1F1F", "#000000")).toBeGreaterThan(1.15);
    expect(bookCloseOf({ ...grey("#2A2A2A"), line: "#1F1F1F" }).hex).toBe("#1F1F1F");
    // None in: white 10 per cent.
    expect(bookCloseOf(grey("#FFFFFF")).hex).toBe(bookMixOf("#FFFFFF", "#000000", 0.1));
    expect(bookCloseOf({ ...grey("#FFFFFF"), logo: "#1B2A4A" }).hex).toBe(
      bookMixOf("#FFFFFF", "#1B2A4A", 0.1),
    );
    // And on by twos until it stands 1.2 from the logo.
    const light = bookCloseOf({ ...grey("#000000"), logo: "#9A9A9A" }).hex;
    const steps = Array.from({ length: 46 }, (_, i) =>
      bookMixOf("#FFFFFF", "#9A9A9A", (10 + 2 * i) / 100),
    );
    expect(light).toBe(steps.find((hex) => bookContrast(hex, "#9A9A9A") >= 1.2));
    expect(light).not.toBe(steps[0]);
  });
});

describe("what version 3 changes in the record", () => {
  const ownOnly = bookOf(
    savedOf({
      name: TEA_NAME,
      intake: TEA_INTAKE,
      statement: TEA_STATEMENT,
      entries: [own("#5A7D61")],
    }),
  );

  it("tells no share of the colours unless all three stand", () => {
    const fields = value(ownOnly, "colours").fields;
    expect(fields.length).toBeGreaterThan(0);
    expect(fields.every((f) => f.share === null)).toBe(true);
  });

  it("names the first step alone at the foot of the drafts", () => {
    expect(BOOK_PAGES.find((p) => p.id === "history")?.split).toBe(true);
    const drafts = bookOf(STALL_DRAFTS);
    expect(sheet(drafts, "history").waitsFor.length).toBeGreaterThan(1);
    expect(sheet(drafts, "history").row?.nodes).toHaveLength(1);
  });

  it("gives a note of page 4 a second step of 16 units in four lines", () => {
    const at = (offer: number) =>
      value(
        bookOf({
          ...TEA,
          intake: { ...TEA.intake, idea: "ชา ".repeat(offer).trim() } as typeof TEA.intake,
        }),
        "idea",
      ).notes[0]?.set;
    const seen: string[] = [];
    for (let n = 1; n <= 80 && !seen.includes("16:4:true"); n += 3) {
      const set = at(n);
      seen.push(`${set?.size}:${set?.maxLines}:${set?.cut}`);
    }
    expect([...new Set(seen)]).toEqual(["18:3:false", "16:4:false", "16:4:true"]);
  });

  it("says when the name does not fit its bar of the colour rules", () => {
    expect(value(bookOf(TEA), "colourRules").nameFits).toBe(true);
    const long = structuredClone(TEA);
    long.foundation = entriesOf(long).map((e) =>
      e.node === "name" ? { ...e, payload: { name: "W".repeat(60) } } : e,
    );
    expect(value(bookOf(long), "colourRules").nameFits).toBe(false);
  });

  it("holds both lines of page 34 in 300 units, and in 288 under a high mark", () => {
    const linesFor = (statement: string) =>
      value(
        changed("core-idea", (held) => {
          held.statement = { ...(held.statement as object), text: statement };
        }),
        "thaiLatin",
      ).lines;
    const height = (lines: ReturnType<typeof linesFor>) =>
      lines.reduce((sum, line) => sum + bookSetLinesOf(line, 1178) * line.leading * line.size, 0);
    for (const n of [1, 2, 3, 4]) {
      for (const phrase of ["เช้าบนดอย ", "ที่พักริมคลอง "]) {
        const lines = linesFor(phrase.repeat(n).trim());
        expect(new Set(lines.map((l) => l.size)).size).toBe(1);
        expect(height(lines), `${phrase} ${n}`).toBeLessThanOrEqual(
          lines.some((l) => l.high) ? 288 : 300,
        );
      }
    }
  });
});

describe("the height of both lines of page 34", () => {
  // Two lines of each script at 64: the Latin ones take 143 units.
  const latin = "We bring fresh tea to your desk every Monday morning";
  const linesWith = (thai: string) => {
    const view = structuredClone(toBusinessView(TEA)) as BusinessView;
    const idea = view.foundation.find((n) => n.id === "core-idea") as unknown as {
      statement: { text: string };
    };
    idea.statement = { ...idea.statement, text: thai };
    view.positioning.statement = { ...must(view.positioning.statement), text: latin };
    return value(bookPagesOf(view), "thaiLatin").lines;
  };
  const at64 = (text: string) =>
    bookSetIn(text, { ...BOOK_PAGE_BOXES.pairLine, steps: [64] }, TEA_NAME);
  const heightAt64 = (text: string) => bookSetLinesOf(at64(text), 1178) * at64(text).leading * 64;

  it.each([
    // Under 300 on their own lead, over it together.
    ["ใหม่จากชุมชนใกล้คุณ ใหม่จากชุมชนใกล้คุณ ใหม่จากชุมชนใกล้คุณ", false, 300],
    // A high mark lowers the room to 288.
    ["ที่พักริมคลองของเรา ที่พักริมคลองของเรา ที่พักริมคลองของเรา", true, 288],
  ] as const)("takes a smaller size where %s passes its room", (thai, high, room) => {
    expect(at64(thai)).toMatchObject({ cut: false, high });
    const together = heightAt64(thai) + heightAt64(latin);
    expect(heightAt64(thai)).toBeLessThanOrEqual(172);
    expect(heightAt64(latin)).toBeLessThanOrEqual(172);
    expect(together).toBeGreaterThan(room);
    expect(together).toBeLessThanOrEqual(room + 12 + (high ? 0 : 88));
    expect(linesWith(thai).map((l) => l.size)).toEqual([56, 56]);
  });
});

describe("row 5: the book is made of the person's words alone", () => {
  it("never holds a reading by AI", async () => {
    const { createHash } = (await vi.importActual("node:crypto")) as {
      createHash(a: "sha256"): {
        update(s: string, e: "utf8"): { digest(e: "hex"): string };
      };
    };
    const { projectName, ...answers } = FIXTURE_INTAKE;
    const { items } = await readBusiness(
      { intake: answers, intakeId: FIXTURE_INTAKE_ID, savedAt: FIXTURE_SAVED_AT },
      {
        complete: () => Promise.resolve(JSON.stringify(FIXTURE_ANSWER)),
        sha256Text: (t) => createHash("sha256").update(t, "utf8").digest("hex"),
        model: BUSINESS_READ_MODEL,
      },
    );
    const without: SavedBusiness = {
      ...TEA,
      project: { ...TEA.project, name: projectName },
      intake: storedIntakeSchema.parse({ version: "intake-1", ...answers }),
    };
    const view = toBusinessView({
      ...without,
      reading: modelReading(FIXTURE_INTAKE_ID, BUSINESS_READ_MODEL, items),
    });
    expect(view.nodes.some((n) => n.fields.some((f) => f.readings.length > 0))).toBe(true);
    expect(bookPagesOf(view)).toEqual(bookOf(without));
  });
});

// ORV-377 rows 2, 4, 5, 6 and 10: what the pages of chapter 04 take from the board.
describe("the pages in use", () => {
  const book = bookOf(TEA);
  const USED = ["mainPicture", "customerMessages", "sampleSite", "socialPosts"] as const;

  it("stand on the core idea, with no picture, while there is no mood board and no brand words", () => {
    for (const id of USED) expect(value(book, id), id).toMatchObject({ picture: null });
    const idea = value(book, "mainPicture").line.whole.text;
    expect(value(book, "sampleSite").line.whole.text).toBe(idea);
    expect(value(book, "customerMessages").notice.whole.text).toBe(idea);
    expect(value(book, "onePage").key).toMatchObject({
      kind: "idea",
      text: { whole: { text: idea } },
    });
    expect(value(book, "customerMessages").reply).toMatchObject({
      from: "positioning",
      text: { whole: { text: TEA_STATEMENT } },
    });
    expect(must(value(book, "socialPosts").second).whole.text).not.toBe("");
    expect(value(book, "socialPosts").third).toBeNull();
  });

  it("say who made them, and that rules worked the icons out", () => {
    for (const id of USED) expect(sheet(book, id).by, id).toBe("own");
    expect(sheet(book, "icons")).toMatchObject({ by: "rules", mark: null, logoArt: null });
  });

  it("name the logo where it stands, and never on the icons or the contents", () => {
    for (const id of [...USED, "onePage"] as const) {
      expect(sheet(book, id).logoArt, id).not.toBeNull();
    }
    expect(sheet(book, "contents").logoArt).toBeNull();
  });

  it("ask for the core idea, and the icons for the colour, and are not printed", () => {
    const bare = bookOf(BARE);
    for (const id of [...USED, "onePage"] as const) {
      expect(sheet(bare, id), id).toMatchObject({ value: null, opens: "core-idea" });
    }
    expect(sheet(bare, "icons")).toMatchObject({ value: null, opens: "color" });
    const inUse = BOOK_PAGES.filter((p) => p.section === "inUse").map((p) => p.id);
    expect(inUse).toHaveLength(6);
    expect(bare.print.filter((id) => inUse.includes(id))).toEqual([]);
  });

  it("rest on the positioning only while it stands on them whole", () => {
    const waiting = (positioning: string) =>
      changed("positioning", (held) => {
        standing({ is: "changed" })(held);
        held.statement = { ...(held.statement as object), text: positioning };
      });
    for (const id of ["customerMessages", "sampleSite"] as const) {
      expect(sheet(waiting(TEA_STATEMENT), id), id).toMatchObject({ mark: "check" });
      const long = waiting(TEA_STATEMENT.repeat(3));
      expect(sheet(long, id), id).toMatchObject({ mark: null, waitsFor: [] });
      expect(must(sheet(long, id).row).cut, id).toBe(false);
    }
  });

  it("have a symbol only with a picked logo that has one", () => {
    for (const id of USED) expect(value(book, id).symbolic, id).toBe(true);
    const noLogo = changed("logo-mark", (held) =>
      Object.assign(held, { round: null, pick: null, drafted: null }),
    );
    for (const id of USED) expect(value(noLogo, id).symbolic, id).toBe(false);
    expect(sheet(noLogo, "mainPicture").logoArt).toBeNull();
    const nameAlone = structuredClone(TEA);
    must(nameAlone.logo?.picked).frame.logoType = "wordmark";
    for (const id of USED) expect(value(bookOf(nameAlone), id).symbolic, id).toBe(false);
  });

  it("give the brand's own values and typefaces on one page", () => {
    const page = value(book, "onePage");
    expect(must(page.colours[0])).toMatchObject({ hex: "#5A7D61", roles: ["main"] });
    expect(page.colours.flatMap((colour) => colour.roles)).toEqual([
      "main",
      "text",
      "onDark",
      "background",
    ]);
    expect(must(page.faces).map((f) => f.role)).toEqual(["heading", "body"]);
    expect(page.sample).toBe("กขค Aa 123");
  });

  it("give the grounds of their corners", () => {
    const { theme } = book;
    expect(sheet(book, "mainPicture").corners).toEqual(sheet(book, "sampleSite").corners);
    expect(theme.signature).toBe("#5A7D61");
    expect(sheet(book, "onePage").corners).toEqual(["signature", "canvas", "signature", "canvas"]);
    expect(new Set(sheet(book, "socialPosts").corners)).toEqual(new Set(["canvas"]));
    expect(new Set(sheet(book, "icons").corners)).toEqual(new Set(["dark"]));
    expect(new Set(sheet(book, "customerMessages").corners)).toEqual(new Set(["dark"]));
    expect(new Set(sheet(book, "mainPicture").corners)).toEqual(new Set(["signature"]));
  });
});

describe("F1: the sources name no part that its page still asks for", () => {
  it("leaves the architecture out until page 5 tells it, while the question is open", () => {
    const book = bookOf(STALL_DRAFTS);
    expect(value(book, "name").architecture).toBeNull();
    const parts = book.sources.flatMap((g) => g.parts);
    expect(parts.map((p) => p.node)).not.toContain("architecture");
    expect(parts).toContainEqual({ node: "name", page: sheet(book, "name").n });
    expect(book.sources.flatMap((g) => g.ids)).not.toContain("architecture-derive-1");
  });

  it("names it once page 5 tells it", () => {
    const book = bookOf(TEA);
    expect(value(book, "name").architecture).not.toBeNull();
    expect(book.sources.flatMap((g) => g.parts.map((p) => p.node))).toContain("architecture");
  });
});
