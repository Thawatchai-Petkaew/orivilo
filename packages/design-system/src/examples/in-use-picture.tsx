"use client";

import {
  BOOK_WHITE,
  type BlankSceneId,
  type BookInUse,
  type BookPictureId,
  type BookTheme,
  type BookThingLine,
  type BookTile,
  type BookWindow,
  type LogoPiece,
  LOGO_FILL_RULE,
  SCENE_BY_ID,
  scenePlacesOf,
  type ScenePlace,
  sceneQuietOf,
  sceneShadeOverOf,
  slantOf,
  SLANT_PERSPECTIVE,
} from "@orivilo/intent-engine";
import { type CSSProperties, type ReactNode, useRef } from "react";
import { fill, type Messages } from "../i18n/messages/index";
import type { MeasuredKit } from "./brand-book-art";
import { Blocks, classes, type ValueOf, type Vars } from "./brand-book-page";
import { held, plain } from "./brand-book-text";
import { type LogoArt, logoArtIn, pictureOfArt, pieceArt } from "./in-use-art";
import type { SceneAsk, SceneShades } from "./in-use-paint";
import { type SceneState, useScene } from "./in-use-scenes";

/**
 * A thing with the brand on it (ORV-371 design section 2). A picture is drawn once, on a canvas in
 * units of its own (1280 by 853.33, a square one 800 by 800, the papers 1280 by 800), and a page, a
 * tile, the phone form, the board and the viewer each show it through a window. From the first paint
 * the thing is a flat field in the brand's colour with its logo and its words; the photograph comes
 * in under it once it is painted.
 */

/** What every picture of one brand is drawn from. */
export type InUse = {
  value: BookInUse;
  theme: BookTheme;
  name: string;
  m: Messages;
  /** Where the six blank scenes are served; with none the things stay flat. */
  scenes: string | undefined;
  kit: MeasuredKit | null;
  symbol: LogoPiece | null;
  /** The logo is still being read, so its place is empty and its form is the one its kind asks for. */
  reading: boolean;
  /** A symbol stands on the things, or will once the logo is read. */
  symbolic: boolean;
  /** The picture of a logo that could not be cut: the thing itself turns white and carries it. */
  uncut: string | null;
};

export const coloursOf = ({ value, uncut }: InUse) =>
  uncut === null ? value.colours : value.whole;

// ----- a box, a logo, a line -----

/** A box on a canvas or on a face, in its units. */
export function Put({
  at: [x, y, w, h],
  className,
  style,
  children,
}: {
  at: BookWindow;
  className?: string | undefined;
  style?: Vars | undefined;
  children?: ReactNode;
}) {
  const vars: Vars = { "--bk-x": x, "--bk-y": y, "--bk-w": w, "--bk-h": h, ...style };
  return (
    <div className={classes("iu-put", className)} style={vars}>
      {children}
    </div>
  );
}

function Art({ art, className, place, style }: ArtProps) {
  const { x, y, width, height } = art.box;
  return (
    <svg
      className={className}
      viewBox={`${x} ${y} ${width} ${height}`}
      preserveAspectRatio={place}
      style={style}
      aria-hidden="true"
      data-book-piece=""
    >
      {art.parts.map((part, i) => (
        <path key={i} fillRule={LOGO_FILL_RULE} d={part.path} transform={part.transform} />
      ))}
    </svg>
  );
}
type ArtProps = {
  art: LogoArt;
  className: string;
  place?: Place | undefined;
  style?: CSSProperties | undefined;
};
type Place = "xMidYMid" | "xMinYMid" | "xMinYMin" | "xMaxYMin";

/** The symbol in full ink; nothing while the logo is being read. */
export const SymbolMark = ({ use, place }: { use: InUse; place?: Place }) =>
  use.symbol === null ? null : <Art art={pieceArt(use.symbol)} className="iu-mark" place={place} />;

/**
 * The logo on a thing, once: the whole of it in the ink around it, or its symbol alone where the
 * letters would be too small to read. `slanted` is that ink where the logo lies as a picture. A logo
 * that could not be cut is the draft's own picture.
 */
export function LogoOn({
  use,
  size: [w, h],
  k = 1,
  place = "xMidYMid",
  slanted,
}: {
  use: InUse;
  size: readonly [w: number, h: number];
  k?: number;
  place?: Place;
  slanted?: string;
}) {
  if (use.uncut !== null) {
    return (
      <span className="iu-drawn" data-place={place}>
        <img alt="" src={use.uncut} />
      </span>
    );
  }
  if (use.kit === null) return null;
  const { art } = logoArtIn(use.kit, use.symbol, w, h, k);
  return slanted === undefined ? (
    <Art art={art} className="iu-mark" place={place} />
  ) : (
    <img className="iu-mark" alt="" src={pictureOfArt(art, slanted)} data-book-ink={slanted} />
  );
}

/** The symbol, large and quiet, behind words. A logo that is the name alone has none. */
function Quiet({ use, at: [x, y, h] }: { use: InUse; at: readonly [number, number, number] }) {
  if (use.symbol === null) return null;
  const vars: Vars = { "--bk-x": x, "--bk-y": y, "--bk-h": h };
  return <Art art={pieceArt(use.symbol)} className="iu-quiet" style={vars} />;
}

/** The symbol run off its field, or the name whole in the middle of it. */
export function FieldLogo({
  use,
  symbol: [x, y, side],
  whole,
}: {
  use: InUse;
  symbol: readonly [x: number, y: number, side: number];
  whole: BookWindow;
}) {
  return use.symbolic ? (
    <Put at={[x, y, side, side]}>
      <SymbolMark use={use} />
    </Put>
  ) : (
    <Put at={whole}>
      <LogoOn use={use} size={[whole[2], whole[3]]} />
    </Put>
  );
}

/** One of the brand's own sentences on a thing, whole. */
function Line({ line, centre = false }: { line: BookThingLine; centre?: boolean }) {
  const { set, onPhone } = line;
  return (
    <p
      className={classes("iu-line", centre && "middle", !onPhone && "not-on-phone")}
      lang={set.lang}
      style={{ "--bk-s": set.size, "--bk-lh": set.leading } as Vars}
    >
      <bdi>
        <Blocks blocks={set.runs} />
      </bdi>
    </p>
  );
}

// ----- the face of a thing -----

const WIDE = { w: 1280, h: 853.33 };
const SQUARE = { w: 800, h: 800 };
const CANVAS: Record<BookPictureId, { w: number; h: number }> = {
  phones: WIDE,
  poster: WIDE,
  panel: WIDE,
  badge: WIDE,
  card: SQUARE,
  sign: SQUARE,
  papers: { w: 1280, h: 800 },
};

/** The size of a slanted face in units; an upright one takes its corners as they are. */
const SLANTED = { card: { w: 413, h: 236 }, sign: { w: 540, h: 300 } } as const;
type FaceId = "poster" | "panel" | "badge" | keyof typeof SLANTED;
const ROUND: Partial<Record<FaceId, number>> = { badge: 20.8 };

const quadOf = (id: FaceId) => SCENE_BY_ID[`scene-${id}`].quad;

function faceBox(id: "poster" | "panel" | "badge"): BookWindow {
  const [[left, top], , [right, bottom]] = quadOf(id);
  const { w, h } = CANVAS[id];
  return [
    (left / 100) * w,
    (top / 100) * h,
    ((right - left) / 100) * w,
    ((bottom - top) / 100) * h,
  ];
}

const layOf = (id: keyof typeof SLANTED): string => {
  const { c, f, matrix } = slantOf(SLANTED[id], quadOf(id), CANVAS[id]);
  const u = (n: number) => `calc(var(--u) * ${n})`;
  return `translate(${u(c)}, ${u(f)}) perspective(${u(SLANT_PERSPECTIVE)}) matrix3d(${matrix.join(", ")})`;
};

/** The face with its artwork: upright, or laid on its four measured corners. */
function Face({
  use,
  id,
  shades,
  children,
}: {
  use: InUse;
  id: FaceId;
  shades: SceneShades;
  children: ReactNode;
}) {
  const colours = coloursOf(use);
  const { hex, ink } = id === "card" ? colours.card : colours.thing;
  // White on a dark wall is always told apart; the lines of the record are those of the colour.
  const line =
    id === "card" ? use.value.lines.card : use.uncut === null ? use.value.lines.thing : null;
  const quiet = sceneQuietOf(ink);
  const style: Vars = {
    "--bk-flat": hex,
    "--bk-over": sceneShadeOverOf(use.theme, ink),
    "--bk-wash": id === "card" ? 0 : (shades[`${id}Face`] ?? 0),
    "--bk-quiet": quiet.hex,
    "--bk-quiet-share": quiet.share,
    "--bk-round": ROUND[id] ?? 0,
    color: ink,
  };
  const className = classes(
    "iu-face",
    use.uncut !== null && "as-drawn",
    line !== null && `lined-${line}`,
  );
  if (id === "card" || id === "sign") {
    const { w, h } = SLANTED[id];
    return (
      <Put
        at={[0, 0, w, h]}
        className={classes(className, "laid")}
        style={{ ...style, transform: layOf(id) }}
      >
        {children}
      </Put>
    );
  }
  return (
    <Put at={faceBox(id)} className={className} style={style}>
      {children}
    </Put>
  );
}

// ----- the things -----

type Set<P extends "phones" | "poster" | "panel"> = ValueOf<P>["set"];
/** The brand's words on the things, as the record of a page holds them. */
export type ThingWords = {
  phones?: Set<"phones">;
  poster?: Set<"poster">;
  panel?: Set<"panel">;
};

type ThingProps = {
  use: InUse;
  words: ThingWords;
  shades: SceneShades;
  /** Units of the page for one unit of the canvas. */
  k: number;
  window: BookWindow;
};

/** Whether a window shows any of a box: what it does not show is not drawn there. */
export const isSeen = ([x, y, w, h]: BookWindow, [vx, vy, vw, vh]: BookWindow): boolean =>
  x < vx + vw && vx < x + w && y < vy + vh && vy < y + h;

/** The words that stand on a thing in the form this logo gives it, for the page and for a reader. */
function lineOn(id: BookPictureId, use: InUse, words: ThingWords): BookThingLine | null {
  switch (id) {
    case "phones":
      return (use.symbolic ? words.phones?.idea : words.phones?.ideaAlone) ?? null;
    case "poster":
      return words.poster?.idea ?? null;
    case "panel":
      return (use.symbolic ? words.panel?.idea : words.panel?.ideaAlone) ?? null;
    default:
      return null;
  }
}

/** One display: always in its own colour, whatever the photograph brings. */
function Display({
  at: [x, y, w, h],
  hex,
  ink,
  round,
  children,
}: {
  at: BookWindow;
  hex: string;
  ink: string;
  round: number;
  children: ReactNode;
}) {
  const style: Vars = { "--bk-flat": hex, "--bk-round": round, color: ink };
  return (
    <Put at={[x, y, w, h]} className="iu-face display" style={style}>
      {children}
    </Put>
  );
}

/** 41. The logo on one screen; the icon on the other, or the idea alone when there is no symbol. */
function Phones({ use, words, k, window }: ThingProps) {
  const { w, h } = CANVAS.phones;
  const { size, devices } = SCENE_BY_ID["scene-two-phones"];
  const unit = w / size.w;
  const inUnits = (box: { x: number; y: number; w: number; h: number }): BookWindow => [
    box.x * unit,
    box.y * (h / size.h),
    box.w * unit,
    box.h * (h / size.h),
  ];
  const [left, right] = devices;
  const { thing, desk, screen } = coloursOf(use);
  const said = lineOn("phones", use, words);
  const name = words.phones?.name;
  const seen = (device: typeof left) => isSeen(inUnits(device.body), window);
  return (
    <>
      {devices.filter(seen).map((device, i) => (
        <Put
          key={i}
          at={inUnits(device.body)}
          className="iu-phone"
          style={{ "--bk-round": device.radius * unit + 12 }}
        />
      ))}
      {seen(left) ? (
        <Display at={inUnits(left.screen)} {...thing} round={left.radius * unit}>
          <Put at={[48, 178, 168, 200]}>
            <LogoOn use={use} size={[168, 200]} k={k} />
          </Put>
        </Display>
      ) : null}
      {seen(right) ? (
        <Display at={inUnits(right.screen)} {...screen} round={right.radius * unit}>
          {use.symbolic ? (
            <>
              <div style={{ "--bk-quiet": screen.shape, "--bk-quiet-share": 1 } as Vars}>
                <Quiet use={use} at={[96, 214, 420]} />
              </div>
              {said === null ? null : (
                <Put at={[25, 84, 216, 118]}>
                  <Line line={said} centre />
                </Put>
              )}
              <Put
                at={[90, 298, 86, 86]}
                className="iu-icon"
                style={{ background: desk.hex, color: desk.ink }}
              >
                <Put at={[17, 17, 52, 52]}>
                  <SymbolMark use={use} />
                </Put>
              </Put>
              {name === undefined ? null : (
                <Put at={[16, 392, 234, 100]}>
                  <p
                    className="iu-line small middle"
                    lang={name.lang}
                    style={
                      { "--bk-s": name.size, "--bk-lh": name.lang === "th" ? 1.8 : 1.45 } as Vars
                    }
                  >
                    <bdi>
                      <Blocks blocks={name.runs} />
                    </bdi>
                  </p>
                </Put>
              )}
            </>
          ) : said === null ? (
            <Put at={[38, 178, 190, 200]}>
              <LogoOn use={use} size={[190, 200]} k={k} />
            </Put>
          ) : (
            <Put at={[25, 128, 216, 300]} className="iu-middle">
              <Line line={said} centre />
            </Put>
          )}
        </Display>
      ) : null}
    </>
  );
}

/** 43. The logo at the top and the idea at the foot, or the logo alone, large. */
function Poster({ use, words, shades, k }: ThingProps) {
  const said = lineOn("poster", use, words);
  // The name alone stands in the middle; a picture that could not be cut stays at the top.
  const big = said === null || (!use.symbolic && use.uncut === null);
  const height = said === null ? 260 : 150;
  return (
    <Face use={use} id="poster" shades={shades}>
      {big ? (
        <Put at={[31, said === null ? 130 : 118, 300, height]}>
          <LogoOn use={use} size={[300, height]} k={k} />
        </Put>
      ) : (
        <>
          <Quiet use={use} at={[138, -64, 372]} />
          <Put at={[31, 30, 128, 84]}>
            <LogoOn use={use} size={[128, 84]} k={k} place="xMinYMin" />
          </Put>
        </>
      )}
      {said === null ? null : (
        <Put at={[31, 30, 306, 0]} className="up">
          <Line line={said} />
        </Put>
      )}
    </Face>
  );
}

/** 44. The idea in large type, the symbol quiet behind it and the logo once at the end. */
function Panel({ use, words, shades, k }: ThingProps) {
  const said = lineOn("panel", use, words);
  const end: BookWindow = use.symbolic ? [553, 78, 186, 164] : [486, 92, 246, 136];
  return (
    <Face use={use} id="panel" shades={shades}>
      {said === null ? (
        <Put at={[125, 56, 520, 208]}>
          <LogoOn use={use} size={[520, 208]} k={k} />
        </Put>
      ) : (
        <>
          <Quiet use={use} at={[368, -38, 470]} />
          <Put at={[46, 0, use.symbolic ? 320 : 408, 320.8]} className="iu-middle">
            <Line line={said} />
          </Put>
          <Put at={end}>
            <LogoOn use={use} size={[end[2], end[3]]} k={k} />
          </Put>
        </>
      )}
    </Face>
  );
}

/** 46. The white card with the logo in the ink of light grounds. */
function Card({ use, shades, k }: ThingProps) {
  const w = use.symbolic || use.uncut !== null ? 321 : 262;
  return (
    <Face use={use} id="card" shades={shades}>
      <Put at={[(SLANTED.card.w - w) / 2, 58, w, 120]}>
        <LogoOn use={use} size={[w, 120]} k={k} slanted={coloursOf(use).card.ink} />
      </Put>
    </Face>
  );
}

function Sign({ use, shades, k }: ThingProps) {
  return (
    <Face use={use} id="sign" shades={shades}>
      <Put at={[68, 72, 404, 156]}>
        <LogoOn use={use} size={[404, 156]} k={k} slanted={coloursOf(use).thing.ink} />
      </Put>
    </Face>
  );
}

const TEAM_SIZE = 25;
/** 48. The whole logo, large, and the word "Team". No person's name. */
function Badge({ use, shades, k }: ThingProps) {
  // Shown small, the word would stand under 14 units and leaves the badge to the logo.
  const team = TEAM_SIZE * k >= 14;
  const height = team ? 256 : 300;
  return (
    <Face use={use} id="badge" shades={shades}>
      <Put at={[56, 92, 214.7, height]}>
        <LogoOn use={use} size={[214.7, height]} k={k} />
      </Put>
      {team ? (
        <Put at={[20, 424, 286.7, 40]}>
          <p className="iu-line middle" style={{ "--bk-s": TEAM_SIZE, "--bk-lh": 1.42 } as Vars}>
            {use.m.business.book.use.team}
          </p>
        </Put>
      ) : null}
    </Face>
  );
}

const THINGS = {
  phones: Phones,
  poster: Poster,
  panel: Panel,
  card: Card,
  sign: Sign,
  badge: Badge,
} as const;
type ThingId = keyof typeof THINGS;

// ----- the picture -----

const SCENE_OF: Record<ThingId, BlankSceneId> = {
  phones: "scene-two-phones",
  poster: "scene-poster",
  panel: "scene-panel",
  card: "scene-card",
  sign: "scene-sign",
  badge: "scene-badge",
};

const onDesk = (id: BookPictureId) => id === "phones" || id === "card";

/** What the scene of a thing is painted in; null while that is not known yet. */
function askOf(use: InUse, id: ThingId): SceneAsk | null {
  if (use.scenes === undefined) return null;
  // Whether a thing is white or in the colour is known once the logo is read.
  if (use.reading && !onDesk(id)) return null;
  const { thing, desk } = coloursOf(use);
  const scene = SCENE_OF[id];
  return {
    src: `${use.scenes}/${scene}.webp`,
    scene,
    hex: onDesk(id) ? desk.hex : thing.hex,
    // On a white thing lies the draft's own picture, or our near-black words.
    places: scenePlacesOf(use.theme)
      .filter((place) => place.scene === scene && (place.kind === "area" || use.uncut === null))
      .map(clearOfEdges),
  };
}

/** The lit rim of a phone stands a pixel outside its hole in `scenePlacesOf` and is no backdrop. */
const RIM = 4;
const clearOfEdges = (place: ScenePlace): ScenePlace => {
  if (place.kind === "face") return place;
  const [x, y] = [RIM / WIDE.w, RIM / WIDE.h];
  return {
    ...place,
    holes: place.holes.map((hole) => ({
      x: hole.x - x,
      y: hole.y - y,
      w: hole.w + 2 * x,
      h: hole.h + 2 * y,
    })),
  };
};

/** The shade under the words of the book on a photograph, the least that reads. */
function Shade({ place, share }: { place: Extract<ScenePlace, { kind: "area" }>; share: number }) {
  if (share === 0) return null;
  const { from, gone, over } = place;
  const tone = `color-mix(in srgb, ${over} ${share}%, transparent)`;
  const at = (n: number) => `${Math.round(n * 1000) / 10}%`;
  const background =
    from === null || gone === null
      ? tone
      : gone > from
        ? `linear-gradient(to bottom, ${tone} 0 ${at(from)}, transparent ${at(gone)})`
        : `linear-gradient(to top, ${tone} 0 ${at(1 - from)}, transparent ${at(1 - gone)})`;
  return <i className="iu-shade" style={{ background }} data-book-shade={place.id} />;
}

/** What a screen reader hears: the thing, whose logo is on it, and the words that stand there. */
function altOf(use: InUse, id: BookPictureId, words: ThingWords): string {
  const { alt } = use.m.business.book.use;
  const said = lineOn(id, use, words);
  return [
    fill(plain(alt[id]), { name: use.name }),
    ...(said === null ? [] : [fill(alt.words, { words: said.set.text })]),
  ].join(" ");
}

type Windows = { window: BookWindow; phone?: BookWindow | undefined };

/** The window of a picture and the canvas behind it. */
export function Canvas({
  id,
  window: [x, y, w, h],
  phone: [px, py, pw, ph] = [x, y, w, h],
  className,
  label,
  ground,
  state,
  boxRef,
  children,
}: Windows & {
  id: BookPictureId;
  className?: string | undefined;
  /** Null where the picture is a part of a larger one that has its words. */
  label: string | null;
  ground: string | undefined;
  state: SceneState["is"];
  boxRef?: React.Ref<HTMLDivElement> | undefined;
  children: ReactNode;
}) {
  const vars: Vars = {
    background: ground,
    "--bk-vx": x,
    "--bk-vy": y,
    "--bk-vw": w,
    "--bk-vh": h,
    "--bk-px": px,
    "--bk-py": py,
    "--bk-pw": pw,
    "--bk-ph": ph,
    "--bk-cw": CANVAS[id].w,
    "--bk-ch": CANVAS[id].h,
  };
  return (
    <div
      ref={boxRef}
      className={classes("iu-pic", className)}
      style={vars}
      data-book-picture={id}
      data-scene={state}
      {...(label === null ? {} : { role: "img", "aria-label": label })}
    >
      <div className="iu-canvas">{children}</div>
    </div>
  );
}

/** A scene with its thing, through a window. `shaded`: words of the book lie on it. */
export function Picture({
  use,
  id,
  words = {},
  k = 1,
  window,
  phone,
  className,
  shaded = false,
  labelled = true,
}: Windows & {
  use: InUse;
  id: ThingId;
  words?: ThingWords;
  k?: number;
  className?: string;
  shaded?: boolean;
  labelled?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const ask = askOf(use, id);
  const state = useScene(ask, box);
  const shades = state.is === "painted" ? state.shades : {};
  const Thing = THINGS[id];
  return (
    <Canvas
      id={id}
      window={window}
      phone={phone}
      className={className}
      label={labelled ? altOf(use, id, words) : null}
      ground={onDesk(id) ? coloursOf(use).desk.hex : use.theme.deep}
      state={state.is}
      boxRef={box}
    >
      {state.is === "painted" ? <img className="iu-photo" alt="" src={state.src} /> : null}
      {shaded && ask !== null && state.is === "painted"
        ? ask.places.map((place) =>
            place.kind === "area" ? (
              <Shade key={place.id} place={place} share={shades[place.id] ?? 0} />
            ) : null,
          )
        : null}
      <Thing use={use} words={words} shades={shades} k={k} window={window} />
    </Canvas>
  );
}

// ----- the sheet of page 36 -----

export type SheetValue = ValueOf<"glance">;

/**
 * Six pictures and the symbol on one sheet: page 36 of the book, and the node on the board. One
 * picture for a screen reader.
 */
export function InUseSheet({ use, value }: { use: InUse; value: SheetValue }) {
  const { tiles, set } = value;
  const [left, top] = [
    Math.min(...tiles.map(({ box }) => box[0])),
    Math.min(...tiles.map(({ box }) => box[1])),
  ];
  const words: ThingWords = {
    poster: { idea: set.poster },
    panel: { idea: set.panel, ideaAlone: set.panelAlone },
  };
  const { desk } = coloursOf(use);
  const field = use.uncut === null ? desk : { hex: BOOK_WHITE, ink: use.theme.ink };
  return (
    <div
      className="iu-tiles"
      role="img"
      aria-label={fill(plain(use.m.business.book.use.alt.sheet), { name: use.name })}
      data-book-tiles=""
    >
      {tiles.map((tile: BookTile) => {
        const { id, window, phoneWindow, k } = tile;
        const [x, y, w, h] = tile.box;
        const vars: Vars = {
          gridArea: id,
          "--bk-x": x - left,
          "--bk-y": y - top,
          "--bk-w": w,
          "--bk-h": h,
        };
        return id === "symbol" || id === "papers" ? (
          <div
            key={id}
            className={classes(
              "iu-tile iu-field",
              (value.fieldLine || use.uncut !== null) && "box",
            )}
            style={{ ...vars, "--bk-fw": w, background: field.hex, color: field.ink } as Vars}
            data-tile={id}
          >
            <div>
              <FieldLogo
                use={use}
                symbol={[92, 34, 330]}
                whole={[w * 0.12, h * 0.16, w * 0.76, h * 0.68]}
              />
            </div>
          </div>
        ) : (
          <div key={id} className="iu-tile" style={vars} data-tile={id}>
            <Picture
              use={use}
              id={id}
              words={words}
              k={k}
              window={held(window)}
              phone={held(phoneWindow)}
              labelled={false}
            />
          </div>
        );
      })}
    </div>
  );
}
