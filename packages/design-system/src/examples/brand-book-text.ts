import {
  type BookNode,
  type BookPages,
  type BookSection,
  type BookSheet,
  type BookSheetId,
  bookWidthOf,
} from "@orivilo/intent-engine";
import type { Locale } from "../i18n/locale";
import { fill, type Messages } from "../i18n/messages/index";
import { listOfWords, nodeTitle } from "./business-text";

/**
 * The words of a Brand Book page (ORV-361 design sections 2, 5 and 8), looked up in the catalog from
 * the keys of the record. Pure: a language switch redraws the same record.
 */

/** The chapter of a column or a page; the pages after the chapters are the last page. */
export const SECTION_NO: Record<BookSection, string> = {
  brand: "01",
  logo: "02",
  colourType: "03",
  inUse: "04",
};

export const chapterName = (m: Messages, section: BookSection | null): string =>
  m.business.book.chapter[section ?? "closing"];

export const sectionName = (m: Messages, section: BookSection | null): string =>
  section === null ? chapterName(m, section) : `${SECTION_NO[section]} ${chapterName(m, section)}`;

export const nodeWord = (m: Messages, node: BookNode): string => nodeTitle(m, node);

/** The name of a page: an opener is named by its chapter. */
export const titleOf = (
  m: Messages,
  sheet: Pick<BookSheet, "id" | "section">,
  book?: Pick<BookPages, "pages">,
): string => {
  if (isOpener(sheet.id)) return sectionName(m, sheet.section);
  const { page, pairing } = m.business.book;
  // Some pages have a second form, and their name follows it.
  const shown = book?.pages.find((found) => found.id === sheet.id)?.value;
  if (sheet.id === "grounds" && shown && "grounds" in shown && shown.grounds.length === 2) {
    return page.groundsTwo;
  }
  if (sheet.id === "thaiLatin" && shown && "script" in shown && shown.script !== "thai-latin") {
    return pairing[shown.script === "thai" ? "thai" : "latin"];
  }
  // With no symbol there is no icon, and with no website no share card.
  if (sheet.id === "phones" && shown && "nameAlone" in shown && shown.nameAlone) return page.phone;
  if (sheet.id === "picture" && shown && "site" in shown && shown.site === null) {
    return page.pictureAlone;
  }
  return page[sheet.id as Exclude<BookSheetId, OpenerId>];
};

type OpenerId = "brandOpener" | "logoOpener" | "colourOpener" | "inUseOpener";
export const isOpener = (id: BookSheetId): id is OpenerId =>
  id === "brandOpener" || id === "logoOpener" || id === "colourOpener" || id === "inUseOpener";

/** A catalog line without the places set by hand where it may break. */
export const plain = (text: string): string => text.replaceAll("\u200B", "");

/** The question of a page that asks, by the step that fills it. */
export const ASKS = {
  name: "name",
  "core-idea": "idea",
  "competitive-frame": "market",
  positioning: "positioning",
  audience: "audience",
  "identity-frame": "personality",
  "logo-mark": "logo",
  color: "colour",
  typography: "type",
} as const satisfies Partial<Record<BookNode, keyof Messages["business"]["book"]["ask"]>>;

/** The sentence a page asks while the board holds nothing for it. */
export function askOf(m: Messages, book: BookPages, sheet: BookSheet): string {
  const words = m.business.book;
  if (sheet.after !== null) {
    const n = book.pages.find((page) => page.id === sheet.after)?.n ?? 0;
    return fill(words.afterPage, { n });
  }
  return words.ask[ASKS[sheet.opens as keyof typeof ASKS]];
}

export type BookFootRow = {
  who: string;
  marked: boolean;
  line: string | null;
  /** "The rest of the text is on the board", on screen only. */
  cut: string | null;
};

/** The row at the foot: who made the page and the one line that says why (design section 5). */
export function footRowOf(m: Messages, locale: Locale, sheet: BookSheet): BookFootRow | null {
  const row = sheet.row;
  if (row === null || row.who === null) return null;
  const words = m.business.book;
  const who =
    row.who === "notYet"
      ? words.mark.open
      : row.who === "check"
        ? words.mark.check
        : row.who === "skipped"
          ? words.skipped
          : words.by[row.who];
  const nodes = row.nodes.map((node) => nodeWord(m, node));
  const line =
    row.line === null
      ? null
      : row.line === "stale"
        ? words.stale
        : row.line === "waits"
          ? fill(words.waits, { nodes: listOfWords(locale, nodes) })
          : fill(words[row.line], { node: nodes[0] ?? "" });
  return {
    who: plain(who),
    marked: sheet.mark !== null,
    line: line === null ? null : plain(line),
    cut: row.cut ? plain(words.cut) : null,
  };
}

/** A row of the foot breaks after its comma, its colon or who made it, and nowhere else. */
export const footPartsOf = (text: string): string[] => text.split(/(?<=[,:]) /);

/** The size of the foot's rows and the room between two of its parts, in units. */
const FOOT_SIZE = 16;
const FOOT_GAP = 10;
/** A browser draws letters a little wider than the font files say, on some systems by more. */
const FOOT_WIDER = 1.06;

/** True when the parts stand in `lines` lines of `room` units. */
function standsIn(parts: Array<[string, boolean]>, room: number, lines: number): boolean {
  let used = 0;
  let count = 1;
  for (const [text, bold] of parts) {
    const width = bookWidthOf(text, bold ? "readingBold" : "reading") * FOOT_SIZE;
    // A part never breaks, so one that only just fits would be cut.
    if (width * FOOT_WIDER > room) return false;
    const next = used === 0 ? width : used + FOOT_GAP + width;
    if (next <= room) used = next;
    else {
      used = width;
      count += 1;
    }
  }
  return count <= lines;
}

/**
 * What the sheet leaves out of a row that does not fit its room: who made the page, then the
 * sentence that the rest is on the board. What the page waits for never goes; it then stands alone
 * in bold. "Check again" loses the sentence after it and not itself. A phone leaves nothing out.
 */
export function footFitOf(row: BookFootRow, stale: boolean, room: number, lines = 1) {
  const out = { who: false, line: false, cut: false };
  const parts = (): Array<[string, boolean]> => [
    ...(out.who ? [] : footPartsOf(row.who).map((t): [string, boolean] => [t, row.marked])),
    ...(out.line || row.line === null
      ? []
      : footPartsOf(row.line).map((t): [string, boolean] => [t, out.who && row.marked])),
    ...(out.cut || row.cut === null ? [] : [[row.cut, false] as [string, boolean]]),
  ];
  const fits = () => standsIn(parts(), room, lines);
  if (fits()) return out;
  if (stale) out.line = true;
  else if (row.line !== null || row.cut !== null) out.who = true;
  if (!fits() && row.cut !== null) out.cut = true;
  return out;
}

/** The page title while the print window is open, so the PDF file takes the brand's name. */
export const printTitle = (m: Messages, name: string): string => `${m.business.book.title} ${name}`;

/** A value the record always holds where a page reads it; a missing one is a fault of ours. */
export function held<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("brand book: a value is missing");
  return value;
}
