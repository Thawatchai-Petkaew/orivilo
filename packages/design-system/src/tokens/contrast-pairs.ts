/**
 * The contrast contract (DESIGN.md §3, §11; spec E0-5). Every text and UI pair the semantic layer
 * puts together is derived here from the token paths, so a new surface or a profile override is
 * checked without anyone remembering to declare it. `scripts/check-contrast.ts` prints the report
 * and fails CI; `contrast-pairs.test.ts` runs the same pairs under `pnpm test`.
 *
 * Floors are WCAG 2.2: 4.5 for text (1.4.3), 3.0 for a non-text pair that carries meaning (1.4.11).
 * The resting and hovered boundary of a control (`BOUNDARY_RULES`) has no floor in the Studio sets
 * and is only reported (ADR 0024, ORV-322); a palette profile for a customer keeps it at 3.0.
 * The UI makes no claim of meeting 1.4.11. Tokens with no pair are listed in `EXEMPT` with the
 * reason, so an unexplained colour fails.
 *
 * Round 2 of ORV-322 adds two closed lists that mix colours rather than pair two tokens: `RIM_RULES`
 * reports the edge of light by name with no floor (ADR 0024, ADR 0026), and `TRANSLUCENT_RULES`
 * holds text on a translucent surface at its floor over its worst backdrop (`uil-translucent-1`).
 * Round 3 adds two pair rules, two `TEXT_SURFACES` names, four rim rules and three translucent
 * entries (tech notes section 55). ORV-347 adds the stage rim kind, the `saturate` and `under` terms
 * of a translucent entry and four entries (tech notes section 4 of ORV-347).
 */
import { contrastRatio, parseHex } from "../foundations/contrast.ts";
import type { Mode, TokenSet } from "./model.ts";
import { MODES } from "./model.ts";

export const TEXT = 4.5;
export const UI = 3;

export interface PairRule {
  /** Semantic paths drawn on top. */
  fg: readonly string[];
  /** Semantic paths underneath. */
  on: readonly string[];
  floor: number;
  /** Where the pair occurs, for the report. */
  where: string;
}

/** Surfaces that text sits on directly: the page, containers, and the tinted rows and wells. */
const TEXT_SURFACES = [
  "surface.canvas",
  "surface.card",
  "surface.raised",
  "surface.sunken",
  "surface.hover",
  "surface.selected",
  "surface.board",
  // Round 3 (ORV-322, tech notes 55.1): a tile on a Card top panel and a control's fill on it.
  "surface.panel-tile",
  "surface.panel-tile-fill",
] as const;

const FEEDBACK = ["success", "warning", "danger", "info"] as const;

export const PAIR_RULES: readonly PairRule[] = [
  {
    fg: ["text.primary", "text.secondary"],
    on: TEXT_SURFACES,
    floor: TEXT,
    where: "body and secondary text on every surface, including hovered and selected rows",
  },
  {
    fg: ["text.tertiary", "text.placeholder"],
    on: ["surface.canvas", "surface.card"],
    floor: TEXT,
    where: "captions and placeholders on the page and inside controls",
  },
  {
    fg: ["text.link", "text.link-hover", "text.brand"],
    on: ["surface.canvas", "surface.card"],
    floor: TEXT,
    where: "links and the brand word on the page and on cards",
  },
  {
    fg: ["text.on-action"],
    on: ["action.primary", "action.primary-hover", "action.primary-press"],
    floor: TEXT,
    where: "the primary button label in rest, hover and press",
  },
  {
    fg: ["text.on-destructive"],
    on: ["action.destructive", "action.destructive-hover", "action.destructive-press"],
    floor: TEXT,
    where: "the destructive button label in rest, hover and press",
  },
  {
    fg: ["text.on-intent"],
    on: ["action.intent", "action.intent-hover", "action.intent-press"],
    floor: TEXT,
    where: "the Intent Engine action label in rest, hover and press",
  },
  { fg: ["text.on-inverse"], on: ["surface.inverse"], floor: TEXT, where: "tooltips" },
  {
    fg: ["text.on-row-current", "text.on-row-current-secondary"],
    on: ["surface.row-current"],
    floor: TEXT,
    where: "the current row's title and meta (uil-row-1)",
  },
  {
    fg: ["text.on-emphasis"],
    on: ["surface.emphasis-start", "surface.emphasis-end"],
    floor: TEXT,
    where: "text on the emphasis plane, over both stops (uil-emphasis-1)",
  },
  { fg: ["selection.fg"], on: ["selection.bg"], floor: TEXT, where: "selected text" },
  { fg: ["brand.ink"], on: ["brand.signature"], floor: TEXT, where: "text on the signature" },
  {
    fg: ["brand.dot-small"],
    on: ["surface.canvas"],
    floor: UI,
    where: "the logo's small-form dot on the page",
  },
  ...FEEDBACK.map((kind) => ({
    fg: [`feedback.${kind}.fg`],
    on: ["surface.canvas", "surface.card", `feedback.${kind}.surface`],
    floor: TEXT,
    where: `${kind} text on the page, on a card and on its own tinted surface`,
  })),
  {
    fg: ["feedback.danger.fg"],
    on: ["surface.sunken"],
    floor: TEXT,
    where:
      "the failed pick line under a draft's button, on the draft's sunken panel (ORV-339 design P2)",
  },
  {
    fg: ["action.primary", "action.destructive"],
    on: ["surface.canvas", "surface.card"],
    floor: UI,
    where: "a filled button at rest against the page and against a card",
  },
  {
    fg: ["border.strong", "border.error"],
    on: ["surface.canvas", "surface.card"],
    floor: UI,
    where: "the selection edge and the error edge of a control against the page and against a card",
  },
  {
    fg: ["focus.ring"],
    on: [
      "surface.canvas",
      "surface.card",
      "surface.raised",
      "surface.sunken",
      "surface.hover",
      "selection.bg",
    ],
    floor: UI,
    where:
      "the focus line on the page, a card, a menu, a track or tag fill, a hovered row and a selected ground (ORV-192 row 9)",
  },
  {
    fg: ["port.text", "port.image", "port.palette", "port.type", "port.profile"],
    on: ["surface.card", "surface.board", "surface.canvas"],
    floor: UI,
    where:
      "a port on the node edge, over the node, over the board and over the present ground (E4-1, ORV-274)",
  },
  {
    fg: [
      "edge.stroke",
      "edge.stroke-hover",
      "edge.stroke-selected",
      "edge.stroke-invalid",
      "edge.stroke-stale",
      "canvas.selection",
    ],
    on: ["surface.board", "surface.card", "surface.canvas"],
    floor: UI,
    where:
      "an edge or a selection outline over the board, over a node or group and over the present ground (E4-1, ORV-274)",
  },
  {
    fg: ["status.running", "status.stale", "status.locked"],
    on: ["surface.card", "surface.sunken", "surface.board"],
    floor: TEXT,
    where: "a status word in the node header, on the node and on the board (E4-1)",
  },
];

export interface BoundaryRule {
  fg: readonly string[];
  on: readonly string[];
  where: string;
}

/**
 * The relaxed semantic pairs (ADR 0024 decision 1), a closed list: the resting and hovered edge of
 * a control against the page and against a card. Computed and printed with no floor under the four
 * Studio sets; floored at 3.0 for a palette profile, which keeps its outline (decision 3). The
 * tokens declare `floor: null` in `semantic.json`, so the declared-pair path adds nothing for them.
 */
export const BOUNDARY_RULES: readonly BoundaryRule[] = [
  {
    fg: ["border.control", "border.control-hover"],
    on: ["surface.canvas", "surface.card"],
    where:
      "the resting and hovered edge of an input or checkbox against the page and against a card",
  },
];

/**
 * Semantic colour tokens that appear in no pair, each with the reason (DESIGN.md §3.1). A token
 * that only ever sits underneath text (a hover or press background, a tint, a feedback surface)
 * needs no entry: the text on it is the check, and a boundary floor would be the wrong rule.
 */
export const EXEMPT: Readonly<Record<string, string>> = {
  // `text.disabled` is not listed: a disabled label on a glass layer is held at 3.0 over its worst
  // backdrop (`TRANSLUCENT_RULES`), so the token is covered. Disabled text is otherwise exempt
  // (WCAG 1.4.3, inactive component).
  "surface.disabled":
    "a disabled ground that no control draws since ORV-322 (a disabled control keeps its rest fill); text on it is exempt",
  "action.primary-disabled": "a disabled button is exempt (WCAG 1.4.11, inactive component)",
  "surface.scrim": "a translucent overlay; nothing is read on it",
  "border.subtle":
    "none in the Studio sets since ORV-322; a divider is decoration, not a control boundary",
  "border.card":
    "none in the Studio sets since ORV-322; the card is identified by its tone and content",
  "border.disabled":
    "none in the Studio sets since ORV-322; a disabled control is exempt with its edge",
  "canvas.grid": "the dot grid on the board; decorative, nothing is read on it or by it",
  ...Object.fromEntries(
    FEEDBACK.map((kind) => [
      `feedback.${kind}.border`,
      "a decorative edge on a tinted surface; the feedback text carries the state",
    ]),
  ),
};

export interface SemanticPair {
  fg: string;
  bg: string;
  floor: number;
  where: string;
}

/**
 * Every pair to check: the rules above plus any `$extensions.orivilo.contrast` a token declares
 * with a floor. The same fg and bg appear once, at the higher floor.
 */
export function semanticPairs(set: TokenSet): SemanticPair[] {
  const byKey = new Map<string, SemanticPair>();
  const add = (pair: SemanticPair) => {
    const key = `${pair.fg}|${pair.bg}`;
    const seen = byKey.get(key);
    if (!seen || seen.floor < pair.floor) byKey.set(key, pair);
  };
  for (const rule of PAIR_RULES) {
    for (const fg of rule.fg)
      for (const bg of rule.on) add({ fg, bg, floor: rule.floor, where: rule.where });
  }
  for (const token of set.layer("semantic")) {
    if (token.contrast?.floor) {
      add({
        fg: token.path,
        bg: token.contrast.against,
        floor: token.contrast.floor,
        where: "declared in semantic.json",
      });
    }
  }
  return [...byKey.values()];
}

/** The boundary pairs of `BOUNDARY_RULES`, with the floor a palette profile keeps (3.0). */
export function boundaryPairs(): SemanticPair[] {
  return BOUNDARY_RULES.flatMap((rule) =>
    rule.fg.flatMap((fg) => rule.on.map((bg) => ({ fg, bg, floor: UI, where: rule.where }))),
  );
}

export interface ContrastResult extends SemanticPair {
  profile: string;
  mode: Mode;
  fgValue: string;
  bgValue: string;
  /** null when a value is not a hex colour, which also fails. */
  ratio: number | null;
  pass: boolean;
}

function valueOf(set: TokenSet, path: string, mode: Mode): string {
  const token = set.get("semantic", path);
  if (!token) throw new Error(`contrast pair names ${path}, which is not a semantic token`);
  return String(set.resolve(token, mode).value);
}

/**
 * What a check does with the boundary pairs: `report` leaves them out of the floored results (the
 * four Studio sets, ADR 0024), `floor` judges them at 3.0 with every other pair (a palette profile).
 */
export interface CheckOptions {
  boundary: "report" | "floor";
}

/** Computes every floored pair under every set in both modes. */
export function checkContrast(
  sets: readonly { id: string; set: TokenSet }[],
  options: CheckOptions,
): ContrastResult[] {
  const out: ContrastResult[] = [];
  for (const { id, set } of sets) {
    for (const mode of MODES) {
      const pairs =
        options.boundary === "floor"
          ? [...semanticPairs(set), ...boundaryPairs()]
          : semanticPairs(set);
      for (const pair of pairs) {
        const fgValue = valueOf(set, pair.fg, mode);
        const bgValue = valueOf(set, pair.bg, mode);
        const ratio = contrastRatio(fgValue, bgValue);
        out.push({
          ...pair,
          profile: id,
          mode,
          fgValue,
          bgValue,
          ratio,
          pass: ratio !== null && ratio >= pair.floor,
        });
      }
    }
  }
  return out;
}

export interface BoundaryResult {
  profile: string;
  mode: Mode;
  fg: string;
  bg: string;
  where: string;
  fgValue: string;
  bgValue: string;
  /** null where the edge is none (`transparent`): there is no colour to measure. No floor, no pass. */
  ratio: number | null;
}

/** Every boundary pair under every set in both modes, with its ratio and no floor (ADR 0024). */
export function reportBoundary(sets: readonly { id: string; set: TokenSet }[]): BoundaryResult[] {
  const out: BoundaryResult[] = [];
  for (const { id, set } of sets) {
    for (const mode of MODES) {
      for (const { fg, bg, where } of boundaryPairs()) {
        const fgValue = valueOf(set, fg, mode);
        const bgValue = valueOf(set, bg, mode);
        out.push({
          profile: id,
          mode,
          fg,
          bg,
          where,
          fgValue,
          bgValue,
          ratio: contrastRatio(fgValue, bgValue),
        });
      }
    }
  }
  return out;
}

/** Paths a pair or a closed list names: floored, boundary, rim, or translucent. */
function coveredPaths(set: TokenSet): Set<string> {
  return new Set([
    ...[...semanticPairs(set), ...boundaryPairs()].flatMap((p) => [p.fg, p.bg]),
    ...RIM_RULES.flatMap((r) => [`rim.${r.kind}.start`, `rim.${r.kind}.end`, r.ground, ...r.on]),
    ...TRANSLUCENT_RULES.flatMap((r) => [
      ...r.fg.map(([path]) => path),
      r.surface,
      r.opacity,
      ...(r.under ? [r.under.surface, r.under.opacity] : []),
      ...r.backdrops.flatMap(backdropPaths),
    ]),
  ]);
}

/** Semantic colour tokens that appear in no pair and carry no exemption: must be empty. */
export function unexplainedColours(set: TokenSet): string[] {
  const covered = coveredPaths(set);
  return set
    .layer("semantic")
    .filter((t) => t.type === "color")
    .map((t) => t.path)
    .filter((path) => !covered.has(path) && !(path in EXEMPT));
}

/** Exemptions that name a token the set does not have, or one a pair already covers: must be empty. */
export function staleExemptions(set: TokenSet): string[] {
  const covered = coveredPaths(set);
  return Object.keys(EXEMPT).filter((path) => !set.get("semantic", path) || covered.has(path));
}

// ---- Round 2 of ORV-322 (tech notes sections 26 and 34): the rim and text on glass --------------

export type Rgb = readonly [number, number, number];

/** A hex colour as unrounded 0 to 255 channels, null when it is not a hex (`transparent`). */
export function parseRgb(hex: string): Rgb | null {
  return parseHex(hex);
}

/**
 * `fg` at `share` over `ground`, channel by channel on unrounded values: what `color-mix(in srgb)`
 * gives and the spec's W2 describes (the colour times its share plus the ground times the rest).
 */
export function mixOver(fg: Rgb, share: number, ground: Rgb): Rgb {
  return [0, 1, 2].map(
    (i) => (fg[i] ?? 0) * share + (ground[i] ?? 0) * (1 - share),
  ) as unknown as Rgb;
}

/**
 * `rgb` through the saturate matrix of Filter Effects 1 (the `feColorMatrix` `saturate` values), on
 * sRGB channels, each result clamped to 0 to 255: what a `backdrop-filter: saturate(s)` does to what
 * lies behind a glass member (ORV-347 tech notes 4.1).
 */
export function saturateRgb(rgb: Rgb, s: number): Rgb {
  const [r, g, b] = rgb;
  const clamp = (v: number) => Math.min(255, Math.max(0, v));
  return [
    clamp((0.213 + 0.787 * s) * r + (0.715 - 0.715 * s) * g + (0.072 - 0.072 * s) * b),
    clamp((0.213 - 0.213 * s) * r + (0.715 + 0.285 * s) * g + (0.072 - 0.072 * s) * b),
    clamp((0.213 - 0.213 * s) * r + (0.715 - 0.715 * s) * g + (0.072 + 0.928 * s) * b),
  ];
}

function channelLuminance(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** The exact WCAG ratio of two colours, not rounded: a floor test of a composite reads this. */
export function exactRatio(a: Rgb, b: Rgb): number {
  const lum = ([r, g, bl]: Rgb) =>
    0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(bl);
  const [la, lb] = [lum(a), lum(b)];
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

function rgbOf(set: TokenSet, path: string, mode: Mode): Rgb {
  const value = valueOf(set, path, mode);
  const rgb = parseRgb(value);
  if (!rgb) throw new Error(`${path} is ${value}, not a hex colour`);
  return rgb;
}

function numberOf(set: TokenSet, path: string, mode: Mode): number {
  const token = set.get("semantic", path);
  if (!token) throw new Error(`${path} is not a semantic token`);
  const value = set.resolve(token, mode).value;
  if (typeof value !== "number") throw new Error(`${path} is ${String(value)}, not a number`);
  return value;
}

export type RimKind = "container" | "control" | "check" | "float" | "panel" | "stage";

export interface RimRule {
  kind: RimKind;
  /** The semantic ground the rim is mixed into; a glass member is read on its solid fallback. */
  ground: string;
  /** The parents the rim is read against. */
  on: readonly string[];
}

/**
 * The rim, reported by name with no floor (ADR 0024, ADR 0026, `uil-contrast-1`): a closed list of
 * eleven rules (six of round 2, four of round 3, the stage's of ORV-347). Each stop (`rim.<kind>.start`, then `.end`) is mixed into the ground at its share and
 * its exact ratio on each parent is printed. A rim is decoration, so nothing here passes or fails.
 */
export const RIM_RULES: readonly RimRule[] = [
  { kind: "container", ground: "surface.card", on: ["surface.canvas", "surface.board"] },
  { kind: "control", ground: "surface.sunken", on: ["surface.canvas", "surface.card"] },
  {
    kind: "check",
    ground: "surface.sunken",
    on: ["surface.canvas", "surface.card"],
  },
  { kind: "float", ground: "surface.raised", on: ["surface.card", "surface.canvas"] },
  { kind: "float", ground: "surface.card", on: ["surface.board"] },
  // The panel's light stops are white over a white card, so its solid fallback shows the card's step.
  { kind: "panel", ground: "surface.card", on: ["backdrop.ground"] },
  // Round 3 (ORV-322, tech notes 55.4): what the scoped fill and the row tile put on a sunken ground.
  // A row tile on a card or on a dialog.
  { kind: "container", ground: "surface.sunken", on: ["surface.card", "surface.raised"] },
  // A white tile on a nested panel.
  { kind: "container", ground: "surface.card", on: ["surface.sunken"] },
  // A field with the card fill on a panel or a sunken tile.
  { kind: "control", ground: "surface.card", on: ["surface.sunken"] },
  // A box with the card fill on a sunken tile.
  { kind: "check", ground: "surface.card", on: ["surface.sunken"] },
  // ORV-347 tech notes 4.1: the stage's rim on its card and its nodes, read on the solid fallback.
  { kind: "stage", ground: "surface.card", on: ["backdrop.ground"] },
];

export interface RimResult {
  profile: string;
  mode: Mode;
  kind: RimKind;
  stop: "start" | "end";
  ground: string;
  on: string;
  /** The stop mixed into its ground, as a hex colour. */
  fgValue: string;
  bgValue: string;
  /** The exact ratio, not rounded; the report prints two decimals. No floor, no pass. */
  ratio: number;
}

const hex = (rgb: Rgb) =>
  `#${rgb
    .map((c) => Math.round(c).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;

/** Every rim stop of `RIM_RULES` on every parent, under every set in both modes. */
export function reportRim(sets: readonly { id: string; set: TokenSet }[]): RimResult[] {
  const out: RimResult[] = [];
  for (const { id, set } of sets) {
    for (const mode of MODES) {
      for (const rule of RIM_RULES) {
        const ground = rgbOf(set, rule.ground, mode);
        for (const on of rule.on) {
          const parent = rgbOf(set, on, mode);
          for (const stop of ["start", "end"] as const) {
            const colour = rgbOf(set, `rim.${rule.kind}.${stop}`, mode);
            const share = numberOf(set, `rim.${rule.kind}.${stop}-opacity`, mode);
            const mixed = mixOver(colour, share, ground);
            out.push({
              profile: id,
              mode,
              kind: rule.kind,
              stop,
              ground: rule.ground,
              on,
              fgValue: hex(mixed),
              bgValue: hex(parent),
              ratio: exactRatio(mixed, parent),
            });
          }
        }
      }
    }
  }
  return out;
}

/**
 * What a translucent surface may sit on: a semantic path, black or white (the extremes of a photo or
 * a node), or a glow stop of the tinted backdrop (`mix` at the semantic share `share` over `over`).
 */
export type Backdrop =
  | string
  | { primitive: "color.black" | "color.white" }
  | { mix: string; share: string; over: string };

export interface TranslucentRule {
  member: string;
  /** Each foreground and the floor it holds: 4.5 for text, 3 for a disabled label or a mark. */
  fg: readonly (readonly [string, number])[];
  /** The ink of the member's own ground, mixed at `opacity` over each backdrop. */
  surface: string;
  /** The semantic share of the surface, read per set and mode. */
  opacity: string;
  backdrops: readonly Backdrop[];
  /** The modes where the member is translucent; where it is opaque the ordinary pairs hold it. */
  modes: readonly Mode[];
  /**
   * A semantic number path: the member's own backdrop-filter saturation, applied to each backdrop
   * before the mix (ORV-347 tech notes 4.1, D7). An entry without it computes as before.
   */
  saturate?: string;
  /**
   * A translucent member the entry's member sits on: its surface at its share is mixed over each
   * backdrop, after the saturate and before this entry's own surface (ORV-347 tech notes 4.1, D18).
   */
  under?: { surface: string; opacity: string };
}

function backdropPaths(backdrop: Backdrop): string[] {
  if (typeof backdrop === "string") return [backdrop];
  if ("primitive" in backdrop) return [];
  return [backdrop.mix, backdrop.share, backdrop.over];
}

function backdropLabel(backdrop: Backdrop): string {
  if (typeof backdrop === "string") return backdrop;
  if ("primitive" in backdrop) return backdrop.primitive.replace("color.", "");
  return `${backdrop.mix} at ${backdrop.share} over ${backdrop.over}`;
}

function backdropRgb(set: TokenSet, backdrop: Backdrop, mode: Mode): Rgb {
  if (typeof backdrop === "string") return rgbOf(set, backdrop, mode);
  if ("primitive" in backdrop) {
    const token = set.get("primitive", backdrop.primitive);
    const rgb = parseRgb(String(token?.raw));
    if (!rgb) throw new Error(`${backdrop.primitive} is not a hex colour`);
    return rgb;
  }
  return mixOver(
    rgbOf(set, backdrop.mix, mode),
    numberOf(set, backdrop.share, mode),
    rgbOf(set, backdrop.over, mode),
  );
}

/** The board's own grounds and the two extremes behind a floating layer. */
const BOARD_SET: readonly Backdrop[] = [
  "surface.board",
  "surface.card",
  "surface.sunken",
  "canvas.selection",
  { primitive: "color.black" },
  { primitive: "color.white" },
];
const BLACK_WHITE: readonly Backdrop[] = [
  { primitive: "color.black" },
  { primitive: "color.white" },
];
/** The panel's three backdrops: the ground and the ground under each glow (tech notes 34.2 row 9). */
const PANEL_BACKDROPS: readonly Backdrop[] = [
  "backdrop.ground",
  { mix: "backdrop.glow-start", share: "backdrop.glow-start-opacity", over: "backdrop.ground" },
  { mix: "backdrop.glow-end", share: "backdrop.glow-end-opacity", over: "backdrop.ground" },
];
const BOTH: readonly Mode[] = ["light", "dark"];
const LIGHT: readonly Mode[] = ["light"];
const DARK: readonly Mode[] = ["dark"];
/** The stage's backdrops: the ground, the violet and lime glow at their peak shares, an unblurred dot. */
const STAGE_BACKDROPS: readonly Backdrop[] = [...PANEL_BACKDROPS, "surface.sunken"];

/**
 * Text on a translucent surface over its worst backdrop (`uil-translucent-1`, tech notes 34.2):
 * the surface at its share over each backdrop, the lowest exact ratio kept. A member that is opaque
 * in a mode (TaskBar, MiniMap and the panel members in dark) has no check in that mode; under
 * reduced transparency every member is solid and its ordinary pairs in `pairs.ts` hold it.
 */
export const TRANSLUCENT_RULES: readonly TranslucentRule[] = [
  {
    member: "NodeToolbar",
    fg: [
      ["text.primary", TEXT],
      ["text.disabled", UI],
    ],
    surface: "surface.card",
    opacity: "elevation.glass.opacity",
    backdrops: BOARD_SET,
    modes: BOTH,
  },
  {
    member: "CanvasControls",
    fg: [
      ["text.primary", TEXT],
      ["text.secondary", TEXT],
      ["text.disabled", UI],
    ],
    surface: "surface.card",
    opacity: "elevation.glass.opacity",
    backdrops: BOARD_SET,
    modes: BOTH,
  },
  {
    member: "BlockLibrary",
    fg: [
      ["text.primary", TEXT],
      ["text.secondary", TEXT],
    ],
    surface: "surface.card",
    opacity: "elevation.glass.opacity",
    backdrops: BOARD_SET,
    modes: BOTH,
  },
  {
    member: "TaskBar",
    fg: [
      ["text.primary", TEXT],
      ["text.secondary", TEXT],
      ["status.running", TEXT],
      ["feedback.success.fg", TEXT],
      ["feedback.danger.fg", TEXT],
    ],
    surface: "surface.card",
    opacity: "elevation.glass.dock-opacity",
    backdrops: BOARD_SET,
    modes: LIGHT,
  },
  {
    member: "MiniMap",
    // The node, selected node, viewport and group marks: its content, held at 3.0 on its solid ground.
    fg: [
      ["text.primary", UI],
      ["canvas.selection", UI],
      ["text.tertiary", UI],
      ["status.running", UI],
      ["status.stale", UI],
      ["feedback.danger.fg", UI],
    ],
    surface: "surface.card",
    opacity: "elevation.glass.dock-opacity",
    backdrops: BOARD_SET,
    modes: LIGHT,
  },
  {
    member: "Note card",
    fg: [
      ["text.primary", TEXT],
      ["text.secondary", TEXT],
    ],
    surface: "surface.card",
    opacity: "elevation.glass.opacity",
    backdrops: ["surface.board", "surface.card", "surface.sunken", ...BLACK_WHITE],
    modes: BOTH,
  },
  {
    member: "Card top panel",
    fg: [
      ["text.primary", TEXT],
      ["text.secondary", TEXT],
    ],
    surface: "surface.card",
    opacity: "elevation.glass.panel-opacity",
    backdrops: PANEL_BACKDROPS,
    modes: LIGHT,
  },
  {
    // The Table's header, caption and status words on its frame, when the frame is a top panel.
    member: "Table on a top panel",
    fg: [
      ["text.primary", TEXT],
      ["text.secondary", TEXT],
      ["text.tertiary", TEXT],
      ["feedback.danger.fg", TEXT],
    ],
    surface: "surface.card",
    opacity: "elevation.glass.panel-opacity",
    backdrops: PANEL_BACKDROPS,
    modes: LIGHT,
  },
  {
    member: "TopNavigation on the backdrop",
    fg: [
      ["text.primary", TEXT],
      ["text.secondary", TEXT],
      ["selection.fg", TEXT],
      ["text.link-hover", TEXT],
    ],
    surface: "surface.card",
    opacity: "elevation.glass.panel-opacity",
    backdrops: PANEL_BACKDROPS,
    modes: LIGHT,
  },
  {
    // The running row's fill is its ink over its track, a share of the same ink on the row's ground.
    member: "TaskBar current row track",
    fg: [["text.on-row-current", UI]],
    surface: "text.on-row-current",
    opacity: "opacity.row-current-track",
    backdrops: ["surface.row-current"],
    modes: BOTH,
  },
  {
    // The toast's label sits on a fill of its own ink: text on a translucent surface.
    member: "Toast action",
    fg: [["text.on-inverse", TEXT]],
    surface: "text.on-inverse",
    opacity: "opacity.inverse-fill",
    backdrops: ["surface.inverse"],
    modes: BOTH,
  },
  {
    member: "Toast action, hover",
    fg: [["text.on-inverse", TEXT]],
    surface: "text.on-inverse",
    opacity: "opacity.inverse-fill-hover",
    backdrops: ["surface.inverse"],
    modes: BOTH,
  },
  {
    // ORV-347 tech notes 4.2: text placed directly on the dark backdrop, as the backdrop paints itself.
    // The member's surface is the violet glow at its share, so the bare ground under it is the violet
    // peak, and the lime glow over the ground under it is where both glows meet, the brightest point.
    // The bare ground alone is darker than both, so for these light foregrounds it is never the worst.
    // The language switch's current button is `disabled` and exempt (WCAG 1.4.3, inactive component).
    member: "Text on the dark backdrop",
    fg: [
      ["text.primary", TEXT],
      ["text.secondary", TEXT],
      ["text.link", TEXT],
      ["focus.ring", UI],
    ],
    surface: "backdrop.glow-start",
    opacity: "backdrop.glow-start-opacity",
    backdrops: [
      "backdrop.ground",
      { mix: "backdrop.glow-end", share: "backdrop.glow-end-opacity", over: "backdrop.ground" },
    ],
    modes: DARK,
  },
  {
    // ORV-347 tech notes 4.2 (ORV-351): a stage node, glass in dark at the stage share, over each
    // backdrop saturated by the node's own filter. In light the share is 1 and no stage is drawn.
    member: "Node on the stage",
    fg: [
      ["text.primary", TEXT],
      ["text.secondary", TEXT],
      ["port.text", UI],
      ["port.image", UI],
      ["port.palette", UI],
      ["port.type", UI],
      ["port.profile", UI],
    ],
    surface: "surface.card",
    opacity: "elevation.glass.stage-opacity",
    saturate: "elevation.glass.saturate",
    backdrops: STAGE_BACKDROPS,
    modes: DARK,
  },
  {
    // The sign-in card on the stage backdrop: the same glass as the node, other foregrounds.
    member: "Top panel on the stage",
    fg: [
      ["text.primary", TEXT],
      ["text.secondary", TEXT],
      ["focus.ring", UI],
      ["action.primary", UI],
    ],
    surface: "surface.card",
    opacity: "elevation.glass.stage-opacity",
    saturate: "elevation.glass.saturate",
    backdrops: STAGE_BACKDROPS,
    modes: DARK,
  },
  {
    // The layer's top, the worse stop (both inks are lighter than every composite, so more white
    // lowers the ratio): the white at its start share over the node's glass over each saturated
    // backdrop. The mark's ring and dot are `logo.ink` (text.primary) and `logo.dot` (brand.signature).
    // Floor 3.0: the mark is a graphic and no text sits on the layer.
    member: "Inner layer on the stage",
    fg: [
      ["text.primary", UI],
      ["brand.signature", UI],
    ],
    surface: "surface.stage-layer",
    opacity: "opacity.stage-layer-start",
    under: { surface: "surface.card", opacity: "elevation.glass.stage-opacity" },
    saturate: "elevation.glass.saturate",
    backdrops: STAGE_BACKDROPS,
    modes: DARK,
  },
];

export interface TranslucentResult {
  profile: string;
  mode: Mode;
  member: string;
  fg: string;
  floor: number;
  /** The lowest exact ratio over the member's backdrops. */
  ratio: number;
  /** The backdrop that gave it. */
  backdrop: string;
  pass: boolean;
}

/** Every translucent pair under every set in the modes where its member is translucent. */
export function checkTranslucent(
  sets: readonly { id: string; set: TokenSet }[],
  rules: readonly TranslucentRule[] = TRANSLUCENT_RULES,
): TranslucentResult[] {
  const out: TranslucentResult[] = [];
  for (const { id, set } of sets) {
    for (const rule of rules) {
      for (const mode of rule.modes) {
        const surface = rgbOf(set, rule.surface, mode);
        const share = numberOf(set, rule.opacity, mode);
        const saturate = rule.saturate ? numberOf(set, rule.saturate, mode) : null;
        const under = rule.under
          ? {
              rgb: rgbOf(set, rule.under.surface, mode),
              share: numberOf(set, rule.under.opacity, mode),
            }
          : null;
        for (const [fg, floor] of rule.fg) {
          const ink = rgbOf(set, fg, mode);
          let worst: { ratio: number; backdrop: string } | null = null;
          for (const backdrop of rule.backdrops) {
            let behind = backdropRgb(set, backdrop, mode);
            if (saturate !== null) behind = saturateRgb(behind, saturate);
            if (under) behind = mixOver(under.rgb, under.share, behind);
            const ratio = exactRatio(ink, mixOver(surface, share, behind));
            if (!worst || ratio < worst.ratio) {
              const label = `${backdropLabel(backdrop)}${saturate !== null ? " saturated" : ""}${rule.under ? ` under ${rule.under.surface}` : ""}`;
              worst = { ratio, backdrop: label };
            }
          }
          if (!worst) throw new Error(`${rule.member} has no backdrop`);
          out.push({
            profile: id,
            mode,
            member: rule.member,
            fg,
            floor,
            ratio: worst.ratio,
            backdrop: worst.backdrop,
            pass: worst.ratio >= floor,
          });
        }
      }
    }
  }
  return out;
}
