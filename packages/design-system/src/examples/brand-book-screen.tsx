"use client";

import type { BookPage, BrandBook } from "@orivilo/intent-engine";
import { useState } from "react";
import { Button, PageHeader } from "../components/index";
import { useMessages } from "../i18n/LocaleProvider";
import { fill } from "../i18n/messages/index";
import { BusinessAccessNotice, type BusinessAccess } from "./business-access";
import { type BookPicture, BookSheet } from "./brand-book";
import { actionsOf, nodeWord, printTitle } from "./brand-book-text";

/**
 * The Brand Book of one project on one page (ORV-361 design section 11), at the address of the old
 * guidebook: the 12 sheets one under the other, a page's buttons under it, and the browser's own
 * print for paper or a PDF. Buttons stand beside a page, never on it, and none of them prints. It
 * holds the record of `brandBookOf`, which the server makes; it decides no state.
 */
export interface BrandBookScreenProps {
  access: BusinessAccess;
  /** Where the sign-in link of the signed-out notice goes. */
  signInHref: string;
  /** `brandBookOf`'s result. Required when `access` is `ready`, ignored otherwise. */
  book?: BrandBook | undefined;
  /** The project's board. Required when `access` is `ready`. */
  boardHref?: string | undefined;
  /** The logo picture the book shows, the picked draft or the carried one. */
  picture?: BookPicture | undefined;
}

/** How long Print waits for a picture that has not arrived. */
export const PICTURE_WAIT_MS = 3000;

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
  if (props.book === undefined || props.boardHref === undefined) {
    throw new Error("BrandBookScreen: access ready needs a book and a boardHref");
  }
  return <ReadyBook book={props.book} boardHref={props.boardHref} picture={props.picture} />;
}

function ReadyBook({
  book,
  boardHref,
  picture,
}: {
  book: BrandBook;
  boardHref: string;
  picture: BookPicture | undefined;
}) {
  const m = useMessages();
  const words = m.business.book;
  const [failed, setFailed] = useState(false);

  async function print() {
    await picturesArrived([...document.querySelectorAll<HTMLImageElement>("[data-book] img")]);
    // The browser names a saved PDF by the page's title (design D5); it never leaves this browser.
    const before = document.title;
    document.title = printTitle(m, book.name);
    window.addEventListener("afterprint", () => (document.title = before), { once: true });
    window.print();
  }

  const whole = (primary: boolean) => (
    <>
      <Button
        variant={primary ? "primary" : "secondary"}
        onClick={() => void print()}
        data-book-print=""
      >
        {words.print}
      </Button>
      <Button asChild variant="secondary">
        <a href={boardHref} data-back="">
          {m.business.guidebook.backToBoard}
        </a>
      </Button>
    </>
  );

  const buttons = (page: BookPage) => {
    const actions = actionsOf(page, failed ? undefined : picture);
    if (actions.open === null && !actions.picture) return null;
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 print:hidden">
        {actions.open === null ? null : (
          <Button asChild variant="secondary">
            <a href={`${boardHref}?step=${actions.open}`} data-book-open={actions.open}>
              {fill(m.business.next.open, { node: nodeWord(m, actions.open) })}
            </a>
          </Button>
        )}
        {actions.picture && picture !== undefined ? (
          <>
            <Button asChild variant="secondary">
              <a href={picture.src} download={picture.fileName} data-book-download="">
                {words.download}
              </a>
            </Button>
            <p className="m-0 min-w-0 flex-[1_1_13rem] text-body-sm text-text-secondary text-pretty">
              {words.downloadNote}
            </p>
          </>
        ) : null}
      </div>
    );
  };

  return (
    <div className={FRAME} data-book="">
      <div className="print:hidden">
        <PageHeader
          title={words.title}
          description={<bdi>{book.name}</bdi>}
          actions={whole(true)}
        />
      </div>
      {book.pages.map((page, i) => (
        <div
          key={page.id}
          className={`flex min-w-0 flex-col gap-3 print:block${i === book.pages.length - 1 ? " bk-last" : ""}`}
          data-book-item={page.id}
        >
          <BookSheet
            book={book}
            page={page}
            picture={picture}
            pictureFailed={failed}
            onPictureError={() => setFailed(true)}
          />
          {buttons(page)}
        </div>
      ))}
      <div className="flex flex-wrap gap-2 print:hidden">{whole(false)}</div>
    </div>
  );
}
