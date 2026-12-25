import {
  BOOK_PAGE_BOXES,
  type BookPages,
  type BookSheet,
  bookSetIn,
  type BookSheetId,
  type BookText,
} from "@orivilo/intent-engine";
import { LOCALES, type Locale } from "../i18n/locale";
import { messagesFor, type Messages } from "../i18n/messages/index";
import { askOf, plain } from "./brand-book-text";

/**
 * Our own large sentences of a Brand Book, sized as the person's texts are (ORV-361 design section
 * 6): the question of a page that asks, and the brief a logo was drawn from. The words of a Thai
 * line come from a dictionary, and a browser's is not the server's, so the server calls this beside
 * `bookPagesOf` and the pages only put the pieces down. No "use client" here: it must run there.
 */
export type BookSays = Record<Locale, Partial<Record<BookSheetId, BookText>>>;

function sayOf(m: Messages, book: BookPages, sheet: BookSheet): BookText | null {
  if (sheet.value === null) {
    return bookSetIn(plain(askOf(m, book, sheet)), BOOK_PAGE_BOXES.ask);
  }
  if (sheet.value.page !== "logoIdea" || sheet.value.idea === null) return null;
  return bookSetIn(plain(m.business.book.logoIdea[sheet.value.idea]), BOOK_PAGE_BOXES.brief);
}

export function bookSaysOf(book: BookPages): BookSays {
  return Object.fromEntries(
    LOCALES.map((locale) => {
      const m = messagesFor(locale);
      const said = book.pages.flatMap((sheet) => {
        const set = sayOf(m, book, sheet);
        return set === null ? [] : [[sheet.id, set] as const];
      });
      return [locale, Object.fromEntries(said)];
    }),
  ) as BookSays;
}
