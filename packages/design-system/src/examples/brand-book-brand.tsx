"use client";

import {
  BOOK_RING_BOX,
  type BookGroundName,
  type BookRing,
  type BookText,
} from "@orivilo/intent-engine";
import type { ReactNode } from "react";
import { fill } from "../i18n/messages/index";
import { familyWord } from "./business-text";
import {
  Blocks,
  box,
  classes,
  Fig,
  Frame,
  groundClass,
  Ours,
  Own,
  type PageContext,
  Say,
  Answer,
  Shape,
  type ValueOf,
  type Vars,
} from "./brand-book-page";
import { chapterName, nodeWord, plain, SECTION_NO, titleOf, held } from "./brand-book-text";

/** Chapter 01, the brand: its opener and pages 4 to 9 of the book. */

/** The numeral, the chapter's name and its pages; the symbol, very large. */
export function Opener({ c, children }: { c: PageContext; children?: ReactNode }) {
  const { sheet, book, m } = c;
  const section = held(sheet.section);
  const pages = held(book.contents.find((column) => column.section === section)).pages;
  const ground = sheet.ground;
  return (
    <Frame c={c} ground={`g-deep ground-${ground}`}>
      <Shape c={c} />
      <p className="at num acc" style={box(40, 98, undefined, undefined, { "--bk-s": 192 })}>
        {SECTION_NO[section]}
      </p>
      <c.Heading className="at hd t52" style={box(51, 290)}>
        {chapterName(m, section)}
      </c.Heading>
      {children}
      <ul className="at up list t17" style={box(51, 704, 470)}>
        {pages.map((page) => (
          <li key={page.id} data-empty={page.asks ? "" : undefined}>
            <span className="fig mute">{page.n}</span>
            <span className={page.asks ? "mute" : undefined}>
              {plain(titleOf(m, { id: page.id, section }, book))}
            </span>
          </li>
        ))}
      </ul>
    </Frame>
  );
}

/** The one idea, as large as it goes, and three short notes under a line. */
function Idea({ c, value }: { c: PageContext; value: ValueOf<"idea"> }) {
  const { words } = c;
  // A note set in four lines: all the notes start higher, or the foot reads as a fifth.
  const top = value.notes.some((note) => note.set.size === 16) ? 546 : 558;
  const label = {
    offer: words.field.offer,
    remember: words.field.remember,
    industry: words.field.industry,
  };
  return (
    <Frame c={c} ground="g-deep ground-open">
      {value.nameRoom || c.symbol !== null ? <Shape c={c} /> : null}
      <p className="at t18 mute" style={box(51, 102)}>
        {words.page.idea}
      </p>
      <div className="at body" style={box(51, 138, 1178)}>
        <Say set={value.set.idea} as={c.Heading} under />
      </div>
      <div className="notes">
        {value.notes.map((note) => (
          <div key={note.id} className="at rule note" style={box(note.x, top, 366)}>
            <p className="t16 b">{label[note.id]}</p>
            <Answer set={note.set} />
          </div>
        ))}
      </div>
    </Frame>
  );
}

/** The name over three grounds in one line; its ink changes at each border. */
function Name({ c, value }: { c: PageContext; value: ValueOf<"name"> }) {
  const { words, m } = c;
  const x = [0, 508, 874];
  const drafted = value.fromForm;
  const lab = (i: number, title: string, head: string, note: string) => (
    <div className="lab" style={{ "--bk-in": i ? 30 : 51 } as Vars}>
      <p className="t16 mute">
        <Fig c={c} i={i + 1} /> {title}
      </p>
      <p className="hd t27">
        <Ours text={head} />
      </p>
      <p className="t16 mute">
        <Ours text={note} />
      </p>
    </div>
  );
  const architecture =
    value.architecture === "single"
      ? lab(1, nodeWord(m, "architecture"), words.name.one, words.name.oneNote)
      : value.architecture === "notInVersion"
        ? lab(1, nodeWord(m, "architecture"), words.name.others, words.name.othersNote)
        : lab(
            1,
            nodeWord(m, "architecture"),
            words.ask.architecture,
            fill(words.answerAt, { node: nodeWord(m, "architecture") }),
          );
  const notTested = held(c.book.pages.find((page) => page.id === "notTested")).n;
  const labs = [
    drafted
      ? lab(
          0,
          words.page.name,
          words.name.fromForm,
          fill(words.name.confirmAt, { node: nodeWord(m, "name") }),
        )
      : lab(0, words.page.name, words.name.write, words.name.same),
    architecture,
    lab(2, words.name.trademark, words.name.notChecked, fill(words.name.see, { n: notTested })),
  ];
  const [first, , third] = value.fields.map((field) => field.ground);
  const [a, z] = [held(first), held(third)];
  return (
    <Frame c={c} ground={groundClass(a)} corners={[a, z, a, z]}>
      <div className="panels">
        {value.fields.map((field, i) => (
          <div
            key={field.ground}
            className={classes("panel f", groundClass(field.ground), field.line && "edge")}
          >
            {labs[i]}
            <div className="acc">
              <Say
                set={value.set.name}
                as={i === 0 ? c.Heading : "p"}
                className="run"
                style={{ "--bk-from": 51 - held(x[i]) }}
                hidden={i > 0}
              />
            </div>
          </div>
        ))}
      </div>
    </Frame>
  );
}

/** The ring of the other brands' colours, with the brand's own in the middle. */
function Ring({ c, ring }: { c: PageContext; ring: BookRing }) {
  const { own } = ring;
  const { x, y, width, height } = BOOK_RING_BOX;
  const dot = (cx: number, cy: number, fill: string, r = 11, line = 1) => (
    <circle cx={cx} cy={cy} r={r} fill={fill} stroke="var(--bk-i)" strokeWidth={line} />
  );
  const short = own.short ?? c.words.colour.main;
  return (
    <svg
      className="at bk-ring"
      style={box(536, 92, 717, 626)}
      viewBox={`${x} ${y} ${width} ${height}`}
      aria-hidden="true"
    >
      <circle
        cx={own.x}
        cy={own.y}
        r={190}
        fill="none"
        stroke="var(--bk-hair-on-dark)"
        strokeWidth={46}
      />
      {ring.bands.map((band) => (
        <path
          key={band.family}
          d={`M${band.start.x} ${band.start.y}A${band.radius} ${band.radius} 0 0 1 ${band.end.x} ${band.end.y}`}
          stroke="var(--bk-line)"
          strokeOpacity={0.5}
          strokeWidth={46}
          fill="none"
        />
      ))}
      {ring.families.map((family) => (
        <text
          key={family.family}
          x={family.x}
          y={family.y}
          textAnchor={family.anchor}
          dominantBaseline="middle"
          fill="var(--bk-m)"
        >
          {familyWord(c.m, family.family)}
        </text>
      ))}
      {ring.dots.map((d, i) => (
        <g key={i}>{dot(d.x, d.y, d.hex)}</g>
      ))}
      {ring.labels.map((label, i) => (
        <text
          key={i}
          x={label.x}
          y={label.y}
          textAnchor={label.anchor}
          dominantBaseline="middle"
          fill="var(--bk-i)"
          data-book-label=""
        >
          {[
            ...label.names,
            ...(label.more > 0 ? [fill(c.words.market.more, { n: label.more })] : []),
          ].map((line, at) => (
            <tspan key={at} x={label.x} dy={at === 0 ? 0 : label.line}>
              {line}
            </tspan>
          ))}
        </text>
      ))}
      {ring.greys.map((grey, i) => (
        <g key={i}>
          {dot(grey.x, grey.y, grey.hex)}
          <text x={grey.textX} y={grey.y + 1} dominantBaseline="middle" fill="var(--bk-i)">
            {grey.name}
          </text>
        </g>
      ))}
      {ring.greysMore === null ? null : (
        <text
          x={ring.greysMore.x}
          y={ring.greysMore.y + 1}
          dominantBaseline="middle"
          fill="var(--bk-i)"
        >
          {fill(c.words.market.more, { n: ring.greysMore.n })}
        </text>
      )}
      {own.hand === null ? null : (
        <>
          <path
            d={`M${own.hand.start.x} ${own.hand.start.y}L${own.hand.end.x} ${own.hand.end.y}`}
            stroke="var(--bk-i)"
            strokeWidth={3}
          />
          <circle cx={own.hand.end.x} cy={own.hand.end.y} r={5} fill="var(--bk-i)" />
        </>
      )}
      {dot(own.x, own.y, own.hex, own.radius, 3)}
      <text
        x={own.x}
        y={own.y + 1}
        textAnchor="middle"
        dominantBaseline="middle"
        fill="var(--bk-on-signature)"
        fontWeight={600}
      >
        {short}
      </text>
    </svg>
  );
}

/** What customers choose instead; with other brands' colours, where each one sits. */
function Market({ c, value }: { c: PageContext; value: ValueOf<"market"> }) {
  const { words, m, locale, book } = c;
  const market = words.market;
  const { ring } = value;
  const label = (
    <p className="t18 mute">
      {words.page.market}: {words.field.alternatives}
    </p>
  );
  const ask = (
    <>
      <c.Heading className="hd t27 gap8">
        <Ours text={words.ask.market} />
      </c.Heading>
      <p className="t16 mute gap8">
        {words.nothing}
        {locale === "en" ? "." : ""}{" "}
        {fill(words.answerAt, { node: nodeWord(m, "competitive-frame") })}
      </p>
    </>
  );
  if (ring === null) {
    const alone = value.lineup.length === 0;
    return (
      <Frame c={c} ground="g-dark ground-ink">
        <div className="at" style={box(51, 102)}>
          {label}
        </div>
        <div className="at body" style={box(51, 138, alone ? 1178 : 474)}>
          {value.set.alternatives === null ? (
            ask
          ) : (
            <Say set={value.set.alternatives} as={c.Heading} under />
          )}
        </div>
        {alone ? (
          <p className="at up t18 mute on-screen-only" style={box(51, 704, 1100)}>
            <Ours text={fill(market.noColours, { node: nodeWord(m, "color") })} />
          </p>
        ) : null}
      </Frame>
    );
  }
  const names = (families: BookRing["uses"]["many"]) =>
    families.map((family, i) => (
      <span key={family}>
        {i === 0 ? null : ", "}
        <span className="nb">{familyWord(m, family)}</span>
      </span>
    ));
  const rows = [
    [market.many, ring.uses.many],
    [market.one, ring.uses.one],
    [market.none, ring.uses.none],
  ] as const;
  const short = ring.own.short ?? words.colour.main;
  const gap = locale === "th" && !/[\u0E00-\u0E7F]/.test(short) ? " " : "";
  return (
    <Frame c={c} ground="g-dark ground-ink">
      <div className="at body" style={box(51, 102, 474)}>
        {label}
        {value.set.alternatives === null ? (
          ask
        ) : (
          <div className="gap8">
            <Say set={value.set.alternatives} as={c.Heading} under />
          </div>
        )}
      </div>
      <div className="at up t16" style={box(51, 704, 474)}>
        <p className="b t18">
          <Ours text={market.where} />
        </p>
        <dl className="gap8">
          {rows.map(([row, families]) =>
            families.length === 0 ? null : (
              <div key={row} className="fam rule">
                <dt className="mute">
                  <Ours text={row} />
                </dt>
                <dd>{names(families)}</dd>
              </div>
            ),
          )}
        </dl>
        <div className="rule fam-foot">
          <p>
            <Ours
              text={fill(market.share, {
                name: `${gap}${short}`,
                n: ring.share.n,
                count: ring.share.count,
              })}
            />
          </p>
          <p className="mute">
            <Ours
              text={fill(ring.thin ? market.thin : market.given, { count: ring.share.count })}
            />
          </p>
        </div>
      </div>
      <Ring c={c} ring={ring} />
      <ul className="colour-list t16">
        {[{ name: book.name, hex: ring.own.hex, family: held(value.own).family }, ...ring.list].map(
          (entry, i) => (
            <li key={i}>
              <i style={{ background: entry.hex }} />
              <span>{entry.name}</span>
              <span className="mute">{familyWord(m, entry.family)}</span>
            </li>
          ),
        )}
      </ul>
    </Frame>
  );
}

/** One statement on the dark, and what only this brand gives in a block of the colour for dark. */
function Positioning({ c, value }: { c: PageContext; value: ValueOf<"positioning"> }) {
  const { words } = c;
  return (
    <Frame c={c} ground="g-deep ground-open-1">
      <Shape c={c} />
      <p className="at t18 mute" style={box(51, 102)}>
        {words.page.positioning}
      </p>
      <div className="at body" style={box(51, 138, 1130)}>
        <Say set={value.set.statement} as={c.Heading} under />
      </div>
      {value.set.value === null ? null : (
        <div className="at f g-signature-dark claim" style={box(602, 478, 678, 322)}>
          <p className="t18 b">{words.field.value}</p>
          <Say set={value.set.value} under />
        </div>
      )}
    </Frame>
  );
}

/** The customer and their problem, on two steps. */
function Audience({ c, value }: { c: PageContext; value: ValueOf<"audience"> }) {
  const { words, m, locale } = c;
  const steps = [
    {
      label: words.field.customers,
      set: value.set.customers,
      ground: "signature" satisfies BookGroundName,
      x: 51,
      y: 206,
      ask: words.ask.audience,
      line: value.boxed && "box",
    },
    {
      label: words.field.problem,
      set: value.set.problem,
      ground: "dark" satisfies BookGroundName,
      x: 640,
      y: 334,
      ask: words.ask.problem,
      line: value.edge && "edge",
    },
  ];
  return (
    <Frame c={c} ground="g-canvas">
      <c.Heading className="at hd t40" style={box(51, 98)}>
        {words.page.audience}
      </c.Heading>
      <div className="at body" style={box(640, 102, 589)}>
        <p className="hd t27">
          <Ours text={words.audience.use} />
        </p>
        <p className="t16 mute">
          <Ours text={words.audience.from} />
        </p>
      </div>
      {steps.map((step, i) => (
        <div
          key={step.ground}
          className={
            step.set === null
              ? "at f step box g-canvas"
              : classes("at f step", groundClass(step.ground as BookGroundName), step.line)
          }
          style={box(step.x, step.y, 589, 704 - step.y)}
        >
          <p className="t18 b">
            <Fig c={c} i={i + 1} /> {step.label}
          </p>
          {step.set === null ? (
            <>
              <p className="hd t27">
                <Ours text={step.ask} />
              </p>
              <p className="t16 mute">
                {words.nothing}
                {locale === "en" ? "." : ""}{" "}
                {fill(words.answerAt, { node: nodeWord(m, "audience") })}
              </p>
            </>
          ) : (
            <Say set={step.set} />
          )}
        </div>
      ))}
    </Frame>
  );
}

/** The words, and five bars: each is two fields, and the side it leans to is the longer one. */
function Personality({ c, value }: { c: PageContext; value: ValueOf<"personality"> }) {
  const { words, m } = c;
  const { set, never } = value;
  return (
    <Frame c={c} ground="g-canvas">
      <p className="at t18 mute" style={box(51, 102)}>
        {words.page.personality}
      </p>
      <p className="at t16 mute from-end" style={box(51, 104)}>
        <Ours text={words.personality.note} />
      </p>
      {set.words !== null ? (
        <c.Heading
          className="at traits"
          style={box(51, 144, 1178)}
          data-high-phone={set.words[0]?.high ? "" : undefined}
        >
          {set.words.map((word, i) => (
            <span key={i} className="big" lang={word.lang} style={traitVars(word)}>
              <bdi>
                <Blocks blocks={word.runs} />
              </bdi>{" "}
            </span>
          ))}
        </c.Heading>
      ) : set.sentence !== null ? (
        <div className="at body" style={box(51, 138, 1178)}>
          <Say set={set.sentence} as={c.Heading} />
        </div>
      ) : null}
      {never === null ? null : (
        <p
          className="at t18 one"
          data-book-cut={value.neverCut ? "" : undefined}
          style={box(51, 271, 1178)}
        >
          <span className="mute">{words.field.never}:</span>{" "}
          <span className="b">
            <Own text={never} />
          </span>
        </p>
      )}
      <div className="bars">
        {value.bars.map((bar) => {
          const { low, high } = m.business.axis[bar.axis];
          const share = { "--bk-p": bar.share } as Vars;
          const field = (text: string, wins: boolean, place: "lo" | "hi") => (
            <span
              className={
                bar.leans === null
                  ? `${place} even f g-dark`
                  : wins
                    ? classes(place, "leans f", groundClass(bar.ground), bar.boxed && "box")
                    : `${place} rest`
              }
              style={share}
            >
              <span>
                <Ours text={text} />
              </span>
            </span>
          );
          return (
            <div key={bar.axis} className="bar" data-book-bar={bar.axis}>
              <span className="sr">
                {bar.leans === null
                  ? fill(words.axis.between, { low, high })
                  : fill(words.axis.leans, { end: bar.leans === "low" ? low : high })}
              </span>
              {field(low, bar.leans === "low", "lo")}
              {field(high, bar.leans === "high", "hi")}
            </div>
          );
        })}
      </div>
    </Frame>
  );
}

const traitVars = ({ size, phoneSize }: BookText): Vars => ({
  "--bk-s": size,
  "--bk-sp": phoneSize ?? size,
  "--bk-lh": 1.2,
});

export function BrandPage({
  c,
  value,
}: {
  c: PageContext;
  value:
    | ValueOf<"brandOpener">
    | ValueOf<"idea">
    | ValueOf<"name">
    | ValueOf<"market">
    | ValueOf<"positioning">
    | ValueOf<"audience">
    | ValueOf<"personality">;
}) {
  switch (value.page) {
    case "brandOpener":
      return <Opener c={c} />;
    case "idea":
      return <Idea c={c} value={value} />;
    case "name":
      return <Name c={c} value={value} />;
    case "market":
      return <Market c={c} value={value} />;
    case "positioning":
      return <Positioning c={c} value={value} />;
    case "audience":
      return <Audience c={c} value={value} />;
    case "personality":
      return <Personality c={c} value={value} />;
  }
}
