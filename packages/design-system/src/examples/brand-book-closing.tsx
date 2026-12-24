"use client";

import {
  BOOK_WHITE,
  type BookColumn,
  type BookMakers,
  type BookSheetId,
} from "@orivilo/intent-engine";
import { fill } from "../i18n/messages/index";
import { logoIn, Piece } from "./brand-book-art";
import {
  box,
  classes,
  Frame,
  groundClass,
  Ours,
  type PageContext,
  PageSection,
  Say,
  Shape,
  type ValueOf,
} from "./brand-book-page";
import {
  chapterName,
  footRowOf,
  nodeWord,
  plain,
  SECTION_NO,
  titleOf,
  held,
} from "./brand-book-text";

/** The pages outside the chapters: the cover, the contents and what is not tested. */

/** The name and "Brand Book" at the start, the symbol run off the end, on the colour. */
function Cover({ c, value }: { c: PageContext; value: ValueOf<"cover"> }) {
  const { sheet, words, book, symbol, kit } = c;
  const white = book.theme.onSignature === BOOK_WHITE;
  const drafted = sheet.mark !== null;
  // A picked logo with no symbol of its own takes the big place itself.
  const hero = kit !== null && symbol === null && value.logo?.picked === true && !drafted;
  const wide = symbol !== null && white ? 486 : 1178;
  const small = symbol !== null ? box(51, 51, 236, 134) : box(51, 51, 220, 60);
  // With no symbol there is nothing for the light to stand behind.
  const light = symbol !== null || !white;
  const row = drafted ? footRowOf(c.m, c.locale, sheet) : null;
  const Heading = c.Heading;
  return (
    <PageSection c={c} ground={classes("g-signature ground-cover", !light && "no-light")}>
      {symbol !== null ? <Shape c={c} /> : null}
      {kit !== null && !hero ? (
        <div className="at small" style={small}>
          <Piece
            piece={logoIn(kit, symbol, symbol !== null ? 236 : 220, symbol !== null ? 134 : 60)}
            preserveAspectRatio="xMinYMin meet"
          />
        </div>
      ) : null}
      {hero && kit !== null ? (
        <Heading className="at hero" style={box(51, 214, 1178, 340)} aria-label={value.name}>
          <Piece piece={kit.whole} preserveAspectRatio="xMinYMid meet" />
        </Heading>
      ) : (
        <div className="at up name" style={box(51, 588, wide)}>
          <Say set={symbol !== null ? value.set.name : value.set.nameAlone} as={Heading} />
        </div>
      )}
      <p className="at up t56" style={box(51, 712)}>
        {words.title}
      </p>
      <div className="foot g-signature">
        <div className="fs on">
          {row === null ? null : (
            <p data-book-row="">
              <span className="b">{row.who}</span>{" "}
              <span className="why">
                <Ours text={row.line} />
              </span>
            </p>
          )}
          <p>
            {sheet.edition ? (
              <span className="draft-word" data-book-edition="">
                {words.edition}
              </span>
            ) : null}
            {kit !== null && sheet.logoArt !== null ? (
              <span className="made-by" data-book-made-by="">
                <Ours text={fill(words.picture, { id: sheet.logoArt.modelId })} />,{" "}
                <span className="nb">
                  <Ours text={words.piece} />
                </span>
              </span>
            ) : null}
          </p>
        </div>
      </div>
    </PageSection>
  );
}

/** A column for each chapter, and one for the page that closes the book. */
function Contents({ c, value }: { c: PageContext; value: ValueOf<"contents"> }) {
  const { words, book, m, symbol, kit } = c;
  const [first, , , fourth] = value.fields.map((field) => field.ground);
  const [a, z] = [held(first), held(fourth)];
  const rows = (column: BookColumn) => (
    <ul className="at t16 rows" style={box(column.section === "brand" ? 51 : 28, 204)}>
      {column.pages.map((page) => (
        <li
          key={page.id}
          className={page.asks ? "mute" : undefined}
          data-empty={page.asks ? "" : undefined}
        >
          <span className="fig">{page.n}</span>
          <span>
            {plain(titleOf(m, { id: page.id, section: column.section }))}
            {page.asks ? `, ${words.mark.open}` : ""}
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <Frame c={c} ground={groundClass(a)} corners={[a, z, a, z]}>
      <div className="cols">
        {book.contents.map((column, i) => {
          const field = held(value.fields[i]);
          const x = i === 0 ? 51 : 28;
          return (
            <div
              key={column.section ?? "closing"}
              className={classes("col f", groundClass(field.ground), field.line && "edge")}
            >
              <p
                className="at t16 mute"
                style={box(x, 114)}
                data-empty={column.bare ? "" : undefined}
              >
                {fill(words.pageNo, { n: column.from })}
              </p>
              <c.Heading className="at hd t33" style={box(x, 138)}>
                {chapterName(m, column.section)}
              </c.Heading>
              {rows(column)}
              {column.section !== null ? (
                <p
                  className="at up num acc"
                  style={box(x - 11, 704, undefined, undefined, { "--bk-s": 190 })}
                >
                  {SECTION_NO[column.section]}
                </p>
              ) : kit !== null ? (
                <div
                  className="at endlogo"
                  style={box(28, symbol !== null ? 460 : 530, 236, symbol !== null ? 150 : 80)}
                >
                  <Piece piece={symbol ?? kit.whole} preserveAspectRatio="xMinYMax meet" />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </Frame>
  );
}

/** Four empty rings, what code has measured, and where everything came from. */
function NotTested({ c, value }: { c: PageContext; value: ValueOf<"notTested"> }) {
  const { words, m, book } = c;
  const checks = words.checks;
  const part = (name: string, n: number, key: string) => (
    <span className="nb" key={key}>
      {name} <span className="fig mute">{n}</span>
    </span>
  );
  const groups: BookMakers = book.sources.filter((group) => group.by !== null);
  const ids = [...new Set([...value.ids, ...groups.flatMap((group) => group.ids)])];
  const { reads, rivals } = value.measured;
  const measured = [
    ...(reads === null ? [] : [fill(checks.pairs, { n: reads })]),
    ...(rivals === null ? [] : [fill(checks.rivals, { n: rivals })]),
  ];
  // With nothing measured and no page made, there is nothing to say where it came from.
  const empty = book.print.every((id: BookSheetId) => id === "contents" || id === "notTested");
  return (
    <Frame c={c} ground="g-canvas">
      <c.Heading className="at hd t40" style={box(51, 98)}>
        {plain(words.page.notTested)}
      </c.Heading>
      <p className="at t18" style={box(51, 156, 1178)}>
        <Ours text={value.hasLogo ? checks.lead : checks.leadNoLogo} />
      </p>
      <ol className="at rings" style={box(51, 208, 1178)}>
        {(["1", "2", "3", "4"] as const).map((i) => (
          <li key={i}>
            <i className="num">0{i}</i>
            <p className="hd t21">
              <Ours text={checks[i]} />
            </p>
          </li>
        ))}
      </ol>
      <div className="at rule made" style={box(51, 446, 1178)}>
        {empty ? null : (
          <>
            <div className="t16">
              {measured.length === 0 ? null : <p className="b">{checks.measured}</p>}
              {measured.map((line) => (
                <p key={line}>
                  <Ours text={line} />
                </p>
              ))}
            </div>
            <div className="t16 from">
              <p className="b">{checks.source}</p>
              <div className="who">
                {groups.map((group) => (
                  <p key={group.by} data-book-maker={group.by}>
                    <span className="b">{words.by[held(group.by)]}:</span>{" "}
                    {group.parts.map((p, i) => (
                      <span key={p.node}>
                        {i === 0 ? null : ", "}
                        {part(
                          p.node === "answers" ? checks.answers : nodeWord(m, p.node),
                          p.page,
                          p.node,
                        )}
                      </span>
                    ))}
                  </p>
                ))}
                <p className="mute ids">{fill(checks.ids, { ids: ids.join(", ") })}</p>
              </div>
            </div>
          </>
        )}
      </div>
      <p className="at up t18 b" style={box(51, 704, 1178)}>
        <Ours text={checks.end} />
      </p>
    </Frame>
  );
}

export function ClosingPage({
  c,
  value,
}: {
  c: PageContext;
  value: ValueOf<"cover"> | ValueOf<"contents"> | ValueOf<"notTested">;
}) {
  switch (value.page) {
    case "cover":
      return <Cover c={c} value={value} />;
    case "contents":
      return <Contents c={c} value={value} />;
    case "notTested":
      return <NotTested c={c} value={value} />;
  }
}
