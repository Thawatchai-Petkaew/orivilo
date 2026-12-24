import type {
  BookChapter,
  BookNode,
  BookPage,
  BookPageId,
  BookScale,
  BookText,
} from "@orivilo/intent-engine";
import type { Locale } from "../i18n/locale";
import { fill, type Messages } from "../i18n/messages/index";
import { listOfWords, nodeTitle } from "./business-text";

/**
 * The words of a Brand Book page (ORV-361 design sections 2, 3 and 12), looked up in the catalog
 * from the keys of the record. Pure: a language switch redraws the same record.
 */

const CHAPTER_NO: Record<BookChapter, string> = {
  brand: "01",
  logo: "02",
  colour: "03",
  type: "04",
};

export const chapterLabel = (m: Messages, chapter: BookChapter): string =>
  `${CHAPTER_NO[chapter]} ${m.business.book.chapter[chapter]}`;

/** A title as one string: the hand-set break marks are for the sheet, not for a name. */
export const pageTitle = (m: Messages, id: BookPageId): string =>
  m.business.book.page[id].replaceAll("\u200B", "");

export function markWord(m: Messages, mark: BookPage["mark"]): string | null {
  if (mark === null) return null;
  return mark === "skipped" ? m.business.state.skipped : m.business.book.mark[mark];
}

export const nodeWord = (m: Messages, node: BookNode): string => nodeTitle(m, node);

export type BookFoot = { by: string | null; stale: string | null; waits: string | null };

/**
 * The lines at the foot of the column (section 3): who made it, the out-of-date line, then what it
 * waits for. A page not there yet, a skipped one and page 12 have none.
 */
export function footOf(m: Messages, locale: Locale, page: BookPage): BookFoot {
  const words = m.business.book;
  return {
    by: page.by === null ? null : words.by[page.by],
    stale: page.mark === "check" ? words.stale : null,
    waits:
      page.waitsFor.length === 0
        ? null
        : fill(words.waits, {
            nodes: listOfWords(
              locale,
              page.waitsFor.map((node) => nodeWord(m, node)),
            ),
          }),
  };
}

/** The page whose value a page is drawn from, by its code. */
const AFTER: Partial<Record<BookPageId, string>> = { grounds: "2.1", pairs: "3.1", atWork: "4.1" };
const QUESTIONS = {
  cover: "name",
  idea: "idea",
  positioning: "positioning",
  personality: "personality",
  logo: "logo",
  palette: "colour",
  faces: "type",
} as const;

/** What a page with no value holds: its question and where to answer it, or the page it waits for. */
export function askOf(m: Messages, page: BookPage): { text: string; at: string | null } | null {
  if (page.value !== null || page.opens === null) return null;
  const words = m.business.book;
  const after = AFTER[page.id];
  if (after !== undefined) return { text: fill(words.waitsForPage, { code: after }), at: null };
  const key = QUESTIONS[page.id as keyof typeof QUESTIONS];
  const line = page.id === "logo" ? words.goOnAt : words.answerAt;
  return { text: words.ask[key], at: fill(line, { node: nodeWord(m, page.opens) }) };
}

/**
 * The buttons beside a page (sections 3 and 10): the node it opens, and on 2.1 the picture, when
 * there is one to give.
 */
export function actionsOf(
  page: BookPage,
  picture: { src: string } | undefined,
): { open: BookNode | null; picture: boolean } {
  return {
    open: page.opens,
    picture: page.id === "logo" && page.value !== null && picture !== undefined,
  };
}

const isText = (value: unknown): value is BookText =>
  typeof value === "object" && value !== null && "runs" in value && "cut" in value;

/** True when a text of the page ends with an ellipsis on the sheet. */
export function isCut(page: BookPage): boolean {
  return Object.values(page.value ?? {}).some((value) =>
    (Array.isArray(value) ? value : [value]).some((item) => isText(item) && item.cut),
  );
}

/** `axis-words-1`: a point of a scale as words from its two ends. */
export function pointWords(m: Messages, { axis, point }: BookScale): string {
  const ends = m.business.axis[axis];
  const words = m.business.book.point;
  if (point === 3) return fill(words.between, { low: ends.low, high: ends.high });
  const end = point < 3 ? ends.low : ends.high;
  return point === 1 || point === 5 ? end : fill(words.leans, { end });
}

/** The page title while the print window is open, so the PDF file takes the brand's name (D5). */
export const printTitle = (m: Messages, name: string): string => `${m.business.book.title} ${name}`;
