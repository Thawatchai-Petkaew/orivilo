import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  type BookHeld,
  bookCustomerMessagesOf,
  bookLineOf,
  bookMainPictureOf,
  bookOnePageOf,
  bookPersonalityIn,
  bookSampleSiteOf,
  bookSocialPostsOf,
  type BookUse,
  BOOK_USE_BOXES,
  bookUsePaintOf,
} from "./book-in-use";
import { bookLeadOf, bookSetLinesOf, bookWidthOf, type BookText } from "./book-fit";
import { BOOK_SMALL_MIN, BOOK_WHITE, bookContrast, bookThemeOf } from "./book-paint";

// ORV-377 design sections 1 and 2: the lines, the pictures and the paints of the pages of chapter 04.

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("the value is missing");
  return value;
}

const NAME = "หมอกเช้า";
const IDEA = "เช้าบนดอย บนโต๊ะทำงาน";
const POSITIONING =
  "สำหรับคนทำงานที่อยากพักโดยไม่ต้องลุกไปไหน หมอกเช้าคือชาใบเต็มจากไร่เดียว ที่ชงเย็นได้ใน 5 นาที";
const themeOf = (hex: string, dark = hex) => bookThemeOf({ light: hex, dark }, "warm", "soft");
const GREEN = themeOf("#5A7D61", "#8CAC92");
const PALE = themeOf("#BFDDF0");

const USE: BookUse = {
  name: NAME,
  symbolic: true,
  theme: GREEN,
  idea: IDEA,
  positioning: POSITIONING,
  personality: "สงบ, จริงใจ, สดชื่น",
  pictures: null,
  words: null,
};
const use = (patch: Partial<BookUse> = {}): BookUse => ({ ...USE, ...patch });
const words = (
  messages: string[],
  samples: { doubt: string | null; hello: string | null } = { doubt: null, hello: null },
) => ({ messages, samples });
const textOf = (held: BookHeld | null | undefined) => must(held).whole.text;
const LONG = "น้ำซุปเคี่ยวข้ามคืน ".repeat(15).trim();
const LONG_EN = "Slow noodles by the canal ".repeat(12).trim();

describe("book-line-1", () => {
  const thirty = "a".repeat(30);
  it("takes the first message of 30 letters or less", () => {
    expect(bookLineOf(words(["b".repeat(31), thirty, "short"]), IDEA)).toBe(thirty);
  });
  it("counts no mark over or under a Thai letter", () => {
    // 30 letters with a mark on each.
    const marked = "กี่".repeat(30);
    expect(bookLineOf(words([marked, "สั้น"]), IDEA)).toBe(marked);
  });
  it("takes the shortest when all are longer", () => {
    const messages = ["c".repeat(50), "d".repeat(31), "e".repeat(40)];
    expect(bookLineOf(words(messages), IDEA)).toBe(messages[1]);
  });
  it("takes the core idea with no messages, and is null with none", () => {
    expect(bookLineOf(words([]), IDEA)).toBe(IDEA);
    expect(bookLineOf(null, IDEA)).toBe(IDEA);
    expect(bookLineOf(null, null)).toBeNull();
  });
});

describe("cut-1", () => {
  it("shows a text that fits as it is", () => {
    const { line } = must(bookMainPictureOf(USE));
    expect(line.short).toBeNull();
    expect(line.whole).toMatchObject({ text: IDEA, cut: false });
  });

  it.each([
    ["Thai", LONG],
    ["English", LONG_EN],
  ])("ends a %s text that is too long after a whole word, as late as it can", (_, idea) => {
    const { line } = must(bookSocialPostsOf(use({ idea })));
    const short = must(line.short).text;
    expect(line.whole).toMatchObject({ text: idea, cut: true });
    expect(must(line.short).cut).toBe(false);
    expect(short).toMatch(/[^\s,.]…$/);
    const kept = short.slice(0, -1);
    expect(idea.startsWith(kept)).toBe(true);
    // A word ends where the text goes on with another.
    const words = [...new Intl.Segmenter("th", { granularity: "word" }).segment(idea)];
    expect(words.map((w) => w.index)).toContain(kept.length);
    const [last = 0] = words.map((w) => w.index).filter((at) => at > kept.length + 1);
    expect(last).toBeGreaterThan(0);
    const { post } = BOOK_USE_BOXES;
    const size = must(post.steps.at(-1));
    const set = must(line.short);
    expect(set.size).toBe(size);
    const lines = bookSetLinesOf(set, post.width);
    expect(lines).toBe(Math.floor(post.height / (bookLeadOf(short) * size)));
  });

  it("drops the comma it would end on", () => {
    const { line } = must(bookSocialPostsOf(use({ idea: "Noodles, broth, ".repeat(18).trim() })));
    expect(must(line.short).text).toMatch(/[a-z]…$/);
  });

  it("gives no short text where the first word is wider than the room", () => {
    const { names } = must(bookCustomerMessagesOf(use({ name: "W".repeat(60) })));
    expect(names.tab).toMatchObject({ short: null, whole: { cut: true } });
  });

  it("holds a name on one line, and a long one ends with …", () => {
    const name = "ร้านก๋วยเตี๋ยวเรือโบราณสูตรคุณยายริมคลองบางกอกน้อยสาขาสอง";
    const { names } = must(bookCustomerMessagesOf(use({ name })));
    for (const [held, size, width, face] of [
      [names.notice, 21, 354, "readingBold"],
      [names.tab, 18, 360, "reading"],
    ] as const) {
      const short = must(held.short);
      expect(short.text).toMatch(/…$/);
      expect(short).toMatchObject({ size, maxLines: 1, cut: false });
      expect(bookWidthOf(short.text, face) * size).toBeLessThanOrEqual(width);
      expect(bookWidthOf(short.text, face) * size).toBeGreaterThan(width * 0.6);
    }
    expect(names.tab.whole.lang).toBe("th");
    const own = must(bookCustomerMessagesOf(use({ name: "Night Desk" }))).names;
    expect(own.tab).toMatchObject({ short: null, whole: { lang: "en", cut: false } });
    const { head } = must(bookSampleSiteOf(use({ name }))).names;
    expect(head.whole.size).toBe(29);
  });

  it("keeps a word with a hyphen whole outside Thai", () => {
    const { line } = must(bookMainPictureOf(use({ idea: "Hands-on one-off repairs" })));
    const kept = line.whole.runs.flat().filter((run) => run.keep);
    expect(kept.map((run) => run.text)).toEqual(["Hands-on", "one-off"]);
    expect(line.whole.runs.flat().every((run) => run.text !== "")).toBe(true);
    expect(
      line.whole.runs
        .flat()
        .map((run) => run.text)
        .join(""),
    ).toBe("Hands-on one-off repairs");
  });
});

describe("the words of the personality", () => {
  const { half, second } = BOOK_USE_BOXES;
  const runs = (set: BookText) => set.runs.flat().filter((run) => run.keep);

  it("has a space between Thai words", () => {
    expect(textOf(bookPersonalityIn("สงบ, จริงใจ, สดชื่น", half, NAME))).toBe("สงบ จริงใจ สดชื่น");
  });
  it("has a comma between the words of any other script, and each phrase whole", () => {
    const { whole, short } = bookPersonalityIn("Calm, Good with people, Exact", half, NAME);
    expect(whole).toMatchObject({ text: "Calm, Good with people, Exact", cut: false, size: 27 });
    expect(runs(whole).map((run) => run.text)).toEqual(["Calm,", "Good with people,", "Exact"]);
    expect(short).toBeNull();
  });
  it("takes a smaller step for a phrase that is wider than its line", () => {
    const { whole } = bookPersonalityIn("Open to change, Calm, Exact", second, NAME);
    expect(whole.size).toBeLessThan(second.steps[0]);
    const line = bookWidthOf("Open to change,", "heading") * whole.size;
    expect(line).toBeLessThanOrEqual(second.width);
    expect(must(whole.phoneSize)).toBeLessThanOrEqual(second.phoneSteps[0]);
    const phone = bookWidthOf("Open to change,", "heading") * must(whole.phoneSize);
    expect(phone).toBeLessThanOrEqual(second.phoneWidth);
  });
  it("takes a smaller step where the lines stand higher than the room", () => {
    const low = bookPersonalityIn(
      "Open to change, Good with people, Calm",
      { ...half, height: 60 },
      NAME,
    );
    expect(low.whole.size).toBeLessThan(half.steps[0]);
    expect(runs(low.whole)).toHaveLength(3);
  });
  it("lets go of the phrases where none of the steps holds them", () => {
    const wide = "Good with people, Open to change, Exact";
    const { whole, short } = bookPersonalityIn(wide, { ...second, height: 40 }, NAME);
    expect(whole).toMatchObject({ text: wide, cut: true });
    expect(must(short).text).toMatch(/[a-z]…$/);
  });
  it("leaves a sentence as it is", () => {
    const sentence = "Loud and kind and quick to laugh at itself when the wok catches fire";
    expect(textOf(bookPersonalityIn(sentence, half, NAME))).toBe(sentence);
  });
});

describe("the paints", () => {
  it.each(["#5A7D61", "#FF6A00", "#BFDDF0", "#E53935", "#1B2A4A", "#FFF6CC", "#777777", "#111111"])(
    "reads on every ground made from %s",
    (hex) => {
      const theme = themeOf(hex);
      const paint = bookUsePaintOf(theme);
      expect(bookContrast(paint.greyOnCard, paint.card)).toBeGreaterThanOrEqual(BOOK_SMALL_MIN);
      expect(bookContrast(paint.greyOnBar, paint.bar)).toBeGreaterThanOrEqual(BOOK_SMALL_MIN);
      // The colour runs away from the light of its ink: words read no worse, or far over the floor.
      expect(bookContrast(theme.onSignature, paint.far)).toBeGreaterThanOrEqual(
        Math.min(7, bookContrast(theme.onSignature, theme.signature)),
      );
      expect(paint.far).not.toBe(theme.signature);
    },
  );
  it("steps to the ink where the quiet one does not read", () => {
    const theme = { ...GREEN, grey: "#999999", greyOnDark: "#444444" };
    expect(bookUsePaintOf(theme)).toMatchObject({
      greyOnBar: theme.ink,
      greyOnCard: theme.onDark,
    });
    expect(bookUsePaintOf(GREEN)).toMatchObject({
      greyOnBar: GREEN.grey,
      greyOnCard: GREEN.greyOnDark,
    });
  });
  it("lightens the card, and darkens the bar with its dots darker still", () => {
    const { card, bar, dot } = bookUsePaintOf(GREEN);
    expect(bookContrast(BOOK_WHITE, card)).toBeLessThan(bookContrast(BOOK_WHITE, GREEN.dark));
    expect(bookContrast(GREEN.canvas, bar)).toBeGreaterThan(1);
    expect(bookContrast(GREEN.canvas, dot)).toBeGreaterThan(bookContrast(GREEN.canvas, bar));
  });
});

const PICTURES = [{ pictureId: "one" }, { pictureId: "two" }, { pictureId: "three" }];

describe("37, the main picture", () => {
  it("has the core idea over the colour with no mood board and no brand words", () => {
    const page = must(bookMainPictureOf(USE));
    expect(page).toMatchObject({ page: "mainPicture", picture: null, symbolic: true });
    expect(textOf(page.line)).toBe(IDEA);
    expect(page.nameSet.text).toBe(NAME);
  });
  it("keeps the line beside the symbol, and over the page with a picture or no symbol", () => {
    const idea = "Slow noodles by the old canal";
    const beside = must(bookMainPictureOf(use({ idea }))).line.whole;
    expect(bookSetLinesOf(beside, 620) * bookLeadOf(idea) * beside.size).toBeLessThanOrEqual(352);
    const wide = LONG_EN.slice(0, 77);
    const size = (patch: Partial<BookUse>) =>
      must(bookMainPictureOf(use({ idea: wide, ...patch }))).line.whole.size;
    expect(size({ symbolic: false })).toBeGreaterThan(size({}));
    expect(size({ pictures: PICTURES })).toBe(size({ symbolic: false }));
  });
  it("has the first picture and the line of the brand words when they are there", () => {
    const page = must(bookMainPictureOf(use({ pictures: PICTURES, words: words(["ชงเย็นได้"]) })));
    expect(page.picture).toEqual(PICTURES[0]);
    expect(textOf(page.line)).toBe("ชงเย็นได้");
    expect(must(bookMainPictureOf(use({ pictures: [] }))).picture).toBeNull();
  });
  it("is empty with no line", () => {
    expect(bookMainPictureOf(use({ idea: null }))).toBeNull();
  });
});

describe("39, messages to customers", () => {
  const replyOf = (patch: Partial<BookUse>) => {
    const { reply } = must(bookCustomerMessagesOf(use(patch)));
    return [reply.from, textOf(reply.text)];
  };
  it("answers with the voice when someone doubts, else its hello, the positioning, the idea", () => {
    expect(replyOf({ words: words([], { doubt: "ลองก่อน", hello: "สวัสดี" }) })).toEqual([
      "doubt",
      "ลองก่อน",
    ]);
    expect(replyOf({ words: words([], { doubt: null, hello: "สวัสดี" }) })).toEqual([
      "hello",
      "สวัสดี",
    ]);
    expect(replyOf({})).toEqual(["positioning", POSITIONING]);
    expect(replyOf({ positioning: null })).toEqual(["idea", IDEA]);
  });
  it("notifies with the first message, else the core idea, at 18 on three lines at most", () => {
    expect(textOf(must(bookCustomerMessagesOf(USE)).notice)).toBe(IDEA);
    const first = must(bookCustomerMessagesOf(use({ words: words([LONG_EN, "short"]) }))).notice;
    expect(textOf(first)).toBe(LONG_EN);
    expect(must(first.short)).toMatchObject({ size: 18, maxLines: 3 });
    expect(bookCustomerMessagesOf(use({ idea: null }))).toBeNull();
  });
  it("gives the notification more room with no symbol beside it", () => {
    const cut = (symbolic: boolean) =>
      must(must(bookCustomerMessagesOf(use({ idea: LONG_EN, symbolic }))).notice.short).text.length;
    expect(cut(false)).toBeGreaterThan(cut(true));
  });
  it("sets the reply in reading letters, with room for a sample of 160 letters", () => {
    const doubt = "ก".repeat(8).concat(" ").repeat(18).slice(0, 160).trim();
    const { reply } = must(
      bookCustomerMessagesOf(use({ words: words([], { doubt, hello: null }) })),
    );
    expect(reply.text.short).toBeNull();
    expect(reply.text.whole.size).toBeGreaterThanOrEqual(21);
  });
  it("draws the edge of what is alike the ground under it", () => {
    const boxed = (theme: BookUse["theme"]) => must(bookCustomerMessagesOf(use({ theme }))).boxed;
    expect(boxed(GREEN)).toEqual({
      field: false,
      card: false,
      tile: false,
      icon: false,
      asks: false,
    });
    expect(boxed(PALE)).toMatchObject({ card: true, tile: true, field: false, icon: false });
    const night = themeOf("#1C1915", "#FFFFFF");
    expect(boxed(night)).toMatchObject({ field: true, asks: true, tile: false, icon: false });
    expect(boxed(themeOf("#FFFFFF", "#1C1915"))).toMatchObject({ icon: true, field: false });
  });
  it("has the first picture", () => {
    expect(must(bookCustomerMessagesOf(use({ pictures: PICTURES }))).picture).toEqual(PICTURES[0]);
  });
});

describe("40, a sample website", () => {
  it("has the core idea, and the positioning under it in four lines at most", () => {
    const page = must(bookSampleSiteOf(USE));
    expect(textOf(page.line)).toBe(IDEA);
    expect(textOf(page.text)).toBe(POSITIONING);
    expect(must(page.text).whole).toMatchObject({ size: 21, maxLines: 4 });
    const long = must(bookSampleSiteOf(use({ words: words(["ชาใบเต็ม", LONG]) }))).text;
    expect(must(must(long).short)).toMatchObject({ size: 21, maxLines: 4 });
    expect(must(bookSampleSiteOf(use({ positioning: null }))).text).toBeNull();
    expect(bookSampleSiteOf(use({ idea: null }))).toBeNull();
  });
  it("has the next message under the line when there are brand words", () => {
    const page = must(bookSampleSiteOf(use({ words: words(["ชาใบเต็ม", "ชงเย็นได้"]) })));
    expect(textOf(page.line)).toBe("ชาใบเต็ม");
    expect(textOf(page.text)).toBe("ชงเย็นได้");
  });
  it("has the third picture, or the first where it was not drawn", () => {
    expect(must(bookSampleSiteOf(use({ pictures: PICTURES }))).picture).toEqual(PICTURES[2]);
    expect(must(bookSampleSiteOf(use({ pictures: PICTURES.slice(0, 1) }))).picture).toEqual(
      PICTURES[0],
    );
  });
  it("draws the edge of a colour that is alike the background", () => {
    expect(must(bookSampleSiteOf(USE)).boxed).toBe(false);
    expect(must(bookSampleSiteOf(use({ theme: PALE }))).boxed).toBe(true);
  });
});

describe("42, social posts", () => {
  it("has the core idea, the personality and the logo with no brand words", () => {
    const page = must(bookSocialPostsOf(USE));
    expect(textOf(page.line)).toBe(IDEA);
    expect(textOf(page.second)).toBe("สงบ จริงใจ สดชื่น");
    expect(page.third).toBeNull();
    expect(must(bookSocialPostsOf(use({ personality: null }))).second).toBeNull();
    expect(bookSocialPostsOf(use({ idea: null }))).toBeNull();
  });
  it("has the shorter of the other messages second and the longer third", () => {
    const page = must(
      bookSocialPostsOf(use({ words: words(["ชาใบเต็ม", "ชงเย็นได้ในห้านาที", "รู้ว่าใครปลูก"]) })),
    );
    expect(textOf(page.line)).toBe("ชาใบเต็ม");
    expect(textOf(page.second)).toBe("รู้ว่าใครปลูก");
    expect(textOf(page.third)).toBe("ชงเย็นได้ในห้านาที");
  });
  it("gives the second post the room of its symbol when there is none", () => {
    const personality = "Open to change, Calm, Exact";
    const size = (symbolic: boolean) =>
      must(must(bookSocialPostsOf(use({ symbolic, personality }))).second).whole.size;
    expect(size(false)).toBeGreaterThan(size(true));
  });
  it("has the second picture, and the edges of posts alike the background", () => {
    const page = must(bookSocialPostsOf(use({ pictures: PICTURES, theme: PALE })));
    expect(page.picture).toEqual(PICTURES[1]);
    expect(page.boxed).toEqual({ first: true, second: true });
    expect(must(bookSocialPostsOf(USE)).boxed.first).toBe(false);
    const half = themeOf("#5A7D61", "#F6F3EE");
    expect(must(bookSocialPostsOf(use({ theme: half }))).boxed).toEqual({
      first: false,
      second: true,
    });
  });
});

describe("50, the brand on one page", () => {
  const palette = (light: string, dark: string) =>
    ({
      signature: { light, dark },
      greys: { primary: { light: "#1C1915", dark: "#F6F3EE" } },
      background: { light: "#F6F3EE", dark: "#1C1915" },
    }) as unknown as Parameters<typeof bookOnePageOf>[1];
  const face = (role: string, name: string) => ({ role, face: name });
  const page = (
    patch: Partial<BookUse> = {},
    colours: Parameters<typeof bookOnePageOf>[1] = palette("#5A7D61", "#8CAC92"),
    rows: unknown = null,
    script: "thai-latin" | "thai" | "latin" = "thai-latin",
  ) => bookOnePageOf(use(patch), colours, rows as Parameters<typeof bookOnePageOf>[2], script);

  it("has the four colours, each with an ink that reads on it", () => {
    const { colours } = must(page());
    expect(colours.map((c) => [c.hex, c.roles, c.boxed])).toEqual([
      ["#5A7D61", ["main"], false],
      ["#1C1915", ["text"], false],
      ["#8CAC92", ["onDark"], false],
      ["#F6F3EE", ["background"], true],
    ]);
    for (const { ink, hex } of colours) expect(bookContrast(ink, hex)).toBeGreaterThanOrEqual(4.5);
  });
  it("says a value that two roles share once, with both", () => {
    const { colours } = must(page({ theme: PALE }, palette("#BFDDF0", "#BFDDF0")));
    expect(colours.map((c) => c.roles)).toEqual([["main", "onDark"], ["text"], ["background"]]);
  });
  it("takes an ink that reads where the theme's own does not", () => {
    const { colours } = must(page({}, palette("#FFFFFF", "#8CAC92")));
    expect(bookContrast(must(colours[0]).ink, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
  });
  it("leaves out a role with no value", () => {
    const bare = {
      signature: { light: "#5A7D61", dark: "#8CAC92" },
      greys: null,
      background: null,
    };
    const { colours } = must(page({}, bare as unknown as Parameters<typeof bookOnePageOf>[1]));
    expect(colours.flatMap((c) => c.roles)).toEqual(["main", "onDark"]);
    expect(must(page({}, null)).colours).toEqual([]);
  });
  it("shows the typefaces of the headings and the text in the letters of the brand", () => {
    const faces = (rows: unknown, script?: "thai" | "latin") => {
      const { faces: found, sample } = must(page({}, null, rows, script));
      return [found?.map((f) => [f.role, f.face]), sample];
    };
    const thai = [face("headingThai", "H"), face("readingThai", "R"), face("latin", "L")];
    expect(faces(thai)).toEqual([
      [
        ["heading", "H"],
        ["body", "R"],
      ],
      "กขค Aa 123",
    ]);
    expect(faces(thai, "thai")[1]).toBe("กขค");
    expect(faces([face("latinOnly", "O")], "latin")).toEqual([
      [
        ["heading", "O"],
        ["body", "O"],
      ],
      "Aa Bb Cc 123",
    ]);
    expect(faces([face("latin", "L")])[0]).toEqual([
      ["heading", "L"],
      ["body", "L"],
    ]);
    expect(must(page()).faces).toBeNull();
    expect(must(page({}, null, [face("headingThai", "H")])).faces).toBeNull();
    expect(must(page({}, null, [face("readingThai", "R")])).faces).toBeNull();
  });
  it("calls the line a key line only when a message is one", () => {
    expect(must(page()).key).toMatchObject({ kind: "idea", text: { whole: { text: IDEA } } });
    expect(must(page({ words: words(["ชาใบเต็ม"]) })).key.kind).toBe("line");
    expect(must(page({ words: words([]) })).key.kind).toBe("idea");
    expect(page({ idea: null })).toBeNull();
    expect(must(page({ personality: null })).personality).toBeNull();
    expect(textOf(must(page()).personality)).toBe("สงบ จริงใจ สดชื่น");
  });
  it("draws a line between a field and a background that are alike", () => {
    expect(must(page()).edge).toBe(false);
    expect(must(page({ theme: PALE })).edge).toBe(true);
  });
});

/** Row 9: what AI really gave, recorded in `brand-eval/recorded.json`: data to set, never to follow. */
describe("the recorded drafts", () => {
  const recorded = JSON.parse(
    readFileSync(new URL("./brand-eval/recorded.json", import.meta.url), "utf8"),
  ) as Array<{ caseId: string; raw: string }>;
  const drafts = recorded.map(({ caseId, raw }) => {
    const draft = JSON.parse(raw) as {
      personality: { words: string[] };
      ideas: Array<{ statement: string }>;
    };
    return { caseId, ...draft };
  });

  it("holds twenty", () => {
    expect(drafts).toHaveLength(20);
  });

  it.each(drafts)("$caseId: no text is cut on any page, with a symbol or without", (draft) => {
    const personality = draft.personality.words.join(", ");
    for (const { statement: idea } of draft.ideas) {
      for (const symbolic of [true, false]) {
        const all = use({ idea, personality, symbolic });
        const pages = {
          picture: must(bookMainPictureOf(all)).line,
          site: must(bookSampleSiteOf(all)).line,
          notice: must(bookCustomerMessagesOf(all)).notice,
          post: must(bookSocialPostsOf(all)).line,
          second: must(bookSocialPostsOf(all)).second,
          idea: must(bookOnePageOf(all, null, null, "thai-latin")).key.text,
          character: must(bookOnePageOf(all, null, null, "thai-latin")).personality,
        };
        for (const [where, held] of Object.entries(pages)) {
          expect(must(held).short, `${where}: ${must(held).whole.text}`).toBeNull();
        }
      }
    }
  });
});

it("sets the reply so far apart that the marks of Sarabun never meet", () => {
  // 1.275 em up, .345 down and .06 of room, the measures of `brand-book-lines.test.ts`.
  expect(BOOK_USE_BOXES.reply.lead).toBeGreaterThanOrEqual(1.68);
});

/** Spec 1.5, row 9: a page made for a customer has the positioning whole, or does not have it. */
describe("the recorded positionings", () => {
  const recorded = JSON.parse(
    readFileSync(new URL("./positioning-eval/recorded.json", import.meta.url), "utf8"),
  ) as Array<{ caseId: string; raw: string }>;
  const drafts = recorded.map(({ caseId, raw }) => ({
    caseId,
    options: (JSON.parse(raw) as { options: Array<{ statement: string }> }).options,
  }));
  const found = () =>
    drafts.flatMap(({ caseId, options }) =>
      options.map(({ statement: positioning }) => {
        const reply = must(bookCustomerMessagesOf(use({ positioning }))).reply;
        return {
          caseId,
          positioning,
          reply,
          text: must(bookSampleSiteOf(use({ positioning }))).text,
        };
      }),
    );

  it("stand whole on both pages, or the core idea answers and the site has no text", () => {
    expect(found()).toHaveLength(54);
    for (const { positioning, reply, text } of found()) {
      expect(reply.text.whole.cut, positioning).toBe(false);
      expect(reply.text.whole.text).toBe(reply.from === "positioning" ? positioning : IDEA);
      expect(["positioning", "idea"]).toContain(reply.from);
      if (text !== null) expect(text).toMatchObject({ short: null, whole: { text: positioning } });
    }
  });

  it("are left out in seven cases, the longest ones, in Thai and in English", () => {
    const out = found().filter(({ reply, text }) => reply.from === "idea" || text === null);
    const cases = [...new Set(out.map(({ caseId }) => caseId))];
    expect(cases).toEqual(["th-01", "th-04", "en-01", "en-02", "en-04", "en-05", "en-06"]);
    for (const { positioning } of out) expect(positioning.length).toBeGreaterThanOrEqual(165);
    // Every shorter one is there, on both pages.
    const short = found().filter(({ positioning }) => positioning.length < 165);
    expect(short.every(({ reply, text }) => reply.from === "positioning" && text !== null)).toBe(
      true,
    );
  });

  it("leaves the end of anything else that is too long as it was", () => {
    const { reply } = must(bookCustomerMessagesOf(use({ positioning: LONG_EN, idea: LONG })));
    expect(reply).toMatchObject({ from: "idea", text: { whole: { cut: true } } });
    expect(must(reply.text.short).text).toMatch(/…$/);
  });
});
