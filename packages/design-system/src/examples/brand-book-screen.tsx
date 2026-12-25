"use client";

import {
  BOOK_SECTIONS,
  type BookPages,
  type BookSheet,
  type LogoKit,
} from "@orivilo/intent-engine";
import { useEffect, useRef, useState } from "react";
import { Button, PageHeader } from "../components/index";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { fill } from "../i18n/messages/index";
import { BusinessAccessNotice, type BusinessAccess } from "./business-access";
import { listOfWords } from "./business-text";
import { BrandBookPage } from "./brand-book-page";
import type { BookSays } from "./brand-book-says";
import { type LogoRead, logosRead, useLogoKit } from "./brand-book-logo-kit";
import { scenesPainted } from "./in-use-scenes";
import { nodeWord, printTitle, sectionName } from "./brand-book-text";

/**
 * The Brand Book of one project on one page (ORV-361 design section 10), at the address of the old
 * guidebook: its pages one under the other, a page's buttons under it, and the browser's own print
 * for paper or a PDF. Buttons stand under a page, never on it, and none of them prints. It holds the
 * record of `bookPagesOf`, which the server makes; it decides no state.
 */
export interface BrandBookScreenProps {
  access: BusinessAccess;
  /** Where the sign-in link of the signed-out notice goes. */
  signInHref: string;
  /** `bookPagesOf`'s result. Required when `access` is `ready`, ignored otherwise. */
  book?: BookPages | undefined;
  /** `bookSaysOf`'s result for that book, made by the server. Required with `book`. */
  says?: BookSays | undefined;
  /** The project's board. Required when `access` is `ready`. */
  boardHref?: string | undefined;
  /** The logo pictures: a draft's id to its address, and the one that can be downloaded. */
  pictures?: BookPictures | undefined;
  /** Kits handed in by a draft's id, so a story draws with no picture to read. */
  kits?: Readonly<Record<string, LogoKit>> | undefined;
  /** Where the blank scenes of the in-use pages are served; with none their things stay flat. */
  scenes?: string | undefined;
}

export type BookPictures = {
  sources: Readonly<Record<string, string>>;
  picture: { src: string; fileName: string } | null;
};

/** How long Print waits, at the most, until each picture of the book has come or failed. */
export const PICTURE_WAIT_MS = 15_000;
/** A wait longer than this says that it is working. */
const SAY_AFTER_MS = 500;

/** Waits until every picture has arrived, or for `wait`: else a page prints white. */
export async function picturesArrived(
  images: ReadonlyArray<Pick<HTMLImageElement, "complete" | "decode">>,
  wait = PICTURE_WAIT_MS,
): Promise<void> {
  const pending = images.filter((image) => !image.complete);
  if (pending.length === 0) return;
  await Promise.race([
    Promise.all(pending.map((image) => image.decode().catch(() => undefined))),
    new Promise((done) => setTimeout(done, wait)),
  ]);
}

const FRAME =
  "mx-auto flex w-full min-w-0 max-w-[73rem] flex-col gap-8 p-6 max-sm:p-4 print:block print:max-w-none print:p-0";

export function BrandBookScreen(props: BrandBookScreenProps) {
  const m = useMessages();
  if (props.access !== "ready") {
    return (
      <div className={FRAME} data-book="">
        <PageHeader title={m.business.book.title} />
        <BusinessAccessNotice access={props.access} signInHref={props.signInHref} />
      </div>
    );
  }
  if (props.book === undefined || props.says === undefined || props.boardHref === undefined) {
    throw new Error("BrandBookScreen: access ready needs a book, its sentences and a boardHref");
  }
  return (
    <ReadyBook
      book={props.book}
      says={props.says}
      boardHref={props.boardHref}
      pictures={props.pictures ?? { sources: {}, picture: null }}
      kits={props.kits ?? {}}
      scenes={props.scenes}
    />
  );
}

/** True once a wait has lasted long enough to be said. */
function useLate(waiting: boolean): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setLate(true), SAY_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [waiting]);
  return waiting && late;
}

function ReadyBook({
  book,
  says,
  boardHref,
  pictures,
  kits,
  scenes,
}: {
  book: BookPages;
  says: BookSays;
  boardHref: string;
  pictures: BookPictures;
  kits: Readonly<Record<string, LogoKit>>;
  scenes: string | undefined;
}) {
  const m = useMessages();
  const locale = useLocale();
  const words = m.business.book;
  const [printing, setPrinting] = useState(false);
  const saysWait = useLate(printing);
  // A press while one is on its way is dropped: the button shows it only after half a second.
  const onWay = useRef(false);
  const logoId = book.logo?.draftId;
  const read = useLogoKit(
    logoId === undefined ? undefined : pictures.sources[logoId],
    logoId === undefined ? undefined : kits[logoId],
    logoId === undefined ? undefined : book.cuts[logoId],
  );

  async function print() {
    if (onWay.current) return;
    onWay.current = true;
    setPrinting(true);
    const started = Date.now();
    await logosRead(
      Object.entries(pictures.sources)
        .filter(([id]) => kits[id] === undefined && book.cuts[id] !== undefined)
        .map(([id, src]) => ({ src, about: book.cuts[id] })),
      PICTURE_WAIT_MS,
    );
    // The pages draw what the readings gave before the pictures on them are counted.
    await new Promise((done) => setTimeout(done, 0));
    // Whether a thing is white or in the colour was known with the logo, so its scene is asked now.
    await scenesPainted(Math.max(0, PICTURE_WAIT_MS - (Date.now() - started)));
    await picturesArrived(
      [...document.querySelectorAll<HTMLImageElement>("[data-book] img")],
      Math.max(0, PICTURE_WAIT_MS - (Date.now() - started)),
    );
    setPrinting(false);
    // The browser names a saved PDF by the page's title; it never leaves this browser.
    const before = document.title;
    document.title = printTitle(m, book.name);
    window.addEventListener("afterprint", () => (document.title = before), { once: true });
    window.print();
    onWay.current = false;
  }

  const whole = (primary: boolean) => (
    <>
      <Button
        variant={primary ? "primary" : "secondary"}
        loading={saysWait}
        onClick={() => void print()}
        data-book-print=""
      >
        {words.print}
      </Button>
      <Button asChild variant="secondary">
        <a href={boardHref} data-back="">
          {words.back}
        </a>
      </Button>
    </>
  );

  const left = book.pages.length - book.print.length;
  const last = book.print.at(-1);
  const chapters = BOOK_SECTIONS.flatMap((section) => {
    const opener = book.pages.find((page) => page.section === section);
    return opener ? [{ section, id: opener.id }] : [];
  });

  return (
    <div className={FRAME} data-book="">
      <div className="flex min-w-0 flex-col gap-3 print:hidden">
        <PageHeader
          title={words.title}
          description={<bdi>{book.name}</bdi>}
          actions={whole(true)}
        />
        {book.outOfDate.length === 0 ? null : (
          <p className="m-0 text-body-sm text-text-secondary text-pretty" data-book-check="">
            {fill(words.printCheck, {
              chapters: listOfWords(
                locale,
                book.outOfDate.map(({ section }) => sectionName(m, section)),
              ),
            })}
          </p>
        )}
        {left === 0 ? null : (
          <p className="m-0 text-body-sm text-text-secondary text-pretty" data-book-left="">
            {fill(words.printEmpty, { n: left })}
          </p>
        )}
        <nav aria-label={words.page.contents} className="flex min-w-0 flex-wrap gap-x-4 gap-y-2">
          {chapters.map(({ section, id }) => (
            <Button key={section} asChild variant="link">
              <a href={`#book-${id}`}>{sectionName(m, section)}</a>
            </Button>
          ))}
        </nav>
      </div>
      {book.pages.map((page) => (
        <div
          key={page.id}
          id={`book-${page.id}`}
          className={`flex min-w-0 flex-col gap-3 print:block${page.id === last ? " bk-last" : ""}`}
          data-book-item={page.id}
          data-book-unprinted={book.print.includes(page.id) ? undefined : ""}
        >
          <BrandBookPage
            book={book}
            sheet={page}
            says={says}
            sources={pictures.sources}
            kits={kits}
            scenes={scenes}
          />
          <Under page={page} boardHref={boardHref} download={pictures.picture} read={read} />
        </div>
      ))}
      <div className="flex flex-wrap gap-2 print:hidden">{whole(false)}</div>
    </div>
  );
}

/** A page's buttons, under it at its start edge: the step it opens, the picture and its sentence. */
function Under({
  page,
  boardHref,
  download,
  read,
}: {
  page: BookSheet;
  boardHref: string;
  download: BookPictures["picture"];
  read: LogoRead;
}) {
  const m = useMessages();
  const words = m.business.book;
  const picture = page.id === "primary" && page.value !== null && read.state !== "failed";
  const reading = picture && read.state === "loading";
  const late = useLate(reading);
  const real = page.id === "audience" && page.value !== null;
  if (page.opens === null && !(picture && download !== null) && !real) return null;
  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 print:hidden"
      data-book-under=""
    >
      {page.opens === null ? null : (
        <Button asChild variant="secondary">
          <a href={`${boardHref}?step=${page.opens}`} data-book-open={page.opens}>
            {fill(words.open, { node: nodeWord(m, page.opens) })}
          </a>
        </Button>
      )}
      {picture && download !== null ? (
        <>
          {reading ? (
            <Button variant="secondary" disabled={!late} loading={late}>
              {words.download}
            </Button>
          ) : (
            <Button asChild variant="secondary">
              <a href={download.src} download={download.fileName} data-book-download="">
                {words.download}
              </a>
            </Button>
          )}
          <p className="m-0 min-w-0 flex-[1_1_13rem] text-body-sm text-text-secondary text-pretty">
            {words.downloadNote}
          </p>
        </>
      ) : null}
      {real ? (
        <p className="m-0 min-w-0 flex-[1_1_13rem] text-body-sm text-text-secondary text-pretty">
          {words.realCustomer}
        </p>
      ) : null}
    </div>
  );
}
