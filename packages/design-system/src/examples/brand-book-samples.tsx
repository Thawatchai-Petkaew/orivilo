"use client";

import {
  type BookHeld,
  type BookText,
  type BookUsePaint,
  type LogoPiece,
  BOOK_SPECIMENS,
} from "@orivilo/intent-engine";
import type { ReactNode } from "react";
import { BRAND_ICONS } from "../components/icons";
import { Drawn, logoIn, Piece } from "./brand-book-art";
import {
  Answer,
  box,
  classes,
  Frame,
  Ours,
  type PageContext,
  Say,
  type ValueOf,
  type Vars,
} from "./brand-book-page";

/**
 * Chapter 04, in use (ORV-377 design section 2): the main picture, messages to customers, a sample
 * website, social posts, icons and the brand on one page. A site, a talk and a post here are
 * samples: each says so before it is shown, and nothing in them can be pressed or reached with Tab.
 * Without a mood board a field of the brand's colour stands where a picture would, with the symbol
 * large on it. Things on a page have rounded corners; the book's own fields stay square.
 */

const paintVars = (paint: BookUsePaint): Vars => ({
  "--bk-card": paint.card,
  "--bk-grey-on-card": paint.greyOnCard,
  "--bk-bar": paint.bar,
  "--bk-dot": paint.dot,
  "--bk-grey-on-bar": paint.greyOnBar,
  "--bk-far": paint.far,
});

// ----- texts -----

/** `cut-1`: the sheet shows the part that fits, the phone form the whole. */
function Held({ held, children }: { held: BookHeld; children: (set: BookText) => ReactNode }) {
  if (held.short === null) return <>{children(held.whole)}</>;
  return (
    <>
      <div className="on-sheet">{children(held.short)}</div>
      <div className="on-phone use-whole">{children({ ...held.whole, cut: false })}</div>
    </>
  );
}

const Large = ({
  held,
  as,
  className,
}: {
  held: BookHeld;
  as?: "p" | "h2" | "h3";
  className?: string;
}) => <Held held={held}>{(set) => <Say set={set} as={as} className={classes(className)} />}</Held>;

const Small = ({ held }: { held: BookHeld }) => (
  <Held held={held}>{(set) => <Answer set={set} />}</Held>
);

// ----- the logo -----

/** True where the page has a symbol to show, or will have one once the picture is read. */
const symbolStands = (c: PageContext, symbolic: boolean): boolean =>
  c.symbol !== null || (symbolic && c.read.state === "loading");

/** The square with the symbol: an app icon, a picture beside a message. */
function Tile({ c, className }: { c: PageContext; className: string }) {
  return (
    <span className={classes("use-tile f", className)}>
      {c.symbol === null ? null : <Piece piece={c.symbol} />}
    </span>
  );
}

type Size = readonly [width: number, height: number];

/**
 * The logo in a place of units: whole where its letters can be read there, else its symbol, else
 * the picture as it was drawn. With no logo, or one that cannot be read, the name stands there.
 */
function LogoPlace({
  c,
  size,
  alone = size,
  name,
  place = "xMinYMax meet",
  className,
}: {
  c: PageContext;
  size: Size;
  /** The room of a symbol that stands alone. */
  alone?: Size;
  name: BookText;
  place?: string;
  className?: string;
}) {
  const { book, read, kit, symbol, sources } = c;
  const named = book.logo === null || read.state === "failed";
  if (named) {
    return (
      <div className={classes("use-logo named", className)}>
        <Say set={name} />
      </div>
    );
  }
  const piece: LogoPiece | null = kit === null ? null : logoIn(kit, symbol, ...size);
  const [w, h] = piece !== null && piece === symbol ? alone : size;
  return (
    <div className={classes("use-logo", className)} style={{ "--bk-w": w, "--bk-h": h } as Vars}>
      {piece !== null ? (
        <Piece piece={piece} preserveAspectRatio={place} />
      ) : (
        <Drawn read={read} src={sources[book.logo?.draftId ?? ""]} />
      )}
    </div>
  );
}

/** A logo much wider than it is high takes more width. */
const isWide = ({ kit }: PageContext): boolean =>
  kit !== null && kit.whole.box.width > kit.whole.box.height * 1.8;

/** A logo that is the name alone, or a badge: no symbol is made up for it. */
const wholeOnly = (c: PageContext): boolean => c.kit !== null && c.symbol === null;

/** The letters beside the symbol at the head of the window: 10 units high or more, or not there. */
const nameReads = ({ name, letters }: { name: LogoPiece; letters: { height: number } | null }) =>
  letters === null || letters.height * Math.min(24 / name.box.height, 180 / name.box.width) >= 10;

/** Where a picture would stand: the brand's colour, and its symbol large and cropped on it. */
function Field({
  c,
  className,
  symbol: [x, y, w],
  children,
}: {
  c: PageContext;
  className?: string;
  symbol: readonly [x: number, y: number, width: number];
  children?: ReactNode;
}) {
  return (
    <div className={classes("use-field", className)}>
      {c.symbol === null ? (
        children
      ) : (
        <Piece
          piece={c.symbol}
          className="use-giant"
          style={box(x, y, w)}
          data-book-field-symbol=""
        />
      )}
    </div>
  );
}

// ----- the pages -----

/** 37: the brand's line over its picture. */
function MainPicture({ c, value }: { c: PageContext; value: ValueOf<"mainPicture"> }) {
  const alone = wholeOnly(c);
  const size: Size = alone ? [380, 130] : isWide(c) ? [230, 180] : [160, 180];
  return (
    <Frame c={c} ground="g-signature">
      <div className="use-cover" style={paintVars(value.paint)}>
        <Field c={c} symbol={[690, -225, 800]} />
      </div>
      <div className="at" style={box(51, 118, value.symbolic ? 620 : 800)}>
        <Large held={value.line} as={c.Heading} />
      </div>
      <LogoPlace
        c={c}
        size={size}
        alone={[110, 110]}
        name={value.nameSet}
        place="xMaxYMax meet"
        className="use-end"
      />
    </Frame>
  );
}

/**
 * 39: a talk, a browser's tab, a notification and an app icon. The two that say they are samples
 * come first for a screen reader.
 */
function CustomerMessages({ c, value }: { c: PageContext; value: ValueOf<"customerMessages"> }) {
  const { samples } = c.words;
  const symbol = symbolStands(c, value.symbolic);
  const { boxed, names, reply } = value;
  const asks =
    reply.from === "doubt" || reply.from === "hello" ? samples.asks[reply.from] : samples.asks.else;
  return (
    <Frame c={c} ground="g-dark ground-ink">
      <div
        className="use-tiles"
        style={paintVars(value.paint)}
        data-alone={symbol ? undefined : ""}
      >
        <div className="use-thing use-chat g-dark">
          <p className="t18 use-chat-says" data-book-sample-says="">
            <Ours text={samples.talk} />
          </p>
          <p className={classes("use-says use-bubble asks f g-signature", boxed.asks && "box")}>
            <Ours text={asks} />
          </p>
          <div className="use-answer">
            {symbol ? (
              <Tile c={c} className="round g-signature" />
            ) : (
              <span className="use-tile round f g-signature" aria-hidden="true" />
            )}
            <div className="use-bubble answers f g-canvas">
              <Large held={reply.text} className="use-reading" />
            </div>
          </div>
        </div>
        <div className={classes("use-thing use-tab f g-signature", boxed.field && "box")}>
          <div className="use-sheet f g-canvas">
            <div className="use-tab-name">
              {c.symbol === null ? null : <Piece piece={c.symbol} className="use-mark" />}
              <Small held={names.tab} />
            </div>
            <p className="t18 use-address" data-book-sample-says="">
              <Ours text={samples.site} />
            </p>
          </div>
        </div>
        <div className={classes("use-thing use-notice", boxed.field && "box")}>
          <Field c={c} symbol={[70, -60, 520]} />
          <div className={classes("use-card f g-white", boxed.card && "box")}>
            {symbol ? <Tile c={c} className={classes("g-signature", boxed.tile && "box")} /> : null}
            <div className="use-card-words">
              <div className="b">
                <Small held={names.notice} />
              </div>
              <Small held={value.notice} />
            </div>
          </div>
        </div>
        {symbol ? (
          <div className={classes("use-thing use-app f g-signature-dark", boxed.icon && "box")}>
            <Tile c={c} className="app g-dark" />
          </div>
        ) : null}
      </div>
    </Frame>
  );
}

/** 40: the first screen of a home page, in a window that says it is a sample. */
function SampleSite({ c, value }: { c: PageContext; value: ValueOf<"sampleSite"> }) {
  const { samples } = c.words;
  const { kit, symbol } = c;
  const line = value.boxed && "box";
  // A picture that could not be cut stands on a white square: at the head of a window it is too small.
  const named = kit === null;
  return (
    <Frame c={c} ground="g-signature">
      <div className="use-window f g-canvas" style={paintVars(value.paint)}>
        <div className="use-bar">
          <i />
          <i />
          <i />
          <p className="t16 f g-white" data-book-sample-says="">
            <Ours text={samples.site} />
          </p>
        </div>
        <div className="use-site-head">
          <div className="use-site-logo">
            {named ? (
              <div className="hd">
                <Small held={value.names.head} />
              </div>
            ) : kit.status === "split" && symbol !== null ? (
              <>
                <Piece piece={symbol} className="use-mark" />
                {nameReads(kit) ? (
                  <Piece
                    piece={kit.name}
                    className="use-word"
                    preserveAspectRatio="xMinYMid meet"
                  />
                ) : null}
              </>
            ) : (
              <LogoPlace c={c} size={[220, 34]} name={value.names.field} place="xMinYMid meet" />
            )}
          </div>
          <p className="t18 use-menu">
            <span>{samples.menu.home}</span>
            <span>{samples.menu.about}</span>
            <span>{samples.menu.contact}</span>
          </p>
        </div>
        <div className="use-site-words">
          <Large held={value.line} />
          {value.text === null ? null : (
            <div className="mute">
              <Small held={value.text} />
            </div>
          )}
          <p className={classes("hd t21 use-button f g-signature", line)}>{samples.more}</p>
        </div>
        <Field
          c={c}
          className={classes("use-site-side f g-signature", line)}
          symbol={[60, -20, 620]}
        >
          <LogoPlace c={c} size={[300, 200]} name={value.names.field} place="xMidYMid meet" />
        </Field>
      </div>
    </Frame>
  );
}

/** 42: three posts, each four by five. */
function SocialPosts({ c, value }: { c: PageContext; value: ValueOf<"socialPosts"> }) {
  const { words } = c;
  const { names, boxed } = value;
  const symbol = symbolStands(c, value.symbolic);
  const size: Size = isWide(c) ? [180, 110] : [112, 120];
  return (
    <Frame c={c} ground="g-canvas">
      <c.Heading className="at hd t40" style={box(51, 98)}>
        {words.page.socialPosts}
      </c.Heading>
      <p className="at use-says mute" style={box(51, 160, 1178)} data-book-sample-says="">
        <Ours text={words.samples.posts} />
      </p>
      <div className="use-posts" style={paintVars(value.paint)}>
        <div className={classes("use-thing use-post f g-signature", boxed.first && "box")}>
          <Large held={value.line} />
          <LogoPlace c={c} size={size} alone={[64, 64]} name={names.foot} />
        </div>
        <div
          className={classes("use-thing use-post two f g-signature-dark", boxed.second && "box")}
        >
          <Field c={c} className="f g-signature" symbol={[-46, -50, 470]}>
            <LogoPlace c={c} size={[250, 200]} name={names.field} place="xMidYMid meet" />
          </Field>
          {value.second === null ? null : (
            <div className="use-said">
              <Large held={value.second} />
              {symbol ? <Tile c={c} className="bare g-signature-dark" /> : null}
            </div>
          )}
        </div>
        <div className="use-thing use-post f g-dark acc">
          {value.third === null ? (
            <div className="use-middle">
              <LogoPlace
                c={c}
                size={[236, 300]}
                alone={[150, 150]}
                name={names.foot}
                place="xMidYMid meet"
              />
            </div>
          ) : (
            <Large held={value.third} />
          )}
        </div>
      </div>
    </Frame>
  );
}

/** 49: one free set in the brand's colour, the same for every brand. */
function Icons({ c, value }: { c: PageContext; value: ValueOf<"icons"> }) {
  const { page, samples } = c.words;
  return (
    <Frame c={c} ground="g-dark ground-ink">
      <div className="at use-icons-words" style={box(720, 244, 470)}>
        <c.Heading className="hd t40">
          <Ours text={page.icons} />
        </c.Heading>
        <p className="use-says mute">
          <Ours text={samples.icons} />
        </p>
        <p className="t18 mute">
          <Ours text={samples.iconsNote} />
        </p>
      </div>
      <div className="at use-icons acc" style={{ ...box(51, 115), ...paintVars(value.paint) }}>
        {BRAND_ICONS.map((Icon, i) => (
          <span key={i}>
            <Icon strokeWidth={1.9} data-book-icon="" />
          </span>
        ))}
      </div>
    </Frame>
  );
}

/** 50: the logo, the colours, the typefaces, the line and the personality together. */
function OnePage({ c, value }: { c: PageContext; value: ValueOf<"onePage"> }) {
  const { page, samples } = c.words;
  const size: Size = isWide(c) || wholeOnly(c) ? [350, 400] : [290, 420];
  return (
    <Frame c={c} ground="g-canvas">
      <div className={classes("use-brand f g-signature", value.edge && "use-edge")}>
        <LogoPlace c={c} size={size} name={value.nameSet} place="xMidYMid meet" />
      </div>
      <div className="at use-one" style={box(526, 98, 703)}>
        <c.Heading className="hd t40">{page.onePage}</c.Heading>
        <p className="use-says mute">
          <Ours text={samples.one} />
        </p>
        {value.colours.length === 0 ? null : (
          <>
            <ul className="use-swatches" style={{ "--bk-n": value.colours.length } as Vars}>
              {value.colours.map(({ hex, ink, roles, boxed }) => (
                <li
                  key={hex}
                  className={classes("f", boxed && "box")}
                  style={{ "--bk-g": hex, "--bk-i": ink } as Vars}
                >
                  <p className="t18">{roles.map((role) => samples.colour[role]).join(", ")}</p>
                  <p className="hd t21 fig">{hex}</p>
                </li>
              ))}
            </ul>
            <p className="t18 mute use-proof">
              <Ours text={samples.oneNote} />
            </p>
          </>
        )}
        {value.faces === null ? null : (
          <ul className="use-faces">
            {value.faces.map(({ role, face }) => (
              <li key={role} className="box">
                <p className="t18 mute">
                  {samples.face[role]} {BOOK_SPECIMENS.face[face]}
                </p>
                <p className={classes("use-sample", role === "heading" && "hd")}>{value.sample}</p>
              </li>
            ))}
          </ul>
        )}
        <div className="use-halves">
          <div>
            <p className="t18 mute">{value.key.kind === "line" ? samples.line : samples.idea}</p>
            <Large held={value.key.text} />
          </div>
          {value.personality === null ? null : (
            <div>
              <p className="t18 mute">{samples.character}</p>
              <Large held={value.personality} />
            </div>
          )}
        </div>
      </div>
    </Frame>
  );
}

export function SamplesPage({
  c,
  value,
}: {
  c: PageContext;
  value:
    | ValueOf<"mainPicture">
    | ValueOf<"customerMessages">
    | ValueOf<"sampleSite">
    | ValueOf<"socialPosts">
    | ValueOf<"icons">
    | ValueOf<"onePage">;
}) {
  switch (value.page) {
    case "mainPicture":
      return <MainPicture c={c} value={value} />;
    case "customerMessages":
      return <CustomerMessages c={c} value={value} />;
    case "sampleSite":
      return <SampleSite c={c} value={value} />;
    case "socialPosts":
      return <SocialPosts c={c} value={value} />;
    case "icons":
      return <Icons c={c} value={value} />;
    case "onePage":
      return <OnePage c={c} value={value} />;
  }
}
