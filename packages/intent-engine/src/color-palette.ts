import { z } from "zod";
import { classifyHex, type HueFamily } from "./color-audit";
import { COLOR_KNOWLEDGE_IDS } from "./color-knowledge";
import {
  COLOR_RULES,
  decideColor,
  parseColorInput,
  type ColorDecisionResult,
  type ColorInput,
} from "./color-rules";
import { contrastRatio } from "./measures/page";
import { fingerprintOf } from "./resolver";
import {
  COLOR_DECISIONS,
  deepFreeze,
  type ColorDecisionKey,
  type ColorDecisionValue,
  type RuleSetIssue,
} from "./rules";

/**
 * The color node's palette (ORV-125, slice B of ORV-20, ADR 0017 and ADR 0021). Rule-based, not
 * AI: the three decisions of `decideColor` pick a curated swatch set each, the trace of every role
 * is carried down from the decisions, and seven checks gate the result. Every hex comes from the
 * curated `COLOR_SWATCHES`; none is generated. Same input, same output, fingerprint included.
 * No model is called here.
 */

const SIGNATURE_ROLES = [
  "brand.signature",
  "brand.ink",
  "brand.dot-small",
  "text.brand",
  "text.link",
  "text.link-hover",
  "action.primary",
  "action.primary-hover",
  "action.primary-press",
  "action.primary-disabled",
  "text.on-action",
  "selection.bg",
  "selection.fg",
  "surface.selected",
  "focus.ring",
] as const;

const NEUTRAL_ROLES = [
  "surface.canvas",
  "surface.card",
  "surface.raised",
  "surface.sunken",
  "surface.hover",
  "surface.disabled",
  "surface.inverse",
  "text.primary",
  "text.secondary",
  "text.tertiary",
  "text.placeholder",
  "text.disabled",
  "text.on-inverse",
  "text.on-inverse-secondary",
  "border.control",
  "border.control-hover",
  "border.subtle",
  "border.strong",
  "border.card",
  "border.disabled",
] as const;

type SignatureRole = (typeof SIGNATURE_ROLES)[number];
type NeutralRole = (typeof NEUTRAL_ROLES)[number];
type SignatureValue = (typeof COLOR_DECISIONS.signature)[number];
type NeutralValue = (typeof COLOR_DECISIONS.neutral)[number];

/** The 35 roles the node sets (`palette-roles-1`): the signature set's 15, then the neutral set's 20. */
export const PALETTE_ROLES: readonly string[] = deepFreeze([...SIGNATURE_ROLES, ...NEUTRAL_ROLES]);

export type SwatchValue = { light: string; dark: string };

/** `swatch-sets-1`. `soft` has no roles; `bright` holds the light `surface.canvas` only. */
export type Swatches = {
  signature: Record<SignatureValue, Record<SignatureRole, SwatchValue>>;
  neutral: Record<NeutralValue, Record<NeutralRole, SwatchValue>>;
  canvas: { soft: Record<string, never>; bright: { "surface.canvas": { light: string } } };
};

// Curated values, ORV-125 tech notes section 2. Each row is `[lightA, darkA, lightB, darkB, ...]`
// in the order of the decision's values (`COLOR_DECISIONS`).
const SIGNATURE_CELLS: Record<SignatureRole, readonly string[]> = {
  "brand.signature": ["#D9F66F", "#D9F66F", "#45C3ED", "#45C3ED", "#B0247E", "#E87BC0"],
  "brand.ink": ["#16151D", "#16151D", "#16151D", "#16151D", "#FFFFFF", "#16151D"],
  "brand.dot-small": ["#5E7A0C", "#D9F66F", "#0D7091", "#45C3ED", "#B0247E", "#E87BC0"],
  "text.brand": ["#4A6108", "#D9F66F", "#0A5E7B", "#45C3ED", "#9A1F6E", "#E87BC0"],
  "text.link": ["#6B22B0", "#C49AF2", "#8A135D", "#F5A6D7", "#075169", "#84D1EB"],
  "text.link-hover": ["#3F1366", "#D3B6F7", "#5E0B3F", "#F8C2E3", "#043749", "#ADE0F1"],
  "action.primary": ["#7A22C7", "#B07FEE", "#A3196F", "#F28BCB", "#0A627F", "#5FC2E3"],
  "action.primary-hover": ["#6B22B0", "#C49AF2", "#8A135D", "#F5A6D7", "#075169", "#84D1EB"],
  "action.primary-press": ["#3F1366", "#9A63E0", "#5E0B3F", "#E46FB8", "#043749", "#35ACD4"],
  "action.primary-disabled": ["#C6C5CC", "#2B2A36", "#CDC3C9", "#2F2A2D", "#C3C9CB", "#262C2E"],
  "text.on-action": ["#FFFFFF", "#16151D", "#FFFFFF", "#16151D", "#FFFFFF", "#16151D"],
  "selection.bg": ["#F4EEFD", "#2A2140", "#FCEDF6", "#3A1830", "#E9F6F9", "#102F37"],
  "selection.fg": ["#6B22B0", "#B07FEE", "#8A135D", "#F28BCB", "#075169", "#5FC2E3"],
  "surface.selected": ["#F4EEFD", "#2A2140", "#FCEDF6", "#3A1830", "#E9F6F9", "#102F37"],
  "focus.ring": ["#7A22C7", "#B07FEE", "#A3196F", "#F28BCB", "#0A627F", "#5FC2E3"],
};

const NEUTRAL_CELLS: Record<NeutralRole, readonly string[]> = {
  "surface.canvas": ["#F3F5F8", "#111827", "#F4F4F0", "#16151D", "#F6F3EE", "#1C1915"],
  "surface.card": ["#FFFFFF", "#1A2230", "#FFFFFF", "#1E1D26", "#FFFFFF", "#25211C"],
  "surface.raised": ["#FAFBFC", "#1A2230", "#FCFCFA", "#1E1D26", "#FCFBF8", "#25211C"],
  "surface.sunken": ["#EEF1F5", "#070A10", "#F2F1EC", "#060509", "#F1ECE4", "#0A0806"],
  "surface.hover": ["#EEF1F5", "#263040", "#F2F1EC", "#2B2A36", "#F1ECE4", "#332E27"],
  "surface.disabled": ["#DFE3EA", "#263040", "#E3E2DC", "#2B2A36", "#E5DED3", "#332E27"],
  "surface.inverse": ["#111827", "#F3F5F8", "#16151D", "#F4F4F0", "#1C1915", "#F6F3EE"],
  "text.primary": ["#111827", "#F1F3F7", "#16151D", "#F2F1EC", "#1C1915", "#F4F0EA"],
  "text.secondary": ["#4B5563", "#A3AAB6", "#5B5A66", "#A9A7B3", "#5E5850", "#ADA59A"],
  "text.tertiary": ["#4B5563", "#A3AAB6", "#5B5A66", "#A9A7B3", "#5E5850", "#ADA59A"],
  "text.placeholder": ["#4B5563", "#A3AAB6", "#5B5A66", "#A9A7B3", "#5E5850", "#ADA59A"],
  "text.disabled": ["#8A919C", "#7E8693", "#85838F", "#85838F", "#8C857B", "#888072"],
  "text.on-inverse": ["#F3F5F8", "#111827", "#F2F1EC", "#16151D", "#F6F3EE", "#1C1915"],
  "text.on-inverse-secondary": ["#A3AAB6", "#4B5563", "#A9A7B3", "#5B5A66", "#ADA59A", "#5E5850"],
  "border.control": ["#7E8693", "#7E8693", "#85838F", "#85838F", "#888072", "#888072"],
  "border.control-hover": ["#4B5563", "#A3AAB6", "#5B5A66", "#A9A7B3", "#5E5850", "#ADA59A"],
  "border.subtle": ["#DFE3EA", "#263040", "#E3E2DC", "#2B2A36", "#E5DED3", "#332E27"],
  "border.strong": ["#111827", "#F1F3F7", "#16151D", "#F2F1EC", "#1C1915", "#F4F0EA"],
  "border.card": ["transparent", "#263040", "transparent", "#2B2A36", "transparent", "#332E27"],
  "border.disabled": ["#DFE3EA", "#263040", "#E3E2DC", "#2B2A36", "#E5DED3", "#332E27"],
};

function setsOf<Value extends string, Role extends string>(
  values: readonly Value[],
  cells: Record<Role, readonly string[]>,
): Record<Value, Record<Role, SwatchValue>> {
  const roles = Object.keys(cells) as Role[];
  // A row is positional: a leftover or a missing cell would be ignored, so a wrong length fails at load.
  for (const role of roles) {
    if (cells[role].length !== values.length * 2) {
      throw new Error(`${role} holds ${cells[role].length} cells for ${values.length} sets.`);
    }
  }
  return Object.fromEntries(
    values.map((value, index) => [
      value,
      Object.fromEntries(
        roles.map((role) => [
          role,
          { light: cells[role][index * 2] as string, dark: cells[role][index * 2 + 1] as string },
        ]),
      ),
    ]),
  ) as Record<Value, Record<Role, SwatchValue>>;
}

export const COLOR_SWATCHES: Swatches = deepFreeze({
  signature: setsOf(COLOR_DECISIONS.signature, SIGNATURE_CELLS),
  neutral: setsOf(COLOR_DECISIONS.neutral, NEUTRAL_CELLS),
  canvas: { soft: {}, bright: { "surface.canvas": { light: "#FFFFFF" } } },
});

const hexValue = z.string().regex(/^#[0-9A-F]{6}$/, "Use #RRGGBB in upper case.");
const roleSchema = (light: z.ZodType<string>) => z.object({ light, dark: hexValue }).strict();
const setSchema = (roles: readonly string[]) =>
  z
    .object(
      Object.fromEntries(
        roles.map((role) => [
          role,
          // Only the light `border.card` is not a hex: the contract's own `transparent`.
          roleSchema(role === "border.card" ? z.literal("transparent") : hexValue),
        ]),
      ),
    )
    .strict();
const bySet = (values: readonly string[], schema: z.ZodType) =>
  z.object(Object.fromEntries(values.map((value) => [value, schema]))).strict();

type Mode = "light" | "dark";
const MODES: readonly Mode[] = ["light", "dark"];

/** `palette-output-1`: the shape of `swatch-sets-1`, never the family or the contrast of a value. */
const swatchesSchema = z
  .object({
    signature: bySet(COLOR_DECISIONS.signature, setSchema(SIGNATURE_ROLES)),
    neutral: bySet(COLOR_DECISIONS.neutral, setSchema(NEUTRAL_ROLES)),
    canvas: z
      .object({
        soft: z.object({}).strict(),
        bright: z.object({ "surface.canvas": z.object({ light: hexValue }).strict() }).strict(),
      })
      .strict(),
  })
  .strict()
  .superRefine((swatches, ctx) => {
    const sets = swatches.signature as Record<string, Record<string, SwatchValue>>;
    for (const [name, set] of Object.entries(sets)) {
      for (const mode of MODES) {
        if (set["focus.ring"]?.[mode] !== set["action.primary"]?.[mode]) {
          ctx.addIssue({
            code: "custom",
            path: ["signature", name, "focus.ring", mode],
            message: "focus.ring takes the set's action.primary value.",
          });
        }
        if (set["selection.bg"]?.[mode] !== set["surface.selected"]?.[mode]) {
          ctx.addIssue({
            code: "custom",
            path: ["signature", name, "selection.bg", mode],
            message: "selection.bg takes the set's surface.selected value.",
          });
        }
      }
    }
  });

export type ColorPaletteInput = ColorInput & { swatches?: Swatches };

export type PaletteRole = {
  light: string;
  dark: string;
  /** The decisions the role came from. */
  decisions: ColorDecisionKey[];
  /** Sorted union of those decisions' rule ids. */
  rules: string[];
  /** Sorted union of those decisions' knowledge ids. */
  because: string[];
};

/** A path the node leaves at the contract value, with why. `feedback` stands for the whole group. */
export type ContractRole = { because: string[] };

const CONTRACT_ROLE_PATHS = [
  "feedback",
  "action.destructive",
  "action.destructive-hover",
  "action.destructive-press",
  "text.on-destructive",
  "border.error",
] as const;

export type PalettePair = { fg: string; bg: string; floor: number };

/**
 * `palette-pairs-1`: the pairs of the E0-5 contrast contract whose two sides are both palette
 * roles, at the higher floor where two rules meet. The design system's test keeps this copy equal
 * to `semanticPairs` (row 32).
 */
export const PALETTE_PAIRS: readonly PalettePair[] = deepFreeze([
  { fg: "text.primary", bg: "surface.canvas", floor: 4.5 },
  { fg: "text.primary", bg: "surface.card", floor: 4.5 },
  { fg: "text.primary", bg: "surface.raised", floor: 4.5 },
  { fg: "text.primary", bg: "surface.sunken", floor: 4.5 },
  { fg: "text.primary", bg: "surface.hover", floor: 4.5 },
  { fg: "text.primary", bg: "surface.selected", floor: 4.5 },
  { fg: "text.secondary", bg: "surface.canvas", floor: 4.5 },
  { fg: "text.secondary", bg: "surface.card", floor: 4.5 },
  { fg: "text.secondary", bg: "surface.raised", floor: 4.5 },
  { fg: "text.secondary", bg: "surface.sunken", floor: 4.5 },
  { fg: "text.secondary", bg: "surface.hover", floor: 4.5 },
  { fg: "text.secondary", bg: "surface.selected", floor: 4.5 },
  { fg: "text.tertiary", bg: "surface.canvas", floor: 4.5 },
  { fg: "text.tertiary", bg: "surface.card", floor: 4.5 },
  { fg: "text.placeholder", bg: "surface.canvas", floor: 4.5 },
  { fg: "text.placeholder", bg: "surface.card", floor: 4.5 },
  { fg: "text.link", bg: "surface.canvas", floor: 4.5 },
  { fg: "text.link", bg: "surface.card", floor: 4.5 },
  { fg: "text.link-hover", bg: "surface.canvas", floor: 4.5 },
  { fg: "text.link-hover", bg: "surface.card", floor: 4.5 },
  { fg: "text.brand", bg: "surface.canvas", floor: 4.5 },
  { fg: "text.brand", bg: "surface.card", floor: 4.5 },
  { fg: "text.on-action", bg: "action.primary", floor: 4.5 },
  { fg: "text.on-action", bg: "action.primary-hover", floor: 4.5 },
  { fg: "text.on-action", bg: "action.primary-press", floor: 4.5 },
  { fg: "text.on-inverse", bg: "surface.inverse", floor: 4.5 },
  { fg: "selection.fg", bg: "selection.bg", floor: 4.5 },
  { fg: "brand.ink", bg: "brand.signature", floor: 4.5 },
  { fg: "brand.dot-small", bg: "surface.canvas", floor: 3 },
  { fg: "action.primary", bg: "surface.canvas", floor: 3 },
  { fg: "action.primary", bg: "surface.card", floor: 3 },
  { fg: "border.control", bg: "surface.canvas", floor: 3 },
  { fg: "border.control", bg: "surface.card", floor: 3 },
  { fg: "border.control-hover", bg: "surface.canvas", floor: 3 },
  { fg: "border.control-hover", bg: "surface.card", floor: 3 },
  { fg: "border.strong", bg: "surface.canvas", floor: 3 },
  { fg: "border.strong", bg: "surface.card", floor: 3 },
  { fg: "focus.ring", bg: "surface.canvas", floor: 3 },
  { fg: "focus.ring", bg: "surface.card", floor: 3 },
  { fg: "focus.ring", bg: "surface.raised", floor: 3 },
  { fg: "focus.ring", bg: "surface.sunken", floor: 3 },
  { fg: "focus.ring", bg: "surface.hover", floor: 3 },
  { fg: "focus.ring", bg: "selection.bg", floor: 3 },
  { fg: "text.on-inverse-secondary", bg: "surface.inverse", floor: 4.5 },
]);

export const PALETTE_CHECK_IDS = ["E1", "E2", "E3", "E4", "E5", "E7", "E8"] as const;
export type PaletteCheckId = (typeof PALETTE_CHECK_IDS)[number];

export type PairFailure = {
  fg: string;
  bg: string;
  mode: Mode;
  fgHex: string;
  bgHex: string;
  ratio: number;
  floor: number;
};

/** What a failed check names (`palette-checks-1`, last column). */
export type PaletteFailure =
  | { family: HueFamily; entries: number }
  | { first: string; second: string }
  | { item: string }
  | { key: ColorDecisionKey; role?: string }
  | { mode: Mode; hex: string; family: HueFamily }
  | PairFailure;

export type PaletteCheck = {
  id: PaletteCheckId;
  result: "pass" | "fail" | "not-run";
  /** What the check counted. Each check counts its own unit; `palette-checks-1` says which. */
  judged: number;
  failures: PaletteFailure[];
};

export type ColorPaletteResult = ColorDecisionResult & {
  /** Keyed by role path. Empty when a check failed: a failed palette carries no value to show. */
  roles: Record<string, PaletteRole>;
  contractRoles: Record<string, ContractRole>;
  checks: PaletteCheck[];
  /** The ids of the failed checks, in check order. */
  failedChecks: PaletteCheckId[];
};

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const unionSorted = (lists: readonly (readonly string[])[]) =>
  [...new Set(lists.flat())].sort(byText);
const oneOf = <T extends string>(values: readonly T[], value: string): value is T =>
  (values as readonly string[]).includes(value);

const SIGNATURE_ROLE_SET: ReadonlySet<string> = new Set(SIGNATURE_ROLES);
const ACTION_FUNCTIONAL = "color.action-is-functional";
const SEMANTICS_SEPARATE = "color.semantics-separate";
const isActionRole = (path: string) => path.startsWith("action.") || path === "focus.ring";

type Decisions = ColorDecisionResult["evaluation"]["decisions"];

/**
 * The curated `surface.canvas` of a neutral and a canvas decision (`swatch-sets-1`): the neutral
 * set's, with the bright canvas's light value in place of the neutral's light one. The one home of
 * that rule: `rolesOf` and the owner's colour checks both read it.
 */
export function surfaceCanvasOf(
  neutral: ColorDecisionValue<"neutral">,
  canvas: ColorDecisionValue<"canvas">,
  swatches: Swatches = COLOR_SWATCHES,
): SwatchValue {
  const { light, dark } = swatches.neutral[neutral]["surface.canvas"];
  return {
    light: canvas === "bright" ? swatches.canvas.bright["surface.canvas"].light : light,
    dark,
  };
}

/** `swatch-sets-1`: a role is present only when every decision it reads has been made. */
function rolesOf(decisions: Decisions, swatches: Swatches): Record<string, PaletteRole> {
  const signature = decisions.signature;
  const neutral = decisions.neutral;
  const canvas = decisions.canvas;
  const signatureSet =
    signature !== undefined && oneOf(COLOR_DECISIONS.signature, signature.value)
      ? swatches.signature[signature.value]
      : undefined;
  const neutralValue =
    neutral !== undefined && oneOf(COLOR_DECISIONS.neutral, neutral.value)
      ? neutral.value
      : undefined;
  const neutralSet = neutralValue === undefined ? undefined : swatches.neutral[neutralValue];

  const roles: Record<string, PaletteRole> = {};
  for (const path of PALETTE_ROLES) {
    let light: string;
    let dark: string;
    let keys: ColorDecisionKey[];
    if (SIGNATURE_ROLE_SET.has(path)) {
      const value = signatureSet?.[path as SignatureRole];
      if (value === undefined) continue;
      ({ light, dark } = value);
      keys = ["signature"];
    } else {
      const value = neutralSet?.[path as NeutralRole];
      if (value === undefined) continue;
      ({ light, dark } = value);
      keys = ["neutral"];
      if (path === "surface.canvas") {
        if (canvas === undefined || neutralValue === undefined) continue;
        ({ light, dark } = surfaceCanvasOf(
          neutralValue,
          canvas.value === "bright" ? "bright" : "soft",
          swatches,
        ));
        keys = ["canvas", "neutral"];
      }
    }
    const used = keys.map((key) => decisions[key]);
    roles[path] = {
      light,
      dark,
      decisions: keys,
      rules: unionSorted(used.map((d) => d?.rules ?? [])),
      because: unionSorted([
        ...used.map((d) => d?.because ?? []),
        ...(isActionRole(path) ? [[ACTION_FUNCTIONAL]] : []),
      ]),
    };
  }
  return roles;
}

const contractRoles = (): Record<string, ContractRole> =>
  Object.fromEntries(CONTRACT_ROLE_PATHS.map((path) => [path, { because: [SEMANTICS_SEPARATE] }]));

type Core = {
  decided: ColorDecisionResult;
  roles: Record<string, PaletteRole>;
  contractRoles: Record<string, ContractRole>;
};

const coreOf = (input: ColorInput, swatches: Swatches): Core => {
  const decided = decideColor(input);
  return {
    decided,
    roles: rolesOf(decided.evaluation.decisions, swatches),
    contractRoles: contractRoles(),
  };
};

const hexDigits = (hex: string) => hex.slice(1);
const outcome = (judged: number, failures: PaletteFailure[]) => ({
  result: failures.length > 0 ? ("fail" as const) : ("pass" as const),
  judged,
  failures,
});

/** E7 and E8: one contract pair family at one floor, in both modes. */
function pairCheck(
  id: "E7" | "E8",
  floor: number,
  roles: Record<string, PaletteRole>,
): PaletteCheck {
  const failures: PairFailure[] = [];
  let judged = 0;
  for (const pair of PALETTE_PAIRS) {
    const fg = roles[pair.fg];
    const bg = roles[pair.bg];
    if (pair.floor !== floor || fg === undefined || bg === undefined) continue;
    for (const mode of MODES) {
      judged += 1;
      const ratio = contrastRatio(hexDigits(fg[mode]), hexDigits(bg[mode]));
      // A ratio that is not a number is a failure: `NaN < floor` is false (`engine-bounds-1`).
      if (!Number.isFinite(ratio) || ratio < floor) {
        failures.push({
          fg: pair.fg,
          bg: pair.bg,
          mode,
          fgHex: fg[mode],
          bgHex: bg[mode],
          ratio,
          floor,
        });
      }
    }
  }
  return {
    id,
    result: judged === 0 ? "not-run" : failures.length > 0 ? "fail" : "pass",
    judged,
    failures,
  };
}

/** E5's families (`palette-checks-1`): the signature never sits in one; the owner's colour is checked against them. */
export const FEEDBACK_FAMILIES: readonly HueFamily[] = deepFreeze([
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
]);

function checksOf(input: ColorInput, swatches: Swatches, core: Core): PaletteCheck[] {
  const { decided, roles } = core;
  const { decisions } = decided.evaluation;
  const ruleSetValid = decided.issues.length === 0;

  // E1: fewer than 2 lineup entries in the signature family (`signature-family-1`); `judged` is
  // the number of entries it counted there.
  const signatureRole = roles["brand.signature"];
  const family = signatureRole === undefined ? null : classifyHex(signatureRole.light);
  const inFamily =
    family === null
      ? 0
      : (decided.audit?.entries ?? []).filter((entry) => entry.family === family).length;
  const e1: PaletteCheck =
    family === null
      ? { id: "E1", result: "not-run", judged: 0, failures: [] }
      : {
          id: "E1",
          result: inFamily >= 2 ? "fail" : "pass",
          judged: inFamily,
          failures: inFamily >= 2 ? [{ family, entries: inFamily }] : [],
        };

  // E2: the same input in the other order gives the same palette.
  const reversed = coreOf(
    {
      ...input,
      rules: [...(input.rules ?? COLOR_RULES)].reverse(),
      lineup: input.lineup === null ? null : [...input.lineup].reverse(),
    },
    swatches,
  );
  const fingerprintOfCore = (c: Core) =>
    fingerprintOf({ decided: c.decided, roles: c.roles, contractRoles: c.contractRoles });
  const first = fingerprintOfCore(core);
  const second = fingerprintOfCore(reversed);
  const e2: PaletteCheck = {
    id: "E2",
    result: first === second ? "pass" : "fail",
    judged: 1,
    failures: first === second ? [] : [{ first, second }],
  };

  // E3: every decision and every role has a rule and a reason. An invalid rule set has neither.
  const e3Failures: PaletteFailure[] = [];
  let e3Judged = 0;
  for (const [key, decision] of Object.entries(decisions)) {
    e3Judged += 1;
    if (decision.rules.length === 0 || decision.because.length === 0) {
      e3Failures.push({ item: key });
    }
  }
  for (const [path, role] of Object.entries(roles)) {
    e3Judged += 1;
    if (role.rules.length === 0 || role.because.length === 0) e3Failures.push({ item: path });
  }

  // E4: an open decision reaches no role.
  const e4Failures: PaletteFailure[] = [];
  let e4Judged = 0;
  if (ruleSetValid) {
    for (const key of decided.open) {
      e4Judged += 1;
      if (decisions[key] !== undefined) e4Failures.push({ key });
      for (const [path, role] of Object.entries(roles)) {
        if (role.decisions.includes(key)) e4Failures.push({ key, role: path });
      }
    }
  }

  // E5: the signature never sits in a feedback family, in either mode.
  const e5Failures: PaletteFailure[] = [];
  if (signatureRole !== undefined) {
    for (const mode of MODES) {
      const hex = signatureRole[mode];
      const found = classifyHex(hex);
      if (FEEDBACK_FAMILIES.includes(found)) e5Failures.push({ mode, hex, family: found });
    }
  }
  const e5: PaletteCheck =
    signatureRole === undefined
      ? { id: "E5", result: "not-run", judged: 0, failures: [] }
      : { id: "E5", ...outcome(2, e5Failures) };

  return [
    e1,
    e2,
    { id: "E3", ...outcome(e3Judged, e3Failures) },
    { id: "E4", ...outcome(e4Judged, e4Failures) },
    e5,
    pairCheck("E7", 4.5, roles),
    pairCheck("E8", 3, roles),
  ];
}

/**
 * Turns the three color decisions into a role palette for light and dark mode, each role with its
 * trace, and runs the seven checks. A palette with a failed check is `invalid`, names the check in
 * `failedChecks` and has `roles: {}` (`palette-status-1`).
 *
 * Throws a ZodError when `facts` or `lineup` break `colorInputSchema`, when supplied `rules` break
 * `engine-bounds-1`, or when `swatches` breaks `swatch-sets-1`. `swatches` is for tests and defaults to `COLOR_SWATCHES`.
 */
export function buildColorPalette(raw: ColorPaletteInput): ColorPaletteResult {
  // Everything below reads the copies the parse made, never the objects it was given
  // (`engine-bounds-1`): a getter or a changed object cannot differ between check and use.
  const swatches = swatchesSchema.parse(raw.swatches ?? COLOR_SWATCHES) as Swatches;
  const input = parseColorInput(raw);
  const core = coreOf(input, swatches);
  const checks = checksOf(input, swatches, core);
  const failedChecks = checks.filter((check) => check.result === "fail").map((check) => check.id);
  const { version, method, status, audit, evaluation, open, questions } = core.decided;
  // The ids this module adds to a trace must be in the corpus the caller gave.
  const corpus = new Set(input.knowledgeIds ?? COLOR_KNOWLEDGE_IDS);
  const traceIssues: RuleSetIssue[] = [ACTION_FUNCTIONAL, SEMANTICS_SEPARATE]
    .filter((id) => !corpus.has(id))
    .map((id) => ({
      rule: "color-palette",
      problem: "unknown-knowledge" as const,
      detail: `The palette adds ${id} to a trace, and ${id} is not in the corpus.`,
    }));
  const hidden = failedChecks.length > 0 || traceIssues.length > 0;
  const body: Omit<ColorPaletteResult, "fingerprint"> = {
    version,
    method,
    // A rule set that is invalid already has `status: "invalid"`; a failed check or an id the
    // corpus lacks makes it so.
    status: hidden ? "invalid" : status,
    audit,
    evaluation,
    open,
    questions,
    issues: [...core.decided.issues, ...traceIssues],
    roles: hidden ? {} : core.roles,
    contractRoles: core.contractRoles,
    checks,
    failedChecks,
  };
  return { ...body, fingerprint: fingerprintOf(body) };
}
