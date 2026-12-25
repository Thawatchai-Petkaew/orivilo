/**
 * Six pages of chapter 04 of the Brand Book (ORV-377 design sections 1 and 2): the brand's main
 * picture, messages to customers, a sample website, social posts, icons, and the brand on one page.
 * What each holds, its texts sized for their places, and the few paints these pages add. The mood
 * board (ORV-370) and the brand words (ORV-376) are arguments that may be null: a page stands on the
 * core idea, the positioning and the personality until they are there. Pure: keys and the person's
 * own values, never a sentence of ours.
 */

import {
  BOOK_SPECIMENS,
  bookLeadOf,
  bookLinesOf,
  bookNote,
  bookRunsOf,
  bookSetIn,
  bookWidthOf,
  bookWordsOf,
  BOOK_PHONE_STEPS,
  type BookFace,
  type BookRoom,
  type BookText,
} from "./book-fit";
import type { BookPalette, BookScript, BookTypeface } from "./book-pages";
import {
  BOOK_SMALL_MIN,
  BOOK_WHITE,
  bookContrast,
  bookInkOf,
  bookMixOf,
  bookNeedsEdge,
  type BookTheme,
} from "./book-paint";

/** A picture of the mood board, by its id (ORV-370). */
export type BookUsePicture = { pictureId: string };

/** The brand words these pages read (ORV-376): the key messages, and two of the voice samples. */
export type BookBrandWords = {
  messages: readonly string[];
  samples: { doubt: string | null; hello: string | null };
};

/**
 * `cut-1`: a text in its place, and where it is too long for the sheet, the part of it that ends
 * after a whole word with "…". The phone form shows the whole.
 */
export type BookHeld = { whole: BookText; short: BookText | null };

const THAI = /[\u0E00-\u0E7F]/;
/** Letters as a reader counts them: marks over and under a Thai letter add none. */
const lettersOf = (text: string): number =>
  text.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, "").length;

const LINE_LETTERS = 30;

/** `book-line-1`: the first message of 30 letters or less, else the shortest, else the core idea. */
export function bookLineOf(words: BookBrandWords | null, idea: string | null): string | null {
  const messages = words?.messages ?? [];
  const [shortest] = [...messages].sort((a, b) => lettersOf(a) - lettersOf(b));
  return messages.find((text) => lettersOf(text) <= LINE_LETTERS) ?? shortest ?? idea;
}

// ----- the places -----

/** The large texts of these pages, in units of the page (design section 2). */
export const BOOK_USE_BOXES = {
  /** 37: over the whole page, and beside the large symbol. */
  picture: { steps: [92, 76, 62, 52, 44, 36, 30], width: 800, height: 352, phoneHeight: 330 },
  beside: { steps: [92, 76, 62, 52, 44, 36, 30], width: 620, height: 352, phoneHeight: 330 },
  /** 39: what the brand answers, in reading letters. */
  reply: {
    steps: [27, 24, 21],
    width: 620,
    height: 108,
    lead: 1.62,
    face: "reading",
    phoneSteps: [18, 17, 16],
    phoneWidth: 216,
    phoneHeight: 260,
  },
  /** 40: the line of the first screen. */
  site: {
    steps: [58, 48, 40, 34, 28, 24],
    width: 440,
    height: 232,
    phoneWidth: 244,
    phoneHeight: 200,
  },
  /** 42: the first post, the second beside its symbol and without one, and the third. */
  post: {
    steps: [50, 42, 36, 30, 26, 22],
    width: 307,
    height: 250,
    phoneWidth: 240,
    phoneHeight: 220,
  },
  second: {
    steps: [33, 28, 24, 21],
    width: 246,
    height: 110,
    phoneSteps: [27, 24, 21],
    phoneWidth: 176,
    phoneHeight: 130,
  },
  secondAlone: {
    steps: [33, 28, 24, 21],
    width: 317,
    height: 110,
    phoneSteps: [27, 24, 21],
    phoneWidth: 240,
    phoneHeight: 130,
  },
  third: { steps: [36, 32, 28, 24], width: 307, height: 300, phoneWidth: 240, phoneHeight: 260 },
  /** 50: the line and the personality. */
  half: { steps: [27, 24, 21], width: 344, height: 122, phoneSteps: [24, 21], phoneHeight: 200 },
  /** The name where a logo would stand: at a foot, in the middle of a field, and on page 50. */
  nameFoot: {
    steps: [64, 56, 48, 40, 34, 28, 24, 21, 18],
    width: 307,
    height: 110,
    phoneSteps: [40, 34, 30, 27, 24, 21, 18],
    phoneWidth: 240,
    phoneHeight: 110,
  },
  nameField: {
    steps: [64, 56, 48, 40, 34, 28, 24, 21, 18],
    width: 250,
    height: 200,
    phoneSteps: [40, 34, 30, 27, 24, 21, 18],
    phoneWidth: 240,
    phoneHeight: 160,
  },
  nameWhole: {
    steps: [84, 72, 62, 54, 46, 40, 34, 28, 24],
    width: 368,
    height: 400,
    phoneSteps: [58, 50, 44, 38, 34, 30, 27, 24],
    phoneHeight: 200,
  },
} as const satisfies Record<string, BookRoom>;

/** Small texts of the person's: their width, their size and their lines. */
const NOTICE = { beside: 354, alone: 440, size: 18, lines: 3 } as const;
const SITE_TEXT = { width: 440, size: 21, lines: 4 } as const;
/** The name on one line: in the notification, on the browser's tab and at the head of the window. */
const NAME_LINES = {
  notice: { size: 21, face: "readingBold" },
  tab: { size: 18, width: 360, face: "reading" },
  site: { size: 29, width: 540, face: "heading" },
} as const;
const LINE_SHARE = 0.97;

// ----- texts -----

/** A word with a hyphen in it stays whole: a browser would end a line at the hyphen. */
function hyphensHeld(set: BookText): BookText {
  if (set.lang === "th") return set;
  const runs = set.runs.map((block) =>
    block.flatMap((run) =>
      run.keep
        ? [run]
        : run.text
            .split(/([^\s-]+(?:-[^\s-]+)+)/)
            .map((text, i) => ({ text, keep: i % 2 === 1 }))
            .filter(({ text }) => text !== ""),
    ),
  );
  return { ...set, runs };
}

/** The ends a text may be cut at: after a piece of Thai, after a word of any other script. */
function endsOf(text: string, name: string): number[] {
  if (!THAI.test(text)) return [...text.matchAll(/\S+/g)].map((m) => m.index + m[0].length);
  let at = 0;
  return bookRunsOf(text, name)
    .flat()
    .flatMap((run) => {
      at += run.text.length;
      return run.text.trim() === "" ? [] : [at];
    });
}

/** `cut-1`, by whatever rule sets the text. */
function heldOf(text: string, name: string, set: (text: string) => BookText): BookHeld {
  const whole = hyphensHeld(set(text));
  if (!whole.cut) return { whole, short: null };
  const ends = endsOf(text, name);
  const at = (n: number) => set(`${text.slice(0, ends[n]).replace(/[\s,.:;]+$/, "")}…`);
  // The longest part that fits; the first word may be too wide by itself, then the page clips.
  let low = -1;
  let high = ends.length - 1;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (at(middle).cut) high = middle;
    else low = middle;
  }
  return { whole, short: low < 0 ? null : hyphensHeld(at(low)) };
}

const inBox = (text: string, room: BookRoom, name: string): BookHeld =>
  heldOf(text, name, (part) => bookSetIn(part, room, name));

const inLines = (
  text: string,
  { width, size, lines }: { width: number; size: number; lines: number },
  name: string,
): BookHeld => heldOf(text, name, (part) => bookNote(part, width, [[size, lines]], name));

function onOneLine(name: string, size: number, width: number, face: BookFace): BookHeld {
  return heldOf(name, name, (text) => ({
    text,
    lang: THAI.test(text) ? "th" : "en",
    size,
    leading: 1.5,
    phoneSize: null,
    maxLines: 1,
    cut: bookWidthOf(text, face) * size > width * LINE_SHARE,
    high: false,
    runs: bookRunsOf(text, text),
  }));
}

/**
 * The words of the personality as one text: a space between them in Thai, a comma elsewhere, and
 * each word or phrase whole on its line. A sentence stands as it is.
 */
export function bookPersonalityIn(words: string, room: BookRoom, name: string): BookHeld {
  const parts = bookWordsOf(words)?.map((part) => part.text.replace(/,$/, ""));
  if (parts === undefined) return inBox(words, room, name);
  // The lines of large Thai are chosen phrase by phrase, so a word is whole there already.
  if (parts.some((part) => THAI.test(part))) return inBox(parts.join(" "), room, name);
  const units = parts.map((part, i) => (i < parts.length - 1 ? `${part},` : part));
  const text = units.join(" ");
  const pieces = units.flatMap((unit, i) => (i === 0 ? [unit] : [" ", unit]));
  const set = bookSetIn(text, room, name);
  const sizeIn = (steps: readonly number[], width: number, height: number) =>
    steps.find((size) => {
      const em = (width / size) * LINE_SHARE;
      const whole = units.every((unit) => bookWidthOf(unit, "heading") <= em);
      const lines = bookLinesOf(text, em, "heading", true, () => pieces);
      return whole && lines * bookLeadOf(text) * size <= height;
    });
  const size = sizeIn(room.steps, room.width, room.height);
  const phone = sizeIn(room.phoneSteps ?? BOOK_PHONE_STEPS, room.phoneWidth ?? 288, Infinity);
  if (size === undefined || phone === undefined) return inBox(text, room, name);
  const runs = [pieces.map((piece) => ({ text: piece, keep: piece !== " " }))];
  return {
    whole: { ...set, size, phoneSize: phone, cut: false, maxLines: null, runs },
    short: null,
  };
}

/** The positioning on a page made for a customer: whole, or not there. It never ends in "…". */
const wholeOf = (positioning: string | null, set: (text: string) => BookHeld): BookHeld | null => {
  const held = positioning === null ? null : set(positioning);
  return held?.whole.cut ? null : held;
};

// ----- paints -----

/** The paints these pages add to the brand's (design section 1), each from the brand's own. */
export type BookUsePaint = {
  /** A card on the dark ground, with the quiet ink on it. */
  card: string;
  greyOnCard: string;
  /** The bar of a window on the background, its three dots, and the quiet ink on it. */
  bar: string;
  dot: string;
  greyOnBar: string;
  /** Where the field of colour runs to at its edges: away from the light of its ink. */
  far: string;
};

const SHARES = { card: 0.05, bar: 0.08, dot: 0.28 } as const;

export function bookUsePaintOf(theme: BookTheme): BookUsePaint {
  const card = bookMixOf(BOOK_WHITE, theme.dark, SHARES.card);
  const bar = bookMixOf(theme.ink, theme.canvas, SHARES.bar);
  const quiet = (grey: string, ground: string, ink: string) =>
    bookContrast(grey, ground) >= BOOK_SMALL_MIN ? grey : ink;
  return {
    card,
    greyOnCard: quiet(theme.greyOnDark, card, theme.onDark),
    bar,
    dot: bookMixOf(theme.ink, theme.canvas, SHARES.dot),
    greyOnBar: quiet(theme.grey, bar, theme.ink),
    far: theme.onSignature === BOOK_WHITE ? theme.shade : theme.lit,
  };
}

// ----- the pages -----

/** What every page is made from. `symbolic`: the picked logo has a symbol, as far as the board knows. */
export type BookUse = {
  name: string;
  symbolic: boolean;
  theme: BookTheme;
  idea: string | null;
  positioning: string | null;
  personality: string | null;
  pictures: readonly BookUsePicture[] | null;
  words: BookBrandWords | null;
};

/** Which picture stands where: a picture that was not drawn is replaced by the first. */
const pictureAt = (pictures: readonly BookUsePicture[] | null, at: number): BookUsePicture | null =>
  pictures?.[at] ?? pictures?.[0] ?? null;

export type BookMainPicture = {
  page: "mainPicture";
  line: BookHeld;
  picture: BookUsePicture | null;
  symbolic: boolean;
  paint: BookUsePaint;
  /** The name where the logo stands at the foot, when none is picked. */
  nameSet: BookText;
};

export function bookMainPictureOf(use: BookUse): BookMainPicture | null {
  const { name, symbolic, theme, pictures } = use;
  const line = bookLineOf(use.words, use.idea);
  if (line === null) return null;
  const picture = pictureAt(pictures, 0);
  // Beside the large symbol the line keeps to its own half, so no letter stands on the symbol.
  const room = picture === null && symbolic ? BOOK_USE_BOXES.beside : BOOK_USE_BOXES.picture;
  return {
    page: "mainPicture",
    line: inBox(line, room, name),
    picture,
    symbolic,
    paint: bookUsePaintOf(theme),
    nameSet: bookSetIn(name, BOOK_USE_BOXES.nameFoot, name),
  };
}

export type BookReplyFrom = "doubt" | "hello" | "positioning" | "idea";

export type BookCustomerMessages = {
  page: "customerMessages";
  notice: BookHeld;
  reply: { from: BookReplyFrom; text: BookHeld };
  picture: BookUsePicture | null;
  symbolic: boolean;
  names: { notice: BookHeld; tab: BookHeld };
  paint: BookUsePaint;
  /** Where a thing is alike what it stands on, a line draws its edge. */
  boxed: { field: boolean; card: boolean; tile: boolean; icon: boolean; asks: boolean };
};

export function bookCustomerMessagesOf(use: BookUse): BookCustomerMessages | null {
  const { name, symbolic, theme, words, idea, positioning, pictures } = use;
  const notice = words?.messages[0] ?? idea;
  const setReply = (text: string) => inBox(text, BOOK_USE_BOXES.reply, name);
  const said = (text: string | null | undefined) => (text ? setReply(text) : null);
  const [reply] = (
    [
      ["doubt", said(words?.samples.doubt)],
      ["hello", said(words?.samples.hello)],
      ["positioning", wholeOf(positioning, setReply)],
      ["idea", said(idea)],
    ] as const
  ).flatMap(([from, text]) => (text === null ? [] : [{ from, text }]));
  if (notice === null || reply === undefined) return null;
  const paint = bookUsePaintOf(theme);
  const { signature, signatureDark, dark } = theme;
  const width = symbolic ? NOTICE.beside : NOTICE.alone;
  const line = NAME_LINES;
  return {
    page: "customerMessages",
    notice: inLines(notice, { ...NOTICE, width }, name),
    reply,
    picture: pictureAt(pictures, 0),
    symbolic,
    names: {
      notice: onOneLine(name, line.notice.size, width, line.notice.face),
      tab: onOneLine(name, line.tab.size, line.tab.width, line.tab.face),
    },
    paint,
    boxed: {
      field: bookNeedsEdge(signature, dark),
      card: bookNeedsEdge(BOOK_WHITE, signature),
      tile: bookNeedsEdge(signature, BOOK_WHITE),
      icon: bookNeedsEdge(signatureDark, dark),
      asks: bookNeedsEdge(signature, paint.card),
    },
  };
}

export type BookSampleSite = {
  page: "sampleSite";
  line: BookHeld;
  text: BookHeld | null;
  picture: BookUsePicture | null;
  symbolic: boolean;
  names: { head: BookHeld; field: BookText };
  paint: BookUsePaint;
  /** The window on the main colour, and the button and the field on the background. */
  boxed: boolean;
};

export function bookSampleSiteOf(use: BookUse): BookSampleSite | null {
  const { name, symbolic, theme, words, idea, positioning, pictures } = use;
  const line = bookLineOf(words, idea);
  if (line === null) return null;
  const setText = (text: string) => inLines(text, SITE_TEXT, name);
  const message = words?.messages.find((other) => other !== line);
  const { size, width, face } = NAME_LINES.site;
  return {
    page: "sampleSite",
    line: inBox(line, BOOK_USE_BOXES.site, name),
    text: message === undefined ? wholeOf(positioning, setText) : setText(message),
    picture: pictureAt(pictures, 2),
    symbolic,
    names: {
      head: onOneLine(name, size, width, face),
      field: bookSetIn(name, BOOK_USE_BOXES.nameField, name),
    },
    paint: bookUsePaintOf(theme),
    boxed: bookNeedsEdge(theme.signature, theme.canvas),
  };
}

export type BookSocialPosts = {
  page: "socialPosts";
  line: BookHeld;
  second: BookHeld | null;
  third: BookHeld | null;
  picture: BookUsePicture | null;
  symbolic: boolean;
  names: { foot: BookText; field: BookText };
  paint: BookUsePaint;
  boxed: { first: boolean; second: boolean };
};

export function bookSocialPostsOf(use: BookUse): BookSocialPosts | null {
  const { name, symbolic, theme, words, idea, personality, pictures } = use;
  const line = bookLineOf(words, idea);
  if (line === null) return null;
  const [second, third] = (words?.messages ?? [])
    .filter((message) => message !== line)
    .sort((a, b) => lettersOf(a) - lettersOf(b));
  const { post, second: beside, secondAlone, third: last, nameFoot, nameField } = BOOK_USE_BOXES;
  const room = symbolic ? beside : secondAlone;
  return {
    page: "socialPosts",
    line: inBox(line, post, name),
    second:
      second !== undefined
        ? inBox(second, room, name)
        : personality === null
          ? null
          : bookPersonalityIn(personality, room, name),
    third: third === undefined ? null : inBox(third, last, name),
    picture: pictureAt(pictures, 1),
    symbolic,
    names: {
      foot: bookSetIn(name, nameFoot, name),
      field: bookSetIn(name, nameField, name),
    },
    paint: bookUsePaintOf(theme),
    boxed: {
      first: bookNeedsEdge(theme.signature, theme.canvas),
      second: bookNeedsEdge(theme.signatureDark, theme.canvas),
    },
  };
}

export type BookIcons = { page: "icons"; paint: BookUsePaint };

export type BookColourRole = "main" | "text" | "onDark" | "background";

export type BookOnePage = {
  page: "onePage";
  /** The brand's values; one that two roles share stands once and names both. */
  colours: Array<{ hex: string; ink: string; roles: BookColourRole[]; boxed: boolean }>;
  /** Null while no typefaces are decided. */
  faces: Array<{ role: "heading" | "body"; face: BookTypeface["face"] }> | null;
  /** Letters of the scripts the brand writes, to see a typeface by. */
  sample: string;
  key: { kind: "line" | "idea"; text: BookHeld };
  personality: BookHeld | null;
  nameSet: BookText;
  /** The colour field is alike the background beside it. */
  edge: boolean;
};

/** The short sample of a typeface, as `BOOK_SPECIMENS`: letters to look at, not words. */
export const BOOK_SHORT_SAMPLE: Record<BookScript, string> = {
  "thai-latin": "กขค Aa 123",
  thai: "กขค",
  latin: BOOK_SPECIMENS.sample.latin,
};

export function bookOnePageOf(
  use: BookUse,
  palette: BookPalette | null,
  rows: readonly BookTypeface[] | null,
  script: BookScript,
): BookOnePage | null {
  const { name, theme, words, idea, personality } = use;
  const line = bookLineOf(words, idea);
  if (line === null) return null;
  const roles: Array<[BookColourRole, string | undefined, string]> = [
    ["main", palette?.signature.light, theme.onSignature],
    ["text", palette?.greys?.primary.light, theme.onDark],
    ["onDark", palette?.signature.dark, theme.onSignatureDark],
    ["background", palette?.background?.light, theme.ink],
  ];
  const colours: BookOnePage["colours"] = [];
  for (const [role, hex, ink] of roles) {
    if (hex === undefined) continue;
    const same = colours.find((colour) => colour.hex === hex);
    if (same !== undefined) same.roles.push(role);
    else {
      const reads = bookContrast(ink, hex) >= BOOK_SMALL_MIN ? ink : bookInkOf(hex);
      colours.push({ hex, ink: reads, roles: [role], boxed: bookNeedsEdge(hex, theme.canvas) });
    }
  }
  const faceOf = (...wanted: Array<BookTypeface["role"]>) =>
    wanted.flatMap((role) => rows?.find((row) => row.role === role)?.face ?? [])[0];
  const heading = faceOf("headingThai", "latinOnly", "latin");
  const body = faceOf("readingThai", "latinOnly", "latin");
  const half = BOOK_USE_BOXES.half;
  return {
    page: "onePage",
    colours,
    faces:
      heading === undefined || body === undefined
        ? null
        : [
            { role: "heading", face: heading },
            { role: "body", face: body },
          ],
    sample: BOOK_SHORT_SAMPLE[script],
    key: {
      kind: words !== null && words.messages.includes(line) ? "line" : "idea",
      text: inBox(line, half, name),
    },
    personality: personality === null ? null : bookPersonalityIn(personality, half, name),
    nameSet: bookSetIn(name, BOOK_USE_BOXES.nameWhole, name),
    edge: bookNeedsEdge(theme.signature, theme.canvas),
  };
}
