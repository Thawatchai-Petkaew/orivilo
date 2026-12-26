import { describe, expect, it, vi } from "vitest";
import {
  BOOK_NODES_OF,
  BOOK_PAGE_IDS,
  brandBookOf,
  type BrandBook,
  type BookPage,
  type BookPageId,
  type BookValue,
} from "./brand-book";
import type { BookNode } from "./book-pages";
import {
  CLINIC,
  savedOf,
  STALL_DRAFTS,
  STALL_INTAKE,
  STALL_NAME,
  STALL_STATEMENT,
  stallBrandDraft,
  stallPositioningDraft,
  TEA,
  TEA_INTAKE,
  TEA_NAME,
  TEA_STATEMENT,
} from "./brand-book-fixtures";
import { at, entry, NO_COLOUR, project, SKIPPED_STEPS, STALE } from "./guidebook-fixtures";
import { BUSINESS_READ_MODEL, modelReading, readBusiness } from "./read";
import {
  FIXTURE_ANSWER,
  FIXTURE_INTAKE,
  FIXTURE_INTAKE_ID,
  FIXTURE_SAVED_AT,
} from "./read-fixtures";
import { storedIntakeSchema } from "./intake";
import { toBusinessView, type BusinessView, type SavedBusiness } from "./view";

// ORV-361 task B1: design sections 2, 3, 6 and 14, the data half of rows 1, 3, 5, 7, 8, 11, 12.

/** A value the test needs; a missing one fails it with a line of its own. */
function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("the value is missing");
  return value;
}

const bookOf = (saved: SavedBusiness): BrandBook => brandBookOf(toBusinessView(saved));
const page = (book: BrandBook, id: BookPageId): BookPage =>
  must(book.pages.find((p) => p.id === id));
const value = <I extends BookValue["page"]>(book: BrandBook, id: I) => {
  const found = page(book, id).value;
  if (found === null) throw new Error(`no value on ${id}`);
  return found as Extract<BookValue, { page: I }>;
};
const marks = (book: BrandBook) => Object.fromEntries(book.pages.map((p) => [p.id, p.mark]));

const MARKABLE = BOOK_PAGE_IDS.filter((id) => id !== "business" && id !== "sources");

describe("the 12 pages", () => {
  it("are in order, with their codes and chapters", () => {
    expect(bookOf(TEA).pages.map((p) => [p.n, p.id, p.code, p.chapter])).toEqual([
      [1, "cover", null, null],
      [2, "idea", "1.1", "brand"],
      [3, "business", "1.2", "brand"],
      [4, "positioning", "1.3", "brand"],
      [5, "personality", "1.4", "brand"],
      [6, "logo", "2.1", "logo"],
      [7, "grounds", "2.2", "logo"],
      [8, "palette", "3.1", "colour"],
      [9, "pairs", "3.2", "colour"],
      [10, "faces", "4.1", "type"],
      [11, "atWork", "4.2", "type"],
      [12, "sources", null, null],
    ]);
  });

  it("rest on the nodes of section 2, and 2.2 on the logo only", () => {
    expect(BOOK_NODES_OF).toEqual({
      cover: ["name"],
      idea: ["core-idea"],
      business: [],
      positioning: ["positioning", "architecture"],
      personality: ["identity-frame"],
      logo: ["logo-mark", "logo-type"],
      grounds: ["logo-mark"],
      palette: ["color"],
      pairs: ["color"],
      faces: ["typography"],
      atWork: ["typography", "core-idea", "positioning"],
      sources: [],
    });
  });

  it("has no mark, no button and a maker on every page of the settled brand", () => {
    const book = bookOf(TEA);
    for (const p of book.pages) {
      expect(p, p.id).toMatchObject({ mark: null, waitsFor: [], opens: null });
      if (p.id !== "sources") expect(p.by, p.id).not.toBeNull();
    }
    expect(book.name).toBe(TEA_NAME);
    expect(Object.fromEntries(book.pages.map((p) => [p.id, p.by]))).toEqual({
      cover: "own",
      idea: "own",
      business: "own",
      positioning: "own",
      personality: "own",
      logo: "picked",
      grounds: "picked",
      palette: "choice",
      pairs: "choice",
      faces: "rules",
      atWork: "rules",
      sources: null,
    });
  });

  it("is worked out the same twice, and changes nothing in the view", () => {
    const view = toBusinessView(TEA);
    const before = JSON.stringify(view);
    expect(brandBookOf(view)).toEqual(brandBookOf(view));
    expect(JSON.stringify(view)).toBe(before);
  });
});

/** The settled view with one node changed, so every state is tried on every page. */
function changed(node: BookNode, change: (held: Record<string, unknown>) => void): BrandBook {
  const view = structuredClone(toBusinessView(TEA)) as BusinessView;
  const held =
    node === "positioning" ? view.positioning : view.foundation.find((n) => n.id === node);
  change(held as unknown as Record<string, unknown>);
  return brandBookOf(view);
}
const standing = (patch: Record<string, unknown>) => (held: Record<string, unknown>) => {
  held.standing = { ...(held.standing as object), ...patch };
};

describe("the states of section 3, on every page that has them", () => {
  const cases = MARKABLE.flatMap((id) => BOOK_NODES_OF[id].map((node) => [id, node] as const));

  it.each(cases)("%s: %s out of date says check again and opens it", (id, node) => {
    const found = page(changed(node, standing({ is: "changed" })), id);
    expect(found).toMatchObject({ mark: "check", opens: node });
    expect(found.by).not.toBeNull();
  });

  it.each(cases)("%s: %s as a draft says so and names it", (id, node) => {
    const found = page(changed(node, standing({ is: "draft" })), id);
    expect(found.mark).toBe("draft");
    expect(found.waitsFor).toEqual([node]);
    expect(found.opens).toBe(node);
  });

  it.each(cases)("%s: %s with a gate not agreed is a draft, gates first", (id, node) => {
    const book = changed(node, standing({ is: "draft", waitsFor: ["positioning"] }));
    const found = page(book, id);
    expect(found.mark).toBe("draft");
    expect(found.waitsFor[0]).toBe("positioning");
    expect(found.opens).toBe("positioning");
  });

  it.each(cases)("%s: %s resting on a skipped step is a draft", (id, node) => {
    // The positioning node has no such list: nothing is before it.
    if (node === "positioning") return;
    const found = page(
      changed(node, (held) => (held.restsOn = ["positioning"])),
      id,
    );
    expect(found).toMatchObject({ mark: "draft", waitsFor: ["positioning"] });
  });

  it("names the gates before the other drafts, positioning first", () => {
    const view = structuredClone(toBusinessView(TEA));
    view.positioning.standing = { ...view.positioning.standing, is: "draft" };
    for (const node of view.foundation) {
      if (node.id === "core-idea" || node.id === "typography") {
        node.standing = { ...node.standing, is: "draft" };
      }
    }
    expect(page(brandBookOf(view), "atWork").waitsFor).toEqual([
      "positioning",
      "core-idea",
      "typography",
    ]);
  });

  it("puts out of date before draft", () => {
    const view = structuredClone(toBusinessView(TEA));
    view.positioning.standing = { ...view.positioning.standing, is: "draft" };
    const idea = must(view.foundation.find((n) => n.id === "core-idea"));
    idea.standing = { ...idea.standing, is: "changed", waitsFor: ["positioning"] };
    const found = page(brandBookOf(view), "atWork");
    expect(found).toMatchObject({ mark: "check", opens: "core-idea" });
    expect(found.waitsFor).toEqual(["positioning"]);
  });

  /** What takes each page's main value away. */
  const emptied: Array<[BookPageId, BookNode, (held: Record<string, unknown>) => void]> = [
    ["cover", "name", (h) => Object.assign(h, { name: null, drafted: null })],
    ["idea", "core-idea", (h) => Object.assign(h, { statement: null, options: null })],
    ["positioning", "positioning", (h) => Object.assign(h, { statement: null, options: null })],
    ["personality", "identity-frame", (h) => Object.assign(h, { axes: null, draft: null })],
    ["logo", "logo-mark", (h) => Object.assign(h, { pick: null, drafted: null })],
    ["grounds", "logo-mark", (h) => Object.assign(h, { pick: null, drafted: null })],
    ["palette", "color", (h) => (h.carried = null)],
    ["pairs", "color", (h) => (h.carried = null)],
    ["faces", "typography", (h) => Object.assign(h, { faces: null, drafted: null })],
    ["atWork", "typography", (h) => Object.assign(h, { faces: null, drafted: null })],
  ];

  it.each(emptied)("%s: with no value is not yet, with no foot line", (id, node, take) => {
    const found = page(changed(node, take), id);
    expect(found).toMatchObject({
      mark: "open",
      by: null,
      waitsFor: [],
      opens: node,
      value: null,
    });
  });

  it.each(emptied.filter(([, node]) => node !== "logo-mark" && node !== "color"))(
    "%s: skipped says skipped",
    (id, node, take) => {
      const book = changed(node, (h) => {
        take(h);
        if (node === "positioning") h.skipped = true;
        else h.result = { ...(h.result as object), status: "open", skipped: true };
      });
      expect(page(book, id)).toMatchObject({ mark: "skipped", by: null, value: null, opens: node });
    },
  );

  it("shows no value of a skipped positioning, even with a draft at hand", () => {
    const book = bookOf(
      savedOf({
        name: STALL_NAME,
        intake: STALL_INTAKE,
        positioningDraft: stallPositioningDraft,
        brandDraft: stallBrandDraft,
      }),
    );
    expect(value(book, "positioning").statement.text).toBe(STALL_STATEMENT);
    const skipped = changed("positioning", (h) =>
      Object.assign(h, {
        skipped: true,
        statement: null,
        options: { items: [{ statement: "A" }] },
      }),
    );
    expect(page(skipped, "positioning")).toMatchObject({ mark: "skipped", value: null });
  });

  it("never marks the business page or page 12", () => {
    for (const saved of [TEA, STALL_DRAFTS, CLINIC, SKIPPED_STEPS, STALE, NO_COLOUR]) {
      const book = bookOf(saved);
      expect(page(book, "business")).toMatchObject({ mark: null, waitsFor: [] });
      expect(page(book, "sources")).toMatchObject({
        mark: null,
        by: null,
        waitsFor: [],
        opens: null,
        value: null,
      });
    }
  });
});

describe("a project of drafts", () => {
  const book = bookOf(STALL_DRAFTS);

  it("marks every page but 3 and 12", () => {
    for (const p of book.pages) {
      if (p.id === "business" || p.id === "sources") expect(p.mark, p.id).toBeNull();
      else expect(p.mark, p.id).toBe("draft");
    }
  });

  it("says who made each, and names the gates first", () => {
    expect(page(book, "cover").by).toBe("form");
    expect(page(book, "idea")).toMatchObject({
      by: "ai",
      waitsFor: ["positioning", "core-idea"],
      opens: "positioning",
    });
    expect(page(book, "personality").by).toBe("ai");
    expect(page(book, "personality").waitsFor).toEqual(["positioning", "identity-frame"]);
    expect(page(book, "logo").by).toBe("ai");
    expect(page(book, "palette").by).toBe("ai");
    expect(page(book, "faces").by).toBe("rules");
  });

  it("shows the drafted values", () => {
    expect(value(book, "cover").name.text).toBe(STALL_NAME);
    expect(value(book, "idea").idea.text).toBe("Lunch you can hear");
    expect(value(book, "positioning").statement.text).toBe(STALL_STATEMENT);
    expect(value(book, "personality").words?.map((w) => w.text)).toEqual([
      "Loud,",
      "quick,",
      "generous",
    ]);
    expect(value(book, "logo").draftId).toMatch(/.+/);
  });
});

describe("out of date and skipped, from the engine", () => {
  it("marks a positioning agreed on an older intake", () => {
    expect(marks(bookOf(STALE)).positioning).toBe("check");
  });

  it("marks a logo drawn before the name changed as out of date", () => {
    const later: SavedBusiness = {
      ...TEA,
      foundation: must(TEA.foundation).map((e) =>
        e.node === "name" ? { ...e, payload: { name: "Other" } } : e,
      ),
    } as SavedBusiness;
    expect(page(bookOf(later), "logo")).toMatchObject({ mark: "check", opens: "logo-mark" });
    expect(page(bookOf(later), "grounds").mark).toBe("check");
  });

  it("says skipped for the three skipped steps", () => {
    const book = bookOf(SKIPPED_STEPS);
    expect(marks(book)).toMatchObject({
      idea: "skipped",
      positioning: "skipped",
      personality: "skipped",
    });
  });
});

describe("no colour, no logo, no name (row 8)", () => {
  it("stands the book on the dark ground while there is no colour", () => {
    const book = bookOf(NO_COLOUR);
    expect(book.paint.colour).toBeNull();
    expect(book.paint.flood).toBe(book.paint.dark);
    expect(book.paint.onFlood).toBe("#FFFFFF");
    expect(page(book, "palette")).toMatchObject({ mark: "open", value: null, opens: "color" });
    expect(page(book, "pairs")).toMatchObject({ mark: "open", value: null });
  });

  it("holds no picture while there is no logo", () => {
    const book = bookOf(CLINIC);
    for (const id of ["logo", "grounds"] as const) {
      expect(page(book, id)).toMatchObject({ mark: "open", value: null, opens: "logo-mark" });
    }
  });

  it("asks for the name when the node holds none, and keeps the project's in the folio", () => {
    const long = "x".repeat(120);
    const book = bookOf({
      ...savedOf({ name: long, intake: STALL_INTAKE }),
    });
    expect(page(book, "cover")).toMatchObject({ mark: "open", value: null });
    expect(book.name).toBe(long);
  });
});

describe("the colour pages (row 1)", () => {
  it("give a swatch and hex for light and dark, the text on it and the background", () => {
    const palette = value(bookOf(TEA), "palette");
    const tones = (side: (typeof palette)["light"]) =>
      side.tones.map((t) => [t.code, t.role, t.hex]);
    expect(tones(palette.light)).toEqual([
      ["3.1.1", "main", "#5A7D61"],
      ["3.1.2", "onMain", "#FFFFFF"],
      ["3.1.3", "background", palette.light.ground],
    ]);
    expect(tones(palette.dark)).toEqual([
      // The value for dark grounds (ORV-361 design section 3), with near-black on it.
      ["3.1.4", "main", "#8CAC92"],
      ["3.1.5", "onMain", "#16151D"],
      ["3.1.6", "background", palette.dark.ground],
    ]);
    expect(palette.light.ground).not.toBe(palette.dark.ground);
    expect(palette).toMatchObject({ name: null, reason: null, script: "thai-latin" });
  });

  it("measure the five pairs on the page's own values, cut and not rounded", () => {
    const book = bookOf(TEA);
    const { rows } = value(book, "pairs");
    const paint = book.paint;
    expect(rows.map((r) => [r.code, r.id, r.fg, r.bg])).toEqual([
      ["3.2.1", "onMain", paint.onFlood, "#5A7D61"],
      ["3.2.2", "mainOnWhite", "#5A7D61", "#FFFFFF"],
      ["3.2.3", "mainOnDark", "#8CAC92", paint.dark],
      ["3.2.4", "onBackground", paint.ink, paint.canvas],
      ["3.2.5", "greyOnBackground", paint.grey, paint.canvas],
    ]);
    expect(rows[0]).toMatchObject({ ratio: 4.62, verdict: "all", edge: false });
    expect(rows[1]).toMatchObject({ ratio: 4.62, verdict: "all" });
    expect(rows[2]?.verdict).toBe("all");
  });

  it("use the dark value on dark when the board holds two, and the light one elsewhere", () => {
    const view = structuredClone(toBusinessView(TEA));
    const color = must(view.foundation.find((n) => n.id === "color"));
    if (color.id !== "color") throw new Error("no colour");
    color.carried = {
      ...must(color.carried),
      palette: { signature: { light: "#5A7D61", dark: "#8FB596" } },
    } as typeof color.carried;
    const book = brandBookOf(view);
    expect(value(book, "palette").dark.tones[0]?.hex).toBe("#8FB596");
    expect(value(book, "pairs").rows.map((r) => r.id === "mainOnDark" && r.fg)).toContain(
      "#8FB596",
    );
    expect(value(book, "pairs").rows[1]?.fg).toBe("#5A7D61");
    expect(book.paint.flood).toBe("#5A7D61");
  });

  it("show the name and the reason when the board holds them", () => {
    const view = structuredClone(toBusinessView(TEA));
    const color = must(view.foundation.find((n) => n.id === "color"));
    if (color.id !== "color") throw new Error("no colour");
    color.carried = {
      ...must(color.carried),
      name: "Leaf",
      reason: "Stand-in",
    } as typeof color.carried;
    const palette = value(brandBookOf(view), "palette");
    expect([palette.name?.text, palette.reason?.text]).toEqual(["Leaf", "Stand-in"]);
  });

  it("takes the greys and the background of the brand's personality", () => {
    const book = bookOf(TEA);
    const color = must(toBusinessView(TEA).foundation.find((n) => n.id === "color"));
    if (color.id !== "color") throw new Error("no colour");
    expect(color.decisions?.neutral?.value).toBe("warm");
    expect(book.paint).toMatchObject({ ink: "#1C1915", grey: "#5E5850", canvas: "#F6F3EE" });
  });
});

describe("the type pages", () => {
  it("have one row for each family, with the sample of the scripts the brand writes in", () => {
    expect(value(bookOf(TEA), "faces")).toMatchObject({
      alone: false,
      rows: [
        { code: "4.1.1", face: "anuphan", role: "headingThai", sample: "thai" },
        { code: "4.1.2", face: "sarabun", role: "readingThai", sample: "thai" },
        { code: "4.1.3", face: "inter", role: "latin", sample: "latin" },
      ],
    });
  });

  const scripts = (answer: "thai" | "latin") =>
    value(
      bookOf({
        ...TEA,
        foundation: must(TEA.foundation).map((e) =>
          e.node === "typography" ? { ...e, payload: { scripts: answer } } : e,
        ),
      }),
      "faces",
    );

  it("give a brand of one script a sample in that script", () => {
    expect(scripts("thai").rows.map((r) => [r.face, r.sample])).toEqual([
      ["anuphan", "thaiOnly"],
      ["sarabun", "thaiOnly"],
    ]);
    expect(scripts("latin")).toMatchObject({
      alone: true,
      rows: [{ code: "4.1.1", face: "inter", role: "latinOnly", sample: "latin" }],
    });
  });

  it("set the brand's own words in four sizes", () => {
    const at = value(bookOf(TEA), "atWork");
    expect(at.headline?.text).toBe("เช้าที่ไม่ต้องรีบ");
    expect(at.subheading?.text).toBe(TEA_STATEMENT);
    expect(at.reading?.text).toBe(TEA_INTAKE.idea);
    expect(at.small?.text).toBe(TEA_INTAKE.industry);
    expect(must(at.headline).size).toBeGreaterThan(must(at.subheading).size);
  });
});

describe("the business page (row 5)", () => {
  it("shows the person's own words, and nothing where nothing was given", () => {
    const book = bookOf(CLINIC);
    const business = value(book, "business");
    expect(business.offer?.text).toBe(
      "กายภาพบำบัดหลังผ่าตัดเข่าและสะโพก นัดเป็นรายคน ครั้งละหนึ่งชั่วโมง",
    );
    expect(business.problem).toBeNull();
    expect(business.alternatives).toBeNull();
    expect(business.website).toBeNull();
    expect(page(book, "business").opens).toBe("audience");
  });

  it("opens the node of the first empty part, in the order of the parts", () => {
    const opens = (leave: string[]) => {
      const intake = Object.fromEntries(
        Object.entries(TEA_INTAKE).filter(([key]) => !leave.includes(key)),
      );
      return page(bookOf(savedOf({ name: TEA_NAME, intake })), "business").opens;
    };
    expect(opens(["customers"])).toBe("audience");
    expect(opens(["competitors"])).toBe("competitive-frame");
    expect(opens(["value"])).toBe("positioning");
    expect(opens(["industry"])).toBe("situation");
    expect(opens(["industry", "value"])).toBe("positioning");
    expect(opens([])).toBeNull();
  });

  it("holds the website only when it was given, as plain text", () => {
    const book = bookOf(
      savedOf({
        name: TEA_NAME,
        intake: { ...TEA_INTAKE, website: "https://example.test/" },
      }),
    );
    expect(value(book, "business").website?.text).toBe("https://example.test/");
  });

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
    expect(brandBookOf(view)).toEqual(bookOf(without));
  });
});

describe("the other pages", () => {
  it("give positioning its architecture line", () => {
    expect(value(bookOf(TEA), "positioning").architecture).toBe("single");
    const many = bookOf({
      ...TEA,
      foundation: must(TEA.foundation).map((e) =>
        e.node === "architecture" ? { ...e, payload: { subBrands: true } } : e,
      ),
    });
    expect(value(many, "positioning").architecture).toBe("notInVersion");
    // Drafted while nothing is answered, and gone only when neither holds one.
    expect(value(bookOf(project("agreed", [])), "positioning").architecture).toBe("single");
    const none = changed("architecture", (h) =>
      Object.assign(h, { subBrands: null, value: null, drafted: null }),
    );
    expect(value(none, "positioning").architecture).toBeNull();
  });

  it("gives the personality its five scales, the leaning end bold", () => {
    const personality = value(bookOf(TEA), "personality");
    expect(personality.sentence).toBeNull();
    expect(personality.words?.map((w) => w.text)).toEqual(["สงบ", "จริงใจ", "สดชื่น"]);
    expect(personality.never?.text).toBe("เร่งรีบ หรือขายของเก่ง");
    expect(personality.scales.map((s) => [s.axis, s.point, s.bold])).toEqual(
      ["playful", "expressive", "structured", "warm", "premium"].map((axis) => [axis, 4, "high"]),
    );
  });

  it("makes the low end bold at points 1 and 2, and neither end at 3", () => {
    const view = structuredClone(toBusinessView(TEA));
    const identity = must(view.foundation.find((n) => n.id === "identity-frame"));
    if (identity.id !== "identity-frame") throw new Error("no personality");
    identity.axes = must(identity.axes).map((a, i) => ({
      ...a,
      point: ([1, 2, 3, 4, 5] as const)[i] ?? 3,
    }));
    expect(value(brandBookOf(view), "personality").scales.map((s) => s.bold)).toEqual([
      "low",
      "low",
      null,
      "high",
      "high",
    ]);
  });

  it("gives the logo pages the draft, its model and the logo type", () => {
    const book = bookOf(TEA);
    const logo = value(book, "logo");
    expect(logo).toMatchObject({ logoType: "symbol-plus-name" });
    expect(value(book, "grounds")).toMatchObject({
      draftId: logo.draftId,
      modelId: logo.modelId,
      darkEdge: false,
    });
  });
});

describe("the lines each text may take on the sheet", () => {
  it("are three for the subheading, four in the column and two for the website", () => {
    const book = bookOf({
      ...TEA,
      intake: { ...TEA.intake, website: "https://example.test/" },
    });
    expect(value(book, "atWork")).toMatchObject({
      subheading: { size: 30, maxLines: 3 },
      reading: { size: 22, maxLines: 2 },
      small: { size: 18, maxLines: 1 },
    });
    expect(value(book, "idea").remember).toMatchObject({ size: 22, maxLines: 4 });
    expect(value(book, "personality").never).toMatchObject({ size: 22, maxLines: 4 });
    expect(value(book, "business")).toMatchObject({
      industry: { size: 22, maxLines: 2 },
      website: { size: 22, maxLines: 2 },
    });
    // With no website the business type has the column's four lines.
    expect(value(bookOf(TEA), "business").industry).toMatchObject({ maxLines: 4 });
  });

  it("counts the lines of page 4.2 beside its labels, in 464 units", () => {
    // About 100 letters: two or three lines of 664 units at 30, four of 464.
    const statement =
      "We bake bread for the street every single morning and we hand it over while it is still warm, friend";
    const view = structuredClone(toBusinessView(TEA));
    view.positioning.statement = { ...must(view.positioning.statement), text: statement };
    expect(value(brandBookOf(view), "atWork").subheading).toMatchObject({ cut: true, maxLines: 3 });
  });

  it("counts running Thai piece by piece, as the page may break it", () => {
    const found = value(bookOf(TEA), "atWork");
    // phrase-first-2: the pieces take a fourth line where single words took three.
    expect(found.subheading).toMatchObject({ cut: true, maxLines: 3 });
    expect(found.reading).toMatchObject({ cut: false });
  });

  it("are two for the colour's name and four for its reason", () => {
    const view = structuredClone(toBusinessView(TEA));
    const color = must(view.foundation.find((n) => n.id === "color"));
    if (color.id !== "color") throw new Error("no colour");
    color.carried = {
      ...must(color.carried),
      name: "Leaf",
      reason: "Stand-in",
    } as typeof color.carried;
    expect(value(brandBookOf(view), "palette")).toMatchObject({
      name: { maxLines: 2 },
      reason: { maxLines: 4 },
    });
  });
});

describe("page 12, where this came from (row 7)", () => {
  const parts = (book: BrandBook) =>
    book.makers.map((m) => [m.by, m.parts.map((p) => `${p.node} ${p.page}`)]);

  it("groups the parts by who made them, each with its page", () => {
    expect(parts(bookOf(TEA))).toEqual([
      ["own", ["name 1", "core-idea 2", "answers 3", "positioning 4", "identity-frame 5"]],
      ["choice", ["color 8"]],
      ["picked", ["logo-mark 6"]],
      ["rules", ["architecture 4", "logo-type 6", "typography 10"]],
    ]);
  });

  it("holds the form's name, the drafts and what is not there", () => {
    expect(parts(bookOf(STALL_DRAFTS))).toEqual([
      ["own", ["answers 3"]],
      ["form", ["name 1"]],
      ["ai", ["core-idea 2", "positioning 4", "identity-frame 5", "logo-mark 6", "color 8"]],
      ["rules", ["architecture 4", "logo-type 6", "typography 10"]],
    ]);
    // The clinic has no logo yet; its logo type is worked out from the name.
    expect(parts(bookOf(CLINIC)).at(-1)).toEqual([null, ["logo-mark 6"]]);
  });

  it("gives a colour a model offered that model's id, and no rule id", () => {
    const view = structuredClone(toBusinessView(TEA));
    const color = must(view.foundation.find((n) => n.id === "color"));
    if (color.id !== "color") throw new Error("no colour");
    color.carried = {
      ...must(color.carried),
      from: "picked",
      modelId: "stand-in/colour",
    } as unknown as typeof color.carried;
    const group = must(brandBookOf(view).makers.find((m) => m.by === "picked"));
    expect(group.parts.map((p) => p.node)).toEqual(["logo-mark", "color"]);
    expect(group.ids).toContain("stand-in/colour");
    expect(group.ids.filter((id) => id.startsWith("color."))).toEqual([]);
  });

  it("lists the rules of a colour the rules decided", () => {
    // The rules decide a colour only against the competitors' colours, with no offer (ORV-363).
    const rules = bookOf({
      ...STALL_DRAFTS,
      colorDraft: null,
      foundation: [
        entry({
          id: "bb-lineup",
          node: "competitive-frame",
          kind: "lineup",
          payload: { lineup: [{ name: "Rival", hex: "#2B6CB0" }] },
          createdAt: at,
        }),
      ],
    }).makers.find((m) => m.by === "rules");
    expect(must(rules).ids.some((id) => id.startsWith("color."))).toBe(true);
  });

  it("lists rule ids and model ids with the groups of drafts and rules only", () => {
    const tea = bookOf(TEA).makers;
    expect(tea.find((m) => m.by === "own")?.ids).toEqual([]);
    expect(tea.find((m) => m.by === "choice")?.ids).toEqual([]);
    expect(tea.find((m) => m.by === "rules")?.ids).toContain("typography-node-1");
    expect(tea.find((m) => m.by === "rules")?.ids).toContain("logo-type-1");
    const stall = bookOf(STALL_DRAFTS).makers;
    expect(stall.find((m) => m.by === "ai")?.ids).toContain("stand-in/drafter");
    const drafted = must(stall.find((m) => m.by === "ai")).ids;
    expect(new Set(drafted).size).toBe(drafted.length);
    expect(stall.find((m) => m.by === "rules")?.ids.length).toBeGreaterThan(2);
  });
});
