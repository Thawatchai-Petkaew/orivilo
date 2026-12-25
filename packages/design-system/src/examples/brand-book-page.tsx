"use client";

import {
  BOOK_BLACK,
  BOOK_FOOT,
  BOOK_PAGE_FOOT,
  BOOK_PAGE_SHAPES,
  BOOK_WHITE,
  type BookGroundName,
  type BookPages,
  type BookRun,
  type BookSheet,
  type BookSheetId,
  type BookSheetValue,
  type BookText,
  type LogoKit,
  type LogoPiece,
} from "@orivilo/intent-engine";
import { type CSSProperties, Fragment, type ReactNode } from "react";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { fill, type Messages } from "../i18n/messages/index";
import { langOf, type MeasuredKit, Ours, Piece, piecesOf, symbolPieceOf } from "./brand-book-art";
import { BrandPage } from "./brand-book-brand";
import { ClosingPage } from "./brand-book-closing";
import { ColourTypePage } from "./brand-book-colour-type";
import { InUsePage } from "./brand-book-in-use";
import { type LogoRead, useLogoKit } from "./brand-book-logo-kit";
import { LogoPage } from "./brand-book-logo";
import type { BookSays } from "./brand-book-says";
import {
  footFitOf,
  footPartsOf,
  footRowOf,
  held,
  plain,
  sectionName,
  titleOf,
} from "./brand-book-text";

/**
 * One page of the customer's Brand Book (ORV-361 design sections 2 to 9): 1280 by 800 units painted
 * in the brand's own colours, at whatever width it is given; `book.css` turns it into a column under
 * 720 px and into one sheet of paper in print. It draws the record of `bookPagesOf` and nothing
 * else: no colour, text size or state is worked out here. Nothing on a page can be pressed: what is
 * on a page is what prints. The person's words are text nodes in `bdi`, never markup or a link.
 */
export interface BrandBookPageProps {
  book: BookPages;
  sheet: BookSheet;
  /** `bookSaysOf`'s result: our own large sentences, sized by the server beside the book. */
  says: BookSays;
  /** A draft's id to its picture's same-origin address. */
  sources?: Readonly<Record<string, string>> | undefined;
  /** Kits handed in by a draft's id, so a story draws with no picture to read. */
  kits?: Readonly<Record<string, LogoKit>> | undefined;
  /** Where the blank scenes of the in-use pages are served; with none their things stay flat. */
  scenes?: string | undefined;
  /** The level of the page's own heading: 2 on the long page, 3 in the viewer. */
  heading?: "h2" | "h3" | undefined;
}

/** What every page of a chapter file is drawn from. */
export type PageContext = {
  book: BookPages;
  sheet: BookSheet;
  /** Our own large sentence of this page, in the language shown; absent on most pages. */
  said: BookText | undefined;
  m: Messages;
  words: Messages["business"]["book"];
  locale: Locale;
  sources: Readonly<Record<string, string>>;
  kits: Readonly<Record<string, LogoKit>>;
  scenes: string | undefined;
  Heading: "h2" | "h3";
  /** The reading of the book's own logo, and what of it can stand on a page. */
  read: LogoRead;
  kit: MeasuredKit | null;
  symbol: LogoPiece | null;
};

export type ValueOf<I extends BookSheetValue["page"]> = Extract<BookSheetValue, { page: I }>;

// ----- places and properties -----

export type Vars = CSSProperties & Record<`--bk-${string}`, string | number | undefined>;

/** A box on the page, in units. */
export const box = (x: number, y: number, w?: number, h?: number, more?: Vars): Vars => ({
  "--bk-x": x,
  "--bk-y": y,
  ...(w === undefined ? {} : { "--bk-w": w }),
  ...(h === undefined ? {} : { "--bk-h": h }),
  ...more,
});

export const groundClass = (name: BookGroundName): string =>
  `g-${name === "signatureDark" ? "signature-dark" : name}`;

export const classes = (...names: Array<string | false | null | undefined>) =>
  names.filter(Boolean).join(" ");

export { langOf, Ours };

/** The brand's values, every colour once. */
function themeVars({ theme }: BookPages): Vars {
  return {
    "--bk-white": BOOK_WHITE,
    "--bk-black": BOOK_BLACK,
    "--bk-signature": theme.signature,
    "--bk-on-signature": theme.onSignature,
    "--bk-signature-rule": theme.signatureRule,
    "--bk-signature-dark": theme.signatureDark,
    "--bk-on-signature-dark": theme.onSignatureDark,
    "--bk-signature-dark-rule": theme.signatureDarkRule,
    "--bk-canvas": theme.canvas,
    "--bk-ink": theme.ink,
    "--bk-grey": theme.grey,
    "--bk-line": theme.line,
    "--bk-hair": theme.hair,
    "--bk-dark": theme.dark,
    "--bk-on-dark": theme.onDark,
    "--bk-grey-on-dark": theme.greyOnDark,
    "--bk-hair-on-dark": theme.hairOnDark,
    "--bk-deep": theme.deep,
    "--bk-accent": theme.accent,
    "--bk-logo": theme.logo,
    "--bk-open": theme.open,
    "--bk-open-1": theme.open1,
    "--bk-low": theme.low,
    "--bk-faint": theme.faint,
    "--bk-lit": theme.lit,
    "--bk-shade": theme.shade,
    "--bk-shape": theme.shape.hex,
    "--bk-shape-share": theme.shape.share,
    "--bk-shape-on-signature": theme.shapeOnSignature.hex,
    "--bk-shape-on-signature-share": theme.shapeOnSignature.share,
    "--bk-wrong": theme.wrong,
  };
}

// ----- text -----

/**
 * The runs of one block as the record gives them: a kept run never breaks, two kept runs may break
 * between, and `line` says a line starts at a run, on the sheet, on the phone or on both.
 */
export function Runs({ runs }: { runs: readonly BookRun[] }) {
  return (
    <>
      {runs.map((run, i) =>
        run.keep ? (
          <Fragment key={i}>
            {runs[i - 1]?.keep ? <wbr /> : null}
            <span className="nb" data-line={run.line}>
              {run.text}
            </span>
          </Fragment>
        ) : run.line !== undefined ? (
          <span key={i} data-line={run.line}>
            {run.text}
          </span>
        ) : (
          <Fragment key={i}>{run.text}</Fragment>
        ),
      )}
    </>
  );
}

/** The blocks of a set text, one space between two. */
export function Blocks({ blocks }: { blocks: readonly BookRun[][] }) {
  return (
    <>
      {blocks.map((runs, i) => (
        <Fragment key={i}>
          {i === 0 ? null : " "}
          <Runs runs={runs} />
        </Fragment>
      ))}
    </>
  );
}

/**
 * A large text in its box, drawn in the lines the record chose. `under`: a label stands over it, so
 * a text with a high mark starts 12 units lower.
 */
export function Say({
  set,
  as: Tag = "p",
  className,
  style,
  hidden = false,
  under = false,
}: {
  set: BookText;
  as?: "p" | "h2" | "h3" | "span" | undefined;
  className?: string | undefined;
  style?: Vars;
  hidden?: boolean;
  under?: boolean;
}) {
  const vars: Vars = {
    "--bk-s": set.size,
    "--bk-sp": set.phoneSize ?? set.size,
    "--bk-lh": set.leading,
    ...(set.cut ? { "--bk-n": set.maxLines ?? 1 } : {}),
    ...style,
  };
  return (
    <Tag
      className={classes("big", set.cut && "cut", className)}
      lang={set.lang}
      style={vars}
      data-book-cut={set.cut ? "" : undefined}
      data-high={under && set.high ? "" : undefined}
      aria-hidden={hidden ? true : undefined}
    >
      <bdi>
        <Blocks blocks={set.runs} />
      </bdi>
    </Tag>
  );
}

/** A small text of the person's, held to its lines, else cut with an ellipsis. */
export function Answer({ set }: { set: BookText }) {
  return (
    <p
      className={classes("ans", set.cut && "cut")}
      data-book-cut={set.cut ? "" : undefined}
      style={{ "--bk-s": set.size, "--bk-n": set.maxLines ?? undefined } as Vars}
    >
      <bdi lang={set.lang}>
        {set.runs.map((runs, i) => (
          <Runs key={i} runs={runs} />
        ))}
      </bdi>
    </p>
  );
}

/** The person's own words as they stand. */
export const Own = ({ text }: { text: string }) => <bdi lang={langOf(text)}>{text}</bdi>;

/** The number of a specimen: the page's, then its place. */
export const Fig = ({ c, i }: { c: PageContext; i: number }) => (
  <span className="fig">
    {c.sheet.n}.{i}
  </span>
);

// ----- the frame -----

type Corners = BookSheet["corners"];

/** The page itself: its ground, its language and its name. */
export function PageSection({
  c,
  ground,
  children,
}: {
  c: PageContext;
  ground: string;
  children: ReactNode;
}) {
  const { sheet } = c;
  const kind = sheet.id.endsWith("Opener") ? "opener" : sheet.id;
  return (
    <section
      className={classes("bk-page", `p-${kind}`, ground)}
      style={themeVars(c.book)}
      lang={c.locale}
      aria-label={plain(titleOf(c.m, sheet, c.book))}
      data-book-page={sheet.id}
      data-proto={sheet.proto}
      data-mark={sheet.mark ?? ""}
      data-book-logo={c.book.logo === null ? undefined : c.read.state}
    >
      {children}
    </section>
  );
}

/** A part of a row of the foot: it breaks between its own parts alone. */
function FootParts({ text }: { text: string }) {
  return (
    <>
      {footPartsOf(text).map((part, i) => (
        <Fragment key={i}>
          {i === 0 ? null : " "}
          <span className="nb">{part}</span>
        </Fragment>
      ))}
    </>
  );
}

/**
 * Who made the page and why it stands as it does. What the room cannot hold is left out of the
 * sheet and stays for the phone form.
 */
export function FootRow({ c, room, lines }: { c: PageContext; room: number; lines?: number }) {
  const row = footRowOf(c.m, c.locale, c.sheet);
  if (row === null) return null;
  const fit = footFitOf(row, c.sheet.row?.line === "stale", room, lines);
  const drop = (dropped: boolean) => (dropped ? "" : undefined);
  return (
    <p data-book-row="">
      <span className={row.marked ? "b" : "mute"} data-drop={drop(fit.who)}>
        <FootParts text={row.who} />
      </span>{" "}
      {row.line === null ? null : (
        <span className="why" data-drop={drop(fit.line)} data-alone={drop(fit.who && row.marked)}>
          <FootParts text={row.line} />
        </span>
      )}{" "}
      {row.cut === null ? null : (
        <span className="why" data-drop={drop(fit.cut)} data-cut-said="">
          <FootParts text={row.cut} />
        </span>
      )}
    </p>
  );
}

/** A label with the model's id in it: the id is one piece, and a line breaks before it. */
export function Labelled({ text, id }: { text: string; id: string }) {
  const [before = "", after = ""] = text.split("{id}");
  return (
    <>
      <Ours text={before} />
      <span className="nb">{id}</span>
      <Ours text={after} />
    </>
  );
}

/**
 * `logo-export-1`: the label of a logo's picture, and what was made from it. Nothing is said of a
 * picture that is not there, and nothing of the cut before the reading has said it.
 */
export function MadeBy({ c }: { c: PageContext }) {
  const art = c.sheet.logoArt;
  if (art === null || c.read.state === "failed") return null;
  const cut = c.kit !== null;
  // A piece stands only where there is one; the logo itself also stands as the picture.
  if (art.art === "piece" && !cut) return null;
  const foundNone = c.read.state === "ready" && c.read.kit.status === "none";
  return (
    <>
      <p className="made-by mute" data-book-made-by="">
        <Labelled text={c.words.picture} id={art.modelId} />
      </p>
      {cut || foundNone ? (
        <p className="made-by mute">
          <Ours text={cut ? c.words.piece : c.words.whole} />
        </p>
      ) : null}
    </>
  );
}

/** Pages that draw no title of their own: a screen reader still gets one heading on each. */
const UNTITLED: readonly BookSheetId[] = [
  "primary",
  "grounds",
  "colours",
  "reads",
  "colourRules",
  "typefaces",
];

/**
 * The one frame every page but the cover has: head start and end, foot start and end. `corners` are
 * the grounds under them, from the record. `room` and `last` are how wide the rows at the foot may
 * be where they must stay in a field, and `lines` how many the row of the state may take.
 */
export function Frame({
  c,
  ground,
  children,
  corners = c.sheet.corners,
  room = BOOK_PAGE_FOOT[c.sheet.id]?.room ?? BOOK_FOOT.room,
  last = BOOK_PAGE_FOOT[c.sheet.id]?.last ?? BOOK_FOOT.last,
  lines,
  end,
}: {
  c: PageContext;
  ground: string;
  children: ReactNode;
  corners?: Corners;
  room?: number;
  last?: number;
  lines?: number;
  end?: Vars | undefined;
}) {
  const { sheet, book, words } = c;
  const [hs, he, fs, fe] = corners.map(groundClass) as [string, string, string, string];
  const contents = sheet.id === "contents";
  const loading = book.logo !== null && c.read.state === "loading";
  return (
    <PageSection c={c} ground={ground}>
      <div className={`head ${hs}`}>
        <span className="hs on">
          {c.symbol !== null ? (
            <Piece piece={c.symbol} className="" />
          ) : loading ? null : (
            <bdi>{book.name}</bdi>
          )}
          <span className={c.symbol === null && !loading ? "no-symbol" : undefined}>
            {words.title}
          </span>
        </span>
        <span className={`he on ${he}`}>
          {/* The cover has no head of its own, also while it asks for the name. */}
          {contents
            ? words.page.contents
            : sheet.id === "cover"
              ? null
              : sectionName(c.m, sheet.section)}
        </span>
      </div>
      {sheet.value !== null && UNTITLED.includes(sheet.id) ? (
        <c.Heading className="sr">{plain(titleOf(c.m, sheet, c.book))}</c.Heading>
      ) : null}
      {children}
      <div className={`foot ${fs} end-${fe.slice(2)}`}>
        <div className="fs on" style={{ "--bk-fw": room } as Vars}>
          <FootRow c={c} room={room} {...(lines === undefined ? {} : { lines })} />
          {contents && book.waiting > 0 ? (
            <p className="on-screen-only">
              <Ours text={fill(words.waiting, { n: book.waiting })} />
            </p>
          ) : null}
          <p className="whose mute">
            <bdi>{book.name}</bdi>
            {sheet.edition ? <span data-book-edition="">{words.edition}</span> : null}
          </p>
        </div>
        <div className={`fe on ${fe}`} style={{ "--bk-ew": last, ...end } as Vars}>
          {sheet.id === "primary" ? null : <MadeBy c={c} />}
          <p className="mute fig" data-book-n="">
            {sheet.n}
          </p>
        </div>
      </div>
    </PageSection>
  );
}

/** The big shape: the symbol run off the page, or the whole name and never a part of it. */
export function Shape({ c }: { c: PageContext }) {
  const places = BOOK_PAGE_SHAPES[c.sheet.id];
  if (places === undefined || c.kit === null) return null;
  if (c.symbol !== null) {
    const [x, y, h] = places.symbol;
    return (
      <Piece
        piece={c.symbol}
        className="shape"
        style={box(x, y, undefined, h)}
        data-book-shape=""
      />
    );
  }
  if (places.name === null) return null;
  const [x, y, w] = places.name;
  return (
    <Piece
      piece={c.kit.whole}
      className="shape wordmark"
      style={box(x, y, w)}
      data-book-shape="name"
    />
  );
}

/** A page with nothing to show: its question on the background, and where to answer it. */
function Asks({ c }: { c: PageContext }) {
  return (
    <Frame c={c} ground="g-canvas">
      <p className="at t18 mute" style={box(51, 102)}>
        {plain(titleOf(c.m, c.sheet, c.book))}
      </p>
      <div className="at body" style={box(51, 138, 1178)} data-book-ask="">
        <Say set={held(c.said)} as={c.Heading} under />
      </div>
    </Frame>
  );
}

function Body({ c }: { c: PageContext }) {
  const value = c.sheet.value;
  if (value === null) return <Asks c={c} />;
  switch (value.page) {
    case "cover":
    case "contents":
    case "notTested":
      return <ClosingPage c={c} value={value} />;
    case "brandOpener":
    case "idea":
    case "name":
    case "market":
    case "positioning":
    case "audience":
    case "personality":
      return <BrandPage c={c} value={value} />;
    case "logoOpener":
    case "logoIdea":
    case "primary":
    case "grounds":
    case "doNot":
    case "history":
      return <LogoPage c={c} value={value} />;
    case "inUseOpener":
    case "glance":
    case "phones":
    case "poster":
    case "panel":
    case "picture":
    case "cardSign":
    case "papers":
    case "badge":
      return <InUsePage c={c} value={value} />;
    default:
      return <ColourTypePage c={c} value={value} />;
  }
}

/** One page in its room: it takes the width it is given. */
export function BrandBookPage({
  book,
  sheet,
  says,
  sources = {},
  kits = {},
  scenes,
  heading = "h2",
}: BrandBookPageProps) {
  const m = useMessages();
  const locale = useLocale();
  const id = book.logo?.draftId;
  const read = useLogoKit(
    id === undefined ? undefined : sources[id],
    id === undefined ? undefined : kits[id],
    id === undefined ? undefined : book.cuts[id],
  );
  const kit = book.logo === null ? null : piecesOf(read);
  const c: PageContext = {
    book,
    sheet,
    said: says[locale][sheet.id],
    m,
    words: m.business.book,
    locale,
    sources,
    kits,
    scenes,
    Heading: heading,
    read,
    kit,
    symbol: symbolPieceOf(kit, book.logo?.logoType === "wordmark"),
  };
  return (
    <div className="bk-room">
      <div className="bk">
        <Body c={c} />
      </div>
    </div>
  );
}
