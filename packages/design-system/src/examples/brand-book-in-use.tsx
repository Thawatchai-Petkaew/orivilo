"use client";

import { BOOK_WHITE, type BookInUse, type BookPaper, type BookText } from "@orivilo/intent-engine";
import type { ReactNode } from "react";
import { fill } from "../i18n/messages/index";
import { isNoneForm, langOf } from "./brand-book-art";
import { Opener } from "./brand-book-brand";
import {
  Blocks,
  box,
  classes,
  Fig,
  Frame,
  Ours,
  type PageContext,
  type ValueOf,
  type Vars,
} from "./brand-book-page";
import { held, plain } from "./brand-book-text";
import { logoArtIn } from "./in-use-art";
import {
  Canvas,
  coloursOf,
  FieldLogo,
  type InUse,
  InUseSheet,
  isSeen,
  LogoOn,
  Picture,
  Put,
  SymbolMark,
  type ThingWords,
} from "./in-use-picture";

/**
 * Chapter 04, the brand in use (ORV-371): its opener and eight pages of real things with the
 * person's logo and colour on them. Every one of them is a mockup and says so.
 */

/** What the pictures of a page are drawn from. */
export function inUseOf(c: PageContext, value: BookInUse): InUse {
  const reading = c.read.state === "loading";
  const uncut = isNoneForm(c.read) && c.read.state !== "failed";
  return {
    value,
    theme: c.book.theme,
    name: c.book.name,
    m: c.m,
    scenes: c.scenes,
    kit: c.kit,
    symbol: c.symbol,
    reading,
    // A picture that cannot be read keeps the form its kind asks for, with an empty place.
    symbolic: c.symbol !== null || (c.kit === null && !uncut && !value.nameAlone),
    uncut: uncut ? (c.sources[value.logo.draftId] ?? null) : null,
  };
}

/** The name of a thing beside its picture, and what else has to be said of it. */
function Caption({
  c,
  title,
  style,
  up = false,
  first = true,
  children,
}: {
  c: PageContext;
  title: ReactNode;
  style: Vars;
  up?: boolean;
  /** The first caption of a page is its heading. */
  first?: boolean;
  children?: ReactNode;
}) {
  const Title = first ? c.Heading : "p";
  return (
    <div className={classes("at iu-cap", up && "up")} style={style}>
      <Title className="hd t27">{title}</Title>
      {children}
      {first && c.read.state === "failed" ? (
        <p className="t16 on-screen-only" data-book-image-failed="">
          <Ours text={c.m.business.logoMark.imageFailed} />
        </p>
      ) : null}
    </div>
  );
}

const Mockup = ({ c }: { c: PageContext }) => (
  <p className="t16">
    <Ours text={c.words.use.mockup} />
  </p>
);

/** 36. The six pictures and the symbol. */
function Glance({ c, value }: { c: PageContext; value: ValueOf<"glance"> }) {
  return (
    <Frame c={c} ground="g-canvas">
      <div className="at" style={box(51, 102, 1178, 540)}>
        <InUseSheet use={inUseOf(c, value)} value={value} />
      </div>
      <div className="at up t16 iu-row" style={box(51, 704, 1178)}>
        <c.Heading className="b t18">{c.words.page.glance}</c.Heading>
        <p className="mute">
          <Ours text={c.words.use.mockup} />
        </p>
      </div>
    </Frame>
  );
}

/** 41. Two phones on the colour, one over the other in the phone form. */
function Phones({ c, value }: { c: PageContext; value: ValueOf<"phones"> }) {
  const use = inUseOf(c, value);
  const words: ThingWords = { phones: value.set };
  const { window, phone } = held(value.pictures[0]);
  const { page } = c.words;
  return (
    <Frame c={c} ground="g-signature">
      <Picture use={use} id="phones" words={words} window={window} className="on-sheet" shaded />
      <Caption c={c} title={use.symbolic ? page.phones : page.phone} style={box(51, 346, 196)}>
        <Mockup c={c} />
      </Caption>
      {phone.map((near) => (
        <Picture
          key={near[0]}
          use={use}
          id="phones"
          words={words}
          k={PHONE_FORM_K}
          window={near}
          className="only-phone"
        />
      ))}
    </Frame>
  );
}
/** How small the logo's letters may be told in the phone form, where a unit is less than a pixel. */
const PHONE_FORM_K = 0.8;

/** 43, 44 and 48. One photograph over the whole page. */
function ScenePage({
  c,
  value,
  words,
  title,
  style,
  up = false,
  children,
}: {
  c: PageContext;
  value: ValueOf<"poster"> | ValueOf<"panel"> | ValueOf<"badge">;
  words?: ThingWords;
  title: string;
  style: Vars;
  up?: boolean;
  children?: ReactNode;
}) {
  const { window, phone } = held(value.pictures[0]);
  return (
    <Frame c={c} ground="g-deep over-photo">
      <Picture
        use={inUseOf(c, value)}
        id={value.page}
        {...(words ? { words } : {})}
        window={window}
        phone={phone[0]}
        shaded
      />
      <Caption c={c} title={title} style={style} up={up}>
        <Mockup c={c} />
        {children}
      </Caption>
    </Frame>
  );
}

/** What the share card says: the line on a picture, or the name where none stands whole. */
function ShareTitle({ set }: { set: BookText }) {
  return (
    <p
      className="hd ans"
      lang={set.lang}
      style={{ "--bk-s": set.size, "--bk-lh": set.leading } as Vars}
    >
      <bdi>
        <Blocks blocks={set.runs} />
      </bdi>
    </p>
  );
}

/** Close under its picture, so the English line of 45 stands clear of the foot. */
const CAPTION_TOP = 636;

/** 45. The brand's picture, and the card people see when the site is shared. */
function PictureShare({ c, value }: { c: PageContext; value: ValueOf<"picture"> }) {
  const use = inUseOf(c, value);
  const { words } = c;
  const { site } = value;
  const cut = use.uncut === null;
  const { desk } = coloursOf(use);
  const field = cut ? desk : { hex: BOOK_WHITE, ink: use.theme.ink };
  const w = site === null ? 1178 : 420;
  const said = cut ? words.use.flat : words.ground.asDrawn;
  return (
    <Frame c={c} ground="g-canvas">
      <div
        className={classes("at iu-frame iu-field", (value.frameLine || !cut) && "box")}
        style={box(51, 102, w, 530, { "--bk-fw": w, background: field.hex, color: field.ink })}
        data-book-frame=""
      >
        <div>
          <FieldLogo
            use={use}
            symbol={site === null ? [560, -120, 770] : [62, 96, 520]}
            whole={[w * 0.14, 130, w * 0.72, 270]}
          />
        </div>
      </div>
      <div className="at iu-cap" style={box(51, CAPTION_TOP, site === null ? 900 : 500)}>
        <c.Heading className="b t18">
          {site === null ? null : (
            <>
              <Fig c={c} i={1} />{" "}
            </>
          )}
          {words.use.picture}
        </c.Heading>
        <p className="t16 mute">
          <Ours text={said} />
        </p>
      </div>
      {site === null ? null : (
        <>
          <div className="at iu-share f g-white box soft" style={box(590, 168, 639, 464)}>
            <div
              className={classes("iu-top iu-field f", cut ? "g-dark" : "g-white")}
              style={{ "--bk-fw": 639 } as Vars}
            >
              <div>
                {use.uncut !== null ? (
                  <Put at={[120, 32, 399, 270]}>
                    <LogoOn use={use} size={[399, 270]} />
                  </Put>
                ) : use.symbolic ? (
                  <>
                    <Put at={[262, -34, 470, 470]} style={{ color: use.theme.signatureDark }}>
                      <SymbolMark use={use} />
                    </Put>
                    <Put at={[32, 226, 210, 76]}>
                      <LogoOn use={use} size={[210, 76]} place="xMinYMid" />
                    </Put>
                  </>
                ) : (
                  <Put at={[32, 82, 575, 170]}>
                    <LogoOn use={use} size={[575, 170]} />
                  </Put>
                )}
              </div>
            </div>
            <div className={classes("iu-under", !cut && "rule")}>
              <ShareTitle set={held(value.set.title)} />
              <p className="iu-site mute">
                <bdi lang={langOf(site)}>{site}</bdi>
              </p>
            </div>
          </div>
          <div className="at iu-cap" style={box(590, CAPTION_TOP, 639)}>
            <p className="b t18">
              <Fig c={c} i={2} /> {words.use.share}
            </p>
            <p className="t16 mute">
              <Ours text={words.use.shareNote} />
            </p>
          </div>
        </>
      )}
    </Frame>
  );
}

/** 46. Two photographs, square at the seam: a card on the colour and a sign on a dark wall. */
function CardSign({ c, value }: { c: PageContext; value: ValueOf<"cardSign"> }) {
  const use = inUseOf(c, value);
  const { words } = c;
  const half = (id: "card" | "sign") => {
    const { window, phone } = held(value.pictures.find((picture) => picture.id === id));
    return <Picture use={use} id={id} window={window} phone={phone[0]} shaded />;
  };
  return (
    <Frame c={c} ground="g-signature">
      <div className="iu-halves">
        <div className="iu-half f g-signature">
          {half("card")}
          <Caption c={c} title={words.use.card} style={box(51, 98, 300)}>
            <Mockup c={c} />
          </Caption>
        </div>
        <div className={classes("iu-half f g-deep over-photo", value.seam && "seam")}>
          {half("sign")}
          <Caption c={c} title={words.use.sign} style={box(51, 98, 300)} first={false} />
        </div>
      </div>
    </Frame>
  );
}

/** 47. The papers, drawn by code. */
function Papers({ c, value }: { c: PageContext; value: ValueOf<"papers"> }) {
  const use = inUseOf(c, value);
  const { words } = c;
  const { window, phone } = held(value.pictures[0]);
  const papers = use.uncut === null ? value.papers : value.wholePapers;
  const label = fill(plain(words.use.alt.papers), { name: use.name });
  const canvas = (near: typeof window, className: string) => (
    <Canvas
      key={near[0]}
      id="papers"
      window={near}
      className={className}
      label={label}
      ground={undefined}
      state="painted"
    >
      {papers
        .filter((paper) => isSeen(paper.box, near))
        .map((paper) => (
          <Paper key={paper.id} c={c} use={use} value={value} paper={paper} />
        ))}
    </Canvas>
  );
  return (
    <Frame c={c} ground="g-deep iu-table">
      {canvas(window, "on-sheet")}
      <Caption c={c} title={words.page.papers} style={box(51, 704, 560)} up>
        <p className="t16 mute">
          <Ours text={words.use.drawn} />
        </p>
      </Caption>
      {phone.map((near) => canvas(near, "only-phone"))}
    </Frame>
  );
}

/** The place of the logo at the head of a small paper: the inset, the top and its box. */
const HEADS = {
  letter: { inset: 28, top: 30, size: [150, 52] },
  back: { inset: 20, top: 18, size: [138, 36] },
} as const;

function Paper({
  c,
  use,
  value,
  paper,
}: {
  c: PageContext;
  use: InUse;
  value: ValueOf<"papers">;
  paper: BookPaper;
}) {
  const { id, box: at, hex, ink, line } = paper;
  return (
    <Put
      at={at}
      className={classes("iu-paper g-white", line && "lined")}
      style={{ background: hex, color: ink }}
    >
      {id === "envelope" ? (
        use.symbolic ? (
          <Put at={[26, 34, 300, 300]}>
            <SymbolMark use={use} place="xMinYMin" />
          </Put>
        ) : (
          <Put at={[26, 66, 246, 100]}>
            <LogoOn use={use} size={[246, 100]} place="xMinYMid" />
          </Put>
        )
      ) : id === "front" ? (
        use.symbolic ? (
          <Put at={[104, 14, 190, 190]}>
            <SymbolMark use={use} />
          </Put>
        ) : (
          // Whole, and clear of the card that lies on it.
          <Put at={[24, 20, 195, 66]}>
            <LogoOn use={use} size={[195, 66]} />
          </Put>
        )
      ) : id === "bill" ? (
        <Bill c={c} use={use} width={at[2]} />
      ) : (
        <Head use={use} value={value} id={id} width={at[2]} />
      )}
    </Put>
  );
}

/** A site on a small paper: a line that is too long parts before its path. */
function Site({ site }: { site: string }) {
  const at = site.indexOf("/");
  return at < 0 ? (
    site
  ) : (
    <>
      {site.slice(0, at)}
      <wbr />
      {site.slice(at)}
    </>
  );
}

/** The logo at the head and the site at the foot; the name in type where the logo is too small. */
function Head({
  use,
  value,
  id,
  width,
}: {
  use: InUse;
  value: ValueOf<"papers">;
  id: keyof typeof HEADS;
  width: number;
}) {
  const { inset, top, size } = HEADS[id];
  const [w, h] = size;
  // One answer for both papers: the smaller place decides.
  const reads =
    use.kit === null ||
    logoArtIn(use.kit, use.symbol, HEADS.back.size[0], HEADS.back.size[1]).reads;
  const { name } = value.set;
  return (
    <>
      <Put at={[width - inset - w, top, w, h]}>
        {reads ? (
          <LogoOn use={use} size={size} place="xMaxYMin" />
        ) : (
          <SymbolMark use={use} place="xMaxYMin" />
        )}
      </Put>
      <div className="iu-foot" style={{ "--bk-in": inset, "--bk-low": top - 4 } as Vars}>
        {reads ? null : (
          <p className="b on" lang={name.lang}>
            <bdi>
              <Blocks blocks={name.runs} />
            </bdi>
          </p>
        )}
        {value.site === null ? null : (
          <p className="mute">
            <bdi lang={langOf(value.site)}>
              <Site site={value.site} />
            </bdi>
          </p>
        )}
      </div>
    </>
  );
}

/** Four rows of two. */
const BILL_CELLS = 8;
/** A cash bill with nothing written on it: no price and no number is made up. */
function Bill({ c, use, width }: { c: PageContext; use: InUse; width: number }) {
  const { desk, card } = coloursOf(use);
  const band = use.uncut === null ? desk : card;
  return (
    <>
      <Put at={[0, 0, width, 68]} style={{ background: band.hex, color: band.ink }}>
        <Put at={[18, 13, use.symbolic ? 42 : 110, 42]}>
          {use.symbolic ? (
            <SymbolMark use={use} place="xMinYMid" />
          ) : (
            <LogoOn use={use} size={[110, 42]} place="xMinYMid" />
          )}
        </Put>
      </Put>
      <p className="iu-bill b on">{c.words.use.bill}</p>
      <div className="iu-lines">
        {Array.from({ length: BILL_CELLS }, (_, i) => (
          <i key={i} />
        ))}
      </div>
    </>
  );
}

type InUseValue =
  | ValueOf<"inUseOpener">
  | ValueOf<"glance">
  | ValueOf<"phones">
  | ValueOf<"poster">
  | ValueOf<"panel">
  | ValueOf<"picture">
  | ValueOf<"cardSign">
  | ValueOf<"papers">
  | ValueOf<"badge">;

export function InUsePage({ c, value }: { c: PageContext; value: InUseValue }) {
  const { page, use } = c.words;
  switch (value.page) {
    case "inUseOpener":
      return (
        <Opener c={c}>
          <p className="at t18" style={box(51, 366, 380)} data-book-mockup="">
            <Ours text={use.opener} />
          </p>
        </Opener>
      );
    case "glance":
      return <Glance c={c} value={value} />;
    case "phones":
      return <Phones c={c} value={value} />;
    case "poster":
      return (
        <ScenePage
          c={c}
          value={value}
          words={{ poster: value.set }}
          title={page.poster}
          style={box(51, 700, 330)}
          up
        />
      );
    case "panel":
      return (
        <ScenePage
          c={c}
          value={value}
          words={{ panel: value.set }}
          title={page.panel}
          style={box(51, 398, 186)}
        />
      );
    case "badge":
      return (
        <ScenePage c={c} value={value} title={page.badge} style={box(51, 346, 330)}>
          <p className="t16">
            <Ours text={use.noName} />
          </p>
        </ScenePage>
      );
    case "picture":
      return <PictureShare c={c} value={value} />;
    case "cardSign":
      return <CardSign c={c} value={value} />;
    case "papers":
      return <Papers c={c} value={value} />;
  }
}
