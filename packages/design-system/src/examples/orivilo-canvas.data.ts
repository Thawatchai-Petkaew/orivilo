/**
 * The data of the ORIVILO canvas prototype page (ORV-274 tech notes, "The prototype page"; slice
 * ORV-278). Every node, edge, preview page, board piece, book page and image of the page is a
 * typed record here, and the words are message keys under `orvCanvas`, so rewording or reordering
 * is a data and copy edit. Quotes, the brand's own lines, type samples, hex values, version keys,
 * paths and image ids are literal data, as the design's "Copy" section rules.
 *
 * No JSX and no colour in the art: a flood or an ink is a `Paint`, a token name and a mode. The
 * hex values live in `PALETTE`, `NODES` (history, contrast and the demo's read back) and the image
 * prompts only. These types are page-local and are not exported from the package.
 */
import type {
  BoardEdge,
  BoardNode,
  Graph,
  NodeContent,
  PortSpec,
} from "../components/canvas-board/graph";
import { blockById, nodeForBlock, OUTPUT_PORT } from "../blocks/index";
import type { CommandId } from "../commands/index";
import {
  DOT_RADIUS,
  GEOMETRY,
  MINIMUM,
  RING_STROKE,
  formOf,
  round2,
  type LogoForm,
} from "../components/logo/geometry";
import { contrastRatio } from "../foundations/contrast";
import type { Locale } from "../i18n/locale";
import { type FillParams, fill, type Messages } from "../i18n/messages/index";
import { BRAND_PROFILES } from "../profiles/index";
import { tokens } from "../tokens/index";
import type { EdgeMeaning, PortKind } from "../tokens/canvas";

type Copy = Messages["orvCanvas"];
/** A dotted path to a string leaf of `orvCanvas`, such as "direction.people". */
type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];
export type CopyKey = Leaves<Copy>;

export type ChapterId =
  "brief" | "direction" | "logo" | "colour" | "inUse" | "brandbook" | "system" | "product";
export type SequenceId =
  "direction" | "logo" | "type" | "palette" | "inUse" | "book" | "system" | "pages";
export type ImageId =
  | "brand-hero"
  | "direction-team"
  | "direction-making"
  | "direction-place"
  | "scene-card"
  | "scene-sign"
  | "scene-phone"
  | SceneId
  | GlassId;
/** The four blank scenes of the In use part (ORV-332, `book-scenes-1`): live art is laid on their faces. */
export type SceneId = "scene-two-phones" | "scene-poster" | "scene-panel" | "scene-badge";
/** The five glass key visuals of the brandbook (ORV-323 `book-glass-1`), rendered from the mark's geometry. */
export type GlassId = "glass-front" | "glass-hero" | "glass-close" | "glass-low" | "glass-side";
export type LiveId = "landing" | "app" | "guide";
export type BoardId = "direction" | "inUse";
export type PieceId =
  | "people"
  | "line"
  | "place"
  | "making"
  | "type" // direction board, 5
  | "window"
  | "phone"
  | "icon"
  | "hero"
  | "share"
  | "card"
  | "sign"; // brand in use board, 7
export type PaletteId = "violet" | "violetDark" | "ink" | "canvas" | "lime";
/** The personality axes of the shared catalog group `direction.axes`. */
export type AxisId = "playful" | "expressive" | "structured" | "warm" | "premium";

// Geometry: design px of the 1280 x 800 art unless a comment says otherwise.
export interface Size {
  w: number;
  h: number;
}
export interface Box extends Size {
  x: number;
  y: number;
}
export type Pt = readonly [x: number, y: number];
/** Top start, top end, bottom end, bottom start: percent of the image in a record, px of a tile after quadInTile. */
export type Quad = readonly [Pt, Pt, Pt, Pt];

/**
 * A line of words: a catalog key (with the values of its placeholders) or literal data. Data may
 * hold "\n" for a line break the brand's own line sets by hand.
 */
export type Text =
  | {
      copy: CopyKey;
      params?: FillParams;
      /** Placeholders that read a palette colour's hex: the record names the colour, never the hex (`PALETTE`). */
      hex?: Readonly<Record<string, PaletteId>>;
    }
  | { data: string }
  /** A palette colour's own hex, such as the "#B07FEE" of a spec row (`PALETTE`). */
  | { palette: PaletteId };

// Colour in the art: token names only, never a colour value (spec row 41).
// A Paint resolves inside a nested DesignProfileBoundary profile="neutral" of its mode.
export type ArtToken =
  | "brand.signature"
  | "surface.canvas"
  | "surface.card"
  | "surface.hover"
  | "surface.board"
  | "surface.disabled"
  | "feedback.warning.fg"
  | "feedback.danger.fg"
  | "action.primary.disabled"
  | "text.primary"
  | "text.secondary"
  | "text.brand"
  | "text.on-destructive"
  | "text.disabled"
  | "border.strong"
  | "border.control-hover"
  // Pages 26 to 34 (ORV-323 design 14.2): white on violet, the dark set's action dot, success green, the board's dots.
  | "text.on-action"
  | "action.primary"
  | "feedback.success.fg"
  | "canvas.grid";
export interface Paint {
  token: ArtToken;
  mode: "light" | "dark";
}
export const VIOLET: Paint = { token: "brand.signature", mode: "light" }; // #7A22C7
export const VIOLET_ON_INK: Paint = { token: "brand.signature", mode: "dark" }; // #B07FEE
export const INK: Paint = { token: "surface.canvas", mode: "dark" }; // #16151D
export const PAPER: Paint = { token: "surface.canvas", mode: "light" }; // #F4F4F0
/** Text inks: the first colour of text on a light flood, and on a dark flood (a dark boundary). */
export const TEXT_ON_LIGHT: Paint = { token: "text.primary", mode: "light" };
export const TEXT_ON_LIGHT_2: Paint = { token: "text.secondary", mode: "light" };
export const TEXT_ON_DARK: Paint = { token: "text.primary", mode: "dark" };
export const TEXT_ON_DARK_2: Paint = { token: "text.secondary", mode: "dark" };
/** The grounds and lines the v1.6 pages add (ORV-323 design 2.3, 13.1): the card and board on ink, the warning chip. */
export const CARD_DARK: Paint = { token: "surface.card", mode: "dark" };
export const BOARD_DARK: Paint = { token: "surface.board", mode: "dark" };
export const WARNING_ON_INK: Paint = { token: "feedback.warning.fg", mode: "dark" };
export const WARNING_ON_PAPER: Paint = { token: "feedback.warning.fg", mode: "light" };
/** The hairlines (design 13.1): the Studio's border tokens are transparent under the brand profile, so a hairline reads `surface.hover`. */
export const RULE_ON_INK: Paint = { token: "surface.hover", mode: "dark" };
export const RULE_ON_PAPER: Paint = { token: "surface.hover", mode: "light" };
/** The glass card's rim: a lighter line than the hairline, seen on the violet glow and on ink. */
export const GLASS_RIM: Paint = { token: "border.control-hover", mode: "dark" };
/** The Logo part's own paints (design 2.3): white cards, the strong rule and the misuse page's states. */
export const CARD_LIGHT: Paint = { token: "surface.card", mode: "light" };
export const RULE_CONTROL: Paint = { token: "text.disabled", mode: "light" };
export const DISABLED_GROUND: Paint = { token: "surface.disabled", mode: "light" };
export const DISABLED_RING: Paint = { token: "action.primary.disabled", mode: "light" };
export const BRAND_TEXT_ON_INK: Paint = { token: "text.brand", mode: "dark" };
export const DANGER: Paint = { token: "feedback.danger.fg", mode: "light" };
export const ON_DANGER: Paint = { token: "text.on-destructive", mode: "light" };
/** The Colour and type part's own paints (design 14.2): white on violet, the light hairline, the dark action and success. */
export const ON_ACTION: Paint = { token: "text.on-action", mode: "light" };
export const CONTROL_HOVER_LIGHT: Paint = { token: "border.control-hover", mode: "light" };
export const ACTION_ON_INK: Paint = { token: "action.primary", mode: "dark" };
export const SUCCESS_ON_PAPER: Paint = { token: "feedback.success.fg", mode: "light" };
/** The board's own dots, as the mini screen of page 30 draws them. */
export const GRID_ON_INK: Paint = { token: "canvas.grid", mode: "dark" };

/**
 * The hex a paint resolves to under the brand profile `orivilo`, upper case: what a page prints beside a
 * colour and what a contrast ratio is computed from, so the words follow the paint (spec row 18, W9).
 */
export function hexOfPaint(paint: Paint): string {
  const brand = BRAND_PROFILES[0];
  const token = brand?.tokens.get("semantic", paint.token);
  if (!brand || !token) throw new RangeError(`orivilo-canvas: no semantic token ${paint.token}`);
  return String(brand.tokens.resolve(token, paint.mode).value).toUpperCase();
}

// Art type, gap 20. A line is set at display-lg's size times k, or at a scale style.
export type TypeStyle =
  | "display-md"
  | "heading-lg"
  | "heading-md"
  | "heading-sm"
  | "body-lg"
  | "body-md"
  | "body-sm"
  | "body-xs"
  | "code-md"
  | "label-sm"
  | "label-md";
export interface ArtText {
  text: Text; // brand lines, samples and numerals are data (copy-1)
  size: { k: number } | { style: TypeStyle }; // k from 0.8 to 5, no token
  leading?: "display" | "numeral" | 1.05; // with k only; Thai text always renders "display"
  family?: "display" | "thai-body"; // default: display-lg's family; "thai-body" is Sarabun
  ink: Paint;
  maxWidth?: number;
  /** A part of the line set in another ink, such as the Thai half of "Aa กข" in violet on ink; `copy` names the part by a catalog key. */
  accent?: { match: string; ink: Paint } | { copy: CopyKey; ink: Paint };
  /** A decorative numeral or letter set below 4.5 : 1 on its flood (ORV-323 design 9, item 3): the contrast test skips it. */
  decorative?: true;
  /** The ink drawn at a share of its paint over another paint, such as page 29's "Aa" at .30 over its field (design 14.2). */
  mix?: { over: Paint; share: number };
}

export type PieceContent =
  | { kind: "photo"; image: ImageId; focus?: Pt } // the treatment comes from the image record
  | {
      kind: "scene";
      image: ImageId;
      face: Size; // the flat face the lockup is laid on, in face units
      surface: Paint; // the polygon of the missing state
      // The lockup is laid on the face as an image of the generated file (ORV-308), whose colours
      // are inside it; `tone` and `mode` say which file that is and the test reads them back.
      lockup: {
        width: number;
        tone: "full" | "one-colour";
        mode: "light" | "dark";
        file: `/orv-274/scene-lockup-${"card" | "sign"}.svg`;
      };
    }
  | { kind: "type"; lines: readonly ArtText[] }
  | {
      // The app in a browser window (A): the browser at `design` px laid from `inset` of the tile
      // width, `span` times the tile width wide, so it bleeds off the end and the bottom.
      kind: "window";
      design: Size;
      inset: number;
      span: number;
    }
  | {
      // The phone board screen on the phone picture (B), whole (ORV-312 rows 1 to 4). `status` is the
      // height of the status row, in design px, above the app bar's content.
      kind: "phone";
      image: ImageId;
      screenWidth: number;
      status: number;
    }
  | {
      // The app icon on a phone home screen (C), drawn at a phone's true scale (design rows 3.1 and
      // 4.4) on the upper part of the same picture: every value is design px of the 390 wide screen.
      kind: "icon";
      image: ImageId;
      inset: number; // of the tile width: the body's gap to the start, the end and the top
      grid: {
        cols: number;
        rows: number;
        icon: number;
        start: number;
        pitch: Pt;
        top: number;
        gap: number;
      };
      app: { col: number; row: number; mark: number }; // mark of the icon
    }
  | {
      // The link share card (E): one card centred in the tile, the image at 1.91 : 1.
      kind: "share";
      card: { max: number; margin: number };
      image: Size;
      mark: { size: number; at: Pt };
      logo: { height: number; inset: number };
    }
  | { kind: "lines"; lines: readonly ArtText[] }; // the direction board's `line` piece: words on a flood
export interface PieceRecord {
  id: PieceId;
  board: BoardId;
  box: Box; // in-use boxes come from cellBox()
  flood: Paint; // the tile's ground, and the ground of its missing state
  content: PieceContent;
  caption: CopyKey; // the preview footer's title; the art itself carries no caption
  second: CopyKey; // the preview footer's second line
}
export interface BoardRecord {
  id: BoardId;
  pieces: readonly PieceId[]; // 5 and 7, in the preview's order
  badge: CopyKey; // the node card's meta line: `Badge size="sm"`
  line: CopyKey; // and its body-xs line
  note: CopyKey; // the second caption line of preview page 1
}

/** The five parts of the book (ORV-323 `book-structure-1`): the opening, then four numbered parts. */
export type BookPart = "opening" | "brand" | "logo" | "colour" | "use";
export type BookLayout =
  // v1.6 pages (ORV-323 design section 3)
  | "cover"
  | "contents"
  | "section"
  | "essence"
  | "panels"
  | "market"
  | "positioning"
  | "audience"
  | "vision"
  | "quadrants"
  | "personality"
  | "voice"
  | "messages"
  | "idea"
  | "primary"
  | "versions"
  | "grounds"
  | "construction"
  | "clearspace"
  | "sizes"
  | "misuse"
  | "history"
  | "appicon"
  | "dot"
  // The Colour and type part (ORV-331, design 14.3); `section` and `panels` above serve 26 and 32 too
  | "proportion"
  | "why"
  | "contrast"
  | "darkset"
  | "rules"
  | "scale"
  | "thailatin"
  // The In use part (ORV-332, design 15.4); `section` above serves 35 too
  | "glance"
  | "keyvisual"
  | "glass"
  | "moments"
  | "screen"
  | "phones"
  | "scene"
  | "pair"
  | "print"
  | "stationery"
  | "icons"
  | "motion"
  | "checks";

/** A box as fractions of the 1280 x 800 page: x and w of 1280, y and h of 800 (ORV-323 design, notation). */
export type Frac = Box;
/** One radial glow of a ground: a token mixed at an alpha, an ellipse in percent of the page (design 2.4). */
export interface GlowLayer {
  paint: Paint;
  size: readonly [w: number, h: number]; // percent of the page
  at: readonly [x: number, y: number]; // percent of the page
  stops: readonly (readonly [alpha: number, at: number])[]; // alpha 0 to 1, position in percent of the ellipse
}
/** One glass render laid on a page (design 2.5), the box in fractions of the page. */
export interface GlassPlacement {
  id: GlassId;
  box: Frac;
  opacity?: number;
  blur?: true; // drawn through `elevation.glass.blur`
  fade?: true; // the page's mask on every `glass-close`
  turn?: number; // degrees about the box's centre
  bottomFade?: true; // pages 04 and 09: the box [0 .584 1 .416] from clear to the deep ground (`surface.board`) at 72 %
}
/** One flood of a page of panels, in fractions of the page. */
export interface Panel {
  box: Frac;
  flood: Paint;
}
/** The furniture rows of a v1.6 page: each part's ink, and the mark's tone and mode (design 2.1). */
export interface FurnitureRecord {
  header:
    | false
    | { start: Paint; end: Paint; mark: { tone: "full" | "one-colour"; mode: "light" | "dark" } };
  footer: { start: Paint; end: Paint };
  /** An opener's footer: the number follows the label with a gap, not justified. */
  opener?: true;
}

/** A note of a row of notes: a title over its text (design 2.6 `NotesRow`). */
export interface Note {
  title: ArtText;
  text: ArtText;
}
/** A row of a spec table: a label over a value, each with its ink (design 2.6 `SpecTable`). */
export interface SpecRow {
  label: ArtText;
  value: ArtText;
  h?: number; // the row's height as a fraction of the page where it holds two lines (page 38)
}
export interface ContentsColumn {
  part: Exclude<BookPart, "opening">;
  flood: Paint;
  text: Paint;
  numeral: Paint;
}
export interface NamePanel {
  box: Frac;
  flood: Paint;
  textX: number; // fraction of the page
  label: ArtText;
  line: ArtText;
  notes: readonly ArtText[];
  letters: ArtText;
}
export interface AudienceStep {
  box: Frac;
  flood: Paint;
  chip?: { label: CopyKey; ink: Paint };
  name: ArtText;
  need: ArtText;
  get: ArtText;
  rule: Paint;
}
export interface Quarter {
  box: Frac;
  flood: Paint;
  title: ArtText;
  text: ArtText;
  numeral: ArtText;
}
/** One live sample node of page 12: its tone word, the sample (the page's own Thai) and its place. */
export interface VoiceSample {
  id: "start" | "suggest" | "change" | "error";
  title: CopyKey;
  sample: string; // data, both locales; "\n" is the hand break
  at: Pt; // fractions of the page
}
export interface BookMessage {
  number: ArtText;
  text: ArtText;
}
/** One of the Logo part's marks on a page of the logo's own drawing (design 3). */
export type MarkFigure = "loop" | "opening" | "dot" | "mark";
/** A caption on its cell of the Versions page: a title over its text, on the flood it sits on (design D-17). */
export interface Caption {
  art: "horizontal" | "stacked" | "mark" | "wordmark";
  flood: Paint;
  at: Pt; // fractions of the page
  title: ArtText;
  text: ArtText;
}
/** One third of the Grounds page: the flood, the mark's tone and mode on it, and its two line caption. */
export interface GroundThird {
  flood: Paint;
  tone: "full" | "one-colour";
  mode: "light" | "dark";
  caption: ArtText;
}
/** One step of the size ladder: the mark at `px`, the form the logo gives that height and its stroke. */
export interface SizeStep {
  px: number;
  form: LogoForm;
  stroke: number;
}
export type MisuseId =
  "stretch" | "rotate" | "ring" | "dot" | "close" | "glow" | "font" | "contrast";
/** One cell of the misuse grid: its flood, the misuse, and its caption at the cell's foot or head. */
export interface MisuseCell {
  flood: Paint;
  misuse: MisuseId;
  caption: ArtText;
  at: "foot" | "head";
}
/** One version column of the History page: its mark, its dot, its words and the flood it sits on. */
export interface HistoryVersion {
  key: string;
  flood: Paint;
  ring: string | null; // the ring's path, or null for the live mark of the current version
  dot: "lime" | "violet" | "mark";
  dotRadius: number;
  current?: true;
  name: ArtText;
  change: ArtText;
  why: ArtText;
}
/** One app icon tile of page 24: its side as a fraction of the page's width and its start. */
export interface AppIconTile {
  side: number;
  x: number;
}
/** One step of the dot's growth (page 25): the mark drawn, the duration token and its words. */
export interface DotStep {
  mark: "dot" | "quarter" | "half" | "logo";
  duration: string; // a primitive duration token such as "duration.120"
  name: ArtText;
  time: ArtText;
}
/**
 * One field of page 27's strip: a palette colour, its share of the strip in percent (60, 30, 10) and the words
 * on it. The field has no width of its own: it is the share of the strip less the stack (design 14.7).
 */
export interface ProportionField {
  colour: PaletteId;
  share: number;
  edge?: Paint; // the canvas field's own 1 px edge
  name: ArtText;
  hex: ArtText;
  numeral: ArtText;
  role: ArtText;
}
/** One cell of page 27's stack: a palette colour over a share of the strip's height. */
export interface StackCell {
  colour: PaletteId;
  h: number; // fraction of the page's height
  name: ArtText;
  hex: ArtText;
  role: ArtText;
}
/**
 * A live node of page 28's board: the canvas's own node `id`, its top start and its width as fractions of
 * the page (design 14.6). The board runs at `WHY_ZOOM`, as page 12's does.
 */
export interface WhyNode {
  id: "c-pal" | "c-hist";
  at: readonly [number, number];
  w: number;
}
/** What page 30's mini screen says: an eyebrow, a heading and a lead on its card (design 14.6). */
export interface MiniScreen {
  flood: Paint; // the card
  eyebrow: ArtText;
  heading: ArtText;
  lead: ArtText;
}
/** One reason of page 28: its number and its sentence, drawn as a card on the page. */
export interface WhyReason {
  flood: Paint; // the card
  number: ArtText;
  text: ArtText;
}
/**
 * One pair of page 29: its field, its text paint and its words. The ratio is computed from the two paints'
 * hex when the record is built (`pairRatio`), never typed.
 */
export interface ContrastPair {
  n: number;
  box: Frac; // the field, a panel of the page
  textX: number; // fraction of the page
  flood: Paint; // the ground of the field
  fg: Paint; // the pair's text
  name: ArtText;
  ratio: ArtText;
  unit: ArtText; // ": 1"
  aa: ArtText; // the decoration
  note?: { needs: ArtText; computed: ArtText }; // the first field only
}
/** One row of page 30's hex list: the label, the dot's paint and the hex printed from it. */
export interface DarkSetRow {
  label: ArtText;
  dot: Paint | PaletteId;
  edge?: true;
}
/** One quarter of page 31: its flood, its rule label and its statement. */
export interface RuleQuarter {
  flood: Paint;
  rule: ArtText;
  statement: ArtText;
}
/** One step of page 33: the step as data, the row it sits in and the specimen drawn at that step. */
export interface ScaleRow {
  top: number; // fractions of the page
  h: number;
  px: number;
  leading: number;
  name: ArtText;
  step: ArtText;
  specimen: ArtText;
}
/** A line of art at a place in art px (the box of a scene's art, design 15.2.3): from the start and the top or the bottom. */
export interface PlacedText {
  lines: readonly ArtText[]; // one column, set under each other
  gap?: number;
  x: number;
  y?: number; // from the top
  bottom?: number; // from the bottom, when `y` is not set
  w?: number; // the column's width
}
/** The artwork laid on a scene's face (design 15.2.3): drawn live at the art box in image px. */
export interface SceneArtRecord {
  id: "poster" | "panel" | "badge";
  image: SceneId;
  glow: GlowLayer; // the ground's glow, on the flood `surface.board(dark)` that runs 2 px past the box
  logo: { at: Pt; height: number };
  glass: Box; // `glass-front`, clipped by the art box
  texts: readonly PlacedText[];
}
/** One tile of page 36 (design 15.2.5): its box on the page, its ground and what it shows. */
export interface GlanceTile {
  id: "T1" | "T2" | "T3" | "T4" | "T5" | "T6" | "T7";
  box: Frac;
  flood: Paint; // the tile's ground and the ground of its missing state
  glow?: GlowLayer;
  show:
    | { scene: SceneArtRecord["id"] } // a cover crop of its scene with its art laid on
    | { glass: GlassPlacement } // the glass render on a glowing ground
    | { app: true } // the app tile, centred
    | { phones: { height: number } } // the left phone's body centred, its height this share of the tile
    | { piece: "sign" }; // the `sign` piece drawn by `Scene`
}
/** One tile of page 39 (design D-39): its box, its ground and its live frame's box on the page. */
export interface MomentTile {
  id: "A" | "B" | "C" | "D";
  box: Frac;
  flood: Paint;
  glow?: GlowLayer;
  frame?: Frac;
  rows?: readonly CommandId[]; // tile D's command sheet: the registry ids of its rows, the first active
  cards?: readonly Panel[]; // stacked under the notification: boxes on the page, bottom corners rounded
}
/** A caption block of the phones page: a top hairline, a title of two lines and its label. */
export interface PhoneBlock {
  box: Frac;
  title: ArtText;
  text: ArtText;
}
/** One piece of page 47's stationery (design D-47), in the order they are drawn: box and ground. */
export interface StationeryPiece {
  id: "envelope" | "letterhead" | "front" | "notebook" | "back";
  box: Frac;
  flood: Paint;
  glow?: GlowLayer;
  glass?: GlassPlacement; // a render on the piece, clipped by it
}
/** One arc of page 50: its radius in the view box and the duration token its sweep is read from. */
export interface MotionArc {
  radius: number;
  duration: string; // a primitive duration token such as "duration.120"
  ink: Paint;
  dot: Paint; // the dot at the start
  label: Paint; // the time at the end
}
/** One check of page 51: its numeral, its name and the column it stands in. */
export interface OpenCheck {
  numeral: ArtText;
  name: ArtText;
}
export type BookContent =
  | { kind: "cover"; title: ArtText }
  | { kind: "contents"; columns: readonly ContentsColumn[] }
  | { kind: "section" } // numeral, name and list come from the part and its pages
  | {
      kind: "proportion";
      box: Frac; // the strip
      fields: readonly ProportionField[];
      stack: { w: number; cells: readonly StackCell[] };
    }
  | {
      kind: "why";
      title: ArtText;
      cards: { x: number; y: number; w: number; gap: number }; // fractions of the page
      reasons: readonly WhyReason[];
      nodes: readonly WhyNode[]; // the live nodes of the page's board
    }
  | { kind: "contrast"; pairs: readonly ContrastPair[] }
  | {
      kind: "darkset";
      title: ArtText;
      frame: Frac; // the box of the live mini screen, drawn with the page's own edge
      screen: MiniScreen; // what the mini screen says
      rows: readonly DarkSetRow[];
    }
  | {
      kind: "rules";
      quarters: readonly RuleQuarter[];
      pill: { colour: PaletteId; text: ArtText }; // rule 4's misuse, drawn: a pill, never a button
    }
  | {
      kind: "scale";
      title: ArtText;
      table: Frac;
      rows: readonly ScaleRow[];
      flag: { chip: CopyKey; ink: Paint; text: ArtText };
    }
  | {
      kind: "thailatin";
      eyebrow: ArtText;
      heading: ArtText;
      tagline: ArtText;
      pitch: ArtText;
      rules: readonly (readonly Note[])[]; // two columns
    }
  | { kind: "glance"; tiles: readonly GlanceTile[] }
  | {
      kind: "keyvisual";
      eyebrow: ArtText;
      heading: ArtText;
      lead: ArtText;
      notes: readonly Note[];
    }
  | {
      kind: "glass";
      eyebrow: ArtText;
      title: ArtText;
      rows: readonly SpecRow[];
      note: ArtText;
      frame: Frac; // F38's box, the page draws its own edge
      caption: ArtText;
    }
  | { kind: "moments"; tiles: readonly MomentTile[]; caption: ArtText }
  | {
      kind: "screen";
      frame: Frac;
      piece?: "window"; // page 40: the In use board's window piece, whose tile holds the browser
      edge?: Paint; // the 1 px edge the page draws round the frame
      at: Pt; // the caption, fractions of the page
      title: ArtText;
      sub: ArtText;
    }
  | { kind: "phones"; blocks: readonly [PhoneBlock, PhoneBlock]; note: ArtText }
  | { kind: "scene"; art: SceneArtRecord["id"]; block: Frac; title: ArtText; label: ArtText }
  | {
      kind: "pair";
      photo: Frac;
      photoTitle: ArtText;
      photoSub: ArtText;
      card: { x: number; y: number; scale: number }; // fractions of the page, and the plain scale of the card
      cardTitle: ArtText;
      cardSub: ArtText;
    }
  | { kind: "print"; halves: readonly { piece: "card" | "sign"; title: ArtText; sub: ArtText }[] }
  | { kind: "stationery"; pieces: readonly StationeryPiece[]; caption: ArtText }
  | {
      kind: "icons";
      title: ArtText;
      glyphs: readonly IconName[]; // 16 members of `ICON_SET`
      table: readonly SpecRow[];
      note: ArtText;
    }
  | {
      kind: "motion";
      title: ArtText;
      lead: ArtText;
      items: readonly Note[];
      arcs: readonly MotionArc[];
    }
  | {
      kind: "checks";
      title: ArtText;
      lead: readonly ArtText[]; // two sentences set in one paragraph
      checks: readonly OpenCheck[];
      tested: { label: ArtText; items: readonly ArtText[] };
    }
  | { kind: "essence"; eyebrow: ArtText; heading: ArtText; sample: ArtText; notes: readonly Note[] }
  | { kind: "panels"; panels: readonly NamePanel[] }
  | {
      kind: "market";
      eyebrow: ArtText;
      title: ArtText;
      families: readonly SpecRow[];
      products: readonly SpecRow[];
      rule: Paint;
      open: { chip: CopyKey; ink: Paint; text: ArtText };
    }
  | {
      kind: "positioning";
      eyebrow: ArtText;
      statement: ArtText;
      list: readonly Note[];
      card: { flood: Paint; label: ArtText; claim: ArtText };
    }
  | {
      kind: "audience";
      title: ArtText;
      draft: { label: CopyKey; ink: Paint };
      quote: ArtText;
      insight: ArtText;
      steps: readonly AudienceStep[];
    }
  | {
      kind: "vision";
      vision: { label: ArtText; text: ArtText };
      mission: { label: ArtText; text: ArtText };
    }
  | { kind: "quadrants"; draft: { label: CopyKey; ink: Paint }; quarters: readonly Quarter[] }
  | {
      kind: "personality";
      eyebrow: ArtText;
      note: ArtText;
      line: ArtText;
      traits: ArtText;
      bars: "b-pers";
    }
  | {
      kind: "voice";
      title: ArtText;
      samples: readonly VoiceSample[];
      edges: readonly (readonly [from: VoiceSample["id"], to: VoiceSample["id"]])[];
      list: readonly Note[];
    }
  | {
      kind: "messages";
      tagline: ArtText;
      disc: { flood: Paint; text: ArtText }; // the ink circle the page's second tagline sits in
      list: readonly BookMessage[];
    }
  | {
      kind: "idea";
      eyebrow: ArtText;
      heading: ArtText;
      text: ArtText;
      figures: readonly { figure: MarkFigure; caption: ArtText }[];
      operators: readonly ArtText[];
    }
  | { kind: "primary"; notes: readonly Note[] }
  | {
      kind: "versions";
      captions: readonly Caption[];
      notes: { flood: Paint; list: readonly Note[] };
    }
  | { kind: "grounds"; thirds: readonly GroundThird[] }
  | { kind: "construction"; title: ArtText; rows: readonly SpecRow[]; note: ArtText }
  | { kind: "clearspace"; title: ArtText; notes: readonly Note[] }
  | {
      kind: "sizes";
      title: ArtText;
      ladder: readonly (SizeStep & { label: ArtText; role: ArtText })[];
      notes: readonly Note[];
      panel: {
        flood: Paint;
        rows: readonly (SizeStep & { name: ArtText; strokeLine: ArtText })[];
        note: ArtText;
      };
    }
  | {
      kind: "misuse";
      intro: { flood: Paint; title: ArtText; lead: ArtText };
      cells: readonly MisuseCell[];
    }
  | {
      kind: "history";
      title: ArtText;
      versions: readonly HistoryVersion[];
      note: ArtText;
    }
  | {
      kind: "appicon";
      title: ArtText;
      icons: readonly AppIconTile[];
      tabs: readonly ("light" | "dark")[];
      note: ArtText;
      spec: readonly SpecRow[];
    }
  | {
      kind: "dot";
      eyebrow: ArtText;
      title: ArtText;
      steps: readonly DotStep[];
      notes: readonly Note[];
    };

export interface BookPageRecord {
  n: number; // 1 to the last page of the book
  part: BookPart;
  title: CopyKey; // the preview caption's first line and the contents' name of the page
  section: CopyKey | null; // the end of the top furniture row; none on page 1
  layout: BookLayout;
  ground: Paint;
  /** The glows over the ground, the panels of a page of panels, the glass renders and the furniture. */
  glow?: readonly GlowLayer[];
  panels?: readonly Panel[];
  glass?: readonly GlassPlacement[];
  furniture: FurnitureRecord;
  content?: BookContent;
  second?: CopyKey; // the preview caption's second line: `preview.bookSub` unless set (36: `preview.bookSubUse`)
}

export type Show =
  | { board: BoardId }
  | { piece: PieceId }
  | { book: number }
  | { live: LiveId }
  | { sheet: "base" | "composed" }
  | { logo: "mark" | "horizontal" | "onInk" }
  | { type: "latin" | "thai" }
  | { palette: "all" | PaletteId };
export interface PreviewPageRecord {
  show: Show;
  caption: CopyKey;
  second?: CopyKey;
}
export interface SequenceRecord {
  id: SequenceId;
  title: CopyKey;
  description?: CopyKey; // DialogContent description; the direction board's is image.label
  pages: readonly PreviewPageRecord[];
}

export type Treatment = "violet" | "paper" | "photo" | "render";
export interface ImageCheck {
  subject: string; // what the checker saw, one sentence
  noText: true;
  noMarks: true | { exactlyOne: true; matchesReference: true }; // the object form on brand-hero only
  licence: string;
  checkedBy: string;
  checkedOn: string; // YYYY-MM-DD
}
/** A phone in a picture, measured in image px: the frame, the display, its corner and the camera pill. */
export interface Device {
  body: Box;
  screen: Box;
  radius: number;
  island: Box;
}
/** An AI image: made from the prompt beside its file, checked for no text and no marks. */
export interface AiImageRecord {
  id: Exclude<ImageId, GlassId>;
  file: `/orv-274/${Exclude<ImageId, GlassId>}.webp`;
  promptFile: `${Exclude<ImageId, GlassId>}.prompt.md`; // beside the WebP: a byte copy of the v1.prompt.md it was made from
  prompt: string; // the text sent to Codex, word for word
  width: number; // of the WebP
  height: number;
  treatment: "violet" | "paper" | "photo";
  quad?: Quad; // the scenes: measured corners, percent of the image
  device?: Device; // the phone picture only: measured boxes in image px (design row 4.1)
  devices?: readonly [Device, Device]; // the two phones' picture: the left, then the right (design 15.2.4)
  clip?: string; // the badge: the face less its slot, as `path()` data in face px (design 15.2.2)
  reference?: string; // brand-hero only: the mark image passed to Codex
  generatedWith: string;
  generatedOn: string;
  termsUrl: string;
  check: ImageCheck;
}
/** A glass key visual: rendered by `scripts/glass-mark.mjs` from the mark's geometry, no image model (`book-glass-1`). */
export interface GlassRecord {
  id: GlassId;
  file: `/orv-274/${GlassId}.webp`;
  makerFile: `${GlassId}.maker.md`; // beside the WebP: the script and the view's parameters
  maker: {
    script: "scripts/glass-mark.mjs";
    /** The camera: rotation of the mark in radians, the distance, the field of view, and the camera's offset. */
    view: { rx: number; ry: number; rz: number; dist: number; fov: number; ox: number; oy: number };
  };
  width: number;
  height: number;
  treatment: "render";
  madeOn: string;
  quad?: undefined;
  device?: undefined;
  devices?: undefined;
  clip?: undefined;
  reference?: undefined;
}
export type ImageRecord = AiImageRecord | GlassRecord;

/** One row of a list. Which fields a row uses depends on the body's `look`. */
export interface RowRecord {
  id: string;
  name: Text | { axis: AxisId };
  value?: Text;
  key?: string; // a version, an origin or a numeral, set in code or numeral style
  number?: number; // a bar's value, a segment's share, a contrast ratio
  palette?: PaletteId; // a segment's colour, from PALETTE
  colours?: readonly string[]; // a version's swatches, data colour
  pair?: { fg: string; bg: string }; // a contrast pair, data colour
  badge?: CopyKey;
}

export interface PortRecord {
  id: string; // the handle id; unique within its node
  kind: PortKind;
  name: Text;
}
export interface ChapterRecord {
  id: ChapterId | "overview";
  number: string | null; // "00" to "07", data
  title: CopyKey;
  // the node whose top start corner carries the chapter title at far zoom: the card whose top start
  // corner is clear: the chapter's lead image when the first card has another card close above it
  // (01 the direction board, 03 the palette)
  anchor: string | null;
  nodes: readonly string[]; // what the chapter button frames; the overview frames the whole board
}
export interface EdgeRecord {
  n: number;
  from: { node: string; port: string };
  to: { node: string; port: string };
  meaning: EdgeMeaning;
  label?: false;
}
export interface FrameRecord {
  id: LiveId;
  story: string; // the catalog story the live page comes from
  width: number; // the page's design width
  height: number; // the frame's height on the node card
  start: number; // design px down from the top
  startAt?: string; // a selector inside the page: the frame starts at its top less `space.inset-md`
  fade?: true; // the cropped bottom fades into the page's own canvas colour
}
export interface DemoPoint {
  n: number;
  x: number; // percent of the image
  y: number;
  hex: string; // read from the pixels of the photograph, never typed to match the palette
  palette: PaletteId; // the PALETTE colour nearest to the read hex by straight RGB distance
}
export type RowsLook =
  | "plain"
  | "pairs"
  | "bars"
  | "chips"
  | "attributes"
  | "named"
  | "reasons"
  | "versions"
  | "segments";
export type BodyRecord =
  | {
      kind: "rows";
      look: RowsLook;
      head?: { text: Text; style: TypeStyle; sub?: Text };
      rows: readonly RowRecord[];
      note?: CopyKey;
    }
  | {
      kind: "quote";
      quote: string;
      lang: "th" | "en";
      gloss?: CopyKey;
      size?: "md"; // body-lg unless set
      note?: CopyKey;
      badges?: readonly CopyKey[];
    }
  | { kind: "board"; board: BoardId } // the board as media, then its meta line
  | { kind: "logo"; part: "build" | "history" | "mark"; note?: CopyKey }
  | { kind: "type" }
  | { kind: "palette" }
  | { kind: "contrast"; rows: readonly RowRecord[] }
  | { kind: "demo"; image: ImageId; points: readonly DemoPoint[] }
  | { kind: "book"; part: BookPart } // the stack: the part's first page and two sheet edges
  | { kind: "sheet"; sheet: "base" | "composed" }
  | { kind: "page"; page: LiveId };
export interface NodeRecord {
  id: string;
  chapter: ChapterId;
  kind: BoardNode["data"]["kind"];
  title: CopyKey;
  width: number;
  x: number;
  y: number;
  pad: "text" | "media";
  open?: { sequence: SequenceId; page: number; count?: number }; // count: the sequence's length unless set
  inputs: readonly PortRecord[];
  outputs: readonly PortRecord[];
  source?: string;
  body: BodyRecord;
}

// ---- helpers

function at<T>(items: readonly T[], i: number): T {
  const item = items[i];
  if (item === undefined) throw new RangeError(`orivilo-canvas: no item at ${i}`);
  return item;
}
const c = (key: CopyKey, params?: FillParams): Text =>
  params ? { copy: key, params } : { copy: key };
const d = (s: string): Text => ({ data: s });
function art(
  text: Text,
  size: ArtText["size"],
  ink: Paint,
  rest: Partial<
    Pick<ArtText, "leading" | "family" | "maxWidth" | "accent" | "decorative" | "mix">
  > = {},
): ArtText {
  return { text, size, ink, ...rest };
}
const port = (id: string, kind: PortKind, name: Text): PortRecord => ({ id, kind, name });

// ---- the brand's own lines (data, never copy)

/** The name written in Thai: data in both locales, set into `book.name.inThai` (the English catalog holds no Thai). */
const NAME_IN_THAI = "ออริวิโล";
const TAGLINE = "Give your ideas a world.";
const TAGLINE_TH = "ให้ไอเดีย\nมีตัวตน";
const VOICE_TH = "ให้ไอเดียมีตัวตน\nและไปต่อได้จริง";
export const TYPE_SAMPLE = "Aa กข";
const TYPE_FACES = "Inter, Anuphan, Sarabun";

// ---- palette

export const PALETTE: readonly { id: PaletteId; hex: string; name: CopyKey; role: CopyKey }[] = [
  { id: "violet", hex: "#7A22C7", name: "palette.violet", role: "role.violet" },
  { id: "violetDark", hex: "#B07FEE", name: "palette.violetDark", role: "role.violetDark" },
  { id: "ink", hex: "#16151D", name: "palette.ink", role: "role.ink" },
  { id: "canvas", hex: "#F4F4F0", name: "palette.canvas", role: "role.canvas" },
  { id: "lime", hex: "#D9F66F", name: "palette.lime", role: "role.lime" },
];

// ---- images

const MADE_WITH = "Codex CLI, built-in image generation";
const MADE_ON = "2026-11-17";
const PHONE_MADE_ON = "2026-11-25";
const TERMS = "https://openai.com/policies/terms-of-use/";
const LICENCE = "AI image made with Codex from the prompt beside it; for this demo only";
const CHECKED_BY = "main session, ORV-274 comment 10653";
const GLASS_SCRIPT = "scripts/glass-mark.mjs";
const GLASS_MADE_ON = "2026-11-30";
/** The four scenes of the In use part: made with the same tool on the day of the glass renders, checked by the main session (ORV-332 comment 11010). */
const SCENES_MADE_ON = "2026-11-30";
const SCENES_CHECKED_BY = "main session, ORV-332 comment 11010";
const SCENES_CHECKED_ON = "2026-12-05";
/**
 * The badge's face less the clip's hole and its slot, in face px from the face's top start (design 15.2.2):
 * the rounded rectangle 392 x 596 with 25 px corners grown by one px on every side (ORV-329 S3-3, so no hairline of
 * the scene's plate stays outside the art), then the clip plate and the slot, cut out by the even-odd rule.
 */
const BADGE_CLIP =
  "M 25 -1 H 367 A 26 26 0 0 1 393 25 V 571 A 26 26 0 0 1 367 597 H 25 A 26 26 0 0 1 -1 571 V 25 A 26 26 0 0 1 25 -1 Z M 170 -1 V 28 H 165 Q 155 28 155 38 V 39 Q 155 49 165 49 H 227 Q 237 49 237 39 V 38 Q 237 28 227 28 H 222 V -1 Z";
const HERO_REFERENCE = "orivilo-mark-on-ink.svg.png, the real mark rendered from its SVG";

function check(subject: string, noMarks: ImageCheck["noMarks"] = true): ImageCheck {
  return {
    subject,
    noText: true,
    noMarks,
    licence: LICENCE,
    checkedBy: CHECKED_BY,
    checkedOn: MADE_ON,
  };
}

export const IMAGES: readonly ImageRecord[] = [
  {
    id: "brand-hero",
    file: "/orv-274/brand-hero.webp",
    promptFile: "brand-hero.prompt.md",
    prompt: `Use case: Hero photograph for a brand identity presentation page of ORIVILO, a platform that helps founders turn what they want their brand to be into real things. The whole picture is flooded with the brand's violet, the way a brand guideline page stages one colour across wall, floor and furniture.
Asset type: Art-directed studio brand photograph, 3:4 portrait.
Primary request: One Thai woman founder in her early thirties in a studio set that is entirely saturated violet (close to #7A22C7): seamless violet wall, violet floor, and a simple violet block table beside her. She wears a plain near-black (#16151D) crewneck sweatshirt with the brand mark from the reference image printed small and flat on the left chest, and off-white trousers. She is caught mid-work, leaning one hip on the table, holding up one large blank off-white paper card and looking at it with a relaxed, genuinely pleased face. A few more blank off-white cards lie on the violet table.
The mark: reproduce it exactly as in the reference image and nothing else: one thick open ring, open at the upper right, with one round dot sitting in that gap. The ring is white, the dot is light violet. About 5 cm wide on the chest, flat print, crisp edges, not distorted, not redrawn, no extra shapes, no letters.
Scene/backdrop: Seamless violet studio cyclorama, no props other than the violet block table and the paper cards. Clean, bold, graphic.
Style/medium: Contemporary editorial brand photography, real person, natural skin, 50 mm lens, sharp focus on the person, full colour, high saturation in the violet set, true near-black and off-white.
Composition/framing: Portrait frame. She stands slightly right of centre, seen from mid-thigh up, with clear violet space above her head and on the left. The chest mark is fully visible and faces the camera.
Lighting/mood: Soft large studio light from the upper left, gentle shadow on the violet wall. Confident, warm, playful but orderly; the thrill of starting something new.
Color palette: Violet #7A22C7 across the whole set; near-black #16151D sweatshirt; off-white #F2F1EC cards and trousers; natural skin tones. No other colours.
Text (verbatim): none.
Constraints: No readable text, letters or numbers anywhere. Exactly one brand mark in the picture, on the chest. No other logos. No screens, phones or laptops. Hands have five natural fingers. She does not look at the camera and does not point.
Avoid: stock-photo grin, thumbs up, pointing, business suit, headphones, gradients, neon glow, lens flare, lime or green, purple that drifts to blue or pink, heavy vignette, CGI or plastic skin, watermark, border, frame, transparent areas. The image is fully opaque and fills every pixel to all four edges.`,
    width: 1086,
    height: 1448,
    treatment: "photo",
    reference: HERO_REFERENCE,
    generatedWith: MADE_WITH,
    generatedOn: MADE_ON,
    termsUrl: TERMS,
    check: check(
      "A Thai woman founder in a violet studio holding a blank card, with the real mark printed small on her dark sweatshirt",
      { exactlyOne: true, matchesReference: true },
    ),
  },
  {
    id: "direction-team",
    file: "/orv-274/direction-team.webp",
    promptFile: "direction-team.prompt.md",
    prompt: `Use case: Direction board (mood board made before any logo exists) for a brand whose intent is "make intent tangible": it helps founders and small teams turn what they want their brand to be into things they can build. Intent lines this image shows: "a small team trying things out, real materials, the making process, details of the work" and "the thrill of starting something new, with space and structure that help decide".
Asset type: Documentary photograph, 4:3 landscape, 1448x1086.
Primary request: A small founding team of three in their late twenties and thirties, Thai, deciding the direction of their brand together at one large table, working with real printed material, caught in the middle of the work.
Scene/backdrop: A bright, uncluttered studio with a pale plaster wall and a large window out of frame on the left. One wide pale wooden table. Plenty of empty wall and empty table.
Subject: On the table, an ordered spread of printed colour swatches, blank paper cards and a few sheets with soft unreadable grey blocks where type would be, laid in loose rows. One person leans in and places a single violet swatch into a row of off-white, grey and near-black swatches. A second person holds two cards side by side, comparing. A third stands a little back, watching, relaxed. Everyday clothes in plain muted colours. Natural, unposed, quietly glad faces; nobody looks at the camera.
Style/medium: Candid editorial documentary photography, natural colour, 35 mm lens, shallow but not extreme depth of field, focus on the hands and the swatches.
Composition/framing: Shot from standing height at a slight downward angle across the table. The hands and the swatch rows sit in the lower right two thirds; the upper left third is quiet wall and light. People are partly cropped by the frame.
Lighting/mood: Soft late-morning daylight from the left, gentle shadows. Calm, focused, hopeful; the start of something.
Color palette: Warm off-white, pale wood, soft grey, near-black, and one clear violet close to #7A22C7 only on the swatch being placed and one more swatch on the table.
Materials/textures: Matte paper, pale wood grain, cotton and linen clothing.
Text (verbatim): none.
Constraints: No readable text, letters, numbers or symbols anywhere. No logos or brand marks of any kind. No screens showing content: no laptop, phone or monitor in view. No pointing at a screen. Hands have five natural fingers.
Avoid: stock-photo poses, staged laughing, business suits, whiteboards with writing, sticky-note walls, sparkles, robots, neon glow, rainbow gradients, lime or green accents, heavy vignette, CGI look, watermark, border, frame, transparent areas. The image is fully opaque and fills every pixel to all four edges.`,
    width: 1448,
    height: 1086,
    treatment: "violet",
    generatedWith: MADE_WITH,
    generatedOn: MADE_ON,
    termsUrl: TERMS,
    check: check(
      "Three people at a wide pale table placing colour swatches and cards in rows, with no screens in view",
    ),
  },
  {
    id: "direction-making",
    file: "/orv-274/direction-making.webp",
    promptFile: "direction-making.prompt.md",
    prompt: `Use case: Mood board photograph for the ORIVILO brand direction, a platform that turns what a founder wants their brand to be into real things. The picture is turned to one violet tone in the layout, so it must read in light and dark shapes alone. Intent line: Make intent tangible; real materials, the making process.
Asset type: Art-directed close-up photograph, 4:3 landscape, 1448x1086.
Primary request: Two hands building a small open paper model, caught in the moment one hand presses a fold into place.
Scene/backdrop: A dark matte worktable, near-black, filling the frame, so the pale paper and the hands stand out as light shapes.
Subject: Two hands with plain sleeves rolled to the forearm; one holds a curved off-white paper form steady, the other presses its edge. A few clean paper offcuts and a bone folder lie on the table. Nothing else.
Style/medium: Contemporary editorial brand photography, real materials, 50 mm macro, sharp focus on the fingertips and the paper edge, full colour.
Composition/framing: Seen from above at about 60 degrees. The model and the hands sit in the left two thirds, large in frame; the right third is empty dark table. Strong diagonal from lower left to upper right.
Lighting/mood: One soft key light from the upper left, deep shadow on the table, bright paper edges. Careful, concrete, unhurried.
Color palette: Near-black #16151D table, off-white #F2F1EC paper, natural skin tones. No other colours.
Text (verbatim): none.
Constraints: No readable text, letters, numbers or symbols anywhere. No logos or brand marks of any kind. No screens. No ring with a dot, no open circle with a dot, nothing that reads as a logo. Hands have five natural fingers. Strong separation of light and dark so the picture reads when turned to one colour: a light subject against a darker ground, large simple shapes. Plain sleeves, no jewellery, no rings, no watch.
Avoid: stock-photo poses, staged laughing, business suits, whiteboards with writing, sticky-note walls, sparkles, robots, brains, infinity signs, neon glow, rainbow gradients, lime or green accents, busy patterns, heavy vignette, CGI look, watermark, border, frame, transparent areas. Pale or mid-grey table, scattered tools, coloured paper. The image is fully opaque and fills every pixel to all four edges.`,
    width: 1448,
    height: 1086,
    treatment: "violet",
    generatedWith: MADE_WITH,
    generatedOn: MADE_ON,
    termsUrl: TERMS,
    check: check("Two hands pressing a fold into a small curved paper model on a dark table"),
  },
  {
    id: "direction-place",
    file: "/orv-274/direction-place.webp",
    promptFile: "direction-place.prompt.md",
    prompt: `Use case: Mood board photograph for the ORIVILO brand direction. The picture is turned to a soft paper tone in the layout, so it must read in light and dark shapes alone. Intent line: the thrill of starting something new, with space and structure that help decide.
Asset type: Art-directed interior photograph, 4:3 landscape, 1448x1086.
Primary request: A bright, nearly empty studio in the morning, ready for work to begin, with long shadows that draw a clear structure across the floor.
Scene/backdrop: A large room with pale plaster walls and a pale concrete floor; a tall window out of frame on the left throws a grid of light and window-bar shadows across the floor and the far wall.
Subject: One long pale table, empty but for a short stack of blank off-white paper, and one simple chair pushed in. Open floor and wall around it.
Style/medium: Contemporary editorial architecture photography, natural colour, 35 mm lens, level camera.
Composition/framing: Camera at standing height, level. The table in the lower third, off centre to the left; the shadow grid fills the right half. Large calm areas of wall.
Lighting/mood: Low morning sun, crisp long shadows, high contrast between lit and shaded areas. Calm, open, expectant.
Color palette: Off-white #F2F1EC walls, pale concrete, pale wood, near-black #16151D chair. No other colours.
Text (verbatim): none.
Constraints: No readable text, letters, numbers or symbols anywhere. No logos or brand marks of any kind. No screens. No ring with a dot, no open circle with a dot, nothing that reads as a logo. Strong separation of light and dark so the picture reads when turned to one colour: large simple shapes. No people.
Avoid: stock-photo poses, business suits, whiteboards with writing, sticky-note walls, sparkles, robots, brains, infinity signs, neon glow, rainbow gradients, lime or green accents, busy patterns, heavy vignette, CGI look, watermark, border, frame, transparent areas. Plants, furniture clutter, coloured objects. The image is fully opaque and fills every pixel to all four edges.`,
    width: 1448,
    height: 1086,
    treatment: "paper",
    generatedWith: MADE_WITH,
    generatedOn: MADE_ON,
    termsUrl: TERMS,
    check: check(
      "A bright, nearly empty studio with a long table, one chair and window shadows across the floor",
    ),
  },
  {
    id: "scene-card",
    file: "/orv-274/scene-card.webp",
    promptFile: "scene-card.prompt.md",
    prompt: `Use case: Brand scene for the ORIVILO brand identity presentation. A blank business card on a violet desk; the real logo is placed on the card face later in the layout, so the card must stay completely blank.
Asset type: Art-directed still-life photograph, 1:1 square, 1254x1254.
Primary request: One blank white business card lying on a desk whose whole surface is saturated violet (close to #7A22C7), seen from about 45 degrees above.
Scene/backdrop: The violet desk fills the frame edge to edge; at the top a violet wall meets it in a soft curve, the same violet.
Subject: One blank white card, standard business card proportions, lying flat. Its four corners sit near these points of the frame, from the top left corner of the card clockwise: 24% across and 38% down; 72% across and 30% down; 78% across and 58% down; 30% across and 67% down. A second card lies half under it, also blank. A pencil in near-black lies at the lower edge.
Style/medium: Contemporary editorial brand photography, real paper, sharp focus on the card, full colour, high saturation in the violet set.
Composition/framing: Square. The card large and slightly right of centre, its long side rising gently to the right. Clear violet space around it.
Lighting/mood: Soft large light from the upper left, a short soft shadow under the card's lower edge. Bold, graphic, calm.
Color palette: Violet #7A22C7 across the set; white #FFFFFF cards; near-black #16151D pencil. No other colours.
Text (verbatim): none.
Constraints: Exactly one flat blank surface for the mark (the top card's face), its four corners near the targets above, evenly lit, with no glare, curl or text on it. That surface is one even white with nothing on it: no texture, print, emboss or edge colour. No text, letters, numbers, logos, marks, icons or interface anywhere in the image. No people and no hands.
Avoid: mockup-template look, glossy reflections, clutter, sparkles, neon glow, gradients, purple that drifts to blue or pink, lime or green, heavy vignette, CGI look, watermark, border, frame, transparent areas. Wood, marble, plants, a laptop, a coffee cup. The image is fully opaque and fills every pixel to all four edges.`,
    width: 1254,
    height: 1254,
    treatment: "photo",
    // Measured on the made image, percent of the image (design revision 5.1, "04 Brand in use").
    quad: [
      [21.7, 39.7],
      [72.7, 31.8],
      [78.7, 61.5],
      [27.4, 68.2],
    ],
    generatedWith: MADE_WITH,
    generatedOn: MADE_ON,
    termsUrl: TERMS,
    check: check(
      "A blank white business card on a violet desk, a second card half under it and a pencil",
    ),
  },
  {
    id: "scene-sign",
    file: "/orv-274/scene-sign.webp",
    promptFile: "scene-sign.prompt.md",
    prompt: `Use case: Brand scene for the ORIVILO brand identity presentation. A blank violet wall panel in a dark entrance; the real logo is placed on the panel later in the layout, so the panel must stay completely blank.
Asset type: Art-directed architectural photograph, 1:1 square, 1254x1254.
Primary request: One flat rectangular violet panel (close to #7A22C7) mounted on a near-black wall, seen from the left at about 25 degrees.
Scene/backdrop: A near-black matte wall (#16151D) and a dark floor; nothing else in the room.
Subject: One flat matte violet panel, about twice as wide as it is tall, with square corners, lit evenly. Its four corners sit near these points of the frame, from the top left corner of the panel clockwise: 18% across and 30% down; 82% across and 23% down; 82% across and 69% down; 18% across and 61% down.
Style/medium: Contemporary architectural photography, real materials, sharp focus, full colour.
Composition/framing: Square. The panel fills the middle of the frame, its right edge nearer the camera than its left.
Lighting/mood: One soft wash light from above evenly lighting the panel, the wall falling off to near-black at the edges. Confident, quiet.
Color palette: Violet #7A22C7 panel; near-black #16151D wall and floor. No other colours.
Text (verbatim): none.
Constraints: Exactly one flat blank surface for the mark (the panel), its four corners near the targets above, evenly lit, with no glare, curl or text on it. The panel face is one even violet with no seams, screws, letters or reflections. No text, letters, numbers, logos, marks, icons or interface anywhere in the image. No people and no hands.
Avoid: mockup-template look, glossy reflections, a second blank surface, clutter, sparkles, neon glow, gradients, purple that drifts to blue or pink, lime or green, heavy vignette, CGI look, watermark, border, frame, transparent areas. Neon tubes, backlit glow, plants, a reception desk, a person. The image is fully opaque and fills every pixel to all four edges.`,
    width: 1254,
    height: 1254,
    treatment: "photo",
    quad: [
      [16.7, 32.3],
      [82.8, 24.1],
      [82.8, 71.2],
      [16.7, 64.8],
    ],
    generatedWith: MADE_WITH,
    generatedOn: MADE_ON,
    termsUrl: TERMS,
    check: check("A blank violet panel on a near-black wall in a dark entrance"),
  },
  {
    // A blank phone, made for this story (ORV-309 row 4.1): the live screen is laid on its display by
    // code, so it is a straight-on view and a plain scale and translate place a screen on it.
    id: "scene-phone",
    file: "/orv-274/scene-phone.webp",
    promptFile: "scene-phone.prompt.md",
    prompt: `Use case: product-mockup
Asset type: Blank device scene for a brand guideline. A live app screen is placed on the phone's display afterwards by code, so the display must be an empty, flat, straight-on rectangle.
Primary request: A photorealistic studio product photograph of one modern flagship smartphone standing perfectly upright, seen exactly straight on from the front, with its display switched off, in front of a seamless saturated violet backdrop.
Scene/backdrop: A seamless studio backdrop in one saturated violet, close to #7A22C7, with a very soft, slightly darker falloff toward the corners. Nothing else in the scene. No table edge, no horizon line, no props.
Subject: One smartphone in the proportions of a current large flagship phone (about 1 wide to 2.05 tall). A slim brushed dark titanium frame with softly rounded corners is visible as a thin band around the whole front. Uniform, very thin black bezel of equal width on all four sides. The display is one large rounded rectangle, switched off, a flat even matte near-black (#16151D), completely empty, with no reflection, no glare streak, no highlight and no content. At the top centre of the display, a small black pill-shaped camera cutout. Thin side buttons just visible on the left and right edges of the frame.
Style/medium: Photorealistic high-end product photography, the look of a premium device mockup. Crisp edges, real metal and glass materials.
Composition/framing: Tall portrait image, aspect ratio about 1:2. The phone is centred horizontally and vertically, perfectly vertical, no tilt, no rotation, no perspective: its edges are parallel to the image edges. The whole phone is inside the frame. The phone takes about 78% of the image width and about 84% of the image height, leaving an even violet margin on every side. Orthographic, straight-on view, as shot with a long lens from the front.
Lighting/mood: Soft, even studio light. A soft, short contact-free shadow on the backdrop directly behind and slightly below the phone so it reads as a real object floating a few centimetres in front of the wall. A fine, subtle highlight along the metal frame only. Calm, precise, modern.
Color palette: Violet #7A22C7 backdrop; near-black #16151D display and bezel; dark titanium grey frame. No other colours.
Materials/textures: Brushed titanium frame, matte black glass.
Text (verbatim): none
Constraints: The display stays completely blank and uniformly dark from edge to edge. The image is fully opaque and fills every pixel to all four edges. The phone front is perfectly flat to the camera.
Avoid: no text, no letters, no numbers, no logo, no brand mark, no icons, no user interface, no wallpaper, no clock, no reflections on the display, no hand, no stand, no table, no second device, no watermark, no border.`,
    width: 800,
    height: 1600,
    treatment: "photo",
    device: {
      body: { x: 76, y: 119, w: 648, h: 1346 },
      screen: { x: 95, y: 138, w: 611, h: 1313 },
      radius: 80,
      island: { x: 332, y: 157, w: 137, h: 35 },
    },
    generatedWith: MADE_WITH,
    generatedOn: PHONE_MADE_ON,
    termsUrl: TERMS,
    check: {
      ...check("A blank phone standing upright on a violet backdrop, its display off"),
      checkedOn: PHONE_MADE_ON,
    },
  },
  {
    id: "scene-two-phones",
    file: "/orv-274/scene-two-phones.webp",
    promptFile: "scene-two-phones.prompt.md",
    prompt: `Studio product photograph, landscape format, 3:2.

Two identical modern smartphones with thin black bezels stand upright side by side on a seamless matte violet surface, with a seamless violet backdrop behind them. The violet is one flat colour close to #7A22C7, the same on the floor and the wall.

Both phones face the camera exactly straight on: no tilt, no rotation, no perspective, perfectly vertical edges, the whole front of each phone visible.

Both screens are switched off: plain solid black from edge to edge. No reflections, no glare, no icons, no text, no logos, no wallpaper.

The two phones are the same size. Each is about 60 percent of the image height and centred vertically. There is a gap of about one phone width between them, and wide empty violet space to the left and to the right.

Soft, even studio light from the upper left. A soft, short shadow on the floor under each phone.

Nothing else in the scene: no hands, no people, no plants, no props, no text anywhere, no brand marks, no gradient glow, no light effects.

Photorealistic, sharp, clean.`,
    width: 1536,
    height: 1024,
    treatment: "photo",
    devices: [
      {
        body: { x: 340, y: 168, w: 345, h: 684 },
        screen: { x: 353.9, y: 178.1, w: 317.2, h: 667.9 },
        radius: 40.6,
        island: { x: 477, y: 187.9, w: 71.1, h: 18.1 },
      },
      {
        body: { x: 852, y: 168, w: 346, h: 684 },
        screen: { x: 865.9, y: 178.1, w: 318.2, h: 667.9 },
        radius: 40.8,
        island: { x: 989.3, y: 187.9, w: 71.3, h: 18.2 },
      },
    ],
    generatedWith: MADE_WITH,
    generatedOn: SCENES_MADE_ON,
    termsUrl: TERMS,
    check: {
      ...check("Two blank phones standing upright on a violet backdrop, their screens off"),
      checkedBy: SCENES_CHECKED_BY,
      checkedOn: SCENES_CHECKED_ON,
    },
  },
  {
    id: "scene-poster",
    file: "/orv-274/scene-poster.webp",
    promptFile: "scene-poster.prompt.md",
    prompt: `Night photograph of a city wall, landscape format, 3:2, taken exactly straight on.

A wide exterior wall of dark charcoal ribbed concrete panels with fine vertical grooves fills the whole frame. The wall is almost black, with soft cool highlights along the ribs.

Centred on the wall hangs one portrait poster case: a slim, flat, dark graphite metal frame, aspect ratio 2:3, about 62 percent of the image height. A narrow linear lamp sits on the wall a little above the case and throws a soft white pool of light down over it.

The face of the poster case is completely blank: one flat, even, saturated violet colour close to #7A22C7 from edge to edge, like a sheet of plain coloured paper behind glass. No text, no logo, no picture, no pattern, no reflection, no glare, no gradient on the violet face.

The camera faces the wall with no tilt and no perspective: the poster case is a perfect upright rectangle with vertical sides and horizontal top and bottom.

Below the wall is a strip of dark stone paving, slightly damp, about 14 percent of the image height.

Nothing else in the scene: no people, no cars, no plants, no signs, no text anywhere, no brand marks, no stickers, no graffiti.

Photorealistic, sharp, moody, low key.`,
    width: 1536,
    height: 1024,
    treatment: "photo",
    quad: [
      [35.87, 16.21],
      [64.13, 16.21],
      [64.13, 77.15],
      [35.87, 77.15],
    ],
    generatedWith: MADE_WITH,
    generatedOn: SCENES_MADE_ON,
    termsUrl: TERMS,
    check: {
      ...check("A blank violet poster case on a dark ribbed concrete wall at night, under a lamp"),
      checkedBy: SCENES_CHECKED_BY,
      checkedOn: SCENES_CHECKED_ON,
    },
  },
  {
    id: "scene-panel",
    file: "/orv-274/scene-panel.webp",
    promptFile: "scene-panel.prompt.md",
    prompt: `Night photograph inside an underground station concourse, landscape format, 3:2, taken exactly straight on.

A wall of dark glazed charcoal tiles fills the frame. Mounted in the middle of the wall is one wide backlit advertising panel with a slim black metal frame, aspect ratio 2:1, about 46 percent of the image height and about 62 percent of the image width, centred.

The face of the panel is completely blank: one flat, even, saturated violet colour close to #7A22C7 from edge to edge. No text, no logo, no picture, no pattern, no reflection, no glare, no gradient on the violet face.

The camera faces the wall with no tilt and no perspective: the panel is a perfect rectangle with horizontal top and bottom and vertical sides.

Above, a dark ceiling with two thin lines of cool white strip light running left to right. Below the wall, a polished dark stone floor with a faint yellow tactile safety line, and a soft reflection of the panel on the floor.

Nothing else in the scene: no people, no trains, no benches, no signs, no text anywhere, no brand marks, no stickers.

Photorealistic, sharp, cinematic, low key.`,
    width: 1536,
    height: 1024,
    treatment: "photo",
    quad: [
      [19.92, 30.47],
      [80.08, 30.47],
      [80.08, 68.07],
      [19.92, 68.07],
    ],
    generatedWith: MADE_WITH,
    generatedOn: SCENES_MADE_ON,
    termsUrl: TERMS,
    check: {
      ...check("A blank violet backlit panel on a dark tiled wall in a station"),
      checkedBy: SCENES_CHECKED_BY,
      checkedOn: SCENES_CHECKED_ON,
    },
  },
  {
    id: "scene-badge",
    file: "/orv-274/scene-badge.webp",
    promptFile: "scene-badge.prompt.md",
    prompt: `Studio product photograph, landscape format, 3:2, taken exactly straight on.

One staff ID badge hangs in the centre of the frame from a plain matte black lanyard strap that runs straight up and out of the top of the picture. A small black metal clip joins the strap to the badge.

The badge is a portrait card with rounded corners, aspect ratio 2:3, about 58 percent of the image height. The whole face of the card is completely blank: one flat, even, saturated violet colour close to #7A22C7 from edge to edge. No text, no logo, no photo, no pattern, no reflection, no glare, no gradient on the violet face. The card hangs perfectly straight: vertical sides, horizontal top and bottom, no tilt, no perspective.

The background is a seamless very dark charcoal wall, almost black, with a soft pool of cool light behind the badge and a faint soft shadow of the badge on the wall.

Nothing else in the scene: no hands, no people, no props, no text anywhere, no brand marks.

Photorealistic, sharp, cinematic, low key.`,
    width: 1536,
    height: 1024,
    treatment: "photo",
    quad: [
      [37.24, 28.03],
      [62.76, 28.03],
      [62.76, 86.23],
      [37.24, 86.23],
    ],
    clip: BADGE_CLIP,
    generatedWith: MADE_WITH,
    generatedOn: SCENES_MADE_ON,
    termsUrl: TERMS,
    check: {
      ...check("A blank violet staff badge on a black lanyard against a dark wall"),
      checkedBy: SCENES_CHECKED_BY,
      checkedOn: SCENES_CHECKED_ON,
    },
  },
  {
    id: "glass-front",
    file: "/orv-274/glass-front.webp",
    makerFile: "glass-front.maker.md",
    maker: {
      script: GLASS_SCRIPT,
      view: { rx: -0.32, ry: 0.42, rz: 0, dist: 330, fov: 30, ox: 0, oy: 0 },
    },
    width: 1400,
    height: 1400,
    treatment: "render",
    madeOn: GLASS_MADE_ON,
  },
  {
    id: "glass-hero",
    file: "/orv-274/glass-hero.webp",
    makerFile: "glass-hero.maker.md",
    maker: {
      script: GLASS_SCRIPT,
      view: { rx: -0.62, ry: 0.5, rz: 0.18, dist: 205, fov: 34, ox: 26, oy: -8 },
    },
    width: 1600,
    height: 1000,
    treatment: "render",
    madeOn: GLASS_MADE_ON,
  },
  {
    id: "glass-close",
    file: "/orv-274/glass-close.webp",
    makerFile: "glass-close.maker.md",
    maker: {
      script: GLASS_SCRIPT,
      view: { rx: -0.5, ry: -0.55, rz: -0.2, dist: 118, fov: 48, ox: 34, oy: 34 },
    },
    width: 1400,
    height: 1400,
    treatment: "render",
    madeOn: GLASS_MADE_ON,
  },
  {
    id: "glass-low",
    file: "/orv-274/glass-low.webp",
    makerFile: "glass-low.maker.md",
    maker: {
      script: GLASS_SCRIPT,
      view: { rx: -1.08, ry: 0.22, rz: 0.5, dist: 190, fov: 40, ox: 0, oy: -6 },
    },
    width: 1500,
    height: 1200,
    treatment: "render",
    madeOn: GLASS_MADE_ON,
  },
  {
    id: "glass-side",
    file: "/orv-274/glass-side.webp",
    makerFile: "glass-side.maker.md",
    maker: {
      script: GLASS_SCRIPT,
      view: { rx: 0.5, ry: 0.85, rz: -0.35, dist: 210, fov: 38, ox: 0, oy: 0 },
    },
    width: 1300,
    height: 1300,
    treatment: "render",
    madeOn: GLASS_MADE_ON,
  },
];

// ---- the scene quad helper (gap 22)

/** The cover crop of an image in a tile: scale s and offset (dx, dy) in tile px. */
export function coverCrop(tile: Size, image: Size): { s: number; dx: number; dy: number } {
  const s = Math.max(tile.w / image.w, tile.h / image.h);
  return { s, dx: (tile.w - image.w * s) / 2, dy: (tile.h - image.h * s) / 2 };
}

/** A record's quad, percent of the image, in tile px through the cover crop. */
export function quadInTile(quad: Quad, tile: Size, image: Size): Quad {
  const { s, dx, dy } = coverCrop(tile, image);
  const map = ([x, y]: Pt): Pt => [dx + (x / 100) * image.w * s, dy + (y / 100) * image.h * s];
  return [map(at(quad, 0)), map(at(quad, 1)), map(at(quad, 2)), map(at(quad, 3))];
}

/**
 * The homography H = [[a, b, c], [d, e, f], [g, h, 1]] (row major, 9 values) that takes the face
 * rectangle (0, 0) to (w, h) onto `to`, corners in Quad order. Solved as an 8 x 8 system.
 */
export function homography(face: Size, to: Quad): readonly number[] {
  const from: readonly Pt[] = [
    [0, 0],
    [face.w, 0],
    [face.w, face.h],
    [0, face.h],
  ];
  // Each corner gives two rows of: a x + b y + c - g x u - h y u = u, and the same for d, e, f, v.
  const m: number[][] = [];
  from.forEach(([x, y], i) => {
    const [u, v] = at(to, i);
    m.push([x, y, 1, 0, 0, 0, -x * u, -y * u, u], [0, 0, 0, x, y, 1, -x * v, -y * v, v]);
  });
  // Gauss-Jordan with partial pivoting.
  for (let col = 0; col < 8; col++) {
    let best = col;
    for (let r = col + 1; r < 8; r++) {
      if (Math.abs(at(at(m, r), col)) > Math.abs(at(at(m, best), col))) best = r;
    }
    const swap = at(m, col);
    m[col] = at(m, best);
    m[best] = swap;
    const pivotRow = at(m, col);
    const pivot = at(pivotRow, col);
    for (let k = col; k < 9; k++) pivotRow[k] = at(pivotRow, k) / pivot;
    for (let r = 0; r < 8; r++) {
      if (r === col) continue;
      const row = at(m, r);
      const factor = at(row, col);
      if (factor === 0) continue;
      for (let k = col; k < 9; k++) row[k] = at(row, k) - factor * at(pivotRow, k);
    }
  }
  return [...m.map((row) => at(row, 8)), 1];
}

/**
 * The CSS transform of a face-sized box with transform-origin 0 0 in the tile:
 * `matrix3d(a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, 1)` (CSS lists columns).
 */
export function placeOnQuad(quad: Quad, face: Size, tile: Size, image: Size): string {
  const [a, b, cc, dd, e, f, g, h] = homography(face, quadInTile(quad, tile, image));
  return `matrix3d(${[a, dd, 0, g, b, e, 0, h, 0, 0, 1, 0, cc, f, 0, 1].join(", ")})`;
}

// ---- the phone picture (design rows 4.1 and 4.2)

/** How the phone picture sits in a tile: the whole picture covering it, or the upper part of the phone. */
export type PhoneCrop = "whole" | { inset: number } | { centre: number };
export interface PhoneView {
  s: number; // tile px per image px
  picture: Box; // the picture in the tile
  screen: Box; // the display in the tile
  radius: number; // the display's corner in tile px
  k: number; // tile px per design px of the 390 wide screen
  design: Size; // the screen's own box in design px, 390 wide
  island: Box; // the camera pill in design px of the screen
}

/**
 * Where the phone picture and its display sit in a tile (row 4.2). `whole` covers the tile, centred.
 * `{ inset }` puts the body's start, end and top edges at `inset` of the tile width from the tile's
 * edges and lets the phone run off the bottom. `{ centre }` centres the body in the tile at that share of its height. Only a scale and a translate: the picture is a
 * straight-on view, so no quad is needed.
 */
export function phoneView(tile: Size, image: Size, device: Device, crop: PhoneCrop): PhoneView {
  const { body, screen, radius, island } = device;
  let s: number;
  let dx: number;
  let dy: number;
  if (crop === "whole") {
    ({ s, dx, dy } = coverCrop(tile, image));
  } else if ("centre" in crop) {
    // The body centred in the tile, its height this share of the tile's (page 36's phone tile, design 15.2.5).
    s = (tile.h * crop.centre) / body.h;
    dx = tile.w / 2 - (body.x + body.w / 2) * s;
    dy = tile.h / 2 - (body.y + body.h / 2) * s;
  } else {
    const m = tile.w * crop.inset;
    s = (tile.w - 2 * m) / body.w;
    dx = m - body.x * s;
    dy = m - body.y * s;
  }
  const k = (screen.w * s) / 390;
  const per = screen.w / 390; // image px per design px
  return {
    s,
    picture: { x: dx, y: dy, w: image.w * s, h: image.h * s },
    screen: { x: dx + screen.x * s, y: dy + screen.y * s, w: screen.w * s, h: screen.h * s },
    radius: radius * s,
    k,
    design: { w: 390, h: screen.h / per },
    island: {
      x: (island.x - screen.x) / per,
      y: (island.y - screen.y) / per,
      w: island.w / per,
      h: island.h / per,
    },
  };
}

// ---- the chapter camera (C12)

/** The zoom a chapter view may take: the board's own minimum, and one to one at most. */
export const VIEW_ZOOM = { min: 0.25, max: 1 } as const;
/** The padding of a chapter view: a fraction of the board, as xyflow's own fit reads it. */
export const VIEW_PAD = { chapter: 0.08, overview: 0.2 } as const;
/** The room a chapter keeps above the dock, in px (F4). */
export const DOCK_MARGIN = 24;

export interface View {
  x: number;
  y: number;
  zoom: number;
}

/**
 * The view of a chapter (spec C12): where the viewport sits so that `bounds`, the box of the
 * chapter's nodes in flow px, is centred in the board less its padding, less `cover` px at the
 * bottom (the dock) and `clear` px more above that. A pure function of its arguments, so one
 * chapter at one board size has one view, however the board came to it. `pad` is read as xyflow
 * reads a number padding: a fraction of the board, `floor((v - v / (1 + pad)) / 2)` px per side.
 */
export function chapterViewport(
  bounds: Box,
  board: Size,
  cover: number,
  pad: number,
  clear: number,
): View {
  const side = (v: number) => Math.floor((v - v / (1 + pad)) / 2);
  const left = side(board.w);
  const top = side(board.h);
  const room: Size = {
    w: board.w - 2 * left,
    h: board.h - 2 * top - Math.ceil(cover) - clear,
  };
  const fits = Math.min(room.w / bounds.w, room.h / bounds.h);
  const zoom = Math.min(VIEW_ZOOM.max, Math.max(VIEW_ZOOM.min, fits));
  return {
    x: left + (room.w - bounds.w * zoom) / 2 - bounds.x * zoom,
    y: top + (room.h - bounds.h * zoom) / 2 - bounds.y * zoom,
    zoom,
  };
}

// ---- the two boards (12 pieces)

/**
 * The brand in use grid: 5 columns of 246.4 and 3 rows of 776 / 3 (258.67), gutter 12, so
 * `x = col * 258.4`, `y = row * (776 / 3 + 12)`, columns and rows from 0.
 */
export function cellBox(cell: { col: number; row: number; cols: number; rows: number }): Box {
  return {
    x: cell.col * 258.4,
    y: cell.row * (776 / 3 + 12),
    w: cell.cols * 246.4 + (cell.cols - 1) * 12,
    h: (cell.rows * 776) / 3 + (cell.rows - 1) * 12,
  };
}

/** Data, not copy: the brand name, the production address of ADR 0010 and a home screen clock. */
export const BRAND_NAME = "ORIVILO";
export const ADDRESS = "orivilo.vercel.app";
export const CLOCK = "9:41";
/** The browser of piece A and of page 10, at its design size. */
export const BROWSER: Size = { w: 1180, h: 600 };
/**
 * Where the window's board puts the six nodes of the landing's graph (design row 3.2, sign-off F2).
 * The window shows the edit view, where every node has a port row and so stands taller than on the
 * landing, whose positions made Colour cover Logo's port row. Logo and Colour stack in one column
 * with a gap of 34, and every other node is centred on the middle of that column (290).
 */
export const WINDOW_AT: Readonly<Record<string, Pt>> = {
  brief: [0, 180],
  pos: [300, 160],
  logo: [640, 0],
  colour: [640, 324],
  guide: [920, 120],
  product: [1240, 172],
};

/**
 * Where the phone board puts its seven nodes (ORV-312 design row 2, revision 3): flow position and
 * width, a funnel of three columns, 4 to 2 to 1, read from the start edge to the end edge. The
 * board's view stays at its origin with no fit, so a node's flow position plus (0, 93), the board's
 * origin inside its 1 px hairline, is its box on the 390 screen: nothing depends on a measure. One
 * start edge at 16 (the four knowledge nodes) and one end edge at 374 (the guidebook). Widths: 130
 * for the brief, whose line needs 8 percent room, 122 for the other knowledge nodes, 86 for the two
 * artifacts, 110 for the guidebook.
 */
export const PHONE_AT: Readonly<Record<string, { at: Pt; width: number }>> = {
  brief: { at: [16, 57], width: 130 },
  audience: { at: [16, 217], width: 122 },
  personality: { at: [16, 370], width: 122 },
  feeling: { at: [16, 543], width: 122 },
  logo: { at: [162, 130], width: 86 },
  colour: { at: [162, 463], width: 86 },
  guide: { at: [264, 212], width: 110 },
};
/**
 * The board's box on the screen (design row 1): 1 past each side and 54 past the bottom, so the
 * hairline and the rounded corners fall outside the display or under the app bar.
 */
export const PHONE_BOARD: Box = { x: -1, y: 92, w: 392, h: 800 };
/** The app bar's height under the status row, its one line included (design row 1). */
export const PHONE_BAR = 102;
/** The intent button's margins: its end at 374 of the 390 screen, 34 above the bottom (row 4). */
export const PHONE_INTENT = { end: 16, bottom: 34 } as const;
/** Where the personality node's three scales put their dot, in percent of the track (sample data). */
export const PHONE_SCALES = [72, 34, 58] as const;
/**
 * The phone board's six edges, `[source, source port, target, target port]` (design row 2): a pair
 * of knowledge nodes into each artifact, then the two artifacts into the guidebook. Every edge runs
 * forward, from a card's end side to a card's start side further toward the end.
 */
export const PHONE_EDGES: readonly (readonly [string, string, string, string])[] = [
  ["brief", "out", "logo", "in"],
  ["audience", "out", "logo", "in"],
  ["personality", "out", "colour", "in"],
  ["feeling", "out", "colour", "in"],
  ["logo", "out", "guide", "img"],
  ["colour", "out", "guide", "pal"],
];

/** The 24 glyphs of the icon set specimen (page 11), 6 x 4, in reading order: names in `icons.tsx`. */
export const ICON_SET = [
  "Cursor",
  "Hand",
  "Plus",
  "Search",
  "Undo",
  "Redo",
  "InputBlock",
  "Knowledge",
  "Artifact",
  "Reference",
  "Direction",
  "Note",
  "ReadStep",
  "DraftStep",
  "CompareStep",
  "GenerateStep",
  "Eye",
  "Group",
  "Chat",
  "Send",
  "Upload",
  "Copy",
  "Trash",
  "Fit",
] as const;
export type IconName = (typeof ICON_SET)[number];

export const PIECES: readonly PieceRecord[] = [
  {
    id: "people",
    board: "direction",
    box: { x: 0, y: 0, w: 788, h: 494 },
    flood: VIOLET,
    content: { kind: "photo", image: "direction-team", focus: [50, 45] },
    caption: "direction.people",
    second: "direction.violetSub",
  },
  {
    id: "line",
    board: "direction",
    box: { x: 800, y: 0, w: 480, h: 494 },
    flood: PAPER,
    content: {
      kind: "lines",
      lines: [
        art(d(TAGLINE_TH), { k: 1.55 }, TEXT_ON_LIGHT, { leading: "display" }),
        art(d(TAGLINE), { style: "display-md" }, TEXT_ON_LIGHT_2),
      ],
    },
    caption: "direction.feeling",
    second: "direction.lineSub",
  },
  {
    id: "place",
    board: "direction",
    box: { x: 0, y: 506, w: 388, h: 294 },
    flood: PAPER,
    content: { kind: "photo", image: "direction-place" },
    caption: "direction.place",
    second: "direction.paperSub",
  },
  {
    id: "making",
    board: "direction",
    box: { x: 400, y: 506, w: 388, h: 294 },
    flood: VIOLET,
    content: { kind: "photo", image: "direction-making" },
    caption: "direction.making",
    second: "direction.violetSub",
  },
  {
    id: "type",
    board: "direction",
    box: { x: 800, y: 506, w: 480, h: 294 },
    flood: INK,
    content: {
      kind: "type",
      lines: [
        art(d(TYPE_SAMPLE), { k: 2.5 }, TEXT_ON_DARK, {
          accent: { match: "กข", ink: VIOLET_ON_INK },
        }),
        art(d(TYPE_FACES), { style: "body-sm" }, TEXT_ON_DARK_2),
      ],
    },
    caption: "direction.type",
    second: "direction.typeSub",
  },
  {
    id: "window",
    board: "inUse",
    box: cellBox({ col: 0, row: 0, cols: 3, rows: 2 }),
    flood: VIOLET,
    content: { kind: "window", design: BROWSER, inset: 0.052, span: 1.31 },
    caption: "use.window",
    second: "use.windowSub",
  },
  {
    id: "phone",
    board: "inUse",
    box: cellBox({ col: 3, row: 0, cols: 1, rows: 2 }),
    flood: VIOLET,
    content: {
      kind: "phone",
      image: "scene-phone",
      screenWidth: 390,
      status: 54,
    },
    caption: "use.phone",
    second: "use.phoneSub",
  },
  {
    id: "icon",
    board: "inUse",
    box: cellBox({ col: 4, row: 0, cols: 1, rows: 1 }),
    flood: VIOLET,
    content: {
      kind: "icon",
      image: "scene-phone",
      inset: 0.065,
      grid: { cols: 4, rows: 5, icon: 60, start: 24, pitch: [94, 100], top: 72, gap: 6 },
      app: { col: 1, row: 1, mark: 0.62 },
    },
    caption: "use.icon",
    second: "use.iconSub",
  },
  {
    id: "hero",
    board: "inUse",
    box: cellBox({ col: 4, row: 1, cols: 1, rows: 2 }),
    flood: VIOLET,
    content: { kind: "photo", image: "brand-hero", focus: [50, 34] },
    caption: "use.hero",
    second: "use.heroSub",
  },
  {
    id: "share",
    board: "inUse",
    box: cellBox({ col: 0, row: 2, cols: 2, rows: 1 }),
    flood: PAPER,
    content: {
      kind: "share",
      card: { max: 300, margin: 24 },
      image: { w: 600, h: 315 },
      mark: { size: 360, at: [236, -8] },
      logo: { height: 44, inset: 44 },
    },
    caption: "use.share",
    second: "use.shareSub",
  },
  {
    id: "card",
    board: "inUse",
    box: cellBox({ col: 2, row: 2, cols: 1, rows: 1 }),
    flood: VIOLET,
    content: {
      kind: "scene",
      image: "scene-card",
      face: { w: 350, h: 200 },
      surface: { token: "surface.card", mode: "light" },
      lockup: {
        width: 0.56,
        tone: "full",
        mode: "light",
        file: "/orv-274/scene-lockup-card.svg",
      },
    },
    caption: "use.card",
    second: "use.sceneSub",
  },
  {
    id: "sign",
    board: "inUse",
    box: cellBox({ col: 3, row: 2, cols: 1, rows: 1 }),
    flood: INK,
    content: {
      kind: "scene",
      image: "scene-sign",
      face: { w: 600, h: 300 },
      surface: VIOLET,
      lockup: {
        width: 0.65,
        tone: "one-colour",
        mode: "dark",
        file: "/orv-274/scene-lockup-sign.svg",
      },
    },
    caption: "use.sign",
    second: "use.sceneSub",
  },
];

export const BOARDS: Readonly<Record<BoardId, BoardRecord>> = {
  direction: {
    id: "direction",
    pieces: ["people", "line", "place", "making", "type"],
    badge: "direction.badge",
    line: "direction.noLogo",
    note: "direction.note",
  },
  inUse: {
    id: "inUse",
    pieces: ["window", "phone", "icon", "hero", "share", "card", "sign"],
    badge: "use.badge",
    line: "use.noteShort",
    note: "use.note",
  },
};

// ---- the brandbook (ORV-323: the opening and four numbered parts, 51 pages)

export const BOOK_FRAME = {
  size: { w: 1280, h: 800 } satisfies Size,
  /** The v1.6 frame (ORV-323 design 2.1): one start edge at 4 % of the width, the body from 102.4 to 710.4. */
  v16: {
    side: 51.2,
    padTop: 38.4,
    padBottom: 38.4,
    top: 102.4,
    bottom: 89.6,
    mark: 20,
    gap: 8,
  } as const,
} as const;

/** One part of the book: its numeral, the key of its header text and the key of its name (design 1.1). */
export interface PartRecord {
  id: BookPart;
  numeral: string | null; // data; the opening has none
  header: CopyKey; // the end of the top furniture row on its pages
  name: CopyKey; // the contents' column title and an opener's name
}
export const PARTS: readonly PartRecord[] = [
  { id: "opening", numeral: null, header: "wall.part.opening", name: "wall.part.opening" },
  { id: "brand", numeral: "01", header: "wall.part.brand", name: "book.part.brand" },
  { id: "logo", numeral: "02", header: "wall.part.logo", name: "wall.logo" },
  { id: "colour", numeral: "03", header: "wall.part.colour", name: "wall.colourAndType" },
  { id: "use", numeral: "04", header: "wall.part.use", name: "wall.inUse" },
];
export function partOf(id: BookPart): PartRecord {
  const part = PARTS.find((p) => p.id === id);
  if (!part) throw new RangeError(`orivilo-canvas: no part ${id}`);
  return part;
}

/** The glass key visuals' ink glow of a ground (design 2.4): a token mixed at an alpha, an ellipse and its fade. */
const glow = (
  paint: Paint,
  size: GlowLayer["size"],
  at: GlowLayer["at"],
  ...stops: GlowLayer["stops"][number][]
): GlowLayer => ({ paint, size, at, stops });
const GLOW = {
  ink: [glow(VIOLET, [70, 90], [86, 10], [0.28, 0], [0, 56])],
  open: [glow(VIOLET, [56, 78], [74, 48], [0.6, 0], [0.15, 52], [0, 100])],
  open1: [glow(VIOLET, [60, 80], [70, 30], [0.75, 0], [0.15, 54], [0, 100])],
  open2: [glow(VIOLET, [64, 70], [66, 62], [0.6, 0], [0.15, 52], [0, 100])],
  cover: [glow(VIOLET, [66, 90], [68, 46], [0.75, 0], [0.17, 50], [0, 100])],
  violet: [
    glow(VIOLET_ON_INK, [90, 110], [14, 0], [0.6, 0], [0, 46]),
    glow(INK, [90, 110], [14, 0], [0, 46], [0.3, 100]),
  ],
  // The In use part (design 15.3): page 47's ground, the tiles of 36 and 39, and the cards of 47.
  stationery: [glow(VIOLET, [50, 60], [50, 46], [0.22, 0], [0, 70])],
  tile: [glow(VIOLET, [70, 80], [50, 46], [0.6, 0], [0.15, 56], [0, 100])],
  lilac: [glow(TEXT_ON_DARK, [90, 100], [70, 20], [0.55, 0], [0, 46])],
  frontCard: [glow(VIOLET, [80, 100], [80, 30], [0.45, 0], [0, 60])],
  notebook: [glow(VIOLET, [80, 70], [50, 44], [0.45, 0], [0, 70])],
} as const satisfies Record<string, readonly GlowLayer[]>;

/** The glow of the art laid on a scene (design 15.3, ground `art`): .48 at the start, .18 at the middle stop, none at the end. */
const artGlow = (size: GlowLayer["size"], at: GlowLayer["at"], middle: number): GlowLayer =>
  glow(VIOLET, size, at, [0.48, 0], [0.18, middle], [0, 100]);

/** The render the art of a scene carries (ORV-332 comment 11010): our own `glass-front`, drawn as an `img` in the art. */
export const ART_GLASS = "glass-front" as const;

/**
 * The artwork laid on the poster, the panel and the badge (design 15.2.3), in px of the art box, which is image px.
 * The poster keeps its two lines in both languages: they are the brand's own data.
 */
export const SCENE_ART: Readonly<Record<SceneArtRecord["id"], SceneArtRecord>> = {
  poster: {
    id: "poster",
    image: "scene-poster",
    glow: artGlow([90, 60], [50, 44], 46),
    logo: { at: [38, 34], height: 35 },
    glass: { x: 50, y: 98, w: 334, h: 334 },
    texts: [
      {
        x: 38,
        y: 416,
        lines: [
          art(d("Give your ideas\na world."), { k: 0.81 }, TEXT_ON_DARK, {
            leading: 1.05,
            accent: { match: "a world.", ink: VIOLET_ON_INK },
          }),
        ],
      },
      {
        x: 38,
        y: 519,
        lines: [art(d("ให้ไอเดียมีตัวตน และไปต่อได้จริง"), { style: "heading-sm" }, TEXT_ON_DARK)],
      },
      { x: 38, bottom: 32, lines: [art(d(ADDRESS), { style: "code-md" }, TEXT_ON_DARK_2)] },
    ],
  },
  panel: {
    id: "panel",
    image: "scene-panel",
    glow: artGlow([60, 120], [78, 50], 50),
    logo: { at: [41, 42], height: 31 },
    glass: { x: 508, y: -18, w: 415, h: 415 },
    texts: [
      {
        x: 41,
        y: 112,
        gap: 20,
        lines: [
          art(c("book.panel.headline"), { k: 0.91 }, TEXT_ON_DARK, {
            leading: 1.05,
            maxWidth: 440,
            accent: { copy: "book.panel.accent", ink: VIOLET_ON_INK },
          }),
          art(c("book.panel.line"), { style: "body-md" }, TEXT_ON_DARK, { maxWidth: 388 }),
        ],
      },
      { x: 41, bottom: 33, lines: [art(d(ADDRESS), { style: "code-md" }, TEXT_ON_DARK_2)] },
    ],
  },
  badge: {
    id: "badge",
    image: "scene-badge",
    glow: artGlow([90, 55], [50, 50], 50),
    logo: { at: [36, 75], height: 37 },
    glass: { x: 52, y: 149, w: 289, h: 289 },
    texts: [
      {
        x: 36,
        y: 433,
        gap: 11,
        lines: [
          art(c("book.badge.team"), { k: 0.87 }, TEXT_ON_DARK, { leading: 1.05 }),
          art(c("use.studioName"), { style: "code-md" }, TEXT_ON_DARK_2),
        ],
      },
      { x: 36, bottom: 32, lines: [art(d(ADDRESS), { style: "code-md" }, TEXT_ON_DARK)] },
    ],
  },
};

/** A scene's art box in image px: the upright rectangle its quad measures (design 15.2.2), never typed twice. */
export function artBox(id: SceneId): Box {
  const record = IMAGES.find((i) => i.id === id);
  const quad = record?.quad;
  if (!record || !quad) throw new RangeError(`orivilo-canvas: scene ${id} has no quad`);
  const [top, topEnd, bottomEnd] = quad;
  const px = record.width / 100;
  const py = record.height / 100;
  return {
    x: at(top, 0) * px,
    y: at(top, 1) * py,
    w: (at(topEnd, 0) - at(top, 0)) * px,
    h: (at(bottomEnd, 1) - at(topEnd, 1)) * py,
  };
}

/** The art box of a scene in a tile, by the cover crop's one scale and one translate (design 15.2.2): no matrix, no perspective. */
export function artInTile(id: SceneId, tile: Size): Box & { s: number } {
  const record = IMAGES.find((i) => i.id === id);
  if (!record) throw new RangeError(`orivilo-canvas: no scene ${id}`);
  const { s, dx, dy } = coverCrop(tile, { w: record.width, h: record.height });
  const box = artBox(id);
  return { s, x: dx + box.x * s, y: dy + box.y * s, w: box.w * s, h: box.h * s };
}

const frac = (x: number, y: number, w: number, h: number): Frac => ({ x, y, w, h });

/** The live frames of the Colour and type part (ORV-323 design 14.6) and of pages 36 and 38 to 42 (design 15.7). */
export type LiveFrameId =
  | "F28"
  | "F30"
  | "F31-A"
  | "F31-B"
  | "F31-C"
  | "F36"
  | "F38"
  | "F39-A"
  | "F39-B"
  | "F39-D"
  | "F40"
  | "F41-L"
  | "F41-R"
  | "F42";
/**
 * Where a live frame sits on its page (a box in fractions of the page), the mode it runs in under the
 * profile `orivilo`, and the scale its design width is shown at: the outer box is the box, the tree
 * inside it is laid out at the box's width over the scale.
 */
export interface LiveFrameRecord {
  id: LiveFrameId;
  page: number;
  box: Frac;
  mode: "light" | "dark";
  scale: number;
}
/** Page 30's mini screen: the box the page also draws its own edge round. */
const F30_BOX = frac(0.04, 0.248, 0.54, 0.608);
/** Page 36's phone tile (T5), and the boxes of the frames of pages 38 and 39, 40 and 42 (design 15.7). */
const T5_BOX = frac(0.195, 0.518, 0.221, 0.37);
const F38_BOX = frac(0.38, 0.151, 0.58, 0.673);
const F39_A_BOX = frac(0.106, 0.22, 0.4, 0.167);
/** Tile B's window ends at its toolbar's foot: 92.9 page px, the bar's 92 design px and its 1 px top border (ORV-329 S3-2). */
const F39_B_BOX = frac(0.614, 0.246, 0.406, 0.1161);
const F39_D_BOX = frac(0.435, 0.535, 0.44, 0.278);
const F40_TILE = frac(0.187, 0.131, 0.626, 0.688);
const F42_BOX = frac(0.102, 0.131, 0.797, 0.688);
/**
 * The page's one Thai sample of a changed colour: page 12 sets it on two lines, the notification of page 39 on one
 * (design 15.7), so the space of the notification is the break of the sample.
 */
const CHANGE_SAMPLE = "อัปเดตสีหลักแล้ว มี 8 assets ที่อ้างอิงสีนี้\nพร้อมดูผลกระทบ";
export const NOTIFICATION_SAMPLE = CHANGE_SAMPLE.replace("\n", " ");
/** The scale a frame of this box shows its design width at. */
const scaleOf = (box: Frac, design: number): number => (box.w * BOOK_FRAME.size.w) / design;
const pageFrac = (b: Box): Frac => ({
  x: b.x / BOOK_FRAME.size.w,
  y: b.y / BOOK_FRAME.size.h,
  w: b.w / BOOK_FRAME.size.w,
  h: b.h / BOOK_FRAME.size.h,
});
/** The two phones of the scene picture and its size, read once for the frames laid on their screens. */
const TWO_PHONES = (() => {
  const record = IMAGES.find((i) => i.id === "scene-two-phones");
  if (!record?.devices) throw new RangeError("orivilo-canvas: scene-two-phones has no devices");
  return { devices: record.devices, image: { w: record.width, h: record.height } };
})();
/** A phone's display on the full-bleed picture of page 41 (row 25), as a frame record. */
function phoneFrame(i: 0 | 1): { box: Frac; scale: number } {
  const view = phoneView(BOOK_FRAME.size, TWO_PHONES.image, TWO_PHONES.devices[i], "whole");
  return { box: pageFrac(view.screen), scale: view.k };
}
/** Page 36's tile T5: the left phone's display, the body centred at .94 of the tile. */
const F36_FRAME = (() => {
  const tile = { w: T5_BOX.w * BOOK_FRAME.size.w, h: T5_BOX.h * BOOK_FRAME.size.h };
  const view = phoneView(tile, TWO_PHONES.image, TWO_PHONES.devices[0], { centre: 0.94 });
  const origin = { x: T5_BOX.x * BOOK_FRAME.size.w, y: T5_BOX.y * BOOK_FRAME.size.h };
  return {
    box: pageFrac({
      x: origin.x + view.screen.x,
      y: origin.y + view.screen.y,
      w: view.screen.w,
      h: view.screen.h,
    }),
    scale: view.k,
  };
})();
/** Page 40: the window piece's browser inside its tile, from `inset` of the tile's width, `span` times as wide. */
const F40_FRAME = (() => {
  const window = PIECES.find((p) => p.id === "window")?.content;
  if (window?.kind !== "window") throw new RangeError("orivilo-canvas: no window piece");
  const tile = { w: F40_TILE.w * BOOK_FRAME.size.w, x: F40_TILE.x * BOOK_FRAME.size.w };
  const w = tile.w * window.span;
  const box = pageFrac({
    x: tile.x + tile.w * window.inset,
    y: F40_TILE.y * BOOK_FRAME.size.h + tile.w * window.inset,
    w,
    h: (w * window.design.h) / window.design.w,
  });
  return { box, scale: scaleOf(box, window.design.w) };
})();
export const LIVE_FRAMES: readonly LiveFrameRecord[] = [
  { id: "F28", page: 28, box: frac(0, 0, 1, 1), mode: "dark", scale: 1.2 },
  { id: "F30", page: 30, box: F30_BOX, mode: "dark", scale: 1 },
  { id: "F31-A", page: 31, box: frac(0.04, 0.361, 0.3, 0.075), mode: "light", scale: 1.25 },
  { id: "F31-B", page: 31, box: frac(0.599, 0.361, 0.3, 0.075), mode: "dark", scale: 1.25 },
  { id: "F31-C", page: 31, box: frac(0.04, 0.827, 0.46, 0.0375), mode: "light", scale: 1.25 },
  { id: "F36", page: 36, mode: "dark", ...F36_FRAME },
  { id: "F38", page: 38, box: F38_BOX, mode: "dark", scale: scaleOf(F38_BOX, 980) },
  { id: "F39-A", page: 39, box: F39_A_BOX, mode: "light", scale: scaleOf(F39_A_BOX, 512) },
  { id: "F39-B", page: 39, box: F39_B_BOX, mode: "dark", scale: scaleOf(F39_B_BOX, 520) },
  { id: "F39-D", page: 39, box: F39_D_BOX, mode: "dark", scale: scaleOf(F39_D_BOX, 640) },
  { id: "F40", page: 40, mode: "dark", ...F40_FRAME },
  { id: "F41-L", page: 41, mode: "dark", ...phoneFrame(0) },
  { id: "F41-R", page: 41, mode: "light", ...phoneFrame(1) },
  { id: "F42", page: 42, box: F42_BOX, mode: "dark", scale: scaleOf(F42_BOX, 1280) },
];
export function liveFrame(id: LiveFrameId): LiveFrameRecord {
  const found = LIVE_FRAMES.find((f) => f.id === id);
  if (!found) throw new RangeError(`orivilo-canvas: no live frame ${id}`);
  return found;
}
const FOOT_DARK = { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK_2 } as const;
const FOOT_PAPER = { start: TEXT_ON_LIGHT_2, end: TEXT_ON_LIGHT_2 } as const;
const markOf = (mode: "light" | "dark", tone: "full" | "one-colour" = "full") => ({ tone, mode });

/** A row of notes under a rule: a title over its text, the inks of the ground they sit on. */
const note = (title: CopyKey, text: CopyKey, titleInk: Paint, textInk: Paint): Note => ({
  title: art(c(title), { style: "label-md" }, titleInk),
  text: art(c(text), { style: "body-sm" }, textInk),
});
/** A spec table row: the label (body-sm) over nothing, beside its value (code-md), each in its ink. */
const spec = (label: Text, value: Text, labelInk: Paint, valueInk: Paint): SpecRow => ({
  label: art(label, { style: "body-sm" }, labelInk),
  value: art(value, { style: "code-md" }, valueInk),
}); /** A note whose words carry values (a number, a hex): its title and its text are any `Text`. */
const noteOf = (title: Text, text: Text, titleInk: Paint, textInk: Paint, small = false): Note => ({
  title: art(title, { style: small ? "label-sm" : "label-md" }, titleInk),
  text: art(text, { style: small ? "body-xs" : "body-sm" }, textInk),
});
/** A line whose placeholders read palette hex values. */
const ch = (key: CopyKey, hex: Record<string, PaletteId>, params?: FillParams): Text =>
  params ? { copy: key, params, hex } : { copy: key, hex };

export const ALPHABET_THAI = "กขคงจฉชซญฎฏฐฑฒณดตถทธนบปผฝพฟภมยรลวศษสหฬอฮ";

/** The strings of the type pages' specimen (`TypeSpecimen`): the face label, the glyphs, the alphabet and the tagline. */
export const TYPE_SPECIMEN = {
  latin: {
    face: "Inter",
    glyphs: "Aa",
    alphabet: "ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789",
    tagline: "Give your ideas a world.",
  },
  thai: {
    face: "Anuphan, Sarabun",
    glyphs: "กข",
    alphabet: ALPHABET_THAI,
    tagline: "ให้ไอเดียมีตัวตน",
  },
} as const;
/** Page 34's pitch, set on the sheet's own four lines: the page's Thai sample, kept exactly. */
const PITCH_TH =
  "Orivilo ช่วยคุณค้นหาตัวตนของแบรนด์\nแล้วเชื่อมไปสู่โลโก้ สี ระบบออกแบบ\nและผลิตภัณฑ์ดิจิทัล ผ่าน AI และพื้นที่ทำงาน\nที่ทีมร่วมเลือก ทดลอง และพัฒนาต่อได้";

// ---- the logo's numbers, read from its geometry (ORV-323 W10): no page types one of them

const RING = GEOMETRY.mark.ring;
const toRad = (deg: number): number => (deg * Math.PI) / 180;
/** A point on a circle round the ring's centre: degrees counter-clockwise from east, SVG's y runs down. */
export function ringPoint(deg: number, radius: number = RING.radius): Pt {
  const [cx, cy] = RING.centre;
  return [round2(cx + radius * Math.cos(toRad(deg))), round2(cy - radius * Math.sin(toRad(deg)))];
}
const degOf = ([x, y]: Pt): number => {
  const [cx, cy] = RING.centre;
  return Math.round(((Math.atan2(cy - y, x - cx) * 180) / Math.PI + 360) % 360);
};
/** The opening of the ring in degrees counter-clockwise from east: its lower end, then its upper end. */
export const OPENING = { from: degOf(RING.end), to: degOf(RING.start) };
export const OPENING_DEG = OPENING.to - OPENING.from;
/** An arc of a circle round the ring's centre from one angle to another; it turns the way the span goes. */
export function arcPath(from: number, to: number, radius: number = RING.radius): string {
  const [x0, y0] = ringPoint(from, radius);
  const [x1, y1] = ringPoint(to, radius);
  const span = to - from;
  return `M ${x0} ${y0} A ${radius} ${radius} 0 ${Math.abs(span) > 180 ? 1 : 0} ${span > 0 ? 0 : 1} ${x1} ${y1}`;
}
/** The open ring with its opening between two angles: the long way round, from the upper end to the lower. */
export const ringPath = (openFrom: number, openTo: number): string =>
  arcPath(openTo, openFrom + 360);
/** The ring shut: two half circles from west to east and back. */
export function closedRingPath(): string {
  const [west, y] = ringPoint(180);
  const [east] = ringPoint(0);
  const r = RING.radius;
  return `M ${west} ${y} A ${r} ${r} 0 1 0 ${east} ${y} A ${r} ${r} 0 1 0 ${west} ${y}`;
}
/** The ring as a shape with round ends, `stroke` wide: its outer and inner arcs and a half circle at each end. */
export function ringBandPath(stroke: number = RING_STROKE.master): string {
  const half = stroke / 2;
  const outer = RING.radius + half;
  const inner = RING.radius - half;
  const [ox0, oy0] = ringPoint(OPENING.to, outer);
  const [ox1, oy1] = ringPoint(OPENING.from + 360, outer);
  const [ix1, iy1] = ringPoint(OPENING.from + 360, inner);
  const [ix0, iy0] = ringPoint(OPENING.to, inner);
  return [
    `M ${ox0} ${oy0}`,
    `A ${outer} ${outer} 0 1 0 ${ox1} ${oy1}`,
    `A ${half} ${half} 0 0 0 ${ix1} ${iy1}`,
    `A ${inner} ${inner} 0 1 1 ${ix0} ${iy0}`,
    `A ${half} ${half} 0 0 0 ${ox0} ${oy0}`,
    "Z",
  ].join(" ");
}
/** The mark's ring as the geometry draws it, and as v1.1 drew it with an 80 degree opening (55 degrees above east). */
export const RING_110 = RING.d;
export const RING_80 = ringPath(15, 95);

/** The facts the construction, clear space and sizes pages print, each read from the geometry. */
export const MARK_FACTS = (() => {
  const grid = GEOMETRY.mark.viewBox[2];
  const stroke = RING_STROKE.master;
  return {
    grid,
    radius: RING.radius,
    stroke,
    opening: OPENING_DEG,
    dotRadius: DOT_RADIUS.master,
    margin: (grid - 2 * (RING.radius + stroke / 2)) / 2,
    clear: stroke,
    gap: GEOMETRY.horizontal.wordmarkAt[0] - grid,
  };
})();
/** The horizontal lockup's own box in the logo's units. */
export const LOCKUP = { w: GEOMETRY.horizontal.viewBox[2], h: GEOMETRY.horizontal.viewBox[3] };

/** The size ladder of page 21: the master and the app icon, the interface size, then the mark's own minimum. */
const sizeStep = (px: number): SizeStep => {
  const form = formOf(px);
  return { px, form, stroke: RING_STROKE[form] };
};
export const SIZE_STEPS: readonly SizeStep[] = [96, 48, 24, MINIMUM.mark].map(sizeStep);
/** Print: 8 mm (brand spec section 2, "Minimum"). */
const PRINT_MM = 8;
/** The app icon of page 24: corner radius and the mark's share of the tile in percent, and the tab's mark height. */
export const APP_ICON = { radius: 22.5, mark: 62, tab: MINIMUM.mark } as const;

/** A palette colour's hex. */
export function paletteHex(id: PaletteId): string {
  const entry = PALETTE.find((p) => p.id === id);
  if (!entry) throw new RangeError(`orivilo-canvas: no colour ${id}`);
  return entry.hex;
}
/** A duration token in milliseconds ("duration.120" reads 120): page 25's times come from the tokens. */
export function durationMs(id: string): number {
  const token = tokens.get("primitive", id);
  if (!token) throw new RangeError(`orivilo-canvas: no duration token ${id}`);
  return parseFloat(String(tokens.resolve(token, "light").value));
}

const THIRD = 1 / 3;
/** One page px as a fraction of the page's width: the overlap of two panels that meet on a fraction of a px. */
const SEAM = 1 / BOOK_FRAME.size.w;
/** The 3 x 3 grid of page 22: nine cells of a third, a 1 px gap between them, as fractions of the page. */
const MISUSE_GRID: readonly Frac[] = (() => {
  const gx = 1 / BOOK_FRAME.size.w;
  const gy = 1 / BOOK_FRAME.size.h;
  const w = (1 - 2 * gx) / 3;
  const h = (1 - 2 * gy) / 3;
  return Array.from({ length: 9 }, (_, i) =>
    frac((i % 3) * (w + gx), Math.floor(i / 3) * (h + gy), w, h),
  );
})();
/** One column of the History page: the version's key, its mark and dot, and its words. */
const version = (
  key: string,
  flood: Paint,
  ring: string | null,
  dot: HistoryVersion["dot"],
  dotRadius: number,
  change: Text,
  why: CopyKey,
  current?: true,
): HistoryVersion => ({
  key,
  flood,
  ring,
  dot,
  dotRadius,
  ...(current ? { current } : {}),
  name: art(d(key), { style: "display-md" }, TEXT_ON_DARK),
  change: art(change, { style: "body-sm" }, TEXT_ON_DARK),
  why: art(c(why), { style: "body-xs" }, TEXT_ON_DARK_2),
});

// ---- the Colour and type part's builders (ORV-331, design 14.5 and 14.7): each pair, row and field is a record

/** A palette colour's entry, by id. */
function paletteEntry(id: PaletteId) {
  const entry = PALETTE.find((p) => p.id === id);
  if (!entry) throw new RangeError(`orivilo-canvas: no colour ${id}`);
  return entry;
}
/** A field of page 27: the colour's name and hex, its share as the big numeral and its role (design D-27). */
function proportionField(
  colour: PaletteId,
  share: number,
  role: CopyKey,
  main: Paint,
  sub: Paint,
  extra: { edge?: Paint } = {},
): ProportionField {
  return {
    colour,
    share,
    ...extra,
    name: art(c(paletteEntry(colour).name), { style: "label-md" }, main),
    hex: art({ palette: colour }, { style: "code-md" }, sub),
    numeral: art(d(String(share)), { k: 1.1 }, main, { leading: "numeral" }),
    role: art(c(role), { style: "body-xs" }, sub),
  };
}
/** A cell of page 27's stack: both lilac and lime take the dark ink (`text.secondary` is 2.30 on the lilac). */
function stackCell(colour: PaletteId, h: number, role: CopyKey): StackCell {
  return {
    colour,
    h,
    name: art(c(paletteEntry(colour).name), { style: "label-md" }, TEXT_ON_LIGHT),
    hex: art({ palette: colour }, { style: "code-md" }, TEXT_ON_LIGHT),
    role: art(c(role), { style: "body-xs" }, TEXT_ON_LIGHT),
  };
}

/** The six fields of page 29: a 3 x 2 grid of thirds and halves, each on its ground (design D-29). */
const CONTRAST_FIELDS: readonly (readonly [Frac, Paint])[] = [
  [frac(0, 0, THIRD + SEAM, 0.5), VIOLET],
  [frac(THIRD, 0, THIRD + SEAM, 0.5), PAPER],
  [frac(2 * THIRD, 0, THIRD, 0.5), PAPER],
  [frac(0, 0.5, THIRD + SEAM, 0.5), VIOLET_ON_INK],
  [frac(THIRD, 0.5, THIRD + SEAM, 0.5), CARD_DARK],
  [frac(2 * THIRD, 0.5, THIRD, 0.5), CARD_DARK],
];
/** The share of its text paint a decorative "Aa" keeps over its field (design 14.2). */
const AA_SHARE = 0.3;
/**
 * Pair `n` of page 29: its ratio is computed from the hex of its two paints when the record is built, so
 * what the page prints is what the pair measures (spec row 18, W9).
 */
function contrastPair(n: number, name: CopyKey, fg: Paint, note = false): ContrastPair {
  const [box, flood] = at(CONTRAST_FIELDS, n - 1);
  const ratio = contrastRatio(hexOfPaint(fg), hexOfPaint(flood));
  if (ratio === null) throw new RangeError(`orivilo-canvas: pair ${n} has no ratio`);
  return {
    n,
    box,
    textX: n % 3 === 1 ? 0.04 : box.x + 0.024,
    flood,
    fg,
    name: art(c(name), { style: "label-md" }, fg),
    ratio: art(d(ratio.toFixed(1)), { k: 1.42 }, fg, { leading: "numeral" }),
    unit: art(d(": 1"), { style: "heading-sm" }, fg),
    aa: art(d("Aa"), { k: 2.06 }, fg, {
      leading: "numeral",
      decorative: true,
      mix: { over: flood, share: AA_SHARE },
    }),
    ...(note
      ? {
          note: {
            needs: art(c("book.contrast.needs"), { style: "body-xs" }, TEXT_ON_DARK),
            computed: art(c("book.contrast.computed"), { style: "body-xs" }, TEXT_ON_DARK),
          },
        }
      : {}),
  };
}

/** A row of page 30's hex list: the label, and the paint of the dot beside it (a palette id is a data colour). */
function darkSetRow(label: CopyKey, dot: Paint | PaletteId, edge = false): DarkSetRow {
  return {
    label: art(c(label), { style: "body-sm" }, TEXT_ON_DARK),
    dot,
    ...(edge ? { edge: true as const } : {}),
  };
}
/** The hex printed beside a dot of page 30: read from its paint, never typed. */
export function dotHex(dot: Paint | PaletteId): string {
  return typeof dot === "string" ? paletteHex(dot) : hexOfPaint(dot);
}

/** A quarter of page 31: "Rule n" over its statement, each in the ink of its quarter. */
function ruleQuarter(
  n: 1 | 2 | 3 | 4,
  flood: Paint,
  ruleInk: Paint,
  statementInk: Paint,
): RuleQuarter {
  return {
    flood,
    rule: art(c("book.rules.rule", { n }), { style: "code-md" }, ruleInk),
    statement: art(c(`book.rules.r${n}` as const), { style: "display-md" }, statementInk),
  };
}

/** The two specimens of page 33: the page's own two-script lines, the same in both locales. */
const SPECIMEN_HEAD_SHORT = "Ideas ให้ไอเดียมีตัวตน";
const SPECIMEN_HEAD = "Give your ideas a world. ให้ไอเดียมีตัวตน";
const SPECIMEN_BODY =
  "ORIVILO turns a business brief into a brand and a product. ทุกชิ้นงานย้อนกลับไปหาเหตุผลของมันได้";
/** A row of page 33: its place in the table, its step as data (size and leading), and the specimen at that step. */
function scaleRow(
  top: number,
  h: number,
  px: number,
  leading: number,
  name: CopyKey,
  specimen: string,
  size: ArtText["size"],
): ScaleRow {
  return {
    top,
    h,
    px,
    leading,
    name: art(c(name), { style: "label-md" }, TEXT_ON_LIGHT),
    step: art(d(`${px} / ${leading}`), { style: "code-md" }, TEXT_ON_LIGHT_2),
    specimen: art(d(specimen), size, TEXT_ON_LIGHT),
  };
}

/** A glass token of the brand profile in its dark set, as page 38 prints it: "20 px" and "88%" (spec row 23, W11). */
export function glassValue(which: "blur" | "opacity"): string {
  const brand = BRAND_PROFILES[0];
  const token = brand?.tokens.get("semantic", `elevation.glass.${which}`);
  if (!brand || !token) throw new RangeError(`orivilo-canvas: no glass token ${which}`);
  const value = parseFloat(String(brand.tokens.resolve(token, "dark").value));
  return which === "blur" ? `${value} px` : `${Math.round(value * 100)}%`;
}
/** The 16 glyphs of page 49, in the page's 4 x 4 order: members of `ICON_SET` (design 15.8). */
export const ICON_GLYPHS: readonly IconName[] = [
  "Search",
  "Plus",
  "Upload",
  "Copy",
  "Note",
  "Chat",
  "Eye",
  "Group",
  "Cursor",
  "Hand",
  "Undo",
  "Redo",
  "Knowledge",
  "Send",
  "Trash",
  "Fit",
];
/** The stroke the product's icon set draws, as the table of page 49 prints it: `icons.tsx` holds 2.4 for every glyph. */
export const ICON_STROKE = "2.4";
/** The furniture of the In use pages on ink, on open and on a scene, and on paper (design 15.6). */
const FURN_DARK: FurnitureRecord = {
  header: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK_2, mark: markOf("dark") },
  footer: FOOT_DARK,
};
const FURN_PAPER: FurnitureRecord = {
  header: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_LIGHT_2, mark: markOf("light") },
  footer: FOOT_PAPER,
};

export const BOOK: readonly BookPageRecord[] = [
  // ---- the opening
  {
    n: 1,
    part: "opening",
    title: "wall.cover",
    section: null,
    layout: "cover",
    ground: BOARD_DARK,
    glow: GLOW.cover,
    glass: [
      { id: "glass-hero", box: frac(0.02, -0.48, 1.5, 1.5), opacity: 0.4, blur: true },
      { id: "glass-hero", box: frac(0.27, 0.048, 0.86, 0.86) },
    ],
    furniture: { header: false, footer: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK_2 } },
    content: {
      kind: "cover",
      title: art(c("wall.coverTitle"), { k: 1.42 }, TEXT_ON_DARK, { leading: 1.05 }),
    },
  },
  {
    n: 2,
    part: "opening",
    title: "wall.contents",
    section: "wall.contents",
    layout: "contents",
    ground: VIOLET,
    panels: [
      { box: frac(0, 0, 0.25, 1), flood: VIOLET },
      { box: frac(0.25, 0, 0.25, 1), flood: INK },
      { box: frac(0.5, 0, 0.25, 1), flood: VIOLET_ON_INK },
      { box: frac(0.75, 0, 0.25, 1), flood: PAPER },
    ],
    furniture: {
      header: { start: TEXT_ON_DARK, end: TEXT_ON_LIGHT_2, mark: markOf("dark", "one-colour") },
      footer: { start: TEXT_ON_DARK, end: TEXT_ON_LIGHT_2 },
    },
    content: {
      kind: "contents",
      columns: [
        { part: "brand", flood: VIOLET, text: TEXT_ON_DARK, numeral: TEXT_ON_DARK },
        { part: "logo", flood: INK, text: TEXT_ON_DARK, numeral: VIOLET_ON_INK },
        { part: "colour", flood: VIOLET_ON_INK, text: TEXT_ON_LIGHT, numeral: TEXT_ON_LIGHT },
        { part: "use", flood: PAPER, text: TEXT_ON_LIGHT, numeral: VIOLET },
      ],
    },
  },
  // ---- 01 Brand
  {
    n: 3,
    part: "brand",
    title: "wall.part.brand",
    section: "wall.part.brand",
    layout: "section",
    ground: BOARD_DARK,
    glow: GLOW.open,
    glass: [
      { id: "glass-front", box: frac(0.5, 0.296, 0.9, 1.44), opacity: 0.45, blur: true },
      { id: "glass-front", box: frac(0.49, 0.048, 0.6, 0.96) },
    ],
    furniture: {
      header: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK, mark: markOf("dark") },
      footer: FOOT_DARK,
      opener: true,
    },
    content: { kind: "section" },
  },
  {
    n: 4,
    part: "brand",
    title: "book.title.essence",
    section: "wall.part.brand",
    layout: "essence",
    ground: BOARD_DARK,
    glow: GLOW.open,
    glass: [
      { id: "glass-low", box: frac(0.39, 0.032, 0.74, 0.947) },
      {
        id: "glass-close",
        box: frac(0.6, 0.456, 0.74, 1.184),
        blur: true,
        fade: true,
        bottomFade: true,
      },
    ],
    furniture: {
      header: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK_2, mark: markOf("dark") },
      footer: FOOT_DARK,
    },
    content: {
      kind: "essence",
      eyebrow: art(c("book.essence.eyebrow"), { style: "code-md" }, TEXT_ON_DARK_2),
      heading: art(d("Make intent\ntangible."), { k: 1.92 }, TEXT_ON_DARK, { leading: 1.05 }),
      sample: art(
        d("ทำให้ความตั้งใจมีรูปร่าง และนำไปใช้งานได้"),
        { style: "display-md" },
        TEXT_ON_DARK,
      ),
      notes: [
        note("book.essence.purpose", "book.essence.purposeText", TEXT_ON_DARK, TEXT_ON_DARK_2),
        note("book.essence.promise", "book.essence.promiseText", TEXT_ON_DARK, TEXT_ON_DARK_2),
        note("book.essence.category", "book.essence.categoryText", TEXT_ON_DARK, TEXT_ON_DARK_2),
      ],
    },
  },
  {
    n: 5,
    part: "brand",
    title: "book.title.name",
    section: "wall.part.brand",
    layout: "panels",
    ground: PAPER,
    furniture: {
      header: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_DARK, mark: markOf("light") },
      footer: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_DARK },
    },
    content: {
      kind: "panels",
      panels: [
        {
          box: frac(0, 0, 0.397, 1),
          flood: PAPER,
          textX: 0.04,
          label: art(c("name.origin"), { style: "code-md" }, TEXT_ON_LIGHT_2),
          line: art(c("book.name.originLine"), { style: "heading-md" }, TEXT_ON_LIGHT, {
            maxWidth: 282,
          }),
          notes: [
            art(c("book.name.said"), { style: "body-xs" }, TEXT_ON_LIGHT_2),
            art(
              c("book.name.inThai", { thai: NAME_IN_THAI }),
              { style: "body-xs" },
              TEXT_ON_LIGHT_2,
            ),
          ],
          letters: art(d("Ori"), { k: 4.57 }, VIOLET, { leading: "numeral" }),
        },
        {
          box: frac(0.397, 0, 0.286, 1),
          flood: VIOLET,
          textX: 0.437,
          label: art(c("name.vision"), { style: "code-md" }, TEXT_ON_DARK),
          line: art(c("book.name.visionLine"), { style: "heading-md" }, TEXT_ON_DARK, {
            maxWidth: 282,
          }),
          notes: [art(c("book.name.made"), { style: "body-xs" }, TEXT_ON_DARK)],
          letters: art(d("Vi"), { k: 4.57 }, TEXT_ON_DARK, { leading: "numeral" }),
        },
        {
          box: frac(0.683, 0, 0.317, 1),
          flood: INK,
          textX: 0.723,
          label: art(c("name.loop"), { style: "code-md" }, TEXT_ON_DARK_2),
          line: art(c("book.name.loopLine"), { style: "heading-md" }, TEXT_ON_DARK, {
            maxWidth: 282,
          }),
          notes: [art(c("book.name.notScreened"), { style: "body-xs" }, TEXT_ON_DARK_2)],
          letters: art(d("Lo"), { k: 4.57 }, VIOLET_ON_INK, { leading: "numeral" }),
        },
      ],
    },
  },
  {
    n: 6,
    part: "brand",
    title: "book.title.market",
    section: "wall.part.brand",
    layout: "market",
    ground: INK,
    glow: GLOW.ink,
    furniture: {
      header: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK_2, mark: markOf("dark") },
      footer: FOOT_DARK,
    },
    content: {
      kind: "market",
      eyebrow: art(c("category.gloss"), { style: "code-md" }, TEXT_ON_DARK_2),
      title: art(c("book.market.title"), { style: "display-md" }, TEXT_ON_DARK, { maxWidth: 473 }),
      rule: RULE_ON_INK,
      families: [
        spec(c("book.market.crowded"), c("book.market.crowdedValue"), TEXT_ON_DARK_2, TEXT_ON_DARK),
        spec(c("book.market.oneEach"), c("book.market.oneEachValue"), TEXT_ON_DARK_2, TEXT_ON_DARK),
        spec(c("book.market.open"), c("book.market.openValue"), TEXT_ON_DARK_2, TEXT_ON_DARK),
      ],
      // Names and kinds only: no price, because no knowledge entry backs one (`book-market-1`).
      products: [
        spec(d("Canva"), d("Brand Kit"), TEXT_ON_DARK_2, TEXT_ON_DARK),
        spec(d("Looka"), c("book.market.looka"), TEXT_ON_DARK_2, TEXT_ON_DARK),
        spec(d("Lovable"), c("book.market.lovable"), TEXT_ON_DARK_2, TEXT_ON_DARK),
        spec(c("book.market.person"), c("book.market.personValue"), TEXT_ON_DARK_2, TEXT_ON_DARK),
      ],
      open: {
        chip: "book.market.openQuestion",
        ink: WARNING_ON_INK,
        text: art(c("book.market.openText"), { style: "body-xs" }, TEXT_ON_DARK_2),
      },
    },
  },
  {
    n: 7,
    part: "brand",
    title: "book.title.positioning",
    section: "wall.part.brand",
    layout: "positioning",
    ground: BOARD_DARK,
    glow: GLOW.open1,
    glass: [
      { id: "glass-front", box: frac(0.48, 0.264, 0.86, 1.376), opacity: 0.45, blur: true },
      { id: "glass-side", box: frac(0.5, 0.28, 0.6, 0.96) },
    ],
    furniture: {
      header: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK_2, mark: markOf("dark") },
      footer: FOOT_DARK,
    },
    content: {
      kind: "positioning",
      eyebrow: art(c("book.title.positioning"), { style: "code-md" }, TEXT_ON_DARK_2),
      statement: art(c("book.positioning.statement"), { k: 0.98 }, TEXT_ON_DARK, { maxWidth: 768 }),
      list: [
        note("book.positioning.for", "book.positioning.forText", TEXT_ON_DARK, TEXT_ON_DARK_2),
        note(
          "book.positioning.against",
          "book.positioning.againstText",
          TEXT_ON_DARK,
          TEXT_ON_DARK_2,
        ),
        note("book.positioning.proof", "book.positioning.proofText", TEXT_ON_DARK, TEXT_ON_DARK_2),
      ],
      card: {
        flood: CARD_DARK,
        label: art(c("book.positioning.claim"), { style: "code-md" }, VIOLET_ON_INK),
        claim: art(c("book.positioning.gloss"), { style: "heading-sm" }, TEXT_ON_DARK),
      },
    },
  },
  {
    n: 8,
    part: "brand",
    title: "book.title.audience",
    section: "wall.part.brand",
    layout: "audience",
    ground: PAPER,
    furniture: {
      header: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_LIGHT_2, mark: markOf("light") },
      footer: FOOT_PAPER,
    },
    content: {
      kind: "audience",
      title: art(c("book.audience.title"), { style: "display-md" }, TEXT_ON_LIGHT),
      draft: { label: "book.draft", ink: WARNING_ON_PAPER },
      quote: art(c("book.audience.quote"), { style: "heading-md" }, TEXT_ON_LIGHT, {
        maxWidth: 704,
      }),
      insight: art(c("book.audience.insight"), { style: "body-xs" }, TEXT_ON_LIGHT_2),
      steps: [
        {
          box: frac(0.04, 0.256, 0.307, 0.64),
          flood: VIOLET,
          chip: { label: "book.audience.startHere", ink: TEXT_ON_DARK },
          name: art(c("book.audience.founders"), { style: "display-md" }, TEXT_ON_DARK),
          need: art(c("book.audience.foundersNeed"), { style: "body-md" }, TEXT_ON_DARK),
          get: art(c("book.audience.foundersGet"), { style: "body-xs" }, TEXT_ON_DARK),
          rule: TEXT_ON_DARK,
        },
        {
          box: frac(0.347, 0.416, 0.307, 0.48),
          flood: INK,
          name: art(c("book.audience.designers"), { style: "display-md" }, TEXT_ON_DARK),
          need: art(c("book.audience.designersNeed"), { style: "body-md" }, TEXT_ON_DARK),
          get: art(c("book.audience.designersGet"), { style: "body-xs" }, TEXT_ON_DARK),
          rule: TEXT_ON_DARK,
        },
        {
          box: frac(0.653, 0.552, 0.307, 0.344),
          flood: VIOLET_ON_INK,
          name: art(c("book.audience.product"), { style: "display-md" }, TEXT_ON_LIGHT),
          need: art(c("book.audience.productNeed"), { style: "body-md" }, TEXT_ON_LIGHT),
          get: art(c("book.audience.productGet"), { style: "body-xs" }, TEXT_ON_LIGHT),
          rule: TEXT_ON_LIGHT,
        },
      ],
    },
  },
  {
    n: 9,
    part: "brand",
    title: "book.title.vision",
    section: "wall.part.brand",
    layout: "vision",
    ground: BOARD_DARK,
    glow: GLOW.open2,
    glass: [{ id: "glass-low", box: frac(-0.2, 0.32, 0.82, 1.05), turn: -14, bottomFade: true }],
    furniture: {
      header: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK_2, mark: markOf("dark") },
      footer: FOOT_DARK,
    },
    content: {
      kind: "vision",
      vision: {
        label: art(c("book.vision.vision"), { style: "code-md" }, VIOLET_ON_INK),
        text: art(c("book.vision.visionText"), { k: 0.8 }, TEXT_ON_DARK, { maxWidth: 717 }),
      },
      mission: {
        label: art(c("book.vision.mission"), { style: "code-md" }, VIOLET_ON_INK),
        text: art(c("book.vision.missionText"), { style: "body-lg" }, TEXT_ON_DARK, {
          maxWidth: 461,
        }),
      },
    },
  },
  {
    n: 10,
    part: "brand",
    title: "book.title.values",
    section: "wall.part.brand",
    layout: "quadrants",
    ground: INK,
    panels: [
      { box: frac(0, 0, 0.5, 0.5), flood: INK },
      { box: frac(0.5, 0, 0.5, 0.5), flood: VIOLET },
      { box: frac(0, 0.5, 0.5, 0.5), flood: VIOLET_ON_INK },
      { box: frac(0.5, 0.5, 0.5, 0.5), flood: PAPER },
    ],
    furniture: {
      header: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK, mark: markOf("dark") },
      footer: { start: TEXT_ON_LIGHT, end: TEXT_ON_LIGHT },
    },
    content: {
      kind: "quadrants",
      draft: { label: "book.draft", ink: WARNING_ON_INK },
      quarters: [
        {
          box: frac(0, 0, 0.5, 0.5),
          flood: INK,
          title: art(c("book.values.reason"), { style: "display-md" }, TEXT_ON_DARK),
          text: art(c("book.values.reasonText"), { style: "body-md" }, TEXT_ON_DARK),
          numeral: art(d("1"), { k: 4.34 }, VIOLET_ON_INK, { leading: "numeral" }),
        },
        {
          box: frac(0.5, 0, 0.5, 0.5),
          flood: VIOLET,
          title: art(c("book.values.honest"), { style: "display-md" }, TEXT_ON_DARK),
          text: art(c("book.values.honestText"), { style: "body-md" }, TEXT_ON_DARK),
          numeral: art(d("2"), { k: 4.34 }, TEXT_ON_DARK, { leading: "numeral" }),
        },
        {
          box: frac(0, 0.5, 0.5, 0.5),
          flood: VIOLET_ON_INK,
          title: art(c("book.values.people"), { style: "display-md" }, TEXT_ON_LIGHT),
          text: art(c("book.values.peopleText"), { style: "body-md" }, TEXT_ON_LIGHT),
          // About 1.6 : 1 on the lilac: a 243 px decorative numeral, kept as the page has it (design 9, item 3).
          numeral: art(d("3"), { k: 4.34 }, VIOLET, { leading: "numeral", decorative: true }),
        },
        {
          box: frac(0.5, 0.5, 0.5, 0.5),
          flood: PAPER,
          title: art(c("book.values.change"), { style: "display-md" }, TEXT_ON_LIGHT),
          text: art(c("book.values.changeText"), { style: "body-md" }, TEXT_ON_LIGHT),
          numeral: art(d("4"), { k: 4.34 }, VIOLET, { leading: "numeral" }),
        },
      ],
    },
  },
  {
    n: 11,
    part: "brand",
    title: "book.title.personality",
    section: "wall.part.brand",
    layout: "personality",
    ground: PAPER,
    furniture: {
      header: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_LIGHT_2, mark: markOf("light") },
      footer: FOOT_PAPER,
    },
    content: {
      kind: "personality",
      eyebrow: art(c("book.title.personality"), { style: "code-md" }, TEXT_ON_LIGHT_2),
      note: art(c("personality.note"), { style: "code-md" }, TEXT_ON_LIGHT_2),
      line: art(c("book.personality.line"), { k: 0.8 }, TEXT_ON_LIGHT),
      traits: art(c("book.personality.traits"), { style: "body-md" }, TEXT_ON_LIGHT_2),
      bars: "b-pers",
    },
  },
  {
    n: 12,
    part: "brand",
    title: "book.title.voice",
    section: "wall.part.brand",
    layout: "voice",
    ground: BOARD_DARK,
    furniture: {
      header: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK_2, mark: markOf("dark") },
      footer: FOOT_DARK,
    },
    content: {
      kind: "voice",
      title: art(c("book.title.voice"), { style: "display-md" }, TEXT_ON_DARK),
      // The page's own Thai samples, the same in both locales; the one space of a sample is its break.
      samples: [
        {
          id: "start",
          title: "book.voice.start",
          sample: "คุณอยากสร้างอะไร\nและอยากให้คนรู้สึกอย่างไร?",
          at: [0.04, 0.256],
        },
        {
          id: "suggest",
          title: "book.voice.suggest",
          sample: "ทิศทางนี้ใช้พื้นที่ว่างและสีอุ่น\nลองดูในหน้าจอจริงก่อนเลือก",
          at: [0.36, 0.384],
        },
        {
          id: "change",
          title: "book.voice.change",
          sample: CHANGE_SAMPLE,
          at: [0.04, 0.576],
        },
        {
          id: "error",
          title: "book.voice.error",
          sample: "บันทึกยังไม่สำเร็จ ลองอีกครั้งได้เลย",
          at: [0.36, 0.72],
        },
      ],
      edges: [
        ["start", "suggest"],
        ["change", "suggest"],
        ["change", "error"],
      ],
      list: [
        note("wall.thoughtful", "book.voice.thoughtfulText", TEXT_ON_DARK, TEXT_ON_DARK_2),
        note("wall.clear", "book.voice.clearText", TEXT_ON_DARK, TEXT_ON_DARK_2),
        note("wall.reasoned", "book.voice.reasonedText", TEXT_ON_DARK, TEXT_ON_DARK_2),
        note("book.voice.never", "book.voice.neverText", TEXT_ON_DARK, TEXT_ON_DARK_2),
      ],
    },
  },
  {
    n: 13,
    part: "brand",
    title: "book.title.messages",
    section: "wall.part.brand",
    layout: "messages",
    ground: VIOLET,
    glow: GLOW.violet,
    furniture: {
      header: { start: TEXT_ON_DARK, end: TEXT_ON_DARK, mark: markOf("dark", "one-colour") },
      footer: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK },
    },
    content: {
      kind: "messages",
      tagline: art(d(VOICE_TH), { k: 1.23 }, TEXT_ON_DARK, { leading: "display", maxWidth: 439 }),
      disc: { flood: INK, text: art(d("Give your ideas\na world."), { k: 0.8 }, TEXT_ON_DARK) },
      list: (["m1", "m2", "m3", "m4", "m5"] as const).map((m, i) => ({
        number: art(d(`0${i + 1}`), { style: "code-md" }, TEXT_ON_DARK),
        text: art(c(`book.messages.${m}` as const), { style: "display-md" }, TEXT_ON_DARK),
      })),
    },
  },
  // ---- 02 Logo
  {
    n: 14,
    part: "logo",
    title: "wall.part.logo",
    section: "wall.part.logo",
    layout: "section",
    ground: BOARD_DARK,
    glow: GLOW.open1,
    glass: [
      {
        id: "glass-close",
        box: frac(0.5, 0.296, 0.9, 1.44),
        opacity: 0.45,
        blur: true,
        fade: true,
      },
      { id: "glass-close", box: frac(0.4, -0.08, 0.68, 1.088), fade: true },
    ],
    furniture: {
      header: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK, mark: markOf("dark") },
      footer: FOOT_DARK,
      opener: true,
    },
    content: { kind: "section" },
  },
  {
    n: 15,
    part: "logo",
    title: "book.title.idea",
    section: "wall.part.logo",
    layout: "idea",
    ground: INK,
    glow: GLOW.ink,
    furniture: {
      header: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK_2, mark: markOf("dark") },
      footer: FOOT_DARK,
    },
    content: {
      kind: "idea",
      eyebrow: art(c("book.title.idea"), { style: "code-md" }, TEXT_ON_DARK_2),
      heading: art(c("idea.gloss"), { k: 0.85 }, TEXT_ON_DARK),
      text: art(c("book.idea.text"), { style: "body-sm" }, TEXT_ON_DARK_2, { maxWidth: 717 }),
      figures: [
        { figure: "loop", caption: art(c("book.idea.loop"), { style: "code-md" }, TEXT_ON_DARK_2) },
        {
          figure: "opening",
          caption: art(d(`${OPENING_DEG}°`), { style: "code-md" }, TEXT_ON_DARK_2),
        },
        { figure: "dot", caption: art(c("book.idea.dot"), { style: "code-md" }, TEXT_ON_DARK_2) },
        { figure: "mark", caption: art(c("book.idea.mark"), { style: "code-md" }, TEXT_ON_DARK_2) },
      ],
      // The minus sign is U+2212, as the design's copy rules say.
      operators: ["−", "+", "="].map((op) => art(d(op), { k: 1 }, TEXT_ON_DARK_2)),
    },
  },
  {
    n: 16,
    part: "logo",
    title: "book.title.primary",
    section: "wall.part.logo",
    layout: "primary",
    ground: PAPER,
    furniture: {
      header: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_LIGHT_2, mark: markOf("light") },
      footer: FOOT_PAPER,
    },
    content: {
      kind: "primary",
      notes: [
        note("book.title.primary", "book.primary.text", TEXT_ON_LIGHT, TEXT_ON_LIGHT_2),
        note("book.primary.oneForm", "book.primary.oneFormText", TEXT_ON_LIGHT, TEXT_ON_LIGHT_2),
      ],
    },
  },
  {
    n: 17,
    part: "logo",
    title: "book.title.versions",
    section: "wall.part.logo",
    layout: "versions",
    ground: PAPER,
    panels: [
      { box: frac(0, 0, 0.574, 0.667), flood: CARD_LIGHT },
      { box: frac(0.574, 0, 0.426, 0.333), flood: VIOLET },
      { box: frac(0.574, 0.333, 0.426, 0.333), flood: INK },
      { box: frac(0.574, 0.667, 0.426, 0.333), flood: VIOLET_ON_INK },
      { box: frac(0, 0.667, 0.574, 0.333), flood: PAPER },
    ],
    furniture: {
      header: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_DARK, mark: markOf("light") },
      footer: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_LIGHT },
    },
    content: {
      kind: "versions",
      captions: [
        {
          art: "horizontal",
          flood: CARD_LIGHT,
          at: [0.04, 0.579],
          title: art(c("book.versions.horizontal"), { style: "label-sm" }, TEXT_ON_LIGHT),
          text: art(c("book.versions.horizontalText"), { style: "body-xs" }, TEXT_ON_LIGHT_2),
        },
        {
          art: "stacked",
          flood: VIOLET,
          at: [0.604, 0.256],
          title: art(c("book.versions.stacked"), { style: "label-sm" }, TEXT_ON_DARK),
          text: art(c("book.versions.stackedText"), { style: "body-xs" }, TEXT_ON_DARK),
        },
        {
          art: "mark",
          flood: INK,
          at: [0.604, 0.589],
          title: art(c("book.idea.mark"), { style: "label-sm" }, TEXT_ON_DARK),
          text: art(c("book.versions.markText"), { style: "body-xs" }, TEXT_ON_DARK),
        },
        {
          art: "wordmark",
          flood: VIOLET_ON_INK,
          at: [0.604, 0.696],
          title: art(c("book.versions.wordmark"), { style: "label-sm" }, TEXT_ON_LIGHT),
          text: art(c("book.versions.wordmarkText"), { style: "body-xs" }, TEXT_ON_LIGHT),
        },
      ],
      notes: {
        flood: PAPER,
        list: [
          noteOf(
            c("book.versions.gap"),
            c("book.versions.gapText"),
            TEXT_ON_LIGHT,
            TEXT_ON_LIGHT_2,
            true,
          ),
          noteOf(
            c("book.versions.oneColour"),
            c("book.versions.oneColourText"),
            TEXT_ON_LIGHT,
            TEXT_ON_LIGHT_2,
            true,
          ),
          noteOf(
            c("book.versions.small"),
            c("book.versions.smallText"),
            TEXT_ON_LIGHT,
            TEXT_ON_LIGHT_2,
            true,
          ),
        ],
      },
    },
  },
  {
    n: 18,
    part: "logo",
    title: "book.title.grounds",
    section: "wall.part.logo",
    layout: "grounds",
    ground: PAPER,
    panels: [
      // Each panel runs 1 px under the next, so no seam of the ground shows where thirds meet.
      { box: frac(0, 0, THIRD + SEAM, 1), flood: VIOLET },
      { box: frac(THIRD, 0, THIRD + SEAM, 1), flood: INK },
      { box: frac(2 * THIRD, 0, THIRD, 1), flood: PAPER },
    ],
    furniture: {
      header: { start: TEXT_ON_DARK, end: TEXT_ON_LIGHT_2, mark: markOf("dark", "one-colour") },
      footer: { start: TEXT_ON_DARK, end: TEXT_ON_LIGHT_2 },
    },
    content: {
      kind: "grounds",
      thirds: [
        {
          flood: VIOLET,
          tone: "one-colour",
          mode: "dark",
          caption: art(c("book.grounds.onViolet"), { style: "body-xs" }, TEXT_ON_DARK),
        },
        {
          flood: INK,
          tone: "full",
          mode: "dark",
          caption: art(
            ch("book.grounds.onInk", { hex: "violetDark" }),
            { style: "body-xs" },
            TEXT_ON_DARK,
          ),
        },
        {
          flood: PAPER,
          tone: "full",
          mode: "light",
          caption: art(
            ch("book.grounds.onPaper", { hex: "violet" }),
            { style: "body-xs" },
            TEXT_ON_LIGHT,
          ),
        },
      ],
    },
  },
  {
    n: 19,
    part: "logo",
    title: "book.title.construction",
    section: "wall.part.logo",
    layout: "construction",
    ground: VIOLET,
    glow: GLOW.violet,
    furniture: {
      header: { start: TEXT_ON_DARK, end: TEXT_ON_DARK, mark: markOf("dark", "one-colour") },
      footer: { start: TEXT_ON_DARK, end: TEXT_ON_DARK },
    },
    content: {
      kind: "construction",
      title: art(c("book.title.construction"), { style: "display-md" }, TEXT_ON_DARK),
      rows: [
        spec(
          c("book.construction.grid"),
          d(`${MARK_FACTS.grid} × ${MARK_FACTS.grid}`),
          TEXT_ON_DARK,
          TEXT_ON_DARK,
        ),
        spec(c("wall.ringRadius"), d(String(MARK_FACTS.radius)), TEXT_ON_DARK, TEXT_ON_DARK),
        spec(
          c("wall.stroke"),
          c("book.construction.strokeValue", { value: MARK_FACTS.stroke }),
          TEXT_ON_DARK,
          TEXT_ON_DARK,
        ),
        spec(
          c("wall.opening"),
          c("book.construction.openingValue", { value: MARK_FACTS.opening }),
          TEXT_ON_DARK,
          TEXT_ON_DARK,
        ),
        spec(c("wall.dotRadius"), d(String(MARK_FACTS.dotRadius)), TEXT_ON_DARK, TEXT_ON_DARK),
        spec(
          c("book.construction.margin"),
          d(String(MARK_FACTS.margin)),
          TEXT_ON_DARK,
          TEXT_ON_DARK,
        ),
      ],
      note: art(c("book.construction.note"), { style: "body-sm" }, TEXT_ON_DARK),
    },
  },
  {
    n: 20,
    part: "logo",
    title: "book.title.clearSpace",
    section: "wall.part.logo",
    layout: "clearspace",
    ground: PAPER,
    furniture: {
      header: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_LIGHT_2, mark: markOf("light") },
      footer: FOOT_PAPER,
    },
    content: {
      kind: "clearspace",
      title: art(c("book.clear.title"), { style: "display-md" }, TEXT_ON_LIGHT),
      notes: [
        noteOf(
          c("book.clear.xLabel", { value: MARK_FACTS.clear }),
          c("book.clear.x"),
          TEXT_ON_LIGHT,
          TEXT_ON_LIGHT_2,
        ),
        noteOf(
          c("book.clear.gap", { value: MARK_FACTS.gap }),
          c("book.clear.gapText"),
          TEXT_ON_LIGHT,
          TEXT_ON_LIGHT_2,
        ),
        noteOf(
          c("book.clear.baseline"),
          c("book.clear.baselineText"),
          TEXT_ON_LIGHT,
          TEXT_ON_LIGHT_2,
        ),
      ],
    },
  },
  {
    n: 21,
    part: "logo",
    title: "book.title.sizes",
    section: "wall.part.logo",
    layout: "sizes",
    ground: PAPER,
    panels: [
      { box: frac(0, 0, 0.6, 1), flood: PAPER },
      { box: frac(0.6, 0, 0.4, 1), flood: VIOLET },
    ],
    furniture: {
      header: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_DARK, mark: markOf("light") },
      footer: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_DARK },
    },
    content: {
      kind: "sizes",
      title: art(c("book.title.sizes"), { style: "display-md" }, TEXT_ON_LIGHT),
      ladder: SIZE_STEPS.map((step, i) => ({
        ...step,
        label: art(c("book.sizes.px", { value: step.px }), { style: "label-md" }, TEXT_ON_LIGHT),
        role: art(
          c(
            at(
              [
                "book.sizes.master",
                "book.title.appIcon",
                "book.sizes.interface",
                "book.sizes.favicon",
              ] as const,
              i,
            ),
          ),
          { style: "code-md" },
          TEXT_ON_LIGHT_2,
        ),
      })),
      notes: [
        {
          title: art(c("book.title.print"), { style: "label-md" }, TEXT_ON_LIGHT_2),
          text: art(
            c("book.sizes.printValue", { value: PRINT_MM }),
            { style: "code-md" },
            TEXT_ON_LIGHT,
          ),
        },
        {
          title: art(c("book.versions.wordmark"), { style: "label-md" }, TEXT_ON_LIGHT_2),
          text: art(c("book.sizes.wordmarkValue"), { style: "code-md" }, TEXT_ON_LIGHT),
        },
      ],
      panel: {
        flood: VIOLET,
        // One row for each form: the master, the 24 px form and the 16 px form.
        rows: SIZE_STEPS.filter((s, i, all) => all.findIndex((t) => t.form === s.form) === i).map(
          (step) => ({
            ...step,
            name: art(
              step.form === "master"
                ? c("book.sizes.master")
                : c("book.sizes.form", { value: step.form }),
              { style: "heading-sm" },
              TEXT_ON_DARK,
            ),
            strokeLine: art(
              c("book.sizes.stroke", { value: step.stroke }),
              { style: "code-md" },
              TEXT_ON_DARK,
            ),
          }),
        ),
        note: art(c("book.sizes.note"), { style: "body-xs" }, TEXT_ON_DARK),
      },
    },
  },
  {
    n: 22,
    part: "logo",
    title: "book.title.doNot",
    section: "wall.part.logo",
    layout: "misuse",
    ground: RULE_ON_PAPER,
    panels: MISUSE_GRID.map((box, i) => ({
      box,
      flood: i === 0 ? INK : i === MISUSE_GRID.length - 1 ? DISABLED_GROUND : CARD_LIGHT,
    })),
    furniture: {
      header: { start: TEXT_ON_DARK, end: TEXT_ON_LIGHT_2, mark: markOf("dark") },
      footer: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_LIGHT_2 },
    },
    content: {
      kind: "misuse",
      intro: {
        flood: INK,
        title: art(c("book.title.doNot"), { k: 1.1 }, TEXT_ON_DARK),
        lead: art(c("book.doNot.lead"), { style: "body-sm" }, TEXT_ON_DARK_2, { maxWidth: 256 }),
      },
      cells: (
        [
          ["stretch", "foot"],
          ["rotate", "foot"],
          ["ring", "foot"],
          ["dot", "foot"],
          ["close", "foot"],
          ["glow", "head"],
          ["font", "head"],
          ["contrast", "head"],
        ] as const
      ).map(([misuse, place]) => ({
        flood: misuse === "contrast" ? DISABLED_GROUND : CARD_LIGHT,
        misuse,
        at: place,
        caption: art(c(`book.doNot.${misuse}` as const), { style: "body-xs" }, TEXT_ON_LIGHT),
      })),
    },
  },
  {
    n: 23,
    part: "logo",
    title: "book.title.history",
    section: "wall.part.logo",
    layout: "history",
    ground: INK,
    glow: GLOW.ink,
    panels: [{ box: frac(0.8, 0, 0.2, 1), flood: CARD_DARK }],
    furniture: {
      header: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK_2, mark: markOf("dark") },
      footer: FOOT_DARK,
    },
    content: {
      kind: "history",
      title: art(c("book.history.title"), { style: "display-md" }, TEXT_ON_DARK),
      versions: [
        version("v1.1", INK, RING_80, "lime", 15, c("book.history.v11"), "book.history.v11Why"),
        version("v1.2", INK, RING_80, "violet", 15, c("book.history.v12"), "book.history.v12Why"),
        version("v1.3", INK, RING_110, "violet", 15, c("book.history.v13"), "book.history.v13Why"),
        version(
          "v1.4",
          INK,
          RING_110,
          "violet",
          21,
          c("book.history.dotRadius", { value: 21 }),
          "book.history.v14Why",
        ),
        version(
          "v1.5",
          CARD_DARK,
          null,
          "mark",
          DOT_RADIUS.master,
          c("book.history.dotRadius", { value: DOT_RADIUS.master }),
          "book.history.v15Why",
          true,
        ),
      ],
      note: art(c("book.history.note"), { style: "body-xs" }, TEXT_ON_DARK_2),
    },
  },
  {
    n: 24,
    part: "logo",
    title: "book.title.appIcon",
    section: "wall.part.logo",
    layout: "appicon",
    ground: PAPER,
    panels: [
      { box: frac(0, 0, 0.46 + SEAM, 1), flood: VIOLET_ON_INK },
      { box: frac(0.46, 0, 0.54, 1), flood: PAPER },
    ],
    furniture: {
      header: { start: TEXT_ON_LIGHT, end: TEXT_ON_LIGHT_2, mark: markOf("light") },
      footer: { start: TEXT_ON_LIGHT, end: TEXT_ON_LIGHT_2 },
    },
    content: {
      kind: "appicon",
      title: art(c("book.appIcon.title"), { style: "display-md" }, TEXT_ON_LIGHT),
      icons: [
        { side: 0.22, x: 0.029 },
        { side: 0.09, x: 0.273 },
        { side: 0.044, x: 0.387 },
      ],
      tabs: ["light", "dark"],
      note: art(
        ch("book.appIcon.note", { hex: "violetDark" }, { size: APP_ICON.tab }),
        { style: "body-sm" },
        TEXT_ON_LIGHT_2,
      ),
      spec: [
        spec(
          c("book.appIcon.ground"),
          ch("book.appIcon.groundValue", { hex: "ink" }),
          TEXT_ON_LIGHT_2,
          TEXT_ON_LIGHT,
        ),
        spec(
          c("book.appIcon.ring"),
          ch("book.appIcon.ringValue", { hex: "canvas" }),
          TEXT_ON_LIGHT_2,
          TEXT_ON_LIGHT,
        ),
        spec(c("book.idea.dot"), { palette: "violetDark" }, TEXT_ON_LIGHT_2, TEXT_ON_LIGHT),
        spec(
          c("book.appIcon.markSize"),
          c("book.appIcon.markSizeValue", { value: APP_ICON.mark }),
          TEXT_ON_LIGHT_2,
          TEXT_ON_LIGHT,
        ),
      ],
    },
  },
  {
    n: 25,
    part: "logo",
    title: "book.title.dot",
    section: "wall.part.logo",
    layout: "dot",
    ground: VIOLET,
    glow: GLOW.violet,
    furniture: {
      header: { start: TEXT_ON_DARK, end: TEXT_ON_DARK, mark: markOf("dark", "one-colour") },
      footer: { start: TEXT_ON_DARK, end: TEXT_ON_DARK },
    },
    content: {
      kind: "dot",
      eyebrow: art(c("book.dot.proposal"), { style: "code-md" }, TEXT_ON_DARK),
      title: art(c("book.dot.title"), { k: 0.8 }, TEXT_ON_DARK),
      steps: (
        [
          ["dot", "duration.0", "book.dot.step1"],
          ["quarter", "duration.120", "book.dot.step2"],
          ["half", "duration.200", "book.dot.step3"],
          ["logo", "duration.320", "book.dot.step4"],
        ] as const
      ).map(([mark, duration, name]) => ({
        mark,
        duration,
        name: art(c(name), { style: "label-sm" }, TEXT_ON_DARK),
        time: art(
          c("book.dot.ms", { value: durationMs(duration) }),
          { style: "body-xs" },
          TEXT_ON_DARK,
        ),
      })),
      notes: [
        note("book.dot.inMark", "book.dot.inMarkText", TEXT_ON_DARK, TEXT_ON_DARK),
        note("book.dot.inNav", "book.dot.inNavText", TEXT_ON_DARK, TEXT_ON_DARK),
        note("book.dot.onBoard", "book.dot.onBoardText", TEXT_ON_DARK, TEXT_ON_DARK),
      ],
    },
  },
  // ---- 03 Colour and type (ORV-331, design 14.5)
  {
    n: 26,
    part: "colour",
    title: "wall.part.colour",
    section: "wall.part.colour",
    layout: "section",
    ground: BOARD_DARK,
    glow: GLOW.open2,
    glass: [
      { id: "glass-low", box: frac(0.5, 0.584, 0.9, 1.152), opacity: 0.45, blur: true },
      { id: "glass-low", box: frac(0.42, 0.112, 0.7, 0.896) },
    ],
    furniture: {
      header: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK, mark: markOf("dark") },
      footer: FOOT_DARK,
      opener: true,
    },
    content: { kind: "section" },
  },
  {
    n: 27,
    part: "colour",
    title: "book.title.palette",
    section: "wall.part.colour",
    layout: "proportion",
    ground: PAPER,
    furniture: {
      header: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_LIGHT_2, mark: markOf("light") },
      footer: FOOT_PAPER,
    },
    content: {
      kind: "proportion",
      box: frac(0.04, 0.112, 0.92, 0.776),
      fields: [
        proportionField("canvas", 60, "wall.canvasRole", TEXT_ON_LIGHT, TEXT_ON_LIGHT_2, {
          edge: CONTROL_HOVER_LIGHT,
        }),
        proportionField("ink", 30, "wall.inkRole", TEXT_ON_DARK, TEXT_ON_DARK_2),
        proportionField("violet", 10, "wall.violetRole", TEXT_ON_DARK, TEXT_ON_DARK),
      ],
      stack: {
        w: 0.092,
        cells: [
          stackCell("violetDark", 0.467, "role.violetDark"),
          stackCell("lime", 0.309, "wall.limeRole"),
        ],
      },
    },
  },
  {
    n: 28,
    part: "colour",
    title: "book.title.why",
    section: "wall.part.colour",
    layout: "why",
    ground: BOARD_DARK,
    furniture: {
      header: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK_2, mark: markOf("dark") },
      footer: FOOT_DARK,
    },
    content: {
      kind: "why",
      title: art(c("book.title.why"), { style: "display-md" }, TEXT_ON_DARK),
      cards: { x: 0.04, y: 0.24, w: 0.3, gap: 0.034 },
      reasons: (["r1", "r2", "r3"] as const).map((r, i) => ({
        flood: CARD_DARK,
        number: art(d(String(i + 1)), { style: "label-md" }, VIOLET_ON_INK),
        text: art(c(`book.why.${r}` as const), { style: "heading-sm" }, TEXT_ON_DARK),
      })),
      nodes: [
        { id: "c-pal", at: [0.44, 0.208], w: 0.52 },
        // The live history node is 147.6 design px high where the sheet's is at most .183 (146.4): its top
        // rises .002 so that its bottom stays at or above the body's .888 (design D-28; deviation in the report).
        { id: "c-hist", at: [0.44, 0.703], w: 0.52 },
      ],
    },
  },
  {
    n: 29,
    part: "colour",
    title: "book.title.contrast",
    section: "wall.part.colour",
    layout: "contrast",
    ground: VIOLET,
    panels: CONTRAST_FIELDS.map(([box, flood]) => ({ box, flood })),
    furniture: {
      header: { start: TEXT_ON_DARK, end: TEXT_ON_LIGHT_2, mark: markOf("dark", "one-colour") },
      footer: { start: TEXT_ON_LIGHT, end: TEXT_ON_DARK },
    },
    content: {
      kind: "contrast",
      pairs: [
        contrastPair(1, "contrast.whiteOnViolet", ON_ACTION, true),
        contrastPair(2, "contrast.inkOnCanvas", TEXT_ON_LIGHT),
        contrastPair(3, "contrast.violetOnCanvas", VIOLET),
        contrastPair(4, "contrast.inkOnViolet", TEXT_ON_LIGHT),
        contrastPair(5, "contrast.textOnCard", TEXT_ON_DARK),
        contrastPair(6, "contrast.secondaryOnCard", TEXT_ON_DARK_2),
      ],
    },
  },
  {
    n: 30,
    part: "colour",
    title: "book.title.darkSet",
    section: "wall.part.colour",
    layout: "darkset",
    ground: INK,
    glow: GLOW.ink,
    furniture: {
      header: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK_2, mark: markOf("dark") },
      footer: FOOT_DARK,
    },
    content: {
      kind: "darkset",
      title: art(c("book.title.darkSet"), { style: "display-md" }, TEXT_ON_DARK),
      frame: F30_BOX,
      screen: {
        flood: CARD_DARK,
        eyebrow: art(c("book.essence.eyebrow"), { style: "code-md" }, TEXT_ON_DARK_2),
        heading: art(d("Make intent tangible."), { k: 0.82 }, TEXT_ON_DARK),
        lead: art(c("book.darkSet.lead"), { style: "body-md" }, TEXT_ON_DARK_2),
      },
      rows: [
        darkSetRow("book.darkSet.surface", INK, true),
        darkSetRow("book.darkSet.card", CARD_DARK, true),
        darkSetRow("book.darkSet.text", TEXT_ON_DARK),
        darkSetRow("book.darkSet.secondary", TEXT_ON_DARK_2),
        darkSetRow("book.darkSet.action", ACTION_ON_INK),
        darkSetRow("book.darkSet.intent", "lime"),
      ],
    },
  },
  {
    n: 31,
    part: "colour",
    title: "book.title.colourRules",
    section: "wall.part.colour",
    layout: "rules",
    ground: PAPER,
    panels: [
      { box: frac(0, 0, 0.565 + SEAM, 0.5), flood: PAPER },
      { box: frac(0.565, 0, 0.435, 0.5), flood: INK },
      { box: frac(0, 0.5, 0.565 + SEAM, 0.5), flood: CARD_LIGHT },
      { box: frac(0.565, 0.5, 0.435, 0.5), flood: VIOLET_ON_INK },
    ],
    furniture: {
      header: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_DARK, mark: markOf("light") },
      footer: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_LIGHT },
    },
    content: {
      kind: "rules",
      quarters: [
        ruleQuarter(1, PAPER, TEXT_ON_LIGHT_2, TEXT_ON_LIGHT),
        ruleQuarter(2, INK, TEXT_ON_DARK_2, TEXT_ON_DARK),
        ruleQuarter(3, CARD_LIGHT, TEXT_ON_LIGHT_2, TEXT_ON_LIGHT),
        ruleQuarter(4, VIOLET_ON_INK, TEXT_ON_LIGHT, TEXT_ON_LIGHT),
      ],
      pill: {
        colour: "lime",
        text: art(c("book.rules.saved"), { style: "heading-sm" }, SUCCESS_ON_PAPER),
      },
    },
  },
  {
    n: 32,
    part: "colour",
    title: "book.title.type",
    section: "wall.part.colour",
    layout: "panels",
    ground: PAPER,
    furniture: {
      header: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_DARK, mark: markOf("light") },
      footer: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_DARK },
    },
    content: {
      kind: "panels",
      panels: [
        {
          box: frac(0, 0, 0.397, 1),
          flood: PAPER,
          textX: 0.04,
          label: art(d("Inter"), { style: "code-md" }, TEXT_ON_LIGHT_2),
          line: art(c("wall.latinRole"), { style: "heading-md" }, TEXT_ON_LIGHT, {
            maxWidth: 282,
          }),
          notes: [art(c("book.type.interNote"), { style: "body-xs" }, TEXT_ON_LIGHT_2)],
          letters: art(d("Aa"), { k: 4.23 }, TEXT_ON_LIGHT, { leading: "numeral" }),
        },
        {
          box: frac(0.397, 0, 0.286, 1),
          flood: VIOLET,
          textX: 0.437,
          label: art(d("Anuphan"), { style: "code-md" }, TEXT_ON_DARK),
          line: art(c("wall.thaiHeadRole"), { style: "heading-md" }, TEXT_ON_DARK, {
            maxWidth: 282,
          }),
          notes: [art(d("500"), { style: "body-xs" }, TEXT_ON_DARK)],
          letters: art(d("กข"), { k: 4.23 }, TEXT_ON_DARK),
        },
        {
          box: frac(0.683, 0, 0.317, 1),
          flood: INK,
          textX: 0.723,
          label: art(d("Sarabun"), { style: "code-md" }, TEXT_ON_DARK_2),
          line: art(c("wall.thaiBodyRole"), { style: "heading-md" }, TEXT_ON_DARK, {
            maxWidth: 282,
          }),
          notes: [art(d("400 500"), { style: "body-xs" }, TEXT_ON_DARK_2)],
          letters: art(d("กข"), { k: 4.23 }, TEXT_ON_DARK, { family: "thai-body" }),
        },
      ],
    },
  },
  {
    n: 33,
    part: "colour",
    title: "book.title.scale",
    section: "wall.part.colour",
    layout: "scale",
    ground: PAPER,
    furniture: {
      header: { start: TEXT_ON_LIGHT_2, end: TEXT_ON_LIGHT_2, mark: markOf("light") },
      footer: FOOT_PAPER,
    },
    content: {
      kind: "scale",
      title: art(c("book.title.scale"), { style: "display-md" }, TEXT_ON_LIGHT),
      table: frac(0.04, 0.222, 0.92, 0.537),
      rows: [
        scaleRow(0.222, 0.131, 56, 1.2, "book.scale.display", SPECIMEN_HEAD_SHORT, { k: 1 }),
        scaleRow(0.353, 0.095, 32, 1.25, "book.scale.heading", SPECIMEN_HEAD, {
          style: "display-md",
        }),
        scaleRow(0.448, 0.084, 24, 1.3, "book.scale.heading", SPECIMEN_HEAD, {
          style: "heading-md",
        }),
        scaleRow(0.532, 0.084, 20, 1.7, "book.scale.heading", SPECIMEN_HEAD, {
          style: "heading-sm",
        }),
        scaleRow(0.616, 0.074, 16, 1.7, "book.scale.body", SPECIMEN_BODY, { style: "body-md" }),
        // The step keeps the page's label 14 / 1.6; the scale's 14 px running-text step is 1.7 (design 14.9, difference 37).
        scaleRow(0.69, 0.069, 14, 1.6, "book.scale.small", SPECIMEN_BODY, { style: "body-sm" }),
      ],
      flag: {
        chip: "book.scale.underReview",
        ink: WARNING_ON_PAPER,
        text: art(c("book.scale.flag"), { style: "body-xs" }, TEXT_ON_LIGHT_2),
      },
    },
  },
  {
    n: 34,
    part: "colour",
    title: "book.title.thaiLatin",
    section: "wall.part.colour",
    layout: "thailatin",
    ground: INK,
    glow: GLOW.ink,
    furniture: {
      header: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK_2, mark: markOf("dark") },
      footer: FOOT_DARK,
    },
    content: {
      kind: "thailatin",
      eyebrow: art(c("book.thaiLatin.eyebrow"), { style: "code-md" }, TEXT_ON_DARK_2),
      heading: art(d(VOICE_TH), { k: 1.28 }, TEXT_ON_DARK),
      tagline: art(d(TAGLINE), { k: 1.28 }, VIOLET_ON_INK),
      pitch: art(d(PITCH_TH), { style: "body-lg" }, TEXT_ON_DARK, { family: "thai-body" }),
      rules: [
        [
          note(
            "book.thaiLatin.loopless",
            "book.thaiLatin.looplessText",
            TEXT_ON_DARK,
            TEXT_ON_DARK_2,
          ),
          note("book.thaiLatin.looped", "book.thaiLatin.loopedText", TEXT_ON_DARK, TEXT_ON_DARK_2),
          note(
            "book.thaiLatin.tracking",
            "book.thaiLatin.trackingText",
            TEXT_ON_DARK,
            TEXT_ON_DARK_2,
          ),
        ],
        [
          note("book.thaiLatin.weight", "book.thaiLatin.weightText", TEXT_ON_DARK, TEXT_ON_DARK_2),
          note("book.thaiLatin.stack", "book.thaiLatin.stackText", TEXT_ON_DARK, TEXT_ON_DARK_2),
        ],
      ],
    },
  },
  // ---- 04 In use (ORV-332, design 15.6): the records of pages 35 to 51 follow
  // ---- 04 In use (ORV-332, design 15.6)
  {
    n: 35,
    part: "use",
    title: "wall.part.use",
    section: "wall.part.use",
    layout: "section",
    ground: BOARD_DARK,
    glow: GLOW.open,
    glass: [
      { id: "glass-side", box: frac(0.5, 0.296, 0.9, 1.44), opacity: 0.45, blur: true },
      { id: "glass-side", box: frac(0.48, 0.016, 0.58, 0.928) },
    ],
    furniture: {
      header: { start: TEXT_ON_DARK_2, end: TEXT_ON_DARK, mark: markOf("dark") },
      footer: FOOT_DARK,
      opener: true,
    },
    content: { kind: "section" },
  },
  {
    n: 36,
    part: "use",
    title: "book.title.glance",
    section: "wall.part.use",
    layout: "glance",
    ground: PAPER,
    furniture: FURN_PAPER,
    second: "preview.bookSubUse",
    content: {
      kind: "glance",
      tiles: [
        {
          id: "T1",
          box: frac(0.04, 0.128, 0.376, 0.37),
          flood: BOARD_DARK,
          show: { scene: "panel" },
        },
        {
          id: "T2",
          box: frac(0.428, 0.128, 0.221, 0.76),
          flood: BOARD_DARK,
          show: { scene: "poster" },
        },
        {
          id: "T3",
          box: frac(0.661, 0.128, 0.299, 0.37),
          flood: BOARD_DARK,
          glow: at(GLOW.tile, 0),
          show: { glass: { id: "glass-front", box: frac(0.709, 0.143, 0.203, 0.325) } },
        },
        {
          id: "T4",
          box: frac(0.04, 0.518, 0.143, 0.37),
          flood: VIOLET,
          glow: at(GLOW.violet, 0),
          show: { app: true },
        },
        {
          id: "T5",
          box: T5_BOX,
          flood: BOARD_DARK,
          show: { phones: { height: 0.94 } },
        },
        {
          id: "T6",
          box: frac(0.661, 0.518, 0.143, 0.37),
          flood: BOARD_DARK,
          show: { scene: "badge" },
        },
        { id: "T7", box: frac(0.817, 0.518, 0.143, 0.37), flood: INK, show: { piece: "sign" } },
      ],
    },
  },
  {
    n: 37,
    part: "use",
    title: "book.title.keyVisual",
    section: "wall.part.use",
    layout: "keyvisual",
    ground: BOARD_DARK,
    glow: GLOW.open,
    glass: [
      { id: "glass-hero", box: frac(0.1, -0.352, 1.36, 1.36), opacity: 0.5, blur: true },
      { id: "glass-close", box: frac(0.37, -0.048, 0.68, 1.088), fade: true },
    ],
    furniture: FURN_DARK,
    content: {
      kind: "keyvisual",
      eyebrow: art(c("book.keyVisual.eyebrow"), { style: "code-md" }, TEXT_ON_DARK_2),
      heading: art(c("book.keyVisual.heading"), { k: 1.23 }, TEXT_ON_DARK, { leading: 1.05 }),
      lead: art(c("book.keyVisual.lead"), { style: "body-md" }, TEXT_ON_DARK),
      notes: [
        noteOf(
          c("book.keyVisual.notLogo"),
          c("book.keyVisual.notLogoText"),
          TEXT_ON_DARK,
          TEXT_ON_DARK_2,
          true,
        ),
        noteOf(
          c("book.keyVisual.geometry"),
          c("book.keyVisual.geometryText"),
          TEXT_ON_DARK,
          TEXT_ON_DARK_2,
          true,
        ),
      ],
    },
  },
  {
    n: 38,
    part: "use",
    title: "book.title.glass",
    section: "wall.part.use",
    layout: "glass",
    ground: INK,
    glow: GLOW.ink,
    furniture: FURN_DARK,
    content: {
      kind: "glass",
      eyebrow: art(c("book.glass.eyebrow"), { style: "code-md" }, TEXT_ON_DARK_2),
      title: art(c("book.title.glass"), { style: "display-md" }, TEXT_ON_DARK),
      // The blur and the opacity are read from the glass tokens in the dark set, never typed (W11).
      rows: [
        spec(c("book.glass.blur"), d(glassValue("blur")), TEXT_ON_DARK_2, TEXT_ON_DARK),
        spec(c("book.glass.opacity"), d(glassValue("opacity")), TEXT_ON_DARK_2, TEXT_ON_DARK),
        spec(c("book.glass.edge"), c("book.glass.edgeValue"), TEXT_ON_DARK_2, TEXT_ON_DARK),
        {
          ...spec(
            c("book.glass.usedOn"),
            c("book.glass.usedOnValue"),
            TEXT_ON_DARK_2,
            TEXT_ON_DARK,
          ),
          h: 0.074,
        },
        spec(c("book.glass.fallback"), c("book.glass.fallbackValue"), TEXT_ON_DARK_2, TEXT_ON_DARK),
      ],
      note: art(c("book.glass.note"), { style: "body-sm" }, TEXT_ON_DARK_2),
      frame: F38_BOX,
      caption: art(c("book.glass.caption"), { style: "body-xs" }, TEXT_ON_DARK_2),
    },
  },
  {
    n: 39,
    part: "use",
    title: "book.title.moments",
    section: "wall.part.use",
    layout: "moments",
    ground: INK,
    glow: GLOW.ink,
    furniture: FURN_DARK,
    content: {
      kind: "moments",
      tiles: [
        {
          id: "A",
          box: frac(0.04, 0.128, 0.532, 0.351),
          flood: BOARD_DARK,
          frame: F39_A_BOX,
          cards: [
            { box: frac(0.122, 0.387, 0.368, 0.018), flood: CONTROL_HOVER_LIGHT },
            { box: frac(0.142, 0.405, 0.328, 0.018), flood: RULE_CONTROL },
          ],
        },
        {
          id: "B",
          box: frac(0.584, 0.128, 0.376, 0.351),
          flood: VIOLET,
          glow: at(GLOW.violet, 0),
          frame: F39_B_BOX,
        },
        {
          id: "C",
          box: frac(0.04, 0.498, 0.299, 0.351),
          flood: VIOLET_ON_INK,
          glow: at(GLOW.lilac, 0),
        },
        {
          id: "D",
          box: frac(0.351, 0.498, 0.609, 0.351),
          flood: BOARD_DARK,
          glow: at(GLOW.tile, 0),
          frame: F39_D_BOX,
          rows: ["board.add-node", "board.search", "board.zoom-to-fit"],
        },
      ],
      caption: art(c("book.moments.caption"), { style: "body-xs" }, TEXT_ON_DARK_2),
    },
  },
  {
    n: 40,
    part: "use",
    title: "book.title.board",
    section: "wall.part.use",
    layout: "screen",
    ground: INK,
    glow: GLOW.ink,
    furniture: FURN_DARK,
    content: {
      kind: "screen",
      frame: F40_TILE,
      piece: "window",
      at: [0.04, 0.835],
      title: art(c("use.window"), { style: "label-sm" }, TEXT_ON_DARK),
      sub: art(c("use.windowSub"), { style: "body-xs" }, TEXT_ON_DARK_2),
    },
  },
  {
    n: 41,
    part: "use",
    title: "book.title.phone",
    section: "wall.part.use",
    layout: "phones",
    ground: VIOLET,
    glow: GLOW.violet,
    furniture: {
      header: { start: TEXT_ON_DARK, end: TEXT_ON_DARK, mark: markOf("dark", "one-colour") },
      footer: { start: TEXT_ON_DARK, end: TEXT_ON_DARK },
    },
    content: {
      kind: "phones",
      blocks: [
        {
          box: frac(0.04, 0.704, 0.175, 0.17),
          title: art(c("book.phone.boardTitle"), { style: "heading-md" }, TEXT_ON_DARK),
          text: art(c("book.phone.boardText"), { style: "body-xs" }, TEXT_ON_DARK),
        },
        {
          box: frac(0.79, 0.704, 0.17, 0.17),
          title: art(c("book.phone.iconTitle"), { style: "heading-md" }, TEXT_ON_DARK),
          text: art(c("book.phone.iconText"), { style: "body-xs" }, TEXT_ON_DARK),
        },
      ],
      note: art(c("book.phone.note"), { style: "body-xs" }, TEXT_ON_DARK),
    },
  },
  {
    n: 42,
    part: "use",
    title: "book.title.landing",
    section: "wall.part.use",
    layout: "screen",
    ground: INK,
    glow: GLOW.ink,
    furniture: FURN_DARK,
    content: {
      kind: "screen",
      frame: F42_BOX,
      edge: RULE_ON_INK,
      at: [0.04, 0.835],
      title: art(c("book.title.landing"), { style: "label-sm" }, TEXT_ON_DARK),
      sub: art(c("book.landing.caption"), { style: "body-xs" }, TEXT_ON_DARK_2),
    },
  },
  {
    n: 43,
    part: "use",
    title: "book.title.poster",
    section: "wall.part.use",
    layout: "scene",
    ground: BOARD_DARK,
    furniture: FURN_DARK,
    content: {
      kind: "scene",
      art: "poster",
      block: frac(0.04, 0.704, 0.19, 0.17),
      title: art(c("book.title.poster"), { style: "heading-md" }, TEXT_ON_DARK),
      label: art(c("book.poster.label"), { style: "body-xs" }, TEXT_ON_DARK),
    },
  },
  {
    n: 44,
    part: "use",
    title: "book.title.panel",
    section: "wall.part.use",
    layout: "scene",
    ground: BOARD_DARK,
    furniture: FURN_DARK,
    content: {
      kind: "scene",
      art: "panel",
      block: frac(0.04, 0.704, 0.3, 0.17),
      title: art(c("book.title.panel"), { style: "heading-md" }, TEXT_ON_DARK),
      label: art(c("book.panel.label"), { style: "body-xs" }, TEXT_ON_DARK),
    },
  },
  {
    n: 45,
    part: "use",
    title: "book.title.photoShare",
    section: "wall.part.use",
    layout: "pair",
    ground: PAPER,
    furniture: FURN_PAPER,
    content: {
      kind: "pair",
      photo: frac(0.04, 0.128, 0.187, 0.624),
      photoTitle: art(c("use.hero"), { style: "label-sm" }, TEXT_ON_LIGHT),
      photoSub: art(c("book.photo.heroSub"), { style: "body-xs" }, TEXT_ON_LIGHT_2),
      card: { x: 0.421, y: 0.263, scale: 1.787 },
      cardTitle: art(c("use.share"), { style: "label-sm" }, TEXT_ON_LIGHT),
      cardSub: art(c("use.shareSub"), { style: "body-xs" }, TEXT_ON_LIGHT_2),
    },
  },
  {
    n: 46,
    part: "use",
    title: "book.title.print",
    section: "wall.part.use",
    layout: "print",
    ground: INK,
    furniture: {
      header: { start: TEXT_ON_DARK, end: TEXT_ON_DARK_2, mark: markOf("dark", "one-colour") },
      footer: { start: TEXT_ON_DARK, end: TEXT_ON_DARK_2 },
    },
    content: {
      kind: "print",
      halves: (
        [
          ["card", "use.card"],
          ["sign", "use.sign"],
        ] as const
      ).map(([piece, title]) => ({
        piece,
        title: art(c(title), { style: "heading-md" }, TEXT_ON_DARK),
        sub: art(c("book.print.sceneSub"), { style: "body-xs" }, TEXT_ON_DARK),
      })),
    },
  },
  {
    n: 47,
    part: "use",
    title: "book.title.stationery",
    section: "wall.part.use",
    layout: "stationery",
    ground: BOARD_DARK,
    glow: GLOW.stationery,
    furniture: FURN_DARK,
    content: {
      kind: "stationery",
      pieces: [
        {
          id: "envelope",
          box: frac(0.07, 0.176, 0.36, 0.288),
          flood: VIOLET,
          glow: at(GLOW.violet, 0),
        },
        { id: "letterhead", box: frac(0.3, 0.272, 0.24, 0.528), flood: PAPER },
        {
          id: "front",
          box: frac(0.6, 0.192, 0.19, 0.182),
          flood: INK,
          glow: at(GLOW.frontCard, 0),
          glass: { id: "glass-front", box: frac(0.68, 0.152, 0.141, 0.225) },
        },
        {
          id: "notebook",
          box: frac(0.6, 0.448, 0.17, 0.368),
          flood: INK,
          glow: at(GLOW.notebook, 0),
          glass: { id: "glass-side", box: frac(0.61, 0.499, 0.15, 0.239) },
        },
        { id: "back", box: frac(0.71, 0.32, 0.19, 0.182), flood: PAPER },
      ],
      caption: art(c("book.stationery.caption"), { style: "body-xs" }, TEXT_ON_DARK_2),
    },
  },
  {
    n: 48,
    part: "use",
    title: "book.title.badge",
    section: "wall.part.use",
    layout: "scene",
    ground: BOARD_DARK,
    furniture: FURN_DARK,
    content: {
      kind: "scene",
      art: "badge",
      block: frac(0.04, 0.416, 0.2, 0.17),
      title: art(c("book.title.badge"), { style: "heading-md" }, TEXT_ON_DARK),
      label: art(c("book.badge.label"), { style: "body-xs" }, TEXT_ON_DARK),
    },
  },
  {
    n: 49,
    part: "use",
    title: "book.title.icons",
    section: "wall.part.use",
    layout: "icons",
    ground: INK,
    glow: GLOW.ink,
    furniture: FURN_DARK,
    content: {
      kind: "icons",
      title: art(c("book.title.icons"), { style: "display-md" }, TEXT_ON_DARK),
      glyphs: ICON_GLYPHS,
      // The set and the grid are the page's data; the stroke is `icons.tsx`'s, and a play reads each glyph's own.
      table: [
        spec(c("book.icons.set"), d("Lucide"), TEXT_ON_DARK_2, TEXT_ON_DARK),
        spec(c("book.icons.stroke"), d(ICON_STROKE), TEXT_ON_DARK_2, TEXT_ON_DARK),
        spec(c("book.icons.grid"), d("24"), TEXT_ON_DARK_2, TEXT_ON_DARK),
        spec(c("book.icons.colour"), c("book.icons.colourValue"), TEXT_ON_DARK_2, TEXT_ON_DARK),
      ],
      note: art(c("book.icons.note"), { style: "body-sm" }, TEXT_ON_DARK_2),
    },
  },
  {
    n: 50,
    part: "use",
    title: "book.title.motion",
    section: "wall.part.use",
    layout: "motion",
    ground: INK,
    glow: GLOW.ink,
    furniture: FURN_DARK,
    content: {
      kind: "motion",
      title: art(c("book.title.motion"), { style: "display-md" }, TEXT_ON_DARK),
      lead: art(c("book.motion.lead"), { style: "body-md" }, TEXT_ON_DARK_2),
      items: [
        ...(
          [
            ["duration.120", "book.motion.small"],
            ["duration.200", "book.motion.panels"],
            ["duration.320", "book.motion.large"],
          ] as const
        ).map(([duration, text]) =>
          noteOf(
            c("book.motion.ms", { ms: durationMs(duration) }),
            c(text),
            TEXT_ON_DARK,
            TEXT_ON_DARK_2,
          ),
        ),
        noteOf(c("book.motion.ease"), c("book.motion.easeText"), TEXT_ON_DARK, TEXT_ON_DARK_2),
        noteOf(
          c("book.motion.reduced"),
          c("book.motion.reducedText"),
          TEXT_ON_DARK,
          TEXT_ON_DARK_2,
        ),
      ],
      arcs: [
        {
          radius: 88,
          duration: "duration.120",
          ink: TEXT_ON_DARK,
          dot: TEXT_ON_LIGHT,
          label: TEXT_ON_LIGHT,
        },
        {
          radius: 146,
          duration: "duration.200",
          ink: VIOLET_ON_INK,
          dot: TEXT_ON_LIGHT,
          label: TEXT_ON_LIGHT,
        },
        { radius: 204, duration: "duration.320", ink: VIOLET, dot: ON_ACTION, label: ON_ACTION },
      ],
    },
  },
  {
    n: 51,
    part: "use",
    title: "wall.open",
    section: "wall.part.use",
    layout: "checks",
    ground: PAPER,
    furniture: FURN_PAPER,
    content: {
      kind: "checks",
      title: art(c("wall.open"), { k: 0.85 }, TEXT_ON_LIGHT),
      lead: [
        art(c("wall.openLead"), { style: "body-sm" }, TEXT_ON_LIGHT_2),
        art(c("book.open.loop"), { style: "body-sm" }, TEXT_ON_LIGHT_2),
      ],
      checks: (
        [
          ["01", "wall.openSimilarity"],
          ["02", "wall.openLineup"],
          ["03", "wall.openPrint"],
          ["04", "wall.openName"],
        ] as const
      ).map(([n, name]) => ({
        numeral: art(d(n), { k: 0.73 }, VIOLET, { leading: "numeral" }),
        name: art(c(name), { style: "heading-sm" }, TEXT_ON_LIGHT),
      })),
      // Only what a record backs (design 15.8, ORV-332 comment 11010): the contrast script and the favicon run.
      tested: {
        label: art(c("book.open.tested"), { style: "code-md" }, TEXT_ON_LIGHT_2),
        items: [
          art(c("book.open.contrast"), { style: "body-xs" }, TEXT_ON_LIGHT),
          art(c("book.open.favicon"), { style: "body-xs" }, TEXT_ON_LIGHT),
        ],
      },
    },
  },
];

// ---- what the records say about the book (ORV-323 `book-structure-1`): nothing below is a typed number

/** The pages of a part, in order. */
export const pagesOfPart = (part: BookPart): readonly BookPageRecord[] =>
  BOOK.filter((p) => p.part === part);
/** The first page of a part, and how many pages it has. */
export const firstPageOf = (part: BookPart): number => at(pagesOfPart(part), 0).n;
export const countOfPart = (part: BookPart): number => pagesOfPart(part).length;
/** The `open` of a book node: the part's first page and its count; the cover node opens the whole book. */
const openOfPart = (part: BookPart): NonNullable<NodeRecord["open"]> => ({
  sequence: "book",
  page: firstPageOf(part),
  count: countOfPart(part),
});
const openOfBook = (): NonNullable<NodeRecord["open"]> => ({
  sequence: "book",
  page: 1,
  count: BOOK.length,
});
/** A page number as the furniture and the contents print it: two digits. */
export const pageLabel = (n: number): string => String(n).padStart(2, "0");
/** The contents' names of a part: its pages after its opener, in order. */
export const namesOfPart = (part: BookPart): readonly BookPageRecord[] =>
  pagesOfPart(part).slice(1);
/** The line a page's preview caption carries under its title. */
export const secondOf = (page: BookPageRecord): CopyKey => page.second ?? "preview.bookSub";

/**
 * Every copy key a page's content names, in reading order and once per use (a key two halves share counts
 * twice): the `copy` of every text, and the `label` and `chip` strings. The label tests find a label of
 * `book-labels-1` by it, and the plays count a label's lines on the rendered page by it.
 */
export function copyKeysOf(page: BookPageRecord): string[] {
  const keys: string[] = [];
  const visit = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(visit);
    else if (typeof value === "object" && value !== null) {
      const copy = (value as { copy?: unknown }).copy;
      if (typeof copy === "string") keys.push(copy);
      for (const [k, v] of Object.entries(value)) {
        if (typeof v === "string" && (k === "label" || k === "chip")) keys.push(v);
        else visit(v);
      }
    }
  };
  visit(page.content);
  return keys;
}

/** The labels of the closed list on pages 36 to 51 (design 15.5, `book-labels-1`): page, key, English, Thai. */
export const LABELS_S3: readonly (readonly [page: number, key: string, en: string, th: string])[] =
  [
    [37, "book.keyVisual.eyebrow", "Key visual, a proposal", "ภาพหลัก ยังเป็นข้อเสนอ"],
    [37, "book.keyVisual.geometry", "Real geometry", "เรขาคณิตจริง"],
    [
      37,
      "book.keyVisual.geometryText",
      "Rendered from the mark's own measures. No image model drew it.",
      "เรนเดอร์จากสัดส่วนจริงของเครื่องหมาย\nไม่ได้ใช้โมเดลสร้างภาพ",
    ],
    [
      38,
      "book.glass.caption",
      "Real screen: the command menu over the board, dark mode.",
      "หน้าจอจริง: เมนูคำสั่งบนกระดาน โหมดมืด",
    ],
    [
      39,
      "book.moments.caption",
      "Drawn from the product's own parts, with sample content.",
      "วาดจากชิ้นส่วนจริงของผลิตภัณฑ์ ใช้เนื้อหาตัวอย่าง",
    ],
    [
      40,
      "use.windowSub",
      "Mockup: the real board screen with ORIVILO's own example board.",
      "ม็อกอัป: หน้ากระดานจริง กับกระดานตัวอย่างของ ORIVILO เอง",
    ],
    [
      41,
      "book.phone.boardText",
      "The node board drawn at 390, with sample data.",
      "กระดาน node ที่วาดกว้าง 390\nใช้ข้อมูลตัวอย่าง",
    ],
    [
      41,
      "book.phone.iconText",
      "A drawn home screen with the real mark.",
      "หน้าจอโฮมที่วาดขึ้น\nพร้อมเครื่องหมายจริง",
    ],
    [
      41,
      "book.phone.note",
      "AI photograph of two blank phones. The screens and the mark are real and laid on.",
      "ภาพถ่ายจาก AI ของโทรศัพท์เปล่าสองเครื่อง หน้าจอและเครื่องหมายเป็นของจริงที่วางทับ",
    ],
    [
      42,
      "book.landing.caption",
      "Real screen, English and Thai. The lime button is the one intent action.",
      "หน้าจอจริง ภาษาอังกฤษและไทย ปุ่มสีเขียวมะนาวคือปุ่ม intent ปุ่มเดียว",
    ],
    [
      43,
      "book.poster.label",
      "AI photograph of a blank poster case. The poster is real artwork, laid on.",
      "ภาพถ่ายจาก AI ของกรอบโปสเตอร์เปล่า\nโปสเตอร์เป็นงานออกแบบจริงที่วางทับ",
    ],
    [
      44,
      "book.panel.label",
      "AI photograph of a blank panel. The artwork is real, laid on.",
      "ภาพถ่ายจาก AI ของป้ายเปล่า งานออกแบบเป็นของจริงที่วางทับ",
    ],
    [
      45,
      "book.photo.heroSub",
      "AI image. The mark on the sweatshirt was generated from the real mark and checked.",
      "ภาพจาก AI เครื่องหมายบนเสื้อ\nสร้างจากเครื่องหมายจริงและตรวจแล้ว",
    ],
    [45, "use.shareSub", "Drawn from the logo geometry.", "วาดจากโครงสร้างของโลโก้"],
    [
      46,
      "book.print.sceneSub",
      "Mockup: AI scene, the logo laid on.",
      "ม็อกอัป: ฉากว่างจาก AI โลโก้วางทับ",
    ],
    [
      47,
      "book.stationery.caption",
      "Stationery. Drawn layouts, not photographs. Nothing here is printed yet.",
      "เครื่องเขียน เลย์เอาต์ที่วาดขึ้น ไม่ใช่ภาพถ่าย ยังไม่มีชิ้นใดพิมพ์จริง",
    ],
    [
      48,
      "book.badge.label",
      "AI photograph of a blank badge. The artwork is real, laid on. No name is shown because no person is named here.",
      "ภาพถ่ายจาก AI ของบัตรเปล่า\nงานออกแบบเป็นของจริงที่วางทับ\nไม่แสดงชื่อ เพราะที่นี่ไม่ได้ระบุชื่อใคร",
    ],
    [
      51,
      "wall.openLead",
      "This logo is a direction until it passes these four checks.",
      "โลโก้นี้ยังเป็นทิศทาง จนกว่าจะผ่านสี่ข้อนี้",
    ],
    [
      51,
      "book.open.loop",
      "An open loop is a check that has not run.",
      "วงที่ยังไม่ปิดคือข้อที่ยังไม่ได้ทดสอบ",
    ],
  ];

/**
 * Every glass render a page draws, in reading order: its own placements, the render on a tile of page 36, the
 * render in the art of a scene tile or a scene page, and the renders on page 47's pieces (design 15.1).
 */
export function glassOf(page: BookPageRecord): GlassId[] {
  const ids = (page.glass ?? []).map((g) => g.id);
  const content = page.content;
  if (content?.kind === "glance") {
    for (const tile of content.tiles) {
      if ("glass" in tile.show) ids.push(tile.show.glass.id);
      if ("scene" in tile.show) ids.push(ART_GLASS);
    }
  }
  if (content?.kind === "scene") ids.push(ART_GLASS);
  if (content?.kind === "stationery") {
    for (const piece of content.pieces) if (piece.glass) ids.push(piece.glass.id);
  }
  return ids;
}

/** The words and numbers the page walks, in reading order: every `ArtText` of the page's lines and content. */
export function bookLines(page: BookPageRecord): ArtText[] {
  const out: ArtText[] = [];
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (typeof value !== "object" || value === null) return;
    if ("text" in value && "size" in value && "ink" in value) {
      out.push(value as ArtText);
      return;
    }
    for (const item of Object.values(value)) visit(item);
  };
  visit(page.content);
  return out;
}

// ---- page 06: the hue ring by colour family (ORV-323 design 5, `book-market-1`)

/** The HSL hue of a `#rrggbb` colour in whole degrees (W8: the violet of the palette reads 272). */
export function hueOfHex(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  if (delta === 0) return 0;
  const h =
    max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return Math.round((h * 60 + 360) % 360);
}
/** A `#rrggbb` colour from an HSL hue in degrees, a saturation and a lightness of 0 to 1: chart data, computed. */
export function hexOfHsl(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
}

export type FamilyId = "red" | "orange" | "yellow" | "lime" | "green" | "teal" | "blue" | "magenta";
/** A product dot of the ring: on its family's place, never on a measured icon colour. */
export type RingDot =
  | { id: string; name: string; kind: "family"; family: FamilyId; angle: number }
  | { id: string; name: string; kind: "violet"; angle: number; link?: string } // inside the violet band
  | { id: string; name: string; kind: "ink"; at: Pt };
/**
 * Angles are hue degrees clockwise from the top, on the circle at `centre` with `radius`; every length
 * is in the ring's viewBox units. The family dots' colours are the family's hue at one saturation and
 * lightness (`hexOfHsl`), chart data and not a token; the violet and the ink dots are tokens.
 */
export const HUE_RING = {
  view: { x: -88, y: 22, w: 560, h: 478 },
  centre: [260, 260] as const,
  radius: 186,
  /**
   * Each family's tick angle and its name's place (design 13.6, F8, version 1.3): a name on a side of
   * the ring sits at `nameR` 160, 20 units inside its tick's inner end, and grows toward the centre
   * (`end` on the right, `start` on the left). Lime sits at 168, its end 12 units inside the tick, so
   * "หมึก ใช้กันแน่น" keeps its room when a renderer sets the labels wider; red at the top stays at 152,
   * centred, and teal at the bottom sits at 148, growing away from Canva's link.
   */
  families: [
    { id: "red", angle: 0, nameR: 152, nameAnchor: "middle" },
    { id: "orange", angle: 28, nameR: 160, nameAnchor: "end" },
    { id: "yellow", angle: 55, nameR: 160, nameAnchor: "end" },
    { id: "lime", angle: 80, nameR: 168, nameAnchor: "end" },
    { id: "green", angle: 122, nameR: 160, nameAnchor: "end" },
    { id: "teal", angle: 168, nameR: 148, nameAnchor: "start" },
    { id: "blue", angle: 222, nameR: 160, nameAnchor: "start" },
    { id: "magenta", angle: 318, nameR: 160, nameAnchor: "start" },
  ] satisfies readonly {
    id: FamilyId;
    angle: number;
    nameR: number;
    nameAnchor: "start" | "middle" | "end";
  }[],
  band: { from: 240, to: 290, width: 46 },
  dot: { family: 12, ink: 14, orivilo: 15 },
  /** The saturation and lightness the family dots are drawn at. */
  chart: { s: 0.82, l: 0.52 },
  dots: [
    { id: "canva", name: "Canva", kind: "family", family: "teal", angle: 168 },
    { id: "canva-violet", name: "Canva", kind: "violet", angle: 280, link: "canva" },
    { id: "looka", name: "Looka", kind: "violet", angle: 250 },
    { id: "lovable", name: "Lovable", kind: "family", family: "orange", angle: 28 },
    { id: "relume", name: "Relume", kind: "family", family: "magenta", angle: 318 },
    { id: "figma", name: "Figma", kind: "ink", at: [264, 260] },
    { id: "framer", name: "Framer", kind: "ink", at: [324, 260] },
    { id: "v0", name: "v0", kind: "ink", at: [384, 260] },
  ] satisfies readonly RingDot[],
  /** ORIVILO's own dot: at the hue computed from the violet of `PALETTE`, outside the ring. */
  orivilo: { name: "ORIVILO", outside: 212 },
};
/** ORIVILO's hue on the ring: computed from the palette's violet, never typed (W8). */
export const brandHue = (): number => hueOfHex(at(PALETTE, 0).hex);

/** The five bars of page 11: the axes and values of the `b-pers` node, the highest one the peak (row 10). */
export function personalityBars(): readonly { id: AxisId; value: number; peak: boolean }[] {
  const body = NODES.find((n) => n.id === "b-pers")?.body;
  if (body?.kind !== "rows") throw new RangeError("orivilo-canvas: b-pers holds no rows");
  const rows = body.rows.flatMap((row) =>
    "axis" in row.name && row.number !== undefined
      ? [{ id: row.name.axis, value: row.number }]
      : [],
  );
  const top = Math.max(...rows.map((r) => r.value));
  return rows.map((r) => ({ ...r, peak: r.value === top }));
}

// ---- the eight preview sequences (the book has as many pages as BOOK has records)

function piecePage(id: PieceId): PreviewPageRecord {
  const piece = PIECES.find((p) => p.id === id);
  if (!piece) throw new RangeError(`orivilo-canvas: no piece ${id}`);
  return { show: { piece: id }, caption: piece.caption, second: piece.second };
}

export const SEQUENCES: readonly SequenceRecord[] = [
  {
    id: "direction",
    title: "node.directionBoard",
    description: "image.label",
    pages: [
      {
        show: { board: "direction" },
        caption: "preview.directionWhole",
        second: BOARDS.direction.note,
      },
      ...BOARDS.direction.pieces.map(piecePage),
    ],
  },
  {
    id: "logo",
    title: "preview.logo",
    pages: [
      { show: { logo: "mark" }, caption: "preview.mark" },
      { show: { logo: "horizontal" }, caption: "preview.horizontal" },
      { show: { logo: "onInk" }, caption: "preview.onInk" },
    ],
  },
  {
    id: "type",
    title: "node.type",
    pages: [
      { show: { type: "latin" }, caption: "preview.latin" },
      { show: { type: "thai" }, caption: "preview.thai", second: "preview.thaiNote" },
    ],
  },
  {
    id: "palette",
    title: "preview.palette",
    pages: [
      { show: { palette: "all" }, caption: "preview.palette" },
      { show: { palette: "violet" }, caption: "role.violet" },
      { show: { palette: "violetDark" }, caption: "role.violetDark" },
      { show: { palette: "ink" }, caption: "role.ink" },
      { show: { palette: "canvas" }, caption: "role.canvas" },
      { show: { palette: "lime" }, caption: "role.lime" },
    ],
  },
  {
    id: "inUse",
    title: "node.inUseBoard",
    pages: [
      { show: { board: "inUse" }, caption: "preview.inUseWhole", second: BOARDS.inUse.note },
      ...BOARDS.inUse.pieces.map(piecePage),
    ],
  },
  {
    id: "book",
    title: "preview.book",
    pages: BOOK.map((page) => ({
      show: { book: page.n },
      caption: page.title,
      second: secondOf(page),
    })),
  },
  {
    id: "system",
    title: "preview.designSystem",
    pages: [
      { show: { sheet: "base" }, caption: "node.base" },
      { show: { sheet: "composed" }, caption: "node.composed" },
    ],
  },
  {
    id: "pages",
    title: "preview.pages",
    pages: [
      { show: { live: "landing" }, caption: "node.landing", second: "product.landingNote" },
      { show: { live: "app" }, caption: "node.app", second: "product.appNote" },
      { show: { live: "guide" }, caption: "node.guide", second: "product.guideNote" },
    ],
  },
];

// ---- the design system sheets and the live frames of the product stage

/** One column of the base sheet: its title, its output port and the catalog entries it shows. */
export interface BaseColumn {
  id: "actions" | "inputs" | "display";
  title: CopyKey;
  port: CopyKey;
  /** Catalog names, in the order the column shows them (base-sheet-1); code names, never copy. */
  entries: readonly string[];
}

/** One node of the composed sheet: a block of the registry with the answers it was given. */
export interface StudioNode {
  id: string;
  block: string;
  x: number;
  y: number;
  /** The answers by input id: a catalog line or literal data. */
  answers?: Readonly<Record<string, Text>>;
  selected?: true;
}
/** An edge of the composed sheet, from a node's output to the input `input` of another. */
export interface StudioEdge {
  from: string;
  to: string;
  input: string;
  /** `false` hides the label pill: the node toolbar would cover it (C3). */
  label?: false;
}

export const SHEETS: {
  base: readonly BaseColumn[];
  composed: { nodes: readonly StudioNode[]; edges: readonly StudioEdge[] };
} = {
  base: [
    {
      id: "actions",
      title: "sheet.actions",
      port: "port.actions",
      entries: ["Button", "ToggleGroup", "Tabs", "Breadcrumb", "Kbd", "Avatar", "FeaturedIcon"],
    },
    {
      id: "inputs",
      title: "sheet.inputs",
      port: "port.inputs",
      entries: ["Field", "Input", "Select", "Checkbox", "Switch", "Slider", "Textarea"],
    },
    {
      id: "display",
      title: "sheet.status",
      port: "port.display",
      entries: ["Badge", "Tag", "RadioGroup", "Progress", "Alert", "Spinner", "Skeleton"],
    },
  ],
  composed: {
    nodes: [
      {
        id: "brief",
        block: "brief",
        x: 0,
        y: 0,
        answers: {
          product: { copy: "sheet.answer.product" },
          goal: { copy: "sheet.answer.goal" },
        },
      },
      {
        id: "personality",
        block: "brand-personality",
        x: 0,
        y: 400,
        answers: { traits: { copy: "sheet.answer.traits" } },
      },
      { id: "audience", block: "audience", x: 420, y: 0 },
      {
        id: "mood",
        block: "mood-theme",
        x: 420,
        y: 460,
        answers: { feeling: { copy: "sheet.answer.feeling" } },
        selected: true,
      },
      {
        id: "font",
        block: "font",
        x: 840,
        y: 240,
        answers: { languages: { data: "th-en" } },
      },
    ],
    edges: [
      { from: "brief", to: "audience", input: "brief" },
      { from: "personality", to: "mood", input: "personality" },
      { from: "audience", to: "mood", input: "audience", label: false },
      { from: "mood", to: "font", input: "mood" },
    ],
  },
};

/** The composed sheet's board, in the language of `m`: five block nodes and four input edges. */
export function studioGraph(locale: Locale, m: Messages): Graph {
  const { nodes, edges } = SHEETS.composed;
  return {
    nodes: nodes.map((n): BoardNode => {
      const block = blockById(n.block);
      if (!block) throw new RangeError(`orivilo-canvas: no block ${n.block}`);
      const node = nodeForBlock(block, n.id, { x: n.x, y: n.y }, locale);
      const answers = Object.fromEntries(
        Object.entries(n.answers ?? {}).map(([input, text]) => [input, textOf(m, text)]),
      );
      return { ...node, selected: n.selected === true, data: { ...node.data, answers } };
    }),
    edges: edges.map((e): BoardEdge => ({
      id: `${e.from}-${e.to}`,
      type: "orivilo",
      source: e.from,
      target: e.to,
      sourceHandle: OUTPUT_PORT,
      targetHandle: e.input,
      data: { meaning: "input", ...(e.label === false ? { label: false as const } : {}) },
    })),
  };
}

export const FRAMES: readonly FrameRecord[] = [
  {
    id: "landing",
    story: "examples-marketing-orivilo-landing--default",
    width: 1280,
    height: 290,
    start: 0,
  },
  {
    id: "app",
    story: "examples-application-business-board--board-english",
    width: 1280,
    height: 290,
    start: 0,
  },
  {
    // The guidebook starts at its foundation heading, the CI work itself, at the same place in
    // both languages (a pixel start would cut Thai and English at different lines).
    id: "guide",
    story: "examples-application-brand-guidebook--guidebook-done",
    width: 800,
    height: 290,
    start: 0,
    startAt: '[data-section="foundation"]',
    fade: true,
  },
];

// ---- chapters, nodes and edges

export const CHAPTERS: readonly ChapterRecord[] = [
  { id: "overview", number: null, title: "chapter.overview", anchor: null, nodes: [] },
  {
    id: "brief",
    number: "00",
    title: "chapter.brief",
    anchor: "b-ess",
    nodes: ["b-ess", "b-aud", "b-pers", "b-feel", "b-cat", "b-avoid", "b-pos", "b-name"],
  },
  {
    id: "direction",
    number: "01",
    title: "chapter.direction",
    anchor: "d-board",
    nodes: ["d-attr", "d-board"],
  },
  {
    id: "logo",
    number: "02",
    title: "chapter.logo",
    anchor: "l-idea",
    nodes: ["l-idea", "l-build", "l-hist", "l-logo"],
  },
  {
    id: "colour",
    number: "03",
    title: "chapter.colour",
    anchor: "c-pal",
    nodes: ["c-why", "c-hist", "c-prop", "c-pal", "c-con", "c-demo"],
  },
  {
    id: "inUse",
    number: "04",
    title: "chapter.inUse",
    anchor: "u-board",
    nodes: ["t-type", "u-board"],
  },
  {
    id: "brandbook",
    number: "05",
    title: "chapter.brandbook",
    anchor: "bb-cover",
    nodes: ["bb-cover", "bb-logo", "bb-colour", "bb-use"],
  },
  {
    id: "system",
    number: "06",
    title: "chapter.system",
    anchor: "p-base",
    nodes: ["p-base", "p-pat"],
  },
  {
    // The 07 view frames all three levels, so the pages are seen with the parts that make them.
    id: "product",
    number: "07",
    title: "chapter.product",
    anchor: "p-landing",
    nodes: ["p-base", "p-pat", "p-landing", "p-app", "p-guide"],
  },
];

const BRIEF = "orivilo-brand-identity-v1.md";
const METHOD = "brand-ci-method.md";
const SPEC = "orivilo-brand-spec-v1.1.md";

/**
 * The four points of the colour demo on `brand-hero`, in reading order, x and y in percent of the
 * image. Each hex is the mean sRGB of the 11 x 11 pixel square centred on the point, read from
 * `.storybook/static/orv-274/brand-hero.webp` by the script of ORV-313 design section 3 (demo-read-1).
 * No point sits on the mark: its dot is narrower than the square.
 */
export const DEMO_POINTS: readonly DemoPoint[] = [
  { n: 1, x: 14, y: 22, hex: "#8526CC", palette: "violet" }, // the wall
  { n: 2, x: 29, y: 38, hex: "#E6DBDA", palette: "canvas" }, // the card she holds
  { n: 3, x: 50, y: 55, hex: "#15131E", palette: "ink" }, // the sweatshirt
  { n: 4, x: 86, y: 92, hex: "#7922C1", palette: "violet" }, // the violet block
];

/** A brief card that gives one text output. */
function briefNode(
  id: string,
  title: CopyKey,
  y: number,
  out: { id: string; name: CopyKey },
  source: string,
  body: BodyRecord,
  x = 0,
): NodeRecord {
  return {
    id,
    chapter: "brief",
    kind: "knowledge",
    title,
    width: 280,
    x,
    y,
    pad: "text",
    inputs: [],
    outputs: [port(out.id, "text", c(out.name))],
    source,
    body,
  };
}

// Layout: the design's measured y values (docs/specs/ORV-274/design.md, "Layout numbers") with
// headroom added to the stack gaps the text height decides (ORV-278 review R1-7 and CI). A card's
// height is its text, and Linux chromium wraps a line the Mac does not (the palette card grew 22 px
// there), so each stack gap is 48 or more measured with the type scale 10 percent larger, where the
// design's was exactly 40. The product stack and the brandbook parts are fixed frames and take 8
// and 4. The d-board stays at y 572.
export const NODES: readonly NodeRecord[] = [
  // 00 Brief, stage 1
  briefNode("b-ess", "node.essence", 28, { id: "essence", name: "port.essence" }, `${BRIEF} §1`, {
    kind: "rows",
    look: "plain",
    head: {
      text: d("Make intent tangible"),
      style: "heading-md",
      sub: d("ทำให้ความตั้งใจมีรูปร่างและนำไปใช้งานได้"),
    },
    rows: [],
  }),
  briefNode(
    "b-aud",
    "node.audience",
    263,
    { id: "audience", name: "port.audience" },
    `${BRIEF} §2`,
    {
      kind: "rows",
      look: "pairs",
      rows: [
        { id: "founder", name: c("audience.founder"), value: c("audience.founderNeed") },
        { id: "designer", name: c("audience.designer"), value: c("audience.designerNeed") },
        { id: "product", name: c("audience.product"), value: c("audience.productNeed") },
      ],
    },
  ),
  briefNode(
    "b-pers",
    "node.personality",
    550,
    { id: "personality", name: "port.personality" },
    `${BRIEF} §3`,
    {
      kind: "rows",
      look: "bars",
      rows: [
        { id: "playful", name: { axis: "playful" }, number: 65 },
        { id: "expressive", name: { axis: "expressive" }, number: 70 },
        { id: "structured", name: { axis: "structured" }, number: 80 },
        { id: "warm", name: { axis: "warm" }, number: 70 },
        { id: "premium", name: { axis: "premium" }, number: 65 },
      ],
      note: "personality.note",
    },
  ),
  briefNode("b-feel", "node.feeling", 855, { id: "feeling", name: "port.feeling" }, `${BRIEF} §5`, {
    kind: "quote",
    quote: "การเริ่มงานใหม่ที่น่าตื่นเต้น แต่มีพื้นที่และโครงสร้างช่วยให้ตัดสินใจได้",
    lang: "th",
    gloss: "feeling.gloss",
  }),
  briefNode(
    "b-cat",
    "node.category",
    1158,
    { id: "category", name: "port.category" },
    `${METHOD} §5.1`,
    {
      kind: "quote",
      quote: "AI design and brand tools",
      lang: "en",
      gloss: "category.gloss",
      note: "category.crowd",
      badges: ["category.violet", "category.black", "category.cream"],
    },
  ),
  briefNode("b-avoid", "node.avoid", 1430, { id: "avoid", name: "port.avoid" }, `${BRIEF} §5, §9`, {
    kind: "rows",
    look: "chips",
    rows: [
      { id: "sparkles", name: c("avoid.sparkles") },
      { id: "robots", name: c("avoid.robots") },
      { id: "brains", name: c("avoid.brains") },
      { id: "infinity", name: c("avoid.infinity") },
      { id: "rainbow", name: c("avoid.rainbow") },
      { id: "pointing", name: c("avoid.pointing") },
    ],
  }),
  // 00 Brief, stage 2: they feed only the idea of the mark, so they sit above the attributes
  briefNode(
    "b-pos",
    "node.positioning",
    85,
    { id: "onliness", name: "port.onliness" },
    `${METHOD} §2`,
    {
      kind: "quote",
      quote:
        "The only brand platform that keeps every artifact traceable to the business reason behind it.",
      lang: "en",
      size: "md",
      gloss: "positioning.gloss",
    },
    392,
  ),
  briefNode(
    "b-name",
    "node.name",
    321,
    { id: "name", name: "port.name" },
    `${BRIEF} §1`,
    {
      kind: "rows",
      look: "named",
      head: { text: d("Orivilo"), style: "display-md", sub: d("ออริวิโล") },
      rows: [
        { id: "ori", name: c("name.origin"), key: "Ori" },
        { id: "vi", name: c("name.vision"), key: "Vi" },
        { id: "lo", name: c("name.loop"), key: "Lo" },
      ],
    },
    392,
  ),
  // 01 Direction board
  {
    id: "d-attr",
    chapter: "direction",
    kind: "direction",
    title: "node.attributes",
    width: 300,
    x: 392,
    y: 620,
    pad: "text",
    inputs: [
      port("essence", "text", c("port.essence")),
      port("audience", "text", c("port.audience")),
      port("personality", "text", c("port.personality")),
      port("feeling", "text", c("port.feeling")),
      port("category", "text", c("port.category")),
      port("avoid", "text", c("port.avoid")),
    ],
    outputs: [port("attributes", "text", c("port.attributes"))],
    source: `${METHOD} §3; ${BRIEF} §5, §9`,
    body: {
      kind: "rows",
      look: "attributes",
      rows: [
        { id: "composition", name: c("attr.composition"), value: c("attr.compositionValue") },
        { id: "material", name: c("attr.material"), value: c("attr.materialValue") },
        { id: "colourMood", name: c("attr.colourMood"), value: c("attr.colourMoodValue") },
        { id: "type", name: c("attr.type"), value: c("attr.typeValue") },
        { id: "shape", name: c("attr.shape"), value: c("attr.shapeValue") },
      ],
    },
  },
  {
    id: "d-board",
    chapter: "direction",
    kind: "artifact",
    title: "node.directionBoard",
    width: 560,
    x: 804,
    y: 572,
    pad: "media",
    open: { sequence: "direction", page: 1 },
    inputs: [port("attributes", "text", c("port.attributes"))],
    outputs: [port("direction", "image", c("port.direction"))],
    source: `${METHOD} §3`,
    body: { kind: "board", board: "direction" },
  },
  // 02 Logo, top tier
  {
    id: "l-idea",
    chapter: "logo",
    kind: "direction",
    title: "node.idea",
    width: 300,
    x: 1460,
    y: 104,
    pad: "text",
    inputs: [
      port("onliness", "text", c("port.onliness")),
      port("name", "text", c("port.name")),
      port("direction", "image", c("port.direction")),
    ],
    outputs: [port("idea", "text", c("port.idea"))],
    source: `${BRIEF} §9`,
    body: {
      kind: "quote",
      quote: "A loop that does not close, and the dot it stays connected to.",
      lang: "en",
      gloss: "idea.gloss",
    },
  },
  {
    id: "l-build",
    chapter: "logo",
    kind: "artifact",
    title: "node.construction",
    width: 300,
    x: 1460,
    y: 338,
    pad: "text",
    inputs: [],
    outputs: [port("construction", "image", c("port.construction"))],
    source: `${SPEC} §2`,
    body: { kind: "logo", part: "build" },
  },
  {
    id: "l-hist",
    chapter: "logo",
    kind: "artifact",
    title: "node.markHistory",
    width: 300,
    x: 1460,
    y: 524,
    pad: "text",
    inputs: [],
    outputs: [port("earlier", "image", c("port.earlier"))],
    source: `${SPEC} §9 to §13`,
    body: { kind: "logo", part: "history", note: "markHistory.limeNote" },
  },
  {
    id: "l-logo",
    chapter: "logo",
    kind: "artifact",
    title: "node.logo",
    width: 360,
    x: 1880,
    y: 104,
    pad: "media",
    open: { sequence: "logo", page: 1 },
    inputs: [
      port("idea", "text", c("port.idea")),
      port("construction", "image", c("port.construction")),
      port("earlier", "image", c("port.earlier")),
    ],
    outputs: [port("logo", "image", c("port.logo"))],
    source: `${SPEC} §2 to §4`,
    body: { kind: "logo", part: "mark" },
  },
  // 04 Brand in use: the type sits under the logo and feeds the board
  {
    id: "t-type",
    chapter: "inUse",
    kind: "knowledge",
    title: "node.type",
    width: 360,
    x: 1880,
    y: 506,
    pad: "text",
    open: { sequence: "type", page: 1 },
    inputs: [],
    outputs: [port("type", "type", c("port.type"))],
    source: "DESIGN.md §4",
    body: { kind: "type" },
  },
  {
    id: "u-board",
    chapter: "inUse",
    kind: "artifact",
    title: "node.inUseBoard",
    width: 560,
    x: 2328,
    y: 174,
    pad: "media",
    open: { sequence: "inUse", page: 1 },
    inputs: [
      port("logo", "image", c("port.logo")),
      port("palette", "palette", c("port.palette")),
      port("type", "type", c("port.type")),
    ],
    outputs: [port("inUse", "image", c("port.inUse"))],
    source: `${METHOD} §8; ${BRIEF} §8`,
    body: { kind: "board", board: "inUse" },
  },
  // 03 Colour, bottom tier
  {
    id: "c-why",
    chapter: "colour",
    kind: "knowledge",
    title: "node.why",
    width: 300,
    x: 1460,
    y: 785,
    pad: "text",
    inputs: [port("direction", "image", c("port.direction"))],
    outputs: [port("reasons", "text", c("port.reasons"))],
    source: `${METHOD} §3, §5.1; ${SPEC} §10`,
    body: {
      kind: "rows",
      look: "reasons",
      rows: [
        { id: "r1", name: c("why.r1"), key: "1" },
        { id: "r2", name: c("why.r2"), key: "2" },
        { id: "r3", name: c("why.r3"), key: "3" },
      ],
    },
  },
  {
    id: "c-hist",
    chapter: "colour",
    kind: "artifact",
    title: "node.paletteHistory",
    width: 300,
    x: 1460,
    y: 1046,
    pad: "text",
    inputs: [],
    outputs: [port("earlier", "palette", c("port.earlier"))],
    source: `${SPEC} §9, §10`,
    body: {
      kind: "rows",
      look: "versions",
      rows: [
        {
          id: "v1",
          key: "v1",
          name: c("paletteHistory.v1"),
          colours: ["#6D3DF5", "#D9F66F", "#FFB39E", "#20232B", "#F7F6F2"],
        },
        {
          id: "v11",
          key: "v1.1",
          name: c("paletteHistory.v11"),
          colours: ["#7A22C7", "#D9F66F", "#16151D", "#F4F4F0"],
        },
        {
          id: "v12",
          key: "v1.2",
          name: c("paletteHistory.v12"),
          colours: ["#7A22C7", "#16151D", "#F4F4F0", "#D9F66F"],
          badge: "inUse",
        },
      ],
    },
  },
  {
    id: "c-prop",
    chapter: "colour",
    kind: "knowledge",
    title: "node.proportion",
    width: 300,
    x: 1460,
    y: 1251,
    pad: "text",
    inputs: [],
    outputs: [port("proportion", "text", c("port.proportion"))],
    source: `${SPEC} §5`,
    body: {
      kind: "rows",
      look: "segments",
      rows: [
        { id: "canvas", name: c("palette.canvas"), number: 60, palette: "canvas" },
        { id: "ink", name: c("palette.ink"), number: 30, palette: "ink" },
        { id: "violet", name: c("palette.violet"), number: 8.5, palette: "violet" },
        { id: "lime", name: c("palette.lime"), number: 1.5, palette: "lime" },
      ],
      note: "proportion.note",
    },
  },
  {
    id: "c-pal",
    chapter: "colour",
    kind: "artifact",
    title: "node.palette",
    width: 360,
    x: 1880,
    y: 801,
    pad: "media",
    open: { sequence: "palette", page: 1 },
    inputs: [
      port("reasons", "text", c("port.reasons")),
      port("earlier", "palette", c("port.earlier")),
      port("proportion", "text", c("port.proportion")),
    ],
    outputs: [port("palette", "palette", c("port.palette"))],
    source: `${SPEC} §5, §10`,
    body: { kind: "palette" },
  },
  {
    id: "c-con",
    chapter: "colour",
    kind: "knowledge",
    title: "node.contrast",
    width: 360,
    x: 1880,
    y: 1180,
    pad: "text",
    inputs: [],
    outputs: [],
    source: `${SPEC} §5`,
    body: {
      kind: "contrast",
      rows: [
        {
          id: "whiteOnViolet",
          name: c("contrast.whiteOnViolet"),
          number: 7.3,
          pair: { fg: "#FFFFFF", bg: "#7A22C7" },
        },
        {
          id: "inkOnCanvas",
          name: c("contrast.inkOnCanvas"),
          number: 16.4,
          pair: { fg: "#16151D", bg: "#F4F4F0" },
        },
        {
          id: "violetOnCanvas",
          name: c("contrast.violetOnCanvas"),
          number: 6.6,
          pair: { fg: "#7A22C7", bg: "#F4F4F0" },
        },
      ],
    },
  },
  {
    // The one node with no source line: it is a mechanism demo made from the palette, not a
    // finding read from the brief (spec row 19; the design's table names a source, the spec wins).
    id: "c-demo",
    chapter: "colour",
    kind: "reference",
    title: "node.demo",
    width: 360,
    x: 2428,
    y: 861,
    pad: "media",
    inputs: [port("palette", "palette", c("port.palette"))],
    outputs: [],
    body: { kind: "demo", image: "brand-hero", points: DEMO_POINTS },
  },
  // 05 Brandbook: four nodes, one book of five parts
  {
    id: "bb-cover",
    chapter: "brandbook",
    kind: "artifact",
    title: "node.book",
    width: 360,
    x: 2980,
    y: 113,
    pad: "media",
    open: openOfBook(),
    inputs: [],
    outputs: [port("profile", "profile", c("port.profileOut"))],
    source: SPEC,
    body: { kind: "book", part: "opening" },
  },
  {
    id: "bb-logo",
    chapter: "brandbook",
    kind: "artifact",
    title: "wall.part.logo",
    width: 360,
    x: 2980,
    y: 433,
    pad: "media",
    open: openOfPart("logo"),
    inputs: [port("logo", "image", c("port.logo"))],
    outputs: [],
    source: `${SPEC} §1, §2`,
    body: { kind: "book", part: "logo" },
  },
  {
    id: "bb-colour",
    chapter: "brandbook",
    kind: "artifact",
    title: "wall.part.colour",
    width: 360,
    x: 2980,
    y: 753,
    pad: "media",
    open: openOfPart("colour"),
    inputs: [port("palette", "palette", c("port.palette")), port("type", "type", c("port.type"))],
    outputs: [],
    source: `${SPEC} §5; DESIGN.md §4`,
    body: { kind: "book", part: "colour" },
  },
  {
    id: "bb-use",
    chapter: "brandbook",
    kind: "artifact",
    title: "wall.part.use",
    width: 360,
    x: 2980,
    y: 1073,
    pad: "media",
    open: openOfPart("use"),
    inputs: [port("inUse", "image", c("port.inUse"))],
    outputs: [],
    source: `${METHOD} §8; ${BRIEF} §8`,
    body: { kind: "book", part: "use" },
  },
  // 06 Design system: two sheets of 1280 x 800, scaled to 540, each opening the "system" sequence.
  // Both sit at y 96: at 28 the cover's Thai output pill (y 219 to 251) came within 4 world px of
  // the base's input dot (y 199 to 215); at 96 the dot is at y 267 to 283, 16 clear.
  // Both sit at y 96, so the Thai name pill of the cover's output (to its right, y 219 to 251) is
  // 16 world px clear of the base's input dot (y 267 to 283), where 28 left it 4 clear.
  {
    id: "p-base",
    chapter: "system",
    kind: "artifact",
    title: "node.base",
    width: 560,
    x: 3464,
    y: 96,
    pad: "media",
    open: { sequence: "system", page: 1 },
    inputs: [port("profile", "profile", c("port.profileIn"))],
    outputs: SHEETS.base.map((column) => port(column.id, "profile", c(column.port))),
    source: "packages/design-system/src/profiles/source/orivilo.json",
    body: { kind: "sheet", sheet: "base" },
  },
  {
    id: "p-pat",
    chapter: "system",
    kind: "artifact",
    title: "node.composed",
    width: 560,
    x: 4136,
    y: 96,
    pad: "media",
    open: { sequence: "system", page: 2 },
    inputs: SHEETS.base.map((column) => port(column.id, "profile", c(column.port))),
    outputs: [
      port("board", "profile", c("port.board")),
      port("panels", "profile", c("port.panels")),
    ],
    source: "packages/design-system/catalog/",
    body: { kind: "sheet", sheet: "composed" },
  },
  // 07 Product
  {
    id: "p-landing",
    chapter: "product",
    kind: "artifact",
    title: "node.landing",
    width: 480,
    x: 4892,
    y: 28,
    pad: "media",
    open: { sequence: "pages", page: 1 },
    inputs: [port("parts", "profile", c("port.parts"))],
    outputs: [],
    source: "packages/design-system/src/examples/orivilo-landing.tsx",
    body: { kind: "page", page: "landing" },
  },
  {
    id: "p-app",
    chapter: "product",
    kind: "artifact",
    title: "node.app",
    width: 480,
    x: 4892,
    y: 444,
    pad: "media",
    open: { sequence: "pages", page: 2 },
    inputs: [port("parts", "profile", c("port.parts"))],
    outputs: [],
    source: "packages/design-system/src/examples/business-board.tsx",
    body: { kind: "page", page: "app" },
  },
  {
    id: "p-guide",
    chapter: "product",
    kind: "artifact",
    title: "node.guide",
    width: 480,
    x: 4892,
    y: 860,
    pad: "media",
    open: { sequence: "pages", page: 3 },
    inputs: [port("parts", "profile", c("port.parts"))],
    outputs: [],
    source: "packages/design-system/src/examples/guidebook.tsx",
    body: { kind: "page", page: "guide" },
  },
];

function edge(
  n: number,
  from: readonly [node: string, port: string],
  to: readonly [node: string, port: string],
  meaning: EdgeMeaning,
  showLabel = false,
): EdgeRecord {
  const base = {
    n,
    from: { node: from[0], port: from[1] },
    to: { node: to[0], port: to[1] },
    meaning,
  };
  return showLabel ? base : { ...base, label: false };
}

// 25 input (9 to 13, 15, 17, 19 to 36), 8 reference (1 to 8), 3 derived (14, 16, 18). Edge 18 alone
// shows its label pill: the palette was not read from the image.
export const EDGES: readonly EdgeRecord[] = [
  edge(1, ["b-pos", "onliness"], ["l-idea", "onliness"], "reference"),
  edge(2, ["b-name", "name"], ["l-idea", "name"], "reference"),
  edge(3, ["b-ess", "essence"], ["d-attr", "essence"], "reference"),
  edge(4, ["b-aud", "audience"], ["d-attr", "audience"], "reference"),
  edge(5, ["b-pers", "personality"], ["d-attr", "personality"], "reference"),
  edge(6, ["b-feel", "feeling"], ["d-attr", "feeling"], "reference"),
  edge(7, ["b-cat", "category"], ["d-attr", "category"], "reference"),
  edge(8, ["b-avoid", "avoid"], ["d-attr", "avoid"], "reference"),
  edge(9, ["d-attr", "attributes"], ["d-board", "attributes"], "input"),
  edge(10, ["d-board", "direction"], ["l-idea", "direction"], "input"),
  edge(11, ["d-board", "direction"], ["c-why", "direction"], "input"),
  edge(12, ["l-idea", "idea"], ["l-logo", "idea"], "input"),
  edge(13, ["l-build", "construction"], ["l-logo", "construction"], "input"),
  edge(14, ["l-hist", "earlier"], ["l-logo", "earlier"], "derived"),
  edge(15, ["c-why", "reasons"], ["c-pal", "reasons"], "input"),
  edge(16, ["c-hist", "earlier"], ["c-pal", "earlier"], "derived"),
  edge(17, ["c-prop", "proportion"], ["c-pal", "proportion"], "input"),
  edge(18, ["c-pal", "palette"], ["c-demo", "palette"], "derived", true),
  edge(19, ["l-logo", "logo"], ["u-board", "logo"], "input"),
  edge(20, ["c-pal", "palette"], ["u-board", "palette"], "input"),
  edge(21, ["t-type", "type"], ["u-board", "type"], "input"),
  edge(22, ["l-logo", "logo"], ["bb-logo", "logo"], "input"),
  edge(23, ["c-pal", "palette"], ["bb-colour", "palette"], "input"),
  edge(24, ["t-type", "type"], ["bb-colour", "type"], "input"),
  edge(25, ["u-board", "inUse"], ["bb-use", "inUse"], "input"),
  edge(26, ["bb-cover", "profile"], ["p-base", "profile"], "input"),
  edge(27, ["p-base", "actions"], ["p-pat", "actions"], "input"),
  edge(28, ["p-base", "inputs"], ["p-pat", "inputs"], "input"),
  edge(29, ["p-base", "display"], ["p-pat", "display"], "input"),
  edge(30, ["p-base", "actions"], ["p-landing", "parts"], "input"),
  edge(31, ["p-pat", "board"], ["p-landing", "parts"], "input"),
  edge(32, ["p-pat", "board"], ["p-app", "parts"], "input"),
  edge(33, ["p-pat", "panels"], ["p-app", "parts"], "input"),
  edge(34, ["p-base", "inputs"], ["p-app", "parts"], "input"),
  edge(35, ["p-base", "actions"], ["p-guide", "parts"], "input"),
  edge(36, ["p-base", "display"], ["p-guide", "parts"], "input"),
];

// ---- from records to the board's graph

/** The string at a dotted key of the `orvCanvas` group, with its placeholders filled. */
export function copyOf(m: Messages, key: CopyKey, params?: FillParams): string {
  let node: unknown = m.orvCanvas;
  for (const part of key.split(".")) {
    node =
      typeof node === "object" && node !== null ? (node as Record<string, unknown>)[part] : null;
  }
  if (typeof node !== "string") throw new RangeError(`orvCanvas: no string at "${key}"`);
  return fill(node, params);
}

/** A line of words, or a row's name, as a string in the catalog's locale. */
export function textOf(m: Messages, text: Text | { axis: AxisId }): string {
  if ("axis" in text) return m.direction.axes[text.axis];
  if ("palette" in text) return paletteHex(text.palette);
  if ("data" in text) return text.data;
  const hexes = Object.entries(text.hex ?? {}).map(([name, id]) => [name, paletteHex(id)] as const);
  return copyOf(m, text.copy, { ...text.params, ...Object.fromEntries(hexes) });
}

function portSpec(m: Messages, p: PortRecord): PortSpec {
  return { id: p.id, kind: p.kind, label: textOf(m, p.name) };
}

/**
 * The board's nodes and edges from the records, in the language of `m`. A node's page count is its
 * record's `count`, or the length of its sequence. Edge ids are `e<n>` and handles are port ids.
 */
export function graphOf(m: Messages): Graph {
  const nodes = NODES.map((n): BoardNode => {
    const sequence = n.open ? SEQUENCES.find((s) => s.id === n.open?.sequence) : undefined;
    const content: NodeContent = {
      title: copyOf(m, n.title),
      kind: n.kind,
      size: "custom",
      pad: n.pad,
      inputs: n.inputs.map((p) => portSpec(m, p)),
      outputs: n.outputs.map((p) => portSpec(m, p)),
      ...(n.open ? { open: { count: n.open.count ?? sequence?.pages.length ?? 0 } } : {}),
      ...(n.source === undefined ? {} : { source: n.source }),
    };
    return {
      id: n.id,
      type: "orivilo",
      position: { x: n.x, y: n.y },
      width: n.width,
      data: content,
    };
  });
  const edges = EDGES.map((e): BoardEdge => ({
    id: `e${e.n}`,
    type: "orivilo",
    source: e.from.node,
    target: e.to.node,
    sourceHandle: e.from.port,
    targetHandle: e.to.port,
    data: { meaning: e.meaning, ...(e.label === false ? { label: false as const } : {}) },
  }));
  return { nodes, edges } satisfies Graph;
}

/** The zoom page 28's board runs at, as page 12's does: the page's layout is 1.2 times the board's. */
export const WHY_ZOOM = 1.2;

/**
 * Page 28's board (design 14.6, F28): the canvas's own palette and history nodes, so `renderBody` draws
 * the Colour chapter's bodies, placed so each card's top start lands on its page box at `WHY_ZOOM`. The
 * palette takes three reason ports (`in-r1` to `in-r3`, all text) for the page's drawn wires to end on;
 * no edge joins them, because the reasons are page art and not nodes.
 */
export function whyGraph(m: Messages, placed: readonly WhyNode[]): Graph {
  const { w, h } = BOOK_FRAME.size;
  const nodes = placed.map((p): BoardNode => {
    const record = NODES.find((n) => n.id === p.id);
    if (!record) throw new RangeError(`orivilo-canvas: no node ${p.id}`);
    const reasons: PortSpec[] =
      p.id === "c-pal"
        ? [1, 2, 3].map((i) => ({
            id: `in-r${i}`,
            kind: "text",
            label: copyOf(m, "port.reasons"),
          }))
        : [];
    return {
      id: p.id,
      type: "orivilo",
      position: { x: (p.at[0] * w) / WHY_ZOOM, y: (p.at[1] * h) / WHY_ZOOM },
      width: (p.w * w) / WHY_ZOOM,
      data: {
        title: copyOf(m, record.title),
        kind: record.kind,
        size: "custom",
        pad: record.pad,
        inputs: reasons,
        outputs: [],
      },
    };
  });
  return { nodes, edges: [] };
}

// ---- the sign-in stage (ORV-347, tech notes sections 7 and 9)

/** The nodes the stage may place: the design's piece table, a closed list. */
export type StageNodeId = "l-logo" | "c-pal" | "u-board" | "bb-logo" | "bb-colour";
/** A node's top-left corner in flow px, and its width where the stage widens it. */
export interface StagePlace {
  id: StageNodeId;
  x: number;
  y: number;
  /** The node's width in flow px; the record's `width` when left out (the book parts take 440). */
  w?: number | undefined;
}
/** The viewport transform: where flow 0,0 lands on screen, in px, and the zoom. */
export interface StageView {
  x: number;
  y: number;
  zoom: number;
}
export interface StageLayout {
  form: "wide" | "narrow";
  places: readonly StagePlace[];
  view: StageView;
  /** The narrow form's own box height in px; null where the stage fills the screen. */
  height: number | null;
}

/**
 * The example's nodes at the given places and the example's edges whose two ends are placed, each
 * with `flow: true` so its light runs with no node running (`signin-stage-1` clause 8). The nested
 * boards' graphs never set `flow`, so their edges stay still.
 */
export function stageGraph(m: Messages, places: readonly StagePlace[]): Graph {
  const all = graphOf(m);
  const nodes = places.map((place): BoardNode => {
    const node = all.nodes.find((n) => n.id === place.id);
    if (!node) throw new RangeError(`orivilo-canvas: no node ${place.id}`);
    const width = place.w ?? node.width;
    return {
      ...node,
      position: { x: place.x, y: place.y },
      ...(width === undefined ? {} : { width }),
    };
  });
  const placed = new Set<string>(places.map((p) => p.id));
  const edges = all.edges
    .filter((e) => placed.has(e.source) && placed.has(e.target))
    .map((e): BoardEdge => ({
      ...e,
      data: { meaning: "input", ...e.data, flow: true as const },
    }));
  return { nodes, edges };
}

/** The ten names of design B11, a closed list. */
export type StageSampleId =
  | "use-billboard"
  | "use-phone"
  | "use-landing"
  | "use-badge"
  | "book-construction"
  | "book-grounds"
  | "book-clearspace"
  | "book-palette"
  | "book-contrast"
  | "book-type";

/** A picture of the stage's book samples: a derived copy of the brand book's own picture or page (design B11). */
export interface StageSampleRecord {
  id: StageSampleId;
  file: `/orv-347/${StageSampleId}.webp`;
  node: "u-board" | "bb-logo" | "bb-colour";
  width: number; // of the WebP
  height: number;
  bytes: number;
  sha256: string; // lowercase hex of the file
  source: string; // the brand book file and the crop, as design B11's row
  origin: "ai-scene" | "page" | "screen";
  /** An AI scene: its maker record's file name beside the WebP. A page or the screen: the one line. */
  provenance: string;
}

const BOOK_RENDER = "brand-guidelines-v1.6.html";
const pageLine = (page: string) =>
  `A render of the project's own brand book (ORV-323, ${BOOK_RENDER} page ${page}), no image model`;

/**
 * The ten pictures of design B11, in its order: bytes and sha256 are literals, and
 * `stage-samples.test.ts` recomputes both from the files in `.storybook/static/orv-347/`, so a
 * re-encoded or swapped picture fails the build. Nothing else names a file.
 */
export const STAGE_SAMPLES: readonly StageSampleRecord[] = [
  {
    id: "use-billboard",
    file: "/orv-347/use-billboard.webp",
    node: "u-board",
    width: 520,
    height: 289,
    bytes: 11226,
    sha256: "fc6deb0722d031c0caa278aa115c86e4d57843e874cdc0b2ba8e547869bf2ad6",
    source: "book-assets/billboard.jpg (3072 by 2048, AI scene), crop 380, 468, 2200 by 1224",
    origin: "ai-scene",
    provenance: "use-billboard.maker.md",
  },
  {
    id: "use-phone",
    file: "/orv-347/use-phone.webp",
    node: "u-board",
    width: 272,
    height: 508,
    bytes: 9366,
    sha256: "c63927df077ad8caf1021c1479fcae4985dac5928e9efe9a258595da9f9477ba",
    source:
      "book-assets/phones.jpg (3072 by 2048, AI scene), crop 620, 252, 820 by 1532 (left phone)",
    origin: "ai-scene",
    provenance: "use-phone.maker.md",
  },
  {
    id: "use-landing",
    file: "/orv-347/use-landing.webp",
    node: "u-board",
    width: 372,
    height: 201,
    bytes: 6064,
    sha256: "291adb775f3cc3bd0eeacfa08b826da5a23532baab7edafc29eeffa16b7abf11",
    source: "book-assets/landing.jpg (1700 by 916, real screen), crop 3, 0, 1693 by 916",
    origin: "screen",
    provenance:
      "A render of the project's own landing screen (the brand book's book-assets/landing.jpg), no image model",
  },
  {
    id: "use-badge",
    file: "/orv-347/use-badge.webp",
    node: "u-board",
    width: 144,
    height: 205,
    bytes: 1902,
    sha256: "a1aba97c4fd3c8bf2b0dc3f5d6387a330ed83bb0cc128692d42ead76cc0d575c",
    source: "book-assets/badge.jpg (3072 by 2048, AI scene), crop 977, 335, 1120 by 1593",
    origin: "ai-scene",
    provenance: "use-badge.maker.md",
  },
  {
    id: "book-construction",
    file: "/orv-347/book-construction.webp",
    node: "bb-logo",
    width: 400,
    height: 250,
    bytes: 7896,
    sha256: "a42c112822a3670608a35bcbef9a09df448673cbc4ea000f63044e16962773f8",
    source: `${BOOK_RENDER} page 19, whole page`,
    origin: "page",
    provenance: pageLine("19"),
  },
  {
    id: "book-grounds",
    file: "/orv-347/book-grounds.webp",
    node: "bb-logo",
    width: 200,
    height: 125,
    bytes: 1654,
    sha256: "db7fca88fc77158061c4dd0b1ac99396225a87310fbd9a754df182fb7105ac13",
    source: `${BOOK_RENDER} page 18, whole page`,
    origin: "page",
    provenance: pageLine("18"),
  },
  {
    id: "book-clearspace",
    file: "/orv-347/book-clearspace.webp",
    node: "bb-logo",
    width: 200,
    height: 125,
    bytes: 3002,
    sha256: "26a4d9374ea8fb895aa2870f6e8e916f18be9674b73a8e157a4455d24c7368ca",
    source: `${BOOK_RENDER} page 20, whole page`,
    origin: "page",
    provenance: pageLine("20"),
  },
  {
    id: "book-palette",
    file: "/orv-347/book-palette.webp",
    node: "bb-colour",
    width: 400,
    height: 250,
    bytes: 3032,
    sha256: "75d5069e4ff70d9c7c7015fbe00a56beebb89fcdb9b253cea4c060e49d0be1e0",
    source: `${BOOK_RENDER} page 27, whole page`,
    origin: "page",
    provenance: pageLine("27"),
  },
  {
    id: "book-contrast",
    file: "/orv-347/book-contrast.webp",
    node: "bb-colour",
    width: 200,
    height: 125,
    bytes: 2626,
    sha256: "c0fae2d5c5fd61efc1b37c89f4bb2f39b188c12ecfceb192628c82b4dd67d9a0",
    source: `${BOOK_RENDER} page 29, whole page`,
    origin: "page",
    provenance: pageLine("29"),
  },
  {
    id: "book-type",
    file: "/orv-347/book-type.webp",
    node: "bb-colour",
    width: 200,
    height: 125,
    bytes: 1526,
    sha256: "f1ad73c29a71944b665289100c3493218aee1134eecedebcbc634a1dc4316d42",
    source: `${BOOK_RENDER} page 32, its Latin panel, crop 0, 820, 766 by 479 (of 2296 by 1438)`,
    origin: "page",
    provenance: pageLine("32 (its Latin panel)"),
  },
];
