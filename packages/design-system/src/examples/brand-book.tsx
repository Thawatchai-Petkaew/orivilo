"use client";

import {
  BOOK_SPECIMENS,
  BOOK_WHITE,
  type BookNode,
  type BookPage,
  type BookPaint,
  bookSet,
  type BookText,
  type BookValue,
  type BrandBook,
  TYPOGRAPHY_FAMILIES,
} from "@orivilo/intent-engine";
import { type CSSProperties, Fragment, type ReactNode, useId } from "react";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { fill } from "../i18n/messages/index";
import { logoTypeWord } from "./business-text";
import {
  askOf,
  chapterLabel,
  footOf,
  isCut,
  markWord,
  nodeWord,
  pointWords,
} from "./brand-book-text";
import { Phrases } from "./color-view";

/**
 * One page of the customer's Brand Book (ORV-361 design sections 2 to 8): a sheet of paper in two
 * parts, the book's own voice in a white column and the brand in the field beside it. It draws the
 * record of `brandBookOf` and nothing else, at whatever width it is given; `book.css` turns it into
 * a column under 720 px and into one page of paper in print. Nothing on a sheet can be pressed: what
 * is on the page is what prints. The person's text is a text node in `bdi`, never markup or a link.
 */

/** The picture of the logo draft the book shows: its own address and the number the board gives it. */
export type BookPicture = { src: string; draftNumber: number; fileName: string };

export interface BookSheetProps {
  book: BrandBook;
  page: BookPage;
  picture?: BookPicture | undefined;
  /** True when the picture could not be loaded: a line stands in its place. */
  pictureFailed?: boolean | undefined;
  onPictureError?: (() => void) | undefined;
}

type Vars = CSSProperties & Record<`--bk-${string}`, string | number>;

const varsOf = (paint: BookPaint): Vars => ({
  "--bk-paper": BOOK_WHITE,
  "--bk-ink": paint.ink,
  "--bk-grey": paint.grey,
  "--bk-line": paint.line,
  "--bk-flood": paint.flood,
  "--bk-on-flood": paint.onFlood,
  "--bk-canvas": paint.canvas,
  "--bk-dark": paint.dark,
  "--bk-on-dark": paint.onDark,
  "--bk-accent": paint.accent,
  "--bk-accent-canvas": paint.accentOnCanvas,
});

const classes = (...names: Array<string | false | null | undefined>) =>
  names.filter(Boolean).join(" ");

/**
 * A text of the person's, by the rules of section 5: large Thai type one block for each phrase, a
 * kept run never broken, and a text held to lines ends with an ellipsis on the sheet.
 */
function Typed({
  text,
  className,
  big = false,
  style,
  as: Tag = "p",
  id,
}: {
  text: BookText;
  className?: string;
  big?: boolean;
  style?: CSSProperties;
  as?: "p" | "h2";
  id?: string;
}) {
  // A cut text is running lines: the clamp counts a phrase block as one line.
  const phrased = big && text.lang === "th" && !text.cut;
  const vars: Vars = {
    ...(big
      ? {
          "--bk-s": text.size,
          "--bk-sc": text.phoneSize ?? text.size,
          "--bk-lh": text.leading,
        }
      : {}),
    ...(text.maxLines === null ? {} : { "--bk-n": text.maxLines }),
    ...style,
  };
  return (
    <Tag
      id={id}
      className={classes(big && "bk-big", text.maxLines !== null && "bk-clamp", className)}
      data-latin={big && text.lang === "en" ? "" : undefined}
      data-book-cut={text.cut ? "" : undefined}
      lang={text.lang}
      style={vars}
    >
      <bdi>
        {text.runs.map((runs, block) => {
          const content = runs.map((run, i) =>
            run.keep ? (
              <span key={i} className="bk-nb">
                {run.text}
              </span>
            ) : (
              <Fragment key={i}>{run.text}</Fragment>
            ),
          );
          return (
            <Fragment key={block}>
              {block === 0 ? null : " "}
              {phrased ? <span className="bk-ph">{content}</span> : content}
            </Fragment>
          );
        })}
      </bdi>
    </Tag>
  );
}

/** A specimen's number and its name. */
function Figure({ code, children }: { code: string; children: ReactNode }) {
  return (
    <>
      <span className="bk-fig">{code}</span> {children}
    </>
  );
}

function Mark({ page }: { page: BookPage }) {
  const word = markWord(useMessages(), page.mark);
  return word === null ? null : (
    <span className="bk-small bk-chip" data-book-mark={page.mark}>
      {word}
    </span>
  );
}

/** The book's own column: chapter, number, title, one line of help, and what the page waits for. */
function Side({
  book,
  page,
  titleId,
  children,
}: {
  book: BrandBook;
  page: BookPage;
  titleId: string;
  children?: ReactNode;
}) {
  const m = useMessages();
  const locale = useLocale();
  const words = m.business.book;
  const foot = footOf(m, locale, page);
  const help = words.help[page.id as keyof typeof words.help];
  return (
    <div className="bk-side">
      <div className="bk-top">
        <p className="bk-small bk-strong">
          {page.chapter === null ? words.title : chapterLabel(m, page.chapter)}
        </p>
        <Mark page={page} />
      </div>
      <p className="bk-code">{page.code}</p>
      <h2 className="bk-title" id={titleId}>
        <Phrases text={words.page[page.id]} />
      </h2>
      {help === undefined ? null : (
        <p className="bk-body bk-intro">
          <Phrases text={help} />
        </p>
      )}
      {children}
      <div className="bk-notes bk-small">
        {foot.by === null ? null : (
          <p className="bk-grey" data-book-by="">
            <Phrases text={foot.by} />
          </p>
        )}
        {foot.stale === null ? null : (
          <p className="bk-strong" data-book-stale="">
            <Phrases text={foot.stale} />
          </p>
        )}
        {foot.waits === null ? null : (
          <p className="bk-strong" data-book-waits="">
            {foot.waits}
          </p>
        )}
        {isCut(page) ? (
          <p className="bk-grey" data-book-cut-note="">
            <Phrases text={words.cut} />
          </p>
        ) : null}
      </div>
      <div className="bk-small bk-folio">
        <bdi>{book.name}</bdi>
        <span className="bk-strong bk-fig">{page.n}</span>
      </div>
    </div>
  );
}

/** A fixed question or line in large type, sized like the brand's own texts. */
function Large({
  text,
  box,
  as: Tag = "p",
  id,
}: {
  text: string;
  box: "headline" | "statement";
  as?: "p" | "h2";
  id?: string;
}) {
  const set = bookSet(text.replaceAll("\u200B", ""), box);
  const style: Vars = {
    "--bk-s": set.size,
    "--bk-sc": set.phoneSize ?? set.size,
    "--bk-lh": set.leading,
  };
  return (
    <Tag id={id} className="bk-big" data-latin={set.lang === "en" ? "" : undefined} style={style}>
      <Phrases text={text} />
    </Tag>
  );
}

/** A page with nothing to show: its question, or the page it waits for, and where to go. */
function Ask({ page }: { page: BookPage }) {
  const ask = askOf(useMessages(), page);
  return ask === null ? null : (
    <div className="bk-field bk-on-canvas bk-pad" data-book-ask="">
      <Large text={ask.text} box="statement" />
      {ask.at === null ? null : <p className="bk-body bk-ask-at">{ask.at}</p>}
    </div>
  );
}

type Of<I extends BookValue["page"]> = Extract<BookValue, { page: I }>;
type Props<I extends BookValue["page"]> = BookSheetProps & { value: Of<I>; titleId: string };

/** A named extra of the column, such as "the one thing to remember". */
function Extra({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="bk-small bk-grey">{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

function Idea({ value, ...props }: Props<"idea">) {
  const m = useMessages();
  return (
    <>
      <Side {...props}>
        {value.remember === null ? null : (
          <dl className="bk-aside">
            <Extra label={m.business.field.remember}>
              <Typed text={value.remember} className="bk-body bk-strong" />
            </Extra>
          </dl>
        )}
      </Side>
      <div
        className={classes(
          "bk-field bk-on-flood bk-pad bk-say",
          props.book.paint.floodEdge && "bk-edge",
        )}
      >
        <Typed text={value.idea} big />
      </div>
    </>
  );
}

/** An answer's type step by the size the record gave it. */
const STEP: Record<number, string> = { 26: "bk-mid", 22: "bk-body", 18: "bk-small" };

function Business({ value, ...props }: Props<"business">) {
  const m = useMessages();
  const empty = m.business.state.empty;
  const cells = ["customers", "problem", "alternatives", "value"] as const;
  return (
    <>
      <Side {...props}>
        <dl className="bk-aside">
          <Extra label={m.business.field.industry}>
            {value.industry === null ? (
              <p className="bk-body bk-grey">{empty}</p>
            ) : (
              <Typed text={value.industry} className="bk-body" />
            )}
          </Extra>
          {value.website === null ? null : (
            <Extra label={m.business.field.website}>
              <Typed text={value.website} className="bk-body" />
            </Extra>
          )}
        </dl>
      </Side>
      <div className="bk-field bk-on-paper bk-words">
        <dl className="bk-offer">
          <dt className="bk-small bk-grey">
            <Figure code="1.2.1">{m.business.field.offer}</Figure>
          </dt>
          <dd>
            <Typed
              text={value.offer ?? bookSet(empty, "offer")}
              big
              {...(value.offer === null ? { className: "bk-grey" } : {})}
            />
          </dd>
        </dl>
        <dl className="bk-grid">
          {cells.map((key, i) => {
            const answer = value[key];
            return (
              <div className="bk-cell" key={key}>
                <dt className="bk-small bk-grey">
                  <Figure code={`1.2.${i + 2}`}>{m.business.field[key]}</Figure>
                </dt>
                <dd>
                  {answer === null ? (
                    <p className="bk-mid bk-grey">{empty}</p>
                  ) : (
                    <Typed text={answer} className={STEP[answer.size] ?? "bk-small"} />
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
    </>
  );
}

function Positioning({ value, ...props }: Props<"positioning">) {
  const m = useMessages();
  const { paint } = props.book;
  return (
    <>
      <Side {...props} />
      <div
        className={classes(
          "bk-field bk-on-canvas bk-pad bk-say",
          paint.canvas === BOOK_WHITE && "bk-flush",
        )}
      >
        <Typed text={value.statement} big />
        {value.architecture === null ? (
          <span />
        ) : (
          <dl>
            <dt className="bk-small bk-grey">{nodeWord(m, "architecture")}</dt>
            <dd className="bk-body">
              <Phrases
                text={
                  value.architecture === "single"
                    ? m.business.book.architecture
                    : m.business.architecture.notInVersion
                }
              />
            </dd>
          </dl>
        )}
      </div>
    </>
  );
}

function Personality({ value, ...props }: Props<"personality">) {
  const m = useMessages();
  const [first] = value.words ?? [];
  return (
    <>
      <Side {...props}>
        {value.never === null ? null : (
          <dl className="bk-aside">
            <Extra label={m.business.field.never}>
              <Typed text={value.never} className="bk-body bk-strong" />
            </Extra>
          </dl>
        )}
      </Side>
      <div className="bk-field bk-on-paper bk-words bk-persona">
        <div>
          {value.words === null || first === undefined ? (
            value.sentence === null ? null : (
              <Typed text={value.sentence} big />
            )
          ) : (
            <ul>
              {value.words.map((word) => (
                <li key={word.text}>
                  <Typed text={word} big />
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="bk-scales">
          {value.scales.map((scale) => {
            const ends = m.business.axis[scale.axis];
            const end = (side: "low" | "high") => (
              <span
                className={classes(`bk-${side}`, scale.bold === side ? "bk-strong" : "bk-grey")}
              >
                {ends[side]}
              </span>
            );
            return (
              <div className="bk-scale bk-body" key={scale.axis}>
                {end("low")}
                <span className="bk-dots" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((point) => (
                    <i key={point} data-on={point === scale.point ? "" : undefined} />
                  ))}
                </span>
                {end("high")}
                <span className="sr-only">{pointWords(m, scale)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

/** The logo picture, never cut, recoloured or blended (`book-logo-1`), or the line that it failed. */
function Picture({ book, picture, pictureFailed, onPictureError }: Omit<BookSheetProps, "page">) {
  const m = useMessages();
  if (picture === undefined || pictureFailed) {
    return (
      <p className="bk-picture-failed bk-body" data-book-picture="failed">
        <span>
          <Phrases text={m.business.logoMark.imageFailed} />
        </span>
      </p>
    );
  }
  return (
    <img
      className="bk-picture"
      data-book-picture=""
      src={picture.src}
      alt={fill(m.business.logoMark.alt, { n: picture.draftNumber, name: book.name })}
      width={1024}
      height={1024}
      // A picture that failed before the page was live fires no event of its own.
      ref={(img) => {
        if (img?.complete && img.naturalWidth === 0) onPictureError?.();
      }}
      onError={onPictureError}
    />
  );
}

/** "AI draft picture" and the model id (`logo-export-1`); an id breaks after its slash only. */
function PictureLabel({ modelId }: { modelId: string }) {
  const m = useMessages();
  return (
    <p className="bk-small" data-book-picture-label="">
      {m.business.book.aiPicture} <ModelId id={modelId} />
    </p>
  );
}

function ModelId({ id }: { id: string }) {
  const parts = id.split("/");
  return (
    <span className="bk-grey">
      {parts.map((part, i) => (
        <Fragment key={i}>
          <span className="bk-nb">
            {part}
            {i < parts.length - 1 ? "/" : ""}
          </span>
          <wbr />
        </Fragment>
      ))}
    </span>
  );
}

function Logo({ value, ...props }: Props<"logo">) {
  const m = useMessages();
  return (
    <>
      <Side {...props}>
        {value.logoType === null ? null : (
          <p className="bk-body bk-intro">{logoTypeWord(m, value.logoType)}</p>
        )}
      </Side>
      <div className="bk-field bk-on-paper bk-onelogo">
        <Picture {...props} />
        <div className="bk-onelogo-cap">
          <PictureLabel modelId={value.modelId} />
        </div>
      </div>
    </>
  );
}

function Grounds({ value, ...props }: Props<"grounds">) {
  const words = useMessages().business.book;
  const caption = (code: string, ground: keyof typeof words.ground) => (
    <>
      <p className="bk-small bk-strong">
        <Figure code={code}>{words.ground[ground]}</Figure>
      </p>
      <PictureLabel modelId={value.modelId} />
    </>
  );
  const plate = (className: string, code: string, ground: "colour" | "dark") => (
    <div className={classes("bk-ground", className)} data-book-ground={ground}>
      <div className="bk-plate">
        <Picture {...props} />
        <div className="bk-plate-cap">{caption(code, ground)}</div>
      </div>
    </div>
  );
  return (
    <>
      <Side {...props} />
      <div className="bk-field bk-on-paper bk-grounds">
        <div className="bk-onwhite" data-book-ground="white">
          <Picture {...props} />
        </div>
        <div className="bk-onwhite-cap">{caption("2.2.1", "white")}</div>
        {plate(classes("bk-on-flood", props.book.paint.floodEdge && "bk-edge"), "2.2.2", "colour")}
        {plate(classes("bk-on-dark", value.darkEdge && "bk-edge"), "2.2.3", "dark")}
      </div>
    </>
  );
}

function Palette({ value, ...props }: Props<"palette">) {
  const words = useMessages().business.book;
  const half = (mode: "light" | "dark") => {
    const side = value[mode];
    const [main, onMain] = side.tones;
    return (
      <div className="bk-half" style={{ background: side.ground, color: side.ink }}>
        <div
          className={classes("bk-block", main?.edge && "bk-edge")}
          style={{ background: main?.hex, color: onMain?.hex }}
        >
          <p
            className="bk-big"
            aria-hidden="true"
            style={{ "--bk-s": 104, "--bk-sc": 60, "--bk-lh": 1.2 } as Vars}
          >
            {BOOK_SPECIMENS.pair[value.script]}
          </p>
        </div>
        <div className="bk-tones">
          <p className="bk-small bk-strong">{words.side[mode]}</p>
          <ul className="bk-tones-list">
            {side.tones.map((tone) => (
              <li className="bk-tone" key={tone.code}>
                <span
                  className={classes("bk-swatch", tone.edge && "bk-edge")}
                  style={{ background: tone.hex }}
                  data-book-swatch={tone.hex}
                  aria-hidden="true"
                />
                <div>
                  <p className="bk-small" style={{ color: side.grey }}>
                    <Figure code={tone.code}>{words.colour[tone.role]}</Figure>
                  </p>
                  <p className="bk-hex">{tone.hex}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  };
  return (
    <>
      <Side {...props}>
        {value.name === null && value.reason === null ? null : (
          <div className="bk-aside">
            {value.name === null ? null : <Typed text={value.name} className="bk-body bk-strong" />}
            {value.reason === null ? null : <Typed text={value.reason} className="bk-body" />}
          </div>
        )}
      </Side>
      <div className="bk-field bk-halves">
        {half("light")}
        {half("dark")}
      </div>
    </>
  );
}

function Pairs({ value, ...props }: Props<"pairs">) {
  const words = useMessages().business.book;
  return (
    <>
      <Side {...props} />
      <div className="bk-field bk-on-paper bk-pairs">
        {value.rows.map((row) => (
          <div className="bk-pair" key={row.id} data-book-pair={row.id}>
            {/* A sample that does not read is drawn all the same: seeing it is the point. */}
            <span
              className={classes("bk-sample", row.edge && "bk-edge")}
              style={{ background: row.bg, color: row.fg }}
              data-book-sample={row.verdict}
              aria-hidden="true"
            >
              <span
                className="bk-big"
                style={{ "--bk-s": 60, "--bk-sc": 34, "--bk-lh": 1.3 } as Vars}
              >
                {BOOK_SPECIMENS.pair[value.script]}
              </span>
            </span>
            <p
              className="bk-big bk-ratio bk-fig"
              style={{ "--bk-s": 50, "--bk-sc": 30, "--bk-lh": 1.1 } as Vars}
            >
              {row.ratio.toFixed(2)}
            </p>
            <div className="bk-reading">
              <p className="bk-small bk-grey">
                <Figure code={row.code}>{words.pair[row.id]}</Figure>
              </p>
              <p className="bk-body bk-strong">
                <Phrases text={words.reads[row.verdict]} />
              </p>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

const familyOf = (face: string): string =>
  TYPOGRAPHY_FAMILIES.find((family) => family.id === face)?.family ?? "";

function Faces({ value, ...props }: Props<"faces">) {
  const words = useMessages().business.book;
  const { paint } = props.book;
  return (
    <>
      <Side {...props} />
      <div className="bk-field bk-on-canvas">
        {value.rows.map((row) => {
          const family = familyOf(row.face);
          const reading = row.face === "sarabun";
          const fontFamily = `"${family}", "Inter", sans-serif`;
          return (
            <div
              className={classes("bk-face", paint.canvas === BOOK_WHITE && "bk-flush")}
              key={row.face}
              data-book-face={family}
            >
              <p className="bk-small">
                <Figure code={row.code}>{words.role[row.role]}</Figure>
                {row.face === "inter" ? null : <span className="bk-strong"> {family}</span>}
              </p>
              <p
                className="bk-big"
                data-book-face-name=""
                style={
                  {
                    "--bk-s": value.alone ? 232 : 98,
                    "--bk-sc": 60,
                    "--bk-lh": row.face === "inter" ? 1.15 : 1.42,
                    fontFamily,
                    fontWeight: reading ? 400 : 600,
                  } as Vars
                }
              >
                {BOOK_SPECIMENS.face[row.face]}
              </p>
              <p
                className="bk-big"
                style={
                  {
                    "--bk-s": value.alone ? 60 : 42,
                    "--bk-sc": 24,
                    "--bk-lh": 1.45,
                    fontFamily,
                    fontWeight: reading ? 400 : 500,
                  } as Vars
                }
              >
                {BOOK_SPECIMENS.sample[row.sample]}
              </p>
            </div>
          );
        })}
      </div>
    </>
  );
}

function AtWork({ value, ...props }: Props<"atWork">) {
  const words = useMessages().business.book;
  const { paint } = props.book;
  const label = (code: string, name: keyof typeof words.level) => (
    <p className="bk-small bk-grey">
      <Figure code={code}>{words.level[name]}</Figure>
    </p>
  );
  // A level under the headline: its label in a column of its own, the text beside it.
  const level = (code: string, name: keyof typeof words.level, text: BookText, type: string) => (
    <div className="bk-level">
      {label(code, name)}
      <Typed text={text} className={type} />
    </div>
  );
  return (
    <>
      <Side {...props} />
      <div
        className={classes(
          "bk-field bk-on-canvas bk-pad bk-work",
          paint.canvas === BOOK_WHITE && "bk-flush",
        )}
      >
        <div>
          {value.headline === null ? null : (
            <>
              {label("4.2.1", "headline")}
              <Typed text={value.headline} big className="bk-headline" />
            </>
          )}
        </div>
        <div className="bk-levels">
          {value.subheading === null
            ? null
            : level("4.2.2", "subheading", value.subheading, "bk-lead")}
          {value.reading === null ? null : level("4.2.3", "reading", value.reading, "bk-body")}
          {value.small === null ? null : level("4.2.4", "small", value.small, "bk-small")}
        </div>
      </div>
    </>
  );
}

function Sources(props: BookSheetProps & { titleId: string }) {
  const m = useMessages();
  const words = m.business.book;
  return (
    <>
      <Side {...props} />
      <div className="bk-field bk-on-paper bk-from">
        <div>
          {props.book.makers.map((group) => (
            <div className="bk-maker" key={group.by ?? "none"} data-book-maker={group.by ?? "none"}>
              <p className="bk-mid bk-strong">
                <Phrases text={group.by === null ? m.business.state.empty : words.by[group.by]} />
              </p>
              <div>
                <p className="bk-body bk-made">
                  {group.parts.map((part) => (
                    <span key={part.node}>
                      {part.node === "answers" ? words.answers : nodeWord(m, part.node as BookNode)}{" "}
                      <span className="bk-grey bk-fig">{part.page}</span>
                    </span>
                  ))}
                </p>
                {group.by === null || group.ids.length === 0 ? null : (
                  <p className="bk-small bk-grey bk-ids">
                    {group.ids.map((id, i) => (
                      <Fragment key={id}>
                        <ModelId id={i < group.ids.length - 1 ? `${id},` : id} />{" "}
                      </Fragment>
                    ))}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
        <p className="bk-lead">
          <Phrases text={words.end} />
        </p>
      </div>
    </>
  );
}

function Cover({ book, page, titleId }: BookSheetProps & { titleId: string }) {
  const m = useMessages();
  const locale = useLocale();
  const words = m.business.book;
  const foot = footOf(m, locale, page);
  const ask = askOf(m, page);
  const value = page.value?.page === "cover" ? page.value : null;
  return (
    <>
      <div className={classes("bk-cover-field bk-on-flood", book.paint.floodEdge && "bk-edge")}>
        {value === null ? (
          <Large text={words.ask.name} box="headline" as="h2" id={titleId} />
        ) : (
          <Typed text={value.name} big as="h2" id={titleId} />
        )}
      </div>
      <div className="bk-foot">
        <p className="bk-lead">{words.title}</p>
        <p className="bk-small">
          {ask?.at ? <span className="bk-strong">{ask.at} </span> : null}
          {foot.by === null ? null : <span className="bk-grey">{foot.by} </span>}
          {foot.stale === null ? null : <span className="bk-strong">{foot.stale} </span>}
          {foot.waits === null ? null : <span className="bk-strong">{foot.waits}</span>}
        </p>
        <Mark page={page} />
      </div>
    </>
  );
}

function Body(props: BookSheetProps & { titleId: string }) {
  const { page } = props;
  if (page.id === "cover") return <Cover {...props} />;
  if (page.id === "sources") return <Sources {...props} />;
  const value = page.value;
  if (value === null) {
    return (
      <>
        <Side {...props} />
        <Ask page={page} />
      </>
    );
  }
  switch (value.page) {
    case "cover":
      return null;
    case "idea":
      return <Idea {...props} value={value} />;
    case "business":
      return <Business {...props} value={value} />;
    case "positioning":
      return <Positioning {...props} value={value} />;
    case "personality":
      return <Personality {...props} value={value} />;
    case "logo":
      return <Logo {...props} value={value} />;
    case "grounds":
      return <Grounds {...props} value={value} />;
    case "palette":
      return <Palette {...props} value={value} />;
    case "pairs":
      return <Pairs {...props} value={value} />;
    case "faces":
      return <Faces {...props} value={value} />;
    case "atWork":
      return <AtWork {...props} value={value} />;
  }
}

/** One page in its room: it takes the width it is given. */
export function BookSheet(props: BookSheetProps) {
  const titleId = useId();
  const locale = useLocale();
  const { book, page } = props;
  return (
    <div className="bk-room">
      <div className="bk">
        <section
          className={classes("bk-page", page.id === "cover" && "bk-cover")}
          style={varsOf(book.paint)}
          lang={locale}
          aria-labelledby={titleId}
          data-book-page={page.id}
        >
          <Body {...props} titleId={titleId} />
        </section>
      </div>
    </div>
  );
}
