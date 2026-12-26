"use client";

import {
  BOOK_SPECIMENS,
  type BookColourFieldId,
  type BookSwatch,
  type BookWhyReason,
} from "@orivilo/intent-engine";
import type { ReactNode } from "react";
import { fill } from "../i18n/messages/index";
import { Opener } from "./brand-book-brand";
import {
  Answer,
  Blocks,
  box,
  classes,
  Fig,
  Frame,
  groundClass,
  Own,
  Ours,
  type PageContext,
  Runs,
  Say,
  type ValueOf,
  type Vars,
} from "./brand-book-page";
import { labelOfKey } from "./business-text";
import { held } from "./brand-book-text";

/** Chapter 03, colour and type: its opener, the values, what reads on what and the typefaces. */

const FIELD: Record<
  BookColourFieldId,
  {
    ground: string | null;
    column: string;
    label: "background" | "text" | "main" | "onDark" | "small";
  }
> = {
  background: { ground: "f g-canvas box soft", column: "636fr", label: "background" },
  text: { ground: "f g-dark", column: "318fr", label: "text" },
  main: { ground: "f g-signature", column: "106fr", label: "main" },
  onDark: { ground: "f g-signature-dark", column: "118fr", label: "onDark" },
  small: { ground: null, column: "118fr", label: "small" },
};

/** The values side by side, each with its name and its hex; 60, 30 and 10 are a start, by rules. */
function Colours({ c, value }: { c: PageContext; value: ValueOf<"colours"> }) {
  const { words } = c;
  const fields = value.fields.map((field, i) => ({ ...field, i: i + 1 }));
  const stacked = fields.filter((f) => f.id === "onDark" || f.id === "small");
  const row = fields.filter((f) => f.id !== "onDark" && f.id !== "small");
  const hasBackground = fields.some((f) => f.id === "background");
  const one = value.one === null ? null : words.colours[value.one];
  const head = (field: (typeof fields)[number], size: "t18" | "t16") => (
    <>
      <p className={`b ${size}`}>
        <Fig c={c} i={field.i} /> <Ours text={words.colour[FIELD[field.id].label]} />
      </p>
      <p className={`${size === "t18" ? "t18" : "t17"} fig`} data-book-hex={field.hex}>
        {field.hex}
      </p>
    </>
  );
  const columns = [...row.map((f) => FIELD[f.id].column), ...(stacked.length ? ["118fr"] : [])];
  return (
    <Frame c={c} ground="g-canvas">
      <div className="at strip" style={box(51, 94, 1178, 610, { "--bk-cols": columns.join(" ") })}>
        {row.map((field) => (
          <div
            key={field.id}
            className={classes(
              "fld",
              FIELD[field.id].ground,
              field.id === "main" && value.edge && "edge",
            )}
            data-book-field={field.id}
          >
            {head(field, field.id === "main" ? "t16" : "t18")}
            {field.id === "main" && value.onMain !== null ? (
              <>
                <p className="t16 gap20">
                  <Ours text={words.colour.onMain} />
                </p>
                <p className="t17 fig">{value.onMain}</p>
              </>
            ) : null}
            {field.share === null ? null : <p className="n num">{field.share}</p>}
            {field.id === "background" ? (
              <div className="role t16">
                <p>{words.colours.most}</p>
                <p className="b">
                  <Ours text={words.colours.start} />
                </p>
                {one === null ? null : (
                  <p className="mute">
                    <Ours text={one} />
                  </p>
                )}
              </div>
            ) : null}
            {field.id === "text" ? <p className="role t16 mute">{words.colours.words}</p> : null}
            {field.id === "main" && !hasBackground && one !== null ? (
              <p className="t16 gap20">
                <Ours text={one} />
              </p>
            ) : null}
          </div>
        ))}
        {stacked.length === 0 ? null : (
          <div className="stack">
            {stacked.map((field) => (
              <div
                key={field.id}
                className={classes("fld", FIELD[field.id].ground)}
                style={
                  FIELD[field.id].ground === null
                    ? { background: field.hex, color: field.ink }
                    : undefined
                }
                data-book-field={field.id}
              >
                {head(field, "t16")}
              </div>
            ))}
          </div>
        )}
      </div>
    </Frame>
  );
}

/** Three reasons, and a line from each to the values it sets. */
function Why({ c, value }: { c: PageContext; value: ValueOf<"why"> }) {
  const { words, m } = c;
  const { swatches } = value;
  const by = value.by === "draft" ? words.why.draft : words.by.rules;
  const because = (reason: BookWhyReason) => {
    const { low, high } = m.business.axis[reason.axis];
    const [group, key] = reason.so.split(".") as ["greys" | "canvas", string];
    const so = (words[group] as Record<string, string>)[key] ?? "";
    return reason.end === null
      ? fill(words.why.between, { low, high, so })
      : fill(words.why.leans, { end: reason.end === "low" ? low : high, so });
  };
  const reason = (y: number, n: number, body: ReactNode) => (
    <div className="at rule reason" style={box(51, y, 460)} data-book-reason={n}>
      <p className="num acc" style={{ "--bk-s": 27 } as Vars}>
        {n}
      </p>
      <div>{body}</div>
    </div>
  );
  const lines = [
    value.first === null ? "" : "M511 190H560V262H606",
    value.second === null ? "" : "M511 440H560V514H606",
    value.third === null ? "" : "M511 572H560V640H606",
  ].join("");
  const swatch = (hex: BookSwatch) => ({ background: hex.hex, color: hex.ink });
  const ruled = (second: BookWhyReason) => (
    <>
      <p className="t18">
        <Ours text={because(second)} />
      </p>
      <p className="t16 mute">
        <Ours text={by} />
      </p>
    </>
  );
  return (
    <Frame c={c} ground="g-deep ground-board">
      <c.Heading className="at hd t40" style={box(51, 98)}>
        <Ours text={words.page.why} />
      </c.Heading>
      <svg className="why-lines" viewBox="0 0 1280 800" aria-hidden="true">
        <path d={lines} />
      </svg>
      {value.first === null
        ? null
        : reason(
            190,
            1,
            value.first === "quote" && value.set.quote !== null && value.quote !== null ? (
              <>
                <Say set={value.set.quote} />
                {value.set.reason === null ? null : (
                  <div className="gap8">
                    <Answer set={value.set.reason} />
                  </div>
                )}
                <p className="t16 mute gap8">
                  {fill(words.why.from, { field: labelOfKey(m, value.quote.labelKey as never) })}
                </p>
              </>
            ) : (
              <p className="hd t40">
                <Ours text={words.why.own} />
              </p>
            ),
          )}
      {value.second === null ? null : reason(440, 2, ruled(value.second))}
      {value.third === null ? null : reason(572, 3, ruled(value.third))}
      <div
        className={classes("at f g-signature band", swatches.main.boxed && "box")}
        style={box(606, 170, 623, 282)}
      >
        <p className="t18 b">{words.colour.main}</p>
        <div>
          {value.name === null ? null : (
            <p className="hd t27">
              <Own text={value.name} />
            </p>
          )}
          <p className="num" style={{ "--bk-s": 88 } as Vars}>
            {swatches.main.hex}
          </p>
        </div>
      </div>
      {swatches.greys.length === 0 ? null : (
        <div className="at greys" style={box(606, 468, 623, 112)}>
          {swatches.greys.map((grey, i) => (
            <div key={i} className={classes("band", grey.boxed && "box")} style={swatch(grey)}>
              <p className="t16">{words.colour.greys}</p>
              <p className="t18 b fig">{grey.hex}</p>
            </div>
          ))}
        </div>
      )}
      {swatches.background === null ? null : (
        <div className="at f g-canvas band" style={box(606, 596, 623, 108)}>
          <p className="t16">{words.colour.background}</p>
          <p className="t18 b fig">{swatches.background.hex}</p>
        </div>
      )}
    </Frame>
  );
}

/** Six fields; each is the pair it measures. */
function Reads({ c, value }: { c: PageContext; value: ValueOf<"reads"> }) {
  const { words } = c;
  const same = value.pairs[0]?.tall ?? false;
  // Up to three pairs stand in one row, each as wide as the others, so no place of it is empty.
  const row = value.pairs.every((pair) => pair.tall);
  return (
    <Frame c={c} ground="g-signature">
      <div
        className="six"
        style={row ? { gridTemplateColumns: `repeat(${value.pairs.length}, 1fr)` } : undefined}
      >
        {value.pairs.map((pair, i) => (
          <div
            key={pair.id}
            className={classes(
              "pair f",
              groundClass(pair.ground),
              (i === 0 || (!same && i === 3)) && "first",
              i > 2 && "low",
              pair.tall && "tall",
              pair.line,
            )}
            data-book-pair={pair.id}
          >
            <div className="lab">
              <p className="b t18">
                <Fig c={c} i={i + 1} /> <Ours text={words.pair[pair.id]} />
              </p>
              <p className="t16 mute">
                <Ours text={words.reads[pair.verdict]} />
              </p>
              {i === 1 ? (
                <p className="t16 mute gap8">
                  <Ours text={words.reads.needs} />
                  <br />
                  <Ours text={words.reads.how} />
                </p>
              ) : null}
            </div>
            <p className="ratio">
              <span className="num">{pair.ratio.toFixed(2)}</span> <span className="t21">: 1</span>
            </p>
            {/* The letters are the pair itself, shown whether it reads or not: not read out. */}
            <p
              className="aa hd"
              style={{ color: pair.fg }}
              aria-hidden="true"
              data-book-sample={pair.verdict}
            >
              {value.sample}
            </p>
          </div>
        ))}
      </div>
    </Frame>
  );
}

/** The six values of the dark ground, and a small scene made only of them. */
function OnDark({ c, value }: { c: PageContext; value: ValueOf<"onDark"> }) {
  const { words } = c;
  return (
    <Frame c={c} ground="g-dark ground-ink">
      <c.Heading className="at hd t40" style={box(51, 98)}>
        <Ours text={words.page.onDark} />
      </c.Heading>
      <p className="at t18 mute" style={box(51, 154, 1100)}>
        <Ours text={words.onDark.lead} />
      </p>
      <div className="at scene" style={box(51, 208, 700, 496)}>
        <div className="top">
          {value.set.idea === null ? null : <Say set={value.set.idea} />}
          {value.set.offer === null ? null : (
            <div className="gap20 mute">
              <Answer set={value.set.offer} />
            </div>
          )}
        </div>
        <div>
          <div className="rule parts" />
          <div className="plate f g-signature-dark">
            <NameIn set={value.set.name} />
          </div>
        </div>
      </div>
      <ul className="at values" style={box(806, 208, 423, 496)}>
        {value.values.map((entry) => (
          <li key={entry.id} className="rule">
            <i className={entry.boxed ? "box" : ""} style={{ background: entry.hex }} />
            <span className="t18">{words.colour[entry.id].replaceAll("\u200B", "")}</span>
            <span className="hd t27 fig">{entry.hex}</span>
          </li>
        ))}
      </ul>
    </Frame>
  );
}

/** The name inside a small field: in two lines at a smaller size sooner than cut. */
function NameIn({ set }: { set: ValueOf<"onDark">["set"]["name"] }) {
  // The phone sets this at its own small size, so it takes no line chosen for the phone.
  const blocks = set.runs.map((runs) =>
    runs.map(({ line, ...run }) =>
      line === "sheet" || line === "both" ? { ...run, line: "sheet" as const } : run,
    ),
  );
  return (
    <p
      className="hd ans"
      lang={set.lang}
      style={{ "--bk-s": set.size, "--bk-lh": set.leading } as Vars}
    >
      <bdi>
        <Blocks blocks={blocks} />
      </bdi>
    </p>
  );
}

/** Four short rules, each on its own field with its own proof. */
function ColourRules({ c, value }: { c: PageContext; value: ValueOf<"colourRules"> }) {
  const { words } = c;
  const { palette, lines } = value;
  const main = palette.signature.light;
  const onMain = c.book.theme.onSignature;
  const bar = (background: string, color: string, body: ReactNode, line: boolean) => (
    <div className={classes("spec", line && "box")} style={{ background, color }}>
      {body}
    </div>
  );
  const hex = (text: string) => <span className="hd t27 fig">{text}</span>;
  const quarter = (n: number, ground: string, name: string, proof: ReactNode, line = "") => (
    <div className={classes("quarter f", `g-${ground}`, line)}>
      <p className="t16 mute">{fill(words.rules.n, { n })}</p>
      <p className="hd t33">
        <Ours text={name} />
      </p>
      {proof}
    </div>
  );
  return (
    <Frame c={c} ground="g-canvas">
      <div className="quarters">
        {quarter(
          1,
          "canvas",
          words.rules["1"],
          <>
            {bar(main, onMain, hex(main), lines.box1)}
            {value.cautions.map((id) => (
              <p key={id} className="t16 mute gap8" data-book-caution={id}>
                <Ours text={words.rules[id]} />
              </p>
            ))}
          </>,
        )}
        {quarter(
          2,
          "dark",
          words.rules[value.two.slice("rules.".length) as "2"],
          bar(
            palette.signature.dark,
            c.book.theme.onSignatureDark,
            hex(palette.signature.dark),
            false,
          ),
        )}
        {quarter(
          3,
          "white",
          words.rules[value.three.slice("rules.".length) as "3white"],
          bar(
            main,
            value.ink,
            <>
              {value.proof === "name" && value.nameFits ? (
                <NameIn set={value.set.name} />
              ) : value.proof === "name" ? (
                // A name that does not fit the bar gives way to the sample letters on a sheet.
                <>
                  <span className="hd t33 on-sheet">{value.sample}</span>
                  <span className="on-phone">
                    <NameIn set={value.set.name} />
                  </span>
                </>
              ) : (
                <span className="hd t33" data-book-sample="large">
                  {value.sample}
                </span>
              )}
              <span className="b t18 fig nb" style={{ color: onMain }}>
                {value.ratio.toFixed(2)} : 1
              </span>
            </>,
            lines.box3,
          ),
          lines.top3 ? "edge-top" : "",
        )}
        {quarter(
          4,
          "signature",
          words.rules["4"],
          <div className="spec" style={{ background: value.wrong }} data-book-wrong={value.wrong}>
            <svg viewBox="0 0 392 88" preserveAspectRatio="none" aria-hidden="true">
              <path
                d="M0 88L392 0"
                stroke="var(--bk-i)"
                strokeWidth="3"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>,
          classes(lines.top4 && "edge-top", lines.start4 && "edge"),
        )}
      </div>
    </Frame>
  );
}

const FAMILY = { anuphan: "Anuphan", sarabun: "Sarabun", inter: "Inter" } as const;
const WEIGHTS = "400, 500, 600";
const LICENCE = "SIL OFL 1.1";

/** One family on each field: two letters as large as they go, and the sample line under them. */
function Typefaces({ c, value }: { c: PageContext; value: ValueOf<"typefaces"> }) {
  const { words } = c;
  const latinOnly = value.script === "latin";
  const lab = (i: number, face: keyof typeof FAMILY, role: string) => (
    <div className="lab" style={{ "--bk-in": i ? 30 : 51 } as Vars}>
      <p className="hd t33" style={{ fontFamily: `${FAMILY[face]}, var(--ds-font-body)` }}>
        {BOOK_SPECIMENS.face[face]}
      </p>
      <p className="t16">
        <Fig c={c} i={i + 1} /> {role}
        {face === "inter" ? null : (
          <>
            , <span className="nb">{FAMILY[face]}</span>
          </>
        )}
      </p>
      <p className="t16 mute gap8">
        {fill(words.faces.weights, { w: WEIGHTS })}
        <br />
        {fill(words.faces.licence, { licence: LICENCE })}
      </p>
      {face === "inter" ? (
        <p className="t16 mute gap8">
          <Ours text={words.faces.same} />
        </p>
      ) : null}
    </div>
  );
  const roleOf = (face: keyof typeof FAMILY) =>
    words.role[held(value.rows.find((row) => row.face === face)).role];
  if (latinOnly) {
    return (
      <Frame c={c} ground="g-signature">
        <div className="panel alone">
          {lab(0, "inter", roleOf("inter"))}
          <p className="letters giant" aria-hidden="true">
            Aa
          </p>
          <p className="sample">{BOOK_SPECIMENS.sample.latin}</p>
        </div>
      </Frame>
    );
  }
  return (
    <Frame c={c} ground={groundClass(held(value.fields[0]).ground)}>
      <div
        className="panels"
        style={value.fields.length === 2 ? { gridTemplateColumns: "508fr 772fr" } : undefined}
      >
        {value.fields.map((field, i) => (
          <div
            key={field.face}
            className={classes("panel f", groundClass(field.ground), field.line && "edge")}
            data-book-face={FAMILY[field.face]}
          >
            {lab(i, field.face, roleOf(field.face))}
            <div
              className="show"
              style={
                {
                  "--bk-in": i ? 30 : 51,
                  fontFamily: `${FAMILY[field.face]}, var(--ds-font-body)`,
                } as Vars
              }
            >
              <p
                className="letters"
                aria-hidden="true"
                style={{ "--bk-drop": field.drop, fontWeight: field.weight } as Vars}
              >
                {field.face === "inter" ? "Aa" : "\u0E01\u0E02"}
              </p>
              <p className="sample">
                {field.face === "inter" ? BOOK_SPECIMENS.sample.latin : BOOK_SPECIMENS.sample.thai}
              </p>
            </div>
          </div>
        ))}
      </div>
    </Frame>
  );
}

/** Six sizes of the brand's own line. */
function TypeSizes({ c, value }: { c: PageContext; value: ValueOf<"typeSizes"> }) {
  const { words } = c;
  return (
    <Frame c={c} ground="g-canvas">
      <c.Heading className="at hd t40" style={box(51, 98)}>
        {words.page.typeSizes}
      </c.Heading>
      <div className="at sizes" style={box(51, 172, 1178)}>
        {value.sizes.map((size) => (
          <div key={size.step} className="rule">
            <p className="b t18">{words.size[String(size.step) as "1"]}</p>
            <p className="t18 mute fig">{fill(words.sizes.times, { n: size.times })}</p>
            <p
              className={classes("one", size.face === "heading" && "hd")}
              lang={size.lang}
              style={
                {
                  fontSize: `calc(var(--u) * ${size.px})`,
                  lineHeight: size.leading,
                  "--bk-times": size.times,
                } as Vars
              }
              data-book-size={size.px}
            >
              <bdi>
                {size.runs.map((runs, i) => (
                  <span key={i}>
                    {i === 0 ? null : " "}
                    <Runs runs={runs} />
                  </span>
                ))}
              </bdi>
            </p>
          </div>
        ))}
      </div>
      <div className="at up t16" style={box(51, 704, 1178)}>
        <p className="mute">
          <Ours text={words.sizes.how} />
        </p>
        <p className="b">
          <Ours text={words.sizes.start} />
        </p>
      </div>
    </Frame>
  );
}

/** One line in each script at one size, and how the two stand together. */
function ThaiLatin({ c, value }: { c: PageContext; value: ValueOf<"thaiLatin"> }) {
  const { words } = c;
  const both = value.script === "thai-latin";
  const alone = value.script === "thai" ? words.pairing.thai : words.pairing.latin;
  const pairing = words.pairing as Record<string, string>;
  return (
    <Frame c={c} ground="g-dark ground-ink">
      <p className="at t18 mute" style={box(51, 102)}>
        {both ? words.pairing.title : alone}
      </p>
      <div className="at body" style={box(51, 138, 1178)}>
        {value.lines.map((line, i) => (
          <Say
            key={i}
            set={line}
            className={i === 1 || !both ? "acc" : ""}
            as={i === 0 ? c.Heading : "p"}
            under={i === 0}
          />
        ))}
      </div>
      {value.para === null ? null : (
        <div className="at rule para" style={box(51, 452, 466)}>
          <Answer set={value.para} />
        </div>
      )}
      <div className="at rules2" style={box(562, 452, 667)}>
        {value.rules.map((id) => (
          <div key={id} className="rule">
            <p className="b t18">
              <Ours text={held(pairing[id])} />
            </p>
            <p className="t16 mute">
              <Ours text={held(pairing[`${id}Note`])} />
            </p>
          </div>
        ))}
      </div>
    </Frame>
  );
}

export function ColourTypePage({
  c,
  value,
}: {
  c: PageContext;
  value:
    | ValueOf<"colourOpener">
    | ValueOf<"colours">
    | ValueOf<"why">
    | ValueOf<"reads">
    | ValueOf<"onDark">
    | ValueOf<"colourRules">
    | ValueOf<"typefaces">
    | ValueOf<"typeSizes">
    | ValueOf<"thaiLatin">;
}) {
  switch (value.page) {
    case "colourOpener":
      return <Opener c={c} />;
    case "colours":
      return <Colours c={c} value={value} />;
    case "why":
      return <Why c={c} value={value} />;
    case "reads":
      return <Reads c={c} value={value} />;
    case "onDark":
      return <OnDark c={c} value={value} />;
    case "colourRules":
      return <ColourRules c={c} value={value} />;
    case "typefaces":
      return <Typefaces c={c} value={value} />;
    case "typeSizes":
      return <TypeSizes c={c} value={value} />;
    case "thaiLatin":
      return <ThaiLatin c={c} value={value} />;
  }
}
