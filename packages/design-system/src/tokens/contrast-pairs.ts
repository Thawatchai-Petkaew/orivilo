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
 */
import { contrastRatio } from "../foundations/contrast.ts";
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
  "text.disabled": "disabled text is exempt (WCAG 1.4.3, inactive component)",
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

/** Paths a pair names, floored or boundary. */
function coveredPaths(set: TokenSet): Set<string> {
  return new Set([...semanticPairs(set), ...boundaryPairs()].flatMap((p) => [p.fg, p.bg]));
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
