import {
  classifyHex,
  cultureFlagsOf,
  type ChromaticFamily,
  type CultureFlag,
  type HueFamily,
  type LineupAudit,
  type LineupEntry,
} from "../color-audit";
import {
  buildColorPalette,
  COLOR_SWATCHES,
  FEEDBACK_FAMILIES,
  PALETTE_PAIRS,
  surfaceCanvasOf,
  type ColorPaletteResult,
  type PaletteCheck,
  type PaletteCheckId,
  type PaletteRole,
} from "../color-palette";
import { COLOR_RULES, type ColorDecisionResult } from "../color-rules";
import { PERSONALITY_AXES } from "../knowledge";
import { contrastRatio } from "../measures/page";
import { evaluateScope, type BriefFacts, type ColorDecisionValue, type RuleAction } from "../rules";
import {
  checkEntry,
  type AxisValue,
  type EntryRequest,
  type NewestByNode,
  type TypographyScripts,
} from "./foundation";

/**
 * The expression rules (ORV-298 tech notes section 6): the adapter around ORV-20's colour rules and
 * the checks of the lineup editor. Pure functions over stored entries, called by the view and by
 * the server door alike. Rule-based, not AI: no model, no clock, no network, and nothing here is
 * stored. It imports `foundation.ts` and ORV-20's modules, and nothing from `foundation-marks.ts`
 * or `view.ts`, so the marks can import it without a cycle.
 */

export type ColorAxes = Record<"expressive" | "warm" | "premium", AxisValue>;
export type SignatureFamily = ColorDecisionValue<"signature">; // lime, cyan, magenta

/** The priority of the rule that names a family outright; a lower one is its fallback. */
const SIGNATURE_PRIORITY = 80;

/**
 * `lineup-thin-1`: a lineup of fewer entries than this decides as it does, with a warning on the
 * board. Three is a hypothesis (D6, ORV-314): ours, not tested. The one place the size is written.
 */
export const LINEUP_THIN_BELOW = 3;

export type ColorOutcome = {
  status: ColorDecisionResult["status"];
  signature: null | {
    value: SignatureFamily;
    /** The winning rule id, for example `color.signature.lime-warm`. */
    rule: string;
    /** Priority 80, or its fallback of priority 70. */
    because: "signature" | "fallback";
    /** The priority 80 family of the same band and warmth, for a fallback only. */
    preferred: ChromaticFamily | null;
  };
  neutral: null | { value: ColorDecisionValue<"neutral">; rule: string };
  canvas: null | { value: ColorDecisionValue<"canvas">; rule: string };
  /** Why the signature is open, when it is and the status is needs-input. */
  signatureOpen:
    | null
    | { why: "waitsForLineup" }
    | { why: "bothCrowded"; first: ChromaticFamily; second: ChromaticFamily };
  /** The questions of `decideColor`, mapped to the node that would answer each, in ORV-126 number order. */
  asks: Array<"competitive-frame" | "identity-frame">;
  /**
   * A conflicted or invalid rule set with no failed palette check: no decision shown. A palette
   * with a failed check is `gated` instead (`palette-board-1`), never `notDecided`.
   */
  notDecided: boolean;
  /** At least one palette check failed: the decisions stay as words, no value shows (`palette-status-1`). */
  gated: boolean;
  /** The palette's roles by path; `{}` when the result shows no value (gated, not decided, or no decision made). */
  roles: Record<string, PaletteRole>;
  /** The seven checks in check order, with what each judged and every failure. */
  checks: PaletteCheck[];
  /** The ids of the failed checks, in check order. */
  failedChecks: PaletteCheckId[];
  /** The three axis values the reasons quote, or null with no given personality. */
  axes: ColorAxes | null;
  /** `auditLineup`'s result, or null with no lineup. */
  audit: LineupAudit | null;
  /** How many of the three decisions are made. */
  decided: 0 | 1 | 2 | 3;
  /** The palette's fingerprint, the same with and without an owner's colour (`own-colour-1`). */
  fingerprint: string;
  /** `color-culture-1` on the light `brand.signature` of `roles`; `[]` when no signature value shows. */
  signatureCulture: CultureFlag[];
  /** `own-colour-1`: the owner's colour and its checks; null with none stored. The palette never reads it. */
  own: OwnColour | null;
};

/** The four checks of `own-colour-checks-1`, in order; `page` runs once per mode, light first. */
export const OWN_CHECK_IDS = Object.freeze(["crowd", "feedback", "text", "page"] as const);
/** Why a check did not run: `own.notRunNoLineup`, `own.notRunNoCanvas`. */
export const OWN_NOT_RUN = Object.freeze(["noLineup", "noCanvas"] as const);
/** The two `brand.ink` values the curated sets use (ORV-125 tech notes section 2.1): `own.ink.*`. */
export const OWN_INKS = Object.freeze({ light: "#FFFFFF", dark: "#16151D" } as const);

type Mode = "light" | "dark";

export type OwnCheck =
  | { id: "crowd"; result: "pass" | "fail"; family: HueFamily; entries: number }
  | { id: "crowd"; result: "not-run"; why: "noLineup" }
  | { id: "feedback"; result: "pass" | "fail"; family: HueFamily }
  | { id: "text"; result: "pass" | "fail"; ink: Mode; inkHex: string; ratio: number; floor: number }
  | {
      id: "page";
      mode: Mode;
      result: "pass" | "fail";
      canvasHex: string;
      ratio: number;
      floor: number;
    }
  | { id: "page"; mode: Mode; result: "not-run"; why: "noCanvas" };

export type OwnColour = {
  /** The stored colour, `#RRGGBB` upper case. */
  hex: string;
  /** `classifyHex`'s family. */
  family: HueFamily;
  /** `own.label`: the person chose it; the rules did not, and it replaces nothing. */
  label: "own";
  /** Five checks: crowd, feedback, text, page in light, page in dark. */
  checks: OwnCheck[];
  /** `color-culture-1`, in `CULTURE_FLAGS` order. */
  culture: CultureFlag[];
};

/** A ratio meets its floor only when it is a finite number at or over it (ORV-314 comment 10919). */
export const meetsFloor = (ratio: number, floor: number): boolean =>
  Number.isFinite(ratio) && ratio >= floor;

const floorOf = (fg: string, bg: string): number => {
  const pair = PALETTE_PAIRS.find((p) => p.fg === fg && p.bg === bg);
  if (pair === undefined) throw new Error(`no palette pair ${fg} on ${bg}`);
  return pair.floor;
};
/** `palette-pairs-1`: `brand.ink` on `brand.signature`, and `brand.dot-small` on `surface.canvas`. */
const OWN_TEXT_FLOOR = floorOf("brand.ink", "brand.signature");
const OWN_PAGE_FLOOR = floorOf("brand.dot-small", "surface.canvas");

const OWN_HEX = /^#[0-9A-F]{6}$/;
const MODES: readonly Mode[] = ["light", "dark"];
const digitsOf = (hex: string) => hex.slice(1);

/**
 * `own-colour-checks-1` over a stored colour and the rules' outcome. Null when `hex` is not
 * `^#[0-9A-F]{6}$`: the form is checked before any family or ratio. Never builds a palette, and
 * a failed check keeps the colour. The culture flags are read last and no check reads them.
 */
export function ownColourOf(
  hex: string,
  outcome: Pick<ColorOutcome, "audit" | "neutral" | "canvas">,
): OwnColour | null {
  if (typeof hex !== "string" || !OWN_HEX.test(hex)) return null;
  const family = classifyHex(hex);
  const { audit } = outcome;

  // 1. Crowd: E1's rule, two or more entries of the family, against the audit; not run with no lineup.
  const crowd: OwnCheck =
    audit === null
      ? { id: "crowd", result: "not-run", why: "noLineup" }
      : {
          id: "crowd",
          result: audit.crowded.includes(family) ? "fail" : "pass",
          family,
          entries: audit.entries.filter((entry) => entry.family === family).length,
        };

  // 2. Feedback: E5's families.
  const feedback: OwnCheck = {
    id: "feedback",
    result: FEEDBACK_FAMILIES.includes(family) ? "fail" : "pass",
    family,
  };

  // 3. Text: the better of the two inks on the colour. White only when strictly better, so a tie or
  // a ratio that is not a number keeps the near-black ink.
  const onWhite = contrastRatio(digitsOf(OWN_INKS.light), digitsOf(hex));
  const onDark = contrastRatio(digitsOf(OWN_INKS.dark), digitsOf(hex));
  const ink: Mode = onWhite > onDark ? "light" : "dark";
  const ratio = ink === "light" ? onWhite : onDark;
  const text: OwnCheck = {
    id: "text",
    result: meetsFloor(ratio, OWN_TEXT_FLOOR) ? "pass" : "fail",
    ink,
    inkHex: OWN_INKS[ink],
    ratio,
    floor: OWN_TEXT_FLOOR,
  };

  // 4. Page: the colour as the dot on the curated canvas of the two decisions, once per mode. The
  // canvas does not come from the roles, which the gate empties, so the check runs when gated too.
  const { neutral, canvas } = outcome;
  const pages = MODES.map((mode): OwnCheck => {
    if (neutral === null || canvas === null) {
      return { id: "page", mode, result: "not-run", why: "noCanvas" };
    }
    const canvasHex = surfaceCanvasOf(neutral.value, canvas.value)[mode];
    const pageRatio = contrastRatio(digitsOf(hex), digitsOf(canvasHex));
    return {
      id: "page",
      mode,
      result: meetsFloor(pageRatio, OWN_PAGE_FLOOR) ? "pass" : "fail",
      canvasHex,
      ratio: pageRatio,
      floor: OWN_PAGE_FLOOR,
    };
  });

  return {
    hex,
    family,
    label: "own",
    checks: [crowd, feedback, text, ...pages],
    culture: cultureFlagsOf(hex),
  };
}

/** The nodes a question maps to, in ORV-126 number order (5, then 7). */
const ASK_ORDER = ["competitive-frame", "identity-frame"] as const;

function askedOf(questions: readonly string[]): ColorOutcome["asks"] {
  const asked = new Set<(typeof ASK_ORDER)[number]>();
  for (const question of questions) {
    if (question === "lineup") asked.add("competitive-frame");
    else if (PERSONALITY_AXES.some((axis) => question === `personality.${axis}`)) {
      asked.add("identity-frame");
    }
  }
  return ASK_ORDER.filter((node) => asked.has(node));
}

const SIGNATURE_RULES = COLOR_RULES.filter((rule) =>
  rule.then.some((action) => action.set === "signature"),
);

/**
 * The two families the signature rules name for a personality, the priority 80 one first, or null
 * when the axes the rules read are not all given. ORV-20's own evaluator runs the signature rules
 * with nothing crowded, so exactly the rule of the band and warmth and its fallback fire; no
 * threshold is copied here.
 */
export function colorCandidates(
  personality: BriefFacts["personality"],
): [ChromaticFamily, ChromaticFamily] | null {
  const evaluation = evaluateScope(
    SIGNATURE_RULES,
    { personality, industry: null, audiences: [], avoid: [], crowded: [] },
    ["signature"],
  );
  const fired = SIGNATURE_RULES.filter((rule) => evaluation.fired.includes(rule.id)).sort(
    (a, b) => b.priority - a.priority,
  );
  const families = fired.map(
    (rule) =>
      rule.then.find(
        (action): action is Extract<RuleAction, { set: "signature" }> => action.set === "signature",
      )?.to,
  );
  const [first, second] = families;
  return fired.length === 2 && first !== undefined && second !== undefined ? [first, second] : null;
}

type ColorKey = "signature" | "neutral" | "canvas";

/** A decision `decideColor` made, with the one rule that won it; none without a named rule. */
function decisionOf<K extends ColorKey>(
  result: ColorDecisionResult,
  key: K,
): { value: ColorDecisionValue<K>; rule: string; priority: number } | null {
  const decision = result.evaluation.decisions[key];
  const rule = decision?.rules[0];
  if (decision === undefined || rule === undefined) return null;
  // The value is one the rule's own action set, so it is a member of the key's list.
  return { value: decision.value as ColorDecisionValue<K>, rule, priority: decision.priority };
}

/**
 * What the Colour node shows for a palette result (`color-node-1`, `palette-board-1`): each
 * decision with its winning rule, the questions by node, why the signature is open, and the
 * palette's roles and checks. A decision shows on a resolved or needs-input result, and on one
 * gated by a failed check, which keeps the decisions as words and shows no role value; a conflicted
 * or invalid rule set with no failed check shows none and says so. Never a value the rules did not give.
 */
export function colorOutcome(result: ColorPaletteResult, axes: ColorAxes | null): ColorOutcome {
  const gated = result.failedChecks.length > 0;
  const shows = gated || result.status === "resolved" || result.status === "needs-input";
  const signature = shows ? decisionOf(result, "signature") : null;
  const neutral = shows ? decisionOf(result, "neutral") : null;
  const canvas = shows ? decisionOf(result, "canvas") : null;
  let signatureOpen: ColorOutcome["signatureOpen"] = null;
  if ((result.status === "needs-input" || gated) && signature === null) {
    if (result.questions.includes("lineup")) {
      signatureOpen = { why: "waitsForLineup" };
    } else if (axes !== null && result.audit !== null) {
      const pair = colorCandidates(axes);
      if (pair !== null) signatureOpen = { why: "bothCrowded", first: pair[0], second: pair[1] };
    }
  }
  const made = [signature, neutral, canvas].filter((d) => d !== null).length as 0 | 1 | 2 | 3;
  const fallback = signature !== null && signature.priority !== SIGNATURE_PRIORITY;
  const roles = shows ? result.roles : {};
  const signatureLight = roles["brand.signature"]?.light;
  return {
    status: result.status,
    signature:
      signature === null
        ? null
        : {
            value: signature.value,
            rule: signature.rule,
            because: fallback ? "fallback" : "signature",
            preferred: fallback ? (colorCandidates(axes ?? {})?.[0] ?? null) : null,
          },
    neutral: neutral === null ? null : { value: neutral.value, rule: neutral.rule },
    canvas: canvas === null ? null : { value: canvas.value, rule: canvas.rule },
    signatureOpen,
    asks: askedOf(result.questions),
    notDecided: !gated && (result.status === "conflicted" || result.status === "invalid"),
    gated,
    roles,
    checks: result.checks,
    failedChecks: result.failedChecks,
    axes,
    audit: result.audit,
    decided: made,
    fingerprint: result.fingerprint,
    signatureCulture: signatureLight === undefined ? [] : cultureFlagsOf(signatureLight),
    own: null,
  };
}

/**
 * The colour of a project from its stored entries: the palette built from the personality axes of
 * the newest given `identity-frame` entry and the stored lineup. A skip or no entry passes no axis,
 * and the rules ask (`personality-given-1`). The one call of the palette outside tests. Stored
 * entries passed `storedEntrySchema`, so the palette's input check cannot throw on them. The
 * owner's colour (`own-colour-1`) is checked from the palette's result and changes nothing in it.
 */
export function colorOf(newest: NewestByNode): ColorOutcome {
  const entry = newest["identity-frame"];
  const given = entry?.kind === "given" ? entry : null;
  const lineup = newest["competitive-frame"]?.payload.lineup ?? null;
  const result = buildColorPalette({
    facts: { personality: given?.payload.axes ?? {}, industry: null, audiences: [], avoid: [] },
    lineup,
  });
  const axes: ColorAxes | null =
    given === null
      ? null
      : {
          expressive: given.payload.axes.expressive,
          warm: given.payload.axes.warm,
          premium: given.payload.axes.premium,
        };
  const outcome = colorOutcome(result, axes);
  // The owner's colour is judged after the palette is built and never passed to it (`own-colour-1`).
  const own = newest.color?.payload.hex;
  return own === undefined ? outcome : { ...outcome, own: ownColourOf(own, outcome) };
}

/** The colour a brand goes on with before the person settles one (`colour-carry-1`). */
export type CarriedColour = {
  from: "own" | "rules" | "candidate";
  family: HueFamily;
  /** The light value; null when a failed palette check keeps every value back. */
  hex: string | null;
  /** False only for a candidate, which no competitor's colour was compared with. */
  compared: boolean;
  /** The family a logo is drawn in until ORV-364: never an own colour. Null draws black on white. */
  picture: SignatureFamily | null;
};

/**
 * `colour-carry-1` (ORV-368 tech notes section 6), first match: the person's own colour, for the
 * board; the signature the rules decided against the competitors' colours; with no competitors'
 * colours, the first of the personality's two candidates; none when both are crowded.
 */
export function colourCarryOf(
  outcome: Pick<ColorOutcome, "own" | "signature" | "roles" | "audit" | "axes">,
): CarriedColour | null {
  const { own, signature, roles, audit, axes } = outcome;
  const candidate =
    signature === null && audit === null && axes !== null
      ? (colorCandidates(axes)?.[0] ?? null)
      : null;
  // The candidates are the families the signature rules name, which are the signature's own list.
  const picture = (signature?.value ?? candidate) as SignatureFamily | null;
  if (own !== null) {
    return { from: "own", family: own.family, hex: own.hex, compared: true, picture };
  }
  if (picture === null) return null;
  if (signature !== null) {
    const hex = roles["brand.signature"]?.light ?? null;
    return { from: "rules", family: picture, hex, compared: true, picture };
  }
  const hex = COLOR_SWATCHES.signature[picture]["brand.signature"]?.light ?? null;
  return { from: "candidate", family: picture, hex, compared: false, picture };
}

/** One row of the lineup editor, as the person typed it. */
export type LineupRow = { name: string; hex: string };

/** The bound of a competitor's name, in code points (`lineupSchema`). */
const LINEUP_NAME_MAX = 60;

/** `row` is the index in the rows the person has, empty rows counted, from 0. */
export type LineupRowProblem =
  | { kind: "lineupRequired" }
  | { kind: "rowIncomplete"; row: number; field: "name" | "hex" }
  | { kind: "hexInvalid"; row: number }
  | { kind: "nameRepeated"; row: number }
  | { kind: "tooLong"; row: number; max: typeof LINEUP_NAME_MAX }
  /** More rows than the lineup holds; the editor does not offer a row past twenty. */
  | { kind: "lineupMax" };

/** The order the editor shows the lines in (`lineup-input-1`): the first problem is the first shown. */
const PROBLEM_ORDER: Record<LineupRowProblem["kind"], number> = {
  lineupRequired: 0,
  rowIncomplete: 1,
  hexInvalid: 2,
  nameRepeated: 3,
  tooLong: 4,
  lineupMax: 5,
};

const LINEUP_FIELD = /^payload\.lineup\.(\d+)\.(name|hex)$/;

/**
 * The checks of the lineup editor (`lineup-input-1`), before any call: a row with both fields empty
 * after the trim is dropped; a row with one empty field is incomplete, and the check stops there;
 * with no row left a lineup is required; else the engine's own `checkEntry` runs and each of its
 * problems goes back to the row the person typed it in. Problems carry a kind and a row, never a
 * name or a colour. The project id is the caller's: a value that is no UUID is a bug, not input.
 */
export function checkLineupRows(
  rows: readonly LineupRow[],
  projectId: string,
):
  | { ok: true; request: Extract<EntryRequest, { node: "competitive-frame" }> }
  | { ok: false; problems: LineupRowProblem[] } {
  const kept = rows
    .map((row, at) => ({ at, name: row.name.trim(), hex: row.hex.trim() }))
    .filter((row) => row.name !== "" || row.hex !== "");
  if (kept.length === 0) return { ok: false, problems: [{ kind: "lineupRequired" }] };
  const incomplete = kept.flatMap((row): LineupRowProblem[] =>
    row.name === ""
      ? [{ kind: "rowIncomplete", row: row.at, field: "name" }]
      : row.hex === ""
        ? [{ kind: "rowIncomplete", row: row.at, field: "hex" }]
        : [],
  );
  if (incomplete.length > 0) return { ok: false, problems: incomplete };

  const checked = checkEntry({
    projectId,
    node: "competitive-frame",
    kind: "lineup",
    payload: { lineup: kept.map(({ name, hex }) => ({ name, hex })) },
  });
  if (checked.ok) {
    const { entry } = checked;
    if (entry.node !== "competitive-frame") throw new Error("checkLineupRows: not a lineup entry");
    return {
      ok: true,
      request: { node: entry.node, kind: entry.kind, payload: entry.payload },
    };
  }

  const problems: LineupRowProblem[] = [];
  for (const problem of checked.problems) {
    if (problem.path === "projectId") throw new Error("checkLineupRows: the project id is no UUID");
    if (problem.path === "payload.lineup") {
      problems.push({ kind: "lineupMax" });
      continue;
    }
    const field = LINEUP_FIELD.exec(problem.path);
    const row = kept[Number(field?.[1])]?.at;
    if (field === null || row === undefined) continue;
    if (field[2] === "hex") {
      // A row that reaches the check has a colour, so any problem on it is a form problem.
      problems.push({ kind: "hexInvalid", row });
    } else if (problem.kind === "too-long") {
      problems.push({ kind: "tooLong", row, max: LINEUP_NAME_MAX });
    } else if (problem.kind === "required") {
      problems.push({ kind: "rowIncomplete", row, field: "name" });
    } else {
      problems.push({ kind: "nameRepeated", row });
    }
  }
  // The sort is stable and the check lists one kind of problem in row order, so rows stay in order.
  problems.sort((a, b) => PROBLEM_ORDER[a.kind] - PROBLEM_ORDER[b.kind]);
  return { ok: false, problems };
}

/**
 * F3 (ADR 0023, `lineup-change-1`): true when `next` holds the same entries as `stored`, in the same
 * order, each name and colour equal as `checkEntry` gives them (names trimmed, colours upper case).
 * A name that differs only in case is a change, and so is another order. False with no stored lineup.
 */
export function sameLineup(
  next: readonly LineupEntry[],
  stored: readonly LineupEntry[] | null,
): boolean {
  return (
    stored !== null &&
    next.length === stored.length &&
    next.every((row, at) => row.name === stored[at]?.name && row.hex === stored[at]?.hex)
  );
}

/**
 * The owner's colour field's check before any call (`own-colour-1`, design B3): the text trimmed,
 * then `checkEntry`. Every problem is `hexInvalid`, with no value in it. The project id is the
 * caller's: a value that is no UUID is a bug, not input.
 */
export function checkOwnHex(
  text: string,
  projectId: string,
):
  | { ok: true; request: Extract<EntryRequest, { node: "color" }> }
  | { ok: false; problem: "hexInvalid" } {
  const checked = checkEntry({
    projectId,
    node: "color",
    kind: "own",
    payload: { hex: text.trim() },
  });
  if (checked.ok) {
    const { entry } = checked;
    if (entry.node !== "color") throw new Error("checkOwnHex: not an own colour entry");
    return { ok: true, request: { node: entry.node, kind: entry.kind, payload: entry.payload } };
  }
  if (checked.problems.some((problem) => problem.path === "projectId")) {
    throw new Error("checkOwnHex: the project id is no UUID");
  }
  return { ok: false, problem: "hexInvalid" };
}

/**
 * The curated family list (`typography-families-1`), the one home of every typeface the typography
 * rule can name. A family is listed only with its licence and the path of the licence text in the
 * repo, from the repo root. The list is data: the engine reads no file, and a test reads each path.
 * Nothing is imported from `suggest.ts`.
 */
export const TYPOGRAPHY_FAMILIES = [
  {
    id: "sarabun",
    family: "Sarabun",
    script: "thai",
    style: "looped",
    roles: ["reading"],
    licence: "OFL-1.1",
    licenceName: "SIL Open Font License 1.1",
    licenceFile: "packages/design-system/src/tokens/fonts/LICENSE-sarabun.txt",
  },
  {
    id: "anuphan",
    family: "Anuphan",
    script: "thai",
    style: "loopless",
    roles: ["display"],
    licence: "OFL-1.1",
    licenceName: "SIL Open Font License 1.1",
    licenceFile: "packages/design-system/src/tokens/fonts/LICENSE-anuphan.txt",
  },
  {
    id: "inter",
    family: "Inter",
    script: "latin",
    style: "latinSans",
    roles: ["reading", "display"],
    licence: "OFL-1.1",
    licenceName: "SIL Open Font License 1.1",
    licenceFile: "packages/design-system/src/tokens/fonts/LICENSE-inter.txt",
  },
] as const;

/** A family as the view shows it; the words around it stay keys the view resolves. */
export type Face = {
  id: (typeof TYPOGRAPHY_FAMILIES)[number]["id"];
  /** Shown as written, in both languages. */
  family: string;
  /** A key of `business.typography.style.*`. */
  style: "looped" | "loopless" | "latinSans";
  /** The licence name, shown as written, in both languages. */
  licence: string;
  /** The reason of the role: the Thai reading and display families only. */
  because: "reading" | "display" | null;
};

export type TypographyOutcome = { reading: Face[]; display: Face[]; pairing: boolean };

/** The scripts each answer names (`typography-node-1`), Thai first. */
const SCRIPTS_OF: Record<TypographyScripts, ReadonlyArray<"thai" | "latin">> = {
  "thai-latin": ["thai", "latin"],
  thai: ["thai"],
  latin: ["latin"],
};

function facesFor(scripts: TypographyScripts, role: "reading" | "display"): Face[] {
  // The families are listed Thai first, so each script's families come out in the answer's order.
  return SCRIPTS_OF[scripts].flatMap((script) =>
    TYPOGRAPHY_FAMILIES.filter(
      (family) => family.script === script && (family.roles as readonly string[]).includes(role),
    ).map((family): Face => ({
      id: family.id,
      family: family.family,
      style: family.style,
      licence: family.licenceName,
      because: family.script === "thai" ? role : null,
    })),
  );
}

/**
 * `typography-node-1`: for each role, the families whose script the answer names and whose role
 * matches, Thai first, then Latin. No axis is read and nothing is stored; null with no answer.
 */
export function typographyOf(scripts: TypographyScripts | null): TypographyOutcome | null {
  if (scripts === null) return null;
  return {
    reading: facesFor(scripts, "reading"),
    display: facesFor(scripts, "display"),
    pairing: scripts === "thai-latin",
  };
}

/** A name is long when it counts more than this many grapheme clusters (`name-length-1`; ours). */
export const LONG_NAME_OVER = 12;

// The locale is fixed so the count never follows the page's language; grapheme rules do not depend on it.
const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });

/**
 * `name-length-1`: the name with every white space character removed, counted in grapheme
 * clusters, so a Thai consonant with its vowel and tone marks counts once.
 */
export const nameLength = (name: string): number =>
  [...graphemes.segment(name.replace(/\s/gu, ""))].length;

export const isLongName = (name: string): boolean => nameLength(name) > LONG_NAME_OVER;

export type LogoTypeOutcome = {
  type: "wordmark" | "symbol-plus-name";
  /** The reasons that hold, in the order of `logo-type-1`. */
  reasons: Array<"longName" | "appIcon" | "book" | "wordmark">;
  rule: "logo-type-1";
  /** The working name as stored, quoted in the name length line. */
  name: string;
  /** The count of `name-length-1`. */
  length: number;
  max: typeof LONG_NAME_OVER;
};

/**
 * `logo-type-1`: emphasise the name by default, and a symbol needs a reason. No name gives no
 * decision (the marks block the node then). One or both of a long name and the answer yes give a
 * symbol plus name with each reason that holds; neither, with the answer no, gives a wordmark;
 * neither with no answer gives null and the node asks. Nothing is stored. `"book"` is no answer of a
 * person's: it is the stand-in of `draft-values-1`, a symbol because the Brand Book and an app icon
 * use one; a long name keeps its own reason alone.
 */
export function logoTypeOf(
  name: string | null,
  appIcon: boolean | "book" | null,
): LogoTypeOutcome | null {
  if (name === null) return null;
  const length = nameLength(name);
  const reasons: LogoTypeOutcome["reasons"] = [];
  if (length > LONG_NAME_OVER) reasons.push("longName");
  if (appIcon === true) reasons.push("appIcon");
  // Review S10: the answer no gives a long name a symbol too, so `book` would promise what it cannot.
  if (appIcon === "book" && reasons.length === 0) reasons.push("book");
  const quoted = { rule: "logo-type-1", name, length, max: LONG_NAME_OVER } as const;
  if (reasons.length > 0) return { type: "symbol-plus-name", reasons, ...quoted };
  if (appIcon === false) return { type: "wordmark", reasons: ["wordmark"], ...quoted };
  return null;
}

/** What each expression node decides, from the stored entries. */
export type ExpressionOutcomes = {
  color: ColorOutcome;
  typography: TypographyOutcome | null;
  logoType: LogoTypeOutcome | null;
};

export function expressionOf(newest: NewestByNode): ExpressionOutcomes {
  return {
    color: colorOf(newest),
    typography: typographyOf(newest.typography?.payload.scripts ?? null),
    logoType: logoTypeOf(
      newest.name?.payload.name ?? null,
      newest["logo-type"]?.payload.appIcon ?? null,
    ),
  };
}
