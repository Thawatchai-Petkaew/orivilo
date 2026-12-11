"use client";

/**
 * The ORIVILO canvas prototype page (ORV-274 design and tech notes, slice ORV-278): one read-only
 * board from brief to product, with live catalog parts, art drawn from tokens, and a preview dialog
 * that pages through each result. Every node, edge, page and piece is a record in
 * `orivilo-canvas.data.ts`; this file draws them. Colour is a token name and a mode (a `Paint`),
 * never a value; the only data colours are the palette's own hex values and the read-back points.
 */
import { useNodesInitialized, useReactFlow, useStore, useViewport } from "@xyflow/react";
import {
  type CSSProperties,
  type ComponentPropsWithoutRef,
  type ComponentType,
  type ReactNode,
  createContext,
  startTransition,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  DesignProfileBoundary,
  type BoundaryMode,
  useDesignProfile,
} from "../boundary/DesignProfileBoundary";
import {
  Alert,
  Avatar,
  Badge,
  Breadcrumb,
  BreadcrumbLink,
  BreadcrumbPage,
  Button,
  CanvasBoard,
  CanvasChat,
  CanvasControls,
  Checkbox,
  Dialog,
  DialogContent,
  FeaturedIcon,
  Field,
  Input,
  Inspector,
  Kbd,
  Logo,
  PageHeader,
  Progress,
  RadioGroup,
  RadioGroupItem,
  ScrollArea,
  Select,
  Skeleton,
  Slider,
  Spinner,
  Switch,
  Tabs,
  TabsList,
  TabsTrigger,
  TaskBar,
  Tag,
  Textarea,
  ToggleGroup,
  ToggleGroupItem,
  TopNavigation,
  useBoard,
} from "../components/index";
import { commandById, surfaceCommands, type CommandId } from "../commands/index";
import { fixtureTaskJobs, fixtureTaskJobsEn } from "../components/fixtures";
import type { BoardNode, Graph, PortSpec } from "../components/canvas-board/graph";
import { cx } from "../components/cx";
import {
  ArtifactIcon,
  ChatIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  CompareStepIcon,
  CopyIcon,
  CursorIcon,
  DirectionIcon,
  DraftStepIcon,
  EyeIcon,
  FitIcon,
  GenerateStepIcon,
  GroupIcon,
  HandIcon,
  type IconProps,
  InputBlockIcon,
  KnowledgeIcon,
  LockIcon,
  NoteIcon,
  PlusIcon,
  ReadStepIcon,
  RedoIcon,
  ReferenceIcon,
  RetryIcon,
  SearchIcon,
  SendIcon,
  TrashIcon,
  UndoIcon,
  UploadIcon,
} from "../components/icons";
import { DOT_RADIUS, GEOMETRY, RING_STROKE, type LogoForm } from "../components/logo/geometry";
import { formatNumber } from "../i18n/format";
import { LocaleProvider, useLocale, useMessages, useWord } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";
import { BRAND_PROFILES } from "../profiles/index";
import { tokens } from "../tokens/index";
import { BusinessBoardScreen } from "./business-board";
import { ENGLISH_VIEW, THAI_VIEW } from "./business-fixtures";
import { GuidebookScreen } from "./guidebook";
import { done } from "./guidebook-fixtures";
import { OriviloLanding, heroBody, heroGraph } from "./orivilo-landing";
import { TrueHandles } from "./true-handles";
import {
  type ArtText,
  type ArtToken,
  type BoardId,
  type BookContent,
  type BookPageRecord,
  type BookPart,
  type BodyRecord,
  type Box,
  type ChapterId,
  type CopyKey,
  type GlassId,
  type GlassPlacement,
  type GlowLayer,
  type IconName,
  type ImageId,
  type LiveFrameId,
  type MiniScreen as MiniScreenRecord,
  type MarkFigure,
  type MisuseId,
  type Note,
  type Panel,
  type LiveId,
  type NodeRecord,
  type Paint,
  type PaletteId,
  type PieceContent,
  type PhoneCrop,
  type PhoneView,
  type PieceRecord,
  type PreviewPageRecord,
  type Pt,
  type RingDot,
  type RowRecord,
  type SceneArtRecord,
  type SequenceId,
  type Size,
  type StationeryPiece,
  type SpecRow,
  type TypeStyle,
  type WhyNode,
  ADDRESS,
  APP_ICON,
  arcPath,
  ART_GLASS,
  artBox,
  artInTile,
  BOARDS,
  BRAND_TEXT_ON_INK,
  BOOK,
  BOOK_FRAME,
  brandHue,
  BRAND_NAME,
  CARD_LIGHT,
  CHAPTERS,
  chapterViewport,
  CLOCK,
  closedRingPath,
  copyOf,
  DANGER,
  DISABLED_RING,
  DOCK_MARGIN,
  dotHex,
  durationMs,
  firstPageOf,
  BOARD_DARK,
  FRAMES,
  graphOf,
  GRID_ON_INK,
  hexOfHsl,
  HUE_RING,
  IMAGES,
  INK,
  liveFrame,
  LOCKUP,
  MARK_FACTS,
  namesOfPart,
  NODES,
  NOTIFICATION_SAMPLE,
  ON_DANGER,
  OPENING,
  pageLabel,
  PALETTE,
  PAPER,
  PARTS,
  partOf,
  paletteHex,
  personalityBars,
  PHONE_AT,
  PHONE_BAR,
  PHONE_BOARD,
  PHONE_EDGES,
  PHONE_INTENT,
  PHONE_SCALES,
  PIECES,
  phoneView,
  placeOnQuad,
  quadInTile,
  RING_110,
  RING_80,
  ringBandPath,
  ringPoint,
  GLASS_RIM,
  RULE_CONTROL,
  RULE_ON_INK,
  RULE_ON_PAPER,
  SCENE_ART,
  SEQUENCES,
  SHEETS,
  studioGraph,
  TEXT_ON_DARK,
  TEXT_ON_DARK_2,
  TEXT_ON_LIGHT,
  TEXT_ON_LIGHT_2,
  textOf,
  TYPE_SAMPLE,
  TYPE_SPECIMEN,
  VIOLET,
  VIEW_PAD,
  VIOLET_ON_INK,
  whyGraph,
  WINDOW_AT,
  STAGE_SAMPLES,
  stageGraph,
  type StageLayout,
  type StageSampleId,
  type StageView,
} from "./orivilo-canvas.data";

export type {
  StageLayout,
  StageNodeId,
  StagePlace,
  StageSampleId,
  StageSampleRecord,
  StageView,
} from "./orivilo-canvas.data";

export interface OriviloCanvasProps {
  /** The chapter the board frames at the start; `overview` (default) shows the whole board. */
  chapter?: ChapterId | "overview" | undefined;
  /** Opens the preview of a sequence at a page (1 based), as a click on its node would. */
  preview?: { sequence: SequenceId; page: number } | undefined;
  /** Image ids to draw as their missing state, as if the file were absent. */
  missingImages?: readonly ImageId[] | undefined;
}

// ---- small helpers

type Mode = "light" | "dark";
const BOARD_DESIGN: Size = { w: 1280, h: 800 };
const THAI = /[\u0E00-\u0E7F]/;

/** The sample brand's own profile: its art draws its colours from it, never from the Studio's set. */
const BRAND = BRAND_PROFILES[0];
if (!BRAND) throw new RangeError("orivilo-canvas: no brand profile");
/**
 * The attributes that re-resolve every token under an element in a fixed mode of the brand profile
 * `orivilo` (spec ORV-323 `book-paper-1`): the brand's paper is #F4F4F0, where the Studio's own set
 * reads #F4F4F4. The few frames that are the Studio's own product UI write `neutral` by hand.
 */
const scope = (mode: Mode) => ({ "data-mode": mode, "data-design-profile": BRAND.id }) as const;
/**
 * The brand profile's CSS, emitted once for the canvas. `orivilo` is a runtime profile with no block
 * in the generated CSS, and its selectors are unscoped, so one element serves every paint.
 */
const BrandCss = () => <style data-orivilo-canvas-css="">{BRAND.emitCss()}</style>;
/** A page's root: the page's context and the brand's CSS, once, for the canvas and for the stage. */
function PageRoot({ value, children }: { value: PageContextValue; children: ReactNode }) {
  return (
    <PageContext.Provider value={value}>
      <BrandCss />
      {children}
    </PageContext.Provider>
  );
}
/** The custom property of a semantic token name, such as "brand.signature". */
const tokenVar = (token: ArtToken): string => `var(--ds-${token.replaceAll(".", "-")})`;
/** The mode whose `text.primary` reads on a flood of this paint. */
const textMode = (paint: Paint): Mode =>
  paint.token === "brand.signature" ? (paint.mode === "light" ? "dark" : "light") : paint.mode;

function at<T>(items: readonly T[], i: number): T {
  const item = items[i];
  if (item === undefined) throw new RangeError(`orivilo-canvas: no item at ${i}`);
  return item;
}
const langOf = (s: string): "th" | "en" => (THAI.test(s) ? "th" : "en");

const INSET_MD = (() => {
  const token = tokens.get("semantic", "space.inset.md");
  if (!token) throw new Error("semantic space.inset.md missing");
  return parseFloat(String(tokens.resolve(token, "light").value));
})();

function imageOf(id: ImageId) {
  const record = IMAGES.find((i) => i.id === id);
  if (!record) throw new RangeError(`orivilo-canvas: no image ${id}`);
  return record;
}
function pieceOf(id: string): PieceRecord {
  const record = PIECES.find((p) => p.id === id);
  if (!record) throw new RangeError(`orivilo-canvas: no piece ${id}`);
  return record;
}
function paletteOf(id: PaletteId) {
  const record = PALETTE.find((p) => p.id === id);
  if (!record) throw new RangeError(`orivilo-canvas: no colour ${id}`);
  return record;
}
function bookPage(n: number): BookPageRecord {
  const record = BOOK.find((p) => p.n === n);
  if (!record) throw new RangeError(`orivilo-canvas: no book page ${n}`);
  return record;
}

// ---- page context

interface PageContextValue {
  /** The mode the page runs in, handed to the live trees. */
  mode: BoundaryMode;
  missing: ReadonlySet<ImageId>;
  /** Live trees mount once this is true; the canvas turns it on after the first fit. */
  live: boolean;
  fail: (id: ImageId) => void;
  /** The sign-in stage draws this page (`OriviloStage`); false for the prototype, which draws as it did. */
  stage: boolean;
  /** `swatches` draws the palette piece as its swatches alone (ORV-347 `signin-stage-1` clause 12). */
  palette: "named" | "swatches";
  /** `book` draws the brand in use and the two book parts as pictures of the brand book (design B9). */
  samples: "board" | "book";
}
/** What the prototype page runs with: the page draws as it did before the stage existed. */
const NOT_STAGE = { stage: false, palette: "named", samples: "board" } as const;
const PageContext = createContext<PageContextValue>({
  mode: "light",
  missing: new Set(),
  live: true,
  fail: () => undefined,
  ...NOT_STAGE,
});
/** A stage draws its pictures lazily with the size set, so none of them delays the button (row 8). */
const LAZY = { loading: "lazy", decoding: "async" } as const;

// ---- frames

interface LiveFrameProps {
  /** The outer box; `h: "auto"` takes the scaled height of the page. */
  outer: { w: number; h: number | "auto" };
  /** The width the page is laid out at, in design px. */
  design: number;
  /** Design px down from the top. */
  start?: number | undefined;
  /**
   * A selector inside the page: the frame starts at its top, less `space.inset-md`. Measured with a
   * `ResizeObserver`, so a font that swaps in later moves the start and not the page's lines.
   * Internal to this example (spec ORV-309 C2).
   */
  startAt?: string | undefined;
  /** Fades the cropped bottom edge into the page's own canvas colour (C1), by tokens only. */
  fade?: boolean | undefined;
  mode?: BoundaryMode | undefined;
  /** Names the frame of the Colour and type part (design 14.6), so a play finds it. */
  id?: LiveFrameId | undefined;
  children: ReactNode;
}

/**
 * A live tree at its design width, scaled into a fixed box. A transform does not change layout, so
 * the page keeps its design-width layout and its container queries; `inert` and `aria-hidden` take
 * it out of the tab order and the accessibility tree.
 */
function LiveFrame({
  outer,
  design,
  start = 0,
  startAt,
  fade,
  mode,
  id,
  children,
}: LiveFrameProps) {
  const { live, mode: pageMode } = useContext(PageContext);
  const scale = outer.w / design;
  // The scaled box, and inside it the page, which slides up to its start.
  const inner = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(start);
  const [auto, setAuto] = useState(0);
  useLayoutEffect(() => {
    const box = inner.current;
    const el = page.current;
    if (!box || !el || !live) return;
    const measure = () => {
      if (outer.h === "auto") setAuto(box.offsetHeight * scale);
      if (startAt === undefined) return;
      const target = el.querySelector(startAt);
      if (!target) return;
      // Screen px per design px: this frame's scale times the zoom of any board that holds it.
      const drawn = box.getBoundingClientRect().width / box.offsetWidth;
      if (!(drawn > 0)) return;
      setOffset(
        Math.max(
          0,
          (target.getBoundingClientRect().top - el.getBoundingClientRect().top) / drawn - INSET_MD,
        ),
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [live, outer.h, scale, startAt]);
  return (
    <div
      className="relative overflow-hidden"
      data-live-frame=""
      // A live page is a view of its own for the one-emphasis-card rule (`EMPHASIS_VIEW` in
      // `testing/visual-asserts.ts`, ORV-346): its cards do not count toward the canvas around it.
      data-emphasis-view={id ?? "a live page"}
      {...(id === undefined ? {} : { "data-frame-id": id })}
      style={{ width: outer.w, height: outer.h === "auto" ? auto : outer.h }}
      inert
      aria-hidden="true"
    >
      {live ? (
        <DesignProfileBoundary profile={BRAND_PROFILES[0]} mode={mode ?? pageMode}>
          {/* A fixed frame clips its page at its own box. The clip is a scroll region without a bar
              (never scrolled: the page slides by a transform), because the a11y checker's colour
              stack clips at scroll regions, not at `overflow: hidden`, and would read the page's
              dark canvas behind the label of the node below. */}
          <div
            ref={inner}
            className="absolute left-0 top-0"
            style={{
              width: design,
              ...(outer.h === "auto"
                ? {}
                : { height: outer.h / scale, overflow: "auto", scrollbarWidth: "none" }),
              transform: `scale(${scale})`,
              transformOrigin: "0 0",
            }}
          >
            <div ref={page} style={{ transform: `translateY(-${offset}px)` }}>
              <div className="bg-surface-canvas font-body text-text-primary">{children}</div>
            </div>
          </div>
          {fade ? (
            <div
              aria-hidden="true"
              data-crop-fade=""
              className="pointer-events-none absolute inset-x-0 bottom-0 h-12"
              style={{
                background: "linear-gradient(to bottom, transparent, var(--ds-surface-canvas))",
              }}
            />
          ) : null}
        </DesignProfileBoundary>
      ) : null}
    </div>
  );
}

/** Art at its design size, scaled to a width: a board, a book page or a piece. */
function ArtFrame({
  design,
  width,
  lines,
  children,
}: {
  design: Size;
  width: number;
  /** The tiles of a page of rounded tiles, in design px: each gets one untransformed line box. */
  lines?: readonly Box[] | undefined;
  children: ReactNode;
}) {
  const scale = width / design.w;
  return (
    <div
      className="relative overflow-hidden"
      data-art-frame=""
      style={
        {
          width,
          height: (width * design.h) / design.w,
          "--_art-scale": String(scale),
        } as CSSProperties
      }
      inert
      aria-hidden="true"
    >
      <div
        className="absolute left-0 top-0"
        style={{
          width: design.w,
          height: design.h,
          transform: `scale(${scale})`,
          transformOrigin: "0 0",
        }}
      >
        {children}
      </div>
      {lines ? (
        <div data-page-lines="" {...scope("light")}>
          {lines.map((b, i) => (
            <span
              key={i}
              style={{
                left: b.x * scale,
                top: b.y * scale,
                width: b.w * scale,
                height: b.h * scale,
              }}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

// ---- floods, art type, photographs

interface FloodProps extends ComponentPropsWithoutRef<"div"> {
  paint: Paint;
}

/** A box painted with a token in a fixed mode: the art keeps its floods in both page modes. */
function Flood({ paint, style, ...rest }: FloodProps) {
  return (
    <div {...scope(paint.mode)} {...rest} style={{ background: tokenVar(paint.token), ...style }} />
  );
}

const STYLE_CLASS: Record<TypeStyle, string> = {
  "display-md": "font-display text-display-md",
  // The scale has no heading-lg; display-md is the nearest step (deviation, see the report).
  "heading-lg": "font-display text-display-md",
  "heading-md": "font-display text-heading-md",
  "heading-sm": "font-display text-heading-sm",
  "body-lg": "font-body text-body-lg",
  "body-md": "font-body text-body-md",
  "body-sm": "font-body text-body-sm",
  "body-xs": "font-body text-body-xs",
  "code-md": "font-mono text-code-md",
  "label-sm": "font-body text-label-sm",
  "label-md": "font-body text-label-md",
};

/**
 * On a v1.6 page a display line sits where the design puts it: `.text-display-md` pads its own top
 * (ORV-192 row 19, for Anuphan's tall marks), so the design's top is the padded line's top less that
 * pad, and the pad stays between the line and whatever sits above it.
 */
const FlushContext = createContext(false);

/** One line of the art: display-lg's size times k, or a step of the type scale, in its own ink. */
function ArtLine({
  line,
  className,
  lead,
}: {
  line: ArtText;
  className?: string | undefined;
  /** Something set inline before the words, such as a chip. */
  lead?: ReactNode;
}) {
  const m = useMessages();
  const raw = textOf(m, line.text);
  const thai = THAI.test(raw);
  const flush = useContext(FlushContext);
  const style: CSSProperties = {
    color: tokenVar(line.ink.token),
    ...(line.maxWidth === undefined ? {} : { maxWidth: line.maxWidth }),
  };
  let cls = "m-0 min-w-0 whitespace-pre-line";
  if ("k" in line.size) {
    style.fontSize = `calc(var(--ds-type-display-lg-font-size) * ${line.size.k})`;
    style.fontFamily =
      line.family === "thai-body" ? "var(--ds-font-body)" : "var(--ds-type-display-lg-font-family)";
    style.fontWeight = "var(--ds-type-display-lg-font-weight)";
    style.lineHeight =
      !thai && line.leading === "numeral"
        ? "var(--ds-type-numeral-lg-line-height)"
        : !thai && line.leading === 1.05
          ? 1.05
          : "var(--ds-type-display-lg-line-height)";
  } else {
    if (flush && line.size.style === "display-md") {
      style.marginBlockStart = "calc(-1 * var(--ds-space-stack-md))";
    }
    cls = cx(
      cls,
      line.family === "thai-body"
        ? STYLE_CLASS[line.size.style].replace("font-display", "font-body")
        : STYLE_CLASS[line.size.style],
    );
  }
  const accent = line.accent;
  const accentText = accent ? ("copy" in accent ? copyOf(m, accent.copy) : accent.match) : "";
  const at0 = accent ? raw.indexOf(accentText) : -1;
  // A mixed ink takes its share of the paint over another paint; that paint is read in its own scope,
  // then handed down as a resolved custom property (design 14.2).
  if (line.mix) {
    style.color = `color-mix(in srgb, ${tokenVar(line.ink.token)} ${line.mix.share * 100}%, var(--_over))`;
  }
  // The boundary sits on a wrapper that adds no box. The unlayered `[data-design-profile]` rule
  // sets the body-md size and family on whatever element carries the attributes, so an element
  // that also carries a type class would lose it (ORV-278 findings I2 and I3).
  const drawn = (
    <div {...scope(line.ink.mode)} className="contents">
      <p
        data-art-line=""
        {...("k" in line.size ? { "data-k": line.size.k } : {})}
        {...(line.family === undefined ? {} : { "data-family": line.family })}
        {...("data" in line.text ? { lang: langOf(raw) } : {})}
        className={cx(cls, className)}
        style={style}
      >
        {lead ? <>{lead} </> : null}
        {accent && at0 >= 0 ? (
          <>
            {raw.slice(0, at0)}
            <span
              {...scope(accent.ink.mode)}
              style={{ font: "inherit", color: tokenVar(accent.ink.token) }}
            >
              {accentText}
            </span>
            {raw.slice(at0 + accentText.length)}
          </>
        ) : (
          raw
        )}
      </p>
    </div>
  );
  return line.mix ? (
    <div
      {...scope(line.mix.over.mode)}
      className="contents"
      style={{ "--_over": tokenVar(line.mix.over.token) } as CSSProperties}
    >
      {drawn}
    </div>
  ) : (
    drawn
  );
}

const TREATMENT: Record<"violet" | "paper" | "photo" | "render", CSSProperties> = {
  violet: { filter: "grayscale(1) contrast(1.1)", mixBlendMode: "luminosity" },
  paper: { filter: "grayscale(1) brightness(1.2) contrast(1.15)", mixBlendMode: "screen" },
  photo: {},
  render: {},
};

/**
 * The missing state: the flood, the image id and the catalog's line, no frame. A tile keeps the line in its own corner;
 * a photo that fills the page (pages 41, 43, 44 and 48) stands it on the frame's start edge and the body's foot, clear
 * of the footer (ORV-329 M1, design 15.9).
 */
function MissingLabel({
  id,
  paint,
  at = "tile",
}: {
  id: ImageId;
  paint: Paint;
  at?: "tile" | "page";
}) {
  const m = useMessages();
  const place =
    at === "page"
      ? { left: BOOK_FRAME.v16.side, bottom: BOOK_FRAME.v16.bottom }
      : { left: 20, bottom: 16 };
  return (
    <div
      {...scope(textMode(paint))}
      className="absolute flex flex-col gap-1 font-body"
      style={{ ...place, color: "var(--ds-text-primary)" }}
    >
      <span className="text-label-sm">{id}</span>
      <span className="text-body-xs">{m.orvCanvas.image.missing}</span>
    </div>
  );
}

function Photo({
  id,
  size,
  flood,
  focus,
  className,
  missingAt,
  children,
}: {
  id: ImageId;
  size: Size;
  flood: Paint;
  focus?: readonly [number, number] | undefined;
  className?: string | undefined;
  /** Where the missing line stands: a tile's corner (the default) or the page's start edge and body foot. */
  missingAt?: "tile" | "page" | undefined;
  children?: ReactNode;
}) {
  const m = useMessages();
  const { missing, fail } = useContext(PageContext);
  const record = imageOf(id);
  const gone = missing.has(id);
  // The paper treatment screens the photograph onto the brand violet and multiplies the paper over
  // it, so while the image is there its container is violet (design gap 21); the paper flood is
  // the missing state's ground only.
  const ground = !gone && record.treatment === "paper" ? VIOLET : flood;
  return (
    <Flood
      paint={ground}
      className={cx("relative isolate overflow-hidden", className)}
      style={{ width: size.w, height: size.h }}
      data-photo={id}
    >
      {gone ? (
        <MissingLabel id={id} paint={flood} at={missingAt ?? "tile"} />
      ) : (
        <>
          <img
            src={record.file}
            width={record.width}
            height={record.height}
            alt={copyOf(m, `image.alt.${id}` as CopyKey)}
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
            style={{
              ...TREATMENT[record.treatment],
              ...(focus ? { objectPosition: `${focus[0]}% ${focus[1]}%` } : {}),
            }}
            onError={() => fail(id)}
          />
          {record.treatment === "paper" ? (
            <span
              {...scope("light")}
              aria-hidden="true"
              className="absolute inset-0 bg-surface-canvas mix-blend-multiply"
            />
          ) : null}
        </>
      )}
      {children}
    </Flood>
  );
}

// ---- drawn marks

/** The mark drawn from the logo's geometry at a size, the ring and the dot each in a Paint. */
function GiantMark({
  size,
  ring,
  dot,
  style,
}: {
  size: number;
  ring: Paint;
  dot: Paint;
  style?: CSSProperties | undefined;
}) {
  const { ring: r, dot: d } = GEOMETRY.mark;
  return (
    <svg
      viewBox="0 0 150 150"
      width={size}
      height={size}
      className="ds-logo"
      data-kind="mark"
      data-form="master"
      data-tone="full"
      aria-hidden="true"
      focusable="false"
      style={{ position: "absolute", ...style }}
    >
      <g {...scope(ring.mode)}>
        <path
          className="ds-logo__ring"
          d={r.d}
          fill="none"
          strokeWidth={RING_STROKE.master}
          strokeLinecap={r.cap}
          style={{ stroke: tokenVar(ring.token) }}
        />
      </g>
      <g {...scope(dot.mode)}>
        <circle
          className="ds-logo__dot"
          cx={d.cx}
          cy={d.cy}
          r={DOT_RADIUS.master}
          style={{ fill: tokenVar(dot.token) }}
        />
      </g>
    </svg>
  );
}

/** One path of a drawn mark's ring: its own paint and cap, else the mark's. */
interface RingLayer {
  d: string;
  paint?: Paint | undefined;
  cap?: "round" | "butt" | undefined;
}

/**
 * A mark drawn from the logo's geometry: any ring path (or several, or none), any dot, in any form of the
 * ring's stroke. With no paint it takes the logo recipe's colours; with paints each part sits in a boundary
 * of its own mode, as the pages of the book keep their colour in both toolbar modes. It stays a `.ds-logo`.
 */
function DrawnMark({
  ring,
  dotRadius,
  dotFill,
  ringPaint,
  dotPaint,
  form = "master",
  size = 36,
  width,
  height,
  rotate,
  dotClass = true,
  stroke,
  style,
}: {
  ring: string | readonly RingLayer[] | null;
  /** The dot's radius; null draws no dot. */
  dotRadius: number | null;
  /** A data colour for the dot (the palette's hex); a token goes through `dotPaint`. */
  dotFill?: string | undefined;
  ringPaint?: Paint | undefined;
  dotPaint?: Paint | undefined;
  form?: LogoForm | undefined;
  size?: number | undefined;
  /** Both given: the drawing is stretched to this box and keeps no aspect (a misuse). */
  width?: number | undefined;
  height?: number | undefined;
  /** Degrees about the ring's centre (a misuse). */
  rotate?: number | undefined;
  dotClass?: boolean | undefined;
  /** The ring's stroke in the 150 view, where the form's own is not wanted (page 51's open loops). */
  stroke?: number | undefined;
  style?: CSSProperties | undefined;
}) {
  const { dot, ring: centreline } = GEOMETRY.mark;
  const layers: readonly RingLayer[] =
    ring === null ? [] : typeof ring === "string" ? [{ d: ring }] : ring;
  const stretched = width !== undefined && height !== undefined;
  const dotAt = (
    <circle
      className={dotClass ? "ds-logo__dot" : undefined}
      cx={dot.cx}
      cy={dot.cy}
      r={dotRadius ?? 0}
      {...(dotFill === undefined ? {} : { fill: dotFill })}
      {...(dotPaint ? { style: { fill: tokenVar(dotPaint.token) } } : {})}
    />
  );
  return (
    <svg
      viewBox="0 0 150 150"
      width={width ?? size}
      height={height ?? size}
      {...(stretched ? { preserveAspectRatio: "none" } : {})}
      className="ds-logo"
      data-kind="mark"
      data-form={form}
      data-tone="full"
      aria-hidden="true"
      focusable="false"
      style={style}
    >
      <g
        {...(rotate === undefined
          ? {}
          : { transform: `rotate(${rotate} ${centreline.centre[0]} ${centreline.centre[1]})` })}
      >
        {layers.map((layer, i) => {
          const paint = layer.paint ?? ringPaint;
          const path = (
            <path
              className="ds-logo__ring"
              d={layer.d}
              fill="none"
              strokeWidth={stroke ?? RING_STROKE[form]}
              strokeLinecap={layer.cap ?? "round"}
              {...(paint ? { style: { stroke: tokenVar(paint.token) } } : {})}
            />
          );
          return paint ? (
            <g key={i} {...scope(paint.mode)}>
              {path}
            </g>
          ) : (
            <g key={i}>{path}</g>
          );
        })}
        {dotRadius === null ? null : dotPaint ? <g {...scope(dotPaint.mode)}>{dotAt}</g> : dotAt}
      </g>
    </svg>
  );
}

// ---- the pieces of the two boards

function Scene({
  piece,
  content,
  size,
  square = false,
}: {
  piece: PieceRecord;
  content: Extract<PieceRecord["content"], { kind: "scene" }>;
  size: Size;
  /** No tile radius: page 46's halves meet at the page's edges and at their seam. */
  square?: boolean;
}) {
  const { missing, stage } = useContext(PageContext);
  const image = imageOf(content.image);
  const quad = image.quad;
  if (!quad) throw new RangeError(`orivilo-canvas: scene ${image.id} has no quad`);
  const imageSize = { w: image.width, h: image.height };
  const points = quadInTile(quad, size, imageSize);
  const gone = missing.has(content.image);
  const { face, lockup, surface } = content;
  const lockupWidth = lockup.width * face.w;
  const corners = [
    [0, 0],
    [face.w, 0],
    [face.w, face.h],
    [0, face.h],
  ] as const;
  return (
    <Photo
      id={content.image}
      size={size}
      flood={piece.flood}
      className={square ? undefined : "rounded-media"}
    >
      {gone ? (
        <svg
          className="absolute left-0 top-0"
          width={size.w}
          height={size.h}
          viewBox={`0 0 ${size.w} ${size.h}`}
          aria-hidden="true"
        >
          <g {...scope(surface.mode)}>
            <polygon
              points={points.map(([x, y]) => `${x},${y}`).join(" ")}
              style={{ fill: tokenVar(surface.token) }}
            />
          </g>
        </svg>
      ) : null}
      <div
        className="absolute left-0 top-0 flex items-center justify-center"
        data-face=""
        style={{
          width: face.w,
          height: face.h,
          transform: placeOnQuad(quad, face, size, imageSize),
          transformOrigin: "0 0",
        }}
      >
        {/* An image of the generated lockup, not the inline Logo: real Chrome draws stroked SVG wrongly
            under this perspective matrix (ORV-308). Its colours are inside the file. Decorative. */}
        <img
          src={lockup.file}
          width={lockupWidth}
          height={(lockupWidth * 150) / 663}
          alt=""
          data-lockup=""
          data-tone={lockup.tone}
          {...(stage ? LAZY : {})}
          className="block"
          style={{ width: lockupWidth, height: (lockupWidth * 150) / 663 }}
        />
        {corners.map(([x, y], i) => (
          <span
            key={i}
            data-quad-marker={i}
            aria-hidden="true"
            className="absolute"
            style={{ left: x, top: y, width: 0, height: 0 }}
          />
        ))}
      </div>
    </Photo>
  );
}

const ICON_BY_NAME: Record<IconName, ComponentType<IconProps>> = {
  Cursor: CursorIcon,
  Hand: HandIcon,
  Plus: PlusIcon,
  Search: SearchIcon,
  Undo: UndoIcon,
  Redo: RedoIcon,
  InputBlock: InputBlockIcon,
  Knowledge: KnowledgeIcon,
  Artifact: ArtifactIcon,
  Reference: ReferenceIcon,
  Direction: DirectionIcon,
  Note: NoteIcon,
  ReadStep: ReadStepIcon,
  DraftStep: DraftStepIcon,
  CompareStep: CompareStepIcon,
  GenerateStep: GenerateStepIcon,
  Eye: EyeIcon,
  Group: GroupIcon,
  Chat: ChatIcon,
  Send: SendIcon,
  Upload: UploadIcon,
  Copy: CopyIcon,
  Trash: TrashIcon,
  Fit: FitIcon,
};

const TILE = "relative overflow-hidden rounded-media";

/**
 * The window's tab strip and toolbar: the tab with the mark and the name, a plus, the arrows, the lock and
 * the address. `BrowserWindow` and the app icon page's two tab frames draw it unchanged; its colours come
 * from the boundary it sits in, so a light frame and a dark frame show it in both modes.
 */
function BrowserBar() {
  return (
    <>
      <div className="flex h-11 shrink-0 items-end gap-2 px-3">
        <div
          data-browser-tab=""
          className="flex h-9 w-60 items-center gap-2 rounded-t-media bg-surface-card px-3"
        >
          <Logo kind="mark" height={16} decorative />
          <span className="text-label-sm">{BRAND_NAME}</span>
          <CloseIcon className="ms-auto size-3.5 text-text-secondary" />
        </div>
        <PlusIcon className="mb-2.5 size-4 text-text-secondary" />
      </div>
      <div
        data-browser-toolbar=""
        className="flex h-12 shrink-0 items-center gap-4 bg-surface-card px-4"
      >
        <ChevronLeftIcon className="size-4 text-text-secondary" />
        <ChevronRightIcon className="size-4 text-text-secondary" />
        <RetryIcon className="size-4 text-text-secondary" />
        <div className="flex h-8 flex-1 items-center gap-2 rounded-control bg-surface-sunken px-4">
          <LockIcon className="size-3.5 text-text-secondary" />
          <span className="text-body-sm">{ADDRESS}</span>
        </div>
      </div>
    </>
  );
}

/**
 * The app in a browser at its design size (A): a tab strip, a toolbar with the address, and below
 * them ORIVILO's own Studio, the same `TopNavigation` and the same live board the landing shows,
 * with the Positioning node selected. Drawn from catalog parts; nothing in it is an image.
 */
function BrowserWindow({ design }: { design: Size }) {
  const m = useMessages();
  const use = m.orvCanvas.use;
  const words = m.oriviloLanding.board;
  const graph = windowGraph(words);
  return (
    <div
      {...scope("dark")}
      className="flex flex-col overflow-hidden rounded-container border border-surface-hover bg-surface-board font-body text-text-primary"
      style={{ width: design.w, height: design.h }}
      data-browser=""
      data-browser-strip=""
    >
      <BrowserBar />
      <div className="relative min-h-0 flex-1">
        <DesignProfileBoundary profile={BRAND_PROFILES[0]} mode="dark">
          <div className="absolute inset-0 flex flex-col bg-surface-canvas text-text-primary">
            <TopNavigation
              name={use.studioName}
              brand={<Logo kind="horizontal" height={20} decorative />}
              items={[
                { label: m.orvCanvas.sheet.view.board, href: "/board" },
                { label: m.orvCanvas.sheet.view.guidebook, href: "/guidebook" },
              ]}
              currentPath="/board"
              actions={<Avatar name={m.orvCanvas.sheet.owner} size="sm" decorative />}
              contentClassName="px-5"
            />
            <div className="relative min-h-0 flex-1 bg-surface-board">
              <div className="absolute inset-0">
                <CanvasBoard
                  label={words.label}
                  graph={graph}
                  variant="edit"
                  minimap={false}
                  renderBody={heroBody(words, false)}
                >
                  <TrueHandles />
                </CanvasBoard>
              </div>
            </div>
          </div>
        </DesignProfileBoundary>
      </div>
    </div>
  );
}

/** The window's board: the landing's graph at the window's own positions (row 3.2), Positioning the selected node. */
function windowGraph(words: Messages["oriviloLanding"]["board"]): Graph {
  const graph = heroGraph(words, false);
  const nodes = graph.nodes.map((n) => {
    const [x, y] = WINDOW_AT[n.id] ?? [n.position.x, n.position.y];
    return { ...n, position: { x, y }, ...(n.id === "pos" ? { selected: true } : {}) };
  });
  return { ...graph, nodes };
}

/**
 * The graph of the phone board screen (ORV-312 design row 2, revision 3): four knowledge nodes, two
 * artifacts and the guidebook, placed by number, the guidebook selected, and six edges, every one
 * running forward. The four knowledge nodes are not in the landing's graph, so the graph builds each
 * node's data here, with its words from the locale's messages. The guidebook keeps no output port:
 * the product node is not on this screen, and a port with no edge would be a loose end.
 */
function phoneGraph(m: Messages): Graph {
  const words = m.oriviloLanding.board;
  const port = (id: string, kind: PortSpec["kind"], label: string): PortSpec => ({
    id,
    kind,
    label,
  });
  const text = port("out", "text", words.text);
  const into = port("in", "text", words.text);
  const node = (
    id: string,
    title: string,
    kind: BoardNode["data"]["kind"],
    inputs: PortSpec[],
    outputs: PortSpec[],
  ): BoardNode => {
    const place = PHONE_AT[id];
    if (!place) throw new RangeError(`no phone place for ${id}`);
    return {
      id,
      type: "orivilo",
      position: { x: place.at[0], y: place.at[1] },
      width: place.width,
      data: {
        title,
        kind,
        size: "custom",
        pad: kind === "knowledge" ? "text" : "media",
        inputs,
        outputs,
      },
      ...(id === "guide" ? { selected: true } : {}),
    };
  };
  const nodes = [
    node("brief", words.brief, "knowledge", [], [text]),
    node("audience", m.orvCanvas.node.audience, "knowledge", [], [text]),
    node("personality", m.orvCanvas.node.personality, "knowledge", [], [text]),
    node("feeling", m.orvCanvas.node.feeling, "knowledge", [], [text]),
    node("logo", words.logo, "artifact", [into], [port("out", "image", words.image)]),
    node("colour", words.colour, "artifact", [into], [port("out", "palette", words.palette)]),
    node(
      "guide",
      words.guidebook,
      "artifact",
      [port("img", "image", words.image), port("pal", "palette", words.palette)],
      [],
    ),
  ];
  const edges = PHONE_EDGES.map(
    ([source, sourceHandle, target, targetHandle]) =>
      ({
        id: `${source}-${target}`,
        type: "orivilo",
        source,
        sourceHandle,
        target,
        targetHandle,
        data: { meaning: "input", label: false },
      }) as const,
  );
  return { nodes, edges };
}

/**
 * The bodies of the phone board's seven nodes (ORV-312 design row 2): the brief's line, two short
 * secondary lines, three scales, the mark, four swatches and a violet cover. They are the phone's
 * own, so the landing's hero board keeps its look. Every word is a label the product draws.
 */
function phoneBody(m: Messages) {
  const words = m.oriviloLanding.board;
  return (node: BoardNode): ReactNode => {
    switch (node.id) {
      case "brief":
        return <p className="m-0 text-balance text-body-md">{words.briefText}</p>;
      case "audience":
        return (
          <p className="m-0 text-balance text-body-sm text-text-secondary">
            {m.orvCanvas.audience.founder}
          </p>
        );
      case "feeling":
        return (
          <p className="m-0 text-balance text-body-sm text-text-secondary">
            {m.orvCanvas.sheet.answer.feeling}
          </p>
        );
      case "personality":
        // Three scales, no words: a hairline track and a dot at a fixed sample share.
        return (
          <div className="flex flex-col gap-3 py-1">
            {PHONE_SCALES.map((at) => (
              <div key={at} className="relative h-3">
                <div className="absolute inset-x-0 top-1.5 border-t border-border-strong" />
                <div
                  className="absolute top-0 size-3 rounded-round bg-brand-signature"
                  style={{ left: `calc(${at}% - 6px)` }}
                />
              </div>
            ))}
          </div>
        );
      case "logo":
        return (
          <div className="ds-node__media flex h-20 items-center justify-center bg-surface-sunken">
            <Logo kind="mark" height={44} decorative />
          </div>
        );
      case "colour":
        return (
          <div className="ds-node__media flex h-20 overflow-hidden">
            <div className="h-full bg-brand-signature" style={{ flexGrow: 3 }} />
            <div className="h-full bg-surface-sunken" style={{ flexGrow: 3 }} />
            <div className="h-full bg-text-primary" style={{ flexGrow: 2 }} />
            <div
              className="h-full bg-action-intent"
              data-design-profile="neutral"
              data-mode="light"
              style={{ flexGrow: 1 }}
            />
          </div>
        );
      case "guide":
        // The cover: no title, the label above the card names the node.
        return (
          <div
            className="ds-node__media relative h-[312px] overflow-hidden bg-brand-signature"
            data-mode="dark"
            data-design-profile="neutral"
          >
            <div className="absolute left-3 top-3">
              <Logo kind="mark" height={24} tone="one-colour" decorative />
            </div>
            <div className="absolute -bottom-[34px] -right-[34px]">
              <Logo kind="mark" height={128} tone="one-colour" decorative />
            </div>
          </div>
        );
      default:
        return null;
    }
  };
}

/**
 * The phone's screen (ORV-312 design rows 1 to 4), in a box of the screen's own design size: an app
 * bar under the status row, ORIVILO's own board in its present form below it, and the one intent
 * button at the end corner. The board is placed by number and its view never moves, so the screen is
 * the same on every open. Sample data; the frame is inert and nothing on it runs.
 */
function PhoneBoardScreen({ status, height }: { status: number; height: number }) {
  const m = useMessages();
  return (
    <div className="relative overflow-hidden" style={{ width: 390, height }}>
      <div
        className="absolute overflow-hidden"
        style={{
          left: PHONE_BOARD.x,
          top: PHONE_BOARD.y,
          width: PHONE_BOARD.w,
          height: PHONE_BOARD.h,
        }}
      >
        <CanvasBoard
          label={m.oriviloLanding.board.label}
          graph={phoneGraph(m)}
          variant="present"
          fitView={false}
          chrome={false}
          minimap={false}
          renderBody={phoneBody(m)}
        >
          <TrueHandles />
        </CanvasBoard>
      </div>
      <div
        className="absolute left-0 top-0 w-full border-b border-border-subtle bg-surface-canvas"
        style={{ height: PHONE_BAR, paddingTop: status }}
      >
        <TopNavigation
          name={m.orvCanvas.use.studioName}
          brand={<Logo kind="horizontal" height={20} decorative />}
          items={[]}
          actions={<Avatar name={m.orvCanvas.sheet.owner} size="sm" decorative />}
          contentClassName="px-4 py-2"
        />
      </div>
      <div
        className="absolute inset-x-0 flex justify-end"
        style={{ bottom: PHONE_INTENT.bottom, paddingInlineEnd: PHONE_INTENT.end }}
      >
        <span data-design-profile="neutral" data-mode="light" className="contents">
          <Button variant="intent" size="lg">
            {m.business.board.openGuidebook}
          </Button>
        </span>
      </div>
    </div>
  );
}

/**
 * The one device (design rows 4.1 and 4.2): the phone picture in a tile, and the live screen laid on
 * its display. The picture is a straight-on view, so the screen is a box under one scale and one
 * translate: `[data-phone-screen]` at the display's place, its corner the picture's own (image
 * geometry from the record, not a UI radius), and inside it a design box 390 wide under `scale(k)`.
 * The pill is drawn again above the live screen so one surface runs edge to edge. With the picture
 * missing the tile shows its flood and the missing label only: a screen without its device would be
 * a drawn phone again.
 */
function PhoneScene({
  piece,
  image,
  size,
  crop,
  mode,
  screen,
}: {
  piece: PieceRecord;
  image: ImageId;
  size: Size;
  crop: PhoneCrop;
  /** The mode the status row reads in: the mode of the screen's own ground. */
  mode: Mode;
  screen: (view: PhoneView) => ReactNode;
}) {
  const m = useMessages();
  const { missing, fail } = useContext(PageContext);
  const record = imageOf(image);
  if (!record.device) throw new RangeError(`orivilo-canvas: image ${image} has no device`);
  const view = phoneView(size, { w: record.width, h: record.height }, record.device, crop);
  const { picture, island } = view;
  // The display's box and its corner, which come from the record: one place, used by the screen and
  // by the lines that clip with it.
  const display: CSSProperties = {
    left: view.screen.x,
    top: view.screen.y,
    width: view.screen.w,
    height: view.screen.h,
    borderRadius: view.radius,
  };
  return (
    <Flood
      paint={piece.flood}
      className={TILE}
      style={{ width: size.w, height: size.h }}
      data-photo={image}
    >
      {missing.has(image) ? (
        <MissingLabel id={image} paint={piece.flood} />
      ) : (
        <>
          <img
            src={record.file}
            width={record.width}
            height={record.height}
            alt={copyOf(m, `image.alt.${image}` as CopyKey)}
            loading="lazy"
            decoding="async"
            className="absolute"
            style={{
              left: picture.x,
              top: picture.y,
              width: picture.w,
              height: picture.h,
              maxWidth: "none",
            }}
            onError={() => fail(image)}
          />
          <div className="absolute overflow-hidden" data-phone-screen="" style={display}>
            <div
              className="relative"
              style={{
                width: view.design.w,
                height: view.design.h,
                transform: `scale(${view.k})`,
                transformOrigin: "0 0",
              }}
            >
              {screen(view)}
              <PhoneFurniture island={island} mode={mode} />
            </div>
          </div>
        </>
      )}
    </Flood>
  );
}

/**
 * The clock and the camera pill above a phone's live screen, so one surface runs edge to edge: the picture's
 * screens are off, so the pill is drawn where the 390 wide screen puts it. `PhoneScene` and the frames of
 * pages 36 and 41 draw it the same way.
 */
function PhoneFurniture({ island, mode }: { island: Box; mode: Mode }) {
  return (
    <>
      <span
        {...scope(mode)}
        className="absolute flex items-center justify-center font-body text-label-md text-text-primary"
        data-clock=""
        style={{ left: 0, top: island.y, width: island.x, height: island.h }}
      >
        {CLOCK}
      </span>
      <Flood
        paint={INK}
        className="absolute rounded-round"
        data-island=""
        style={{ left: island.x, top: island.y, width: island.w, height: island.h }}
      />
    </>
  );
}

/** The board on a phone (B): the picture whole, the live phone board screen on its display. */
function PhonePiece({
  piece,
  content: c,
  size,
}: {
  piece: PieceRecord;
  content: Extract<PieceContent, { kind: "phone" }>;
  size: Size;
}) {
  return (
    <PhoneScene
      piece={piece}
      image={c.image}
      size={size}
      crop="whole"
      mode="dark"
      screen={(view) => (
        <LiveFrame
          outer={{ w: c.screenWidth, h: view.design.h }}
          design={c.screenWidth}
          mode="dark"
        >
          <PhoneBoardScreen status={c.status} height={view.design.h} />
        </LiveFrame>
      )}
    />
  );
}

/**
 * The app icon on a phone's home screen (C), at a real phone's scale (design rows 3.1 and 4.4): the
 * upper part of the phone picture, and on its display a grid of 60 pt icons with ORIVILO's among
 * them. The icon is 15% of the screen's width, as on a phone, and the crop carries its legibility.
 */
function HomeScreenPiece({
  piece,
  content: c,
  size,
}: {
  piece: PieceRecord;
  content: Extract<PieceContent, { kind: "icon" }>;
  size: Size;
}) {
  return (
    <PhoneScene
      piece={piece}
      image={c.image}
      size={size}
      crop={{ inset: c.inset }}
      mode="light"
      screen={() => <HomeScreenFace content={c} />}
    />
  );
}

/** The home screen itself, in design px of the 390 wide screen: a grid of placeholder icons and ORIVILO's own with its name. */
function HomeScreenFace({ content: c }: { content: Extract<PieceContent, { kind: "icon" }> }) {
  const { grid, app } = c;
  const slots = Array.from({ length: grid.cols * grid.rows }, (_, i) => ({
    col: i % grid.cols,
    row: Math.floor(i / grid.cols),
  }));
  return (
    <Flood paint={PAPER} className="absolute inset-0" data-home-screen="">
      <div {...scope("light")} className="absolute inset-0 font-body text-text-primary">
        {slots.map(({ col, row }) => {
          const x = grid.start + col * grid.pitch[0];
          const y = grid.top + row * grid.pitch[1];
          if (col !== app.col || row !== app.row) {
            return (
              <div
                key={`${col}-${row}`}
                className="absolute overflow-hidden rounded-container"
                style={{ left: x, top: y, width: grid.icon, height: grid.icon }}
              >
                <Skeleton shape="block" className="size-full" />
              </div>
            );
          }
          return (
            <div key="app">
              <Flood
                paint={INK}
                className="absolute flex items-center justify-center rounded-container"
                style={{ left: x, top: y, width: grid.icon, height: grid.icon }}
                data-app-icon=""
              >
                <div {...scope("dark")}>
                  <Logo kind="mark" height={grid.icon * app.mark} decorative />
                </div>
              </Flood>
              <span
                className="absolute whitespace-nowrap text-center text-label-sm"
                style={{
                  left: x + (grid.icon - grid.pitch[0]) / 2,
                  top: y + grid.icon + grid.gap,
                  width: grid.pitch[0],
                }}
              >
                {BRAND_NAME}
              </span>
            </div>
          );
        })}
      </div>
    </Flood>
  );
}

/** The link share card (E), the card alone: the image at 1.91 : 1 over the share tagline and the address. */
function ShareCard({
  content: c,
  width,
}: {
  content: Extract<PieceContent, { kind: "share" }>;
  width: number;
}) {
  const m = useMessages();
  const k = width / c.image.w;
  return (
    <div
      {...scope("light")}
      className="overflow-hidden rounded-container border border-surface-hover bg-surface-card font-body text-text-primary"
      style={{ width }}
    >
      <Flood
        paint={INK}
        className="relative overflow-hidden"
        style={{ width, height: c.image.h * k }}
        data-share-image=""
      >
        <div
          className="relative"
          style={{
            width: c.image.w,
            height: c.image.h,
            transform: `scale(${k})`,
            transformOrigin: "0 0",
          }}
        >
          <GiantMark
            size={c.mark.size}
            ring={VIOLET}
            dot={VIOLET_ON_INK}
            style={{ left: c.mark.at[0], top: c.mark.at[1] }}
          />
          <div
            {...scope("dark")}
            className="absolute"
            style={{ left: c.logo.inset, bottom: c.logo.inset }}
          >
            <Logo kind="horizontal" height={c.logo.height} decorative />
          </div>
        </div>
      </Flood>
      <div className="flex flex-col gap-0.5 px-3 py-2.5">
        <span className="text-label-md">{m.orvCanvas.use.shareTagline}</span>
        <span className="text-body-xs text-text-secondary">{ADDRESS}</span>
      </div>
    </div>
  );
}

/** The link share card (E) centred in its tile. */
function SharePiece({
  piece,
  content: c,
  size,
}: {
  piece: PieceRecord;
  content: Extract<PieceContent, { kind: "share" }>;
  size: Size;
}) {
  const card = Math.min(c.card.max, size.w - 2 * c.card.margin);
  return (
    <Flood paint={piece.flood} className={TILE} style={{ width: size.w, height: size.h }}>
      <div className="flex h-full items-center justify-center">
        <ShareCard content={c} width={card} />
      </div>
    </Flood>
  );
}

/** One piece drawn at a tile size. */
function PieceArt({ piece, size }: { piece: PieceRecord; size: Size }) {
  const c = piece.content;
  const tile = "relative overflow-hidden rounded-media";
  const box = { width: size.w, height: size.h };
  switch (c.kind) {
    case "photo":
      return (
        <Photo
          id={c.image}
          size={size}
          flood={piece.flood}
          focus={c.focus}
          className="rounded-media"
        />
      );
    case "scene":
      return <Scene piece={piece} content={c} size={size} />;
    case "lines":
      return (
        <Flood paint={piece.flood} className={tile} style={box}>
          <div className="absolute flex flex-col gap-5" style={{ left: 40, right: 40, bottom: 40 }}>
            {c.lines.map((line, i) => (
              <ArtLine key={i} line={line} />
            ))}
          </div>
        </Flood>
      );
    case "type":
      return (
        <Flood paint={piece.flood} className={tile} style={box}>
          <div
            className="flex h-full flex-col justify-between gap-5"
            style={{ padding: "40px 30px 32px" }}
          >
            {c.lines.map((line, i) => (
              <ArtLine key={i} line={line} />
            ))}
          </div>
        </Flood>
      );
    case "window": {
      // The browser is laid from `inset` of the tile width, `span` times as wide as the tile, so it
      // bleeds off the end and the bottom; the tile clips it.
      const inset = size.w * c.inset;
      const width = size.w * c.span;
      const scale = width / c.design.w;
      return (
        <Flood paint={piece.flood} className={tile} style={box}>
          <div
            className="absolute overflow-hidden rounded-container"
            style={{ left: inset, top: inset }}
          >
            <LiveFrame outer={{ w: width, h: c.design.h * scale }} design={c.design.w} mode="dark">
              <BrowserWindow design={c.design} />
            </LiveFrame>
          </div>
        </Flood>
      );
    }
    case "phone":
      return <PhonePiece piece={piece} content={c} size={size} />;
    case "icon":
      return <HomeScreenPiece piece={piece} content={c} size={size} />;
    case "share":
      return <SharePiece piece={piece} content={c} size={size} />;
  }
}

/** A board at 1280 x 800: its pieces at their boxes. */
function BoardArt({ board }: { board: BoardId }) {
  return (
    <div
      className="relative"
      data-board-art=""
      style={{ width: BOARD_DESIGN.w, height: BOARD_DESIGN.h }}
    >
      {BOARDS[board].pieces.map((id) => {
        const piece = pieceOf(id);
        return (
          <div
            key={id}
            className="absolute"
            data-piece={id}
            style={{ left: piece.box.x, top: piece.box.y }}
          >
            <PieceArt piece={piece} size={{ w: piece.box.w, h: piece.box.h }} />
          </div>
        );
      })}
    </div>
  );
}

// ---- the brandbook: pages at 1280 x 800 (ORV-323)

const PAGE = BOOK_FRAME.size;
/** A fraction of the page's width or height, in design px: the design's boxes are fractions (ORV-323 design, notation). */
const fx = (f: number) => f * PAGE.w;
const fy = (f: number) => f * PAGE.h;

/**
 * The furniture of a v1.6 page (design 2.1): the mark and "Brand guidelines" at the start of the top
 * row and the part's name at its end, the draft label and the page number in the bottom row. Each
 * corner has the ink the record gives it, for the ground under it. Page 1 has no top row; an opener's
 * number follows its label.
 */
function FurnitureV16({ page }: { page: BookPageRecord }) {
  const m = useMessages();
  const furniture = page.furniture;
  const { v16 } = BOOK_FRAME;
  const { header, footer } = furniture;
  const part = (paint: Paint, children: ReactNode) => (
    <div {...scope(paint.mode)} className="contents">
      <div
        className="flex items-center whitespace-nowrap font-body text-body-xs"
        style={{ color: tokenVar(paint.token), gap: v16.gap }}
      >
        {children}
      </div>
    </div>
  );
  return (
    <>
      {header ? (
        <div
          className="absolute flex items-center justify-between"
          data-furniture="top"
          style={{ left: v16.side, width: PAGE.w - 2 * v16.side, top: v16.padTop }}
        >
          {part(
            header.start,
            <>
              <span {...scope(header.mark.mode)} className="contents">
                <Logo kind="mark" height={v16.mark} tone={header.mark.tone} decorative />
              </span>
              <span>{m.orvCanvas.wall.guidelines}</span>
            </>,
          )}
          {part(header.end, <span>{page.section ? copyOf(m, page.section) : null}</span>)}
        </div>
      ) : null}
      <div
        className={cx("absolute flex items-center", furniture.opener ? "" : "justify-between")}
        data-furniture="bottom"
        style={{
          left: v16.side,
          width: PAGE.w - 2 * v16.side,
          bottom: v16.padBottom,
          ...(furniture.opener ? { gap: fx(0.024) } : {}),
        }}
      >
        {part(footer.start, <span>{m.orvCanvas.wall.footer}</span>)}
        {part(footer.end, <span>{pageLabel(page.n)}</span>)}
      </div>
    </>
  );
}

// ---- the shared parts of the v1.6 pages (design 2.6): page-local, drawn from tokens and the type scale

/** The floods of a page of panels, each a box in fractions of the page. */
function Panels({ panels }: { panels: readonly Panel[] }) {
  return (
    <>
      {panels.map((p, i) => (
        <Flood
          key={i}
          paint={p.flood}
          className="absolute"
          data-panel=""
          style={{ left: fx(p.box.x), top: fy(p.box.y), width: fx(p.box.w), height: fy(p.box.h) }}
        />
      ))}
    </>
  );
}

/** The glows of a ground: each a radial gradient of a token mixed at an alpha, over the flood (design 2.4). */
function Glows({ layers }: { layers: readonly GlowLayer[] }) {
  return (
    <>
      {layers.map((layer, i) => (
        <div
          key={i}
          {...scope(layer.paint.mode)}
          aria-hidden="true"
          data-glow=""
          className="absolute inset-0"
          style={{
            background: `radial-gradient(ellipse ${layer.size[0]}% ${layer.size[1]}% at ${layer.at[0]}% ${layer.at[1]}%, ${layer.stops
              .map(
                ([alpha, at]) =>
                  `color-mix(in srgb, ${tokenVar(layer.paint.token)} ${alpha * 100}%, transparent) ${at}%`,
              )
              .join(", ")})`,
          }}
        />
      ))}
    </>
  );
}

/**
 * The glass renders of a page (design 2.5): an `img` per placement, `contain` inside its box, the
 * blurred copy through `elevation.glass.blur`, a `glass-close` under the page's mask. A render that is
 * missing draws nothing, so the ground and the text stay. Pages 04 and 09 add their bottom fade.
 */
function Glass({ placements }: { placements: readonly GlassPlacement[] }) {
  const m = useMessages();
  const { missing, fail, stage } = useContext(PageContext);
  const fade = placements.some((g) => g.bottomFade);
  return (
    <>
      {placements.map((g, i) => {
        if (missing.has(g.id)) return null;
        const record = imageOf(g.id);
        const mask =
          g.fade === true ? "linear-gradient(90deg, transparent 1%, black 30%)" : undefined;
        return (
          <img
            key={i}
            src={record.file}
            width={record.width}
            height={record.height}
            alt={copyOf(m, `image.alt.${g.id}` as CopyKey)}
            data-glass={g.id}
            decoding="async"
            {...(stage ? { loading: "lazy" as const } : {})}
            className="absolute max-w-none object-contain"
            style={{
              left: fx(g.box.x),
              top: fy(g.box.y),
              width: fx(g.box.w),
              height: fy(g.box.h),
              ...(g.opacity === undefined ? {} : { opacity: g.opacity }),
              ...(g.blur ? { filter: "blur(var(--ds-elevation-glass-blur))" } : {}),
              ...(mask ? { maskImage: mask, WebkitMaskImage: mask } : {}),
              ...(g.turn === undefined ? {} : { transform: `rotate(${g.turn}deg)` }),
            }}
            onError={() => fail(g.id)}
          />
        );
      })}
      {fade ? (
        <div
          {...scope(BOARD_DARK.mode)}
          aria-hidden="true"
          className="absolute"
          style={{
            left: 0,
            top: fy(0.584),
            width: PAGE.w,
            height: fy(0.416),
            background: `linear-gradient(to bottom, transparent, ${tokenVar(BOARD_DARK.token)} 72%)`,
          }}
        />
      ) : null}
    </>
  );
}

/** A label in a one pixel outline of its ink (design 2.6): a line box of `body-xs`, so Thai marks clear the outline. */
function Chip({ label, ink }: { label: string; ink: Paint }) {
  return (
    <span {...scope(ink.mode)} className="contents" style={{ font: "inherit" }}>
      <span
        data-chip=""
        className="inline-block whitespace-nowrap rounded-check border px-2 align-baseline font-body text-body-xs"
        style={{ color: tokenVar(ink.token), borderColor: tokenVar(ink.token) }}
      >
        {label}
      </span>
    </span>
  );
}

/** Notes in a row, each under a top hairline in its own column: a title over its text (design 2.6). */
function NotesRow({
  notes,
  xs,
  y,
  w,
  rule,
}: {
  notes: readonly Note[];
  xs: readonly number[];
  y: number;
  w: number;
  rule: Paint;
}) {
  return (
    <>
      {notes.map((note, i) => (
        <div
          key={i}
          {...scope(rule.mode)}
          data-note=""
          className="absolute border-t pt-4"
          style={{
            left: fx(at(xs, i)),
            top: fy(y),
            width: fx(w),
            borderColor: tokenVar(rule.token),
          }}
        >
          <ArtLine line={note.title} />
          <ArtLine line={note.text} />
        </div>
      ))}
    </>
  );
}

/** Rows of a label and a value, each row under a top hairline, the table closed by one more (design 2.6). */
function SpecTable({
  rows,
  x,
  y,
  w,
  labelW,
  rule,
}: {
  rows: readonly SpecRow[];
  x: number;
  y: number;
  w: number;
  labelW: number;
  rule: Paint;
}) {
  return (
    <div
      {...scope(rule.mode)}
      data-spec-table=""
      className="absolute border-b"
      style={{ left: fx(x), top: fy(y), width: fx(w), borderColor: tokenVar(rule.token) }}
    >
      {rows.map((row, i) => (
        <div
          key={i}
          {...scope(rule.mode)}
          className="flex items-center border-t"
          style={{ height: fy(row.h ?? 0.052), borderColor: tokenVar(rule.token) }}
        >
          <div className="shrink-0" style={{ width: fx(labelW) }}>
            <ArtLine line={row.label} />
          </div>
          <ArtLine line={row.value} />
        </div>
      ))}
    </div>
  );
}

/** True when the reader asks for less transparency: the one glass card draws solid (design 1.4). */
function useReducedTransparency(): boolean {
  const [reduced, setReduced] = useState(
    () => window.matchMedia("(prefers-reduced-transparency: reduce)").matches,
  );
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-transparency: reduce)");
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

// ---- the v1.6 pages 01 to 13 (design section 4; pages 14 to 25 follow after Messages_)

/** The page's content, narrowed to its layout; a record whose content does not match its layout is a data error. */
function contentOf<K extends BookContent["kind"]>(
  page: BookPageRecord,
  kind: K,
): Extract<BookContent, { kind: K }> {
  const content = page.content;
  if (content?.kind !== kind)
    throw new RangeError(`orivilo-canvas: page ${page.n} holds no ${kind}`);
  return content as Extract<BookContent, { kind: K }>;
}

/** An art line of a layout whose words and ink the record leaves to the part, such as an opener's numeral. */
const lineOf = (
  text: ArtText["text"],
  size: ArtText["size"],
  ink: Paint,
  rest: Partial<Pick<ArtText, "leading" | "family" | "maxWidth">> = {},
): ArtText => ({ text, size, ink, ...rest });

function Cover({ page }: { page: BookPageRecord }) {
  const { title } = contentOf(page, "cover");
  return (
    <>
      <div {...scope("dark")} className="absolute" style={{ left: fx(0.04), top: fy(0.064) }}>
        <Logo kind="horizontal" height={58} decorative />
      </div>
      <div className="absolute" style={{ left: fx(0.04), bottom: fy(1 - 0.872) }}>
        <ArtLine line={title} />
      </div>
    </>
  );
}

/** Contents: four part columns, each its first page, its name, the names of its pages and its numeral, all from `BOOK`. */
function Contents({ page }: { page: BookPageRecord }) {
  const { columns } = contentOf(page, "contents");
  const xs = [0.04, 0.276, 0.526, 0.776];
  return (
    <>
      {columns.map((col, i) => {
        const part = partOf(col.part);
        const x = fx(at(xs, i));
        return (
          <div key={col.part} data-contents-column={col.part}>
            <div className="absolute" style={{ left: x, top: fy(0.15) }}>
              <ArtLine
                line={lineOf(
                  { copy: "wall.page", params: { page: pageLabel(firstPageOf(col.part)) } },
                  { style: "code-md" },
                  col.text,
                )}
              />
            </div>
            <div className="absolute" style={{ left: x, top: fy(0.181) }}>
              <ArtLine line={lineOf({ copy: part.name }, { style: "display-md" }, col.text)} />
            </div>
            <div
              className="absolute flex flex-col"
              style={{ left: x, top: fy(0.2475), width: fx(0.2), gap: 1.6 }}
            >
              {namesOfPart(col.part).map((p) => (
                <ArtLine
                  key={p.n}
                  line={lineOf({ copy: p.title }, { style: "body-xs" }, col.text)}
                />
              ))}
            </div>
            <div
              className="absolute"
              style={{ left: fx(i === 0 ? 0.036 : at(xs, i) - 0.018), bottom: fy(1 - 0.925) }}
            >
              <ArtLine
                line={lineOf({ data: part.numeral ?? "" }, { k: 3.2 }, col.numeral, {
                  leading: "numeral",
                })}
              />
            </div>
          </div>
        );
      })}
    </>
  );
}

/** An opener of a v1.6 part (03): the numeral and the name of the part and its pages in two columns, over glass. */
function Section({ page }: { page: BookPageRecord }) {
  const part = partOf(page.part);
  const names = namesOfPart(page.part);
  const first = Math.ceil(names.length / 2);
  const columns = [names.slice(0, first), names.slice(first)];
  return (
    <>
      <div className="absolute" style={{ left: fx(0.034), top: fy(0.128) }}>
        <ArtLine
          line={lineOf({ data: part.numeral ?? "" }, { k: 3.43 }, VIOLET_ON_INK, {
            leading: "numeral",
          })}
        />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.366) }}>
        <ArtLine line={lineOf({ copy: part.name }, { k: 0.91 }, TEXT_ON_DARK)} />
      </div>
      <div
        className="absolute flex items-start"
        data-section-list=""
        style={{ left: fx(0.04), bottom: BOOK_FRAME.v16.bottom }}
      >
        {columns.map((rows, c) => (
          <div
            key={c}
            className="flex shrink-0 flex-col"
            style={{ width: c === 0 ? fx(0.165) : undefined, gap: 1.7 }}
          >
            {rows.map((p) => (
              <div key={p.n} className="flex items-baseline gap-3 whitespace-nowrap">
                <ArtLine
                  line={lineOf({ data: pageLabel(p.n) }, { style: "code-md" }, TEXT_ON_DARK_2)}
                />
                <ArtLine line={lineOf({ copy: p.title }, { style: "body-sm" }, TEXT_ON_DARK)} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

function Essence({ page }: { page: BookPageRecord }) {
  const { eyebrow, heading, sample, notes } = contentOf(page, "essence");
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={eyebrow} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.175) }}>
        <ArtLine line={heading} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.478) }}>
        <ArtLine line={sample} />
      </div>
      <NotesRow notes={notes} xs={[0.04, 0.357, 0.673]} y={0.75} w={0.26} rule={RULE_ON_INK} />
    </>
  );
}

/** The name: three tall panels, a label, a line and a note over a giant syllable (design D-05). */
function NamePanels({ page }: { page: BookPageRecord }) {
  const { panels } = contentOf(page, "panels");
  return (
    <>
      {panels.map((panel, i) => (
        <Flood
          key={i}
          paint={panel.flood}
          className="absolute overflow-hidden"
          data-panel={i}
          style={{
            left: fx(panel.box.x),
            top: 0,
            width: fx(panel.box.w),
            height: PAGE.h,
          }}
        >
          <div
            className="absolute flex flex-col"
            style={{
              left: fx(panel.textX - panel.box.x),
              top: fy(0.152),
              width: fx(0.22),
              gap: 3.2,
            }}
          >
            <ArtLine line={panel.label} />
            <ArtLine line={panel.line} />
            <div className="flex flex-col" style={{ marginTop: 12.8 }}>
              {panel.notes.map((n, k) => (
                <ArtLine key={k} line={n} />
              ))}
            </div>
          </div>
          <div className="absolute" style={{ left: fx(0.034), bottom: fy(1 - 0.901) }}>
            <ArtLine line={panel.letters} />
          </div>
        </Flood>
      ))}
    </>
  );
}

/** The hue ring of page 06 (design 5): families by hue, the crowded violet band, product dots on their family's place. */
function HueRing() {
  const m = useMessages();
  const ring = HUE_RING;
  const [cx, cy] = ring.centre;
  const rad = (angle: number) => (angle * Math.PI) / 180;
  const at2 = (angle: number, r: number) =>
    [cx + r * Math.sin(rad(angle)), cy - r * Math.cos(rad(angle))] as const;
  const hue = brandHue();
  const [ox, oy] = at2(hue, ring.orivilo.outside);
  const dotAt = (dot: RingDot): readonly [number, number] =>
    dot.kind === "ink" ? dot.at : at2(dot.angle, ring.radius);
  const dotR = (dot: RingDot) => (dot.kind === "ink" ? ring.dot.ink : ring.dot.family);
  const dotFill = (dot: RingDot): string =>
    dot.kind === "family" ? hexOfHsl(dot.angle, ring.chart.s, ring.chart.l) : "";
  const mono = "var(--ds-font-mono)";
  const bandFrom = at2(ring.band.from, ring.radius);
  const bandTo = at2(ring.band.to, ring.radius);
  const canva = ring.dots.find((d) => d.id === "canva");
  const canvaViolet = ring.dots.find((d) => d.id === "canva-violet");
  return (
    <svg
      viewBox={`${ring.view.x} ${ring.view.y} ${ring.view.w} ${ring.view.h}`}
      className="absolute"
      data-hue-ring=""
      aria-hidden="true"
      focusable="false"
      style={{
        left: fx(0.43),
        top: fy(0.112),
        width: fx(0.56),
        height: fy(0.765),
        overflow: "visible",
      }}
    >
      <g {...scope("dark")}>
        <circle
          cx={cx}
          cy={cy}
          r={ring.radius}
          fill="none"
          strokeWidth={2}
          style={{ stroke: tokenVar("surface.hover") }}
        />
        <path
          d={`M ${bandFrom[0]} ${bandFrom[1]} A ${ring.radius} ${ring.radius} 0 0 0 ${bandTo[0]} ${bandTo[1]}`}
          fill="none"
          strokeWidth={ring.band.width}
          strokeOpacity={0.35}
          data-band=""
          style={{ stroke: tokenVar("brand.signature") }}
        />
        {ring.families.map((f) => {
          const [x1, y1] = at2(f.angle, 180);
          const [x2, y2] = at2(f.angle, 192);
          const [tx, ty] = at2(f.angle, f.nameR);
          return (
            <g key={f.id} data-family={f.id}>
              <g {...scope("light")}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  strokeWidth={1.6}
                  style={{ stroke: tokenVar("text.secondary") }}
                />
              </g>
              <text
                x={tx}
                y={ty}
                textAnchor={f.nameAnchor}
                dominantBaseline="middle"
                style={{ fill: tokenVar("text.secondary"), fontFamily: mono, fontSize: 10.5 }}
              >
                {copyOf(m, `book.market.family.${f.id}` as CopyKey)}
              </text>
            </g>
          );
        })}
        <text
          x={138}
          y={264}
          textAnchor="start"
          style={{ fill: tokenVar("brand.signature"), fontFamily: mono, fontSize: 11 }}
        >
          {m.orvCanvas.book.market.violetCrowded}
        </text>
        <text
          x={324}
          y={232}
          textAnchor="middle"
          style={{ fill: tokenVar("brand.signature"), fontFamily: mono, fontSize: 11 }}
        >
          {m.orvCanvas.book.market.inkCrowded}
        </text>
        {canva && canvaViolet ? (
          <line
            x1={dotAt(canvaViolet)[0]}
            y1={dotAt(canvaViolet)[1]}
            x2={dotAt(canva)[0]}
            y2={dotAt(canva)[1]}
            strokeWidth={1.2}
            strokeDasharray="4 4"
            style={{ stroke: tokenVar("text.secondary") }}
            data-link=""
          />
        ) : null}
        {ring.dots.map((dot) => {
          const [x, y] = dotAt(dot);
          const r = dotR(dot);
          return (
            <g key={dot.id} data-ring-dot={dot.id} data-kind={dot.kind}>
              {dot.kind === "ink" ? (
                <circle
                  cx={x}
                  cy={y}
                  r={r}
                  strokeWidth={1.5}
                  style={{ fill: tokenVar("surface.board"), stroke: tokenVar("text.primary") }}
                />
              ) : dot.kind === "violet" ? (
                <circle cx={x} cy={y} r={r} style={{ fill: tokenVar("brand.signature") }} />
              ) : (
                <circle cx={x} cy={y} r={r} style={{ fill: dotFill(dot) }} />
              )}
            </g>
          );
        })}
        {ring.dots
          .filter((dot) => dot.id !== "canva-violet")
          .map((dot) => {
            const [x, y] = dotAt(dot);
            const r = dotR(dot);
            // The name sits 24 units outside the dot: below an ink dot, along the radius for the rest.
            const dx = dot.kind === "ink" ? 0 : Math.sin(rad(dot.angle));
            const dy = dot.kind === "ink" ? 1 : -Math.cos(rad(dot.angle));
            const lx = x + dx * (r + 24);
            const ly = y + dy * (r + 24);
            return (
              <text
                key={dot.id}
                x={lx}
                y={ly}
                textAnchor={dx > 0.35 ? "start" : dx < -0.35 ? "end" : "middle"}
                dominantBaseline={dy > 0.3 ? "hanging" : dy < -0.3 ? "auto" : "middle"}
                className="font-body"
                data-ring-name={dot.id}
                style={{ fill: tokenVar("text.primary"), fontSize: 14, fontWeight: 600 }}
              >
                {dot.name}
              </text>
            );
          })}
        <circle
          cx={ox}
          cy={oy}
          r={ring.dot.orivilo}
          strokeWidth={3}
          data-ring-dot="orivilo"
          data-hue={hue}
          style={{ fill: tokenVar("brand.signature"), stroke: tokenVar("text.primary") }}
        />
        <text
          x={ox - ring.dot.orivilo - 8}
          y={oy}
          textAnchor="end"
          dominantBaseline="middle"
          data-ring-name="orivilo"
        >
          <tspan
            className="font-body"
            style={{ fill: tokenVar("text.primary"), fontSize: 14, fontWeight: 600 }}
          >
            {ring.orivilo.name}
          </tspan>
          <tspan
            dx={6}
            style={{ fill: tokenVar("text.secondary"), fontFamily: mono, fontSize: 11 }}
          >
            {`${hue}°`}
          </tspan>
        </text>
      </g>
    </svg>
  );
}

function Market({ page }: { page: BookPageRecord }) {
  const { eyebrow, title, families, products, rule, open } = contentOf(page, "market");
  const m = useMessages();
  const lead = <Chip label={copyOf(m, open.chip)} ink={open.ink} />;
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={eyebrow} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.175), width: fx(0.37) }}>
        <ArtLine line={title} />
      </div>
      <SpecTable rows={families} x={0.04} y={0.3} w={0.37} labelW={0.111} rule={rule} />
      <SpecTable rows={products} x={0.04} y={0.48} w={0.37} labelW={0.111} rule={rule} />
      <div
        className="absolute"
        style={{ left: fx(0.04), bottom: BOOK_FRAME.v16.bottom, width: fx(0.37) }}
      >
        <ArtLine line={open.text} lead={lead} />
      </div>
      <HueRing />
    </>
  );
}

function Positioning({ page }: { page: BookPageRecord }) {
  const { eyebrow, statement, list, card } = contentOf(page, "positioning");
  const reduced = useReducedTransparency();
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={eyebrow} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.175), width: fx(0.6) }}>
        <ArtLine line={statement} />
      </div>
      <div
        className="absolute flex flex-col justify-between"
        data-position-list=""
        style={{
          left: fx(0.04),
          top: fy(0.633),
          width: fx(0.36),
          height: fy(0.25),
        }}
      >
        {list.map((n, i) => (
          <div
            key={i}
            {...scope(RULE_ON_INK.mode)}
            className="border-t pt-3"
            style={{ borderColor: tokenVar(RULE_ON_INK.token) }}
          >
            <ArtLine line={n.title} />
            <ArtLine line={n.text} />
          </div>
        ))}
      </div>
      <div
        {...scope(card.flood.mode)}
        data-glass-card={reduced ? "solid" : "glass"}
        className="absolute rounded-container border"
        style={{
          left: fx(0.47),
          top: fy(0.496),
          width: fx(0.25),
          padding: 24,
          borderColor: tokenVar(GLASS_RIM.token),
          background: reduced
            ? tokenVar(card.flood.token)
            : `color-mix(in srgb, ${tokenVar(card.flood.token)} calc(var(--ds-elevation-glass-opacity) * 100%), transparent)`,
          ...(reduced ? {} : { backdropFilter: "blur(var(--ds-elevation-glass-blur))" }),
        }}
      >
        <div className="flex flex-col gap-2">
          <ArtLine line={card.label} />
          <ArtLine line={card.claim} />
        </div>
      </div>
    </>
  );
}

function Audience({ page }: { page: BookPageRecord }) {
  const m = useMessages();
  const { title, draft, quote, insight, steps } = contentOf(page, "audience");
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={title} />
      </div>
      <div
        className="absolute flex flex-col gap-2"
        style={{ left: fx(0.37), top: fy(0.138), width: fx(0.55) }}
      >
        <ArtLine line={quote} lead={<Chip label={copyOf(m, draft.label)} ink={draft.ink} />} />
        <ArtLine line={insight} />
      </div>
      {steps.map((step, i) => (
        <Flood
          key={i}
          paint={step.flood}
          className="absolute flex flex-col"
          data-step={i}
          style={{
            left: fx(step.box.x),
            top: fy(step.box.y),
            width: fx(step.box.w),
            height: fy(step.box.h),
            padding: `25.6px ${fx(0.022)}px`,
          }}
        >
          <div style={{ minHeight: 22, marginBottom: 12 }}>
            {step.chip ? <Chip label={copyOf(m, step.chip.label)} ink={step.chip.ink} /> : null}
          </div>
          <ArtLine line={step.name} />
          <div className="flex flex-col gap-3" style={{ marginTop: 12 }}>
            <ArtLine line={step.need} />
            <div
              {...scope(step.rule.mode)}
              className="border-t"
              style={{ borderColor: tokenVar(step.rule.token) }}
            />
            <ArtLine line={step.get} />
          </div>
        </Flood>
      ))}
    </>
  );
}

function Vision({ page }: { page: BookPageRecord }) {
  const { vision, mission } = contentOf(page, "vision");
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.15) }}>
        <ArtLine line={vision.label} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.194), width: fx(0.56) }}>
        <ArtLine line={vision.text} />
      </div>
      <div className="absolute" style={{ left: fx(0.6), top: fy(0.582) }}>
        <ArtLine line={mission.label} />
      </div>
      <div className="absolute" style={{ left: fx(0.6), top: fy(0.626), width: fx(0.36) }}>
        <ArtLine line={mission.text} />
      </div>
    </>
  );
}

function Quadrants({ page }: { page: BookPageRecord }) {
  const m = useMessages();
  const { draft, quarters } = contentOf(page, "quadrants");
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.106) }}>
        <Chip label={copyOf(m, draft.label)} ink={draft.ink} />
      </div>
      {quarters.map((q, i) => {
        const upper = q.box.y === 0;
        return (
          <div key={i} data-quarter={i}>
            <div
              className="absolute"
              style={{
                left: fx(q.box.x + 0.04),
                top: fy(upper ? 0.152 : 0.564),
                width: fx(0.27),
              }}
            >
              <ArtLine line={q.title} />
              <div style={{ marginTop: 8 }}>
                <ArtLine line={q.text} />
              </div>
            </div>
            <div
              className="absolute"
              style={{
                right: fx(1 - (q.box.x + q.box.w)) + fx(0.03),
                top: fy(q.box.y + q.box.h * (upper ? 0.56 : 0.5)),
                transform: "translateY(-50%)",
              }}
            >
              <ArtLine line={q.numeral} />
            </div>
          </div>
        );
      })}
    </>
  );
}

function Personality({ page }: { page: BookPageRecord }) {
  const m = useMessages();
  const { eyebrow, note, line, traits } = contentOf(page, "personality");
  const bars = personalityBars();
  const tops = [0.392, 0.492, 0.592, 0.692, 0.792];
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={eyebrow} />
      </div>
      <div className="absolute" style={{ right: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={note} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.175) }}>
        <ArtLine line={line} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.258) }}>
        <ArtLine line={traits} />
      </div>
      {bars.map((bar, i) => {
        const flood = bar.peak ? VIOLET : INK;
        return (
          <Flood
            key={bar.id}
            paint={flood}
            className="absolute flex items-center justify-between rounded-r-round"
            data-bar={bar.id}
            data-value={bar.value}
            style={{
              left: 0,
              top: fy(at(tops, i)),
              height: fy(0.091),
              width: fx(bar.value / 100),
              paddingInline: `${fx(0.04)}px ${fx(0.022)}px`,
            }}
          >
            <ArtLine
              line={lineOf(
                { data: m.direction.axes[bar.id] },
                { style: "display-md" },
                TEXT_ON_DARK,
              )}
            />
            <ArtLine
              line={lineOf({ data: String(bar.value) }, { style: "code-md" }, TEXT_ON_DARK)}
            />
          </Flood>
        );
      })}
    </>
  );
}

/** Page 12: four sample nodes on a live present board, one start edge for the words over it (`book-live-1`). */
const VOICE_ZOOM = 1.2;
const VOICE_NODE_WIDTH = 300;

function voiceGraph(m: Messages, content: Extract<BookContent, { kind: "voice" }>): Graph {
  const words = m.oriviloLanding.board;
  // One port for each wire that leaves or enters a node, so the three wires run apart (design row 12).
  const outs = (id: string) =>
    content.edges.flatMap(([from, to]) => (from === id ? [`out-${to}`] : []));
  const ins = (id: string) =>
    content.edges.flatMap(([from, to]) => (to === id ? [`in-${from}`] : []));
  const port = (id: string): PortSpec => ({ id, kind: "text", label: words.text });
  const nodes: BoardNode[] = content.samples.map((s) => ({
    id: s.id,
    type: "orivilo",
    position: { x: fx(s.at[0]) / VOICE_ZOOM, y: fy(s.at[1]) / VOICE_ZOOM },
    width: VOICE_NODE_WIDTH,
    data: {
      title: copyOf(m, s.title),
      kind: "knowledge",
      size: "custom",
      pad: "text",
      summary: s.sample,
      inputs: ins(s.id).map(port),
      outputs: outs(s.id).map(port),
    },
  }));
  const edges = content.edges.map(
    ([source, target]) =>
      ({
        id: `${source}-${target}`,
        type: "orivilo",
        source,
        sourceHandle: `out-${target}`,
        target,
        targetHandle: `in-${source}`,
        data: { meaning: "input", label: false },
      }) as const,
  );
  return { nodes, edges };
}

function Voice({ page }: { page: BookPageRecord }) {
  const m = useMessages();
  const content = contentOf(page, "voice");
  const design = { w: PAGE.w / VOICE_ZOOM, h: PAGE.h / VOICE_ZOOM };
  return (
    <>
      {/* The board's "View only" badge would sit on the page's header. The recipe is unlayered, so a
          utility class cannot hide it. */}
      <style>{"[data-voice-board] .ds-board__mode { display: none; }"}</style>
      <div className="absolute inset-0" data-voice-board="">
        <LiveFrame outer={{ w: PAGE.w, h: PAGE.h }} design={design.w} mode="dark">
          <div className="relative" style={{ width: design.w, height: design.h }}>
            <div className="absolute inset-0">
              <CanvasBoard
                label={m.oriviloLanding.board.label}
                graph={voiceGraph(m, content)}
                variant="present"
                fitView={false}
                chrome={false}
                minimap={false}
                renderBody={(node) => (
                  <p className="m-0 whitespace-pre-line font-body text-body-sm">
                    {node.data.summary}
                  </p>
                )}
              >
                <TrueHandles />
              </CanvasBoard>
            </div>
          </div>
        </LiveFrame>
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={content.title} />
      </div>
      <div
        className="absolute flex flex-col gap-4"
        style={{ left: fx(0.7), top: fy(0.246), width: fx(0.26) }}
      >
        {content.list.map((n, i) => (
          <div
            key={i}
            {...scope(RULE_ON_INK.mode)}
            className="border-t pt-3"
            style={{ borderColor: tokenVar(RULE_ON_INK.token) }}
          >
            <ArtLine line={n.title} />
            <ArtLine line={n.text} />
          </div>
        ))}
      </div>
    </>
  );
}

function Messages_({ page }: { page: BookPageRecord }) {
  const { tagline, disc, list } = contentOf(page, "messages");
  const d = fx(0.47);
  return (
    <>
      <Flood
        paint={disc.flood}
        className="absolute rounded-round"
        data-disc=""
        style={{ left: fx(-0.07), top: fy(0.584), width: d, height: d }}
      />
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.152), width: fx(0.343) }}>
        <ArtLine line={tagline} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.712) }}>
        <ArtLine line={disc.text} />
      </div>
      <div
        className="absolute flex flex-col"
        data-messages=""
        style={{ left: fx(0.56), top: fy(0.17), width: fx(0.4) }}
      >
        {list.map((message, i) => (
          <div
            key={i}
            {...scope(VIOLET_ON_INK.mode)}
            className="flex flex-col justify-start border-t"
            style={{
              height: fy(0.139),
              paddingTop: 12,
              gap: 4,
              borderColor: tokenVar(VIOLET_ON_INK.token),
            }}
          >
            <ArtLine line={message.number} />
            <ArtLine line={message.text} />
          </div>
        ))}
      </div>
    </>
  );
}

// ---- the v1.6 pages 14 to 25 (design section 4): the Logo part, drawn from the logo's geometry

/** The horizontal lockup's height for a width, from the geometry's own box. */
const lockupHeight = (width: number): number => (width * LOCKUP.h) / LOCKUP.w;

/** A plain hairline or bar: one flood, a box in page px. */
function Bar({
  paint,
  ...box
}: {
  paint: Paint;
  left: number;
  top: number;
  width: number;
  height: number;
}) {
  return <Flood paint={paint} className="absolute" aria-hidden="true" style={box} />;
}

/** The four figures of page 15's equation, each drawn from the geometry: the loop, its opening, the dot, the mark. */
function IdeaFigure({ figure, size }: { figure: MarkFigure; size: number }) {
  if (figure === "mark")
    return (
      <span {...scope("dark")} className="block">
        <Logo kind="mark" height={size} decorative />
      </span>
    );
  if (figure === "dot")
    return (
      <DrawnMark
        ring={null}
        dotRadius={MARK_FACTS.dotRadius}
        dotPaint={VIOLET_ON_INK}
        size={size}
      />
    );
  return (
    <DrawnMark
      ring={
        figure === "loop"
          ? [{ d: closedRingPath(), paint: TEXT_ON_DARK }]
          : [
              { d: closedRingPath(), paint: RULE_ON_INK },
              { d: arcPath(OPENING.from, OPENING.to), paint: VIOLET_ON_INK, cap: "butt" },
            ]
      }
      dotRadius={null}
      size={size}
    />
  );
}

/** The idea: a loop, less the opening, plus the dot, is the mark (design D-15). */
function Idea({ page }: { page: BookPageRecord }) {
  const { eyebrow, heading, text, figures, operators } = contentOf(page, "idea");
  const xs = [0.04, 0.287, 0.533, 0.78];
  const side = fx(0.18);
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={eyebrow} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.175) }}>
        <ArtLine line={heading} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.34) }}>
        <ArtLine line={text} />
      </div>
      {figures.map((f, i) => (
        <div
          key={f.figure}
          data-figure={f.figure}
          className="absolute"
          style={{ left: fx(at(xs, i)), top: fy(0.553), width: side }}
        >
          <IdeaFigure figure={f.figure} size={side} />
        </div>
      ))}
      {figures.map((f, i) => (
        <div
          key={f.figure}
          className="absolute text-center"
          style={{ left: fx(at(xs, i)), top: fy(0.857), width: side }}
        >
          <ArtLine line={f.caption} />
        </div>
      ))}
      {operators.map((op, i) => (
        <div
          key={i}
          className="absolute"
          data-operator=""
          style={{
            left: fx((at(xs, i) + 0.18 + at(xs, i + 1)) / 2),
            top: fy(0.661),
            transform: "translateX(-50%)",
          }}
        >
          <ArtLine line={op} />
        </div>
      ))}
    </>
  );
}

/** The primary logo: the horizontal lockup at the middle of the page, and two notes (design D-16). */
function Primary({ page }: { page: BookPageRecord }) {
  const { notes } = contentOf(page, "primary");
  return (
    <>
      <div {...scope("light")} className="absolute" style={{ left: fx(0.24), top: fy(0.406) }}>
        <Logo kind="horizontal" height={lockupHeight(fx(0.52))} decorative />
      </div>
      <NotesRow notes={notes} xs={[0.04, 0.515]} y={0.786} w={0.26} rule={RULE_ON_PAPER} />
    </>
  );
}

/** The four forms of the logo, each centred in its cell with its caption, and three notes (design D-17). */
function Versions({ page }: { page: BookPageRecord }) {
  const { captions, notes } = contentOf(page, "versions");
  const panels = page.panels ?? [];
  const forms = [
    {
      mode: "light",
      mark: <Logo kind="horizontal" height={lockupHeight(fx(0.34))} decorative />,
    },
    { mode: "dark", mark: <Logo kind="stacked" tone="one-colour" height={fy(0.132)} decorative /> },
    { mode: "dark", mark: <Logo kind="mark" height={fy(0.15)} decorative /> },
    { mode: "light", mark: <Logo kind="wordmark" height={fy(0.096)} decorative /> },
  ] as const;
  return (
    <>
      <Bar paint={RULE_ON_PAPER} left={0} top={fy(0.667)} width={fx(0.574)} height={1} />
      {forms.map((form, i) => {
        const box = at(panels, i).box;
        return (
          <div
            key={i}
            {...scope(form.mode)}
            data-version={at(captions, i).art}
            className="absolute flex items-center justify-center"
            style={{ left: fx(box.x), top: fy(box.y), width: fx(box.w), height: fy(box.h) }}
          >
            {form.mark}
          </div>
        );
      })}
      {captions.map((caption) => (
        <div
          key={caption.art}
          className="absolute"
          style={{ left: fx(caption.at[0]), top: fy(caption.at[1]) }}
        >
          <ArtLine line={caption.title} />
          <ArtLine line={caption.text} />
        </div>
      ))}
      <NotesRow
        notes={notes.list}
        xs={[0.04, 0.216, 0.392]}
        y={0.716}
        w={0.152}
        rule={RULE_CONTROL}
      />
    </>
  );
}

/** The lockup on violet, ink and paper, each centred in its third with a two line caption (design D-18). */
function GroundsPage({ page }: { page: BookPageRecord }) {
  const { thirds } = contentOf(page, "grounds");
  const third = PAGE.w / 3;
  const height = lockupHeight(fx(0.22));
  return (
    <>
      {thirds.map((g, i) => (
        <div key={i} data-ground={i}>
          <div
            {...scope(g.mode)}
            className="absolute flex justify-center"
            style={{ left: i * third, width: third, top: fy(0.46) - height / 2 }}
          >
            <Logo kind="horizontal" tone={g.tone} height={height} decorative />
          </div>
          <div className="absolute" style={{ left: i * third + fx(0.04), top: fy(0.838) }}>
            <ArtLine line={g.caption} />
          </div>
        </div>
      ))}
    </>
  );
}

/** The blueprint's view box: the page's crop, with the mark left of centre for the table (design D-19). */
const BLUEPRINT_VIEW = { x: -70, y: -52, w: 448, h: 280 };
/** A control square of the blueprint, in the logo's units. */
const CONTROL = 3;

/**
 * Construction: the mark drawn as a blueprint over the page, every number from the geometry, and the
 * table of its facts. The ring and the dot are outlined and hatched; guides run through their extremes.
 */
function Blueprint({ page }: { page: BookPageRecord }) {
  const { title, rows, note } = contentOf(page, "construction");
  const m = useMessages();
  const hatch = useId().replaceAll(":", "");
  const { ring, dot } = GEOMETRY.mark;
  const [cx, cy] = ring.centre;
  const outer = ring.radius + MARK_FACTS.stroke / 2;
  const inner = ring.radius - MARK_FACTS.stroke / 2;
  const view = BLUEPRINT_VIEW;
  const guideX = [cx - outer, cx + outer, dot.cx - dot.r, dot.cx + dot.r];
  const guideY = [cy - outer, cy + outer, dot.cy - dot.r, dot.cy + dot.r];
  const squares: readonly Pt[] = [
    [cx - outer, cy],
    [cx + outer, cy],
    [cx, cy + outer],
    [cx - inner, cy],
    [cx + inner, cy],
    [cx, cy + inner],
    ringPoint(OPENING.to, outer),
    ringPoint(OPENING.to, inner),
    [dot.cx, dot.cy - dot.r],
    [dot.cx, dot.cy + dot.r],
    [dot.cx - dot.r, dot.cy],
    [dot.cx + dot.r, dot.cy],
  ];
  const radii = [ringPoint(OPENING.to), ringPoint(OPENING.from), ringPoint(180)];
  const line: CSSProperties = { stroke: tokenVar("text.primary"), fill: "none" };
  const label: CSSProperties = {
    fill: tokenVar("text.primary"),
    fontFamily: "var(--ds-font-mono)",
    fontSize: 4.6,
  };
  return (
    <>
      <svg
        data-blueprint=""
        className="absolute left-0 top-0"
        width={PAGE.w}
        height={PAGE.h}
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <g {...scope("dark")}>
          <defs>
            <pattern
              id={hatch}
              width="3.4"
              height="3.4"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="3.4"
                style={{ stroke: tokenVar("text.primary"), strokeWidth: 0.3 }}
              />
            </pattern>
          </defs>
          {guideX.map((x) => (
            <line
              key={`x${x}`}
              x1={x}
              x2={x}
              y1={view.y}
              y2={view.y + view.h}
              style={{ stroke: tokenVar("brand.signature"), strokeWidth: 0.4 }}
            />
          ))}
          {guideY.map((y) => (
            <line
              key={`y${y}`}
              x1={view.x}
              x2={view.x + view.w}
              y1={y}
              y2={y}
              style={{ stroke: tokenVar("brand.signature"), strokeWidth: 0.4 }}
            />
          ))}
          <path
            d={ringBandPath()}
            fill={`url(#${hatch})`}
            style={{ ...line, fill: undefined, strokeWidth: 0.8 }}
          />
          <circle
            cx={dot.cx}
            cy={dot.cy}
            r={dot.r}
            fill={`url(#${hatch})`}
            style={{ ...line, fill: undefined, strokeWidth: 0.8 }}
          />
          <path d={ring.d} strokeDasharray="1.6 1.6" style={{ ...line, strokeWidth: 0.5 }} />
          {radii.map(([x, y], i) => (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={x}
              y2={y}
              strokeDasharray="1.6 1.6"
              style={{ ...line, strokeWidth: 0.5 }}
            />
          ))}
          {squares.map(([x, y], i) => (
            <rect
              key={i}
              x={x - CONTROL / 2}
              y={y - CONTROL / 2}
              width={CONTROL}
              height={CONTROL}
              style={{ fill: tokenVar("text.primary") }}
            />
          ))}
          {[ring.centre, [dot.cx, dot.cy] as const].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={1.4} style={{ fill: tokenVar("text.primary") }} />
          ))}
          <text x={cx - inner + 2.5} y={cy - 3.5} style={label}>
            {`r ${MARK_FACTS.radius}`}
          </text>
          <text x={cx + 7} y={cy - 11.5} style={label}>
            {`${MARK_FACTS.opening}°`}
          </text>
          <text
            x={cx}
            y={cy + ring.radius + MARK_FACTS.stroke / 4}
            textAnchor="middle"
            dominantBaseline="central"
            style={label}
          >
            {copyOf(m, "wall.strokeLabel", { value: MARK_FACTS.stroke })}
          </text>
          <text x={dot.cx + dot.r + 3} y={dot.cy + 1.5} style={label}>
            {`r ${MARK_FACTS.dotRadius}`}
          </text>
          <text x={MARK_FACTS.margin + 2} y={MARK_FACTS.grid + 2} style={label}>
            {`${MARK_FACTS.grid} × ${MARK_FACTS.grid}`}
          </text>
        </g>
      </svg>
      <div className="absolute" style={{ left: fx(0.58), top: fy(0.176), width: fx(0.36) }}>
        <ArtLine line={title} />
      </div>
      <SpecTable rows={rows} x={0.58} y={0.27} w={0.34} labelW={0.143} rule={VIOLET_ON_INK} />
      <div className="absolute" style={{ left: fx(0.58), top: fy(0.608), width: fx(0.35) }}>
        <ArtLine line={note} />
      </div>
    </>
  );
}

/** Clear space and lockup: the lockup in its clear space, X on every side and the gap, in a white card (design D-20). */
function ClearSpace({ page }: { page: BookPageRecord }) {
  const { title, notes } = contentOf(page, "clearspace");
  const { ring } = GEOMETRY.mark;
  const x = MARK_FACTS.clear;
  const pad = x + 14;
  const view = { x: -pad, y: -pad, w: LOCKUP.w + 2 * pad, h: LOCKUP.h + 2 * pad };
  const diagram = { left: fx(0.07), top: fy(0.253), width: fx(0.86) };
  const k = diagram.width / view.w;
  const top = ring.centre[1] - ring.radius - MARK_FACTS.stroke / 2;
  const bottom = ring.centre[1] + ring.radius + MARK_FACTS.stroke / 2;
  const corners: readonly Pt[] = [
    [-x, -x],
    [LOCKUP.w, -x],
    [-x, LOCKUP.h],
    [LOCKUP.w, LOCKUP.h],
  ];
  const label: CSSProperties = {
    fill: tokenVar("brand.signature"),
    fontFamily: "var(--ds-font-mono)",
    fontSize: 11,
    dominantBaseline: "central",
  };
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={title} />
      </div>
      <Flood
        paint={CARD_LIGHT}
        className="absolute rounded-container"
        data-card=""
        style={{ left: fx(0.04), top: fy(0.221), width: fx(0.92), height: fy(0.5) }}
      />
      <div
        className="absolute"
        style={{ left: diagram.left, top: diagram.top }}
        data-clear-diagram=""
      >
        <svg
          width={diagram.width}
          height={view.h * k}
          viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
          aria-hidden="true"
        >
          <g {...scope("light")}>
            <rect
              x={-x}
              y={-x}
              width={LOCKUP.w + 2 * x}
              height={LOCKUP.h + 2 * x}
              fill="none"
              strokeDasharray="6 5"
              style={{ stroke: tokenVar("brand.signature"), strokeWidth: 1.2 }}
            />
            <line
              x1={0}
              x2={LOCKUP.w}
              y1={top}
              y2={top}
              style={{ stroke: tokenVar("text.disabled"), strokeWidth: 0.8 }}
            />
            <line
              x1={0}
              x2={LOCKUP.w}
              y1={bottom}
              y2={bottom}
              style={{ stroke: tokenVar("text.disabled"), strokeWidth: 0.8 }}
            />
          </g>
          <g {...scope("dark")} style={{ fill: tokenVar("brand.signature"), fillOpacity: 0.35 }}>
            {corners.map(([cx, cy]) => (
              <rect key={`${cx},${cy}`} x={cx} y={cy} width={x} height={x} />
            ))}
            <rect
              x={GEOMETRY.mark.viewBox[2]}
              y={0}
              width={MARK_FACTS.gap}
              height={MARK_FACTS.grid}
            />
          </g>
          <g {...scope("light")}>
            {corners.map(([cx, cy]) => (
              <text key={`${cx},${cy}`} x={cx + 8} y={cy + x / 2} style={label}>
                X
              </text>
            ))}
            <text
              x={GEOMETRY.mark.viewBox[2] + MARK_FACTS.gap / 2}
              y={MARK_FACTS.grid / 2}
              textAnchor="middle"
              style={label}
            >
              {MARK_FACTS.gap}
            </text>
          </g>
        </svg>
        <div {...scope("light")} className="absolute" style={{ left: pad * k, top: pad * k }}>
          <Logo kind="horizontal" height={LOCKUP.h * k} decorative />
        </div>
      </div>
      <NotesRow notes={notes} xs={[0.04, 0.357, 0.673]} y={0.76} w={0.26} rule={RULE_ON_PAPER} />
    </>
  );
}

/** Sizes: the mark at 96, 48, 24 and 16 px on one baseline, the two small forms with their heavier strokes (design D-21). */
function Sizes({ page }: { page: BookPageRecord }) {
  const { title, ladder, notes, panel } = contentOf(page, "sizes");
  const xs = [0.04, 0.272, 0.408, 0.496];
  const scale = 2.56;
  const base = fy(0.585);
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={title} />
      </div>
      {ladder.map((step, i) => (
        <div key={step.px} data-size={step.px}>
          <div className="absolute" style={{ left: fx(at(xs, i)), top: base - step.px * scale }}>
            <DrawnMark
              ring={RING_110}
              dotRadius={MARK_FACTS.dotRadius}
              form={step.form}
              ringPaint={TEXT_ON_LIGHT}
              dotPaint={VIOLET}
              size={step.px * scale}
            />
          </div>
          <div className="absolute" style={{ left: fx(at(xs, i)), top: fy(0.62) }}>
            <ArtLine line={step.label} />
          </div>
          <div className="absolute" style={{ left: fx(at(xs, i)), top: fy(0.646) }}>
            <ArtLine line={step.role} />
          </div>
        </div>
      ))}
      <Bar paint={RULE_CONTROL} left={fx(0.04)} top={fy(0.604)} width={fx(0.52)} height={1} />
      <NotesRow notes={notes} xs={[0.04, 0.27]} y={0.756} w={0.19} rule={RULE_ON_PAPER} />
      {panel.rows.map((row, i) => (
        <div
          key={row.px}
          data-panel-row={row.form}
          className="absolute flex items-center"
          style={{
            left: fx(0.64),
            top: fy(0.144 + i * 0.203),
            height: fx(0.105),
            gap: fx(0.024),
          }}
        >
          <DrawnMark
            ring={RING_110}
            dotRadius={MARK_FACTS.dotRadius}
            form={row.form}
            ringPaint={TEXT_ON_DARK}
            dotPaint={TEXT_ON_DARK}
            size={fx(0.105)}
          />
          <div>
            <ArtLine line={row.name} />
            <ArtLine line={row.strokeLine} />
          </div>
        </div>
      ))}
      <div className="absolute" style={{ left: fx(0.64), top: fy(0.83), width: fx(0.28) }}>
        <ArtLine line={panel.note} />
      </div>
    </>
  );
}

/** Page 22's stretch: the mark in a box whose ratio is not the mark's (the page's 230 by 69). */
const STRETCH = { w: 230, h: 69 };

/** The danger glyph before a misuse's caption: a red disc and a cross, the page's own mark of a "do not". */
function DangerGlyph({ size = 14 }: { size?: number }) {
  return (
    <span
      {...scope(DANGER.mode)}
      aria-hidden="true"
      data-danger=""
      className="flex shrink-0 items-center justify-center rounded-round"
      style={{
        width: size,
        height: size,
        background: tokenVar(DANGER.token),
        color: tokenVar(ON_DANGER.token),
      }}
    >
      <CloseIcon style={{ width: size * 0.7, height: size * 0.7 }} />
    </span>
  );
}

/** The mark of one misuse, drawn from the geometry with its one change (design D-22). */
function MisuseMark({ misuse }: { misuse: MisuseId }) {
  const side = fx(0.094);
  const dotR = MARK_FACTS.dotRadius;
  const base = {
    ring: RING_110,
    dotRadius: dotR,
    size: side,
    ringPaint: TEXT_ON_LIGHT,
    dotPaint: VIOLET,
  };
  switch (misuse) {
    case "stretch":
      return <DrawnMark {...base} width={STRETCH.w} height={STRETCH.h} />;
    case "rotate":
      return <DrawnMark {...base} rotate={140} />;
    case "ring":
      return <DrawnMark {...base} ringPaint={VIOLET} dotPaint={TEXT_ON_LIGHT} />;
    case "dot":
      return (
        <DrawnMark {...base} dotPaint={undefined} dotFill={paletteHex("lime")} dotClass={false} />
      );
    case "close":
      return <DrawnMark {...base} ring={closedRingPath()} />;
    case "glow":
      return (
        <span className="relative block" style={{ width: side, height: side }}>
          <DrawnMark
            {...base}
            ringPaint={VIOLET}
            style={{
              position: "absolute",
              inset: 0,
              filter: "blur(var(--ds-elevation-glass-blur))",
            }}
          />
          <span className="absolute inset-0">
            <DrawnMark {...base} />
          </span>
        </span>
      );
    case "font":
      return (
        <span className="flex items-center" style={{ gap: 12 }}>
          <Logo kind="mark" height={fy(0.072)} decorative />
          <ArtLine
            line={lineOf(
              { data: BRAND_NAME.toLowerCase() },
              { style: "display-md" },
              TEXT_ON_LIGHT,
            )}
          />
        </span>
      );
    case "contrast":
      return <DrawnMark {...base} ringPaint={DISABLED_RING} dotPaint={BRAND_TEXT_ON_INK} />;
  }
}
/** Do not: eight ways the mark stops being the mark, in a grid of nine cells, the first the title (design D-22). */
function Misuse({ page }: { page: BookPageRecord }) {
  const { intro, cells } = contentOf(page, "misuse");
  const boxes = page.panels ?? [];
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.15) }}>
        <ArtLine line={intro.title} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.246) }}>
        <ArtLine line={intro.lead} />
      </div>
      {cells.map((cell, i) => {
        const box = at(boxes, i + 1).box;
        const col = (i + 1) % 3;
        return (
          <div
            key={cell.misuse}
            data-misuse={cell.misuse}
            className="absolute overflow-hidden"
            style={{ left: fx(box.x), top: fy(box.y), width: fx(box.w), height: fy(box.h) }}
          >
            <div className="absolute inset-0 flex items-center justify-center">
              <span {...scope("light")} className="contents">
                <MisuseMark misuse={cell.misuse} />
              </span>
            </div>
            <div
              className="absolute flex items-center gap-2"
              style={{
                left: col === 0 ? fx(0.04) : fx(0.024),
                ...(cell.at === "foot" ? { bottom: 23 } : { top: 23 }),
              }}
            >
              <DangerGlyph />
              <ArtLine line={cell.caption} />
            </div>
          </div>
        );
      })}
    </>
  );
}

/** History: five versions on one line, the timeline across, the current one on a lighter card (design D-23). */
function History({ page }: { page: BookPageRecord }) {
  const m = useMessages();
  const { title, versions, note } = contentOf(page, "history");
  const column = 0.2;
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={title} />
      </div>
      {versions.slice(1).map((v, i) => (
        <Bar
          key={v.key}
          paint={RULE_ON_INK}
          left={fx((i + 1) * column)}
          top={0}
          width={1}
          height={PAGE.h}
        />
      ))}
      <Bar paint={TEXT_ON_LIGHT_2} left={0} top={fy(0.531)} width={PAGE.w} height={1} />
      {versions.map((v, i) => {
        const x = i === 0 ? fx(0.04) : fx(i * column + 0.02);
        return (
          <div key={v.key} data-version={v.key} {...(v.current ? { "data-current": "" } : {})}>
            <div className="absolute" style={{ left: x, top: fy(0.288) }}>
              {v.ring === null ? (
                <span {...scope("dark")} className="block">
                  <Logo kind="mark" height={fx(0.12)} decorative />
                </span>
              ) : (
                <DrawnMark
                  ring={v.ring}
                  dotRadius={v.dotRadius}
                  ringPaint={TEXT_ON_DARK}
                  {...(v.dot === "lime"
                    ? { dotFill: paletteHex("lime"), dotClass: false }
                    : { dotPaint: VIOLET_ON_INK })}
                  size={fx(0.12)}
                />
              )}
            </div>
            <Flood
              paint={v.current ? VIOLET_ON_INK : TEXT_ON_DARK}
              className={cx("absolute", v.current ? "" : "rounded-round")}
              data-marker={v.current ? "square" : "circle"}
              style={{ left: x, top: fy(0.531) - 4.5, width: 9, height: 9 }}
            />
            <div className="absolute flex items-center gap-3" style={{ left: x, top: fy(0.574) }}>
              <ArtLine line={v.name} />
              {v.current ? <Chip label={copyOf(m, "inUse")} ink={VIOLET_ON_INK} /> : null}
            </div>
            <div
              className="absolute flex flex-col gap-1"
              style={{ left: x, top: fy(0.631), width: fx(0.16) }}
            >
              <ArtLine line={v.change} />
              <ArtLine line={v.why} />
            </div>
          </div>
        );
      })}
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.874) }}>
        <ArtLine line={note} />
      </div>
    </>
  );
}

/** The tab frame's size in page px: the strip (44) and the toolbar (48), no scale. */
const TAB_FRAME = { w: 576, h: 92 };

/** One live tab frame of page 24: the window piece's tab strip and toolbar at their own size, in one mode. */
function TabFrame({ mode }: { mode: Mode }) {
  return (
    <div
      {...scope(mode)}
      data-tab-frame={mode}
      className="box-content overflow-hidden rounded-container border border-surface-hover"
      style={{ width: TAB_FRAME.w, height: TAB_FRAME.h }}
    >
      <LiveFrame outer={TAB_FRAME} design={TAB_FRAME.w} mode={mode}>
        <div
          data-browser-strip=""
          className={cx("flex flex-col", mode === "dark" ? "bg-surface-board" : "bg-surface-hover")}
          style={{ width: TAB_FRAME.w, height: TAB_FRAME.h }}
        >
          <BrowserBar />
        </div>
      </LiveFrame>
    </div>
  );
}
/** App icon and favicon: three app icons on lilac, two live tabs, a note and four spec rows (design D-24). */
function AppIcon({ page }: { page: BookPageRecord }) {
  const { title, icons, tabs, note, spec } = contentOf(page, "appicon");
  return (
    <>
      {icons.map((icon) => {
        const side = fx(icon.side);
        return (
          <div
            key={icon.side}
            data-app-icon=""
            className="absolute"
            style={{ left: fx(icon.x), top: fy(0.68) - side, width: side, height: side }}
          >
            <svg
              {...scope(INK.mode)}
              width={side}
              height={side}
              viewBox="0 0 100 100"
              aria-hidden="true"
            >
              <rect
                width={100}
                height={100}
                rx={APP_ICON.radius}
                style={{ fill: tokenVar(INK.token) }}
              />
            </svg>
            <div {...scope("dark")} className="absolute inset-0 flex items-center justify-center">
              <Logo kind="mark" height={(side * APP_ICON.mark) / 100} decorative />
            </div>
          </div>
        );
      })}
      <div className="absolute" style={{ left: fx(0.51), top: fy(0.128) }}>
        <ArtLine line={title} />
      </div>
      {tabs.map((mode, i) => (
        <div key={mode} className="absolute" style={{ left: fx(0.51), top: fy(0.221 + i * 0.14) }}>
          <TabFrame mode={mode} />
        </div>
      ))}
      <div className="absolute" style={{ left: fx(0.51), top: fy(0.501), width: fx(0.45) }}>
        <ArtLine line={note} />
      </div>
      <SpecTable rows={spec} x={0.51} y={0.594} w={0.45} labelW={0.189} rule={RULE_ON_PAPER} />
    </>
  );
}

/** The dot: four tiles, the dot alone, then the loop growing round it, with the times from the tokens (design D-25). */
function DotSteps({ page }: { page: BookPageRecord }) {
  const { eyebrow, title, steps, notes } = contentOf(page, "dot");
  const xs = [0.04, 0.274, 0.507, 0.741];
  const side = fx(0.148);
  const arcs = { quarter: 90, half: 180 } as const;
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={eyebrow} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.175) }}>
        <ArtLine line={title} />
      </div>
      {steps.map((step, i) => (
        <div key={step.duration} data-step={step.mark} data-duration={step.duration}>
          <Flood
            paint={BOARD_DARK}
            className="absolute flex items-center justify-center rounded-media"
            style={{ left: fx(at(xs, i)), top: fy(0.283), width: fx(0.22), height: fy(0.351) }}
          >
            {step.mark === "logo" ? (
              <span {...scope("dark")} className="block">
                <Logo kind="mark" height={side} decorative />
              </span>
            ) : (
              <DrawnMark
                ring={
                  step.mark === "dot"
                    ? null
                    : [{ d: arcPath(OPENING.from, OPENING.from - arcs[step.mark]) }]
                }
                dotRadius={MARK_FACTS.dotRadius}
                ringPaint={TEXT_ON_DARK}
                dotPaint={VIOLET_ON_INK}
                size={side}
              />
            )}
          </Flood>
          <div className="absolute" style={{ left: fx(at(xs, i)), top: fy(0.649) }}>
            <ArtLine line={step.name} />
            <ArtLine line={step.time} />
          </div>
        </div>
      ))}
      <NotesRow notes={notes} xs={[0.04, 0.357, 0.673]} y={0.738} w={0.26} rule={VIOLET_ON_INK} />
    </>
  );
}

// ---- the v1.6 pages 27 to 34 (design section 14.5): the Colour and type part

/** Page 27: five palette fields in 60 : 30 : 10 and a stack, each width the share of the strip (design D-27). */
function Proportion({ page }: { page: BookPageRecord }) {
  const { box, fields, stack } = contentOf(page, "proportion");
  const span = box.w - stack.w;
  const pad = { x: fx(0.013), top: fy(0.026) };
  const words = (name: ArtText, hex: ArtText) => (
    <div className="flex flex-col">
      <ArtLine line={name} />
      <ArtLine line={hex} />
    </div>
  );
  return (
    <div
      className="absolute flex"
      data-proportion=""
      style={{ left: fx(box.x), top: fy(box.y), width: fx(box.w), height: fy(box.h) }}
    >
      {fields.map((f) => (
        <div
          key={f.colour}
          data-field={f.colour}
          data-share={f.share}
          className="relative shrink-0"
          style={{
            width: fx((f.share / 100) * span),
            background: paletteHex(f.colour),
            padding: `${pad.top}px ${pad.x}px 0`,
          }}
        >
          {/* The edge is a layer over the field, so it moves nothing inside it: the numerals of the three fields keep one top. */}
          {f.edge ? (
            <span
              {...scope(f.edge.mode)}
              aria-hidden="true"
              data-field-edge=""
              className="pointer-events-none absolute inset-0 border"
              style={{ borderColor: tokenVar(f.edge.token) }}
            />
          ) : null}
          {words(f.name, f.hex)}
          <div className="absolute" style={{ left: pad.x, right: pad.x, top: fy(0.695 - box.y) }}>
            <ArtLine line={f.numeral} />
          </div>
          <div className="absolute" style={{ left: pad.x, right: pad.x, top: fy(0.79 - box.y) }}>
            <ArtLine line={f.role} />
          </div>
        </div>
      ))}
      <div className="flex shrink-0 flex-col" data-stack="" style={{ width: fx(stack.w) }}>
        {stack.cells.map((cell) => (
          <div
            key={cell.colour}
            data-field={cell.colour}
            className="relative"
            style={{
              height: fy(cell.h),
              background: paletteHex(cell.colour),
              padding: `${pad.top}px ${pad.x}px 0`,
            }}
          >
            {words(cell.name, cell.hex)}
            <div className="absolute" style={{ left: pad.x, right: pad.x, bottom: fy(0.026) }}>
              <ArtLine line={cell.role} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * A live frame of the Colour and type part (design 14.6): its record's box on the page, its mode and its
 * scale. The tree inside is laid out at the box's width over the scale, in a box of the box's height over
 * the scale, so a child that fills it fills the frame. `rounded` clips the frame to the container radius.
 */
function PageFrame({
  id,
  rounded = false,
  children,
}: {
  id: LiveFrameId;
  rounded?: boolean;
  children: ReactNode;
}) {
  const frame = liveFrame(id);
  const outer = { w: fx(frame.box.w), h: fy(frame.box.h) };
  return (
    <div
      className={cx("absolute", rounded ? "overflow-hidden rounded-container" : "")}
      style={{ left: fx(frame.box.x), top: fy(frame.box.y), width: outer.w, height: outer.h }}
    >
      <LiveFrame id={id} outer={outer} design={outer.w / frame.scale} mode={frame.mode}>
        <div
          className="relative"
          style={{ width: outer.w / frame.scale, height: outer.h / frame.scale }}
        >
          {children}
        </div>
      </LiveFrame>
    </div>
  );
}

/**
 * The book's one intent button of a page. The Studio-scoped intent tokens resolve to lime only outside
 * a profile boundary, so the button sits in a neutral light scope, as the landing's does (ORV-309
 * `intent-once-1`). Pages 30 and 31 reach it from their live frames, once each.
 */
function BookIntentButton({ size, children }: { size: "md" | "lg"; children: ReactNode }) {
  return (
    <span data-design-profile="neutral" data-mode="light" className="contents">
      <Button variant="intent" size={size}>
        {children}
      </Button>
    </span>
  );
}

/** Page 28's board: the canvas's palette and history nodes on a live present board, as page 12's (design 14.6, F28). */
function WhyBoard({ nodes }: { nodes: readonly WhyNode[] }) {
  const m = useMessages();
  const graph = useMemo(() => whyGraph(m, nodes), [m, nodes]);
  return (
    <>
      {/* The board's "View only" badge would sit on the page's header. The recipe is unlayered, so a
          utility class cannot hide it. */}
      <style>{"[data-why-board] .ds-board__mode { display: none; }"}</style>
      <div className="absolute inset-0" data-why-board="">
        <PageFrame id="F28">
          <div className="absolute inset-0">
            <CanvasBoard
              label={m.oriviloLanding.board.label}
              graph={graph}
              variant="present"
              fitView={false}
              chrome={false}
              minimap={false}
              renderBody={renderBody}
            >
              <TrueHandles />
            </CanvasBoard>
          </div>
        </PageFrame>
      </div>
    </>
  );
}

/** Where the wires and the connector of page 28 end, in the page's design px. */
interface WhyGeometry {
  wires: readonly { x1: number; y1: number; x2: number; y2: number }[];
  link: { x: number; y1: number; y2: number } | null;
}

const sameGeometry = (a: WhyGeometry | null, b: WhyGeometry): boolean =>
  a !== null &&
  a.wires.length === b.wires.length &&
  a.wires.every((w, i) => {
    const o = b.wires[i];
    return (
      o !== undefined &&
      [w.x1 - o.x1, w.y1 - o.y1, w.x2 - o.x2, w.y2 - o.y2].every((d) => Math.abs(d) < 0.01)
    );
  }) &&
  (a.link === null || b.link === null
    ? a.link === b.link
    : Math.abs(a.link.y1 - b.link.y1) < 0.01 && Math.abs(a.link.y2 - b.link.y2) < 0.01);

/**
 * The drawn wires of page 28 (design 14.6): each from the middle of a reason card's end edge to the
 * centre of its port on the live palette node, a cubic with level ends, with a dot at the card; and
 * the dashed connector between the two live nodes. The ends are read from the live tree once it
 * mounts (the cards, the handles and the nodes, against the page and divided by the page's scale) and
 * again when a card, a node or the page changes size; until they are read nothing is drawn.
 */
function WhyWires() {
  const root = useRef<HTMLDivElement>(null);
  const [geometry, setGeometry] = useState<WhyGeometry | null>(null);
  useLayoutEffect(() => {
    const el = root.current;
    const page = el?.closest<HTMLElement>("[data-book-page]");
    const board = page?.querySelector<HTMLElement>("[data-why-board]");
    if (!el || !page || !board) return;
    const resize = new ResizeObserver(() => measure());
    const measure = () => {
      const origin = el.getBoundingClientRect();
      const k = origin.width / el.offsetWidth;
      if (!(k > 0)) return;
      const pal = board.querySelector<HTMLElement>('.react-flow__node[data-id="c-pal"]');
      const hist = board.querySelector<HTMLElement>('.react-flow__node[data-id="c-hist"]');
      const cards = [...page.querySelectorAll<HTMLElement>("[data-why-card]")];
      if (!pal || !hist || cards.length === 0) return;
      for (const watched of [pal, hist, ...cards]) resize.observe(watched);
      const ends = cards.map((card, i) => {
        const handle = pal.querySelector(`.react-flow__handle[data-handleid="in-r${i + 1}"]`);
        if (!handle) return null;
        const from = card.getBoundingClientRect();
        const to = handle.getBoundingClientRect();
        return {
          x1: (from.right - origin.left) / k,
          y1: (from.top + from.height / 2 - origin.top) / k,
          x2: (to.left + to.width / 2 - origin.left) / k,
          y2: (to.top + to.height / 2 - origin.top) / k,
        };
      });
      if (ends.some((end) => end === null)) return;
      const next: WhyGeometry = {
        wires: ends as WhyGeometry["wires"],
        link: {
          x: fx(0.7),
          y1: (pal.getBoundingClientRect().bottom - origin.top) / k,
          y2: (hist.getBoundingClientRect().top - origin.top) / k,
        },
      };
      setGeometry((held) => (sameGeometry(held, next) ? held : next));
    };
    measure();
    resize.observe(el);
    // The nodes mount and move after the first commit: their children and their transforms change.
    const mutation = new MutationObserver(measure);
    mutation.observe(board, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style", "class"],
    });
    return () => {
      resize.disconnect();
      mutation.disconnect();
    };
  }, []);
  return (
    <div ref={root} aria-hidden="true" className="pointer-events-none absolute inset-0">
      {geometry ? (
        <svg
          {...scope("dark")}
          aria-hidden="true"
          width={PAGE.w}
          height={PAGE.h}
          className="absolute left-0 top-0"
        >
          {geometry.wires.map((w, i) => {
            const mid = (w.x1 + w.x2) / 2;
            return (
              <g key={i}>
                <path
                  data-wire={i}
                  d={`M ${w.x1} ${w.y1} C ${mid} ${w.y1} ${mid} ${w.y2} ${w.x2} ${w.y2}`}
                  fill="none"
                  strokeWidth={1.5}
                  style={{ stroke: tokenVar(TEXT_ON_DARK_2.token) }}
                />
                <circle
                  data-wire-dot={i}
                  cx={w.x1}
                  cy={w.y1}
                  r={3}
                  style={{ fill: tokenVar(TEXT_ON_DARK.token) }}
                />
              </g>
            );
          })}
          {geometry.link ? (
            <line
              data-connector=""
              x1={geometry.link.x}
              x2={geometry.link.x}
              y1={geometry.link.y1}
              y2={geometry.link.y2}
              strokeWidth={1.5}
              strokeDasharray="4 4"
              style={{ stroke: tokenVar(VIOLET_ON_INK.token) }}
            />
          ) : null}
        </svg>
      ) : null}
    </div>
  );
}

/** Page 28: the live board, the title, the three reasons as cards on the start edge and the wires from them to the board (design D-28). */
function WhyColours({ page }: { page: BookPageRecord }) {
  const { title, cards, reasons, nodes } = contentOf(page, "why");
  return (
    <>
      <WhyBoard nodes={nodes} />
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={title} />
      </div>
      <div
        className="absolute flex flex-col"
        data-why-cards=""
        style={{ left: fx(cards.x), top: fy(cards.y), width: fx(cards.w), gap: fy(cards.gap) }}
      >
        {reasons.map((reason, i) => (
          <div
            key={i}
            {...scope(reason.flood.mode)}
            data-why-card={i}
            className="rounded-container border border-surface-hover"
            style={{
              background: tokenVar(reason.flood.token),
              padding: `${fy(0.02)}px ${fx(0.017)}px`,
            }}
          >
            <ArtLine line={reason.number} />
            <div style={{ marginTop: 4 }}>
              <ArtLine line={reason.text} />
            </div>
          </div>
        ))}
      </div>
      <WhyWires />
    </>
  );
}

/** Page 29: six fields, each its pair's name, its computed ratio and a faded "Aa" (design D-29). */
function ContrastPairs({ page }: { page: BookPageRecord }) {
  const { pairs } = contentOf(page, "contrast");
  return (
    <>
      <Bar paint={RULE_ON_PAPER} left={fx(2 / 3)} top={0} width={1} height={fy(0.5)} />
      <Bar paint={RULE_ON_INK} left={fx(2 / 3)} top={fy(0.5)} width={1} height={fy(0.5)} />
      {pairs.map((pair) => {
        const upper = pair.n <= 3;
        return (
          <div key={pair.n} data-pair={pair.n} style={{ display: "contents" }}>
            <div
              className="absolute"
              style={{ left: fx(pair.textX), top: fy(upper ? 0.144 : 0.548) }}
            >
              <ArtLine line={pair.name} />
            </div>
            {pair.note ? (
              <div className="absolute" style={{ left: fx(pair.textX), top: fy(0.18) }}>
                <ArtLine line={pair.note.needs} />
                <ArtLine line={pair.note.computed} />
              </div>
            ) : null}
            <div
              className="absolute flex items-baseline"
              data-ratio=""
              style={{ left: fx(pair.textX), top: fy(upper ? 0.362 : 0.782), gap: 4 }}
            >
              <ArtLine line={pair.ratio} />
              <ArtLine line={pair.unit} />
            </div>
            <div
              className="absolute"
              aria-hidden="true"
              style={{
                right: PAGE.w - fx(pair.box.x + pair.box.w) + fx(0.019),
                top: fy(upper ? 0.327 : 0.747),
              }}
            >
              <ArtLine line={pair.aa} />
            </div>
          </div>
        );
      })}
    </>
  );
}

/**
 * Page 30's mini screen (design 14.6, F30): the frame's own canvas with a dot grid of the board's `canvas.grid`
 * paint, 1 px every 24 px, and on it a card with an eyebrow, a heading and a lead, and at its foot a primary
 * button and the intent button, 12 px apart.
 */
function MiniScreen({ screen }: { screen: MiniScreenRecord }) {
  const m = useMessages();
  return (
    <div
      data-mini-screen=""
      className="absolute inset-0"
      style={{
        backgroundImage: `radial-gradient(${tokenVar(GRID_ON_INK.token)} 1px, transparent 1px)`,
        backgroundSize: "24px 24px",
      }}
    >
      <div
        data-mini-card=""
        className="absolute flex flex-col rounded-container border border-surface-hover bg-surface-card"
        style={{ left: 40, top: 39, width: 612, height: 408, padding: "34px 32px" }}
      >
        <ArtLine line={screen.eyebrow} />
        {/* The display heading pads its own top, so it sits close under the eyebrow. */}
        <div style={{ marginTop: 4 }}>
          <ArtLine line={screen.heading} />
        </div>
        <div style={{ marginTop: 12 }}>
          <ArtLine line={screen.lead} />
        </div>
        <div className="absolute flex" style={{ left: 31, bottom: 31, gap: 12 }}>
          <Button variant="primary" size="md">
            {m.orvCanvas.book.colour.openGuidebook}
          </Button>
          <BookIntentButton size="md">{m.oriviloLanding.start}</BookIntentButton>
        </div>
      </div>
    </div>
  );
}

/** Page 30: the six rows of the dark set, each a dot in its paint and the hex read from that paint (design D-30). */
function DarkSet({ page }: { page: BookPageRecord }) {
  const { title, frame, screen, rows } = contentOf(page, "darkset");
  const dot = 19;
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={title} />
      </div>
      <PageFrame id="F30" rounded>
        <MiniScreen screen={screen} />
      </PageFrame>
      <div
        {...scope("dark")}
        aria-hidden="true"
        data-darkset-frame=""
        className="absolute rounded-container border border-surface-hover"
        style={{ left: fx(frame.x), top: fy(frame.y), width: fx(frame.w), height: fy(frame.h) }}
      />
      <div
        {...scope(RULE_ON_INK.mode)}
        className="absolute border-b"
        data-hex-list=""
        style={{
          left: fx(0.63),
          top: fy(0.248),
          width: fx(0.33),
          borderColor: tokenVar(RULE_ON_INK.token),
        }}
      >
        {rows.map((row, i) => (
          <div
            key={i}
            {...scope(RULE_ON_INK.mode)}
            data-darkset-row={i}
            className="flex items-center border-t"
            style={{ height: fy(0.052), borderColor: tokenVar(RULE_ON_INK.token) }}
          >
            <span
              {...scope("dark")}
              aria-hidden="true"
              data-dot=""
              className={cx("block shrink-0 rounded-round", row.edge ? "border" : "")}
              style={{
                width: dot,
                height: dot,
                marginRight: fx(0.025) - dot,
                background:
                  typeof row.dot === "string" ? paletteHex(row.dot) : tokenVar(row.dot.token),
                ...(row.edge ? { borderColor: tokenVar(GLASS_RIM.token) } : {}),
              }}
            />
            <div style={{ width: fx(0.147) }}>
              <ArtLine line={row.label} />
            </div>
            <ArtLine line={lineOf({ data: dotHex(row.dot) }, { style: "code-md" }, TEXT_ON_DARK)} />
          </div>
        ))}
      </div>
    </>
  );
}

/**
 * Page 31's three small live frames (design 14.6): the primary action on the paper quarter (A, light), the
 * intent button on the ink quarter (B, dark) and the four feedback Badges on the white quarter (C, light,
 * on a fill of the card paint). The Badges are colour specimens that name their roles: no state is claimed.
 */
function RuleFrames() {
  const m = useMessages();
  const { rules } = m.orvCanvas.book;
  return (
    <>
      <PageFrame id="F31-A">
        <div className="flex h-full items-center">
          <Button variant="primary" size="lg">
            {m.orvCanvas.book.colour.openGuidebook}
          </Button>
        </div>
      </PageFrame>
      <PageFrame id="F31-B">
        <div className="flex h-full items-center">
          <BookIntentButton size="lg">{m.oriviloLanding.start}</BookIntentButton>
        </div>
      </PageFrame>
      <PageFrame id="F31-C">
        <div
          data-rule-fill=""
          className="absolute inset-0 flex items-center bg-surface-card"
          style={{ gap: 12 }}
        >
          <Badge variant="success" size="md">
            {rules.success}
          </Badge>
          <Badge variant="warning" size="md">
            {rules.warning}
          </Badge>
          <Badge variant="danger" size="md">
            {rules.danger}
          </Badge>
          <Badge variant="info" size="md">
            {rules.info}
          </Badge>
        </div>
      </PageFrame>
    </>
  );
}

/** Page 31: four quarters, each a rule and its statement, and rule 4's misuse drawn as a pill and a cross (design D-31). */
function ColourRules({ page }: { page: BookPageRecord }) {
  const { quarters, pill } = contentOf(page, "rules");
  const xs = [0.04, 0.599, 0.04, 0.599];
  const upper = [true, true, false, false];
  return (
    <>
      {quarters.map((q, i) => (
        <div key={i} data-quarter={i} style={{ display: "contents" }}>
          <div
            className="absolute"
            style={{ left: fx(at(xs, i)), top: fy(at(upper, i) ? 0.15 : 0.564) }}
          >
            <ArtLine line={q.rule} />
          </div>
          <div
            className="absolute"
            style={{
              left: fx(at(xs, i)),
              top: fy(at(upper, i) ? 0.184 : 0.598),
              width: fx(0.31),
            }}
          >
            <ArtLine line={q.statement} />
          </div>
        </div>
      ))}
      <RuleFrames />
      {/* Rule 4's misuse: a pill that looks like an action beside a cross. It is art: no button, no role, no state. */}
      <div
        aria-hidden="true"
        data-misuse-pill=""
        className="absolute flex items-center"
        style={{ left: fx(0.599), top: fy(0.797), gap: 12 }}
      >
        <div
          {...scope("light")}
          className="flex items-center rounded-control"
          style={{
            height: fy(0.075),
            paddingInline: 24,
            background: paletteHex(pill.colour),
          }}
        >
          <ArtLine line={pill.text} />
        </div>
        <DangerGlyph size={22} />
      </div>
    </>
  );
}

/** Page 33: six rows, each a step's name and its numbers beside a specimen drawn at that step (design D-33). */
function ScaleTable({ page }: { page: BookPageRecord }) {
  const m = useMessages();
  const { title, table, rows, flag } = contentOf(page, "scale");
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={title} />
      </div>
      <div
        className="absolute"
        data-scale-table=""
        style={{ left: fx(table.x), top: fy(table.y), width: fx(table.w), height: fy(table.h) }}
      >
        {rows.map((row, i) => (
          <div
            key={i}
            {...scope(RULE_ON_PAPER.mode)}
            data-scale-row={i}
            className="absolute inset-x-0 border-t"
            style={{
              top: fy(row.top - table.y),
              height: fy(row.h),
              borderColor: tokenVar(RULE_ON_PAPER.token),
            }}
          >
            {/* The label block and the specimen share one baseline: the name's and the specimen's first line. */}
            <div className="absolute flex items-baseline" style={{ left: 0, bottom: fy(0.01) }}>
              <div style={{ width: fx(0.11) }}>
                <ArtLine line={row.name} />
                <ArtLine line={row.step} />
              </div>
              <FlushContext.Provider value={false}>
                <ArtLine line={row.specimen} />
              </FlushContext.Provider>
            </div>
          </div>
        ))}
      </div>
      <div
        className="absolute"
        data-scale-flag=""
        style={{ left: fx(0.04), top: fy(0.834), width: fx(0.66) }}
      >
        <ArtLine
          line={flag.text}
          lead={
            <span style={{ marginInlineEnd: "var(--ds-space-inline-md)" }}>
              <Chip label={copyOf(m, flag.chip)} ink={flag.ink} />
            </span>
          }
        />
      </div>
    </>
  );
}

/** Page 34: the Thai and the Latin heading, the pitch, and five rules in two columns (design D-34). */
function ThaiLatin({ page }: { page: BookPageRecord }) {
  const { eyebrow, heading, tagline, pitch, rules } = contentOf(page, "thailatin");
  const hairline = { borderColor: tokenVar(RULE_ON_INK.token) };
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={eyebrow} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.175) }}>
        <ArtLine line={heading} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.421) }}>
        <ArtLine line={tagline} />
      </div>
      <div
        {...scope(RULE_ON_INK.mode)}
        data-pitch=""
        className="absolute border-t"
        style={{
          left: fx(0.04),
          top: fy(0.632),
          width: fx(0.365),
          paddingTop: fy(0.018),
          ...hairline,
        }}
      >
        <ArtLine line={pitch} />
      </div>
      {rules.map((column, c) =>
        column.map((rule, i) => (
          <div
            key={`${c}-${i}`}
            {...scope(RULE_ON_INK.mode)}
            data-thai-rule={`${c}-${i}`}
            className="absolute border-t"
            style={{
              left: fx(c === 0 ? 0.439 : 0.717),
              top: fy(0.632 + i * 0.088),
              width: fx(0.243),
              paddingTop: fy(0.017),
              ...hairline,
            }}
          >
            <ArtLine line={rule.title} />
            <ArtLine line={rule.text} />
          </div>
        )),
      )}
    </>
  );
}

// ---- the In use part, pages 35 to 51 (ORV-332, design 15.6 and 15.7): drawn pages and their nine live frames

/** A box in fractions of the page, as the CSS box of an absolutely placed element. */
const placeBox = (box: Box): CSSProperties => ({
  left: fx(box.x),
  top: fy(box.y),
  width: fx(box.w),
  height: fy(box.h),
});

/**
 * The box of a live frame on its page (design 15.7) and the frame in it: the record gives the frame its mode and its
 * scale and the size of its outer box, the page gives the place. The frame is a `LiveFrame` (inert, hidden from
 * assistive tech, a boundary of the profile `orivilo` in the record's mode), and its children are laid out at the
 * design width, in a box of the design height. Nothing here is an image.
 */
function FrameSlot({
  id,
  style,
  className,
  children,
}: {
  id: LiveFrameId;
  style: CSSProperties;
  className?: string;
  children: ReactNode;
}) {
  const record = liveFrame(id);
  const outer = { w: fx(record.box.w), h: fy(record.box.h) };
  const design = { w: outer.w / record.scale, h: outer.h / record.scale };
  return (
    <div
      data-frame-slot={id}
      aria-hidden="true"
      className={cx("absolute overflow-hidden", className)}
      style={style}
    >
      <LiveFrame id={id} outer={outer} design={design.w} mode={record.mode}>
        <div className="relative" style={{ width: design.w, height: design.h }}>
          {children}
        </div>
      </LiveFrame>
    </div>
  );
}

/**
 * The command sheet of pages 38 and 39 (design 15.7): the command menu's own parts drawn in place, since the menu is a
 * modal dialog that portals to the document and cannot be mounted in a frame. The recipe's classes, the field's
 * words, the group's heading, each row's label and first shortcut come from the menu's words and the command
 * registry. On a board (page 38) a row reads the board's `enabled`, as the menu does; off a board (page 39) every row is
 * enabled. Layout only: the sheet sits where its style puts it, and nothing in the book moves.
 */
function CommandSheet({
  rows,
  onBoard,
  style,
}: {
  rows?: readonly CommandId[] | undefined;
  onBoard: boolean;
  style: CSSProperties;
}) {
  const m = useMessages();
  const word = useWord();
  const board = useBoard();
  const commands = rows
    ? rows.map((id) => commandById(id))
    : surfaceCommands("command-menu").filter((c) => c.scope === "board");
  return (
    <div
      className="ds-command"
      data-command-sheet=""
      style={{
        position: "absolute",
        maxWidth: "none",
        maxHeight: "none",
        transform: "none",
        animation: "none",
        ...style,
      }}
    >
      <div className="ds-command__field">
        <SearchIcon className="size-5 shrink-0" />
        <span className="ds-command__input" style={{ color: "var(--cmp-command-placeholder)" }}>
          {m.commandMenu.placeholderCommands}
        </span>
        <Kbd shortcut="Escape" apple />
      </div>
      <div className="ds-command__list" style={{ scrollbarWidth: "none" }}>
        <div className="ds-command__group">
          <div className="ds-command__heading">{m.commandMenu.scope.board}</div>
          {commands.map((command, i) => {
            const shortcut = command.shortcuts[0];
            return (
              <div
                key={command.id}
                className="ds-command__option"
                data-command={command.id}
                data-active={i === 0 ? "" : undefined}
                aria-disabled={onBoard && !board.enabled(command.id) ? true : undefined}
              >
                <span>{word(command.label)}</span>
                {shortcut ? <Kbd shortcut={shortcut} apple className="ds-command__kbd" /> : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Page 38's board: the canvas as the browser window sets it, edit view, with the command sheet over it. */
function GlassBoard() {
  const m = useMessages();
  const words = m.oriviloLanding.board;
  return (
    <div className="absolute inset-0">
      <CanvasBoard
        label={words.label}
        graph={windowGraph(words)}
        variant="edit"
        minimap={false}
        renderBody={heroBody(words, false)}
        // The app's board has a shell that runs the commands; this one runs none, but it is told it has one, so the
        // sheet reads "Add node" as enabled, as it does in the product.
        onCommand={() => undefined}
      >
        <TrueHandles />
        <CommandSheet onBoard style={{ left: 170, top: 78, width: 640, maxHeight: 520 }} />
      </CanvasBoard>
    </div>
  );
}

/**
 * Page 39's notification (design 15.7), drawn as the sheet draws it, not the Studio's toast: the app tile, the name and
 * "now", the Thai sample and a live button, on the card the frame fills. Its violet is the brand's light action.
 */
function Notification() {
  const m = useMessages();
  return (
    <div
      className="flex size-full items-start font-body"
      style={{ gap: 21, padding: "22px 34px 22px 26px" }}
    >
      <AppTile side={69} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between">
          <span className="text-label-md text-text-primary">{BRAND_NAME}</span>
          <span className="text-body-xs text-text-secondary">{copyOf(m, "book.moments.now")}</span>
        </div>
        <p className="m-0 whitespace-nowrap text-body-sm text-text-primary" lang="th">
          {NOTIFICATION_SAMPLE}
        </p>
        <div className="mt-1.5">
          <Button variant="primary" size="sm">
            {copyOf(m, "book.moments.see")}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Page 39's tab bar: the top of the window piece, its tab strip and address, on the window's own ground. The frame ends
 * at the toolbar's foot (ORV-329 S3-2), and the window runs on past it, so the frame crops it and no bottom corner shows.
 */
function WindowTop() {
  return (
    <div
      className="flex w-full flex-col overflow-hidden rounded-container border border-surface-hover bg-surface-board"
      data-browser-top=""
      style={{ height: "calc(100% + 40px)" }}
    >
      <BrowserBar />
    </div>
  );
}

/** A phone's display on page 36 or 41: the board screen at 390 under the clock and the pill, in the frame's mode. */
function PhoneBoardFrame({ view, mode }: { view: PhoneView; mode: Mode }) {
  const phone = pieceOf("phone").content;
  if (phone.kind !== "phone") throw new RangeError("orivilo-canvas: piece phone is not a phone");
  return (
    <>
      <PhoneBoardScreen status={phone.status} height={view.design.h} />
      <PhoneFurniture island={view.island} mode={mode} />
    </>
  );
}

/** Page 41's right display: the home screen of the icon piece under the clock and the pill. */
function HomeFrame({ view }: { view: PhoneView }) {
  const icon = pieceOf("icon").content;
  if (icon.kind !== "icon") throw new RangeError("orivilo-canvas: piece icon is not an icon");
  return (
    <>
      <HomeScreenFace content={icon} />
      <PhoneFurniture island={view.island} mode={liveFrame("F41-R").mode} />
    </>
  );
}

/** A glass render drawn inside art, at a box in px of its container; missing draws nothing. */
function GlassArt({ id, box }: { id: GlassId; box: Box }) {
  const m = useMessages();
  const { missing, fail, stage } = useContext(PageContext);
  if (missing.has(id)) return null;
  const record = imageOf(id);
  return (
    <img
      src={record.file}
      width={record.width}
      height={record.height}
      alt={copyOf(m, `image.alt.${id}` as CopyKey)}
      data-glass={id}
      data-glass-art=""
      decoding="async"
      {...(stage ? { loading: "lazy" as const } : {})}
      className="absolute max-w-none object-contain"
      style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
      onError={() => fail(id)}
    />
  );
}

/** The app icon of the book (design D-36): the ink tile, the mark at 62 percent, the corner of page 24's icon. */
function AppTile({ side, style }: { side: number; style?: CSSProperties }) {
  return (
    <div
      data-app-tile=""
      className="relative shadow-overlay"
      style={{ width: side, height: side, borderRadius: `${APP_ICON.radius}%`, ...style }}
    >
      <svg {...scope(INK.mode)} width={side} height={side} viewBox="0 0 100 100" aria-hidden="true">
        <rect width={100} height={100} rx={APP_ICON.radius} style={{ fill: tokenVar(INK.token) }} />
      </svg>
      <div {...scope("dark")} className="absolute inset-0 flex items-center justify-center">
        <Logo kind="mark" height={(side * APP_ICON.mark) / 100} decorative />
      </div>
    </div>
  );
}

/** A tile of a page: its ground and glow, rounded to `shape.media`, its children placed in px of the tile. */
function TileBox({
  box,
  flood,
  glow,
  id,
  children,
}: {
  box: Box;
  flood: Paint;
  glow?: GlowLayer | undefined;
  id: string;
  children?: ReactNode;
}) {
  return (
    <Flood
      paint={flood}
      data-tile={id}
      className="absolute overflow-hidden rounded-media"
      style={placeBox(box)}
    >
      {glow ? <Glows layers={[glow]} /> : null}
      {children}
    </Flood>
  );
}

/** A caption block (design D-41, D-43): a top hairline, a title and its label; the label goes with a missing scene. */
function CaptionBlock({
  box,
  rule,
  title,
  label,
  hideLabel,
}: {
  box: Box;
  rule: Paint;
  title: ArtText;
  label: ArtText;
  hideLabel: boolean;
}) {
  return (
    <div
      {...scope(rule.mode)}
      data-caption-block=""
      className="absolute flex flex-col gap-0.5 border-t pt-2.5"
      style={{
        left: fx(box.x),
        top: fy(box.y),
        width: fx(box.w),
        borderColor: tokenVar(rule.token),
      }}
    >
      <ArtLine line={title} />
      {hideLabel ? null : <ArtLine line={label} />}
    </div>
  );
}

/**
 * The art laid on a scene's face (design 15.2.3), drawn live: at its art box in image px, placed in the tile by
 * the cover crop's one scale and one translate (no matrix, no perspective), the badge's clipped by its record.
 * A missing scene shows no art. The ground runs 2 px past the box so no violet edge of the face shows.
 */
function SceneArtLaid({ art: rec, tile }: { art: SceneArtRecord; tile: Size }) {
  const { missing } = useContext(PageContext);
  if (missing.has(rec.image)) return null;
  const record = imageOf(rec.image);
  const source = artBox(rec.image);
  const placed = artInTile(rec.image, tile);
  return (
    <div
      data-scene-art={rec.id}
      aria-hidden="true"
      className="absolute"
      style={{
        left: 0,
        top: 0,
        width: source.w,
        height: source.h,
        transformOrigin: "0 0",
        transform: `translate(${placed.x}px, ${placed.y}px) scale(${placed.s})`,
        ...(record.clip ? { clipPath: `path(evenodd, "${record.clip}")` } : {}),
      }}
    >
      <Flood paint={BOARD_DARK} className="absolute" style={{ inset: -2 }}>
        <Glows layers={[rec.glow]} />
      </Flood>
      <div className="absolute inset-0 overflow-hidden">
        <GlassArt id={ART_GLASS} box={rec.glass} />
        <div
          {...scope("dark")}
          className="absolute"
          style={{ left: rec.logo.at[0], top: rec.logo.at[1] }}
        >
          <Logo kind="horizontal" height={rec.logo.height} decorative />
        </div>
        {rec.texts.map((text, i) => (
          <div
            key={i}
            className="absolute flex flex-col"
            style={{
              left: text.x,
              ...(text.y === undefined ? { bottom: text.bottom } : { top: text.y }),
              ...(text.w === undefined ? {} : { width: text.w }),
              ...(text.gap === undefined ? {} : { gap: text.gap }),
            }}
          >
            {text.lines.map((line, j) => (
              <ArtLine key={j} line={line} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The scene piece's content, narrowed: a piece that is not a scene is a data error. */
function sceneContentOf(piece: PieceRecord): Extract<PieceContent, { kind: "scene" }> {
  if (piece.content.kind !== "scene")
    throw new RangeError(`orivilo-canvas: piece ${piece.id} is not a scene`);
  return piece.content;
}

/** The left phone of the two-phones picture, centred in a tile, with its live board screen in the display (frame F36). */
function PhonesPicture({ tile, flood, crop }: { tile: Size; flood: Paint; crop: PhoneCrop }) {
  const m = useMessages();
  const { missing, fail } = useContext(PageContext);
  const record = imageOf("scene-two-phones");
  const device = record.devices?.[0];
  if (!device) throw new RangeError("orivilo-canvas: scene-two-phones has no devices");
  const view = phoneView(tile, { w: record.width, h: record.height }, device, crop);
  return (
    <Flood
      paint={flood}
      className="relative overflow-hidden rounded-media"
      style={{ width: tile.w, height: tile.h }}
      data-photo="scene-two-phones"
    >
      {missing.has("scene-two-phones") ? (
        <MissingLabel id="scene-two-phones" paint={flood} />
      ) : (
        <>
          <img
            src={record.file}
            width={record.width}
            height={record.height}
            alt={copyOf(m, "image.alt.scene-two-phones")}
            loading="lazy"
            decoding="async"
            className="absolute max-w-none"
            style={{
              left: view.picture.x,
              top: view.picture.y,
              width: view.picture.w,
              height: view.picture.h,
            }}
            onError={() => fail("scene-two-phones")}
          />
          <FrameSlot
            id="F36"
            style={{
              left: view.screen.x,
              top: view.screen.y,
              width: view.screen.w,
              height: view.screen.h,
              borderRadius: view.radius,
            }}
          >
            <PhoneBoardFrame view={view} mode={liveFrame("F36").mode} />
          </FrameSlot>
        </>
      )}
    </Flood>
  );
}

/** Page 36: seven tiles, each a crop of its record with its art laid on, and no word (design D-36). */
function Glance({ page }: { page: BookPageRecord }) {
  const { tiles } = contentOf(page, "glance");
  return (
    <>
      {tiles.map((tile) => {
        const size = { w: fx(tile.box.w), h: fy(tile.box.h) };
        const show = tile.show;
        if ("scene" in show) {
          const rec = SCENE_ART[show.scene];
          return (
            <div key={tile.id} data-tile={tile.id} className="absolute" style={placeBox(tile.box)}>
              <Photo id={rec.image} size={size} flood={tile.flood} className="rounded-media">
                <SceneArtLaid art={rec} tile={size} />
              </Photo>
            </div>
          );
        }
        if ("piece" in show) {
          const piece = pieceOf(show.piece);
          return (
            <div key={tile.id} data-tile={tile.id} className="absolute" style={placeBox(tile.box)}>
              <Scene piece={piece} content={sceneContentOf(piece)} size={size} />
            </div>
          );
        }
        if ("phones" in show) {
          return (
            <div key={tile.id} data-tile={tile.id} className="absolute" style={placeBox(tile.box)}>
              <PhonesPicture tile={size} flood={tile.flood} crop={{ centre: show.phones.height }} />
            </div>
          );
        }
        if ("glass" in show) {
          const g = show.glass;
          return (
            <TileBox key={tile.id} id={tile.id} box={tile.box} flood={tile.flood} glow={tile.glow}>
              <GlassArt
                id={g.id}
                box={{
                  x: fx(g.box.x - tile.box.x),
                  y: fy(g.box.y - tile.box.y),
                  w: fx(g.box.w),
                  h: fy(g.box.h),
                }}
              />
            </TileBox>
          );
        }
        return (
          <TileBox key={tile.id} id={tile.id} box={tile.box} flood={tile.flood} glow={tile.glow}>
            <div className="absolute inset-0 flex items-center justify-center">
              <AppTile side={fx(0.086)} />
            </div>
          </TileBox>
        );
      })}
    </>
  );
}

/**
 * Where the two notes' column begins, as a share of the page's height (design D-37 gives .688). A Thai first note is
 * two body lines, so the column's second note ends 0.3 px inside the body's .888 at .688: a font or a renderer that
 * sets Thai a hair taller would cross it. Thai begins .004 (3.2 px) higher, so the column ends 3.5 px inside; English
 * keeps the design's .688, where its second note begins at .767 and ends well inside.
 */
const KEY_NOTES_TOP = { en: 0.688, th: 0.684 } as const;

/** Page 37: the key visual over glass, two notes under it (design D-37). */
function KeyVisual({ page }: { page: BookPageRecord }) {
  const { eyebrow, heading, lead, notes } = contentOf(page, "keyvisual");
  const locale = useLocale();
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={eyebrow} />
      </div>
      {/* The heading and the lead are one column, so the lead follows the heading's own foot: a Thai heading of two
          taller lines pushes it down and keeps the English gap of .03425 (27.4 page px), ORV-329 S3-4. */}
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.175) }}>
        <ArtLine line={heading} />
        <div style={{ width: fx(0.29), marginTop: fy(0.03425) }}>
          <ArtLine line={lead} />
        </div>
      </div>
      {/* The two notes are one column from .688 with the design's .019 top padding and no gap: the first is at
          least as tall as the sheet's .767 less .688, so the second begins at .767 in English, and a Thai
          first note of two lines pushes it down, so that the column ends inside the body's .888 in both. */}
      <div
        className="absolute flex flex-col"
        data-key-notes=""
        style={{ left: fx(0.04), top: fy(KEY_NOTES_TOP[locale]), width: fx(0.27) }}
      >
        {notes.map((note, i) => (
          <div
            key={i}
            {...scope(RULE_ON_INK.mode)}
            data-note=""
            className="border-t"
            style={{
              borderColor: tokenVar(RULE_ON_INK.token),
              paddingTop: fy(0.019),
              minHeight: i === 0 ? fy(0.767 - 0.688) : undefined,
            }}
          >
            <ArtLine line={note.title} />
            <ArtLine line={note.text} />
          </div>
        ))}
      </div>
    </>
  );
}

/** Page 38: the glass table with its computed values beside the frame of the board (design D-38). */
function GlassPage({ page }: { page: BookPageRecord }) {
  const { eyebrow, title, rows, note, frame, caption } = contentOf(page, "glass");
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.134) }}>
        <ArtLine line={eyebrow} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.181) }}>
        <ArtLine line={title} />
      </div>
      <SpecTable rows={rows} x={0.04} y={0.275} w={0.3} labelW={0.126} rule={RULE_ON_INK} />
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.584), width: fx(0.3) }}>
        <ArtLine line={note} />
      </div>
      <div
        {...scope("dark")}
        data-glass-frame=""
        className="absolute overflow-hidden rounded-media"
        style={placeBox(frame)}
      >
        <FrameSlot id="F38" style={{ inset: 0 }}>
          <GlassBoard />
        </FrameSlot>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-media border border-surface-hover"
        />
      </div>
      <div className="absolute" style={{ left: fx(frame.x), top: fy(0.84), width: fx(frame.w) }}>
        <ArtLine line={caption} />
      </div>
    </>
  );
}

/** Page 39: four tiles on ink, three of them with a live frame: the notification, the tab bar and the command sheet (design D-39). */
function Moments({ page }: { page: BookPageRecord }) {
  const { tiles, caption } = contentOf(page, "moments");
  const inside = (box: Box, tile: Box): CSSProperties => ({
    left: fx(box.x - tile.x),
    top: fy(box.y - tile.y),
    width: fx(box.w),
    height: fy(box.h),
  });
  return (
    <>
      {tiles.map((tile) => (
        <TileBox key={tile.id} id={tile.id} box={tile.box} flood={tile.flood} glow={tile.glow}>
          {(tile.cards ?? []).map((card, i) => (
            <Flood
              key={i}
              paint={card.flood}
              aria-hidden="true"
              className="absolute"
              style={{ ...inside(card.box, tile.box), borderRadius: "0 0 18px 18px" }}
            />
          ))}
          {tile.id === "C" ? (
            <div className="absolute inset-0 flex items-center justify-center">
              <AppTile side={fx(0.11)} />
            </div>
          ) : null}
          {tile.id === "A" && tile.frame ? (
            <FrameSlot
              id="F39-A"
              className="rounded-container"
              style={inside(tile.frame, tile.box)}
            >
              <Notification />
            </FrameSlot>
          ) : null}
          {tile.id === "B" && tile.frame ? (
            <FrameSlot id="F39-B" style={inside(tile.frame, tile.box)}>
              <WindowTop />
            </FrameSlot>
          ) : null}
          {tile.id === "D" && tile.frame ? (
            <FrameSlot id="F39-D" style={inside(tile.frame, tile.box)}>
              <CommandSheet rows={tile.rows} onBoard={false} style={{ inset: 0, width: "auto" }} />
            </FrameSlot>
          ) : null}
        </TileBox>
      ))}
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.877) }}>
        <ArtLine line={caption} />
      </div>
    </>
  );
}

/** Pages 40 and 42: the window piece and the landing page, each one live frame, with its caption at the foot (design D-40, D-42). */
function ScreenPage({ page }: { page: BookPageRecord }) {
  const { frame, edge, piece, at: place, title, sub } = contentOf(page, "screen");
  const window = piece ? pieceOf(piece) : null;
  const size = { w: fx(frame.w), h: fy(frame.h) };
  let inner: ReactNode;
  if (window && window.content.kind === "window") {
    // The window piece: the browser from `inset` of the tile's width, `span` times as wide, bleeding off the end.
    const c = window.content;
    const width = size.w * c.span;
    inner = (
      <Flood paint={window.flood} className="relative size-full">
        <FrameSlot
          id="F40"
          style={{
            left: size.w * c.inset,
            top: size.w * c.inset,
            width,
            height: (width * c.design.h) / c.design.w,
          }}
        >
          <BrowserWindow design={c.design} />
        </FrameSlot>
      </Flood>
    );
  } else {
    inner = (
      <FrameSlot id="F42" style={{ inset: 0 }}>
        <LivePage id="landing" />
      </FrameSlot>
    );
  }
  return (
    <>
      <div
        {...scope("dark")}
        data-screen-frame=""
        className="absolute overflow-hidden rounded-media"
        style={placeBox(frame)}
      >
        {inner}
        {edge ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-media border border-surface-hover"
          />
        ) : null}
      </div>
      <div
        className="absolute flex flex-col"
        style={{ left: fx(place[0]), top: fy(place[1]), width: fx(0.5) }}
      >
        <ArtLine line={title} />
        <ArtLine line={sub} />
      </div>
    </>
  );
}

/** Page 41: the two-phones picture full bleed, a live screen on each phone, two captions and the note (design D-41). */
function TwoPhones({ page }: { page: BookPageRecord }) {
  const { blocks, note } = contentOf(page, "phones");
  const { missing } = useContext(PageContext);
  const record = imageOf("scene-two-phones");
  const devices = record.devices;
  if (!devices) throw new RangeError("orivilo-canvas: scene-two-phones has no devices");
  const gone = missing.has("scene-two-phones");
  const rule = TEXT_ON_DARK_2;
  return (
    <>
      <div className="absolute inset-0">
        <Photo id="scene-two-phones" size={PAGE} flood={page.ground} missingAt="page" />
      </div>
      {gone
        ? null
        : devices.map((device, i) => {
            const view = phoneView(PAGE, { w: record.width, h: record.height }, device, "whole");
            return (
              <FrameSlot
                key={i}
                id={i === 0 ? "F41-L" : "F41-R"}
                style={{
                  left: view.screen.x,
                  top: view.screen.y,
                  width: view.screen.w,
                  height: view.screen.h,
                  borderRadius: view.radius,
                }}
              >
                {i === 0 ? (
                  <PhoneBoardFrame view={view} mode={liveFrame("F41-L").mode} />
                ) : (
                  <HomeFrame view={view} />
                )}
              </FrameSlot>
            );
          })}
      {blocks.map((block, i) => (
        <CaptionBlock
          key={i}
          box={block.box}
          rule={rule}
          title={block.title}
          label={block.text}
          hideLabel={gone}
        />
      ))}
      {gone ? null : (
        <div className="absolute" style={{ left: fx(0.04), top: fy(0.881), width: fx(0.7) }}>
          <ArtLine line={note} />
        </div>
      )}
    </>
  );
}

/** Pages 43, 44 and 48: a blank scene full bleed, its art on the measured face, a caption block (design D-43). */
function ScenePage({ page }: { page: BookPageRecord }) {
  const { art: id, block, title, label } = contentOf(page, "scene");
  const rec = SCENE_ART[id];
  const { missing } = useContext(PageContext);
  return (
    <>
      <div className="absolute inset-0">
        <Photo id={rec.image} size={PAGE} flood={page.ground} missingAt="page">
          <SceneArtLaid art={rec} tile={PAGE} />
        </Photo>
      </div>
      <CaptionBlock
        box={block}
        rule={TEXT_ON_DARK_2}
        title={title}
        label={label}
        hideLabel={missing.has(rec.image)}
      />
    </>
  );
}

/** Page 45: the brand photograph and the share card, each with its caption on its own start edge (design D-45). */
function PhotoShare({ page }: { page: BookPageRecord }) {
  const { photo, photoTitle, photoSub, card, cardTitle, cardSub } = contentOf(page, "pair");
  const share = pieceOf("share");
  if (share.content.kind !== "share") throw new RangeError("orivilo-canvas: no share piece");
  return (
    <>
      <div className="absolute" style={placeBox(photo)}>
        <Photo
          id="brand-hero"
          size={{ w: fx(photo.w), h: fy(photo.h) }}
          flood={pieceOf("hero").flood}
          focus={[50, 34]}
          className="rounded-media"
        />
      </div>
      <div
        className="absolute flex flex-col"
        style={{ left: fx(photo.x), top: fy(0.768), width: fx(0.22) }}
      >
        <ArtLine line={photoTitle} />
        <ArtLine line={photoSub} />
      </div>
      <div
        data-share-card=""
        className="absolute"
        style={{
          left: fx(card.x),
          top: fy(card.y),
          width: share.content.card.max,
          transform: `scale(${card.scale})`,
          transformOrigin: "0 0",
        }}
      >
        <ShareCard content={share.content} width={share.content.card.max} />
      </div>
      <div
        className="absolute flex flex-col"
        style={{ left: fx(card.x), top: fy(0.787), width: fx(0.419) }}
      >
        <ArtLine line={cardTitle} />
        <ArtLine line={cardSub} />
      </div>
    </>
  );
}

/** Page 46: two scenes, each filling a half of the page, square at the edges and at the seam (design D-46). */
function Print({ page }: { page: BookPageRecord }) {
  const { halves } = contentOf(page, "print");
  const half = { w: PAGE.w / 2, h: PAGE.h };
  return (
    <>
      {halves.map((h, i) => {
        const piece = pieceOf(h.piece);
        return (
          <div
            key={h.piece}
            data-print-half={h.piece}
            className="absolute"
            style={{ left: i * half.w, top: 0, width: half.w, height: half.h }}
          >
            <Scene piece={piece} content={sceneContentOf(piece)} size={half} square />
          </div>
        );
      })}
      {halves.map((h, i) => (
        <div
          key={h.piece}
          className="absolute flex flex-col gap-1"
          style={{ left: fx(i === 0 ? 0.04 : 0.54), top: fy(0.128), width: fx(0.42) }}
        >
          <ArtLine line={h.title} />
          <ArtLine line={h.sub} />
        </div>
      ))}
    </>
  );
}

/** Page 47: five drawn pieces over glass, the later on top (design D-47). Nothing here is a photograph. */
function Stationery({ page }: { page: BookPageRecord }) {
  const { pieces, caption } = contentOf(page, "stationery");
  const piece = (id: StationeryPiece["id"]) => {
    const found = pieces.find((p) => p.id === id);
    if (!found) throw new RangeError(`orivilo-canvas: no stationery piece ${id}`);
    return found;
  };
  /** A part of a piece at a page position, written relative to the piece's own box. */
  const at0 = (p: StationeryPiece, x: number, y: number): CSSProperties => ({
    left: fx(x - p.box.x),
    top: fy(y - p.box.y),
  });
  const piecePx = (p: StationeryPiece, box: Box): Box => ({
    x: fx(box.x - p.box.x),
    y: fy(box.y - p.box.y),
    w: fx(box.w),
    h: fy(box.h),
  });
  const shell = (p: StationeryPiece, children: ReactNode, radius = "") => (
    <Flood
      key={p.id}
      paint={p.flood}
      data-piece-id={p.id}
      aria-hidden="true"
      className={cx("absolute overflow-hidden shadow-overlay", radius)}
      style={placeBox(p.box)}
    >
      {p.glow ? <Glows layers={[p.glow]} /> : null}
      {children}
    </Flood>
  );
  const mark = (
    p: StationeryPiece,
    mode: Mode,
    x: number,
    y: number,
    height: number,
    kind: "mark" | "horizontal" | "wordmark",
  ) => (
    <div {...scope(mode)} className="absolute" style={at0(p, x, y)}>
      <Logo kind={kind} height={height} decorative />
    </div>
  );
  const envelope = piece("envelope");
  const letterhead = piece("letterhead");
  const front = piece("front");
  const notebook = piece("notebook");
  const back = piece("back");
  return (
    <>
      {shell(
        envelope,
        <>
          <div className="absolute" style={at0(envelope, 0.086, 0.198)}>
            <ArtLine line={lineOf({ data: ADDRESS }, { style: "code-md" }, TEXT_ON_DARK)} />
          </div>
          {mark(envelope, "dark", 0.084, 0.324, 170, "wordmark")}
        </>,
      )}
      {shell(
        letterhead,
        <>
          {mark(letterhead, "light", 0.488, 0.301, 43, "mark")}
          {mark(letterhead, "light", 0.318, 0.704, 53, "wordmark")}
        </>,
      )}
      {shell(
        front,
        <>
          {front.glass ? (
            <GlassArt id={front.glass.id} box={piecePx(front, front.glass.box)} />
          ) : null}
          {mark(front, "dark", 0.614, 0.325, 21, "horizontal")}
        </>,
      )}
      {shell(
        notebook,
        <>
          {notebook.glass ? (
            <GlassArt id={notebook.glass.id} box={piecePx(notebook, notebook.glass.box)} />
          ) : null}
          {mark(notebook, "dark", 0.615, 0.768, 19, "horizontal")}
        </>,
        "rounded-check",
      )}
      {shell(
        back,
        <>
          {mark(back, "light", 0.864, 0.342, 28, "mark")}
          <div {...scope("light")} className="absolute" style={at0(back, 0.724, 0.439)}>
            <ArtLine
              line={lineOf(
                { copy: "book.stationery.workspace" },
                { style: "label-sm" },
                TEXT_ON_LIGHT,
              )}
            />
            <ArtLine line={lineOf({ data: ADDRESS }, { style: "code-md" }, TEXT_ON_LIGHT_2)} />
          </div>
        </>,
      )}
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.877) }}>
        <ArtLine line={caption} />
      </div>
    </>
  );
}

/** Page 49: sixteen glyphs of the product's set in a 4 x 4 grid beside a table of its facts (design D-49). */
function IconsPage({ page }: { page: BookPageRecord }) {
  const { title, glyphs, table, note } = contentOf(page, "icons");
  const xs = [0.04, 0.151, 0.261, 0.372];
  const ys = [0.164, 0.341, 0.518, 0.694];
  return (
    <>
      <div data-icon-grid="" {...scope("dark")}>
        {glyphs.map((name, i) => {
          const Glyph = ICON_BY_NAME[name];
          return (
            <div
              key={name}
              data-glyph={name}
              className="absolute flex items-center justify-center rounded-tile border border-surface-hover bg-surface-card text-text-primary"
              style={{
                left: fx(at(xs, i % 4)),
                top: fy(at(ys, Math.floor(i / 4))),
                width: fx(0.099),
                height: fy(0.158),
              }}
            >
              <Glyph style={{ width: 42, height: 42 }} />
            </div>
          );
        })}
      </div>
      <div className="absolute" style={{ left: fx(0.53), top: fy(0.317) }}>
        <ArtLine line={title} />
      </div>
      <SpecTable rows={table} x={0.53} y={0.411} w={0.34} labelW={0.143} rule={RULE_ON_INK} />
      <div className="absolute" style={{ left: fx(0.53), top: fy(0.646), width: fx(0.38) }}>
        <ArtLine line={note} />
      </div>
    </>
  );
}

/** The view box of page 50's arcs and their common centre (design D-50). */
const MOTION_VIEW = { box: 476, origin: 22, centre: 260, arc: 32, dot: 4 } as const;

/**
 * Page 50: a list of the three times and two rules, and three arcs. Each arc starts at twelve o'clock and sweeps
 * clockwise by its duration in degrees, the duration read from its token; the arc's end and its label follow.
 */
function Motion({ page }: { page: BookPageRecord }) {
  const { title, lead, items, arcs } = contentOf(page, "motion");
  const side = fx(0.45);
  const px = (v: number) => ((v - MOTION_VIEW.origin) / MOTION_VIEW.box) * side;
  const { centre } = MOTION_VIEW;
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={title} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.187), width: fx(0.3) }}>
        <ArtLine line={lead} />
      </div>
      <div
        className="absolute"
        data-motion-list=""
        style={{ left: fx(0.04), top: fy(0.276), width: fx(0.37) }}
      >
        {items.map((item, i) => (
          <div
            key={i}
            {...scope(RULE_ON_INK.mode)}
            className="border-t"
            style={{
              borderColor: tokenVar(RULE_ON_INK.token),
              paddingTop: fy(0.022),
              paddingBottom: fy(0.018),
            }}
          >
            <ArtLine line={item.title} />
            <ArtLine line={item.text} />
          </div>
        ))}
      </div>
      <div
        aria-hidden="true"
        data-motion-arcs=""
        className="absolute"
        style={{ left: fx(0.5), top: fy(0.128), width: side, height: side }}
      >
        <svg
          viewBox={`${MOTION_VIEW.origin} ${MOTION_VIEW.origin} ${MOTION_VIEW.box} ${MOTION_VIEW.box}`}
          width={side}
          height={side}
        >
          {arcs.map((arc) => {
            const sweep = durationMs(arc.duration);
            const t = (sweep * Math.PI) / 180;
            const end: Pt = [centre + arc.radius * Math.sin(t), centre - arc.radius * Math.cos(t)];
            return (
              <g key={arc.duration} {...scope(arc.ink.mode)}>
                <path
                  data-arc={sweep}
                  data-end={end.join(",")}
                  d={`M ${centre} ${centre - arc.radius} A ${arc.radius} ${arc.radius} 0 ${sweep > 180 ? 1 : 0} 1 ${end[0]} ${end[1]}`}
                  fill="none"
                  strokeWidth={MOTION_VIEW.arc}
                  strokeLinecap="round"
                  style={{ stroke: tokenVar(arc.ink.token) }}
                />
                <g {...scope(arc.dot.mode)}>
                  <circle
                    cx={centre}
                    cy={centre - arc.radius}
                    r={MOTION_VIEW.dot}
                    style={{ fill: tokenVar(arc.dot.token) }}
                  />
                </g>
              </g>
            );
          })}
        </svg>
        {arcs.map((arc) => {
          const sweep = durationMs(arc.duration);
          const t = (sweep * Math.PI) / 180;
          return (
            <span
              key={arc.duration}
              {...scope(arc.label.mode)}
              data-arc-label={sweep}
              className="absolute -translate-x-1/2 -translate-y-1/2 font-body text-label-md"
              style={{
                left: px(centre + arc.radius * Math.sin(t)),
                top: px(centre - arc.radius * Math.cos(t)),
                color: tokenVar(arc.label.token),
              }}
            >
              {sweep}
            </span>
          );
        })}
        <span
          {...scope("dark")}
          className="absolute -translate-x-1/2 -translate-y-1/2 font-mono text-code-md"
          style={{ left: px(centre), top: px(centre), color: tokenVar(VIOLET_ON_INK.token) }}
        >
          ms
        </span>
      </div>
    </>
  );
}

/** Page 51: four checks that have not run, drawn as open loops, and only the two items a record backs (design D-51). */
function OpenChecks({ page }: { page: BookPageRecord }) {
  const m = useMessages();
  const { title, lead, checks, tested } = contentOf(page, "checks");
  const xs = [0.04, 0.276, 0.512, 0.748];
  // The two sentences are one paragraph, so neither label can be dropped with the other.
  const paragraph: ArtText = {
    ...at(lead, 0),
    text: { data: lead.map((line) => textOf(m, line.text)).join(" ") },
  };
  return (
    <>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.128) }}>
        <ArtLine line={title} />
      </div>
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.227), width: fx(0.92) }}>
        <ArtLine line={paragraph} />
      </div>
      {checks.map((check, i) => (
        <div key={i} data-open-check={i + 1}>
          <div
            className="absolute flex items-center justify-center"
            style={{ left: fx(at(xs, i)), top: fy(0.32), width: fx(0.13), height: fy(0.208) }}
          >
            <DrawnMark
              ring={RING_110}
              dotRadius={null}
              ringPaint={DISABLED_RING}
              stroke={16}
              size={fx(0.13)}
              style={{ position: "absolute", inset: 0 }}
            />
            <ArtLine line={check.numeral} />
          </div>
          <div
            className="absolute"
            style={{ left: fx(at(xs, i)), top: fy(0.55), width: fx(0.212) }}
          >
            <ArtLine line={check.name} />
          </div>
        </div>
      ))}
      <div
        {...scope(RULE_ON_PAPER.mode)}
        className="absolute border-t"
        style={{
          left: fx(0.04),
          top: fy(0.764),
          width: fx(0.92),
          borderColor: tokenVar(RULE_ON_PAPER.token),
        }}
      />
      <div className="absolute" style={{ left: fx(0.04), top: fy(0.785) }}>
        <ArtLine line={tested.label} />
      </div>
      {tested.items.map((item, i) => (
        <div
          key={i}
          data-tested-item=""
          className="absolute flex items-center gap-2"
          style={{ left: fx(at(xs, i)), top: fy(0.823), width: fx(0.212) }}
        >
          <Flood paint={VIOLET} className="size-3.5 shrink-0 rounded-round" aria-hidden="true" />
          <ArtLine line={item} />
        </div>
      ))}
    </>
  );
}

/** One brandbook page at 1280 x 800: its ground, glows and glass, its layout, then the furniture rows. */
function BookPageArt({ n }: { n: number }) {
  const page = bookPage(n);
  const { size } = BOOK_FRAME;
  const body = (() => {
    switch (page.layout) {
      case "cover":
        return <Cover page={page} />;
      case "contents":
        return <Contents page={page} />;
      case "section":
        return <Section page={page} />;
      case "essence":
        return <Essence page={page} />;
      case "panels":
        return <NamePanels page={page} />;
      case "market":
        return <Market page={page} />;
      case "positioning":
        return <Positioning page={page} />;
      case "audience":
        return <Audience page={page} />;
      case "vision":
        return <Vision page={page} />;
      case "quadrants":
        return <Quadrants page={page} />;
      case "personality":
        return <Personality page={page} />;
      case "voice":
        return <Voice page={page} />;
      case "messages":
        return <Messages_ page={page} />;
      case "idea":
        return <Idea page={page} />;
      case "primary":
        return <Primary page={page} />;
      case "versions":
        return <Versions page={page} />;
      case "grounds":
        return <GroundsPage page={page} />;
      case "construction":
        return <Blueprint page={page} />;
      case "clearspace":
        return <ClearSpace page={page} />;
      case "sizes":
        return <Sizes page={page} />;
      case "misuse":
        return <Misuse page={page} />;
      case "history":
        return <History page={page} />;
      case "appicon":
        return <AppIcon page={page} />;
      case "dot":
        return <DotSteps page={page} />;
      case "proportion":
        return <Proportion page={page} />;
      case "why":
        return <WhyColours page={page} />;
      case "contrast":
        return <ContrastPairs page={page} />;
      case "darkset":
        return <DarkSet page={page} />;
      case "rules":
        return <ColourRules page={page} />;
      case "scale":
        return <ScaleTable page={page} />;
      case "thailatin":
        return <ThaiLatin page={page} />;
      case "glance":
        return <Glance page={page} />;
      case "keyvisual":
        return <KeyVisual page={page} />;
      case "glass":
        return <GlassPage page={page} />;
      case "moments":
        return <Moments page={page} />;
      case "screen":
        return <ScreenPage page={page} />;
      case "phones":
        return <TwoPhones page={page} />;
      case "scene":
        return <ScenePage page={page} />;
      case "pair":
        return <PhotoShare page={page} />;
      case "print":
        return <Print page={page} />;
      case "stationery":
        return <Stationery page={page} />;
      case "icons":
        return <IconsPage page={page} />;
      case "motion":
        return <Motion page={page} />;
      case "checks":
        return <OpenChecks page={page} />;
    }
  })();
  return (
    <Flood
      paint={page.ground}
      className="relative overflow-hidden"
      data-book-page={n}
      style={{ width: size.w, height: size.h }}
    >
      {page.panels ? <Panels panels={page.panels} /> : null}
      {page.glow ? <Glows layers={page.glow} /> : null}
      {page.glass ? <Glass placements={page.glass} /> : null}
      <FlushContext.Provider value>{body}</FlushContext.Provider>
      <FurnitureV16 page={page} />
    </Flood>
  );
}

// ---- the logo, type and palette pages of the previews

function LogoPage({ kind }: { kind: "mark" | "horizontal" | "onInk" }) {
  const dark = kind === "onInk";
  return (
    <Flood
      paint={dark ? INK : PAPER}
      className="flex items-center justify-center"
      style={{ width: BOARD_DESIGN.w, height: BOARD_DESIGN.h }}
    >
      <div {...scope(dark ? "dark" : "light")}>
        {kind === "mark" ? (
          <Logo kind="mark" height={460} decorative />
        ) : (
          <Logo kind="horizontal" height={kind === "horizontal" ? 220 : 200} decorative />
        )}
      </div>
    </Flood>
  );
}

function TypeSpecimen({ kind }: { kind: "latin" | "thai" }) {
  const m = useMessages();
  const latin = kind === "latin";
  const { face, glyphs, alphabet, tagline } = TYPE_SPECIMEN[kind];
  return (
    <Flood
      paint={PAPER}
      className="flex flex-col justify-between"
      style={{ width: BOARD_DESIGN.w, height: BOARD_DESIGN.h, padding: 80 }}
    >
      <div {...scope("light")} className="flex flex-col gap-6 text-text-primary">
        <p className="m-0 font-mono text-code-md text-text-secondary">{face}</p>
        <p
          className="m-0 font-display"
          style={{
            fontSize: "calc(var(--ds-type-display-lg-font-size) * 4.2)",
            lineHeight: "var(--ds-type-display-lg-line-height)",
          }}
          lang={latin ? "en" : "th"}
        >
          {glyphs}
        </p>
      </div>
      <div {...scope("light")} className="flex flex-col gap-4 text-text-primary">
        <p className="m-0 font-body text-body-lg" lang={latin ? "en" : "th"}>
          {alphabet}
        </p>
        <p className="m-0 font-display text-heading-md" lang={latin ? "en" : "th"}>
          {tagline}
        </p>
        <p className="m-0 font-body text-body-md text-text-secondary">
          {latin ? m.orvCanvas.preview.latin : m.orvCanvas.preview.thaiNote}
        </p>
      </div>
    </Flood>
  );
}

function PaletteSpecimen({ which }: { which: "all" | PaletteId }) {
  const m = useMessages();
  const ids: readonly PaletteId[] = which === "all" ? PALETTE.map((p) => p.id) : [which];
  const modeOf = (id: PaletteId): Mode => (id === "violet" || id === "ink" ? "dark" : "light");
  return (
    <div className="flex" style={{ width: BOARD_DESIGN.w, height: BOARD_DESIGN.h, gap: 3 }}>
      {ids.map((id) => {
        const entry = paletteOf(id);
        return (
          <div
            key={id}
            {...scope(modeOf(id))}
            data-swatch={id}
            className="flex min-w-0 flex-1 flex-col justify-between border border-surface-hover text-text-primary"
            style={{ background: entry.hex, padding: 40 }}
          >
            <div className="flex flex-col gap-2 font-body">
              <span className="font-display text-display-md">{copyOf(m, entry.name)}</span>
              <span className="font-mono text-heading-sm">{entry.hex}</span>
            </div>
            <span className="font-body text-body-md">{copyOf(m, entry.role)}</span>
          </div>
        );
      })}
    </div>
  );
}

// ---- node bodies

const MUTED = "m-0 font-body text-body-xs text-text-secondary";

type RowsBody = Extract<BodyRecord, { kind: "rows" }>;

function Rows({ body }: { body: RowsBody }) {
  const m = useMessages();
  const locale = useLocale();
  const head = body.head;
  const headText = head ? textOf(m, head.text) : "";
  const sub = head?.sub ? textOf(m, head.sub) : null;
  const headBlock = head ? (
    <div className="flex flex-col gap-1">
      <p className={cx("m-0 text-text-primary", STYLE_CLASS[head.style])} lang={langOf(headText)}>
        {headText}
      </p>
      {sub ? (
        <p className="m-0 font-body text-body-sm text-text-secondary" lang={langOf(sub)}>
          {sub}
        </p>
      ) : null}
    </div>
  ) : null;
  const note = body.note ? <p className={MUTED}>{copyOf(m, body.note)}</p> : null;
  const name = (row: RowRecord) => textOf(m, row.name);
  switch (body.look) {
    case "plain":
      return headBlock;
    case "pairs":
      return (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {body.rows.map((row) => (
            <li key={row.id} className="flex flex-col">
              <span className="font-body text-label-md text-text-primary">{name(row)}</span>
              <span className="font-body text-body-sm text-text-secondary">
                {row.value ? textOf(m, row.value) : null}
              </span>
            </li>
          ))}
        </ul>
      );
    case "bars":
      return (
        <div className="flex flex-col gap-2">
          <ul className="m-0 grid list-none grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 p-0">
            {body.rows.map((row) => (
              <li key={row.id} className="col-span-3 grid grid-cols-subgrid items-center">
                <span className="font-body text-label-md text-text-primary">{name(row)}</span>
                <div
                  aria-hidden="true"
                  className="h-1.5 overflow-hidden rounded-round bg-surface-sunken"
                >
                  <div
                    className="h-full rounded-round bg-text-primary"
                    style={{ width: `${row.number ?? 0}%` }}
                  />
                </div>
                <span className="font-mono text-code-md text-text-secondary">
                  {formatNumber(row.number ?? 0, locale)}
                </span>
              </li>
            ))}
          </ul>
          {note}
        </div>
      );
    case "chips":
      return (
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          {body.rows.map((row) => (
            <li
              key={row.id}
              className="inline-flex items-center gap-1 rounded-check bg-surface-sunken px-2 py-0.5 font-body text-label-sm text-text-primary"
            >
              <CloseIcon className="size-3 text-text-secondary" aria-hidden="true" />
              {name(row)}
            </li>
          ))}
        </ul>
      );
    case "attributes":
      return (
        <dl className="m-0 flex flex-col gap-2.5">
          {body.rows.map((row) => (
            <div key={row.id} className="flex flex-col">
              <dt className="font-body text-label-sm text-text-secondary">{name(row)}</dt>
              <dd className="m-0 font-body text-body-sm text-text-primary">
                {row.value ? textOf(m, row.value) : null}
              </dd>
            </div>
          ))}
        </dl>
      );
    case "named":
      return (
        <div className="flex flex-col gap-3">
          {headBlock}
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {body.rows.map((row) => (
              <li key={row.id} className="flex items-baseline gap-3">
                <span className="w-8 shrink-0 font-mono text-code-md text-text-brand">
                  {row.key}
                </span>
                <span className="font-body text-body-sm text-text-secondary">{name(row)}</span>
              </li>
            ))}
          </ul>
        </div>
      );
    case "reasons":
      return (
        <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
          {body.rows.map((row) => (
            <li key={row.id} className="flex items-start gap-3">
              <span className="flex h-6 items-center font-display text-heading-sm text-text-brand">
                {row.key}
              </span>
              <span className="font-body text-body-sm text-text-primary">{name(row)}</span>
            </li>
          ))}
        </ol>
      );
    case "versions": {
      // Every strip takes the widest row's width, so the three keys start on one edge (ORV-329 S2-2).
      const most = Math.max(0, ...body.rows.map((r) => r.colours?.length ?? 0));
      return (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {body.rows.map((row) => (
            <li key={row.id} className="flex items-center gap-2">
              <span className="flex shrink-0" style={{ width: most * 10 }} aria-hidden="true">
                {(row.colours ?? []).map((hex, i) => (
                  <span
                    key={i}
                    className="border border-surface-sunken"
                    style={{ width: 10, height: 24, background: hex }}
                  />
                ))}
              </span>
              <span className="font-mono text-code-md text-text-primary">{row.key}</span>
              <span className="min-w-0 flex-1 font-body text-body-sm text-text-secondary">
                {name(row)}
              </span>
              {row.badge ? (
                <Badge variant="brand" size="sm">
                  {m.orvCanvas.inUse}
                </Badge>
              ) : null}
            </li>
          ))}
        </ul>
      );
    }
    case "segments": {
      const summary = body.rows.map((row) => `${name(row)} ${row.number ?? 0}`).join(", ");
      return (
        <div className="flex flex-col gap-2">
          <div role="img" aria-label={summary} className="flex" style={{ height: 36, gap: 2 }}>
            {body.rows.map((row) => (
              <span
                key={row.id}
                className="border border-surface-sunken"
                style={{
                  flexGrow: row.number ?? 0,
                  flexBasis: 0,
                  background: row.palette ? paletteOf(row.palette).hex : undefined,
                }}
              />
            ))}
          </div>
          {body.note ? (
            <p className="m-0 font-body text-body-sm text-text-secondary">{copyOf(m, body.note)}</p>
          ) : null}
        </div>
      );
    }
  }
}

function Quote({ body }: { body: Extract<BodyRecord, { kind: "quote" }> }) {
  const m = useMessages();
  const locale = useLocale();
  return (
    <div className={cx("flex flex-col", body.badges ? "gap-1.5" : "gap-2")}>
      <p
        className={cx(
          "m-0 font-body text-text-primary",
          body.size === "md" ? "text-body-md" : "text-body-lg",
        )}
        lang={body.lang}
      >
        {body.quote}
      </p>
      {body.gloss && body.lang !== locale ? (
        <p className={MUTED}>{`${m.orvCanvas.paraphrase}: ${copyOf(m, body.gloss)}`}</p>
      ) : null}
      {body.note ? <p className={MUTED}>{copyOf(m, body.note)}</p> : null}
      {body.badges ? (
        <div className="flex flex-wrap gap-2">
          {body.badges.map((key) => (
            <Badge key={key} size="sm">
              {copyOf(m, key)}
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function BoardBody({ board }: { board: BoardId }) {
  const m = useMessages();
  const record = BOARDS[board];
  return (
    <>
      <div className="ds-node__media">
        <ArtFrame design={BOARD_DESIGN} width={542}>
          <BoardArt board={board} />
        </ArtFrame>
      </div>
      <div className="flex items-center gap-2 px-2 py-1.5">
        <Badge size="sm">{copyOf(m, record.badge)}</Badge>
        <span className={MUTED}>{copyOf(m, record.line)}</span>
      </div>
    </>
  );
}

function BuildTile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="flex size-12 items-center justify-center rounded-media bg-surface-sunken">
        {children}
      </div>
      <span className="font-body text-body-xs text-text-secondary">{label}</span>
    </div>
  );
}

function LogoBody({
  part,
  note,
}: {
  part: "build" | "history" | "mark";
  note?: CopyKey | undefined;
}) {
  const m = useMessages();
  const { ring, dot } = GEOMETRY.mark;
  const operator = (glyph: string) => (
    <span aria-hidden="true" className="font-display text-heading-sm text-text-secondary">
      {glyph}
    </span>
  );
  if (part === "build") {
    return (
      <div className="flex items-start justify-between">
        <BuildTile label={m.orvCanvas.build.loop}>
          <svg viewBox="0 0 150 150" width={36} height={36} className="ds-logo" aria-hidden="true">
            <circle
              className="ds-logo__ring"
              cx={75}
              cy={77.5}
              r={52.5}
              fill="none"
              strokeWidth={RING_STROKE.master}
            />
          </svg>
        </BuildTile>
        {operator("−")}
        <BuildTile label="110°">
          <svg viewBox="0 0 150 150" width={36} height={36} className="ds-logo" aria-hidden="true">
            <path
              d={`M 75 77.5 L ${ring.start[0]} ${ring.start[1]} A 52.5 52.5 0 0 1 ${ring.end[0]} ${ring.end[1]} Z`}
              className="ds-logo__ring"
              strokeWidth={4}
              style={{ fill: tokenVar("text.brand") }}
            />
          </svg>
        </BuildTile>
        {operator("+")}
        <BuildTile label={m.orvCanvas.build.dot}>
          <svg viewBox="0 0 150 150" width={36} height={36} className="ds-logo" aria-hidden="true">
            <circle className="ds-logo__dot" cx={dot.cx} cy={dot.cy} r={DOT_RADIUS.master} />
          </svg>
        </BuildTile>
        {operator("=")}
        <BuildTile label={m.orvCanvas.build.mark}>
          <Logo kind="mark" height={36} decorative />
        </BuildTile>
      </div>
    );
  }
  if (part === "history") {
    const versions: { key: string; mark: ReactNode }[] = [
      {
        key: "v1.1",
        mark: (
          <DrawnMark
            ring={RING_80}
            dotRadius={15}
            dotFill={paletteOf("lime").hex}
            dotClass={false}
          />
        ),
      },
      { key: "v1.2", mark: <DrawnMark ring={RING_80} dotRadius={15} /> },
      { key: "v1.3", mark: <DrawnMark ring={RING_110} dotRadius={15} /> },
      { key: "v1.4", mark: <DrawnMark ring={RING_110} dotRadius={21} /> },
      {
        key: "v1.5",
        mark: (
          <span className="flex items-center justify-center rounded-control bg-surface-sunken">
            <Logo kind="mark" height={36} decorative />
          </span>
        ),
      },
    ];
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between">
          {versions.map((v) => (
            <div key={v.key} className="flex flex-col items-center gap-1">
              {v.mark}
              <span className="font-mono text-code-md text-text-secondary">{v.key}</span>
            </div>
          ))}
        </div>
        {note ? <p className={MUTED}>{copyOf(m, note)}</p> : null}
      </div>
    );
  }
  return (
    <>
      <div className="ds-node__media flex h-60 items-center justify-center bg-surface-sunken">
        <Logo kind="mark" height={160} />
      </div>
      <div className="flex h-16 items-center px-2">
        <Logo kind="horizontal" height={36} />
      </div>
    </>
  );
}

function PaletteBody() {
  const m = useMessages();
  const { palette } = useContext(PageContext);
  // The stage's form (`signin-stage-1` clause 12): the strip of swatches alone, at the design's
  // height, with no name, no hex and no line under it. Its 2 px gaps show the node's own ground.
  if (palette === "swatches") {
    return (
      <div className="ds-node__media flex bg-surface-sunken p-px" style={{ height: 120, gap: 2 }}>
        {PALETTE.map((entry) => (
          <div
            key={entry.id}
            data-swatch={entry.id}
            className="min-w-0 flex-1"
            style={{ background: entry.hex }}
          />
        ))}
      </div>
    );
  }
  const modeOf = (id: PaletteId): Mode => (id === "violet" || id === "ink" ? "dark" : "light");
  return (
    <>
      <div className="ds-node__media flex bg-surface-sunken p-px" style={{ height: 220, gap: 2 }}>
        {PALETTE.map((entry) => (
          <div
            key={entry.id}
            {...scope(modeOf(entry.id))}
            data-swatch={entry.id}
            className="flex min-w-0 flex-1 flex-col justify-end gap-1 p-1.5 text-text-primary"
            style={{ background: entry.hex }}
          >
            <span className="font-body text-label-sm [overflow-wrap:anywhere]">
              {copyOf(m, entry.name)}
            </span>
            <span className="font-mono text-body-xs whitespace-nowrap">{entry.hex}</span>
          </div>
        ))}
      </div>
      <p className={cx(MUTED, "px-2 py-2")}>{m.orvCanvas.palette.limeNote}</p>
    </>
  );
}

function ContrastBody({ rows }: { rows: readonly RowRecord[] }) {
  const m = useMessages();
  const locale = useLocale();
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {rows.map((row) => (
        <li key={row.id} className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex items-center justify-center rounded-control border border-surface-sunken font-display text-label-md"
            style={{
              width: 44,
              height: 32,
              color: row.pair?.fg,
              background: row.pair?.bg,
            }}
          >
            Aa
          </span>
          <span className="flex-1 font-body text-body-sm text-text-primary">
            {textOf(m, row.name)}
          </span>
          <span className="font-display text-heading-sm text-text-primary">
            {`${formatNumber(row.number ?? 0, locale)} : 1`}
          </span>
        </li>
      ))}
    </ul>
  );
}

function DemoBody({ body }: { body: Extract<BodyRecord, { kind: "demo" }> }) {
  const m = useMessages();
  const { missing } = useContext(PageContext);
  const record = imageOf(body.image);
  const width = 342;
  const size = { w: width, h: Math.round((width * record.height) / record.width) };
  return (
    <>
      <div className="ds-node__media relative">
        <Photo id={body.image} size={size} flood={PAPER} />
        <div className="absolute" style={{ left: 8, top: 8 }}>
          <Badge variant="warning" size="sm">
            {m.orvCanvas.demo.badge}
          </Badge>
        </div>
        {/* A ring marks a spot on the picture, so a missing picture draws none (ORV-313 design D7). */}
        {missing.has(body.image)
          ? null
          : body.points.map((point) => (
              <span
                key={point.n}
                {...scope("light")}
                aria-hidden="true"
                data-demo-ring={point.n}
                // The photograph does not change with the mode, so its ring is the same light ring in
                // both modes (design D4): the dark mode's own border read 1.30 : 1 on the sweatshirt.
                className="absolute rounded-round ring-2 ring-surface-card"
                style={{
                  left: `${point.x}%`,
                  top: `${point.y}%`,
                  width: 22,
                  height: 22,
                  translate: "-50% -50%",
                }}
              >
                <span
                  {...scope("dark")}
                  className="flex size-full items-center justify-center rounded-round bg-surface-canvas text-text-primary"
                >
                  {/* The scope resets the type, so the numeral sets its own step inside it (ORV-290 row 31). */}
                  <span className="font-body text-label-sm leading-none tabular-nums">
                    {point.n}
                  </span>
                </span>
              </span>
            ))}
      </div>
      <ol data-demo-reads="" className="m-0 flex list-none gap-1 p-0 px-2 pt-2">
        {body.points.map((point) => (
          <li
            key={point.n}
            data-demo-point={point.n}
            className="flex min-w-0 flex-1 flex-col gap-1"
          >
            <span
              aria-hidden="true"
              className="border border-surface-sunken"
              style={{ height: 20, background: point.hex }}
            />
            <span className="flex items-baseline gap-1 font-body text-label-sm leading-none tabular-nums whitespace-nowrap">
              <span className="text-text-secondary">{point.n}</span>
              <span className="text-text-primary">{point.hex}</span>
            </span>
            <span className="truncate font-body text-body-xs text-text-secondary">
              {copyOf(m, "demo.near", { name: copyOf(m, paletteOf(point.palette).name) })}
            </span>
          </li>
        ))}
      </ol>
      <p className={cx(MUTED, "px-2 py-2")}>{m.orvCanvas.demo.note}</p>
    </>
  );
}

function BookStack({ part }: { part: BookPart }) {
  const edge = "h-1.5 rounded-t-media bg-surface-sunken";
  return (
    <div className="flex flex-col">
      <div className={cx(edge, "mx-4")} aria-hidden="true" />
      <div className={cx(edge, "mx-2")} aria-hidden="true" />
      <div className="ds-node__media">
        <ArtFrame design={BOARD_DESIGN} width={342}>
          <BookPageArt n={firstPageOf(part)} />
        </ArtFrame>
      </div>
    </div>
  );
}

/**
 * One derived picture of the stage's book samples (design B9), at its box in flow px. `alt` is empty:
 * the stage root carries the one name. The tile takes the media radius; the size is set, so the
 * strip never moves when the file arrives.
 */
function StageSample({ id, w, h }: { id: StageSampleId; w: number; h: number }) {
  const record = STAGE_SAMPLES.find((s) => s.id === id);
  if (!record) throw new RangeError(`orivilo-canvas: no stage sample ${id}`);
  return (
    <img
      src={record.file}
      width={w}
      height={h}
      alt=""
      {...LAZY}
      className="block max-w-none shrink-0 rounded-media object-cover"
      style={{ width: w, height: h }}
    />
  );
}

/**
 * The brand in use on the stage (`samples: "book"`, design B9): one strip of four pictures of the
 * brand book, the station panel as the lead over the landing screen and the staff badge, the phone
 * at the end, then the line as the prototype draws it.
 */
function UseSamples() {
  const m = useMessages();
  const record = BOARDS.inUse;
  return (
    <>
      <div className="ds-node__media flex bg-surface-sunken" style={{ gap: 4 }}>
        <div className="flex flex-col" style={{ gap: 4 }}>
          <StageSample id="use-billboard" w={356} h={198} />
          <div className="flex" style={{ gap: 4 }}>
            <StageSample id="use-landing" w={255} h={138} />
            <StageSample id="use-badge" w={97} h={138} />
          </div>
        </div>
        <StageSample id="use-phone" w={182} h={340} />
      </div>
      <div className="flex items-center gap-2 px-2 py-1.5">
        <Badge size="sm">{copyOf(m, record.badge)}</Badge>
        <span className={MUTED}>{copyOf(m, record.line)}</span>
      </div>
    </>
  );
}

/**
 * A brand book part on the stage (`samples: "book"`, design B9): one strip of its lead page and a
 * column of two more pages, all at the page's 16 to 10, with no sheet edges above it.
 */
function BookPages({ part }: { part: "logo" | "colour" }) {
  const ids = STAGE_SAMPLES.filter((s) => s.node === (part === "logo" ? "bb-logo" : "bb-colour"));
  const [lead, top, foot] = ids;
  if (!lead || !top || !foot) throw new RangeError(`orivilo-canvas: part ${part} has no 3 samples`);
  return (
    <div className="ds-node__media flex bg-surface-sunken" style={{ gap: 4 }}>
      <StageSample id={lead.id} w={280.8} h={175.5} />
      <div className="flex flex-col" style={{ gap: 4 }}>
        <StageSample id={top.id} w={137.2} h={85.75} />
        <StageSample id={foot.id} w={137.2} h={85.75} />
      </div>
    </div>
  );
}

// ---- the design system sheets (spec ORV-309 rows 8 and 9)

/** Sheet data, not copy: the project the sheets are about, and an address that is not complete. */
const SHEET_PROJECT = "ORIVILO";
const SHEET_SITE = "orivilo.example";
/** The sheet's media slot: 540 wide at 1280 x 800 is 337.5 high. */
const SHEET_FRAME_HEIGHT = 337.5;

/** A catalog entry on the base sheet: its code name over one live instance (base-sheet-1). */
function Item({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1" data-catalog={name}>
      <span className="font-body text-label-sm text-text-secondary">{name}</span>
      {children}
    </div>
  );
}

/**
 * The base sheet: three columns at 1280 x 800, one live instance of each catalog entry of
 * `SHEETS.base` under its name. It shows default, selected, disabled, loading, error and empty
 * states; focus is shown by a play. No intent button (intent-once-1).
 */
function BaseSheet() {
  const m = useMessages();
  const s = m.orvCanvas.sheet;
  const entries: Record<string, ReactNode> = {
    Button: (
      <>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary">{s.button.start}</Button>
          <Button variant="secondary">{s.button.open}</Button>
          <Button variant="ghost">{s.button.skip}</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="destructive" size="sm">
            {s.button.remove}
          </Button>
          <Button variant="primary" size="sm" loading loadingLabel={s.button.saving}>
            {s.button.saving}
          </Button>
          <Button variant="secondary" size="sm" disabled>
            {s.button.publish}
          </Button>
          <Button variant="link" size="sm">
            {s.button.readGuide}
          </Button>
        </div>
      </>
    ),
    ToggleGroup: (
      <div className="flex">
        <ToggleGroup type="single" defaultValue="board" size="sm" aria-label={s.view.board}>
          <ToggleGroupItem value="board">{s.view.board}</ToggleGroupItem>
          <ToggleGroupItem value="list">{s.view.list}</ToggleGroupItem>
        </ToggleGroup>
      </div>
    ),
    Tabs: (
      <Tabs defaultValue="board">
        <TabsList size="sm">
          <TabsTrigger value="board">{s.view.board}</TabsTrigger>
          <TabsTrigger value="guide">{s.view.guidebook}</TabsTrigger>
          <TabsTrigger value="history" count={3}>
            {s.view.history}
          </TabsTrigger>
        </TabsList>
      </Tabs>
    ),
    Breadcrumb: (
      <Breadcrumb>
        <BreadcrumbLink href="#">{s.view.projects}</BreadcrumbLink>
        <BreadcrumbLink href="#">{SHEET_PROJECT}</BreadcrumbLink>
        <BreadcrumbPage>{s.view.board}</BreadcrumbPage>
      </Breadcrumb>
    ),
    Kbd: (
      <div className="flex items-center gap-3 font-body text-body-sm text-text-secondary">
        <Kbd shortcut="Mod+K" />
        {s.view.command}
      </div>
    ),
    Avatar: (
      <div className="flex items-center gap-2">
        <Avatar name={s.owner} size="md" />
        <span className="font-body text-body-sm">{s.owner}</span>
      </div>
    ),
    FeaturedIcon: (
      <div className="flex items-center gap-3">
        <FeaturedIcon variant="info" size="md" />
        <FeaturedIcon variant="success" size="md" />
      </div>
    ),
    Field: (
      <Field label={s.field.name} required>
        <Input size="sm" defaultValue={SHEET_PROJECT} />
      </Field>
    ),
    Input: (
      <Field label={s.field.site} error={s.siteError}>
        <Input size="sm" defaultValue={SHEET_SITE} />
      </Field>
    ),
    Select: (
      <Field label={s.field.language}>
        <Select
          size="sm"
          defaultValue="en"
          options={[
            { value: "en", label: s.option.english },
            { value: "th", label: s.option.thai },
          ]}
        />
      </Field>
    ),
    Checkbox: <Checkbox label={s.option.both} defaultChecked />,
    Switch: (
      <div className="flex items-center gap-3">
        <Switch defaultChecked aria-label={s.option.dark} />
        <span className="font-body text-body-sm">{s.option.dark}</span>
      </div>
    ),
    Slider: <Slider label={s.option.radius} defaultValue={16} max={24} />,
    Textarea: (
      <Field label={s.field.brief}>
        <Textarea size="sm" rows={2} maxLength={280} showCount defaultValue={s.briefValue} />
      </Field>
    ),
    Badge: (
      <div className="flex flex-wrap gap-2">
        <Badge variant="brand">{at(BRAND_PROFILES, 0).id}</Badge>
        <Badge variant="success">{s.badge.agreed}</Badge>
        <Badge variant="warning">{s.badge.sample}</Badge>
        <Badge variant="info">{s.badge.rules}</Badge>
      </div>
    ),
    Tag: (
      <div className="flex flex-wrap gap-2">
        {[s.voice.thoughtful, s.voice.clear, s.voice.reasoned].map((label, i) => (
          <Tag key={label} label={label} defaultSelected={i === 0} />
        ))}
      </div>
    ),
    RadioGroup: (
      <RadioGroup defaultValue="mine" aria-label={s.radio.whose}>
        <RadioGroupItem value="mine" label={s.radio.mine} />
        <RadioGroupItem value="competitor" label={s.radio.competitor} />
      </RadioGroup>
    ),
    Progress: <Progress label={s.reading} value={60} />,
    Alert: <Alert variant="info" title={s.alert.title} description={s.alert.text} />,
    Spinner: <Spinner size="sm" label={s.loading} labelHidden />,
    Skeleton: (
      <div className="flex flex-col gap-2">
        <Skeleton shape="text" />
        <Skeleton shape="text" className="w-2/3" />
      </div>
    ),
  };
  return (
    <div
      className="grid h-[800px] w-[1280px] grid-cols-3 gap-14 overflow-hidden bg-surface-canvas px-12 py-6"
      data-sheet="base"
    >
      {SHEETS.base.map((column) => (
        <section key={column.id} className="flex min-w-0 flex-col gap-2" data-column={column.id}>
          <h3 className="m-0 border-b border-border-subtle pb-3 font-display text-heading-sm text-text-primary">
            {copyOf(m, column.title)}
          </h3>
          {column.entries.map((name) => {
            const entry = entries[name];
            if (entry === undefined) throw new RangeError(`orivilo-canvas: no sheet entry ${name}`);
            return (
              <Item key={name} name={name}>
                {entry}
              </Item>
            );
          })}
        </section>
      ))}
    </div>
  );
}

/**
 * The composed sheet: a working Studio at 1280 x 800. A board of five block nodes with the
 * selected one's toolbar, the canvas controls and a collapsed task bar; beside it the inspector of
 * the selected node and the rules chat. The chat holds one sample exchange, asked once when the
 * sheet mounts: the starter question and one fixed reply, labelled "By rules" (nothing is read).
 */
function ComposedSheet() {
  const m = useMessages();
  const locale = useLocale();
  const root = useRef<HTMLDivElement>(null);
  const asked = useRef(false);
  const graph = useMemo(() => studioGraph(locale, m), [locale, m]);
  const reply = useMemo(
    () =>
      async function* () {
        yield { text: m.orvCanvas.sheet.rulesReply, basis: "rules" as const };
      },
    [m],
  );
  useEffect(() => {
    if (asked.current) return;
    const starter = root.current?.querySelector<HTMLButtonElement>(".ds-chat__starters button");
    const form = root.current?.querySelector<HTMLFormElement>(".ds-chat__composer");
    if (!starter || !form) return;
    asked.current = true;
    // The starter fills the box; the next frame has rendered the filled box, which can be sent.
    starter.click();
    requestAnimationFrame(() => {
      if (form.isConnected) form.requestSubmit();
    });
  }, []);
  return (
    // The seeding click bubbles; the node, the stage or the page that holds this sheet must not
    // take it for a click of the person (it would select the node or turn the preview's page).
    <div
      ref={root}
      className="flex h-[800px] w-[1280px] overflow-hidden bg-surface-canvas"
      data-sheet="composed"
      onClick={(event) => event.stopPropagation()}
    >
      <div className="relative min-w-0 flex-1">
        <CanvasBoard label={m.orvCanvas.sheet.studio} graph={graph} minimap={false}>
          <TrueHandles />
          {/* C6: a bottom inset of space.6 keeps the board's attribution link clear of the bar. */}
          <TaskBar
            className="bottom-6!"
            jobs={locale === "en" ? fixtureTaskJobsEn : fixtureTaskJobs}
            defaultExpanded={false}
          />
        </CanvasBoard>
      </div>
      <div className="grid w-[400px] shrink-0 grid-rows-[minmax(0,1fr)_minmax(0,1fr)] gap-3 border-s border-border-subtle p-3">
        <div className="min-h-0 overflow-hidden rounded-container border border-border-card">
          <Inspector graph={graph} onAnswer={() => undefined} />
        </div>
        <CanvasChat variant="sidebar" basis="rules" onAsk={reply} />
      </div>
    </div>
  );
}

/** A sheet on a result node: the 1280 x 800 sheet scaled to the media slot (540 wide). */
function SheetBody({ sheet }: { sheet: "base" | "composed" }) {
  return (
    <div className="ds-node__media border border-border-subtle">
      <LiveFrame outer={{ w: 540, h: SHEET_FRAME_HEIGHT }} design={1280}>
        {sheet === "base" ? <BaseSheet /> : <ComposedSheet />}
      </LiveFrame>
    </div>
  );
}

/**
 * The landing and the two product screens, live, at their design width (spec ORV-309 rows 5 to 7).
 * The landing brings its own dark profile and language; the app is a 1280 x 800 box, so the board
 * inside it fits the same way at any scale; the guidebook is the page itself.
 */
function LivePage({ id }: { id: LiveId }) {
  const locale = useLocale();
  const { missing } = useContext(PageContext);
  if (id === "landing") {
    return <OriviloLanding lang={locale} photograph={!missing.has("direction-making")} />;
  }
  if (id === "app") {
    return (
      <div style={{ height: 800 }}>
        <BusinessBoardScreen
          access="ready"
          view={locale === "en" ? ENGLISH_VIEW : THAI_VIEW}
          signInHref="#"
          listHref="#"
          guidebookHref="#"
        />
      </div>
    );
  }
  return <GuidebookScreen access="ready" guidebook={done(locale)} boardHref="#" signInHref="#" />;
}

function PageBody({ id }: { id: LiveId }) {
  const m = useMessages();
  const frame = FRAMES.find((f) => f.id === id);
  if (!frame) throw new RangeError(`orivilo-canvas: no frame ${id}`);
  const p = m.orvCanvas.product;
  return (
    <>
      <div className="ds-node__media border border-border-subtle">
        <LiveFrame
          outer={{ w: 460, h: frame.height - 2 }}
          design={frame.width}
          start={frame.start}
          startAt={frame.startAt}
          fade={frame.fade}
          mode={id === "landing" ? "dark" : undefined}
        >
          <LivePage id={id} />
        </LiveFrame>
      </div>
      <div className="flex items-center gap-2 px-2 py-2">
        <Badge variant="warning" size="sm">
          {id === "landing" ? p.landingBadge : p.badge}
        </Badge>
        <span className={MUTED}>{p[`${id}Note` as const]}</span>
      </div>
    </>
  );
}

function TypeBody() {
  return (
    <p className="m-0 font-display text-display-lg text-text-primary" lang="th">
      {TYPE_SAMPLE}
    </p>
  );
}

function NodeBody({ record }: { record: NodeRecord }) {
  const body = record.body;
  const { samples } = useContext(PageContext);
  // The stage's book samples (`samples: "book"`): three nodes draw pictures of the brand book.
  if (samples === "book") {
    if (record.id === "u-board") return <UseSamples />;
    if (record.id === "bb-logo") return <BookPages part="logo" />;
    if (record.id === "bb-colour") return <BookPages part="colour" />;
  }
  switch (body.kind) {
    case "rows":
      return <Rows body={body} />;
    case "quote":
      return <Quote body={body} />;
    case "board":
      return <BoardBody board={body.board} />;
    case "logo":
      return <LogoBody part={body.part} note={body.note} />;
    case "type":
      return <TypeBody />;
    case "palette":
      return <PaletteBody />;
    case "contrast":
      return <ContrastBody rows={body.rows} />;
    case "demo":
      return <DemoBody body={body} />;
    case "book":
      return <BookStack part={body.part} />;
    case "sheet":
      return <SheetBody sheet={body.sheet} />;
    case "page":
      return <PageBody id={body.page} />;
  }
}

// ---- the preview

function Stage({ children }: { children: (size: Size) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const style = getComputedStyle(el);
      const x = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const y = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      setSize({ w: Math.max(0, el.clientWidth - x), h: Math.max(0, el.clientHeight - y) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      data-stage=""
      className="flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden rounded-container bg-surface-sunken p-6"
    >
      {size ? children(size) : null}
    </div>
  );
}

function Scrolling({
  label,
  size,
  width,
  opensAt,
  children,
}: {
  label: string;
  size: Size;
  width: number;
  /** A selector inside the page: the page opens scrolled to it. */
  opensAt?: string | undefined;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // The guidebook opens at its foundation heading. A web font that swaps in after mount, or a late
  // image, moves the heading, so the offset is applied again whenever the content resizes, until
  // the reader moves the page themselves (review R1-7).
  useEffect(() => {
    if (opensAt === undefined) return;
    const root = ref.current;
    const viewport = root?.querySelector<HTMLElement>(".ds-scroll__viewport");
    const content = viewport?.firstElementChild;
    if (!root || !viewport || !content) return;
    // Where the last apply left the area: a scroll event that lands elsewhere is the reader's
    // (a scrollbar drag, a key, a wheel or a touch), not the apply's own.
    let placed = viewport.scrollTop;
    const apply = () => {
      const target = root.querySelector(opensAt);
      if (!target) return;
      viewport.scrollTop =
        target.getBoundingClientRect().top -
        viewport.getBoundingClientRect().top +
        viewport.scrollTop -
        INSET_MD;
      placed = viewport.scrollTop;
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(content);
    const stop = () => observer.disconnect();
    const moves = ["wheel", "pointerdown", "keydown", "touchstart"] as const;
    for (const type of moves) viewport.addEventListener(type, stop, { once: true });
    const onScroll = () => {
      if (Math.abs(viewport.scrollTop - placed) >= 1) stop();
    };
    viewport.addEventListener("scroll", onScroll);
    return () => {
      observer.disconnect();
      for (const type of moves) viewport.removeEventListener(type, stop);
      viewport.removeEventListener("scroll", onScroll);
    };
  }, [opensAt]);
  return (
    <div ref={ref} style={{ width, height: size.h }}>
      <ScrollArea label={label} className="size-full">
        {children}
      </ScrollArea>
    </div>
  );
}

function LiveScreen({ id, size }: { id: LiveId; size: Size }) {
  const m = useMessages();
  const label = copyOf(m, `node.${id}` as const);
  if (id === "landing") {
    const width = Math.min(size.w, 1280);
    return (
      <Scrolling label={label} size={size} width={width}>
        <LiveFrame outer={{ w: width, h: "auto" }} design={1280} mode="dark">
          <LivePage id={id} />
        </LiveFrame>
      </Scrolling>
    );
  }
  if (id === "app") {
    // A 1280 x 800 box scaled to fit the stage whole: the board inside it keeps its fit.
    const width = Math.min(size.w, (size.h * 1280) / 800, 1280);
    return (
      <LiveFrame outer={{ w: width, h: (width * 800) / 1280 }} design={1280}>
        <LivePage id={id} />
      </LiveFrame>
    );
  }
  // The guidebook at its design width, opened at its foundation heading.
  const frame = FRAMES.find((f) => f.id === id);
  const width = Math.min(size.w, 800);
  return (
    <Scrolling label={label} size={size} width={width} opensAt={frame?.startAt}>
      <LiveFrame outer={{ w: width, h: "auto" }} design={800}>
        <LivePage id={id} />
      </LiveFrame>
    </Scrolling>
  );
}

function PreviewArt({ rec, size }: { rec: PreviewPageRecord; size: Size }) {
  const show = rec.show;
  const contain = (design: Size, node: ReactNode, lines?: readonly Box[]) => (
    <ArtFrame
      design={design}
      width={Math.min(size.w, (size.h * design.w) / design.h)}
      lines={lines}
    >
      {node}
    </ArtFrame>
  );
  if ("board" in show) {
    return contain(
      BOARD_DESIGN,
      <BoardArt board={show.board} />,
      BOARDS[show.board].pieces.map((id) => pieceOf(id).box),
    );
  }
  if ("piece" in show) {
    const piece = pieceOf(show.piece);
    // Whole design px: inside a scale Chrome lays each box on whole px before it scales them.
    const design = { w: Math.round(piece.box.w), h: Math.round(piece.box.h) };
    return contain(design, <PieceArt piece={piece} size={design} />, [{ x: 0, y: 0, ...design }]);
  }
  if ("book" in show) return contain(BOARD_DESIGN, <BookPageArt n={show.book} />);
  if ("logo" in show) return contain(BOARD_DESIGN, <LogoPage kind={show.logo} />);
  if ("type" in show) return contain(BOARD_DESIGN, <TypeSpecimen kind={show.type} />);
  if ("palette" in show) return contain(BOARD_DESIGN, <PaletteSpecimen which={show.palette} />);
  if ("sheet" in show) {
    // A 1280 x 800 sheet scaled to fit the stage whole, like the app screen.
    const width = Math.min(size.w, (size.h * 1280) / 800, 1280);
    return (
      <LiveFrame outer={{ w: width, h: (width * 800) / 1280 }} design={1280}>
        {show.sheet === "base" ? <BaseSheet /> : <ComposedSheet />}
      </LiveFrame>
    );
  }
  return <LiveScreen id={show.live} size={size} />;
}

/**
 * The first page of the part after (`step` 1) or before (`step` -1) the part a book page is in,
 * clamped at the first and the last part: PageDown and PageUp of the book's preview (design 1.4).
 */
function partStart(page: number, step: 1 | -1): number {
  const starts = PARTS.map((p) => firstPageOf(p.id));
  const here = starts.filter((start) => start <= page).length - 1;
  return at(starts, Math.min(starts.length - 1, Math.max(0, here + step)));
}

function Preview({
  sequence,
  page,
  opener,
  onPage,
  onClose,
}: {
  sequence: SequenceId;
  page: number;
  opener: string | null;
  onPage: (page: number) => void;
  onClose: () => void;
}) {
  const m = useMessages();
  const ctx = useContext(PageContext);
  const live = useMemo(() => ({ ...ctx, live: true }), [ctx]);
  const footer = useRef<HTMLDivElement>(null);
  const seq = SEQUENCES.find((s) => s.id === sequence);
  if (!seq) throw new RangeError(`orivilo-canvas: no sequence ${sequence}`);
  const count = seq.pages.length;
  const rec = at(seq.pages, page - 1);
  const pager = (which: "previous" | "next") =>
    footer.current?.querySelector<HTMLButtonElement>(`[data-pager="${which}"]`) ?? null;
  const go = (n: number) => {
    const target = Math.min(count, Math.max(1, n));
    if (target === page) return;
    const active = document.activeElement;
    if (target === count && active === pager("next")) pager("previous")?.focus();
    if (target === 1 && active === pager("previous")) pager("next")?.focus();
    onPage(target);
  };
  const piece = "piece" in rec.show ? pieceOf(rec.show.piece) : null;
  const photoId =
    piece &&
    (piece.content.kind === "photo" ||
      piece.content.kind === "scene" ||
      piece.content.kind === "phone" ||
      piece.content.kind === "icon")
      ? piece.content.image
      : null;
  const missingNow = photoId !== null && ctx.missing.has(photoId);
  const second = missingNow ? photoId : rec.second ? copyOf(m, rec.second) : null;
  const caption = (
    <div className="grid grid-cols-1 items-center gap-3 min-[600px]:grid-cols-[1fr_auto_1fr]">
      <div className="min-w-0">
        <p className="m-0 font-body text-label-md text-text-primary">{copyOf(m, rec.caption)}</p>
        {second ? <p className={MUTED}>{second}</p> : null}
      </div>
      {count > 1 ? (
        <div className="flex items-center gap-2 justify-self-center">
          <Button
            variant="secondary"
            size="sm"
            iconOnly
            aria-label={m.orvCanvas.preview.previous}
            data-pager="previous"
            disabled={page === 1}
            onClick={() => go(page - 1)}
          >
            <ChevronLeftIcon className="size-4" />
          </Button>
          <span aria-hidden="true" className="font-body text-label-md text-text-primary">
            {`${page} / ${count}`}
          </span>
          <span className="sr-only" aria-live="polite">
            {fill(m.orvCanvas.preview.count, { page, count })}
          </span>
          <Button
            variant="secondary"
            size="sm"
            iconOnly
            aria-label={m.orvCanvas.preview.next}
            data-pager="next"
            disabled={page === count}
            onClick={() => go(page + 1)}
          >
            <ChevronRightIcon className="size-4" />
          </Button>
        </div>
      ) : (
        <span />
      )}
      <span aria-hidden="true" className="hidden min-[600px]:block" />
    </div>
  );
  return (
    <PageContext.Provider value={live}>
      <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
        <DialogContent
          size="viewer"
          title={copyOf(m, seq.title)}
          description={seq.description ? copyOf(m, seq.description) : undefined}
          footer={<div ref={footer}>{caption}</div>}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (pager(page === count ? "previous" : "next") ?? pager("previous"))?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (opener === null) return;
            document
              .querySelector<HTMLElement>(`.react-flow__node[data-id="${opener}"]`)
              ?.focus({ preventScroll: true });
          }}
          onKeyDown={(event) => {
            const target = event.target;
            if (target instanceof Element && target.closest("[data-stage]")) return;
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            const next =
              event.key === "ArrowLeft"
                ? page - 1
                : event.key === "ArrowRight"
                  ? page + 1
                  : event.key === "Home"
                    ? 1
                    : event.key === "End"
                      ? count
                      : (event.key === "PageDown" || event.key === "PageUp") && sequence === "book"
                        ? partStart(page, event.key === "PageDown" ? 1 : -1)
                        : null;
            if (next === null) return;
            event.preventDefault();
            go(next);
          }}
        >
          <Stage>{(size) => <PreviewArt rec={rec} size={size} />}</Stage>
        </DialogContent>
      </Dialog>
    </PageContext.Provider>
  );
}

// ---- the board's children: levels of detail, chapter titles, the chapter fit and the dock

const lodOf = (zoom: number): "far" | "mid" | "near" =>
  zoom < 0.4 ? "far" : zoom < 0.7 ? "mid" : "near";

/** Writes `data-lod` on the closest board, so the recipe hides what a zoom cannot read. */
function Lod() {
  const { zoom } = useViewport();
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    ref.current?.closest(".ds-board")?.setAttribute("data-lod", lodOf(zoom));
  }, [zoom]);
  return <span ref={ref} hidden />;
}

/**
 * The viewport portal of the board whose store this is. xyflow's own `ViewportPortal` takes the
 * first `.react-flow__viewport-portal` under the board's root in document order, which is the
 * portal of a nested live board once a node holds one (ORV-278 staging walk F1); this one takes the
 * portal whose closest board is the root itself.
 */
const ownPortal = (domNode: HTMLDivElement | null) =>
  [...(domNode?.querySelectorAll<HTMLElement>(".react-flow__viewport-portal") ?? [])].find(
    (portal) => portal.closest(".react-flow") === domNode,
  ) ?? null;

/** At far zoom the node labels hide and each chapter shows its title over its first card. */
function ChapterTitles() {
  const m = useMessages();
  const { zoom } = useViewport();
  const portal = useStore((s) => ownPortal(s.domNode));
  if (lodOf(zoom) !== "far" || !portal) return null;
  return createPortal(
    CHAPTERS.map((chapter) => {
      const node = NODES.find((n) => n.id === chapter.anchor);
      if (!node || chapter.number === null) return null;
      const text = copyOf(m, chapter.title);
      const rest = text.startsWith(chapter.number) ? text.slice(chapter.number.length) : text;
      return (
        <div
          key={chapter.id}
          aria-hidden="true"
          data-chapter-title={chapter.id}
          className="absolute whitespace-nowrap bg-surface-canvas font-body text-label-md text-text-primary"
          style={{
            transform: `translate(${node.x}px, ${node.y - 8 / zoom}px) scale(${1 / zoom}) translateY(-100%)`,
            transformOrigin: "0 0",
          }}
        >
          <span className="text-text-tertiary">{chapter.number}</span>
          {rest}
        </div>
      );
    }),
    portal,
  );
}

interface Jump {
  id: ChapterId | "overview";
  n: number;
}

/**
 * The height the board's own bottom furniture covers: the dock and the task bar, from the pane's
 * bottom to the top of the highest. A panel inside a live frame belongs to a board that the page
 * draws, not to this one, and covers nothing of it.
 */
function coverOf(pane: Element): number {
  const bottom = pane.getBoundingClientRect().bottom;
  return Math.max(
    0,
    ...Array.from(pane.querySelectorAll(".react-flow__panel.bottom, .ds-taskbar"))
      .filter((o) => o.closest("[data-live-frame]") === null)
      .map((o) => bottom - o.getBoundingClientRect().top),
  );
}

/**
 * Frames the chosen chapter with no animation (a jump, not a glide). The view is computed here,
 * from the chapter's measured boxes and the pane's size, and set with `setViewport`, never with
 * `fitView`: xyflow queues a fit and runs it on the next node update with whatever fit options the
 * store holds then, and the board's own `fitViewOptions` prop (a new object on each render) puts
 * its all-nodes options there, so a chapter fit lost to the board's own in some opens and not in
 * others (sign-off F4, the survey of c20cb1b). It runs again whenever what the view depends on
 * settles: the measured size of the chapter's nodes, the size of the pane, the fonts and the dock's own box. The view
 * is a function of those and the chapter, so it is the same on every open.
 */
function ChapterFit({ jump }: { jump: Jump }) {
  const flow = useReactFlow();
  const ready = useNodesInitialized();
  const dom = useStore((s) => s.domNode);
  const chapter = CHAPTERS.find((c) => c.id === jump.id);
  // The overview frames the whole board.
  const ids = useMemo(
    () => (jump.id === "overview" ? NODES.map((n) => n.id) : (chapter?.nodes ?? [])),
    [jump.id, chapter],
  );
  const measured = useStore((s) =>
    ids
      .map((id) => {
        const size = s.nodeLookup.get(id)?.measured;
        return `${size?.width ?? 0}x${size?.height ?? 0}`;
      })
      .join(","),
  );
  const pane = useStore((s) => `${s.width}x${s.height}`);
  // A font that swaps in changes a node's lines and the dock's buttons: fit again once it has.
  const [fonts, setFonts] = useState(0);
  useEffect(() => {
    const again = () => setFonts((n) => n + 1);
    void document.fonts.ready.then(again);
    document.fonts.addEventListener("loadingdone", again);
    return () => document.fonts.removeEventListener("loadingdone", again);
  }, []);
  // The dock and the task bar set how much of the pane's bottom the chapter must clear: fit again
  // when their own boxes change, so a late change of either never leaves a stale view.
  const [cover, setCover] = useState(0);
  useEffect(() => {
    if (!dom || !ready) return;
    const observer = new ResizeObserver(() => setCover((n) => n + 1));
    for (const furniture of dom.querySelectorAll(".react-flow__panel.bottom, .ds-taskbar")) {
      if (furniture.closest("[data-live-frame]") === null) observer.observe(furniture);
    }
    return () => observer.disconnect();
  }, [dom, ready]);
  // `setViewport` does nothing before the pane's zoom handler exists.
  const initialized = flow.viewportInitialized;
  const instance = useRef(flow);
  useEffect(() => {
    instance.current = flow;
  });
  useEffect(() => {
    if (!ready || !initialized || !chapter || !dom) return;
    const frame = requestAnimationFrame(() => {
      const { x, y, width, height } = instance.current.getNodesBounds([...ids]);
      void instance.current.setViewport(
        chapterViewport(
          { x, y, w: width, h: height },
          { w: dom.clientWidth, h: dom.clientHeight },
          coverOf(dom),
          jump.id === "overview" ? VIEW_PAD.overview : VIEW_PAD.chapter,
          DOCK_MARGIN,
        ),
        { duration: 0 },
      );
    });
    return () => cancelAnimationFrame(frame);
    // `jump` carries a counter, so a second click on the same chapter fits again.
  }, [ready, initialized, jump, chapter, dom, ids, measured, pane, fonts, cover]);
  return null;
}

function LiveReady({ onLive }: { onLive: () => void }) {
  const ready = useNodesInitialized();
  useEffect(() => {
    if (ready) startTransition(onLive);
  }, [ready, onLive]);
  return null;
}

function ChapterStrip({ jump, onJump }: { jump: Jump; onJump: (id: Jump["id"]) => void }) {
  const m = useMessages();
  return (
    <div role="group" aria-label={m.orvCanvas.dock.chapters} className="flex shrink-0 gap-2">
      {CHAPTERS.map((chapter) => (
        <Button
          key={chapter.id}
          variant="ghost"
          size="sm"
          aria-current={jump.id === chapter.id ? "true" : undefined}
          onClick={() => onJump(chapter.id)}
        >
          {copyOf(m, chapter.title)}
        </Button>
      ))}
    </div>
  );
}

function renderBody(node: BoardNode): ReactNode {
  const record = NODES.find((n) => n.id === node.id);
  return record ? <NodeBody record={record} /> : null;
}

/** The node whose pages the preview opens at: the last of its sequence that starts at or before. */
function openerOf(sequence: SequenceId, page: number): string | null {
  const nodes = NODES.filter((n) => n.open?.sequence === sequence);
  const best = nodes.filter((n) => (n.open?.page ?? 1) <= page).at(-1) ?? nodes[0];
  return best?.id ?? null;
}

function statusOf(m: Messages, jump: Jump): string {
  if (jump.id === "overview") return fill(m.orvCanvas.status.overview, { count: NODES.length });
  const chapter = CHAPTERS.find((c) => c.id === jump.id);
  return fill(m.board.jumped, { title: chapter ? copyOf(m, chapter.title) : jump.id });
}

/**
 * The concept prototype page: a read-only board of the whole path from brief to product, a dock
 * that jumps by chapter, and a preview dialog for every result. A prototype with sample data and
 * AI images made for this demo; nothing here reads a site or sends anything.
 */
export function OriviloCanvas({
  chapter = "overview",
  preview,
  missingImages = [],
}: OriviloCanvasProps) {
  const m = useMessages();
  const profile = useDesignProfile();
  // The board is controlled: React Flow reports each node's measured size through `onChange`, and
  // `useNodesInitialized` reads it from the graph the host passes back. A new locale rebuilds it.
  const [held, setHeld] = useState(() => ({ m, graph: graphOf(m) }));
  const graph = held.m === m ? held.graph : graphOf(m);
  const setGraph = (next: Graph) => setHeld({ m, graph: next });
  const [jump, setJump] = useState<Jump>({ id: chapter, n: 0 });
  const [live, setLive] = useState(false);
  const [failed, setFailed] = useState<ReadonlySet<ImageId>>(new Set());
  const [open, setOpen] = useState<{
    sequence: SequenceId;
    page: number;
    opener: string | null;
  } | null>(
    preview
      ? {
          sequence: preview.sequence,
          page: preview.page,
          opener: openerOf(preview.sequence, preview.page),
        }
      : null,
  );
  const missing = useMemo(
    () => new Set<ImageId>([...missingImages, ...failed]),
    [missingImages, failed],
  );
  const context = useMemo<PageContextValue>(
    () => ({
      mode: profile?.mode ?? "light",
      missing,
      live,
      fail: (id) => setFailed((prev) => new Set(prev).add(id)),
      ...NOT_STAGE,
    }),
    [profile?.mode, missing, live],
  );
  const onLive = useMemo(() => () => setLive(true), []);
  return (
    <PageRoot value={context}>
      <main className="flex min-h-dvh flex-col gap-4 p-4">
        <PageHeader title={m.orvCanvas.title} description={m.orvCanvas.description} />
        <div
          className="min-h-0"
          style={{ height: "max(640px, calc(var(--story-fill, 0px) - 8rem))" }}
        >
          {/* The recipe rule `.ds-board:has(.ds-taskbar)` (recipes.css) matches any task bar below the
              board, so the one nested in the composed sheet of p-pat would lift this board's dock and
              status line by 74 px. This board has no task bar of its own: `--_lift` is cancelled
              here (the nested board sets its own on itself, so its controls keep their lift). Scoping
              the recipe to a board's own task bar is a follow-up (ORV-309 review r2, R2-1). */}
          <CanvasBoard
            className="[--_lift:0px]!"
            variant="present"
            chrome={false}
            minimap={false}
            fitView={false}
            graph={graph}
            onChange={setGraph}
            label={m.orvCanvas.board}
            status={statusOf(m, jump)}
            renderBody={renderBody}
            onNodeOpen={(id) => {
              const record = NODES.find((n) => n.id === id);
              if (record?.open) {
                setOpen({ sequence: record.open.sequence, page: record.open.page, opener: id });
              }
            }}
          >
            <Lod />
            <ChapterTitles />
            <ChapterFit jump={jump} />
            <LiveReady onLive={onLive} />
            <CanvasControls position="center">
              <ChapterStrip jump={jump} onJump={(id) => setJump((j) => ({ id, n: j.n + 1 }))} />
            </CanvasControls>
          </CanvasBoard>
        </div>
        {open ? (
          <Preview
            sequence={open.sequence}
            page={open.page}
            opener={open.opener}
            onPage={(page) => setOpen({ ...open, page })}
            onClose={() => setOpen(null)}
          />
        ) : null}
      </main>
    </PageRoot>
  );
}

// ---- the sign-in stage (ORV-347, tech notes section 7)

export interface OriviloStageProps {
  layout: StageLayout;
  /** `swatches` draws the palette piece as its swatches alone (signin-stage-1 clause 12). */
  palette?: "named" | "swatches" | undefined;
  /**
   * `book` draws the brand in use as four of the brand book's pictures and the two book parts as
   * three of their pages each (design B9); `board` the prototype's own bodies.
   */
  samples?: "board" | "book" | undefined;
}

/** The stage never marks a picture missing: its pictures are the app's own files. */
const NO_IMAGES: ReadonlySet<ImageId> = new Set();
const NO_FAIL = () => undefined;

/**
 * Puts the board at the layout's view. The pane's zoom handler exists only once the board has
 * mounted, so the view is set when it does and whenever it changes.
 */
function StageViewport({ view }: { view: StageView }) {
  const flow = useReactFlow();
  const initialized = flow.viewportInitialized;
  const instance = useRef(flow);
  useEffect(() => {
    instance.current = flow;
  });
  useLayoutEffect(() => {
    if (!initialized) return;
    void instance.current.setViewport(view, { duration: 0 });
  }, [initialized, view.x, view.y, view.zoom]);
  return null;
}

function StageBoard({ layout }: { layout: StageLayout }) {
  const m = useMessages();
  // The board is controlled, as the prototype's is: it reports each node's measured size through
  // `onChange`, and a new layout or locale rebuilds the graph. The key is the places' values, so
  // a layout object made anew with the same places keeps the measured graph.
  const key = layout.places.map((p) => `${p.id}:${p.x}:${p.y}:${p.w ?? ""}`).join("|");
  const [held, setHeld] = useState(() => ({ m, key, graph: stageGraph(m, layout.places) }));
  const graph = held.m === m && held.key === key ? held.graph : stageGraph(m, layout.places);
  return (
    <CanvasBoard
      variant="present"
      ground="none"
      chrome={false}
      minimap={false}
      fitView={false}
      graph={graph}
      onChange={(next) => setHeld({ m, key, graph: next })}
      label={m.orvCanvas.board}
      renderBody={renderBody}
    >
      <StageViewport view={layout.view} />
    </CanvasBoard>
  );
}

/**
 * The sample work of the sign-in screen (`signin-stage-1`): the prototype's own nodes and edges at
 * the places of a layout, at one fixed view, as a picture only. Its pieces are English whatever
 * the page's language (the locale is fixed inside), the element that holds them is `inert`, hidden
 * from the accessibility tree and marked `lang="en"`, and every edge shows the board's flow. The
 * host owns the box (`position: relative` with its size), the one name and the caption.
 */
export function OriviloStage({ layout, palette = "named", samples = "board" }: OriviloStageProps) {
  const profile = useDesignProfile();
  const context = useMemo<PageContextValue>(
    () => ({
      mode: profile?.mode ?? "light",
      missing: NO_IMAGES,
      live: true,
      fail: NO_FAIL,
      stage: true,
      palette,
      samples,
    }),
    [profile?.mode, palette, samples],
  );
  return (
    <PageRoot value={context}>
      <LocaleProvider locale="en">
        <div data-stage-pieces="" lang="en" inert aria-hidden="true" className="absolute inset-0">
          <StageBoard layout={layout} />
        </div>
      </LocaleProvider>
    </PageRoot>
  );
}
