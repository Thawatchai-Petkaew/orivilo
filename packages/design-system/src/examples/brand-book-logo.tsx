"use client";

import type { BookBriefIdea } from "@orivilo/intent-engine";
import { useId } from "react";
import { fill } from "../i18n/messages/index";
import { Drawn, ImageFailed, isNoneForm, Piece, piecesOf } from "./brand-book-art";
import { Opener } from "./brand-book-brand";
import { useLogoKit } from "./brand-book-logo-kit";
import {
  Blocks,
  box,
  classes,
  Fig,
  Frame,
  groundClass,
  Labelled,
  Ours,
  type PageContext,
  Say,
  type ValueOf,
  type Vars,
} from "./brand-book-page";
import { nodeWord, plain, held } from "./brand-book-text";

/** Chapter 02, the logo: its opener, the brief, the picture, the grounds, what not to do, drafts. */

/** The sentence of a brief. */
const briefOf = (c: PageContext, idea: BookBriefIdea): string => c.words.logoIdea[idea];

/** The brief the logo was drawn from, and where it came from: name, idea, logo. */
function LogoIdeaPage({ c, value }: { c: PageContext; value: ValueOf<"logoIdea"> }) {
  const { words } = c;
  const figure = (body: React.ReactNode, label: string) => (
    <figure>
      <div>{body}</div>
      <figcaption className="t16 mute">{label}</figcaption>
    </figure>
  );
  return (
    <Frame c={c} ground="g-dark ground-ink">
      {value.idea === null ? (
        // A picture from before briefs were kept: the label is the page's name.
        <c.Heading className="at t18 mute" style={box(51, 102)}>
          {words.page.logoIdea}
        </c.Heading>
      ) : (
        <>
          <p className="at t18 mute" style={box(51, 102)}>
            {words.logoIdea.brief}
          </p>
          <div className="at body" style={box(51, 138, 1178)}>
            <Say set={held(c.said)} as={c.Heading} under />
          </div>
        </>
      )}
      <div className="sum" style={{ "--bk-top": value.sumTop } as Vars}>
        {figure(<Say set={value.set.name} />, nodeWord(c.m, "name"))}
        <span className="op mute" aria-hidden="true">
          +
        </span>
        {figure(
          <Say set={value.set.second} />,
          value.coreIdea === null ? words.field.offer : nodeWord(c.m, "core-idea"),
        )}
        <span className="op mute" aria-hidden="true">
          =
        </span>
        {figure(
          <div className="art">
            <Drawn read={c.read} src={c.sources[value.logo.draftId]} />
          </div>,
          words.logoIdea.logo,
        )}
      </div>
    </Frame>
  );
}

/** The logo as it was drawn, alone. The white of the picture lets the ground through. */
function Primary({ c, value }: { c: PageContext; value: ValueOf<"primary"> }) {
  const { words, m, book } = c;
  const src = c.sources[value.logo.draftId];
  const missing = src === undefined || c.read.state === "failed";
  const kinds = value.kind === "word" ? words.primary.word : words.primary.symbol;
  const notes: Array<[string, string]> = [
    [kinds, ""],
    value.note === "notPicked"
      ? [words.primary.notPicked, fill(words.primary.pickAt, { node: nodeWord(m, "logo-mark") })]
      : [words.primary.drawn, words.primary.drawnNote],
  ];
  return (
    <Frame c={c} ground="g-canvas">
      <div className="at art" style={box(307, 126, 666, 384)}>
        {missing ? (
          <ImageFailed />
        ) : (
          <img className="drawn" alt={`${words.page.primary}: ${book.name}`} src={src} />
        )}
      </div>
      {missing ? null : (
        <p className="at t16 mute middle" style={box(307, 530, 666)} data-book-picture-label="">
          <Labelled text={words.picture} id={value.logo.modelId} />
        </p>
      )}
      {notes.map(([title, text], i) => (
        <div key={title} className="at rule note" style={box(i ? 659 : 51, 604, 570)}>
          <p className="b t18">
            <Ours text={title} />
          </p>
          <p className="t18 mute">
            <Ours text={text} />
          </p>
        </div>
      ))}
    </Frame>
  );
}

/** The whole logo on the three grounds, in the ink that reads on each. */
function Grounds({ c, value }: { c: PageContext; value: ValueOf<"grounds"> }) {
  const { words } = c;
  const [a, z] = [held(value.grounds[0]).ground, held(value.grounds.at(-1)).ground];
  const failed = c.read.state === "failed";
  const none = isNoneForm(c.read) && !failed;
  // A picture that cannot be read is said once, in the middle field.
  const middle = Math.floor(value.grounds.length / 2);
  return (
    <Frame c={c} ground={groundClass(a)} corners={[a, z, a, z]}>
      <div
        className="thirds"
        style={{ gridTemplateColumns: `repeat(${value.grounds.length}, 1fr)` }}
      >
        {value.grounds.map((field, i) => (
          <div
            key={field.ground}
            className={classes("third f", groundClass(field.ground), field.line && "edge")}
          >
            <div className="mid" style={{ color: field.ink }} data-book-ink={field.ink}>
              {failed && i !== middle ? null : (
                <Drawn read={c.read} src={c.sources[value.logo.draftId]} />
              )}
            </div>
            <div
              className="cap t16"
              style={{ "--bk-in": i ? 32 : 51, "--bk-foot": none ? 126 : 100 } as Vars}
            >
              <p className="b">
                <Fig c={c} i={i + 1} />{" "}
                {words.ground[field.ground as "signature" | "dark" | "canvas"]}
              </p>
              {failed ? null : (
                <p className="mute">
                  {none ? words.ground.asDrawn : fill(words.ground.ink, { hex: field.ink })}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </Frame>
  );
}

const CROSS = (
  <svg className="cross" viewBox="0 0 15 15" aria-hidden="true">
    <circle cx="7.5" cy="7.5" r="7.5" fill="currentColor" />
    <path d="M5 5L10 10M10 5L5 10" stroke="var(--bk-g)" strokeWidth="1.6" />
  </svg>
);

/** Eight things done to the logo by code; seven for a logo that is a Latin name alone. */
function DoNot({ c, value }: { c: PageContext; value: ValueOf<"doNot"> }) {
  const { words, kit } = c;
  const fade = `fade-${useId()}`;
  const none = isNoneForm(c.read);
  const { ink, close } = value;
  const done = (id: string) => {
    if (kit === null) return null;
    const whole = kit.whole;
    const styled = (paint: React.CSSProperties) => <Piece piece={whole} paint={paint} />;
    switch (id) {
      case "squeeze":
        return <Piece piece={whole} style={{ transform: "scale(1.12,.5)" }} />;
      case "tilt":
        return <Piece piece={whole} style={{ transform: "rotate(20deg) scale(.86)" }} />;
      case "colour":
        return styled({ fill: value.wrong });
      case "fade":
        return styled({ fill: `url(#${fade})` });
      case "outline":
        return styled({ fill: "none", stroke: ink, strokeWidth: 7 });
      case "shadow":
        return (
          <>
            <Piece piece={whole} className="logo cast" />
            <Piece piece={whole} style={{ position: "relative" }} />
          </>
        );
      case "type":
        return (
          <p
            className="typed on"
            lang={value.set.typed.lang}
            style={
              {
                "--bk-s": value.set.typed.size,
                "--bk-sp": value.set.typed.phoneSize ?? value.set.typed.size,
              } as Vars
            }
          >
            <bdi>
              <Blocks blocks={value.set.typed.runs} />
            </bdi>
          </p>
        );
      default:
        return <Piece piece={whole} />;
    }
  };
  // A Latin name alone has seven cases: the last cell takes two places, and the corner its ink.
  const wide = value.cases.length < 8;
  const closeVars = { "--bk-g": close.hex, "--bk-i": close.ink, "--bk-m": close.ink } as Vars;
  return (
    <Frame
      c={c}
      ground="g-dark"
      end={none ? undefined : ({ "--bk-i": close.ink, "--bk-m": close.ink } as Vars)}
    >
      <div className="nine">
        <div className="cell f g-dark">
          <c.Heading className="at hd t40" style={box(51, 98)}>
            {words.page.doNot}
          </c.Heading>
          <p className="at t18 mute" style={box(51, 156, 330)}>
            <Ours text={fill(words.doNot.lead, { n: value.cases.length })} />
          </p>
        </div>
        {value.cases.map((id, i) => {
          const name = words.doNot[id as keyof typeof words.doNot];
          return none ? (
            <div
              key={id}
              className={classes("cell only-words f g-white", wide && id === "near" && "wide")}
              data-book-case={id}
            >
              <p className="t16">
                {CROSS}
                <span>
                  <Fig c={c} i={i + 1} />
                </span>
              </p>
              <p className="hd t27">
                <Ours text={name} />
              </p>
            </div>
          ) : (
            <div
              key={id}
              className={classes("cell f g-white", wide && id === "near" && "wide")}
              style={id === "near" ? closeVars : undefined}
              data-book-case={id}
            >
              <div className="mid" style={{ color: ink }}>
                {done(id)}
              </div>
              <p className="cap t16">
                {CROSS}
                <span>
                  <Fig c={c} i={i + 1} /> <Ours text={name} />
                </span>
              </p>
            </div>
          );
        })}
      </div>
      <svg className="defs" width="0" height="0" aria-hidden="true">
        <defs>
          <linearGradient id={fade} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--bk-signature)" />
            <stop offset="1" stopColor="var(--bk-wrong)" />
          </linearGradient>
        </defs>
      </svg>
    </Frame>
  );
}

type DraftOf = ValueOf<"history">["drafts"][number];

function Draft({
  c,
  draft,
  picture,
  five,
}: {
  c: PageContext;
  draft: DraftOf;
  picture: number;
  five: boolean;
}) {
  const { words } = c;
  const src = c.sources[draft.id];
  const read = useLogoKit(src, c.kits[draft.id], c.book.cuts[draft.id]);
  // The brief of a pick from an older round stands on the page of the logo's idea.
  const brief = draft.idea === null || draft.n === null ? null : briefOf(c, draft.idea);
  return (
    <div
      className={classes(
        "draft",
        groundClass(draft.ground),
        draft.ground === "signature" && "f",
        draft.line && "edge",
      )}
      data-book-draft={draft.mark ?? "other"}
    >
      <div className="pic on" style={{ "--bk-w": picture } as Vars}>
        {piecesOf(read) === null && !isNoneForm(read) ? null : (
          <Drawn read={read} src={src} place="xMinYMax meet" />
        )}
      </div>
      <div className="told on">
        <p className={classes("hd", five ? "t21" : "t27")}>
          <Ours
            text={
              draft.n === null ? words.history.older : fill(words.history.draft, { n: draft.n })
            }
          />
        </p>
        {draft.mark === null ? null : (
          <p className="b t18">
            {draft.mark === "picked" ? words.history.picked : words.history.carried}
          </p>
        )}
        {brief === null ? null : (
          <p className="t18 gap8">
            <span className="mute">{words.history.brief}:</span> <Ours text={brief} />
          </p>
        )}
      </div>
    </div>
  );
}

/** The drafts of the round, side by side. No order and no story: they were asked for together. */
function History({ c, value }: { c: PageContext; value: ValueOf<"history"> }) {
  const { words } = c;
  const w = value.column;
  const [a, z] = [held(value.drafts[0]).ground, held(value.drafts.at(-1)).ground];
  const five = value.drafts.length > 4;
  // The label of the logo may run over all the columns at the end that share one ground.
  const before = [...value.drafts].reverse().findIndex((draft) => draft.ground !== z);
  const shared = before < 0 ? value.drafts.length : before;
  return (
    <Frame
      c={c}
      ground="g-dark ground-ink"
      corners={[a, z, a, z]}
      room={Math.min(900, w - 67)}
      last={Math.min(560, shared * w - 67)}
      lines={2}
    >
      <c.Heading
        className={classes("at hd on", five ? "t33" : "t40", groundClass(a))}
        style={box(51, 98, w - 67)}
      >
        {plain(words.page.history)}
      </c.Heading>
      <div className="drafts">
        {value.drafts.map((draft) => (
          <Draft key={draft.id} c={c} draft={draft} picture={value.picture} five={five} />
        ))}
      </div>
      <p
        className={`at up t16 mute on ${groundClass(a)}`}
        style={box(51, 676, Math.min(560, w - 67))}
      >
        <Ours text={words.history.note} />
      </p>
    </Frame>
  );
}

export function LogoPage({
  c,
  value,
}: {
  c: PageContext;
  value:
    | ValueOf<"logoOpener">
    | ValueOf<"logoIdea">
    | ValueOf<"primary">
    | ValueOf<"grounds">
    | ValueOf<"doNot">
    | ValueOf<"history">;
}) {
  switch (value.page) {
    case "logoOpener":
      return <Opener c={c} />;
    case "logoIdea":
      return <LogoIdeaPage c={c} value={value} />;
    case "primary":
      return <Primary c={c} value={value} />;
    case "grounds":
      return <Grounds c={c} value={value} />;
    case "doNot":
      return <DoNot c={c} value={value} />;
    case "history":
      return <History c={c} value={value} />;
  }
}
