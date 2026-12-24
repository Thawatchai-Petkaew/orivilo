import type {
  BookNode,
  BookPages,
  BookSection,
  BookSheet,
  BookSheetId,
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
};

export const chapterName = (m: Messages, section: BookSection | null): string =>
  m.business.book.chapter[section ?? "closing"];

export const sectionName = (m: Messages, section: BookSection | null): string =>
  section === null ? chapterName(m, section) : `${SECTION_NO[section]} ${chapterName(m, section)}`;

export const nodeWord = (m: Messages, node: BookNode): string => nodeTitle(m, node);

/** The name of a page: an opener is named by its chapter. */
export const titleOf = (m: Messages, sheet: Pick<BookSheet, "id" | "section">): string =>
  isOpener(sheet.id)
    ? sectionName(m, sheet.section)
    : m.business.book.page[sheet.id as Exclude<BookSheetId, OpenerId>];

type OpenerId = "brandOpener" | "logoOpener" | "colourOpener";
export const isOpener = (id: BookSheetId): id is OpenerId =>
  id === "brandOpener" || id === "logoOpener" || id === "colourOpener";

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

export type BookFootRow = { who: string; marked: boolean; line: string };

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
    who,
    marked: sheet.mark !== null,
    line: [line, row.cut ? words.cut : null].filter(Boolean).join(" "),
  };
}

/** The page title while the print window is open, so the PDF file takes the brand's name. */
export const printTitle = (m: Messages, name: string): string => `${m.business.book.title} ${name}`;

/** A value the record always holds where a page reads it; a missing one is a fault of ours. */
export function held<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("brand book: a value is missing");
  return value;
}
